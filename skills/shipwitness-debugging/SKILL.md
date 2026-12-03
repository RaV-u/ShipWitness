---
name: shipwitness-debugging
description: Investigate a failing ShipWitness check, identify a reproducible defect, and collect evidence after fixing it.
---

# ShipWitness debugging

1. Choose the first failing mandatory check. Inspect its redacted local log and reproduce only that check with the same configuration.
2. Make the smallest supported fix. Rerun the failing check, then the original mandatory set to catch interactions.
3. Record before and after run IDs and the first differing observation. If the failure is intermittent, report repetition counts and remaining uncertainty.
