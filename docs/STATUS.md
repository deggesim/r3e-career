# Status

**Updated:** 2026-12-27, milestone 5 built. Update this file when a milestone ends.

R3E Career adds a single-player career to RaceRoom that needs no data entry: press **Race**, drive, and
the result comes back by itself. The way it works was proved on the real game, and the whole career can
be played from the screens. Version 0.1 is not released yet: see "Next".

## Milestones

| #   | Milestone                                           | State                                                         |
| --- | --------------------------------------------------- | ------------------------------------------------------------- |
| 1   | Skeleton: window, RaceRoom found, CI, installer     | Done. The installer built by CI installs and opens on Windows |
| 2   | Core: all the rules                                 | Done, 106 unit tests                                          |
| 3   | Host: saves, result watcher, launcher, notification | Done, 140 unit and 2 app tests. Tried on the real game        |
| 4   | Interface: first playable version (0.1)             | Built, 141 unit and 2 app tests. Not tried on the real game   |
| 5   | Economy: damage, salary, repairs, paid seats (0.1)  | Built, 203 unit and 3 app tests. Three career races driven    |
| 6   | Race details, past seasons, pictures (0.1)          | Built, 211 unit and 3 app tests. Not seen after a real race   |

The app test plays a whole season through the screens, with result files it writes itself. The screens
were also walked with the data of the installed game (29 cars, 76 tracks), without starting it.

## What was verified on the real game

RaceRoom 0.9.9.43 on Windows, 26 December 2026.

| Fact                                                                     | How                                                      |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| The menu starts a race by opening one `rrre://run?data=…` address        | Recorded with `tools/menu-probe.mjs`                     |
| The address for a fixed AI level, a timed race, practice and qualifying  | Recorded, 26 December 2026                               |
| The menu can choose opponents livery by livery                           | Its code, 27 December 2026                               |
| A race with 23 chosen GT4 rivals has exactly those, none repeated        | One race: garage and result file, 27 December 2026       |
| WTCC 2013, 5 makes: all 3 result files hold exactly the 12 chosen of 22  | With practice and qualifying, none repeated, 28 Dec 2026 |
| The app can do the same through `127.0.0.1:8080`, with `-webdev`         | `npm run race-test`: the race started                    |
| Steam can start the game with `-webdev` for one time only                | `npm run race-test`: game and race started by themselves |
| Windows cannot open `rrre://` addresses                                  | Tried: it looks for an app in the Store                  |
| Clio Cup: 29 cars, each livery once, AI names equal to the game data     | Two result files                                         |
| The player is the only entry with a `userId`, in the chosen livery       | Five result files against the AI                         |
| Leaving a race writes a result anyway                                    | Two result files                                         |
| The race file exists from the start of the race and is written again     | Creation and write times of the race files               |
| Leaving a timed race: the others get made-up race times, the player none | One race left on the first lap, one on the second        |
| A player who takes the flag has a race time, even a lap down             | 240 races against the AI, read on 27 December 2026       |
| The app starts the game and a race with practice and qualifying          | Played from `npm run dev`                                |
| A finished race is imported, with the app open or at the next start      | Two races driven to the end                              |
| A race left on the first lap can be run again                            | Two tries                                                |
| The app reads and charges the damage of a race, and not of qualifying    | One career race, compared with a probe                   |
| A hit before a restart inside the game is not charged                    | One career race, compared with a probe                   |
| Hits before and after a pit stop are both charged                        | One career race, compared with a probe                   |
| The race file holds the qualifying time of every car                     | Four career races                                        |
| RaceRoom's site gives a picture for a livery id and for a layout id      | All asked: 6 of 29 cars and 6 of 165 layouts have none   |
| A save of version 1 opens and goes on                                    | A copy of a real career, played for one race             |
| The Windows notification appears, in the installed app too               | `npm run dev` and the installed 0.0.1                    |
| KW's public data has 6 Clio Cup liveries less than the installed game    | Compared the two files                                   |

The damage of the car, read in five races on 27 December 2026, three of them to the flag: see
`docs/superpowers/specs/2026-12-27-economy-design.md`, "What the game tells us".

## Not verified

- **The tables of a race driven with this build.** Ten real result files went through them, but not a race imported
  by the app.
