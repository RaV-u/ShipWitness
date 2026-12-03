# Distribution checklist

1. Confirm the npm tarball and the GitHub release correspond to the reviewed tag.
2. Validate the MCP manifest, publish after npm, and check the exact registry version.
3. Test client configuration separately from a live model session.
4. Verify each directory listing before adding public badges or claiming publication.

| Channel                           | Status                                                                                                                     | Next required check                                  |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| npm                               | [0.1.1 published](https://www.npmjs.com/package/shipwitness/v/0.1.1)                                                       | Verify installs for the next release                 |
| Official MCP Registry             | [0.1.1 active](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.saifmodan2006%2Fshipwitness/versions/0.1.1) | Verify the manifest for the next release             |
| Skills.sh                         | Ten skills installed with the CLI. The public repository profile returned 404.                                             | Verify public indexing before adding a badge         |
| Glama                             | Add Server requires a signed-in Glama account                                                                              | Sign in, submit the source repository, and verify it |
| Smithery                          | Current directory reviewed. A self-serve local stdio submission route remains unverified.                                  | Check for a compatible directory submission route    |
| GitHub Marketplace                | GitHub recognizes the root Action on the existing release. The publishing checkbox is disabled.                            | Owner accepts the Marketplace Developer Agreement    |
| Hacker News, DEV and Product Hunt | Launch material prepared for review                                                                                        | Owner review and platform submission                 |

The desktop dashboard, GitHub documentation and npm CLI remain local-first. Remote execution is outside the distribution design.

In the maintenance check, `npx skills@1.10.0 find ShipWitness` returned no results. Installing directly from the GitHub source still worked in a disposable project. [Skill source and installation instructions](../skills)

Glama accepts open-source MCP servers from a GitHub repository. Its automatic MCP Registry sync for hosted connectors applies to Streamable HTTP endpoints. ShipWitness uses local stdio. [Glama submission requirements](https://glama.ai/mcp/faq)

Smithery retired its connection service, accounts, and CLI in October 2026. Its directory now runs through Arcade. [Smithery service update](https://www.smithery.ai/future)

## Contributor roadmap

- Add CI coverage for the [published MCP configuration examples](https://github.com/saifmodan2006/ShipWitness/issues/4).
- Expand the [Node.js 22 runtime checks](https://github.com/saifmodan2006/ShipWitness/issues/6) across platforms and verify dependency requirements.
- Improve the [dashboard's filtered empty state](https://github.com/saifmodan2006/ShipWitness/issues/2) and add [monorepo](https://github.com/saifmodan2006/ShipWitness/issues/3) and [Compose](https://github.com/saifmodan2006/ShipWitness/issues/1) recipes.
- Extend benchmark coverage with build and runtime checks on pinned public fixtures. Track clean controls, seeded defects, false positives, and inconclusive runs separately.
