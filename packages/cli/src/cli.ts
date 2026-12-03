#!/usr/bin/env node
import { Command, CommanderError, InvalidArgumentError } from "commander";
import { realpath, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  compareRuns,
  detectProject,
  exitStatus,
  htmlReport,
  listRuns,
  planVerification,
  readRun,
  verify,
  version,
  workspacePath,
} from "@shipwitness/core";

const program = new Command()
  .name("shipwitness")
  .description("AI writes. ShipWitness verifies.")
  .version(version)
  .option("-C, --project <directory>", "Workspace directory", ".")
  .showHelpAfterError()
  .exitOverride();
const root = () =>
  realpath(resolve(program.opts<{ project: string }>().project));
const json = (data: unknown) =>
  process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
const items = (value: string) => {
  const list = value.split(",").map((item) => item.trim());
  if (list.some((item) => !/^[a-z][a-z0-9-]{0,63}$/u.test(item)))
    throw new InvalidArgumentError("Expected comma-separated check IDs");
  return [...new Set(list)];
};
function origin(value: string, previous: string[]): string[] {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new InvalidArgumentError("Expected an HTTPS origin");
  }
  if (url.protocol !== "https:" || url.origin !== value)
    throw new InvalidArgumentError("Expected an exact HTTPS origin");
  return [...previous, url.origin];
}

program
  .command("init")
  .description("Create a project configuration")
  .action(async () => {
    const project = await detectProject(await root());
    const mandatory = ["build", "lint", "typecheck", "test"].filter(
      (id) =>
        project.scripts.includes(id) ||
        (id === "typecheck" && project.scripts.includes("type-check")),
    );
    const file = await workspacePath(project.root, "shipwitness.json", true);
    await writeFile(
      file,
      `${JSON.stringify({ mandatory, environment: [], requirements: {} }, null, 2)}\n`,
      { flag: "wx" },
    );
    process.stdout.write("Created shipwitness.json\n");
  });

program
  .command("doctor")
  .description("Detect the project and validate its verification configuration")
  .action(async () => {
    const plan = await planVerification(await root());
    json({
      node: process.version,
      ...plan.view,
      documentedAdapters: ["npm", "pnpm"],
      chromiumInstalled: await chromiumAvailable(),
    });
  });

async function chromiumAvailable() {
  const { chromium } = await import("playwright");
  const { access } = await import("node:fs/promises");
  return access(chromium.executablePath()).then(
    () => true,
    () => false,
  );
}

program
  .command("verify")
  .description("Execute a verification plan and store its evidence")
  .option("--plan", "Preview the read-only execution plan")
  .option(
    "--approve",
    "Authorize project scripts with the current user’s permissions",
  )
  .option(
    "--allow-network",
    "Authorize configured loopback checks and package-manager auditing",
  )
  .option(
    "--allow-origin <origin>",
    "Allow an exact HTTPS origin (repeatable)",
    origin,
    [],
  )
  .option(
    "--only <checks>",
    "Run selected check IDs, including prerequisites",
    items,
  )
  .option("--mandatory <checks>", "Require additional check IDs to pass", items)
  .option("--changed", "Scope compatible checks to Git changes")
  .option("--base <ref>", "Compare changes to this Git reference")
  .option("--ci", "Emit a machine-readable JSON result")
  .action(async (options) => {
    if (Boolean(options.base) !== Boolean(options.changed))
      throw new Error("Use --changed and --base together");
    const project = await root();
    const selection = {
      only: options.only,
      base: options.base,
      mandatory: options.mandatory,
    };
    if (options.plan) {
      json((await planVerification(project, selection)).view);
      return;
    }
    const controller = new AbortController();
    const cancel = () => controller.abort();
    process.once("SIGINT", cancel);
    process.once("SIGTERM", cancel);
    try {
      const run = await verify(
        project,
        selection,
        {
          commands: options.approve,
          network: options.allowNetwork,
          origins: options.allowOrigin,
        },
        controller.signal,
      );
      if (options.ci || !process.stdout.isTTY) json(run);
      else (await import("./terminal.js")).printRun(run);
      process.exitCode = controller.signal.aborted ? 130 : exitStatus(run);
    } finally {
      process.off("SIGINT", cancel);
      process.off("SIGTERM", cancel);
    }
  });

program
  .command("report [run]")
  .description("Render a saved run, or compare two runs")
  .option("--format <format>", "json or html", "json")
  .option("--compare <run>", "Compare this run with an earlier run")
  .action(async (id, options) => {
    const project = await root();
    const run = id ? await readRun(project, id) : (await listRuns(project))[0];
    if (!run) throw new Error("No recorded verification runs");
    if (options.compare && options.format !== "json")
      throw new Error("Comparison requires JSON format");
    if (options.compare)
      json(compareRuns(await readRun(project, options.compare), run));
    else if (options.format === "html")
      process.stdout.write(`${htmlReport(run)}\n`);
    else if (options.format === "json") json(run);
    else throw new Error("Report format must be json or html");
  });

program
  .command("dashboard")
  .description("Serve saved verification runs on loopback")
  .option(
    "--port <port>",
    "TCP port (0 selects an available port)",
    (value) => {
      if (!/^\d{1,5}$/u.test(value) || Number(value) > 65535)
        throw new InvalidArgumentError("Expected a port between 0 and 65535");
      return Number(value);
    },
    4178,
  )
  .action(async ({ port }) => {
    const { startDashboard } = await import("./dashboard.js");
    const server = await startDashboard(await root(), port);
    const address = server.address();
    if (address && typeof address !== "string")
      process.stdout.write(
        `ShipWitness dashboard at http://127.0.0.1:${address.port}\n`,
      );
  });

program
  .command("mcp")
  .description("Serve verification tools over local stdio")
  .option(
    "--allow-execution",
    "Authorize the MCP client to execute previewed plans",
  )
  .option("--approve", "Authorize project scripts in executed MCP plans")
  .option("--allow-network", "Authorize network checks in executed MCP plans")
  .option(
    "--allow-origin <origin>",
    "Allow an exact HTTPS origin (repeatable)",
    origin,
    [],
  )
  .action(async (options) => {
    const { startMcp } = await import("./mcp.js");
    startMcp(
      await root(),
      {
        commands: options.approve,
        network: options.allowNetwork,
        origins: options.allowOrigin,
      },
      Boolean(options.allowExecution),
    );
  });

try {
  await program.parseAsync();
} catch (error) {
  if (error instanceof CommanderError)
    process.exitCode = error.exitCode === 0 ? 0 : 2;
  else {
    const message = error instanceof Error ? error.message : "";
    const safeErrors = new Set([
      "No recorded verification runs",
      "Use --changed and --base together",
      "Comparison requires JSON format",
      "Report format must be json or html",
      "Invalid Git base reference",
      "Git base does not resolve to a commit",
      "Changed verification requires a Git working tree with a commit",
      "Changed verification requires a Git checkout without configured filters",
      "Unknown check",
      "Unknown check in policy or requirements",
    ]);
    process.stderr.write(
      `shipwitness: ${safeErrors.has(message) ? message : "Could not complete the request. Check the project path, configuration, and command options."}\n`,
    );
    process.exitCode = 2;
  }
}
