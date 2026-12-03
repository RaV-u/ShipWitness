---
name: shipwitness-deployment
description: Run approved read-only HTTP smoke probes after deploying a known revision. Use when deployment health or return shape needs evidence.
---

# ShipWitness deployment

1. Confirm the target commit and the exact approved origin. Select the deployment check and verify the requested endpoints are read-only.
2. Run under explicit network permission. Treat redirects, timeouts, unexpected responses, and denied access as distinct outcomes.
3. Record the release revision, run ID, affected endpoint labels and pass criteria. A passing probe does not establish production-wide availability.
