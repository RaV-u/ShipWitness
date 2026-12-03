import { randomUUID } from "node:crypto";
import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execa } from "execa";
import { skip, type CheckContext } from "./checks.js";
import type { Outcome } from "./execution.js";
import { readWorkspace, workspacePath } from "./project.js";

export const dockerImage =
  "node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f";

const excluded =
  /^(?:\.git|\.shipwitness|node_modules|\.npmrc|\.yarnrc(?:\.yml)?|\.netrc|\.ssh|\.aws|\.config|\.gnupg|\.env(?:\..*)?|.*\.(?:pem|key|p12|pfx))$/iu;

export async function prepareDockerSource(
  root: string,
  stage: string,
  environmentFile: string,
  signal: AbortSignal,
) {
  let count = 0;
  let bytes = 0;
  const environmentPath = environmentFile.replaceAll("\\", "/");
  async function copy(directory: string, depth: number): Promise<void> {
    if (depth > 20) throw new Error("Docker snapshot exceeds nesting limit");
    const path = directory ? await workspacePath(root, directory) : root;
    for (const entry of await readdir(path, { withFileTypes: true })) {
      signal.throwIfAborted();
      if (++count > 10_000)
        throw new Error("Docker snapshot exceeds entry limit");
      const relative = directory ? `${directory}/${entry.name}` : entry.name;
      if (
        excluded.test(entry.name) ||
        relative === environmentPath ||
        entry.isSymbolicLink()
      )
        continue;
      const target = join(stage, relative);
      if (entry.isDirectory()) {
        await mkdir(target);
        await copy(relative, depth + 1);
      } else if (entry.isFile()) {
        const data = await readWorkspace(root, relative, 10_000_000);
        bytes += data.length;
        if (bytes > 150_000_000)
          throw new Error("Docker snapshot exceeds size limit");
        await writeFile(target, data, { flag: "wx", mode: 0o644 });
      }
    }
  }
  await copy("", 0);
}

const isolationArgs = [
  "--init",
  "--rm",
  "--pull=never",
  "--read-only",
  "--user",
  "1000:1000",
  "--cap-drop=ALL",
  "--security-opt=no-new-privileges",
  "--pids-limit=128",
  "--memory=1g",
  "--memory-swap=1g",
  "--cpus=2",
  "--ulimit",
  "nofile=1024:1024",
  "--tmpfs",
  "/tmp:rw,nosuid,nodev,size=256m,mode=1777",
  "--env",
  "CI=true",
  "--env",
  "HOME=/home/node",
  "--env",
  "npm_config_userconfig=/dev/null",
  "--env",
  "npm_config_cache=/tmp/npm",
  "--log-driver=none",
];

export async function dockerScript(
  script: string,
  { project, options, permissions, signal }: CheckContext,
): Promise<Outcome> {
  if (project.manager !== "npm")
    return skip("Docker script execution currently supports npm projects");
  if (!["build", "lint", "typecheck", "type-check", "test"].includes(script))
    throw new Error("Invalid isolated script");
  if (
    permissions.dockerInstall &&
    !project.lockfiles.some((name) =>
      ["package-lock.json", "npm-shrinkwrap.json"].includes(name),
    )
  ) {
    return {
      status: "error",
      message:
        "Docker dependency installation requires a committed npm lockfile",
    };
  }
  const id = `shipwitness-${randomUUID()}`;
  const stage = await mkdtemp(join(tmpdir(), "shipwitness-docker-"));
  let host: string | undefined;
  const docker = (args: string[], cleanup = false) =>
    execa("docker", host ? ["--host", host, ...args] : args, {
      reject: false,
      shell: false,
      maxBuffer: 512_000,
      timeout: cleanup ? 8_000 : options.timeoutMs,
      cancelSignal: cleanup ? undefined : signal,
    });
  function result(
    value: Awaited<ReturnType<typeof docker>>,
    diagnostic: string,
    scriptRun = false,
  ): Outcome {
    const exitCode = value.exitCode;
    return {
      status: value.timedOut
        ? "timeout"
        : exitCode === 0
          ? "passed"
          : scriptRun && exitCode !== undefined && exitCode < 125
            ? "failed"
            : "error",
      message: diagnostic,
      exitCode,
      log: scriptRun
        ? [value.stdout, value.stderr].filter(Boolean).join("\n")
        : undefined,
    };
  }
  try {
    const daemon =
      process.env.DOCKER_HOST ??
      (
        await docker([
          "context",
          "inspect",
          "--format",
          "{{.Endpoints.docker.Host}}",
        ])
      ).stdout;
    if (
      !/^(?:unix:\/\/\/[\w./-]+|npipe:\/\/\/\/\.\/pipe\/[\w.-]+)$/u.test(daemon)
    ) {
      return {
        status: "error",
        message:
          "Docker isolation requires a local Unix socket or Windows named pipe",
      };
    }
    host = daemon;
    if (stage.includes(",") || stage.includes('"'))
      throw new Error("Docker snapshot path cannot contain CSV delimiters");
    await prepareDockerSource(
      project.root,
      stage,
      options.environmentFile,
      signal,
    );
    await chmod(stage, 0o755);
    if (
      (await docker(["image", "inspect", "--format", "{{.Id}}", dockerImage]))
        .exitCode !== 0
    ) {
      return {
        status: "error",
        message:
          "Cannot access the local Docker image. Start Docker and pull the pinned ShipWitness image.",
      };
    }
    if ((await docker(["volume", "create", id])).exitCode !== 0) {
      return {
        status: "error",
        message: "Docker could not create a disposable workspace volume",
      };
    }
    const workspace = [
      "--mount",
      `type=volume,source=${id},target=/home/node`,
      "--workdir",
      "/home/node",
    ];
    const prepare = await docker([
      "run",
      ...isolationArgs,
      "--name",
      `${id}-prepare`,
      "--network",
      permissions.dockerInstall ? "bridge" : "none",
      ...workspace,
      "--mount",
      `type=bind,source=${stage},target=/input,readonly`,
      dockerImage,
      "sh",
      "-ceu",
      permissions.dockerInstall
        ? "cp -R /input/. . && npm ci --ignore-scripts --no-fund --no-audit"
        : "cp -R /input/. .",
    ]);
    if (prepare.exitCode !== 0)
      return result(
        prepare,
        permissions.dockerInstall
          ? "Docker preparation failed. Check the lockfile, registry access, and build prerequisites."
          : "Docker could not copy the workspace into its disposable volume.",
      );
    const run = await docker([
      "run",
      ...isolationArgs,
      "--name",
      `${id}-check`,
      "--network",
      "none",
      ...workspace,
      dockerImage,
      "npm",
      "run",
      script,
    ]);
    return result(
      run,
      run.exitCode === 0
        ? `${script} passed in Docker`
        : `${script} did not pass in Docker`,
      true,
    );
  } finally {
    // A cancelled CLI process can leave the container running until Docker removes it.
    if (host) {
      await docker(["rm", "-f", `${id}-prepare`, `${id}-check`], true);
      await docker(["volume", "rm", id], true);
    }
    await rm(stage, { recursive: true, force: true });
  }
}
