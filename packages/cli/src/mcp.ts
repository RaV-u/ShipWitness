import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import {
  compareRuns,
  evaluatePolicy,
  identifier,
  planVerification,
  readEvidence,
  readRun,
  registry,
  runId,
  verify,
  version,
  type Permissions,
} from "@shipwitness/core";

const selection = z
  .object({
    only: z.array(identifier).min(1).max(50).optional(),
    base: z.string().max(200).optional(),
  })
  .strict();
const output = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value) }],
});
const failure = (message: string) => ({
  ...output({ error: message }),
  isError: true as const,
});

export function startMcp(
  root: string,
  permissions: Permissions,
  execute: boolean,
) {
  return serveStdio(() => {
    const server = new McpServer(
      { name: "shipwitness", version },
      { capabilities: { tools: {} } },
    );
    let approvedPlan: string | undefined;
    let running = false;
    const configure = (description: string, readOnly = true) => ({
      description,
      annotations: { readOnlyHint: readOnly, openWorldHint: !readOnly },
    });
    server.registerTool(
      "detect_project",
      {
        ...configure("Detect the fixed workspace"),
        inputSchema: z.object({}).strict(),
      },
      async () => {
        try {
          const { view } = await planVerification(root);
          return output({
            manager: view.manager,
            frameworks: view.frameworks,
            commit: view.commit,
          });
        } catch {
          return failure("Could not inspect the configured workspace");
        }
      },
    );
    server.registerTool(
      "list_checks",
      {
        ...configure("List built-in verification checks"),
        inputSchema: z.object({}).strict(),
      },
      () => {
        return output(
          registry.map(({ id, description, effect }) => ({
            id,
            description,
            effect: effect ?? "read",
          })),
        );
      },
    );
    server.registerTool(
      "plan_verification",
      {
        ...configure("Preview verification before requesting execution"),
        inputSchema: selection,
      },
      async (input) => {
        try {
          const { view } = await planVerification(root, input);
          approvedPlan = view.hash;
          return output(view);
        } catch {
          approvedPlan = undefined;
          return failure("Could not build a plan from these inputs");
        }
      },
    );
    server.registerTool(
      "execute_checks",
      {
        ...configure(
          "Execute a previewed plan within permissions granted at server startup",
          false,
        ),
        inputSchema: selection
          .extend({ planHash: z.string().regex(/^[a-f0-9]{64}$/u) })
          .strict(),
      },
      async ({ planHash, ...input }, context) => {
        if (!execute || planHash !== approvedPlan || running)
          return failure(
            "Execution requires startup authorization and a fresh matching plan",
          );
        approvedPlan = undefined;
        running = true;
        try {
          const run = await verify(
            root,
            input,
            permissions,
            context.mcpReq.signal,
            planHash,
          );
          return output({
            id: run.id,
            policy: run.policy,
            results: run.results.map(({ id, status }) => ({ id, status })),
          });
        } catch {
          return failure("Verification failed to complete or the plan changed");
        } finally {
          running = false;
        }
      },
    );
    server.registerTool(
      "get_run",
      {
        ...configure("Read stored check status and evidence references"),
        inputSchema: z.object({ id: runId }).strict(),
      },
      async ({ id }) => {
        try {
          const run = await readRun(root, id);
          const results = run.results.map(
            ({ id, status, durationMs, exitCode, evidence }) => ({
              id,
              status,
              durationMs,
              exitCode,
              evidence,
            }),
          );
          return output({
            id,
            startedAt: run.startedAt,
            commit: run.commit,
            configHash: run.configHash,
            results,
            policy: run.policy,
          });
        } catch {
          return failure("Run is unavailable");
        }
      },
    );
    server.registerTool(
      "get_evidence",
      {
        ...configure(
          "Read referenced evidence metadata with no raw logs or screenshot pixels",
        ),
        inputSchema: z.object({ id: runId, name: z.string().max(68) }).strict(),
      },
      async ({ id, name }) => {
        try {
          return output({
            id,
            name,
            bytes: (await readEvidence(root, id, name)).length,
            format: "image/png",
          });
        } catch {
          return failure("Evidence is unavailable");
        }
      },
    );
    server.registerTool(
      "compare_runs",
      {
        ...configure("Compare two stored runs"),
        inputSchema: z.object({ previous: runId, current: runId }).strict(),
      },
      async ({ previous, current }) => {
        try {
          return output(
            compareRuns(
              await readRun(root, previous),
              await readRun(root, current),
            ),
          );
        } catch {
          return failure("At least one run is unavailable");
        }
      },
    );
    server.registerTool(
      "evaluate_policy",
      {
        ...configure("Evaluate mandatory checks against a stored run"),
        inputSchema: z
          .object({ id: runId, mandatory: z.array(identifier).min(1).max(50) })
          .strict(),
      },
      async ({ id, mandatory }) => {
        try {
          return output(
            evaluatePolicy((await readRun(root, id)).results, mandatory),
          );
        } catch {
          return failure("Run is unavailable");
        }
      },
    );
    return server;
  });
}
