# ShipWitness

**AI writes. ShipWitness verifies.**

ShipWitness runs software verification locally and records the evidence behind a release decision. Use it to check a project before merging, deploying, or claiming a task is complete.

![ShipWitness dashboard showing three passing checks, two skipped checks, and two verified requirements from the working example](docs/assets/dashboard.png)

## Quick start

Requires Node.js 24 LTS and pnpm 11.25.0. Build from source.

```sh
git clone https://github.com/saifmodan2006/ShipWitness.git
cd ShipWitness
pnpm install --frozen-lockfile
pnpm --filter shipwitness... run build
node packages/cli/dist/cli.js -C examples/working verify --plan
node packages/cli/dist/cli.js -C examples/working verify --approve --only build,test,secrets
node packages/cli/dist/cli.js -C examples/working dashboard
```

Use `-C /path/to/project init` to create a configuration in your own workspace. Run the intentionally broken fixture to see failing build, test, environment and migration checks.

```sh
node packages/cli/dist/cli.js -C examples/broken verify --approve --only build,test,environment,migrations --ci
```

## What it verifies

| Area                    | Evidence                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| Project scripts         | npm and pnpm build, lint, type-check and test output, exit codes and timings                |
| Environment and API     | Missing variable names, HTTP status and JSON field type checks                              |
| Browser and visual      | Desktop and mobile overflow, axe findings, page errors and exact PNG comparison             |
| Security and migrations | Local credential signatures, package-manager advisories and SQL risk patterns               |
| Release decisions       | Mandatory checks, requirement mappings, Git-aware secret scanning and saved run comparisons |

The CLI, dashboard, MCP server, and GitHub Action share the same engine and run format.

```mermaid
flowchart LR
    CLI[CLI] --> Engine[Verification engine]
    MCP[Stdio MCP] --> Engine
    Action[GitHub Action] --> CLI
    Engine --> Checks[Checks and trusted plugins]
    Checks --> Policy[Evidence and release policy]
    Policy --> Runs[(Local JSON and screenshots)]
    Runs --> Reports[JSON and HTML reports]
    Runs --> Dashboard[Loopback dashboard]
```

## Security and limits

Preview plans before approving scripts or network requests. Approved scripts run with the current user's permissions. Use an isolated disposable environment for untrusted projects. Secret and migration checks are heuristic. A skipped mandatory check fails the release policy. See [SECURITY.md](SECURITY.md).

The documentation site can be built locally with `pnpm --filter @shipwitness/docs build`. Read the [CLI](apps/docs/cli.md), [configuration](apps/docs/configuration.md), [MCP and agent skills](apps/docs/agents.md), [GitHub Action](apps/docs/github-actions.md), and [plugin](apps/docs/plugins.md) guides. See [release instructions](RELEASE.md) and [contributor setup](CONTRIBUTING.md).

See [measured benchmarks and test coverage](BENCHMARKS.md). MIT licensed.
