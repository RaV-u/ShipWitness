import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execa } from "execa";

const root = await mkdtemp(join(tmpdir(), "shipwitness-container-smoke-"));
const cli = resolve("packages/cli/dist/cli.js");
try {
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "container-smoke",
      version: "1.0.0",
      scripts: { test: "node verify.cjs" },
    }),
  );
  await writeFile(
    join(root, "package-lock.json"),
    JSON.stringify({
      name: "container-smoke",
      version: "1.0.0",
      lockfileVersion: 3,
      packages: { "": { name: "container-smoke", version: "1.0.0" } },
    }),
  );
  await writeFile(join(root, ".env"), "CONTAINER_SMOKE_TOKEN=synthetic");
  await writeFile(
    join(root, ".npmrc"),
    "//registry.npmjs.org/:_authToken=synthetic",
  );
  await writeFile(
    join(root, "verify.cjs"),
    `
    const assert = require("node:assert/strict");
    const fs = require("node:fs");
    const os = require("node:os");
    assert.equal(process.getuid(), 1000);
    assert.equal(process.env.CONTAINER_SMOKE_TOKEN, undefined);
    for (const file of [".env", ".npmrc", "/var/run/docker.sock", "/input"]) assert.equal(fs.existsSync(file), false);
    assert.deepEqual(Object.keys(os.networkInterfaces()), ["lo"]);
    assert.throws(() => fs.writeFileSync("/etc/shipwitness-smoke", "probe"), { code: /EACCES|EROFS/ });
    fs.writeFileSync("container-created.txt", "disposable");
  `,
  );
  for (const install of [false, true]) {
    const verification = await execa(
      process.execPath,
      [
        cli,
        "-C",
        root,
        "verify",
        "--only",
        "test",
        "--mandatory",
        "test",
        "--approve",
        "--docker",
        ...(install ? ["--docker-install"] : []),
        "--ci",
      ],
      {
        reject: false,
        env: { CONTAINER_SMOKE_TOKEN: "synthetic" },
        timeout: 120_000,
      },
    );
    const run = JSON.parse(verification.stdout);
    if (verification.exitCode !== 0 || !run.policy.passed) {
      throw new Error(JSON.stringify(run.results));
    }
  }
  await execa(
    process.execPath,
    [
      "-e",
      "require('node:assert/strict').equal(require('node:fs').existsSync('container-created.txt'), false)",
    ],
    { cwd: root },
  );
  console.log(
    "Docker smoke passed for offline preparation and separate networked dependency installation",
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
