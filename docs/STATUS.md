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
| 5   | Economy: damage, salary, repairs, paid seats (0.2)  | Built, 202 unit and 3 app tests. Not tried on the real game   |

The app test plays a whole season through the screens, with result files it writes itself. The screens
were also walked with the data of the installed game (29 cars, 76 tracks), without starting it.

## What was verified on the real game

RaceRoom 0.9.9.43 on Windows, 26 December 2026.

| Fact                                                                     | How                                                      |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| The menu starts a race by opening one `rrre://run?data=…` address        | Recorded with `tools/menu-probe.mjs`                     |
| The address for a fixed AI level, a timed race, practice and qualifying  | Recorded, 26 December 2026                               |
| The menu cannot choose opponents one by one                              | Tried in the menu                                        |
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
| The Windows notification appears, in the installed app too               | `npm run dev` and the installed 0.0.1                    |
| KW's public data has 6 Clio Cup liveries less than the installed game    | Compared the two files                                   |

The damage of the car, read by a probe in one race on 27 December 2026: see
`docs/superpowers/specs/2026-12-27-economy-design.md`, "What the game tells us".

## Not verified

- **The damage in a race driven to the flag.** The only recording was left on the second lap. What the
  game shows at the leader's finish, at the player's and on the results screen is not known: the rules in
  `src/core/damage.ts` are written for every case. **Record one before releasing version 0.2.**
- **The damage read by the app in a real race.** The reader was tried on a memory that stands in for the
  game, not on the game.
- **Damage from qualifying, a pit stop, a restart inside the game, the suspension.** Never seen.
- **The amounts with a real player.** They come from simulated careers and from one real crash.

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
  total survives the end of the race, because the result is imported a few seconds later.
- Damage missing from a round means "not read", not "no damage": nothing is charged and Home says so.
- A debt is cleared at the end of the season. Without it, simulated drivers who crash often in weak teams
  never came out of it.
- Targets (top 5, 10, 16) do not grow with the grid. Growing ones were tried on simulated careers: they
  push midfield players into teams whose target they then miss.

## Next: version 0.1

The screens are built. These steps need the game or the owner of the repository:

1. **By hand:** a full season, closing the app once during a race and leaving one race halfway, and one
   race with the guided launcher (open RaceRoom from Steam first, so it runs without `-webdev`).
2. **Release:** `npm version minor` and `git push --follow-tags`, then publish the draft. It also tries
   the release workflow and, from the second release on, the automatic updates.

## Next: version 0.2

1. **Record a race driven to the flag**, behind the leader, with a hit on the last lap and 10 seconds on
   the results screen. Compare it with the rules in the economy spec.
2. **By hand:** one career race clean, one with a hit, one with damage in qualifying, one with a pit stop,
   one restarted inside the game. If the real repairs are far from the simulation, change only
   `PART_PRICES` in `src/core/rules.ts`.

Then, decided by the owner on 27 December 2026 without waiting for RaceRoom's official career mode:
promotion between series (Clio Cup, BMW M2 Cup, Porsche Carrera Cup), life in the team, and a DTM series.
None is designed yet.

## Real files to test with

In `Documents/My Games/SimBin/RaceRoom Racing Experience/UserData/Log/Results`. They hold the names and
ids of real players, so do not copy them into the repository.

| File                            | What it shows                                  |
| ------------------------------- | ---------------------------------------------- |
| `2026_12_26_06_44_02_Race1.txt` | Clio Cup, finished, player 25th of 29          |
| `2026_12_26_07_02_02_Race1.txt` | Clio Cup, left on the first lap: a false start |
| `2026_12_26_21_46_06_Race1.txt` | Clio Cup, timed race left on the first lap     |
| `2026_12_27_06_41_13_Race1.txt` | Clio Cup, timed race left on the second lap    |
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
