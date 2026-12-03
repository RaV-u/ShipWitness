---
name: shipwitness-verification
description: Verify a local software change before declaring it ready to merge or release. Use when the user asks for proof that checks passed, for a release decision, or for a completion gate.
---

# ShipWitness verification

1. Identify the approved workspace and mandatory checks. Run `shipwitness verify --plan` before approving any scripts or network effects.
2. Run the planned checks with the permission the operator granted. Use `shipwitness gate` only after a verification against `--changed --base HEAD`.
3. Report the run ID, mandatory outcomes, and unverified items. A skipped, errored, or timed-out mandatory check leaves the gate closed.
