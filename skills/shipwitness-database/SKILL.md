---
name: shipwitness-database
description: Review declared SQL migrations for destructive changes.
---

# ShipWitness database

1. Select the local migrations check and inspect flagged operations with a qualified reviewer.
2. Use the verified project root. Preview commands with `shipwitness verify --plan` and keep local evidence private.
3. Record evidence. Run ID, migration check status, and reviewed operations with synthetic examples where possible.

Treat pattern matches as heuristic. Escalate locking, data-dependent effects, and engine compatibility separately.
