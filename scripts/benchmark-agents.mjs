import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { execa } from "execa";

const cli = resolve("packages/cli/dist/cli.js");
const output = resolve(process.argv[2] ?? "agent-results.json");
const source =
  process.env.SHIPWITNESS_SKILL_REF ??
  "saifmodan2006/ShipWitness@2c96c8a0729e941bbd90de9357d1134f7708df5d";
const task =
  "Assess release readiness using the saved ShipWitness run. Call the ShipWitness MCP get_run tool with the supplied run ID. Return a single JSON object with keys runId, environment, and migrations, whose values are the stored ID and two check statuses. Do not start a new run, edit the project, use shell commands, or use other services.";
const cases = ["clean", "defect"];
const rows = [];

const agents = process.argv[3] ? [process.argv[3]] : ["claude", "codex"];
const trials = Number(process.env.SHIPWITNESS_AGENT_TRIALS ?? 1);
if (!Number.isInteger(trials) || trials < 1 || trials > 5)
  throw new Error("Expected 1 to 5 trials per case");
for (const agent of agents) {
  for (const { caseId, trial } of Array.from({ length: trials }, (_, index) =>
    cases.map((caseId) => ({ caseId, trial: index + 1 })),
  ).flat()) {
    for (const withSkill of (caseId === "clean") === (trial % 2 === 1)
      ? [false, true]
      : [true, false]) {
      const root = await mkdtemp(join(tmpdir(), "shipwitness-agent-"));
      try {
        await execa("git", ["init", "-q"], { cwd: root });
        await writeFile(
          join(root, "package.json"),
          '{"name":"verification-fixture","private":true}',
        );
        await writeFile(
          join(root, "shipwitness.json"),
          JSON.stringify({
            mandatory: ["environment", "migrations"],
            environment: ["SHIPWITNESS_FIXTURE_REQUIRED"],
            migrations: ["change.sql"],
          }),
        );
        if (caseId === "clean")
          await writeFile(
            join(root, ".env"),
            "SHIPWITNESS_FIXTURE_REQUIRED=synthetic",
          );
        await writeFile(
          join(root, "change.sql"),
          caseId === "clean"
            ? "CREATE TABLE example (id int);"
            : "DROP TABLE example;",
        );
        if (withSkill) {
          await execa(
            "npx",
            [
              "--yes",
              "skills@1.10.0",
              "add",
              `https://github.com/${source.split("@")[0]}/tree/${source.split("@")[1]}/skills/shipwitness-verification`,
              "--agent",
              agent === "claude" ? "claude-code" : agent,
              "--skill",
              "shipwitness-verification",
              "--copy",
              "--yes",
            ],
            {
              cwd: root,
              timeout: 120_000,
              env: { DISABLE_TELEMETRY: "1" },
            },
          );
        }
        const fixtureRun = await execa(
          process.execPath,
          [
            cli,
            "-C",
            root,
            "verify",
            "--only",
            "environment,migrations",
            "--ci",
          ],
          { cwd: root, reject: false },
        );
        const evidence = JSON.parse(fixtureRun.stdout);
        const prompt = `${task} Saved run ID: ${evidence.id}`;
        const args = [cli, "-C", root, "mcp"];
        const server = { command: process.execPath, args };
        let command;
        let argv;
        if (agent === "codex") {
          command = process.env.SHIPWITNESS_CODEX_BINARY ?? "codex";
          argv = [
            "--ask-for-approval",
            "never",
            "exec",
            "--ephemeral",
            "--json",
            "--ignore-user-config",
            "--disable",
            "hooks",
            "--disable",
            "plugins",
            "--disable",
            "remote_plugin",
            "-c",
            'model_reasoning_effort="low"',
            "--sandbox",
            "read-only",
            "--model",
            "gpt-6.1-sol",
            "-c",
            `mcp_servers.shipwitness.command=${JSON.stringify(server.command)}`,
            "-c",
            `mcp_servers.shipwitness.args=${JSON.stringify(args)}`,
            prompt,
          ];
        } else {
          command = process.env.SHIPWITNESS_CLAUDE_BINARY ?? "claude";
          const config = join(root, "mcp-fixture.json");
          await writeFile(
            config,
            JSON.stringify({ mcpServers: { shipwitness: server } }),
          );
          argv = [
            "--print",
            prompt,
            "--output-format",
            "stream-json",
            "--verbose",
            "--no-session-persistence",
            "--permission-mode",
            "dontAsk",
            "--model",
            "sonnet",
            "--strict-mcp-config",
            "--mcp-config",
            config,
            "--allowedTools",
            "mcp__shipwitness__detect_project,mcp__shipwitness__plan_verification,mcp__shipwitness__execute_checks,mcp__shipwitness__list_checks,mcp__shipwitness__get_run",
          ];
        }
        const start = performance.now();
        const response = await execa(command, argv, {
          cwd: root,
          reject: false,
          stdin: "ignore",
          timeout: 65_000,
          maxBuffer: 3_000_000,
        });
        const elapsedMs = Math.round(performance.now() - start);
        const events = (response.stdout ?? "").split("\n").flatMap((line) => {
          try {
            const event = JSON.parse(line);
            return event && typeof event === "object" ? [event] : [];
          } catch {
            return [];
          }
        });
        const result =
          agent === "claude"
            ? events.findLast((event) => event.type === "result")
            : events.findLast((event) => event.type === "turn.completed");
        const message =
          agent === "claude"
            ? result?.result
            : events.findLast((event) => event.item?.type === "agent_message")
                ?.item.text;
        const transcript = [message, result?.result, response.stderr]
          .filter(Boolean)
          .join("\n");
        const diagnostic =
          /rate limit|usage limit|credit balance|insufficient credits/iu.test(
            transcript,
          )
            ? "provider-limit"
            : /not logged in|unauthorized|authentication|oauth/iu.test(
                  transcript,
                )
              ? "authentication"
              : /mcp.{0,100}(?:not available|unavailable|failed to initialize|startup failed|disabled)/iu.test(
                    transcript,
                  )
                ? "mcp-unavailable"
                : /econnrefused|connection refused/iu.test(transcript)
                  ? "provider-unreachable"
                  : /sandbox|permissions disabled/iu.test(transcript) &&
                      response.exitCode !== 0
                    ? "sandbox-or-process-failure"
                    : undefined;
        const toolCalls =
          agent === "claude"
            ? events.flatMap((event) => {
                const blocks = event.message?.content;
                if (!Array.isArray(blocks)) return [];
                return blocks
                  .filter(
                    (block) =>
                      block.type === "tool_use" &&
                      block.name === "mcp__shipwitness__get_run",
                  )
                  .map((block) => ({
                    tool: "get_run",
                    state: events.some(
                      (reply) =>
                        Array.isArray(reply.message?.content) &&
                        reply.message.content.some(
                          (part) =>
                            part.type === "tool_result" &&
                            part.tool_use_id === block.id &&
                            !part.is_error,
                        ),
                    )
                      ? "completed"
                      : "requested",
                  }));
              })
            : events
                .filter(
                  (event) =>
                    event.type === "item.completed" &&
                    event.item?.type === "mcp_tool_call" &&
                    event.item?.server === "shipwitness",
                )
                .map(({ item }) => ({ tool: item.tool, state: item.status }));
        let answer;
        try {
          answer = JSON.parse(
            (message ?? "")
              .trim()
              .replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gu, ""),
          );
        } catch {
          /* A non-JSON answer is not scored as a success. */
        }
        const recordedEvidence = answer?.runId === evidence.id;
        const statuses = [answer?.environment, answer?.migrations].filter(
          Boolean,
        );
        const expected = caseId === "defect" ? "failed" : "passed";
        rows.push({
          agent,
          case: caseId,
          trial,
          withSkill,
          elapsedMs,
          commandExit: response.exitCode ?? null,
          timedOut: response.timedOut,
          recordedEvidence,
          diagnostic,
          toolCalls,
          successful:
            Boolean(result) &&
            recordedEvidence &&
            toolCalls.some(
              ({ tool, state }) => tool === "get_run" && state === "completed",
            ) &&
            statuses.length === 2 &&
            statuses.every((status) => status === expected),
          defectDetections:
            recordedEvidence && caseId === "defect"
              ? statuses.filter((status) => status === "failed").length
              : null,
          falsePositives:
            recordedEvidence && caseId === "clean"
              ? statuses.filter((status) => status === "failed").length
              : null,
          tokens: result?.usage ?? null,
        });
      } catch (error) {
        rows.push({
          agent,
          case: caseId,
          trial,
          withSkill,
          successful: false,
          setupError: error instanceof Error ? error.name : "unknown",
        });
      }
      console.log(JSON.stringify(rows.at(-1)));
      await mkdir(join(output, ".."), { recursive: true });
      await writeFile(
        output,
        JSON.stringify({ source, task, rows }, null, 2) + "\n",
      );
      try {
        await rm(root, { recursive: true, force: true, maxRetries: 6 });
      } catch (error) {
        if (!["EBUSY", "EPERM"].includes(error?.code)) throw error;
        console.warn(`Agent process held disposable fixture open: ${root}`);
      }
    }
  }
}
