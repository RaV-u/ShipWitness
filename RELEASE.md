# Release ShipWitness

1. Update the CLI package version, core version, `server.json` and `CHANGELOG.md`. Run `node scripts/release-check.mjs v0.1.1` with the intended tag.
2. Verify the exact commit with the cross-platform Quality workflow. Create the version tag on main after reviewing those results.
3. Configure npm trusted publishing for owner `saifmodan2006`, repository `ShipWitness`, workflow `publish.yml`, environment `npm-release`. Authorize direct publish for the protected workflow. The environment requires an owner review and only allows main.
4. Run Publish ShipWitness from main with the exact tag. Leave Publish disabled to build, validate and inspect the archive without external publication. Enable it for the reviewed release, then approve the protected job.
5. The workflow verifies the tag, builds and checks the tarball, publishes to npm with provenance, confirms the public tarball integrity, validates and publishes the MCP manifest through OIDC, and checks a clean public install on three platforms.
6. Attach the release workflow tarball and checksum to the GitHub release. Verify the registry listing and live documentation before updating public installation guidance.
