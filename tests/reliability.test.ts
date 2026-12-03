import { createServer } from "node:http";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { approvedUrl, type Check } from "../packages/core/src/checks.js";
import { prepareDockerSource } from "../packages/core/src/docker.js";
import { redact } from "../packages/core/src/execution.js";
import {
  compareRuns,
  detectProject,
  htmlReport,
  listRuns,
  planVerification,
  readEvidence,
  readRun,
  shareSummary,
  verify,
  verifyRunIntegrity,
} from "../packages/core/src/index.js";

const disposable: string[] = [];
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "shipwitness-reliability-"));
  disposable.push(root);
  return root;
}
afterEach(async () => {
  for (const root of disposable.splice(0))
    await rm(root, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 100,
    });
});

it("rejects tampered bytes, missing manifests, unreferenced evidence and forged run IDs", async () => {
  const root = await fixture();
  const png = Buffer.from("89504e470d0a1a0a010203", "hex");
  const check: Check = {
    id: "evidence-check",
    description: "Evidence",
    async run({ saveEvidence }) {
      await saveEvidence("synthetic.png", png);
      return { status: "passed", message: "LOCAL-ONLY", log: "LOCAL-ONLY" };
    },
  };
  const run = await verify(
    root,
    { only: [check.id] },
    {},
    undefined,
    undefined,
    [check],
  );
  const path = join(root, ".shipwitness", run.id);
  expect(await readEvidence(root, run.id, "synthetic.png")).toEqual(png);
  expect(await verifyRunIntegrity(root, run.id)).toMatchObject({
    verified: true,
    evidenceFiles: 1,
  });
  expect(JSON.stringify(shareSummary(run))).not.toContain("LOCAL-ONLY");
  expect(htmlReport(run)).toContain("synthetic.png");
  await expect(readEvidence(root, run.id, "../synthetic.png")).rejects.toThrow(
    /invalid/i,
  );
  await expect(readEvidence(root, run.id, "another.png")).rejects.toThrow(
    /not referenced/i,
  );
  await writeFile(join(path, "synthetic.png"), "\n");
  await expect(verifyRunIntegrity(root, run.id)).rejects.toThrow(
    /invalid png/i,
  );
  await writeFile(
    join(path, "synthetic.png"),
    Buffer.concat([png, Buffer.from("x")]),
  );
  await expect(verifyRunIntegrity(root, run.id)).rejects.toThrow(
    /evidence integrity/i,
  );
  await writeFile(
    join(path, "run.json"),
    JSON.stringify({ ...run, commit: "different" }),
  );
  await expect(readRun(root, run.id)).rejects.toThrow(/run integrity/i);
  expect(await listRuns(root)).toEqual([]);
  await unlink(join(path, "run.sha256"));
  await expect(readRun(root, run.id)).rejects.toThrow();
  await writeFile(
    join(path, "run.json"),
    JSON.stringify({ ...run, schema: 1 }),
  );
  expect((await readRun(root, run.id)).id).toBe(run.id);
  await expect(verifyRunIntegrity(root, run.id)).rejects.toThrow(/legacy/i);
  await writeFile(
    join(path, "run.json"),
    JSON.stringify({
      ...run,
      schema: 1,
      id: "93f11a18-b04c-4b2e-9dd3-c13b326e23a6",
    }),
  );
  await expect(readRun(root, run.id)).rejects.toThrow(/does not match/i);
});

it("removes derived credential representations and sensitive headers", () => {
  const secret = 'phrase "quoted" + value';
  const form = new URLSearchParams([["v", secret]]).toString().slice(2);
  const base64 = Buffer.from(secret).toString("base64");
  for (const value of [
    secret,
    form,
    base64,
    JSON.stringify(secret).slice(1, -1),
  ]) {
    expect(redact(`echo ${value}`, [secret])).toBe("echo [REDACTED]");
  }
  const redacted = redact(
    '{"private_key":"a,b,c","ok":1}\nCookie: id=private\nSet-Cookie: something\nurl https://user:pass@example.org',
  );
  expect(redacted).not.toMatch(/a,b,c|someth|id=private|user:pass/u);
  expect(redacted).toContain('"ok":1');
});

