---
name: shipwitness-deployment
description: Check an already-running deployment after a release.
---

# ShipWitness deployment

1. Use a known read-only health URL and explicit operator approval for the exact HTTPS origin. Run deployment smoke verification.
2. Use the verified project root. Preview commands with `shipwitness verify --plan` and keep local evidence private.
3. Record evidence. Run ID, expected health status, and the observed pass, failure, or error.

Report network errors separately. Do not retry against a different origin without approval.
