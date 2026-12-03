# Verification benchmark

Measured on Windows x64 (build 10.0.26300), Node.js 24.21.0, on December 3, 2026. The script uses a fresh CLI process per measurement, discards one warm-up per scenario, validates the JSON and exit code, then reports five samples. Timings include process startup and package-manager work. Other development checks were running on the same machine.

| Scenario                                                            | Expected exit |   Median |    Sample range |
| ------------------------------------------------------------------- | ------------: | -------: | --------------: |
| Plan built-in checks                                                |             0 | 2,144 ms |  2,067–2,866 ms |
| Working fixture with npm build, test and secret scan                |             0 | 8,006 ms | 6,858–10,822 ms |
| Broken fixture with build, test, environment and migration failures |             1 | 7,877 ms |  4,902–9,201 ms |

Reproduce after building with `node scripts/benchmark.mjs`.

## Test evidence

The release-candidate Windows suite passed all 24 tests with Chromium enabled. The instrumented core measured 91.08% line coverage and 83.56% branch coverage, including the Docker adapter tests. The CLI process tests exercised dashboard routes, MCP negotiation, plan authorization and completion-gate invalidation. The package smoke test installed the npm tarball and verified a fresh project. The GitHub CI matrix runs the same test suite on Linux, macOS and Windows, and runs an additional real Docker smoke test on Linux.

Set `SHIPWITNESS_BROWSER_TESTS=1` and run `pnpm coverage` to reproduce the test run. Browse the GitHub Actions runs for results from hosted runner environments.

## Public application corpus

The [isolated benchmark](https://github.com/saifmodan2006/ShipWitness/actions/runs/47067778810) ran 40 disposable, offline Linux containers. It tested clean and injected controls on 20 public reference applications from TodoMVC and Next.js. [Raw per-case results](benchmarks/public-results.json) include every source revision, status, exit code, and wall time.

| Observation                                       | Measured result |
| ------------------------------------------------- | --------------: |
| Clean controls that passed all selected checks    |         16 / 20 |
| Clean controls with an inconclusive secret scan   |          4 / 20 |
| Injected controls with all three defects detected |         20 / 20 |
| Incorrect failing statuses on clean controls      |      0 observed |
| Median wall time per clean control                |          904 ms |
| Median wall time per injected control             |          893 ms |

The injected defects were a missing environment key, destructive SQL, and a synthetic credential-shaped string. The clean controls use the upstream source plus safe counterparts. The benchmark did not run the upstream build scripts or verify the apps' business behavior. The four inconclusive scans are coverage gaps and are counted separately from false positives.

Reproduce on a Linux Docker runner using the public application benchmark workflow. The workflow builds the npm tarball, installs it once, mounts the package and source read-only, and verifies each copy with networking disabled.

## Controlled agent pilot

Codex CLI 0.162.1 with GPT-6.1-Sol reviewed a clean and a defective run through MCP. Each case was tested once with the verification skill installed in the disposable project and once without it, using the same prompt. The order was reversed for the defective case.

| Result across two tasks                                | Without skill | With skill |
| ------------------------------------------------------ | ------------: | ---------: |
| Correct answers backed by MCP                          |         2 / 2 |      2 / 2 |
| Defects correctly reported                             |         2 / 2 |      2 / 2 |
| False positives                                        |             0 |          0 |
| Provider-reported input tokens, including cached input |       109,764 |     93,629 |
| Provider-reported output tokens                        |           344 |        353 |
| Total wall time                                        |     36,581 ms |  35,568 ms |

[Raw Codex results](benchmarks/codex-review-results.json) · [Reproduction harness](scripts/benchmark-agents.mjs)

This pilot measures review of saved evidence. Automated Codex execution was denied by its approval policy. Claude Code discovered the project MCP configuration and required trust approval, and a separate inference attempt returned a provider connection error. No Claude performance comparison was scored. The sample is too small for a general claim about skill effectiveness.
