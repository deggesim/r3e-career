# R3E Career

Electron app that adds a single-player career to RaceRoom. Windows only.
Read `docs/STATUS.md` first: what works, what was verified on the real game, what comes next.
Design and rules, the first one wins: `docs/superpowers/specs/2026-12-29-many-careers-design.md` (saves),
`2026-12-29-bank-design.md` (loans and bankruptcy), `2026-12-30-balance-sheet-design.md`, `2026-12-29-unknown-driver-design.md` (the way in), `2026-12-27-many-series-design.md`,
`2026-12-31-sponsor-brands-and-mail-design.md` (brands, logos and the mail), `2026-12-28-sponsors-and-paying-drivers-design.md`, `2026-12-27-economy-design.md` (damage and money), `2026-12-26-career-app-design.md`.

## Structure

- `src/core/`: pure rules. No Electron, Node, React, `Math.random()` or `Date.now()` (ESLint checks it).
  `careerEngine.ts` is the way in: `startCareer` and `applyCareerEvent`. `championship.ts` derives standings,
  trust and money; `winter.ts` draws offers, with `grid.ts` and `raceDates.ts`. `series.ts` is the list of
  series, `catalog.ts` what the installed game has of it, `ownership.ts` what the player owns, `ladder.ts`
  the numbers of the levels. `damage.ts` turns the readings of the game into damage.
- `src/main/`: files, dialogs, game launch. `appHost.ts` owns the state; `index.ts` only wires Electron.
  `damageReader.ts` reads the game's shared memory through PowerShell while a round awaits its result.
  `launcher.ts` opens the game for a race or for the import of owned content, and shows it when a race is in the garage.
- `src/preload/`: exposes `window.app` (`getState`, `getCatalog`, `send`, `onState`, and the window buttons).
- `src/renderer/`: React. Shows the last state and sends commands, never paths, URLs or results.
  React Router (`MemoryRouter`) picks the screen; the screens that depend on the state (game missing, no
  career) stay outside the routes. The window has no frame: `components/TitleBar.tsx`. Use CSS modules, not `style` attributes: the built app's CSP allows inline styles only for the Ko-fi button (`components/KofiButton.tsx`), which also makes it the one third-party script.
  Bootstrap (CSS only) and its icons are in a cascade layer of `tokens.css`: any style of ours wins over them. That CSP blocks
  Bootstrap's `data:` pictures, so checkboxes and the arrow of a select stay native.
  It lets in only the pictures of RaceRoom's site (`components/Picture.tsx`): cars by livery id, tracks by layout id.
- `src/shared/`: types that cross processes, and the texts: i18next with two namespaces, one folder per language in
  `locales/`: `app.json` for the screens (the default) and `mail.json` for the letters. The English ones type the keys.
  `texts.ts` is for the sentences that need logic, `letters.ts` turns a message of the save into a letter. The main process owns
  the language and sends it with the state.
- `e2e/`: starts the built app. The main process answers every `https` request there: Playwright's `route()` does not
  see them in Electron.
  `R3E_CAREER_RESULTS` keeps the app away from the player's results and the game closed: always set it.
- `tools/menu-probe.mjs`: records what RaceRoom's menu does. It never clicks.
- `tools/game-check.test.ts`, `simulation-*.test.ts`: the series against the installed game, and simulated
  careers (`careerSimulation.ts`). `npm run game-check`, never in CI.
- `tools/race-test.ts`: starts a real race in RaceRoom and checks grid and result. Run it after a game
  patch. Node runs it directly, so its imports, and those of the files it uses, need the `.ts` extension.

## Rules

- In a result file only `place` gives the order: lapped AI cars have no race time and invalid laps no
  lap time. RaceRoom writes a result even when the player leaves the race: a player without a race time
  has left, one who finishes a lap down has it.
- The `rrre://run` address is not documented. Change its values only after recording them from the menu
  (the list of rival liveries was read in the menu's code).
- What the player owns has no API: `ownedImporter.ts` reads the owned content page in the game's menu and
  takes the ids from the addresses of the pictures. Try it again when RaceRoom changes its site.
- The app chooses the grid and sends it as a list of liveries; one that left the game is left out.
- Series ids and sponsor ids (`sponsors.ts`) are written in the saves: never change one. The four sponsors of a winter are
  drawn from seed and year; the signed one is saved (`sponsorId`).
- A new text goes in all five languages of `locales/`, with the same keys and `{{values}}`: a test compares them.
- A season is judged by the average race place: the AI rivals are nearly equal.
- After changing a number in `ladder.ts` or `rules.ts`, run `npm run game-check`.
- The offsets in `damageReader.ts` come from `r3e.h` in `sector3studios/r3e-api`. The game writes one of
  them itself: when it differs, a patch has moved the fields and the damage is not read. Work them out
  again from the new header.
- Each career has a folder in `careers/`, `settings.json` names the open one. An id from the window becomes a
  path: accept only one that is in the list. A career with a race waiting for its result is never left.
- Saves of version 1 and 2 are listed but cannot be opened. From version 3 on, a new field needs a new
  `schemaVersion` and a migration in `careerFile.ts`, unless it is optional.
- Money is derived from contracts and results, the sponsor included (`sponsorStatusOf`). Only the
  price of a seat, `rookie` (no salary) and `targetBonus` are written in the contract: a new number for the rest changes the past years too.
- The loan is saved (`Career.loan`) with its terms, its money goes in `balance` and each instalment in its round. Bankruptcy is derived
  (`bankStatusOf`): the engine then refuses every event but the mail.
- The balance sheet (`ledger.ts`) is derived like the money, and its movements add up to `balanceOf`: a new way
  to move money needs its movement there. Loans taken and paid off are saved in `loanMoves`.
- A car is identified by its livery id. A team is identified by its **name**: one car can have the team
  id of another team. Driver names and car numbers repeat, so they identify nothing.
- A grid has at most 24 cars. Never assume how many liveries a class has: game updates change it.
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

`npm run lint && npm run format:check && npm run dead-code && npm test && npm run test:app`

`dead-code` is fallow (`.fallowrc.jsonc`): unused files, exports and dependencies, import cycles. A tool run by hand goes in
`supportEntry`, a package named only in a configuration file in `ignoreDependencies`.

One test file: `npm test -- winter`. Plain `npx vitest` also runs the copies in `.claude/worktrees/`.
`game-check` and `race-test` look for the game through Steam: set `RACEROOM_FOLDER` if they do not find it.
