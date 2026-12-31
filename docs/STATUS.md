# Status

**Updated:** 2026-12-31, milestones 7 to 16 built. Update this file when a milestone ends.

R3E Career adds a single-player career to RaceRoom that needs no data entry: press **Race**, drive, and
the result comes back by itself. Version 0.8.0 is released: dated years with up to three championships among
79 series on five levels, sponsors, and many careers. No whole year was played in the game: see "Next".

## Milestones

| #   | Milestone                                               | State                                                  |
| --- | ------------------------------------------------------- | ------------------------------------------------------ |
| 1   | Skeleton: window, RaceRoom found, CI, installer         | Done. The installer built by CI installs and opens     |
| 2-4 | Core, host and first screens (0.1)                      | Released in 0.1.0                                      |
| 5-6 | Economy, race details, past seasons, pictures (0.1)     | Released in 0.1.0                                      |
| 7   | Career rules: series, grids, dates, offers, levels      | Built, 339 unit tests                                  |
| 8   | Host: save version 3, races with chosen rivals          | Built, 339 unit tests. Chosen rivals tried in the game |
| 9   | Screens: many championships, garage, withdrawing        | Built, 4 app tests. Not tried with the real game       |
| 10  | Simulated careers to fix the numbers                    | Done (`npm run game-check`). One wish given up in 11   |
| 11  | Sponsors and paying drivers                             | Built, 403 unit tests. Not tried with the real game    |
| 12  | Many careers: switch, rename, delete, export            | Built, 438 unit tests. Real save opened from a copy    |
| 13  | The unknown driver: one free seat, no salary            | Built, 442 unit tests. Not tried with the real game    |
| 14  | The bank: loans in instalments, bankruptcy              | Built, 461 unit tests. Not tried with the real game    |
| 15  | Sponsor brands: 24 names with a logo, drawn each winter | Built, 477 unit tests. Not tried with the real game    |
| 16  | Mail page: letters from teams, sponsors, bank and agent | Built, 509 unit tests. Not tried with the real game    |

The counts are of the whole project when each was built. An app test plays a year of two championships
through the screens, with result files it writes itself.

## What was verified on the real game

RaceRoom 0.9.9.43 on Windows, 26 to 28 December 2026. What the app did was tried with version 0.1.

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
| The Windows notification appears, in the installed app too               | `npm run dev` and the installed 0.0.1                    |
| KW's public data has 6 Clio Cup liveries less than the installed game    | Compared the two files                                   |
| All 79 series and 76 tracks are in the installed game                    | `npm run game-check`, 28 December, game not started      |
| One AI level is worth 0.47% of a lap: 0.6% under level 95, 0.3% above    | Clio Cup, levels 85, 95 and 105 on 2 tracks, 28 Dec 2026 |
| Races at a fixed level are recorded in `aiadaptation.xml`                | Compared with the result files, 28 December 2026         |
| Between two races the AI finishing order is close to random              | The owner's result files, 28 December                    |
| The app opens the game and shows it in the garage                        | Packaged copy, 28 December: menu in 11 s, race in 8 s    |

The import of owned content, tried on 28 December 2026 with the game open and in English: 129 of the 130
cars that the page declares and 65 of 65 tracks, in 28 seconds, with the menu back where it was. The career
uses 126 of those cars and 64 of those tracks.

The damage of the car, read in five races on 27 December 2026, three of them to the flag: see
`docs/superpowers/specs/2026-12-27-economy-design.md`, "What the game tells us".

## Not verified

- **How often a real driver goes bankrupt.** The hits of a race are an assumption, and half of them would halve the
  bankruptcies: see `docs/superpowers/specs/2026-12-29-bank-design.md`.
- **A long race** (45 minutes or more) started by the app in the real game.
- **The import of owned content** with the game closed, from the installed app, and with a menu not in
  English. Which of the 130 cars has no picture is not known.
- **Closing and minimizing the game** on the real RaceRoom: only in tests. A race started right after the import
  finds the game minimized.
- **Export and import of careers** through the real dialogs of Windows: the test answers them by itself.
- **A whole year in the game**, with two championships.
- **A race with 24 cars imported by the app.** The one seen in the game was read outside the app.
- **A series that drops under 16 liveries after a game update** during its championship. Only in tests.
- **Racing on when the player's own livery has left the game.** The app still sends its id, with the car of
  the last result. Only in tests.
- **Bringing the game to the front** in exclusive full screen and in VR. The window was tried only with
  `windowMode` 1, on one PC.
- **The guided launcher with chosen rivals.** It cannot ask for them one by one, so the result is doubtful.
- **`npm run race-test` after its last changes:** reading the result again and checking the options.
- **German, French and Spanish texts:** not read by native speakers.
- **Trust, reputation, offers and amounts with a real player.** They were balanced on simulated careers.
- **The sponsor who wants at most 4 hits.** The hits of a race are an assumption of the simulation: count them in
  real races, then correct `MAX_CLEAN_HITS` in `src/core/rules.ts`.
