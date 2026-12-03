import { mkdtemp, mkdir, copyFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execa } from "execa";

const project = await mkdtemp(join(tmpdir(), "shipwitness-demo-run-"));
const evidence = resolve(process.argv[2] ?? "benchmarks/demo");
const cli = resolve("packages/cli/dist/cli.js");
const run = (args) =>
  execa(process.execPath, [cli, "-C", project, ...args], { reject: false });
try {
  await mkdir(evidence, { recursive: true });
  await copyFile(
    "examples/ai-generated/quote.test.cjs",
    join(project, "quote.test.cjs"),
  );
  await copyFile(
    "examples/ai-generated/broken.cjs",
    join(project, "broken.cjs"),
  );
  await writeFile(
    join(project, "package.json"),
    '{"name":"quote-demo","private":true,"scripts":{"test":"node --test quote.test.cjs"}}',
  );
  await writeFile(
    join(project, "shipwitness.json"),
    '{"mandatory":["test"],"requirements":{"QUOTE-01":["test"]}}',
  );
  for (const phase of ["before", "after"]) {
    if (phase === "after")
      await copyFile(
        "examples/ai-generated/fixed.cjs",
        join(project, "broken.cjs"),
      );
    const verification = await run([
      "verify",
      "--only",
      "test",
      "--approve",
      "--ci",
    ]);
    const report = JSON.parse(verification.stdout);
    const expected = phase === "before" ? 1 : 0;
    if (
      verification.exitCode !== expected ||
      report.results[0]?.status !== (phase === "before" ? "failed" : "passed")
    )
      throw new Error(`Unexpected demo result: ${phase}`);
    const shared = await run(["report", report.id, "--share"]);
    const integrity = await run(["report", report.id, "--verify-integrity"]);
    if (shared.exitCode !== 0 || integrity.exitCode !== 0)
      throw new Error("Could not export verification evidence");
    await writeFile(join(evidence, `${phase}.json`), shared.stdout + "\n");
    console.log(
      `${phase}: ${report.results[0].status}, exit ${verification.exitCode}, run ${report.id}`,
    );
  }
} finally {
  await rm(project, { recursive: true, force: true });
}
