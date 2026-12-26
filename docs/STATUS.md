# Status

**Updated:** 2026-12-26, end of milestone 3. Update this file when a milestone ends.

R3E Career adds a single-player career to RaceRoom that needs no data entry: press **Race**, drive, and
the result comes back by itself. The way it works was proved on the real game. The main process plays a
whole career there. What is missing are the screens (milestone 4): until then a career is played from
the DevTools console of `npm run dev`, with `window.app.send`.

## Milestones

| #   | Milestone                                           | State                                                         |
| --- | --------------------------------------------------- | ------------------------------------------------------------- |
| 1   | Skeleton: window, RaceRoom found, CI, installer     | Done. The installer built by CI installs and opens on Windows |
| 2   | Core: all the rules                                 | Done, 106 unit tests                                          |
| 3   | Host: saves, result watcher, launcher, notification | Done, 140 unit and 2 app tests. Tried on the real game        |
| 4   | Interface: first playable version (0.1)             | To do                                                         |

The window still shows only the entry list, or one line once a career exists.

## What was verified on the real game

RaceRoom 0.9.9.43 on Windows, 26 December 2026.

| Fact                                                                    | How                                                      |
| ----------------------------------------------------------------------- | -------------------------------------------------------- |
| The menu starts a race by opening one `rrre://run?data=…` address       | Recorded with `tools/menu-probe.mjs`                     |
| The address for a fixed AI level, a timed race, practice and qualifying | Recorded, 26 December 2026                               |
| The menu cannot choose opponents one by one                             | Tried in the menu                                        |
| The app can do the same through `127.0.0.1:8080`, with `-webdev`        | `npm run race-test`: the race started                    |
| Steam can start the game with `-webdev` for one time only               | `npm run race-test`: game and race started by themselves |
| Windows cannot open `rrre://` addresses                                 | Tried: it looks for an app in the Store                  |
| Clio Cup: 29 cars, each livery once, AI names equal to the game data    | Two result files                                         |
| The player is the only entry with a `userId`, in the chosen livery      | Five result files against the AI                         |
| Leaving a race writes a result anyway                                   | Two result files                                         |
| The race file exists from the start of the race and is written again    | Creation and write times of the race files               |
| Leaving a timed race: the others get made-up race times                 | One race left on the first lap                           |
| The app starts the game and a race with practice and qualifying         | Played from `npm run dev`                                |
| A finished race is imported, with the app open or at the next start     | Two races driven to the end                              |
| A race left on the first lap can be run again                           | Two tries                                                |
| The Windows notification appears, in the installed app too              | `npm run dev` and the installed 0.0.1                    |
| KW's public data has 6 Clio Cup liveries less than the installed game   | Compared the two files                                   |

## Not verified

- **Leaving a timed race after the first lap.** The game gives the other cars made-up times, so the app
  does not know the race was left: with at least 75% of the winner's laps the player is classified.
- **Starting the game from the installed app.** It has no Race button yet.
- **The menu launcher when the game is slow.** It waits 3 seconds after the menu answers. It worked once.
- **Automatic updates.** They need a published release.
- **The release workflow.** It never ran.
- **Trust and offers with a real player.** They were balanced on simulated rivals.

## Decisions that are easy to get wrong

- A race file exists from the start of the race, with other content: it is read again when it changes.
- The order of a race is the game's `place`. Do not work it out from times: a lapped car has no race
  time and an invalid lap has no lap time. The Toolbox does it, and orders lapped cars wrongly.
- A race left **before completing a lap** can be run again. From the first lap on it is "not classified"
  and costs 10 points of trust. The rule is `isFalseStart` in `src/core/rules.ts`.
- Opponents are always the installed liveries minus one. With more, some liveries appear twice.
- Career races always have qualifying. Without it the player starts from a fixed place. Practice comes
  first: 10 minutes each, in `src/core/series.ts`.
- Targets (top 5, 10, 16) do not grow with the grid. Growing ones were tried on simulated careers: they
  push midfield players into teams whose target they then miss.

## Next: milestone 4, the screens

Content of each screen: "Screens" in the spec. The host already answers every command they need.

1. **New career:** name, owned tracks, race length. Say why the old save was not opened
   (`problem`), or that the backup was used (`fromBackup`).
2. **Contracts:** the offers, the current contract, the AI level with where the suggestion comes from.
3. **Home:** next race and **Race** button, target and trust, standings around the player, mail. While
   waiting: _Cancel_ and _Import from file…_, the question about a doubtful result, the checklist when
   the launch is `guided`, and `saveError`.
4. **Season:** calendar with results, full standings. The summary suggests a lower AI level.
5. **Driver:** reputation, past seasons, totals, and the start of the next season.
6. **App test** through the screens, then version 0.1. By hand: a full season, one race with the guided
   launcher, and the release workflow.

Before 0.1, decide what to do with a timed race left after the first lap: it needs a result file of one.

## Real files to test with

In `Documents/My Games/SimBin/RaceRoom Racing Experience/UserData/Log/Results`. They hold the names and
ids of real players, so do not copy them into the repository.

| File                            | What it shows                                  |
| ------------------------------- | ---------------------------------------------- |
| `2026_12_26_06_44_02_Race1.txt` | Clio Cup, finished, player 25th of 29          |
| `2026_12_26_07_02_02_Race1.txt` | Clio Cup, left on the first lap: a false start |
| `2026_12_26_21_46_06_Race1.txt` | Clio Cup, timed race left on the first lap     |
| `2026_12_26_05_32_32_Race1.txt` | WTCR, left after 11 seconds                    |
| `2026_12_26_06_08_24_Race1.txt` | WTCR, restarted inside the game: one file only |
| `2026_12_19_11_26_16_Race1.txt` | Multiplayer, with lapped cars                  |

## Commands

```bash
npm run lint && npm test && npm run test:app   # before a commit
npm run race-test                              # a real race: 2 laps, 29 cars
```

## Outside this repository

R3E Toolbox, branch `feat/auto-import`, not merged:

- Its result watcher is the one this app copied: it reads the file made at the start of a race and never
  the result. Fixed here in `src/main/resultWatcher.ts`.
- The automatic import would add an abandoned race to the championship as a normal one.
- Lapped cars can be in the wrong order among themselves. It costs points only when one of them is in the
  top 10.