- **A part repaired in the pits, and damage to the suspension.** Never seen. A hit after the finish cannot be
  tried: the game's AI drives the car on the cool-down lap.
- **The pictures without a network.** The tests answer 404, which hides them in the same way.
- **The menu launcher when the game is slow** (it waits 3 seconds after the menu answers).
- **The setup of an update, started by the app.** A copy packaged as 0.1.0 found and downloaded the real 0.2.0
  on 28 December 2026, with the start of the setup replaced.

## Decisions that are easy to get wrong

- A race file exists from the start of the race, with other content: it is read again when it changes.
- The order of a race is the game's `place`. Do not work it out from times: a lapped car has no race
  time and an invalid lap has no lap time. The Toolbox does it, and orders lapped cars wrongly.
- A race left **before completing a lap** can be run again. From the first lap on it is "not classified":
  it costs 10 points of trust and counts as the last place in the average. The rules are `isFalseStart` in
  `src/core/rules.ts` and `classify` in `src/core/standings.ts`: a player without a race time has left.
- The season is judged by the **average race place**: targets, reputation and "the AI was too strong" use
  it. Standings, points, title, trust and salaries do not. Among equal rivals a driver who usually finishes
  10th ended about 20th in the standings.
- Targets shrink on grids under 24 cars (`targetOf` in `src/core/ladder.ts`).
- A grid is drawn in winter and saved. A result matches when it has every rival still installed and no car
  outside the grid, so an update between launch and import raises no question.
- Offers are drawn again only when no offer without a price can be signed any more.
- A career is left only when its last change is saved and no race waits for its result: the damage is read
  only while the career is open.
- Imported careers never replace one: a career that has gone on differently is added next to it.
- A championship left before its first result disappears and costs nothing. Later it costs 10 points of
  reputation.
- Career races always have qualifying. Without it the player starts from a fixed place. Practice comes
  first: 30 minutes of practice, 10 of qualifying, in `src/core/series.ts`.
- After the first race of a championship Home can advise another AI level, from the best laps of that
  race. Not tried with the real game, and 0.47% per level was measured on the Clio Cup only.
- The season summary suggests a lower AI level only when the target of a weak team was missed. A missed
  harder target says nothing: the next offers come from weaker teams.
- When a race is launched, the text "Waiting for the result" takes the place of the Race button. With
  _Cancel_ there, a double click on Race would cancel the race.
- The damage is the sum of the drops, not the last value: a repair in the pits does not erase it. The
  total survives the end of the race, because the result is imported a few seconds later. _Return to
  garage_ repairs the car too, before the import.
- RaceRoom is started only for a race or for the import of owned content, never with the app. The app minimizes
  it after that import, and closes it only when the player asks while closing the app.
- An update is downloaded only when the player asks: the app closes at the end, and with it goes the damage of
  a race in progress. The check runs once, at the start; when it fails, only the log says so.
- The pictures of the cars and tracks are asked to RaceRoom's site with an address found by trying, the same as
  R3E Toolbox. If it stops answering, only the pictures disappear.
- Damage missing from a round means "not read", not "no damage": nothing is charged and Home says so.
- A loan can be asked for at any time, one at a time. Below zero it is needed before the next race and the next year.
  Bankruptcy is worked out from balance and loan (`bankStatusOf` in `src/core/bank.ts`), never saved.
- The instalment of a race is saved in its round and is not in the earnings of the championship: only `balanceOf` takes
  it away.
- Above level 1 a seat costs money, renewals included, unless the reputation is well above the level (`freeReachOf`).
  A free seat at the highest level every year would undo it: not paying was then always better.
- Below a reputation of 30 (`isUnknown`) level 1 gives one free seat, at random, and no salary. The terms are written
  in the contract (`rookie`): derived from the reputation, they would change the past years.
- A seat that only a sponsor can pay can be ticked: `canBeSigned` opens the box, `signingProblem` opens Sign.

## Next

1. **A year by hand,** with the owner:
   - [ ] two championships, one of them with several makes;
   - [ ] close the app during one race;
   - [ ] leave one race halfway;
   - [ ] start one race with the guided launcher (open RaceRoom from Steam first, so it runs without
         `-webdev`) and accept its result;
   - [ ] withdraw from a third championship before its first race.

   If the real repairs are far from the simulation, change only `PART_PRICES` in `src/core/rules.ts`.

Later ideas: a ranking of the rivals from real results.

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
npm run lint && npm run dead-code && npm test && npm run test:app   # before a commit
npm run game-check                             # the installed game and simulated careers
npm run race-test                              # a real race: 2 laps, 29 cars
```

## Outside this repository

R3E Toolbox, branch `feat/auto-import`, not merged:

- Its result watcher is the one this app copied: it reads the file made at the start of a race and never
  the result. Fixed here in `src/main/resultWatcher.ts`.
- The automatic import would add an abandoned race to the championship as a normal one.
- Lapped cars can be in the wrong order among themselves. It costs points only when one of them is in the
  top 10.
