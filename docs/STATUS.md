# Status

**Updated:** 2026-12-26, milestone 3 built, checks by hand still to do. Update this file when a milestone ends.

R3E Career adds a single-player career to RaceRoom that needs no data entry: press **Race**, drive, and
the result comes back by itself. The way it works was proved on the real game. The main process now
plays a whole career: what is missing are the checks by hand of milestone 3 and the screens
(milestone 4).

## Milestones

| #   | Milestone                                           | State                                                         |
| --- | --------------------------------------------------- | ------------------------------------------------------------- |
| 1   | Skeleton: window, RaceRoom found, CI, installer     | Done. The installer built by CI installs and opens on Windows |
| 2   | Core: all the rules                                 | Done, 106 unit tests                                          |
| 3   | Host: saves, result watcher, launcher, notification | Built, 137 unit and 2 app tests. **Checks by hand: next**     |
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
| KW's public data has 6 Clio Cup liveries less than the installed game   | Compared the two files                                   |

## Not verified

- **Leaving a timed race after the first lap.** The game gives the other cars made-up times, so the app
  does not know the race was left: with at least 75% of the winner's laps the player is classified.
- **The installed build,** notification included. The notification appears with `npm run dev`.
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

## Next: check milestone 3 by hand

Steps 1–9 of `docs/superpowers/plans/2026-12-26-milestone-3-host.md` are done. Step 10 needs a player, with
RaceRoom, from the DevTools console of `npm run dev` (Ctrl+Shift+I):

```js
let s = await window.app.getState();
console.table(s.catalog.tracks.map(({ id, name }) => ({ id, name }))); // pick the ids of your tracks
await window.app.send({
  type: "create-career",
  driverName: "Test",
  ownedTrackIds: [/* your ids */],
  raceMinutes: 20,
});
s = await window.app.getState();
await window.app.send({
  type: "accept-contract",
  liveryId: s.career.season.offers[0].liveryId,
});
await window.app.send({ type: "set-ai-level", level: 95 });
await window.app.send({ type: "race" });
```

Done on 26 December 2026: the app started the game, the race had practice, qualifying and the right
length, a finished race was imported after a restart, and a false start was recognised with the app
open: the round could be raced again. The Windows notification appeared. A whole race finished with the app open was
imported 3 seconds after the game wrote the file.

1. The game starts by itself, the race has qualifying and the right length, and the notification arrives
   when the result is written.
2. Close the app during a race, finish it, open the app: the result is imported.
3. Leave a race on the first lap: the round can be raced again.
4. The installed build shows the notification too. It needs the Start menu shortcut made by NSIS; with
   `npm run dev` Windows may show none.

## Real files to test with

In `Documents/My Games/SimBin/RaceRoom Racing Experience/UserData/Log/Results`. They hold the names and
ids of real players, so do not copy them into the repository.

| File                            | What it shows                                  |
| ------------------------------- | ---------------------------------------------- |
| `2026_12_26_06_44_02_Race1.txt` | Clio Cup, finished, player 25th of 29          |
| `2026_12_26_07_02_02_Race1.txt` | Clio Cup, left on the first lap: a false start |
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

- The automatic import would add an abandoned race to the championship as a normal one.
- Lapped cars can be in the wrong order among themselves. It costs points only when one of them is in the
  top 10.
