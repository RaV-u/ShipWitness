# Integration matrix for ShipWitness 0.1.1

Each guide starts the locally installed stdio server with an absolute project root. All clients require Node.js 24 on the machine running ShipWitness.

The explicit `--project-root` argument requires 0.1.1. With 0.1.0, pass `-C`, the absolute project directory, and then `mcp` after the CLI path.

| Client                               | Configuration | Verified evidence                                                              | Gate                                    |
| ------------------------------------ | ------------- | ------------------------------------------------------------------------------ | --------------------------------------- |
| [Codex](codex)                       | TOML          | Windows live read-only MCP pilot with 0.1.0                                    | Stop adapter tested at the CLI boundary |
| [Claude Code](claude-code)           | JSON          | Project skill installed and MCP entry discovered. Provider calls were blocked. | Stop adapter tested at the CLI boundary |
| [Cursor](cursor)                     | JSON          | Example configuration                                                          | CLI                                     |
| [Gemini CLI](gemini)                 | JSON          | Example configuration                                                          | CLI                                     |
| [OpenCode](opencode)                 | JSON          | Example configuration                                                          | CLI                                     |
| [GitHub Copilot in VS Code](copilot) | JSON          | Example configuration                                                          | CLI                                     |
| [Windsurf](windsurf)                 | JSON          | Example configuration                                                          | CLI                                     |
| [Cline](cline)                       | JSON          | Example configuration                                                          | CLI                                     |
| [Roo Code](roo-code)                 | JSON          | Example configuration                                                          | CLI                                     |

Live compatibility can vary with client version, workspace trust and approval settings. Read-only protocol tests cover the ShipWitness server independently of the clients above. Review the repository's published benchmark for pilot methods and raw results.
