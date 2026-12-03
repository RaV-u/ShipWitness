# Distribution checklist

1. Confirm the npm tarball and the GitHub release correspond to the reviewed tag.
2. Validate the MCP manifest, publish after npm, and check the exact registry version.
3. Test client configuration separately from a live model session.
4. Verify each directory listing before adding public badges or claiming publication.

| Channel                           | Status                                                                                                | Next required check                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| npm                               | 0.1.0 published                                                                                       | Approve and verify 0.1.1                               |
| Official MCP Registry             | 0.1.1 manifest prepared                                                                               | Publish after npm and verify exact version             |
| Skills.sh                         | Ten skills discovered and installed with the CLI                                                      | Verify public listing before adding a badge            |
| Glama                             | Directory checked                                                                                     | Verify automatic indexing after registry publication   |
| Smithery                          | Eligibility review                                                                                    | Confirm a local stdio listing route before submission  |
| GitHub Marketplace                | [Standalone Action released](https://github.com/saifmodan2006/shipwitness-action/releases/tag/v0.1.0) | Repository owner reviews Marketplace terms and listing |
| Hacker News, DEV and Product Hunt | Launch material prepared for review                                                                   | Owner review and platform submission                   |

The desktop dashboard, GitHub documentation and npm CLI remain local-first. Remote execution is outside the distribution design.
