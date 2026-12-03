# Security policy

Report suspected vulnerabilities privately under the repository's Security tab. Include a minimal example without credentials or personal data.

## Execution boundary

The CLI starts with project scripts and network checks disabled. Use the read-only plan before granting permissions. The engine invokes known executables with argument arrays. An approved package script still runs with the OS user's privileges, can launch descendants, read accessible files or modify the checkout, and can open network connections. The tool is not a sandbox. Use a disposable VM or container for untrusted code, with no mounted credentials and externally enforced network and filesystem restrictions.

Filesystem checks use a canonical project root, reject relative traversal and symlinks, and bound input sizes. These checks assume the workspace does not change maliciously during inspection. They cannot defend against concurrent filesystem replacement by a process with the same privileges. Shut down untrusted processes before inspecting their files.

Endpoint verification restricts protocols and requires HTTP origin approval. Browser checks block ordinary cross-origin routed requests, redirects, WebSockets, and service workers. Browser routing is not network containment. Package-manager audit may use project and local registry configuration. Use externally enforced isolation for hostile sites or workspaces.

Reports omit response bodies and credential matches. Redaction hides known environment values and common credential forms in script logs. Arbitrary output can still encode unknown secrets. Visual testing stores raw PNGs. Keep run storage local and review evidence before sharing it. The GitHub Action uploads sanitized check metadata only.

The dashboard binds to IPv4 loopback and checks the Host header. Anyone with local access can view the dashboard on that machine. MCP uses stdio, fixes the root at startup, and withholds raw logs and screenshot pixels. Only grant MCP execution permissions to a trusted client. No telemetry is sent by ShipWitness.
