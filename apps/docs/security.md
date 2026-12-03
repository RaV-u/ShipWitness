# Security and troubleshooting

Read the project’s [security policy](https://github.com/saifmodan2006/ShipWitness/blob/main/SECURITY.md) before authorizing execution.

- Preview with `verify --plan`. Scripts require `--approve`, configured network access requires `--allow-network`, and external HTTPS origins require a separate allowlist.
- Run untrusted projects inside an isolated disposable VM or container with an unprivileged user, a scrubbed environment, and independently controlled filesystem and network access. Approved project scripts and their descendants have that user's access. Package managers can read local configuration and fetch anything their permissions allow.
- ShipWitness omits common credentials and known environment values from text outputs. Project-controlled text can still contain secrets in unrecognized formats. Screenshots are raw pixels. Review evidence before sharing.
- SQL checks flag patterns in declared files without connecting to databases. They can miss generated SQL, dialect-specific operations, locking and data-dependent effects. Review high-risk migrations with your team.
- `skipped` records missing configuration, unavailable adapters, permissions or prerequisites. A mandatory skipped check fails policy. `error` indicates the check lacked trustworthy evidence. `timeout` means its deadline elapsed.
- For browser errors, verify Chromium is installed and sandboxing is supported by the host. Serve fixture assets on the configured origin and check that the page has no redirect.
- If a package audit produces an error, check the lockfile, package-manager version and registry availability. A registry error fails the audit.
- Reports accumulate under `.shipwitness`. Keep that directory private and manage retention yourself.
