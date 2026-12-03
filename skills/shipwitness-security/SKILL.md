---
name: shipwitness-security
description: Review local credential hygiene and dependency advisories before release. Use when a secret scan, npm audit, or safe evidence export is requested.
---

# ShipWitness security

1. Run the read-only secret scan locally. Treat omitted files and timeouts as coverage gaps and do not mark them clean.
2. Run dependency auditing only with explicit script and network authorization. Report the severity threshold and whether the audit reached a registry.
3. Export a shareable report. Record run IDs and sanitized counts, with no credential values, screenshot pixels, or raw logs.
