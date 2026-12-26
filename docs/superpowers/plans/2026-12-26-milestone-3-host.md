# Milestone 3: Host — plan

**Date:** 2026-12-26
**Goal:** the main process plays a whole career without an interface. From the DevTools console of
`npm run dev` a player can create a career, accept a contract, press Race, drive in RaceRoom, and find
the result saved, with a system notification. The screens come in milestone 4.

Rules and file formats are in the spec (`docs/superpowers/specs/2026-12-26-career-app-design.md`):
this plan says only in what order to build them and what is decided on the way.

## Order

```text
1 record (needs the game) ──▶ 2 raceSetup ─────────────────────┐
3 careerFile ───────────────────────────────────────────────────┤
4 resultWatcher ────────────────────────────────────────────────┼──▶ 7 appHost ──▶ 8 index.ts ──▶ 9 e2e ──▶ 10 by hand
5 launcher ─────────────────────────────────────────────────────┤
6 contracts ────────────────────────────────────────────────────┘
```

Steps 3–6 do not touch the same files and can be built in any order, before step 1 is done. Step 7
needs them all. One commit per step, each passing `npm run lint && npm test && npm run test:app`.

## 1. Record the missing values (by hand, with RaceRoom)

Start RaceRoom with `-webdev`, run `node tools/menu-probe.mjs --record`, set up a Clio Cup race with
AI 96, 10 minutes of qualifying and a 20-minute race. Choose two opponents by livery if the menu
allows it. Press Start, stop the probe with Ctrl+C, and look for `rrre://run` in the `.ndjson` file.

Note also, from Task Manager, the name of the game's process: step 5 needs it.

Write the answers in the spec, table "Race launch", and in `STATUS.md`.

**Done.** Opponents cannot be chosen from the menu. The game's process is `RRRE64`. The recording also
showed that `GridPosition` is sent only without qualifying, and `TimedSessionFinalLap` only for timed
races.

## 2. `src/core/raceSetup.ts`: minutes and qualifying

**Done.** `RaceSetup.race` is `{ laps }` or `{ minutes }`, and `practiceMinutes` and
`qualifyingMinutes` are new. Both recordings are tests, character by character: laps stay because they
are recorded and keep `npm run race-test` short, so the tool still takes `--laps`.
`OpponentCarLiveryFilter` stays `[]`.

Practice and qualifying last 10 minutes each: `practiceMinutes` and `qualifyingMinutes` in
`src/core/series.ts`, because the save does not need them. Step 7 passes them to `raceAddress`.

## 3. `src/main/careerFile.ts`: saves

```ts
type Loaded =
  | { kind: "none" }
  | { kind: "career"; career: CareerFile; fromBackup: boolean }
  | { kind: "too-new"; schemaVersion: number };

loadCareer(folder: string): Promise<Loaded>
saveCareer(folder: string, career: CareerFile): Promise<void>
archiveCareer(folder: string): Promise<void>   // career.json → archive/<createdAt>.json
```

- Save: write `career.tmp.json`, rename `career.json` to `career.bak.json`, rename the temporary file.
- Load: `career.json`, then `career.bak.json` if the first does not parse. A file with a
  `schemaVersion` above 1 is `too-new` and is never written over.
- No migrations yet: there is only version 1. The `schemaVersion` check is the hook for the first one.
- `createdAt` holds `:`, which Windows refuses in file names: replace it in the archive name.
- Tests with real temporary folders: round trip, damaged main file, both damaged, too new, archive.

**Done**, with two changes. The save is copied to the backup instead of renamed, so `career.json` is
a whole file at every moment. When both files are unreadable `loadCareer` returns `damaged`, and
`archiveCareer(folder, now)` names such a file after the current time.

## 4. `src/main/resultWatcher.ts`: copy from the Toolbox

From `r3e-toolbox`, branch `feat/auto-import`, with its test. Only change: `ResultFile`
(`fileName`, `modifiedAtMs`, `content`) is declared in the watcher itself, because only the main
process uses it.

**Done.** Also one `?.` in the test, for this project's stricter index checks.

## 5. `src/main/launcher.ts`: out of `race-test.ts`

Move `listPages`, `evaluate`, `findMenu`, `startGame`, `openMenu` and `startRace`, and export:

```ts
launchRace(address: string, steamFolders: string[]): Promise<"automatic" | "guided">
```

- `automatic`: the menu answered and opened the address.
- `guided`: Steam is missing, the menu did not answer in 3 minutes, or the game is open without
  `-webdev` (process `RRRE64` runs and the menu does not answer). The player sets the race up by hand.
- `tools/race-test.ts` imports it. Node runs the tool directly, so `launcher.ts` imports with `.ts`
  extensions, uses no Electron and no TypeScript-only syntax (enums, parameter properties).
- No unit test for the socket code: `npm run race-test` is its test. A test only for the choice
  between `automatic` and `guided`, with `listPages` faked, if that logic grows past one `if`.

**Done.** `listPages`, `evaluate` and `MENU` are exported too: `race-test` reads the grid with them.
When the game is open and the menu does not answer, the launcher does not call Steam: it waits 20
seconds for the menu, then returns `guided`. No unit test: the choice is one `if`.

## 6. `src/shared/contracts.ts`: state and commands

The `ready` state and the commands listed in the spec, with two changes:

- `no-career` gains `problem?: "career-too-new" | "career-damaged"`, so the player knows why the old career is missing.
  Creating a new one archives it: nothing is lost.
