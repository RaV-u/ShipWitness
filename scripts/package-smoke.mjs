import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execa } from "execa";

const root = await mkdtemp(join(tmpdir(), "shipwitness-package-"));
const npm = (args, cwd) => execa("npm", args, { cwd, stdio: "inherit" });
try {
  await npm(["pack", "--pack-destination", root], resolve("packages/cli"));
  const consumer = join(root, "consumer");
  await mkdir(consumer);
  const { version } = JSON.parse(
    await readFile("packages/cli/package.json", "utf8"),
  );
  await npm(
    ["install", "--ignore-scripts", join(root, `shipwitness-${version}.tgz`)],
    consumer,
  );
  const run = spawnSync(
    process.execPath,
    [
      join(consumer, "node_modules", "shipwitness", "dist", "cli.js"),
      "--version",
    ],
    { encoding: "utf8" },
  );
  if (run.status !== 0 || run.stdout.trim() !== version)
    throw new Error("Installed CLI did not report the expected version");
  console.log(`Installed ShipWitness ${version} from its packed tarball`);
} finally {
  await rm(root, { recursive: true, force: true });
}