it("blocks unsafe origins before sending read-only API probes and verifies schema failures", async () => {
  expect(() => approvedUrl("http://u:p@localhost/", { network: true })).toThrow(
    /unsafe/i,
  );
  expect(() =>
    approvedUrl("http://example.org/", {
      network: true,
      origins: ["http://example.org"],
    }),
  ).toThrow(/approval/i);
  expect(
    approvedUrl("https://example.org/", {
      network: true,
      origins: ["https://example.org"],
    }).hostname,
  ).toBe("example.org");
  const root = await fixture();
  const server = createServer((req, res) => {
    if (req.url === "/status") return res.writeHead(403).end("PRIVATE-CONTENT");
    if (req.url === "/invalid") return res.end("PRIVATE-CONTENT");
    if (req.url === "/large") return res.end("x".repeat(1_000_001));
    return res.end(
      '{"items":[],"enabled":true,"label":null,"name":"PRIVATE-CONTENT"}',
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const addr = server.address();
    if (!addr || typeof addr === "string")
      throw new Error("Test server unavailable");
    const url = `http://127.0.0.1:${addr.port}`;
    await writeFile(
      join(root, "shipwitness.json"),
      JSON.stringify({
        api: [
          { url: `${url}/status` },
          { url: `${url}/invalid`, fields: { value: "string" } },
          {
            url,
            fields: {
              items: "array",
              label: "null",
              enabled: "number",
              missing: "string",
            },
          },
        ],
        deployment: [{ url: `${url}/large`, fields: { value: "string" } }],
      }),
    );
    const run = await verify(
      root,
      { only: ["api", "deployment"] },
      { network: true },
    );
    expect(run.results.map(({ status }) => status)).toEqual([
      "failed",
      "error",
    ]);
    expect(run.results[0]?.log).toContain("observed 403");
    expect(run.results[0]?.log).toContain("expected a JSON object");
    expect(run.results[0]?.log).toContain("did not match type number");
    expect(JSON.stringify(run)).not.toContain("PRIVATE-CONTENT");
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it("classifies optional, unsafe, unsupported and missing checks accurately", async () => {
  const root = await fixture();
  expect(await detectProject(root)).toMatchObject({
    manager: "npm",
    scripts: [],
  });
  expect(await listRuns(root)).toEqual([]);
  await writeFile(join(root, "yarn.lock"), "");
  await writeFile(join(root, "pnpm-lock.yaml"), "");
  expect((await detectProject(root)).manager).toBe("ambiguous");
  await writeFile(
    join(root, "package.json"),
    '{"packageManager":"yarn@4","scripts":{"test":"node test.js"}}',
  );
  const empty = await verify(root, {}, { commands: true, network: true });
  expect(empty.results.find(({ id }) => id === "test")?.message).toContain(
    "no tested execution adapter",
  );
  expect(empty.results.find(({ id }) => id === "dependencies")?.status).toBe(
    "skipped",
  );
  await writeFile(
    join(root, "shipwitness.json"),
    '{"mandatory":["environment","migrations"],"environment":["SHIPWITNESS_ABSENT_FIXTURE"],"migrations":["migration.sql"]}',
  );
  await writeFile(join(root, "migration.sql"), "DROP TABLE events;");
  const broken = await verify(root, { only: ["environment", "migrations"] });
  expect(broken.policy.unmet).toEqual(["environment", "migrations"]);
  expect(broken.results.map(({ status }) => status)).toEqual([
    "failed",
    "failed",
  ]);
  await writeFile(
    join(root, "migration.sql"),
    "-- DROP test\nCREATE TABLE valid (id int);",
  );
  await writeFile(join(root, ".env"), "SHIPWITNESS_ABSENT_FIXTURE=placeholder");
  const fixed = await verify(root, { only: ["environment", "migrations"] });
  expect(fixed.policy.passed).toBe(true);
  expect(
    compareRuns(broken, fixed).checks.map(({ from, to }) => [from, to]),
  ).toEqual([
    ["failed", "passed"],
    ["failed", "passed"],
  ]);
  await writeFile(join(root, "package-lock.json"), "x".repeat(500_000));
  expect((await verify(root, { only: ["secrets"] })).results[0]?.status).toBe(
    "passed",
  );
  await writeFile(
    join(root, "package-lock.json"),
    ["x".repeat(500_000), "ghp_", "a".repeat(25)]
      .join(" ")
      .replace("ghp_ ", "ghp_"),
  );
  expect((await verify(root, { only: ["secrets"] })).results[0]?.status).toBe(
    "failed",
  );
  await unlink(join(root, "package-lock.json"));
  await writeFile(join(root, "file.bin"), Buffer.alloc(2_000_001));
  expect((await verify(root, { only: ["secrets"] })).results[0]?.status).toBe(
    "error",
  );
  await expect(planVerification(root, { only: ["invalid"] })).rejects.toThrow(
    "Unknown check",
  );
  const cycle: Check = {
    id: "cycle",
    description: "Cycle",
    after: ["cycle"],
    async run() {
      return { status: "passed", message: "unreachable" };
    },
  };
  await expect(
    planVerification(root, { only: ["cycle"] }, [cycle]),
  ).rejects.toThrow(/cycle/i);
}, 20_000);

it("stages only allowed files for Docker and omits credentials and outside links", async () => {
  const root = await fixture();
  const stage = await fixture();
  const outside = await fixture();
  for (const file of [
    ".env",
    ".env.production",
    ".npmrc",
    "secret.pem",
    "development.txt",
    "package.json",
  ]) {
    await writeFile(join(root, file), file);
  }
  await mkdir(join(root, "src"));
  await writeFile(join(root, "src", "app.js"), "export {}");
  await symlink(outside, join(root, "out"), "junction");
  await prepareDockerSource(
    root,
    stage,
    "development.txt",
    new AbortController().signal,
  );
  expect((await readdir(stage)).sort()).toEqual(["package.json", "src"]);
  expect(await readFile(join(stage, "src", "app.js"), "utf8")).toBe(
    "export {}",
  );
  await expect(
    prepareDockerSource(root, stage, ".env", AbortSignal.abort()),
  ).rejects.toThrow();
});
