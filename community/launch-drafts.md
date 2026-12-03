# ShipWitness launch drafts

## Hacker News

**Title** Show HN: ShipWitness records what actually passed before an AI coding task ships

I built ShipWitness after seeing coding agents call a task finished while tests were still broken. It runs local checks and records which ones passed, failed, timed out, or were skipped. A skipped mandatory check fails the release policy.

You can start by scanning a project without running its scripts. For npm projects, Docker mode can run approved scripts offline. The repo includes a failing-to-passing demo, benchmark details, and a reusable GitHub Action.

I’d like feedback on cases where the existing checks report inconclusive evidence, especially unusual project layouts and release checks that take several minutes.

https://github.com/saifmodan2006/ShipWitness

## Reddit

I’m testing an MIT-licensed tool that checks an AI-generated change before a coding agent calls it shipped. ShipWitness records results locally, shows what got skipped, and can make a few checks mandatory. There’s a tiny example where the generated application fails a pricing test, then passes after the fix.

If you maintain a Node project, I’d be interested in which one or two checks would make a release gate useful in your workflow.

https://github.com/saifmodan2006/ShipWitness

## LinkedIn

I built ShipWitness to make “the tests passed” a claim you can inspect. It records local check results, connects them to release requirements, and gives teams a shareable summary without uploading raw logs or screenshots.

The open-source repository includes a CLI, a reusable GitHub Action, a local dashboard, and a demonstration that follows one defect from a failed check to a verified fix.

https://github.com/saifmodan2006/ShipWitness

## X

ShipWitness records the checks behind “ready to ship.” Local evidence, mandatory checks, a GitHub Action, and a demo that goes from failing test to verified fix. MIT licensed.

https://github.com/saifmodan2006/ShipWitness

## Developer communities

ShipWitness is a local-first verification CLI for release checks. Start with the example, inspect the saved report, and try a small project with `shipwitness verify --only secrets`. If your project uses an uncommon package manager, monorepo layout, or release policy, a minimal reproduction would help improve coverage.

https://saifmodan2006.github.io/ShipWitness/
