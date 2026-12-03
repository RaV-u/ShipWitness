---
name: shipwitness-ci
description: Diagnose a failing ShipWitness check in GitHub Actions or compare CI and local verification evidence. Use when checkout, runtime, approval, or mandatory-check behavior differs.
---

# ShipWitness ci

1. Read the sanitized job report and compare the commit, configuration hash, required checks, Node version and operating system.
2. Reproduce the smallest relevant verification plan under the CI permissions. Keep untrusted pull request checks out of privileged workflows.
3. Report both run IDs, the first differing check and the reproducible command. Classify missing and unapproved effects separately from failures.
