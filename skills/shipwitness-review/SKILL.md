---
name: shipwitness-review
description: Review a patch and connect findings to reproducible checks.
---

# ShipWitness review

1. Plan changed-file verification with the reviewed Git base. Run the relevant mandatory and approved checks.
2. Use the verified project root. Preview commands with `shipwitness verify --plan` and keep local evidence private.
3. Record evidence. Git base, commit, run ID, and scoped check evidence for actionable findings.

Document untested areas. Only the secret scan currently narrows its file scope from Git changes.
