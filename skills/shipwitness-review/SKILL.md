---
name: shipwitness-review
description: Review changed files and connect review findings to reproducible verification evidence. Use when evaluating a branch, diff, or pull request.
---

# ShipWitness review

1. Identify the comparison revision and review `shipwitness verify --plan --changed --base <ref>`. Remember some checks still run against the whole project.
2. Run the approved scope and inspect unmet checks before making a recommendation. Separate what the check observed from a reviewer inference.
3. Report the compared commit, run ID, risk, and actionable next check. Flag changes outside the selected checks.
