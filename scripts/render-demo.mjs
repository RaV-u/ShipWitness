import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { execa } from "execa";
import { chromium } from "../packages/core/node_modules/playwright/index.mjs";

const temp = await mkdtemp(join(tmpdir(), "shipwitness-demo-video-"));
const source = resolve("examples/ai-generated");
const cli = resolve("packages/cli/dist/cli.js");
const output = resolve(process.argv[2] ?? "docs/assets");
const run = (...args) =>
  execa(process.execPath, [cli, "-C", temp, ...args], { reject: false });
try {
  await mkdir(output, { recursive: true });
  await copyFile(join(source, "quote.test.cjs"), join(temp, "quote.test.cjs"));
  await copyFile(join(source, "broken.cjs"), join(temp, "broken.cjs"));
  await writeFile(
    join(temp, "package.json"),
    '{"name":"verified-quote","private":true,"scripts":{"test":"node --test quote.test.cjs"}}',
  );
  const checks = [
    "verify",
    "--only",
    "test",
    "--mandatory",
    "test",
    "--approve",
    "--ci",
  ];
  const fail = await run(...checks);
  assert.equal(fail.exitCode, 1);
  const before = JSON.parse(fail.stdout);
  const beforeEvidence = await run("report", before.id, "--share");
  assert.equal(beforeEvidence.exitCode, 0);
  await copyFile(join(source, "fixed.cjs"), join(temp, "broken.cjs"));
  const pass = await run(...checks);
  assert.equal(pass.exitCode, 0);
  const after = JSON.parse(pass.stdout);
  const afterIntegrity = await run("report", after.id, "--verify-integrity");
  assert.equal(afterIntegrity.exitCode, 0);
  const changed = async (filename) =>
    (await readFile(join(source, filename), "utf8")).trim();
  const format = (record, exit) =>
    `test       ${record.results[0].status.toUpperCase()}\npolicy     ${record.policy.passed ? "PASSED" : "FAILED"}\nexit       ${exit}\nrun        ${record.id}`;
  const steps = [
    [
      8,
      "Inspect the defect",
      "The generated quote app charges 200 cents per minute. The checked requirement is 250.",
      "broken.cjs",
      await changed("broken.cjs"),
      "",
    ],
    [
      9,
      "Run the mandatory test",
      "ShipWitness runs the project's existing npm test script and records the result.",
      "$ shipwitness verify --only test --mandatory test --approve --ci",
      format(before, 1),
      "failed",
    ],
    [
      11,
      "Inspect the saved evidence",
      "The failure is linked to a run ID. The shareable report excludes the raw test log.",
      "$ shipwitness report --share",
      format(before, 1),
      "failed",
    ],
    [
      8,
      "Fix the quote",
      "The fix changes the rate. The original node:test assertion remains in place.",
      "fixed.cjs",
      await changed("fixed.cjs"),
      "",
    ],
    [
      12,
      "Rerun the same check",
      "The mandatory test now passes and the CLI exits successfully.",
      "$ shipwitness verify --only test --mandatory test --approve --ci",
      format(after, 0),
      "passed",
    ],
    [
      12,
      "Verify report integrity",
      "ShipWitness verifies the saved report's SHA-256 checksum.",
      "$ shipwitness report --verify-integrity",
      afterIntegrity.stdout,
      "passed",
    ],
  ];
  const browser = await chromium.launch({ chromiumSandbox: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 608 },
    });
    const entries = [];
    for (const [
      index,
      [seconds, title, subtitle, command, results, status],
    ] of steps.entries()) {
      await page.setContent(`<html lang="en"><meta charset="utf-8"><style>
        *{box-sizing:border-box}body{margin:0;background:#f7f6f2;color:#20211f;font:20px system-ui,sans-serif}
        main{margin:42px 55px}.brand{color:#2449db;font-size:20px;font-weight:750;padding-bottom:18px;border-bottom:1px solid #cccbbe}
        h1{font-size:51px;letter-spacing:-2px;line-height:1;margin:28px 0 10px}p{margin:0 0 26px;color:#595b56}
        .terminal{background:#20232b;color:#f2f3f8;border-left:5px solid #2449db;min-height:278px}
        .cmd{padding:17px 21px;border-bottom:1px solid #555969;font:16px Consolas,monospace}
        pre{padding:19px 21px;margin:0;font:20px/1.5 Consolas,monospace;white-space:pre-wrap}
        [data-status=failed]{color:#ffb3b7}[data-status=passed]{color:#98dfa9}
        footer{margin-top:18px;color:#595b56;font-size:15px}
      </style><main><div class="brand">ShipWitness</div><h1></h1><p></p><div class="terminal"><div class="cmd"></div><pre></pre></div><footer></footer></main></html>`);
      await page.evaluate(
        ({ title, subtitle, command, results, status, index }) => {
          document.querySelector("h1").textContent = title;
          document.querySelector("p").textContent = subtitle;
          document.querySelector(".cmd").textContent = command;
          document.querySelector("pre").textContent = results;
          document.querySelector("pre").dataset.status = status;
          document.querySelector("footer").textContent =
            `Step ${index + 1} of 6 · Recorded verification`;
        },
        { title, subtitle, command, results, status, index },
      );
      const frame = `frame-${index}.png`;
      await page.screenshot({ path: join(temp, frame) });
      entries.push(`file '${frame}'\nduration ${seconds}`);
    }
    entries.push("file 'frame-5.png'");
    await writeFile(join(temp, "frames.txt"), entries.join("\n") + "\n");
  } finally {
    await browser.close();
  }
  await execa(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "concat",
      "-safe",
      "1",
      "-i",
      "frames.txt",
      "-t",
      "60",
      "-vf",
      "fps=25",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      join(output, "verification-demo.mp4"),
    ],
    { cwd: temp },
  );
  await execa(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-i",
      join(output, "verification-demo.mp4"),
      "-vf",
      "fps=1,scale=720:-2",
      "-loop",
      "0",
      join(output, "verification-demo.gif"),
    ],
    { cwd: temp },
  );
  console.log(`Recorded failed run ${before.id} and passed run ${after.id}`);
} finally {
  await rm(temp, { recursive: true, force: true, maxRetries: 3 });
}
