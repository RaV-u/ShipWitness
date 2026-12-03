import { readdir } from "node:fs/promises";
import { parseEnv } from "node:util";
import { command, type Outcome } from "./execution.js";
import {
  missing,
  readWorkspace,
  workspacePath,
  type Configuration,
  type Project,
} from "./project.js";

export type Permissions = {
  commands?: boolean;
  network?: boolean;
  origins?: string[];
  docker?: boolean;
  dockerInstall?: boolean;
};
export type CheckContext = {
  project: Project;
  options: Configuration;
  signal: AbortSignal;
  permissions: Permissions;
  changed?: string[];
  saveEvidence: (name: string, data: Buffer) => Promise<string>;
};
export type Check = {
  id: string;
  description: string;
  effect?: "commands" | "network" | "browser" | "audit";
  after?: string[];
  run: (context: CheckContext) => Promise<Outcome>;
};
export const skip = (message: string): Outcome => ({
  status: "skipped",
  message,
});

export function approvedUrl(value: string, permissions: Permissions): URL {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hash
  )
    throw new Error("Unsafe endpoint URL");
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    !permissions.network ||
    (!loopback &&
      (!permissions.origins?.includes(url.origin) || url.protocol !== "https:"))
  ) {
    throw new Error("Endpoint origin requires operator approval");
  }
  return url;
}

const supported = (manager: string): manager is "npm" | "pnpm" =>
  manager === "npm" || manager === "pnpm";
const scripts = ["build", "lint", "typecheck", "test"];
const scriptChecks: Check[] = scripts.map((id) => ({
  id,
  description: `Run the project ${id} script`,
  effect: "commands",
  async run(context) {
    const { project, options, signal, permissions } = context;
    const script =
      id === "typecheck" && !project.scripts.includes(id) ? "type-check" : id;
    if (!project.scripts.includes(script))
      return skip(`No ${id} script configured`);
    if (permissions.docker)
      return (await import("./docker.js")).dockerScript(script, context);
    if (!supported(project.manager))
      return skip("Detected package manager has no tested execution adapter");
    const version = await command(
      project.manager,
      ["--version"],
      project.root,
      signal,
      options.timeoutMs,
    );
    const toolVersion = /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/u.test(version.stdout)
      ? version.stdout
      : undefined;
    if (!toolVersion || version.exitCode !== 0)
      return {
        status: "error",
        message: "Package manager version unavailable",
      };
    const result = await command(
      project.manager,
      ["run", script],
      project.root,
      signal,
      options.timeoutMs,
    );
    return {
      status: result.timedOut
        ? "timeout"
        : result.failed && result.exitCode === undefined
          ? "error"
          : result.exitCode === 0
            ? "passed"
            : "failed",
      message: `${script} script ${result.exitCode === 0 ? "succeeded" : "did not complete successfully"}`,
      exitCode: result.exitCode,
      toolVersion,
      log: [result.stdout, result.stderr].filter(Boolean).join("\n"),
    };
  },
}));

async function endpoints(
  context: CheckContext,
  key: "api" | "deployment",
): Promise<Outcome> {
  const list = context.options[key];
  if (!list.length) return skip("No endpoints configured");
  const observations: string[] = [];
  for (const [index, endpoint] of list.entries()) {
    context.signal.throwIfAborted();
    const response = await fetch(
      approvedUrl(endpoint.url, context.permissions),
      { redirect: "error", signal: context.signal },
    );
    const label = `Endpoint ${index + 1}`;
    if (response.status !== endpoint.status) {
      observations.push(
        `${label}: expected HTTP ${endpoint.status}, observed ${response.status}`,
      );
      await response.body?.cancel();
      continue;
    }
    if (!Object.keys(endpoint.fields).length) {
      await response.body?.cancel();
      continue;
    }
    const reader = response.body?.getReader();
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 1_000_000)
          throw new Error("Response exceeded verification limit");
        chunks.push(Buffer.from(value));
      }
    } finally {
      await reader?.cancel();
    }
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!payload || typeof payload !== "object" || Array.isArray(payload))
        throw new Error("Expected a JSON object");
    } catch {
      observations.push(`${label}: expected a JSON object`);
      continue;
    }
    for (const [name, expected] of Object.entries(endpoint.fields)) {
      const value = Object.hasOwn(payload, name) ? payload[name] : undefined;
      const actual =
        value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
      if (actual !== expected)
        observations.push(
          `${label}: a configured field did not match type ${expected}`,
        );
    }
  }
  return {
    status: observations.length ? "failed" : "passed",
    message: `Verified ${list.length} endpoint(s)`,
    log: observations.join("\n"),
  };
}

export const secretPattern =
  /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|sk-[A-Za-z0-9_-]{20,})\b|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/u;
const ignored = new Set([
  ".git",
  ".shipwitness",
  "node_modules",
  "dist",
  "coverage",
  ".turbo",
]);

