# Distribution checklist

1. Confirm the npm tarball and the GitHub release correspond to the reviewed tag.
2. Validate the MCP manifest, publish after npm, and check the exact registry version.
3. Test client configuration separately from a live model session.
4. Verify each directory listing before adding public badges or claiming publication.

| Channel                           | Status                                                                                                                     | Next required check                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| npm                               | [0.1.1 published](https://www.npmjs.com/package/shipwitness/v/0.1.1)                                                       | Verify installs for the next release                   |
| Official MCP Registry             | [0.1.1 active](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.saifmodan2006%2Fshipwitness/versions/0.1.1) | Verify the manifest for the next release               |
| Skills.sh                         | Ten skills discovered and installed with the CLI                                                                           | Verify public listing before adding a badge            |
| Glama                             | Source repository submission is available                                                                                  | Submit the GitHub repository and verify the listing    |
| Smithery                          | Current directory reviewed                                                                                                 | Confirm a local stdio submission route                 |
| GitHub Marketplace                | [Standalone Action released](https://github.com/saifmodan2006/shipwitness-action/releases/tag/v0.1.0)                      | Repository owner reviews Marketplace terms and listing |
| Hacker News, DEV and Product Hunt | Launch material prepared for review                                                                                        | Owner review and platform submission                   |

The desktop dashboard, GitHub documentation and npm CLI remain local-first. Remote execution is outside the distribution design.

Glama accepts open-source MCP servers from a GitHub repository. Its automatic MCP Registry sync for hosted connectors applies to Streamable HTTP endpoints. ShipWitness uses local stdio. [Glama submission requirements](https://glama.ai/mcp/faq)

## Contributor roadmap

- Add CI coverage for the [published MCP configuration examples](https://github.com/saifmodan2006/ShipWitness/issues/4).
- Improve the [dashboard's filtered empty state](https://github.com/saifmodan2006/ShipWitness/issues/2) and add [monorepo](https://github.com/saifmodan2006/ShipWitness/issues/3) and [Compose](https://github.com/saifmodan2006/ShipWitness/issues/1) recipes.
- Extend benchmark coverage with build and runtime checks on pinned public fixtures. Track clean controls, seeded defects, false positives, and inconclusive runs separately.
