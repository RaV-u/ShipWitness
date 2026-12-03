import { readFile } from "node:fs/promises";

const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const pkg = await json("packages/cli/package.json");
const manifest = await json("server.json");
const [entry] = manifest.packages;
const core = await readFile("packages/core/src/engine.ts", "utf8");
const changelog = await readFile("CHANGELOG.md", "utf8");
const tag = process.argv[2];

if (
  (tag && tag !== `v${pkg.version}`) ||
  !core.includes(`export const version = "${pkg.version}";`) ||
  !changelog.split("\n").includes(`## ${pkg.version}`) ||
  manifest.name !== pkg.mcpName ||
  manifest.version !== pkg.version ||
  entry.version !== pkg.version ||
  entry.identifier !== pkg.name ||
  entry.transport.type !== "stdio" ||
  entry.packageArguments.map(({ value }) => value).join(" ") !==
    "mcp --registry" ||
  !entry.environmentVariables.some(
    ({ name, isRequired }) => name === "SHIPWITNESS_PROJECT_ROOT" && isRequired,
  )
) {
  throw new Error(
    "Release version, changelog, npm identity, or MCP launch configuration do not agree",
  );
}
console.log(`${pkg.name}@${pkg.version} · ${pkg.mcpName}`);
