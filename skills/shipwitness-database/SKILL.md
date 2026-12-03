---
name: shipwitness-database
description: Review declared SQL migrations before release for destructive operations. Use when a migration alters or deletes data or schema.
---

# ShipWitness database

1. Confirm the migration paths belong to the workspace. Run `shipwitness verify --only migrations` before touching a database.
2. Review all flagged statements against the intended data lifecycle. A syntax scan does not establish rollback behavior, locking safety, or deployment readiness.
3. Record the run ID, reviewed paths, and the remaining checks or approvals needed before a release.
