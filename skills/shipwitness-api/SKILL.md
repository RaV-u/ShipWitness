---
name: shipwitness-api
description: Verify status and response contracts for a running HTTP API. Use when a local or approved HTTPS endpoint should return a particular status or JSON field type.
---

# ShipWitness api

1. Review the configured endpoint and expected field types. Use a loopback fixture where possible and obtain approval for other exact HTTPS origins.
2. Preview and run the `api` check. A redirected, unauthorized, or unreachable endpoint lacks evidence. Do not broaden the allowlist to obtain a pass.
3. Record the run ID, expected status or field types, and mismatches. Do not copy response bodies or secrets.
