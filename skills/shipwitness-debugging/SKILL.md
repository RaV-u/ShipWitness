---
name: shipwitness-debugging
description: Investigate a failing build, test, or check after a code change.
---

# ShipWitness debugging

1. Read the failed check, reproduce it with a smaller approved selection, then verify the correction with the original selection.
2. Use the verified project root. Preview commands with `shipwitness verify --plan` and keep local evidence private.
3. Record evidence. The failing and corrected run IDs, check statuses, and the smallest useful redacted log excerpt.

If reproduction is intermittent, record the observed frequency and leave the cause unresolved.
