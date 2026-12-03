# MCP and agent skills

Add the local Node executable as a stdio server. The default mode provides detection, listing, plans, run summaries, evidence metadata, historical comparison and policy evaluation.

```toml
[mcp_servers.shipwitness]
command = "node"
args = ["/absolute/path/to/ShipWitness/packages/cli/dist/cli.js", "-C", "/absolute/path/to/project", "mcp"]
```

The equivalent generic stdio client configuration uses `command: "node"` and the same argument array. Use absolute Windows paths with the escaping required by your client's configuration format.

For a trusted client, append `--allow-execution` to permit running previewed plans. Append `--approve` only for project script access, and `--allow-network` to permit endpoint checks and audits. An execution call must include the hash of the last plan for that connection. The server checks the hash again and consumes it before execution.

The source repository ships portable skills under `skills/`. Copy the selected skill directory into the skills directory supported by your agent. Each skill gives evidence and failure handling expectations. The workflows can also be followed in any agent that can invoke the CLI. See the repository benchmark for the scope of validation.