async function scanSecrets({
  project,
  changed,
  signal,
}: CheckContext): Promise<Outcome> {
  const files: string[] = [];
  let truncated = false;
  async function walk(directory: string, depth: number) {
    if (depth > 15) {
      truncated = true;
      return;
    }
    const path = directory
      ? await workspacePath(project.root, directory)
      : project.root;
    const entries = await readdir(path, { withFileTypes: true });
    for (const entry of entries) {
      signal.throwIfAborted();
      if (files.length >= 5000) {
        truncated = true;
        return;
      }
      if (ignored.has(entry.name) || entry.isSymbolicLink()) continue;
      const file = directory ? `${directory}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(file, depth + 1);
      else if (entry.isFile()) files.push(file);
    }
  }
  if (changed) {
    files.push(...changed.slice(0, 5000));
    truncated = changed.length > 5000;
  } else await walk("", 0);
  let matches = 0;
  let omitted = 0;
  let binary = 0;
  let scannedBytes = 0;
  for (const file of files) {
    signal.throwIfAborted();
    try {
      const data = await readWorkspace(project.root, file, 2_000_000);
      scannedBytes += data.length;
      if (scannedBytes > 100_000_000) {
        truncated = true;
        break;
      }
      if (data.includes(0)) binary++;
      else if (secretPattern.test(data.toString("utf8"))) matches++;
    } catch (error) {
      if (!missing(error)) omitted++;
    }
  }
  const status = matches ? "failed" : truncated || omitted ? "error" : "passed";
  return {
    status,
    message:
      `${matches} file(s) matched credential patterns among ${files.length} candidates. ${binary} binary. ${omitted} unreadable or oversized. ${truncated ? "Scan limit reached." : ""}`.trim(),
  };
}

export const checks: Check[] = [
  ...scriptChecks,
  {
    id: "environment",
    description: "Check required environment variable names",
    async run({ project, options }) {
      if (!options.environment.length)
        return skip("No required variables configured");
      const values: NodeJS.Dict<string> = await readWorkspace(
        project.root,
        options.environmentFile,
      )
        .then((buffer) => parseEnv(buffer.toString("utf8")))
        .catch((error: unknown) => {
          if (missing(error)) return {};
          throw error;
        });
      const empty = options.environment.filter(
        (key) =>
          !process.env[key] && (!Object.hasOwn(values, key) || !values[key]),
      );
      return {
        status: empty.length ? "failed" : "passed",
        message: `${empty.length} required variable(s) missing`,
        log: empty.join(", "),
      };
    },
  },
  {
    id: "api",
    description: "Verify HTTP responses and JSON field types",
    effect: "network",
    run: (context) => endpoints(context, "api"),
  },
  {
    id: "deployment",
    description: "Run read-only deployment smoke requests",
    effect: "network",
    run: (context) => endpoints(context, "deployment"),
  },
  {
    id: "secrets",
    description: "Look for credential signatures in bounded local files",
    run: scanSecrets,
  },
  {
    id: "dependencies",
    description:
      "Check installed project dependency metadata against package-manager advisories",
    effect: "audit",
    async run({ project, options, signal }) {
      const lockfiles =
        project.manager === "npm"
          ? ["package-lock.json", "npm-shrinkwrap.json"]
          : ["pnpm-lock.yaml"];
      if (
        !supported(project.manager) ||
        !project.lockfiles.some((file) => lockfiles.includes(file))
      )
        return skip("No supported manager and lockfile for audit");
      const version = await command(
        project.manager,
        ["--version"],
        project.root,
        signal,
        options.timeoutMs,
      );
      const toolVersion = /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/u.test(
        version.stdout,
      )
        ? version.stdout
        : undefined;
      if (!toolVersion || version.exitCode !== 0)
        return {
          status: "error",
          message: "Package manager version unavailable",
        };
      const result = await command(
        project.manager,
        ["audit", "--json", "--audit-level", options.minimumSeverity],
        project.root,
        signal,
        options.timeoutMs,
      );
      if (result.timedOut)
        return { status: "timeout", message: "Audit timed out", toolVersion };
      try {
        const data = JSON.parse(result.stdout);
        const counts = data.metadata?.vulnerabilities;
        const levels = ["low", "moderate", "high", "critical"];
        if (
          data.error ||
          !counts ||
          !levels.every(
            (level) => Number.isInteger(counts[level]) && counts[level] >= 0,
          )
        )
          throw new Error();
        const vulnerable = levels
          .slice(levels.indexOf(options.minimumSeverity))
          .reduce((sum, level) => sum + Number(counts[level]), 0);
        return {
          status: vulnerable
            ? "failed"
            : result.exitCode === 0
              ? "passed"
              : "error",
          message: `${vulnerable} reported vulnerabilities at or above ${options.minimumSeverity}`,
          exitCode: result.exitCode,
          toolVersion,
        };
      } catch {
        return {
          status: "error",
          message: "Package-manager audit could not produce advisory counts",
          exitCode: result.exitCode,
          toolVersion,
        };
      }
    },
  },
  {
    id: "migrations",
    description: "Look for destructive operations in declared SQL files",
    async run({ project, options, signal }) {
      if (!options.migrations.length)
        return skip("No migration files configured");
      let flagged = 0;
      for (const file of options.migrations) {
        signal.throwIfAborted();
        const sql = (await readWorkspace(project.root, file))
          .toString("utf8")
          .replace(/\/\*[\s\S]*?\*\/|--[^\n]*/gu, " ");
        if (
          /\b(?:DROP|TRUNCATE|DELETE|RENAME)\b|\bALTER\s+(?:TABLE|TYPE)\b[\s\S]*?\b(?:TYPE|NOT\s+NULL)\b/iu.test(
            sql,
          )
        )
          flagged++;
      }
      return {
        status: flagged ? "failed" : "passed",
        message: `${flagged} of ${options.migrations.length} migration(s) matched destructive-change patterns`,
      };
    },
  },
];
