# R3E Career

A single-player career for [RaceRoom Racing Experience](https://www.raceroom.com): contracts, team
objectives and seasons against the game's AI, with nothing to type in by hand.

Unofficial app, not affiliated with KW Studios. Windows only.

## State of the project

A career in the Renault Clio Cup can be played from start to finish: contracts, 8-round seasons, results
imported from the game, standings and new offers. Version 0.1 is not released yet. See [the current status](docs/STATUS.md) and
[the design spec](docs/superpowers/specs/2026-12-26-career-app-design.md).

## Install

Download `R3E-Career-Setup` from the
[releases page](https://github.com/deggesim/r3e-career/releases). The installer is not signed, so
Windows SmartScreen shows a warning: choose **More info**, then **Run anyway**. The app updates
itself when you close it.

## Develop

Requires Node 22.18 or later.

```bash
npm ci
npm run dev        # start the app
npm run lint
npm test           # unit tests
npm run test:app   # build the app and test it in a real window
npm run race-test  # start a Clio Cup race in RaceRoom and check its result
npm run installer  # Windows installer in dist/
```

## Release

```bash
npm version patch
git push --follow-tags
```

The tag builds the installer and creates a **draft** release on GitHub. Installed copies see the
update only when the draft is published, and only if the repository is public.
