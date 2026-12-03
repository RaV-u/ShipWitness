import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execa } from "execa";

const root = await mkdtemp(join(tmpdir(), "shipwitness-demo-"));
const directory = resolve(process.argv[2] ?? "generated-demo-candidate");
const prompt =
  "Generate a tiny portable Node.js rate quote application and a node:test test, no dependencies. The application exports a function quote(minutes) that should return the price in integer cents, at 250 cents per minute. Write an initial implementation with an intentional bug: it uses 200 cents per minute. Write a test that expects quote(3) to be 750. Also produce a fixed implementation that uses 250 cents per minute. Do not use tools or access any files. Return the three file contents in the supplied JSON schema.";
const schema = {
  type: "object",
  additionalProperties: false,
  required: ["broken", "fixed", "test"],
  properties: {
    broken: { type: "string" },
    fixed: { type: "string" },
    test: { type: "string" },
  },
};
try {
  const schemaFile = join(root, "schema.json");
  const output = join(root, "response.json");
  await writeFile(schemaFile, JSON.stringify(schema));
  await execa(
    "codex",
    [
      "--ask-for-approval",
      "never",
      "exec",
      "--ignore-user-config",
      "--disable",
      "hooks",
      "--disable",
      "plugins",
      "--disable",
      "remote_plugin",
      "--ephemeral",
      "--sandbox",
      "read-only",
      "--skip-git-repo-check",
      "-c",
      'model_reasoning_effort="low"',
      "--output-schema",
      schemaFile,
      "--output-last-message",
      output,
      prompt,
    ],
    { cwd: root, stdin: "ignore", reject: false, timeout: 65_000 },
  );
  const generated = JSON.parse(await readFile(output, "utf8"));
  if (
    Object.values(generated).some(
      (file) => typeof file !== "string" || file.length > 5_000,
    )
  )
    throw new Error("Unexpected generated output");
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, "broken.txt"), generated.broken);
  await writeFile(join(directory, "fixed.txt"), generated.fixed);
  await writeFile(join(directory, "test.txt"), generated.test);
  await writeFile(join(directory, "generation-prompt.txt"), prompt + "\n");
} finally {
  await rm(root, { recursive: true, force: true });
}
