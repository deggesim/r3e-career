# R3E Career

A single-player career for [RaceRoom Racing Experience](https://www.raceroom.com): contracts, team
objectives and seasons against the game's AI, with nothing to type in by hand.

Unofficial app, not affiliated with KW Studios. Windows only.

## State of the project

A career of years, each with up to three championships chosen among 79 series on five levels: contracts,
dated calendars, results imported from the game, standings and new offers. A career started with version 0.1
(one Clio Cup season at a time) is listed but cannot be opened. See [the current status](docs/STATUS.md) and
[the design spec](docs/superpowers/specs/2026-12-27-many-series-design.md).

## Install

Download `R3E-Career-Setup` from the
[releases page](https://github.com/deggesim/r3e-career/releases). The installer is not signed, so
Windows SmartScreen shows a warning: choose **More info**, then **Run anyway**. When it
starts, the app looks for a new version and asks before it downloads and installs it.

## Develop

Requires Node 22.18 or later.

```bash
npm ci
npm run dev        # start the app
npm run lint
npm run dead-code  # unused files, exports and dependencies, import cycles, with fallow
npm test           # unit tests
npm run test:app   # build the app and test it in a real window
npm run game-check # check the series and simulate careers, with RaceRoom installed
npm run race-test  # start a Clio Cup race in RaceRoom and check its result
npm run installer  # Windows installer in dist/
```

## Release

Releases are automated with semantic-release: every push to `master` runs the checks, works out the version
from the [Conventional Commits](https://www.conventionalcommits.org/), updates `CHANGELOG.md`, tags the
commit, publishes the GitHub release and adds the installer to it. Installed copies then offer the update.

Pull requests are squash-merged with a conventional title (`feat: …`, `fix: …`), which CI checks. Do not
edit `version` or `CHANGELOG.md` by hand. The workflow needs the repository secret `SEMANTIC_RELEASE_TOKEN`.
