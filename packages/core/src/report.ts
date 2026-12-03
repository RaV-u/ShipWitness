import { readdir } from "node:fs/promises";
import { z } from "zod";
import { runId } from "./engine.js";
import { missing, readWorkspace, workspacePath } from "./project.js";

const resultSchema = z.object({
  id: z.string(),
  status: z.enum(["passed", "failed", "skipped", "error", "timeout"]),
  durationMs: z.number(),
  message: z.string(),
  log: z.string().optional(),
  exitCode: z.number().optional(),
  toolVersion: z.string().optional(),
  evidence: z.array(z.string()).optional(),
});
const runSchema = z.object({
  schema: z.literal(1),
  id: runId,
  startedAt: z.iso.datetime(),
  durationMs: z.number(),
  version: z.string(),
  commit: z.string().nullable(),
  configHash: z.string(),
  planHash: z.string(),
  manager: z.string(),
  frameworks: z.array(z.string()),
  changedFiles: z.number().optional(),
  results: z.array(resultSchema),
  requirements: z.array(
    z.object({
      id: z.string(),
      checks: z.array(z.string()),
      passed: z.boolean(),
    }),
  ),
  policy: z.object({ passed: z.boolean(), unmet: z.array(z.string()) }),
});
export type StoredRun = z.infer<typeof runSchema>;

export async function readRun(root: string, id: string): Promise<StoredRun> {
  const run = runSchema.parse(
    JSON.parse(
      (
        await readWorkspace(
          root,
          `.shipwitness/${runId.parse(id)}/run.json`,
          4_000_000,
        )
      ).toString("utf8"),
    ),
  );
  if (run.id !== id) throw new Error("Run ID does not match its directory");
  return run;
}

export async function listRuns(root: string): Promise<StoredRun[]> {
  const directory = await workspacePath(root, ".shipwitness", true);
  const entries = await readdir(directory, { withFileTypes: true }).catch(
    (error: unknown) => {
      if (missing(error)) return [];
      throw error;
    },
  );
  const ids = entries.filter(
    (entry) => entry.isDirectory() && runId.safeParse(entry.name).success,
  );
  const runs = [];
  for (const { name } of ids) {
    try {
      runs.push(await readRun(root, name));
    } catch {
      continue;
    } // An incomplete or corrupted run does not hide valid runs.
  }
  return runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function readEvidence(
  root: string,
  id: string,
  name: string,
): Promise<Buffer> {
  if (!/^[a-z][a-z0-9-]{0,63}\.png$/u.test(name))
    throw new Error("Invalid evidence name");
  const run = await readRun(root, id);
  if (!run.results.some((result) => result.evidence?.includes(name)))
    throw new Error("Evidence is not referenced by this run");
  const image = await readWorkspace(
    root,
    `.shipwitness/${id}/${name}`,
    10_000_000,
  );
  if (image.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
    throw new Error("Invalid PNG evidence");
  return image;
}

export function compareRuns(previous: StoredRun, current: StoredRun) {
  const from = new Map(previous.results.map((result) => [result.id, result]));
  const to = new Map(current.results.map((result) => [result.id, result]));
  return {
    previous: previous.id,
    current: current.id,
    sameConfig: previous.configHash === current.configHash,
    checks: [...new Set([...from.keys(), ...to.keys()])].map((id) => ({
      id,
      from: from.get(id)?.status ?? null,
      to: to.get(id)?.status ?? null,
      durationDeltaMs:
        from.has(id) && to.has(id)
          ? to.get(id)!.durationMs - from.get(id)!.durationMs
          : null,
    })),
  };
}

const escape = (value: string) =>
  value.replace(
    /[&<>"']/gu,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

export function htmlReport(run: StoredRun): string {
  const rows = run.results
    .map(
      (result) =>
        `<tr><th scope="row">${escape(result.id)}</th><td>${result.status}</td><td>${result.durationMs} ms</td><td>${escape(result.message)}${result.log ? `<details><summary>Log</summary><pre>${escape(result.log)}</pre></details>` : ""}${result.evidence?.length ? `<p>Evidence files: ${escape(result.evidence.join(", "))}</p>` : ""}</td></tr>`,
    )
    .join("");
  const requirements = run.requirements
    .map(
      (item) =>
        `<li>${escape(item.id)}: ${item.passed ? "passed" : "unmet"} (${escape(item.checks.join(", "))})</li>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ShipWitness verification</title><style>body{font:1rem system-ui;max-width:74rem;margin:2rem auto;padding:0 1rem;color:#172620}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:.6rem;border-bottom:1px solid #bbcfc5}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><main><h1>ShipWitness verification</h1><p>Run ${run.id} · ${escape(run.startedAt)}</p><p>Release policy: ${run.policy.passed ? "passed" : "failed"}${run.policy.unmet.length ? ` · ${escape(run.policy.unmet.join(", "))}` : ""}</p><p>Commit ${escape(run.commit ?? "unavailable")} · ${run.durationMs} ms</p><table><thead><tr><th scope="col">Check</th><th scope="col">Status</th><th scope="col">Time</th><th scope="col">Evidence summary</th></tr></thead><tbody>${rows}</tbody></table><h2>Requirements</h2><ul>${requirements}</ul></main></html>`;
}