- `ready` gains `launch?: "automatic" | "guided"`: how the round now awaiting a result was started,
  so milestone 4 knows whether to show the checklist. It lives in memory: after a restart, `guided`.

`App.tsx` shows one line for `ready` until milestone 4, so the window is never blank.

**Done.** `ready` also has `fromBackup`, and the differences of a doubtful result are the
`Difference` values of `matchResult`, not free text. The host still answers the new commands with
`unknownCommand`: step 7 handles them.

## 7. `src/main/appHost.ts`: join everything

New options, so tests need neither Electron nor the game:

```ts
userDataFolder: string;          // career.json, settings.json, archive/
resultsFolder: string;           // UserData/Log/Results
aiAdaptationFile: string;        // UserData/Player1/aiadaptation.xml
launch: (address: string) => Promise<"automatic" | "guided">;
notify: (title: string, body: string) => void;
now: () => number;
newSeed: () => string;
watchIntervalMs?: number;        // 2000; short in tests
```

Commands → events:

| Command                   | What the host does                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| `create-career`           | `missingLayouts` check, `archiveCareer`, `createCareer` with `now` and `newSeed`, save   |
| `accept-contract`         | `contract-accepted`, save                                                                |
| `set-ai-level`            | `ai-level-set`, save                                                                     |
| `race`                    | `race-launched` with `now()`, save, start the watcher, then `launch(raceAddress(setup))` |
| `cancel-race`             | `race-cancelled`, save, stop the watcher, drop a doubtful result                         |
| `import-result-file`      | open dialog for one file, then the same path as a watched file                           |
| `resolve-doubtful-result` | accept: `result-accepted`; refuse: keep waiting                                          |
| `mark-read`               | `message-read`, save                                                                     |
| `start-next-season`       | `next-season-started`, save                                                              |

`applyEvent` throws on an illegal step: the host turns it into `{ ok: false }`, never a crash.

Result path: file → `parseRaceReport` → `matchResult(report, expected)` with `expected` from the
round's layout, the contract's livery and car, and `cars = catalog.seats.length`.

- `match`: `result-accepted`, save, stop the watcher, `notify` with position and trust change. A
  false start comes back as `scheduled`: notify that too, so the player knows to race again.
- `doubtful`: kept in memory as `doubtfulResult`; the watcher goes on. A later `match` replaces it.
- `unrelated`: ignored.

At startup, if a round is `awaiting-result`, the watcher starts again from its `launchedAtMs`: a
result written while the app was closed is found.

**Save after every event.** If saving fails, the career stays in memory, `saveError` is set, and the
next event tries again.

`suggestedAiLevel`: `readAiSamples` of `aiadaptation.xml` (missing file: no samples), then
`suggestAiLevel` with the class and the season's calendar.

shortcut: a refused doubtful result is asked again after a restart, because refusals are not saved.
Save the refused file names in the round if players complain.

Tests, real temporary folders and a fake `launch`:

- race → file appears → `done` and saved; notification sent.
- result written while the host was closed → found at startup.
- false start → round `scheduled` again.
- doubtful accepted (seat swapped) and refused (still waiting).
- unrelated file (multiplayer) ignored.
- damaged save → backup used; too-new save → `no-career` with the problem.
- illegal command (race twice) → `{ ok: false }`.
- save fails (folder read-only) → `saveError`, then cleared by the next good save.

**Done**, with two additions: a `chooseResultFile` option for the import dialog, and `userDataFolder`
replaces `settingsFile`. `saveCareer` no longer copies a damaged save over the backup.

## 8. `src/main/index.ts`: Electron wiring

- `resultsFolder` and `aiAdaptationFile` from `app.getPath("documents")`: it follows a Documents
  folder moved to OneDrive, unlike `os.homedir()`. `race-test.ts` keeps its own PowerShell call.
- `notify` with Electron's `Notification`. NSIS is not Squirrel, so call
  `app.setAppUserModelId("com.deggesim.r3e-career")` at startup or Windows shows no toast. The
  notification never focuses the window.
- `launch` = `launchRace` with `findSteamFolders()`.
- File dialog for `import-result-file`, filtered to `.txt` and `.json`, opened in the results folder.
- `newSeed` = `crypto.randomUUID()`, `now` = `Date.now`.
- New texts (notification, errors) in `src/shared/texts.ts`.

**Done.**

## 9. `e2e/app.test.ts`: one run with a simulated result

The built app, a temporary game folder and a temporary results folder (an environment variable read
only by `index.ts`, `R3E_CAREER_RESULTS`, so the test never reads the real one). Through
`window.app.send` in the page: create a career, accept the first offer, set the AI level, race (the
launcher fails fast in CI and returns `guided`), write a result file built from the fixtures, then
wait for the round to be `done` in `window.app.getState()`.

**Done.** With `R3E_CAREER_RESULTS` set, `index.ts` never calls the launcher: on a PC with the game it
would start it. The variable is ignored by the installed app.

## 10. By hand, on Windows with the game

From the DevTools console of `npm run dev`:

1. Create a career, accept a contract, set the level, race: the game starts by itself, the race has
   qualifying and the right length, and the notification arrives when the result is written.
2. Close the app during a race, finish the race, open the app: the result is imported.
3. Leave a race on the first lap: the round can be raced again.
4. Check the installed build too: the notification needs the Start menu shortcut made by NSIS.

Then update `STATUS.md`: milestone 3 done, what was verified, and the steps of milestone 4.

## Out of this milestone

Screens, the AI level correction screen, the season summary suggestion to lower the level, and
automatic updates (they need a published release).
