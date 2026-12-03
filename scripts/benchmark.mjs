import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { release } from "node:os";

const cli = "packages/cli/dist/cli.js";
const iterations = 5;
const scenarios = [
  {
    name: "Plan built-in checks",
    args: ["-C", "examples/working", "verify", "--plan"],
    expected: 0,
  },
  {
    name: "Run two npm scripts and secret scan",
    args: [
      "-C",
      "examples/working",
      "verify",
      "--only",
      "build,test,secrets",
      "--approve",
      "--ci",
    ],
    expected: 0,
  },
  {
    name: "Detect four broken fixture checks",
    args: [
      "-C",
      "examples/broken",
      "verify",
      "--only",
      "build,test,environment,migrations",
      "--approve",
      "--ci",
    ],
    expected: 1,
  },
];
console.log(
  `${process.platform} ${release()} / ${process.arch} / Node ${process.version} / ${iterations} measured runs per scenario`,
);
for (const { name, args, expected } of scenarios) {
  const times = [];
  for (let i = 0; i <= iterations; i++) {
    const start = performance.now();
    const result = spawnSync(process.execPath, [cli, ...args], {
      encoding: "utf8",
    });
    if (result.status !== expected)
      throw new Error(`Unexpected exit code for ${name}`);
    JSON.parse(result.stdout);
    if (i > 0) times.push(Math.round(performance.now() - start));
  }
  times.sort((a, b) => a - b);
  console.log(
    `${name}: median ${times[2]} ms; range ${times[0]}–${times[4]} ms`,
  );
}
