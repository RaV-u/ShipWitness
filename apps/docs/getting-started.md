# Install and verify

Use Node.js 24 LTS. Install the packaged GitHub release, then run the first check in a project directory.

```sh
npm install --global https://github.com/saifmodan2006/ShipWitness/releases/download/v0.1.0/shipwitness-0.1.0.tgz
shipwitness verify --only secrets
```

To build from source, use pnpm 11.25.0.

```sh
git clone https://github.com/saifmodan2006/ShipWitness.git
cd ShipWitness
pnpm install --frozen-lockfile
pnpm --filter shipwitness... run build
node packages/cli/dist/cli.js -C examples/working verify --plan
node packages/cli/dist/cli.js -C examples/working verify --approve --only build,test,secrets
node packages/cli/dist/cli.js -C examples/working dashboard
```

Open the local dashboard address printed by the last command. Pass the path to a project you control with `-C`, and run `init` there to create the initial configuration.

For Playwright checks, install Chromium explicitly with `pnpm --filter shipwitness exec playwright install chromium`. On Linux, the Playwright `--with-deps` option installs the system browser dependencies.

If your Linux distribution applies its browser sandbox profile to packaged Google Chrome, set `SHIPWITNESS_CHROMIUM_CHANNEL=chrome` to select that installation.

To build an installable package, run `npm pack` inside `packages/cli` after the build. Install the resulting tarball using `npm install --global <tarball>`, then use the `shipwitness` command.
