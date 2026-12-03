import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { spawn } from "node:child_process";
import { execa } from "execa";

const version = process.env.SHIPWITNESS_SMOKE_VERSION;
assert.match(version ?? "", /^\d+\.\d+\.\d+$/u);
const root = await mkdtemp(join(tmpdir(), "shipwitness public npm "));
let server;
try {
  await writeFile(
    join(root, "package.json"),
    '{"name":"public-npm-smoke","private":true}',
  );
  await execa(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-fund",
      "--no-audit",
      "--registry",
      "https://registry.npmjs.org/",
      `shipwitness@${version}`,
    ],
    { cwd: root },
  );
  const cli = join(root, "node_modules", "shipwitness", "dist", "cli.js");
  const run = (...args) =>
    execa(process.execPath, [cli, "-C", root, ...args], { cwd: root });
  assert.equal((await run("--version")).stdout, version);
  assert.equal(
    JSON.parse(
      (
        await run(
          "verify",
          "--only",
          "secrets",
          "--mandatory",
          "secrets",
          "--ci",
        )
      ).stdout,
    ).policy.passed,
    true,
  );
  assert.equal(
    JSON.parse((await run("report", "--verify-integrity")).stdout).verified,
    true,
  );
  const registry = version !== "0.1.0";
  const args = registry ? ["mcp", "--registry"] : ["-C", root, "mcp"];
  server = spawn(process.execPath, [cli, ...args], {
    cwd: tmpdir(),
    env: { ...process.env, SHIPWITNESS_PROJECT_ROOT: root },
    stdio: ["pipe", "pipe", "inherit"],
  });
  const lines = createInterface({ input: server.stdout });
  let sequence = 0;
  const call = async (method, params) => {
    const id = ++sequence;
    const parsed = once(lines, "line", { signal: AbortSignal.timeout(15_000) });
    server.stdin.write(
      JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n",
    );
    const reply = JSON.parse((await parsed)[0]);
    assert.equal(reply.id, id);
    assert.equal(reply.error, undefined);
    return reply.result;
  };
  const hello = await call("initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "shipwitness-smoke", version: "1" },
  });
  assert.equal(hello.serverInfo.version, version);
  server.stdin.write(
    '{"jsonrpc":"2.0","method":"notifications/initialized"}\n',
  );
  const tools = await call("tools/list", {});
  assert(tools.tools.some(({ name }) => name === "list_checks"));
  console.log(
    `Installed shipwitness@${version} from npm on ${process.platform}, verified local evidence and negotiated MCP stdio`,
  );
} finally {
  if (server && server.exitCode === null) {
    const exited = once(server, "exit", {
      signal: AbortSignal.timeout(3_000),
    }).catch(() => undefined);
    server.kill();
    await exited;
  }
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
}
