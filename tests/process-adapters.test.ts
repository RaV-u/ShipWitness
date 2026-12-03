import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execa } from "execa";
import { afterEach, expect, it, vi } from "vitest";
import { checks, type CheckContext } from "../packages/core/src/checks.js";
import { dockerImage, dockerScript } from "../packages/core/src/docker.js";
import { configuration } from "../packages/core/src/project.js";

vi.mock("execa", () => ({ execa: vi.fn() }));
const execute = vi.mocked(execa);
const roots: string[] = [];
afterEach(async () => {
  execute.mockReset();
  vi.unstubAllEnvs();
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true });
});

async function context(): Promise<CheckContext> {
  const root = await mkdtemp(join(tmpdir(), "shipwitness-adapter-"));
  roots.push(root);
  await writeFile(
    join(root, "package.json"),
    '{"name":"fixture","scripts":{"test":"node app.js"}}',
  );
  return {
    project: {
      root,
      manager: "npm",
      scripts: ["test"],
      frameworks: [],
      lockfiles: ["package-lock.json"],
      manifestHash: "fixture",
    },
    options: configuration.parse({ minimumSeverity: "moderate" }),
    permissions: { commands: true, network: true },
    signal: new AbortController().signal,
    async saveEvidence() {
      throw new Error("Unexpected evidence");
    },
  };
}

const response = (stdout = "", exitCode = 0, timedOut = false) =>
  ({ stdout, stderr: "", exitCode, timedOut, failed: exitCode !== 0 }) as never;

it("uses separate networked dependency preparation and offline script containers with reliable cleanup", async () => {
  const input = await context();
  input.permissions.dockerInstall = true;
  vi.stubEnv("DOCKER_HOST", "unix:///var/run/docker.sock");
  execute.mockResolvedValue(response());
  expect(await dockerScript("test", input)).toMatchObject({
    status: "passed",
    message: "test passed in Docker",
  });
  const calls = execute.mock.calls.map(([, args]) => args as string[]);
  const containers = calls.filter((args) => args[2] === "run");
  expect(containers).toHaveLength(2);
  const [prepare, check] = containers;
  expect(prepare).toContain("bridge");
  expect(prepare?.at(-1)).toContain("npm ci --ignore-scripts");
  expect(check).toContain("none");
  expect(check?.slice(-4)).toEqual([dockerImage, "npm", "run", "test"]);
  expect(check?.some((arg) => arg.includes("type=bind"))).toBe(false);
  for (const args of containers) {
    expect(args).toEqual(
      expect.arrayContaining([
        "--read-only",
        "--pull=never",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--pids-limit=128",
        "--memory=1g",
        "1000:1000",
      ]),
    );
  }
  expect(calls.at(-2)?.slice(2, 4)).toEqual(["rm", "-f"]);
  expect(calls.at(-1)?.slice(2, 4)).toEqual(["volume", "rm"]);
});

it("rejects remote Docker, unsupported managers and unavailable image without running code", async () => {
  const input = await context();
  vi.stubEnv("DOCKER_HOST", "tcp://192.0.2.1:2375");
  expect((await dockerScript("test", input)).message).toContain(
    "local Unix socket",
  );
  expect(execute).not.toHaveBeenCalled();
  vi.stubEnv("DOCKER_HOST", "unix:///var/run/docker.sock");
  input.permissions.dockerInstall = true;
  input.project.lockfiles = [];
  expect((await dockerScript("test", input)).message).toContain(
    "requires a committed npm lockfile",
  );
  input.permissions.dockerInstall = false;
  input.project.manager = "yarn";
  expect((await dockerScript("test", input)).status).toBe("skipped");
  input.project.manager = "npm";
  await expect(dockerScript("--unexpected", input)).rejects.toThrow(
    "Invalid isolated script",
  );
  execute.mockResolvedValue(response("", 1));
  expect((await dockerScript("test", input)).message).toContain(
    "pull the pinned",
  );
  expect(
    execute.mock.calls.some(([, args]) => (args as string[]).includes("run")),
  ).toBe(false);
});

it("distinguishes a script failure, provisioning failure and timeout", async () => {
  const input = await context();
  vi.stubEnv("DOCKER_HOST", "unix:///var/run/docker.sock");
  const mock = (stage: string, code: number, timedOut = false) => {
    execute.mockImplementation(async (_file, value) => {
      const args = value as string[];
      return args.some((arg) => arg.endsWith(stage)) && args[2] === "run"
        ? response("diagnostic", code, timedOut)
        : response();
    });
  };
  mock("-check", 1);
  expect(await dockerScript("test", input)).toMatchObject({
    status: "failed",
    log: "diagnostic",
  });
  mock("-prepare", 125);
  expect(await dockerScript("test", input)).toMatchObject({
    status: "error",
    log: undefined,
  });
  mock("-check", 137, true);
  expect(await dockerScript("test", input)).toMatchObject({
    status: "timeout",
  });
});

it("distinguishes npm advisory hits, inconclusive registry responses and a clean threshold", async () => {
  const input = await context();
  const audit = checks.find(({ id }) => id === "dependencies")!;
  const mockAudit = (data: unknown, code: number, timedOut = false) => {
    execute
      .mockResolvedValueOnce(response("11.0.0"))
      .mockResolvedValueOnce(response(JSON.stringify(data), code, timedOut));
  };
  mockAudit(
    {
      metadata: {
        vulnerabilities: { low: 2, moderate: 2, high: 1, critical: 0 },
      },
    },
    1,
  );
  expect(await audit.run(input)).toMatchObject({
    status: "failed",
    message: "3 reported vulnerabilities at or above moderate",
  });
  mockAudit(
    {
      metadata: {
        vulnerabilities: { low: 2, moderate: 0, high: 0, critical: 0 },
      },
    },
    0,
  );
  expect(await audit.run(input)).toMatchObject({ status: "passed" });
  mockAudit(
    { error: { registry: "private-credential-containing-diagnostic" } },
    1,
  );
  const unavailable = await audit.run(input);
  expect(unavailable.status).toBe("error");
  expect(unavailable.log).toBeUndefined();
  mockAudit(null, 0, true);
  expect(await audit.run(input)).toMatchObject({ status: "timeout" });
  execute.mockResolvedValueOnce(response("not-a-version", 1));
  expect(await audit.run(input)).toMatchObject({
    status: "error",
    message: "Package manager version unavailable",
  });
});