- **The pictures without a network.** The tests answer 404, which hides them in the same way.
- **A part repaired in the pits, and damage to the suspension.** Never seen: the one pit stop tried left
  engine and transmission as they were. A hit after the finish cannot be tried: the game's AI drives the car on the cool-down lap.
- **The amounts with a real player.** They come from simulated careers and from a few real crashes, taken
  on purpose.
- **The screens during a real race.** They were tried with result files written by a script.
- **Starting the game from the installed app.**
- **The menu launcher when the game is slow.** It waits 3 seconds after the menu answers. It worked once.
- **Automatic updates.** They need a published release.
- **The release workflow.** It never ran.
- **Trust and offers with a real player.** They were balanced on simulated rivals.

## Decisions that are easy to get wrong

- A race file exists from the start of the race, with other content: it is read again when it changes.
- The order of a race is the game's `place`. Do not work it out from times: a lapped car has no race
  time and an invalid lap has no lap time. The Toolbox does it, and orders lapped cars wrongly.
- A race left **before completing a lap** can be run again. From the first lap on it is "not classified"
  and costs 10 points of trust. The rules are `isFalseStart` in `src/core/rules.ts` and `classify` in
  `src/core/standings.ts`: a player without a race time has left.
- Opponents are always the installed liveries minus one. With more, some liveries appear twice.
- Career races always have qualifying. Without it the player starts from a fixed place. Practice comes
  first: 10 minutes each, in `src/core/series.ts`.
- The season summary suggests a lower AI level only when the easiest target (top 16) was missed. A
  missed harder target says nothing: the next offers come from weaker teams.
- When a race is launched, the text "Waiting for the result" takes the place of the Race button. With
  _Cancel_ there, a double click on Race would cancel the race.
- The damage is the sum of the drops, not the last value: a repair in the pits does not erase it. The
  total survives the end of the race, because the result is imported a few seconds later. _Return to
  garage_ repairs the car too, before the import.
- The pictures of the cars and tracks are asked to RaceRoom's site with an address found by trying, the same as
  R3E Toolbox. If it stops answering, only the pictures disappear.
- Damage missing from a round means "not read", not "no damage": nothing is charged and Home says so.
- A debt is cleared at the end of the season. Without it, simulated drivers who crash often in weak teams
  never came out of it.
- Targets (top 5, 10, 16) do not grow with the grid. Growing ones were tried on simulated careers: they
  push midfield players into teams whose target they then miss.

## Next: version 0.1

The economy is part of it: decided by the owner on 27 December 2026, so that the season by hand is driven
once. These steps need the game or the owner of the repository:

1. **By hand:** a full season, closing the app once during a race and leaving one race halfway. One race with
   the guided launcher (open RaceRoom from Steam first, so it runs without `-webdev`). If the real repairs
   are far from the simulation, change only `PART_PRICES` in `src/core/rules.ts`.
2. **Release:** add the secret `SEMANTIC_RELEASE_TOKEN` and push the tag `v0.0.1` on the first commit
   (`4248a6b`), then merge the branch `ci/semantic-release`. The merge publishes 0.1.0; without the tag it
   would be 1.0.0. It also tries the release workflow and, from the second release on, the automatic updates.

## After version 0.1

Decided by the owner on 27 December 2026 without waiting for RaceRoom's official career mode: many series on
five levels, a calendar with dates, and up to three championships a year. The design is in
`docs/superpowers/specs/2026-12-27-many-series-design.md`. It replaces the earlier plan (promotion from
Clio Cup to Carrera Cup, life in the team, a DTM series).

## Real files to test with

In `Documents/My Games/SimBin/RaceRoom Racing Experience/UserData/Log/Results`. They hold the names and
ids of real players, so do not copy them into the repository.

| File                            | What it shows                                  |
| ------------------------------- | ---------------------------------------------- |
| `2026_12_26_06_44_02_Race1.txt` | Clio Cup, finished, player 25th of 29          |
| `2026_12_26_07_02_02_Race1.txt` | Clio Cup, left on the first lap: a false start |
| `2026_12_26_21_46_06_Race1.txt` | Clio Cup, timed race left on the first lap     |
| `2026_12_27_06_41_13_Race1.txt` | Clio Cup, timed race left on the second lap    |
| `2026_12_27_14_55_54_Race1.txt` | Clio Cup, timed race finished, player last     |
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
