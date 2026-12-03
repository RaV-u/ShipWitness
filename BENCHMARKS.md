# Verification benchmark

Measured on Windows x64 (build 10.0.26300), Node.js 24.21.0, on December 3, 2026. The script uses a fresh CLI process per measurement, discards one warm-up per scenario, validates the JSON and exit code, then reports five samples. Timings include process startup and package-manager work. Other development checks were running on the same machine.

| Scenario                                                            | Expected exit |   Median |   Sample range |
| ------------------------------------------------------------------- | ------------: | -------: | -------------: |
| Plan built-in checks                                                |             0 | 3,671 ms | 2,707–5,895 ms |
| Working fixture with npm build, test and secret scan                |             0 | 6,233 ms | 4,627–7,944 ms |
| Broken fixture with build, test, environment and migration failures |             1 | 4,631 ms | 4,116–5,108 ms |

Reproduce after building with `node scripts/benchmark.mjs`.

## Test evidence

The Windows suite passed all 13 tests with Chromium enabled. The instrumented core measured 77.36% line coverage and 67.36% branch coverage. The CLI process tests separately exercised dashboard routes, stdio MCP negotiation and plan authorization. Browser tests detected mobile overflow and page errors, accepted a matching baseline and rejected a changed screenshot. The package smoke test installed and invoked the npm tarball. The project audit reported zero advisories at high or critical severity.

Set `SHIPWITNESS_BROWSER_TESTS=1` and run `pnpm coverage` to reproduce the test run. Browse the GitHub Actions runs for results from hosted runner environments.

The sample scenarios exercise workflows used by the portable skills. A controlled comparison of agent performance with and without the skills remains unmeasured. The benchmark makes no speed or effectiveness claims outside these fixtures.
