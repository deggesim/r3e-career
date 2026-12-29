# R3E Career — Design Spec

**Date:** 2026-12-26
**Status:** Built and released in 0.1.0. Money and car damage came later: `2026-12-27-economy-design.md`.
`2026-12-27-many-series-design.md` replaced the single series, the season, the offers, targets, reputation
and the save: where they differ, it wins. What was verified and what comes next is in `docs/STATUS.md`.
**Repository:** `deggesim/r3e-career`
**Replaces:** `2026-12-25-career-mode-design.md` (career as a section of R3E Toolbox).

## Goal

A standalone Windows app that adds a single-player career to RaceRoom: contracts, objectives and
seasons, in the spirit of Zero to Apex, on top of RaceRoom's AI.

The whole app is one loop, and the player never types a result by hand:

```text
Home ─▶ Race ─▶ (drive in RaceRoom) ─▶ result imported ─▶ standings, trust, mail ─▶ Home
```

## Where it stands

| Alternative                                                                                                                         | What it offers                                                      | Difference                       |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------- |
| Official career mode, announced for Q1 2027 ([Traxion](https://traxion.gg/racerooms-career-mode-slated-for-q1-2027/))               | Campaigns, licences, levels. Price unknown, contracts not mentioned | Will always be better integrated |
| [Racing Life](https://www.overtake.gg/downloads/racing-life-raceroom-career-mode-companion-app.58401/)                              | Money, loans, sponsors, car purchases                               | Management game next to RaceRoom |
| [Grid to Glory](https://www.overtake.gg/downloads/raceroom-grid-to-glory-%C2%B7-career-mode-companion.88003/updates) (October 2026) | Licences, budget, sponsors, in an HTML page                         | Same                             |

The space left is a career about **seats and contracts that needs no data entry**. Money and
licences are already covered by others, so v1 leaves them out.

## Decisions

| #   | Decision                                                        | Why                                                                                        |
| --- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1   | Separate repository and installer, no dependency on the Toolbox | The two apps can be used, released and dropped independently                               |
| 2   | The main process owns the career; the window only shows it      | A result is imported whatever screen is open, and nothing can be lost by a reload          |
| 3   | Pure core in `src/core`, used by both processes                 | Testable without Electron or the game                                                      |
| 4   | Copy the little code that is needed, no shared package          | Only the result watcher, about 100 lines; a package would cost more than it saves          |
| 5   | v1 is one series, Renault Clio Cup, with repeatable seasons     | One car, 29 liveries, 29 distinct drivers, free content                                    |
| 6   | A contract is a livery                                          | In RaceRoom data, team and driver belong to the livery                                     |
| 7   | Fixed AI level for the season                                   | An adaptive level follows the player and hides progress                                    |
| 8   | First matching result counts, no re-run after import            | Simplest honest rule. A restart inside the game leaves no trace, so it cannot be prevented |
| 9   | Replaced by `2026-12-29-many-careers-design.md`                 | It was one career at a time, with the old file in an archive                               |
| 10  | Interface in de, en, es, fr, it (i18next), one file a language  | Follows the system language; the player can change it in the title bar                     |

## Scope

**In v1:** new career, contract offers, 8-round season, guided or automatic race launch, automatic
result import, standings, trust, reputation, new season, installer with automatic updates.

**Out of v1:** promotion between series, money, sponsors, car damage, rivals changing team, several
careers, reading owned content from the game, portable version, web version, multiplayer.

## Facts the design relies on

| Fact                                                                                                   | Consequence                                                       |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Every livery has one `Team` and 1–2 `drivers`                                                          | Seats are liveries; the player replaces that driver               |
| Clio Cup: class `14240`, car `14164`, 29 liveries, 11 teams                                            | Full grid = player + 28 AI                                        |
| KW's public data has only 23 of those liveries                                                         | The app reads the installed game, never a copy of its own         |
| With 28 opponents every livery is on the grid exactly once                                             | Rivals are stable all season                                      |
| Team sizes in Clio Cup go from 1 to 6 cars                                                             | Never compare teams by summed points                              |
| One of the 2 Stucki Motorsport cars has the `Team` id of team Raceroom                                 | A team is identified by its name, not by its id                   |
| Two cars have number 23                                                                                | A number is only shown, never used to identify a car              |
| 179 of 193 layouts allow 29 cars or more                                                               | Capacity is a filter, not a limit                                 |
| `Guest Driver` appears on 46 liveries                                                                  | Every identity is a livery id, never a name                       |
| Sample `aiadaptation.xml`: 56 combos, 15 fitted                                                        | The AI level suggestion needs fallbacks                           |
| The game's menu starts a race by opening one `rrre://run?data=…` address                               | The app can do the same: no clicks to imitate                     |
| With more cars than liveries, some liveries appear twice                                               | Opponents = liveries − 1, never more                              |
| The driver of the player's livery is not on the grid                                                   | The player takes that seat, as the career assumes                 |
| AI names in a result are the livery's `drivers`, letter by letter                                      | The name in the result can be shown                               |
| Only human drivers have a `userId` above 0                                                             | It confirms which row is the player's                             |
| Leaving a race writes a result anyway: player last and without a race time, invented places for the AI | Leaving counts, and can be recognised                             |
| A lapped AI car has no race time, an invalid lap has no lap time                                       | The order is the game's `place`, never worked out from times      |
| Without qualifying the player starts from a fixed `GridPosition`                                       | Career races always have qualifying, after 10 minutes of practice |

Measured on the `r3e-data.json` of an installed game (0.9.9.43), on KW Studios' public copy, on the
Toolbox repo, on a recording of the menu and on 8 result files, 5 of them against the AI. Two
are Clio Cup races.

## Architecture

```text
renderer (window)              main                                   RaceRoom
─────────────────              ─────────────────────────────          ─────────────────────
screens ◀── app:state ──────── careerHost ◀── resultWatcher ◀──────── UserData/Log/Results
   │                             │   │   └─── gameFiles ◀──────────── r3e-data.json
   └────── app:command ────────▶ │   │                    ◀────────── aiadaptation.xml
                                 │   └─────── launcher ─────────────▶ Steam / game menu
                                 └─────────── careerFile (disk)

                 src/core: raceReport, standings, rules, calendar, offers, aiLevel, engine
```

- **`src/core`**: pure functions. No Electron, no Node, no React, no `Date.now()`, no
  `Math.random()`.
- **`src/main`**: files, folder watching, game launch, and `careerHost`, the only place that holds
  and changes the career.
- **`src/renderer`**: React. It shows the last state received and sends commands. It computes
  standings and trust with the same core functions, so there is nothing to keep in sync.

### Technology

| Choice                            | Version tried | Note                                                                         |
| --------------------------------- | ------------- | ---------------------------------------------------------------------------- |
| Electron                          | 45.8          | No install script any more: `npm run dev` must call `install-electron` first |
| electron-vite + Vite              | 6.0 + 8.4     |                                                                              |
| React                             | 19.3          | React Router 8 for the screens; no state library: one state object           |
| TypeScript                        | 6.0           | Not 7: `typescript-eslint` 8.77 supports versions below 6.1                  |
| Vitest                            | 5.1           |                                                                              |
| electron-updater, fast-xml-parser | 6.8, 5.12     | The only runtime dependencies. The second arrives with the AI level          |
| electron-builder                  | 26.18         | NSIS installer                                                               |

The skeleton with these versions was installed, checked, tested, built, packaged and started on Node
26 (Linux). The Windows installer still has to be tried.

Styling is plain CSS modules with a few design tokens: British racing green, number plates, and
Bahnschrift, a DIN typeface that ships with Windows. The chequered flag is the mark of the app. On
Home it also shows the season: every finished round completes one of its 8 columns.

### Code from the Toolbox

| Module                                               | Lines | Use                                                                                                                                   |
| ---------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `resultWatcher.ts` and its tests                     | 100   | As is                                                                                                                                 |
| `fitting.ts`, `databaseProcessor.ts`, `xmlParser.ts` | 520   | Not copied: `aiLevel.ts` does the same in about 130 lines. On the Toolbox's sample file it finds the same level in 14 cases out of 14 |
| `raceResultParser.ts`, `standingsCalculator.ts`      | –     | Not copied: rewritten in about 120 lines                                                                                              |

The rewritten parser and standings were compared with the Toolbox on 3,000 random seasons: points
were always identical. Those seasons had no lapped cars. On real files both orders were wrong for
lapped cars, because they added up lap times, so the new parser now uses the game's `place`.

## Data model

The types are in `src/core/career.ts`, which is the reference:

- **`CareerFile`** is the whole save: identity, owned tracks, race length, reputation, prestige of the
  teams, the running season, a summary of each past season, messages.
- **`Season`** goes through `offers`, `racing` and `finished`. It holds the contract, the AI level and
  8 rounds. Its rounds move to its summary when the next one starts: about 30 kB for each season.
- **`Round`** goes from `scheduled` to `awaiting-result` to `done`.
- **`CareerEvent`** lists everything that can happen.

`RaceReport` is the compact form of a result file: `layoutId` and one entry per car with
`liveryId`, `carId`, `driverName`, `userId`, `laps`, `raceTimeMs`, `bestLapMs`, `qualifyingMs`, best car first.

Standings and trust are **derived** by `src/core/season.ts`, never stored for the running season, so they cannot disagree
with the results. Message text is not stored: the interface renders it from `kind` and `params`.

One entry point creates a career, one changes it. The second throws on an illegal transition:

```ts
createCareer(options: NewCareer, catalog: GameCatalog): CareerFile
applyEvent(career: CareerFile, event: CareerEvent, catalog: GameCatalog): CareerFile
```

## Between window and main process

Three channels in all. The renderer never sends a path, a URL or a result.

```ts
import type { CareerFile } from "../core/career";
import type { RaceReport } from "../core/raceReport";
import type { GameCatalog } from "../core/gameData";

export type AppState =
  | { status: "game-not-found"; searched: string[] }
  | { status: "game-outdated"; gameFolder: string; seriesName: string }
  | { status: "no-career"; catalog: GameCatalog }
  | {
      status: "ready";
      catalog: GameCatalog;
      career: CareerFile;
      suggestedAiLevel: {
        level: number;
        source: "calendar" | "class" | "any" | "default";
        samples: number;
      };
      /** A result that looks right but not entirely: the player decides. */
      doubtfulResult?: { report: RaceReport; differences: string[] };
      saveError?: string;
    };

export type AppCommand =
  | { type: "locate-game" }
  | { type: "search-again" }
  | {
      type: "create-career";
      driverName: string;
      ownedTrackIds: number[];
      raceMinutes: number;
    }
  | { type: "accept-contract"; liveryId: number }
  | { type: "set-ai-level"; level: number }
  | { type: "race" }
  | { type: "cancel-race" }
  | { type: "import-result-file" }
  | { type: "resolve-doubtful-result"; accept: boolean }
  | { type: "mark-read"; messageId: string }
  | { type: "start-next-season" };

export type Channels = {
  "app:getState": { input: []; output: AppState };
  "app:command": {
    input: [AppCommand];
    output: { ok: true } | { ok: false; message: string };
  };
};
export type Events = { "app:state": AppState };
```

`GameCatalog` is the part of `r3e-data.json` that the series needs: seats, and the layouts that suit it. File and folder dialogs are opened by the main process.

## Rules

### Randomness

Every draw uses `createRng(`${seed}:${purpose}:${season}`)`. Same save, same offers and calendar,
regardless of call order or restarts.

### Calendar

1. Candidates: layouts of the tracks the player owns (picked when creating the career).
2. `readCatalog` has already removed the layouts that hold fewer cars than the grid, and those whose
   name matches the series' `excludedLayouts` (ovals, `Speedway (Not Supported)`, motorcycle layouts).
   165 layouts on 76 tracks are left for the Clio Cup.
3. Draw 8 rounds, one per track. If there are fewer than 8 tracks, reuse tracks with a different
   layout, never the same track twice in a row unless it is the only one.
4. Fewer than 4 candidate layouts: the career cannot start, and the screen says how many are missing.

### Points and classification

- Points: 25, 18, 15, 12, 10, 8, 6, 4, 2, 1. Ties: most wins, then most second places, and so on.
- Order: the `place` written by the game.
- **Not classified:** no entry in the results, fewer than 75% of the winner's laps, or, for the player,
  no race time: they left before the end. For the AI a missing race time alone does not matter.
- **False start:** leaving before completing a lap. The result is dropped and the round is
  `scheduled` again. From the first lap on, leaving means not classified.
- The player is the only entry with a `userId`, or the one with the contract's livery if nobody has it.
- A livery that appears twice counts once: its best car, or the player's.

### AI level

The level is suggested, then confirmed by the player on the season start screen.

1. For each calendar layout with AI times and a player time, take the level whose predicted lap time
   is closest to the player's. With a single level, or two close ones, one level is worth 0.47% of the
   lap time (changed on 28 December 2026: a season at a fixed level leaves only one).
2. If there are none: same class on any layout. Then: any class. Then: 90.
3. The suggestion is the rounded median, between 80 and 120.

The screen shows where the number comes from. The level can be corrected until the second result is
imported, then it is locked for the season. The December 2026 update reworked the AI, and the file
does not say when a sample was recorded, hence the correction window. The app never writes
`aiadaptation.xml`.

### Targets, trust, reputation

Targets and reputation were replaced: see `2026-12-27-many-series-design.md`, "Rules that change".

| Team prestige | Target |
| ------------- | ------ |
| 70–100        | top 5  |
| 40–69         | top 10 |
| 0–39          | top 16 |

- **Prestige:** values evenly spread from 10 to 95, shuffled by seed at career start. Fixed in v1.
  A team added by a game update gets its own value at the next season.
- **Trust** starts at 50 each season (0–100). After each race: `clamp(target - position, -8, +8)`,
  or `-10` when not classified, so quitting is never better than finishing last. One place = one
  point, so the app can explain it.
- **Reputation** starts at 20 (0–100). At season end:
  `clamp(2 * (target - finalPosition), -10, +15)`, plus 10 for the title.
- **Offers:** up to 2 teams with `prestige <= reputation + 20`, the best ones first, plus a renewal
  if trust is at least 40. If nothing qualifies, the least prestigious team always offers a seat.

Simulated with the real engine and the installed game data on 1,000 careers per profile, 6 seasons, 29
cars, 6% of races left halfway, always taking the best team:

| Typical finish | Prestige S1 → S3 → S6 | Target met in S6 | Offers per season |
| -------------- | --------------------- | ---------------- | ----------------- |
| 3rd            | 36 → 71 → 91          | 98%              | at least 2        |
| 6th            | 36 → 60 → 70          | 58%              | at least 2        |
| 10th           | 36 → 45 → 48          | 54%              | at least 2        |
| 16th           | 36 → 32 → 28          | 45%              | at least 1        |
| 22nd           | 36 → 19 → 10          | 0%               | at least 1        |

A player who always finishes 22nd never meets a target: the AI level is too high, not the target. The
season summary should suggest lowering it.

The rivals in the simulation are synthetic, so check the numbers again after a real season. Targets
that grow with the grid (6, 13 and 20 of 29) were tried and dropped: they push midfield players into
teams whose target they then miss.

## Race launch

```ts
interface RaceLauncher {
  launch(setup: RaceSetup): Promise<"automatic" | "guided">;
}
```

`RaceSetup`: layout, class, car, livery, AI level, opponents, practice, qualifying and race minutes.
Practice and qualifying last 10 minutes each, set by the series.

- **`menuLauncher`** opens the race's address inside the game's menu, which is a web page reachable on
  `127.0.0.1:8080` when RaceRoom runs with `-webdev`. The menu does the same when Start is pressed.
  If the game is closed, the app starts it with `steam.exe -applaunch 211500 -webdev` and waits for the
  menu, so the player never touches Steam's launch options. If the game is open without `-webdev`, the
  app asks to close it.
- **`guidedLauncher`** is the fallback when the menu does not answer. Home shows the setup as a
  checklist to copy into RaceRoom's menu.

`src/core/raceSetup.ts` writes the address. Its test compares it with the recorded one, character by
character. Only values seen in a recording are used. Two were made on 26 December 2026: 2 laps
without qualifying, and a timed race with practice and qualifying.

| Field                                              | Values recorded                                    |
| -------------------------------------------------- | -------------------------------------------------- |
| `Difficulty`                                       | `-1` = adaptive, or the AI level itself (`96`)     |
| `RaceSessionLengthType`, `Race1SessionLength`      | `1` = laps, `0` = minutes; the length in that unit |
| `PracticeSessionLength`, `QualifyingSessionLength` | Minutes, `0` = no session                          |
| `QualifyingSessionType`                            | `0` in both, with or without qualifying            |
| `GridPosition`                                     | Sent only without qualifying                       |
| `TimedSessionFinalLap`                             | `false`, sent only for timed races                 |
| `OpponentCarLiveryFilter`                          | `[]`: drawn by the game. Or a list of livery ids   |

Windows cannot open `rrre://` addresses by itself: it was tried, and it offers to look for an app in the
Store. The menu is therefore the only way in.

`npm run race-test` starts the game and a race, then checks the grid and the result file.

## Result import

The watcher runs only while a round is `awaiting-result`, and it resumes when the app starts. The
app can therefore be closed during the race: the result is picked up at the next start.

It checks `Documents/My Games/SimBin/RaceRoom Racing Experience/UserData/Log/Results` every 2
seconds, for race files modified after the launch and unchanged between two checks. RaceRoom creates
the file when the race starts and writes it again at the end, so a changed file is read again.

| Outcome     | Condition                                                   | Action                                   |
| ----------- | ----------------------------------------------------------- | ---------------------------------------- |
| `match`     | Layout, car, player's livery and grid size are right        | Import, save, show a system notification |
| `doubtful`  | Same layout and car, but another livery or a different grid | Ask, showing the differences             |
| `unrelated` | Anything else, multiplayer races included                   | Ignore and keep waiting                  |

A doubtful result that the player accepts puts them back in the contract's car: they swap liveries with
the AI driver who had it.

The app never takes the focus: the player may still be in the game. Home shows the debrief when they
come back: position, trust change with its reason, standings change.

`Import from file…` follows the same rules.

## Game files

- `r3e-data.json`: searched where the Windows registry says Steam is, in the default Steam folders,
  and in every library listed in Steam's `libraryfolders.vdf`. If it is not there, the app asks for
  the folder once and remembers it.
- `aiadaptation.xml`: read from `UserData/Player1`, next to the results, at every start. If it is missing, the
  AI level suggestion is 90.
- Both are read-only for this app.

## Persistence

- `%APPDATA%\R3E Career\career.json`, plus `settings.json` for the game folder.
- Write to a temporary file, keep the previous save as `career.bak.json`, then rename.
- If the main file does not parse, use the backup and tell the player.
- Many careers, each in its own folder: see `2026-12-29-many-careers-design.md`.
- Migrations are pure functions indexed by `schemaVersion`; the original is copied first. A save from
  a newer version is refused, never rewritten.
- Only one instance of the app can run, so two windows cannot write the same save.

## Screens

| Screen     | Content                                                                                   |
| ---------- | ----------------------------------------------------------------------------------------- |
| New career | Name, owned tracks, race length                                                           |
| Home       | Next race with the **Race** button, last result, target and trust, standings nearby, mail |
| Season     | Calendar with results, full standings. Past seasons too                                   |
| Race       | Opened from the calendar: finishing order, best laps, qualifying                          |
| Contracts  | Current contract, open offers, AI level at season start                                   |
| Driver     | Reputation, past seasons, totals                                                          |

While waiting for a result, the **Race** button is replaced by "Waiting for the result", with
_Cancel_ and _Import from file…_.

## Error handling

| Case                                          | Behaviour                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| RaceRoom not found                            | Screen with the searched folders and _Locate RaceRoom…_                                                |
| Game without the Clio Cup, or unreadable data | Ask to update the game in Steam                                                                        |
| Results folder missing                        | Normal before the first race: keep waiting                                                             |
| Game closed without a result file             | The round stays open; the player can race again (`attempts` + 1) or cancel                             |
| Two matching files                            | The oldest one counts                                                                                  |
| Contract livery no longer in the game data    | The season goes on with stored data; new offers skip it                                                |
| A game update adds liveries during a season   | They race from the next round, starting from 0 points. Opponents are always the installed liveries − 1 |
| Save fails                                    | Keep the career in memory, show the error until a save succeeds                                        |

## Testing

- **Core (Vitest):** report parsing, standings, calendar, offers, trust and reputation limits, every
  illegal transition, matching, migrations.
- **Host (Vitest, real temporary folders):** race → file appears → saved; restart while waiting;
  damaged save; doubtful result accepted and refused.
- **App:** one automated run of the built app with a simulated result file, in CI.
- **By hand, on Windows with the game:** a full 8-round season with the guided launcher, closing the
  app once during a race and leaving one race halfway.

CI runs lint, type check, tests and build on every pull request; a tag builds the installer.

## Milestones

1. **Skeleton (done):** repository, CI, window, RaceRoom found, installer that updates itself.
2. **Core (done):** all the rules, with tests. No interface.
3. **Host (done):** saves, watcher, both launchers, notification.
4. **Interface (built):** first playable version (0.1).

**Checkpoint after 4:** compare with the official career mode before adding series and promotion.

## Questions for the probe

| #   | Question                                                             | Answer                                                       |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | Can the menu be driven to set up and start a race?                   | Yes, with one address                                        |
| 2   | Can opponents be chosen one by one?                                  | Yes: corrected on 27 December 2026, see `many-series-design` |
| 3   | Does leaving a race write a result file?                             | Yes. It counts as not classified, unless it is a false start |
| 4   | With a full grid in Clio Cup, does every livery appear exactly once? | Yes: 29 cars, 29 liveries, in two races                      |
| 5   | Do names in the results match the livery's `drivers`?                | Yes, all of them in 4 races                                  |
| 6   | Does the player's row always have a `userId`?                        | Yes, in 8 files out of 8                                     |

## Risks

- **The official career mode** may cover the same need. A separate app has more fixed costs than a
  section of the Toolbox (installer, updates, support), so the exposure is higher. Mitigation: one
  series until the checkpoint.
- **Game patches** can change the address or the menu. KW Studios does not document either. Mitigation:
  guided fallback, and the grid size and livery in the result show at once if a setup was ignored.
- **AI level** may be wrong at first. Mitigation: correction window until the second result.
- **Unsigned installer:** Windows SmartScreen warns the user. Explain it in the README.
