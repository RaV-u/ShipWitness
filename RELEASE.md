# Release ShipWitness

1. Run CI and review the OS matrix, audit, package smoke test, and browser results.
2. Recheck `npm view shipwitness name`. A registry 404 is a point-in-time observation. Verify you can claim the package name before advertising installation.
3. Run `pnpm changeset version`, review the changes, synchronize the CLI version constant with `packages/cli/package.json`, rebuild, and run `node scripts/package-smoke.mjs`.
4. Run `npm pack --dry-run` in `packages/cli` and inspect the files. Publish from an authorized npm account with `npm publish --access public` after approval. Configure npm trusted publishing before automating future releases.
5. Create a GitHub Release for the matching reviewed commit. Include the packaged tarball, changelog and links to the skills directories. A Git tag also gives users a reusable Action reference.
6. After enabling GitHub Pages with GitHub Actions as the source, dispatch the Documentation workflow from `main`.
