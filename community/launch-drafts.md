# ShipWitness launch drafts

## Hacker News

**Title** Show HN: ShipWitness records what actually passed before an AI coding task ships

I built ShipWitness after seeing coding agents call a task finished while tests were still broken. It runs local checks and records which ones passed, failed, timed out, or were skipped. A skipped mandatory check fails the release policy.

You can start by scanning a project without running its scripts. For npm projects, Docker mode can run approved scripts offline. The repo includes a failing-to-passing demo, benchmark details, and a reusable GitHub Action.

With Node.js 24, run `npx --yes shipwitness@0.1.1 verify --only secrets` in a project you control. I’d like feedback on unfamiliar project layouts and checks that give inconclusive results.

https://github.com/saifmodan2006/ShipWitness

## Reddit

I’m testing an MIT-licensed tool that checks an AI-generated change before a coding agent calls it shipped. ShipWitness records results locally, shows what got skipped, and can make a few checks mandatory. There’s a tiny example where the generated application fails a pricing test, then passes after the fix.

If you maintain a Node project, I’d be interested in which one or two checks would make a release gate useful in your workflow. The [60-second demo](https://github.com/saifmodan2006/ShipWitness/blob/v0.1.1/docs/assets/verification-demo.mp4) shows the exact failure and fix.

https://github.com/saifmodan2006/ShipWitness

## LinkedIn

I built ShipWitness to make “the tests passed” a claim you can inspect. It records local check results, connects them to release requirements, and gives teams a shareable summary without uploading raw logs or screenshots.

The [60-second demo](https://github.com/saifmodan2006/ShipWitness/blob/v0.1.1/docs/assets/verification-demo.mp4) follows a pricing defect from a failed check to a verified fix. I’m looking for feedback from developers trying the CLI or integrating a gate into an existing repository.

https://github.com/saifmodan2006/ShipWitness

## X

ShipWitness records which release checks passed, failed, or were skipped. MIT licensed and local-first. The 60-second demo follows one pricing bug from failed test to verified fix.

https://github.com/saifmodan2006/ShipWitness/blob/v0.1.1/docs/assets/verification-demo.mp4

## Developer communities

ShipWitness is a local-first verification CLI for release checks. Start with the example, inspect the saved report, and try a small project with `shipwitness verify --only secrets`. If your project uses an uncommon package manager, monorepo layout, or release policy, a minimal reproduction would help improve coverage.

https://saifmodan2006.github.io/ShipWitness/

## Product Hunt

**Tagline** Local release evidence for software built with coding agents.

ShipWitness records which checks ran, which passed, and why a release gate failed. Install its CLI from npm, run it inside a project, and inspect the evidence in a local dashboard. The release includes a real generated-code demo and reproducible benchmark results.

**Maker comment** I wanted to see exactly what a coding agent had checked before calling a change ready. The demo starts with a broken test and shows the evidence from the rerun after the fix. If you try it, what would you want the release report to tell you first?

## DEV Community

**Title** From a failing test to release evidence with ShipWitness

Start with the generated pricing demo and run its mandatory test against the broken implementation. Inspect the failed run, apply the rate fix, and rerun the same test. Compare the before and after evidence. The repository publishes both reports, the reproduction commands, and the limits of what the benchmark measures.

**Companion resources** [Reproduce the example](https://github.com/saifmodan2006/ShipWitness/tree/v0.1.1/examples/ai-generated) · [Watch the recorded run](https://github.com/saifmodan2006/ShipWitness/blob/v0.1.1/docs/assets/verification-demo.mp4) · [Share what happened on your project](https://github.com/saifmodan2006/ShipWitness/discussions/5)
