---
name: shipwitness-ci
description: Diagnose a workflow failure or unexpected release policy result.
---

# ShipWitness ci

1. Compare the run's policy, check statuses, platform, and configuration hash. Reproduce the failing check locally with approved effects.
2. Use the verified project root. Preview commands with `shipwitness verify --plan` and keep local evidence private.
3. Record evidence. CI run link, local run ID, check status, and relevant sanitized evidence.

A skipped mandatory check fails policy. Record runner or registry errors when behavior cannot be reproduced.
