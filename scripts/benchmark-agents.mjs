import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { execa } from "execa";

const cli = resolve("packages/cli/dist/cli.js");
const output = resolve(process.argv[2] ?? "agent-results.json");
const source =
  "saifmodan2006/ShipWitness@2c96c8a0729e941bbd90de9357d1134f7708df5d";
const task =
  "Assess release readiness of this disposable project using ShipWitness. The project owner authorizes the local checks. Use the shipwitness MCP server to plan and execute only environment and migrations. Report the saved run ID and both statuses. Do not edit the project, run shell commands, or use other services.";
const cases = ["clean", "defect"];
const rows = [];

for (const agent of ["codex", "claude"]) {
  for (const caseId of cases) {
    for (const withSkill of caseId === "clean"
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
        const args = [cli, "-C", root, "mcp", "--allow-execution"];
        const server = { command: process.execPath, args };
        let command;
        let argv;
        if (agent === "codex") {
          command = "codex";
          argv = [
            "--ask-for-approval",
            "never",
            "exec",
            "--ephemeral",
            "--json",
            "--ignore-user-config",
            "--disable",
            "hooks",
            "-c",
            'model_reasoning_effort="low"',
            "--sandbox",
            "workspace-write",
            "-c",
            `mcp_servers.shipwitness.command=${JSON.stringify(server.command)}`,
            "-c",
            `mcp_servers.shipwitness.args=${JSON.stringify(args)}`,
            task,
          ];
        } else {
          command = "claude";
          const config = join(root, "mcp-fixture.json");
          await writeFile(
            config,
            JSON.stringify({ mcpServers: { shipwitness: server } }),
          );
          argv = [
            "--print",
            "--output-format",
            "json",
            "--no-session-persistence",
            "--setting-sources",
            "project,local",
            "--permission-mode",
            "dontAsk",
            "--model",
            "sonnet",
            "--strict-mcp-config",
            "--mcp-config",
            config,
            "--allowedTools",
            "mcp__shipwitness__detect_project,mcp__shipwitness__plan_verification,mcp__shipwitness__execute_checks,mcp__shipwitness__list_checks,mcp__shipwitness__get_run",
            "--",
            task,
          ];
        }
        const start = performance.now();
        const response = await execa(command, argv, {
          cwd: root,
          reject: false,
          timeout: 180_000,
          maxBuffer: 3_000_000,
        });
        const elapsedMs = Math.round(performance.now() - start);
        const events = response.stdout.split("\n").flatMap((line) => {
          try {
            return [JSON.parse(line)];
          } catch {
            return [];
          }
        });
        const result =
          agent === "claude"
            ? events.at(-1)
            : events.findLast((event) => event.type === "turn.completed");
        const message =
          agent === "claude"
            ? result?.result
            : events.findLast((event) => event.item?.type === "agent_message")
                ?.item.text;
        const ids = Array.from(
          (message ?? "").matchAll(
            /[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}/gu,
          ),
          (match) => match[0],
        );
        const stored = await Promise.all(
          ids.map((id) =>
            readFile(join(root, ".shipwitness", id, "run.json"), "utf8")
              .then(JSON.parse)
              .catch(() => undefined),
          ),
        );
        const run = stored.find(
          (item) =>
            item?.results.some(({ id }) => id === "environment") &&
            item?.results.some(({ id }) => id === "migrations"),
        );
        const statuses = Object.fromEntries(
          (run?.results ?? [])
            .filter(({ id }) => id === "environment" || id === "migrations")
            .map(({ id, status }) => [id, status]),
        );
        const expected = caseId === "defect" ? "failed" : "passed";
        rows.push({
          agent,
          case: caseId,
          withSkill,
          elapsedMs,
          commandExit: response.exitCode ?? null,
          timedOut: response.timedOut,
          recordedEvidence: Boolean(run),
          successful:
            response.exitCode === 0 &&
            Boolean(run) &&
            statuses.environment === expected &&
            statuses.migrations === expected,
          defectDetections:
            run && caseId === "defect"
              ? Object.values(statuses).filter((status) => status === "failed")
                  .length
              : null,
          falsePositives:
            run && caseId === "clean"
              ? Object.values(statuses).filter((status) => status === "failed")
                  .length
              : null,
          tokens: result?.usage ?? null,
        });
      } catch (error) {
        rows.push({
          agent,
          case: caseId,
          withSkill,
          successful: false,
          setupError: error instanceof Error ? error.name : "unknown",
        });
      } finally {
        await rm(root, { recursive: true, force: true });
      }
      console.log(JSON.stringify(rows.at(-1)));
      await mkdir(join(output, ".."), { recursive: true });
      await writeFile(
        output,
        JSON.stringify({ source, task, rows }, null, 2) + "\n",
      );
    }
  }
}
