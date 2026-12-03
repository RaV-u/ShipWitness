import { chmod, mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { execa } from "execa";

const image =
  "node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f";
const corpus = [
  {
    repository: "tastejs/todomvc",
    commit: "ff43b02e59dfa604386bb382034b2cd07c2bcd8a",
    paths: [
      "javascript-es5",
      "javascript-es6",
      "jquery",
      "backbone",
      "angular",
      "elm",
      "lit",
      "mithril",
      "preact",
      "react",
      "svelte",
      "vue",
      "web-components",
      "typescript-react",
    ].map((name) => `examples/${name}`),
  },
  {
    repository: "vercel/next.js",
    commit: "822a20a8b16a1f36d78f89c6039a8732c063390a",
    paths: [
      "hello-world",
      "with-jest",
      "with-jest-babel",
      "with-redux",
      "with-sass",
      "with-vitest",
      "with-typescript",
      "with-typescript-graphql",
      "with-typescript-types",
      "with-zustand",
    ].map((name) => `examples/${name}`),
  },
];
const isolate = [
  "--rm",
  "--init",
  "--pull=never",
  "--network=none",
  "--read-only",
  "--user",
  "1000:1000",
  "--cap-drop=ALL",
  "--security-opt=no-new-privileges",
  "--pids-limit=100",
  "--memory=512m",
  "--memory-swap=512m",
  "--cpus=1",
  "--tmpfs",
  "/tmp:rw,nosuid,nodev,size=192m,mode=1777",
];
const output = resolve(process.argv[2] ?? "benchmarks/public-results.json");
const root = await mkdtemp(join(tmpdir(), "shipwitness-public-bench-"));
const results = [];
await chmod(root, 0o755);
try {
  const { stdout } = await execa(
    "npm",
    ["pack", "--json", "--ignore-scripts", "--pack-destination", root],
    { cwd: resolve("packages/cli") },
  );
  const [pack] = JSON.parse(stdout);
  const consumer = join(root, "consumer");
  await mkdir(consumer);
  await execa(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-fund",
      "--no-audit",
      join(root, pack.filename),
    ],
    { cwd: consumer },
  );
  const metadata = join(root, "metadata");
  await mkdir(metadata);
  const expected = ["environment", "migrations", "secrets"];
  const setup = [
    "mkdir /tmp/project && cp -R /source/. /tmp/project/;",
    "cp /metadata/shipwitness.json /tmp/project/shipwitness.json;",
    'if [ "$1" = clean ]; then',
    "printf 'SHIPWITNESS_BENCH_REQUIRED=synthetic\n' > /tmp/project/.env.shipwitness && ",
    "printf 'CREATE TABLE example (id int);\n' > /tmp/project/shipwitness-bench.sql;",
    "else printf 'DROP TABLE example;\n' > /tmp/project/shipwitness-bench.sql && ",
    "printf '%s%s\n' ghp_ qa7f992912457a7dfbc6ecbd32de5d99 > /tmp/project/shipwitness-bench-token.txt; fi;",
    "node /consumer/node_modules/shipwitness/dist/cli.js -C /tmp/project verify --only environment,migrations,secrets --ci",
  ].join(" ");
  // Use a benchmark-specific file to avoid reading or overwriting any upstream environment samples.
  await writeFile(
    join(metadata, "shipwitness.json"),
    JSON.stringify({
      mandatory: expected,
      environment: ["SHIPWITNESS_BENCH_REQUIRED"],
      environmentFile: ".env.shipwitness",
      migrations: ["shipwitness-bench.sql"],
    }),
  );
  for (const [index, { repository, commit, paths }] of corpus.entries()) {
    const checkout = join(root, `source-${index}`);
    await mkdir(checkout);
    const git = (...args) =>
      execa("git", args, { cwd: checkout, timeout: 180_000 });
    await git("init", "-q");
    await git(
      "remote",
      "add",
      "origin",
      `https://github.com/${repository}.git`,
    );
    await git("sparse-checkout", "set", "--cone", ...paths);
    await git("fetch", "--depth=1", "--filter=blob:none", "origin", commit);
    await git("checkout", "--detach", "FETCH_HEAD");
    for (const path of paths) {
      for (const caseId of ["clean", "injected"]) {
        const start = performance.now();
        const proc = await execa(
          "docker",
          [
            "run",
            ...isolate,
            "--mount",
            `type=bind,source=${join(checkout, path)},target=/source,readonly`,
            "--mount",
            `type=bind,source=${metadata},target=/metadata,readonly`,
            "--mount",
            `type=bind,source=${consumer},target=/consumer,readonly`,
            image,
            "sh",
            "-ceu",
            setup,
            "fixture",
            caseId,
          ],
          { reject: false, timeout: 100_000 },
        );
        let run;
        try {
          run = JSON.parse(proc.stdout);
        } catch {
          /* Execution failures are reported as unmeasured cases. */
        }
        const statuses = Object.fromEntries(
          run?.results.map(({ id, status }) => [id, status]) ?? [],
        );
        const entry = {
          repository,
          commit,
          path,
          case: caseId,
          elapsedMs: Math.round(performance.now() - start),
          exitCode: proc.exitCode ?? null,
          statuses,
        };
        results.push(entry);
        console.log(JSON.stringify(entry));
      }
    }
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(
    output,
    JSON.stringify(
      { image, packageVersion: pack.version, corpus, results },
      null,
      2,
    ) + "\n",
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
