import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const dirs = (await readdir("skills", { withFileTypes: true })).filter(
  (entry) => entry.isDirectory(),
);
assert(dirs.length > 0, "Expected at least one skill");
for (const { name } of dirs) {
  const file = await readFile(join("skills", name, "SKILL.md"), "utf8");
  const header = file
    .replaceAll("\r\n", "\n")
    .match(/^---\nname: (.+)\ndescription: (.+)\n---\n([\s\S]+)$/u);
  assert(header, `${name} must have a name, description and instructions`);
  assert.equal(header[1], name, "Skill name must match its directory");
  assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
  assert(name.length <= 64 && header[2].length <= 1024);
  assert(
    /\brun IDs?\b/iu.test(header[3]),
    `${name} must describe verifiable evidence`,
  );
}
console.log(`Validated ${dirs.length} ShipWitness skills`);
