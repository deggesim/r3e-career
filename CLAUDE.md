# R3E Career

Electron app that adds a single-player career to RaceRoom. Windows only.
Read `docs/STATUS.md` first: what works, what was verified on the real game, what comes next.
Design and rules: `docs/superpowers/specs/2026-12-26-career-app-design.md`, and
`2026-12-27-economy-design.md` for damage and money.

## Structure

- `src/core/`: pure rules. No Electron, Node, React, `Math.random()` or `Date.now()` (ESLint checks it).
  `engine.ts` is the way in: `createCareer` and `applyEvent`. `season.ts` derives standings, trust and
  money. `damage.ts` turns the readings of the game into damage.
- `src/main/`: files, dialogs, game launch. `appHost.ts` owns the state; `index.ts` only wires Electron.
  `damageReader.ts` reads the game's shared memory through PowerShell while a round awaits its result.
- `src/preload/`: exposes `window.app` (`getState`, `send`, `onState`, and the window buttons).
- `src/renderer/`: React. Shows the last state and sends commands, never paths, URLs or results.
  React Router (`MemoryRouter`) picks the screen; the screens that depend on the state (game missing, no
  career) stay outside the routes. The window has no frame: `components/TitleBar.tsx`. The built app's CSP blocks `style` attributes in HTML: use CSS modules.
  It lets in only the pictures of RaceRoom's site (`components/Picture.tsx`): cars by livery id, tracks by layout id.
- `src/shared/`: types that cross processes, and the texts: i18next with one file per language in
  `locales/` (`en.json` types the keys), `texts.ts` for the sentences that need logic. The main process owns
  the language and sends it with the state.
- `e2e/`: starts the built app. The main process answers every `https` request there: Playwright's `route()` does not
  see them in Electron.
- `tools/menu-probe.mjs`: records what RaceRoom's menu does. It never clicks.
- `tools/race-test.ts`: starts a real race in RaceRoom and checks grid and result. Run it after a game
  patch. Node runs it directly, so its imports, and those of the files it uses, need the `.ts` extension.

## Rules

- In a result file only `place` gives the order: lapped AI cars have no race time and invalid laps no
  lap time. RaceRoom writes a result even when the player leaves the race: a player without a race time
  has left, one who finishes a lap down has it.
- The `rrre://run` address is not documented. Change its values only after recording them from the menu.
- The offsets in `damageReader.ts` come from `r3e.h` in `sector3studios/r3e-api`. The game writes one of
  them itself: when it differs, a patch has moved the fields and the damage is not read. Work them out
  again from the new header.
- A new field in the save needs a new `schemaVersion` and a migration in `careerFile.ts`, unless it is
  optional.
- A car is identified by its livery id. A team is identified by its **name**: one car can have the team
  id of another team. Driver names and car numbers repeat, so they identify nothing.
- Never assume the size of the grid: game updates add liveries (from 23 to 29 in December 2026).
- `dependencies` holds only what the main process needs at runtime. Everything bundled in the window
  goes in `devDependencies`.
- `npm run build` checks types first, unlike plain `electron-vite build`.
- Electron 42+ does not download itself on install: `npm run dev` and `npm run test:app` call
  `install-electron`.
- TypeScript stays below 6.1 until `typescript-eslint` supports newer versions.

## Releases

Automatic with semantic-release (`.releaserc.json`, `.github/workflows/semantic-release.yml`): every push to
`master` runs `ci.yml`, then **publishes**: `feat` is a minor, `fix`/`docs`/`style`/`refactor`/`perf`/`chore` a
patch, `feat!` or `BREAKING CHANGE` a major, `test`/`build`/`ci` nothing. Merge with **squash**: the title of
the pull request becomes the commit it reads (`pr-title-validation.yml` checks it). Never edit `version` or
`CHANGELOG.md` by hand.

## Before a commit

`npm run lint && npm run format:check && npm test && npm run test:app`
