# Contributing to ShipWitness

Use Node.js 24 and pnpm 11.25.0. After cloning, run `pnpm install --frozen-lockfile`.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

Enable browser integration tests with `SHIPWITNESS_BROWSER_TESTS=1` after installing Chromium. Use loopback fixtures and synthetic data. Verify a good and a broken case for changes in verification behavior.

Run `pnpm changeset` when changes should be included in the next npm release. Review [SECURITY.md](SECURITY.md) before adding command, filesystem, or network effects.

Start with the repository's [good-first-issue queue](https://github.com/saifmodan2006/ShipWitness/labels/good%20first%20issue). Describe the observed behavior, provide a reproducible fixture, and include both passing and failing outcomes where relevant. Keep raw credentials, environment files, and customer screenshots out of issues and pull requests.
