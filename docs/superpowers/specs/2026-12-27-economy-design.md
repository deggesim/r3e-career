# Economy and repairs — Design

**Date:** 2026-12-27
**Status:** Built and released in 0.1.0. Since then `2026-12-27-many-series-design.md` multiplies the amounts
by level and changes the price of a seat, and `2026-12-28-sponsors-and-paying-drivers-design.md` adds sponsors,
a non-goal here, and replaces "Paid seats". What is still to be tried in the game: see `docs/STATUS.md`.
**Changed since:** debts are no longer cleared, and money can end a career: see `2026-12-29-bank-design.md`.
**Extends:** `2026-12-26-career-app-design.md`, which left money and car damage out of v1.

## Intent

Driving should have a price. Today a crash costs trust only through the position lost. With this change
the driver earns a salary and prizes, pays part of the repairs, and can save up to buy a seat that their
reputation alone would not give them.

The career stays about **seats and contracts**, and the player still never types anything by hand.

**Goals**

- Know how much the player's car was damaged in a race, without asking the player.
- Give a driver of any level a reason to drive cleanly, and something worth saving for.
- Explain every amount on screen with one simple rule.

**Non-goals:** managing the team's budget, owning a car or a team, sponsors, loans, insurance, damage
of the AI cars, repairs that change the car in the game (the app cannot do it).

**Anti-goals:** a debt with no way out; a career that cannot go on because of money; a charge the player
cannot understand; a wrong charge when the damage could not be read.

## What the game tells us

Tried on RaceRoom 0.9.9.43 on 27 December 2026, in two races against 19 AI cars.

| Fact                                                                                        | How                                          |
| ------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Result files say nothing about damage or incidents                                          | 1,711 files read                             |
| The shared memory `$R3E` (version 3.6) gives engine, transmission, aerodynamics, suspension | Read during a race; 1 = intact               |
| It works against the AI, for the player's car only                                          | Same race; the official header says the same |
| Incident points are not available (-1) against the AI                                       | Same race                                    |
| One hard hit: engine -0.28, transmission -0.04, aerodynamics -1, all at the same instant    | Same race                                    |
| One light touch, probably: engine -0.0014                                                   | Same race                                    |
| Pausing keeps the values, leaving the race turns them all to -1                             | Same race                                    |
| Windows PowerShell 5.1, part of Windows, reads this memory with no added library            | The probe that recorded the race             |
| A player who leaves has no race time. In a timed race the AI cars get made-up ones          | 240 races against the AI: see "First step"   |

**Not known yet:** whether a pit stop can repair a part (one did not: see the fifth race); whether the
suspension is ever damaged (no hit did it so far). The rules below are written to hold in every case.

The readings of the first race, only where something changed. `game_mode` 3, `session_type` 2, `layout_id` 1672
and `finish_status` 0 in all of them but the last, where every value is -1:

| Time     | Phase | Lap | Engine | Transmission | Aerodynamics | Suspension |                |
| -------- | ----- | --- | ------ | ------------ | ------------ | ---------- | -------------- |
| 06:41:15 | 4     | 0   | 1      | 1            | 1            | 1          | On the grid    |
| 06:41:39 | 5     | 0   | 1      | 1            | 1            | 1          | Green flag     |
| 06:42:05 | 5     | 0   | 0.9986 | 1            | 1            | 1          | Light touch    |
| 06:42:53 | 5     | 1   | 0.9986 | 1            | 1            | 1          | First lap done |
| 06:43:00 | 5     | 1   | 0.7168 | 0.9626       | 0            | 1          | Hard hit       |
| 06:43:06 | 5     | 1   | 0.7168 | 0.9626       | 0            | 1          | Paused         |
| 06:43:10 | -1    | -1  | -1     | -1           | -1           | -1         | Left the race  |

The second race was driven to the flag, behind the leader, with the same mode, session and layout:

| Time     | Phase | `finish_status` | Lap | Engine | Transmission | Aerodynamics | Suspension |                     |
| -------- | ----- | --------------- | --- | ------ | ------------ | ------------ | ---------- | ------------------- |
| 14:56:24 | 5     | 0               | 0   | 1      | 1            | 1            | 1          | Green flag          |
| 15:01:31 | 5     | 0               | 5   | 1      | 0.9999       | 1            | 1          | Wear only           |
| 15:02:16 | 6     | 0               | 5   | 1      | 0.9999       | 1            | 1          | The leader finishes |
| 15:02:24 | 6     | 0               | 5   | 0.7791 | 0.9702       | 1            | 1          | Hit                 |
| 15:02:35 | 6     | 1               | 6   | 0.7791 | 0.9702       | 1            | 1          | The player finishes |
| 15:02:41 | -1    | -1              | -1  | -1     | -1           | -1           | -1         | Left the race       |

- Nothing changed on the results screen until the race was left: phase 6 and `finish_status` 1.
- The game wrote the result file at 15:02:33.7, about 1.7 seconds **before** `finish_status` became 1. In the
  fourth and fifth races it wrote it 22 and 12 seconds **after**, so the order is not fixed. The app imports
  a file 2 to 4 seconds after its last write: in both cases it has read the damage up to the line.
- The player can hardly cause a hit after the line: the game's AI drives the car on the cool-down lap (seen
  by the owner).
- Another program that reads the memory (CrewChief here) keeps it alive after the game is closed, with
  every value at -1. Those readings are ignored.

The third race was a career race played with the app, with the probe running next to it. The app saved what
the probe read in the race: engine 1, transmission 0.0935, aerodynamics 1, one hit.

- **Return to garage repairs the car:** every part goes back to 1, in qualifying and in the race. A hit in
  qualifying (engine 0) was gone before the race, and was not charged.
- In the race, _Return to garage_ is a retirement: `finish_status` 2, still in phase 6. The parts are back
  to 1 before the result is imported: only the sum of the drops keeps the damage.

The fourth and fifth races were career races too, with the probe next to the app. The app saved what the
probe read in both.

- **A restart inside the game** goes back to phase 3 with every part at 1, then to phase 5. The hit before it
  (engine 0, transmission 0.8861, aerodynamics 0) was not charged.
- **A pit stop** of 81 seconds after a light hit left engine 0.9623 and transmission 0.9952 as they were. The
  second hit was added to the first: engine 0.2287, transmission 0.0304, two hits, 2,439 of repairs.

## Approaches

**Whose money it is**

| Option              | Trade-off                                                                       |
| ------------------- | ------------------------------------------------------------------------------- |
| **Driver's wallet** | Fits the contracts: each offer now has a salary and a share of the repairs      |
| Team budget         | The player decides what the team spends: a management game, like the other apps |
| Player's own team   | Longest to build, and contracts lose their meaning                              |

Chosen by the owner: the driver's wallet.

**How to read the shared memory** (builder's call, not discussed with the owner)

| Option                           | Trade-off                                                                   |
| -------------------------------- | --------------------------------------------------------------------------- |
| **A Windows PowerShell process** | Proved on the real game, no dependency. One more process while a race is on |
| A native library (such as koffi) | No extra process, but a binary dependency to package and update             |

Chosen: PowerShell. If it cannot start, the damage counts as not read and nothing else changes.

## First step: a timed race left before the end

This belongs to version 0.1 and goes first, in a change of its own. It answers the open question in
`docs/STATUS.md`.

**Rule:** the player is classified only with a race time. The other cars keep today's rule.

Over 240 races against the AI, the player had a race time in 168, two of them finished a lap down. In
the other 72 they had none: 71 were already "not classified", and in one they were last with 9 laps out
of 10. Today, leaving a timed race after 75% of the winner's laps counts as a finish.

`RaceReport.abandoned` is then useless: remove it. `isFalseStart` does not change. Old saves keep the
field in their rounds: harmless.

## Rules

All amounts are in euros, whole numbers. They live in `src/core/rules.ts`.

### Contract terms

They follow the target, so they need no new field in the save.

| Target | Salary per race | Share of the repairs |
| ------ | --------------- | -------------------- |
| top 16 | 1,500           | 50%                  |
| top 10 | 2,500           | 30%                  |
| top 5  | 4,000           | 10%                  |

- The salary is paid for every race that counts, "not classified" included.
- **Prize:** 100 × the championship points of the race: 2,500 for a win, 100 for 10th place.
- A false start does not count: no salary, no prize, no repairs.

### Repairs

| Part         | Price of a new one |
| ------------ | ------------------ |
| Engine       | 10,000             |
| Transmission | 5,000              |
| Suspension   | 4,000              |
| Aerodynamics | 2,000              |

- The damage of a part is the **sum of its drops** during the race, so a repair in the pits does not
  erase it. It can be more than 1.
- A part that lost less than 0.01 in the whole race costs nothing.
- Repairs = sum of price × damage. The player pays the contract's share, rounded to the euro.
- The hard hit measured above costs about 5,020: 2,510 for a top 16 driver, 502 for a top 5 one.
- **Hits:** how many times the car was damaged. A drop of at least 0.01 in any part is a hit; drops less
  than 2 seconds apart are the same one. It is only shown: the money depends on the damage.
- **Damage not read:** no charge, and the debrief says so. Closing the app during a race therefore
  avoids the repairs. Accepted: it is a single-player game.

### Balance

- A career starts with 5,000.
- After each race: `+ salary + prize - share of the repairs`. It can go below zero.
- **At the end of a season a debt is cleared.** Without this rule, drivers who crash often in weak teams
  never came out of it.
- Money never stops a race, a season or a normal contract.

### Paid seats

Who offers a seat and its price were replaced: see `2026-12-27-many-series-design.md`, "Money".

- Every season one more offer can arrive: the best team with prestige above `reputation + 20`, the
  normal limit, and up to `reputation + 40`. Never the team of the last season. If there is none, there
  is no paid offer.
- **Price:** 1,500 × the points of prestige above `reputation + 20`: from 1,500 to 30,000.
- A paid seat has **no salary**. Prizes, target and share of the repairs are those of the team.
- It is shown even without enough money, with the button disabled: it is the thing to save for. The
  engine refuses it too.
- The price is paid when signing.
- If the team renews, the renewal is a normal contract: with a salary, without a price.
- Paid offers are not counted in "teams that want you", on Home and in the mail.

### Simulation

500 careers for each row, 6 seasons, the real engine, the installed game data, 6% of races left. The
player finishes around the typical place whatever the team. The severity of the hits is an assumption
around the only hard hit measured: about 3,700 of repairs on average.

| Typical finish | Hits per race | Net per season | Seasons ending in debt | Seasons that can buy a seat |
| -------------- | ------------- | -------------- | ---------------------- | --------------------------- |
| 3rd            | 0.6           | 34,300         | 0%                     | 44%                         |
| 6th            | 0.6           | 26,100         | 0%                     | 78%                         |
| 10th           | 0.2           | 17,500         | 0%                     | 79%                         |
| 10th           | 0.6           | 13,000         | 0%                     | 70%                         |
| 10th           | 1.5           | 2,800          | 22%                    | 24%                         |
| 16th           | 0.6           | 3,400          | 1%                     | 28%                         |
| 16th           | 1.5           | -9,900         | 94%                    | 0%                          |

These drivers never buy. "Can buy" starts from the second season. A 3rd-place driver can buy less often
because no better team is left.

- Buying at every chance leaves a 10th-place driver with about 17,000 after 6 seasons, instead of 83,000.
- They then meet the target in only 25% of the paid seasons: a paid seat is a gamble, not a shortcut.
- **Known limit:** strong drivers pile up money once they reach the top (about 210,000 after 6 seasons).
  Promotion between series, the next milestone, will give it a use.

## Reading the damage

A new `src/main/damageReader.ts` runs only while a round awaits its result, like the result watcher, and
starts and stops with it.

- It starts one `powershell.exe` that reads the memory twice a second and writes one line each time. When
  the game is closed the line is empty. Windows ends the process with the app: tried by killing the app.
- It opens and closes the memory at each reading. An open handle would keep it alive after the game.
- It trusts the memory only if `version_major` is 3 and `all_drivers_offset` is 2008, the place worked out
  from the official header. After a game patch that moves the fields, the damage is simply not read.

| Field                | Offset | Type  | Field           | Offset | Type    |
| -------------------- | ------ | ----- | --------------- | ------ | ------- |
| `version_major`      | 0      | int32 | `finish_status` | 996    | int32   |
| `all_drivers_offset` | 8      | int32 | `engine`        | 1984   | float32 |
| `game_mode`          | 16     | int32 | `transmission`  | 1988   | float32 |
| `game_in_replay`     | 28     | int32 | `aerodynamics`  | 1992   | float32 |
| `layout_id`          | 732    | int32 | `suspension`    | 1996   | float32 |
| `session_type`       | 780    | int32 |                 |        |         |
| `session_phase`      | 796    | int32 |                 |        |         |

What a reading means is decided by a pure function in `src/core/damage.ts`, tested without the game:

- **It counts** when it is a single race (`game_mode` 3), in the race session (`session_type` 2), with the
  green or the chequered flag (`session_phase` 5 or 6), on the round's layout, not a replay, and the four
  parts are 0 or more. The chequered flag counts because the leader may finish before the player.
- **The player's finish** (`finish_status` 1, shown just after the line) closes the count: later hits are free. Practice and
  qualifying cost nothing.
- **The first reading that counts is the starting point.** Only later drops are damage, so whatever
  qualifying left on the car is free. A value that goes up is a repair: it becomes the new reference.
- **A new race** starts from zero: the first reading with the green flag and `finish_status` 0 that comes
  after a race session before the green flag (`session_type` 2, `session_phase` from 1 to 4). It covers a
  restart inside the game. The total is not cleared before that reading: the results screen could show an
  earlier phase too, and the result is imported a few seconds after the finish.
- Anything else is ignored and the total is kept, so leaving the race does not lose it.

When a result arrives, from the folder or from a file, the round takes the damage read since the launch. A
doubtful result keeps what was read before the question: the player may race again before the answer. If no reading counted, it takes none. The damage is only in memory until then: an app
closed before the import loses it.

## Data

```ts
type Part = "engine" | "transmission" | "aerodynamics" | "suspension";
type Damage = { parts: Record<Part, number>; hits: number };
```

| Where                     | Change                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `Round`                   | `damage?: Damage`. Missing = not read                                               |
| `Contract`                | `price?: number`. Present = paid seat                                               |
| `CareerFile`              | `schemaVersion: 2`, `balance: number`: the money at the start of the running season |
| `SeasonSummary`           | `earnings?: number`: the net of the season, price included, before clearing a debt  |
| `result-accepted` (event) | `damage?: Damage`                                                                   |

As for trust, the money of the running season is **derived** in `src/core/season.ts`, never stored:

- each debrief gains `money`: salary, prize, repairs in full and the player's part, or repairs not read;
- `balanceOf(career)` = `balance` - price + the nets of the finished rounds; just `balance` once the
  season is finished, because closing it adds the season to `balance`.

**Migration from version 1:** add `balance: 5000`. The file is copied to `career.v1.json` first. The
running season gets salary and prizes for the races already done, with repairs not read. Past seasons
have no earnings and show "–". A season already finished adds nothing: the balance is 5,000. This is the first migration: `careerFile.ts` applies it to the save and to
its backup.

## Screens

Every text goes in the five languages. Amounts use `Intl.NumberFormat` with the app's language.

```text
Home, last race                          Contracts, an offer
───────────────                          ───────────────────
Race 3: your result                      #23  Some Team
Result          P12                      Seat of A. Driver
Trust           +4 → 58                  Target                 Top 16
Championship    P14 → P13                Prestige               32 / 100
Salary          +€1,500                  Salary per race        €1,500
Prize           €0                       Your share of repairs  50%
Repairs         -€2,510                  [ Sign with Some Team ]
Balance         €4,990
1 hit. The repairs cost €5,020:          Contracts, a paid seat
you pay 50%.                             ──────────────────────
                                         You bring the money
                                         Price of the seat      €18,000
                                         Salary per race        none
                                         You have €4,990: €13,010 short.
                                         [ Buy the seat ] (disabled)
```

- **Home:** the debrief above, and the balance next to target and trust. When the damage was not read:
  "The damage was not read, so you pay nothing. Keep the app open while you race."
- **Contracts:** the new terms, on offers and on the current contract. The balance above the offers.
- **Season:** a money column in the calendar, with the net of each race. The summary shows the earnings
  and, when a debt was cleared, says so.
- After the last race of a season that ends in debt, Home shows the balance once cleared, 0, and says why.
- **Driver:** the balance, in the career totals, and the earnings of each past season.

## Testing

- **Core:** each rule above; the readings of the table above as a test case; restart,
  pit repair, leaving, replay, another layout; a debt cleared; a paid seat refused, bought, then renewed.
- **Host:** a fake reader gives the damage; the result arrives with and without it; a version 1 save is
  migrated and its copy exists.
- **Reader:** the real PowerShell script against a fake shared memory with another name. It worked in the
  probe. It runs on Windows only.
- **App test:** the season it already plays, with the damage not read.
- **By hand:** one career race with a hit and one clean; one with damage in qualifying; one with a pit
  stop; one restarted in the game. Write the answers in `docs/STATUS.md`.

## Order of work

1. The rule for a race left before the end. For version 0.1.
2. Reading the damage, saved in the round. Nothing on screen yet. The race driven to the flag was recorded
   after writing it, because the owner could not drive before: the rules held.
3. Money, terms, paid seats and the migration.
4. Screens and texts.

Steps 2 to 4 were planned for version 0.2; the owner then put them in 0.1. The old spec, `docs/STATUS.md` and `CLAUDE.md` follow the change that makes
them wrong. `CLAUDE.md` says that lapped cars have no race time: true for the AI, not for a player who
reaches the flag.

## Left to the builder

Names, file split inside `src/core`, exact wording, layout details, and how the script is passed to
PowerShell (avoid `-EncodedCommand`: antivirus programs distrust it).

## Risks

- **Few measures.** Four hard hits, taken on purpose, and two light ones. The hard ones cost
  5,000, 2,400, 12,500 and 2,000 of repairs, against an average of 3,700 in the simulation. If real repairs are far from the simulation, only
  the four prices change.
- **Game patches** can move the fields: the check stops the reading, and the repairs become free until the
  offsets are updated.
- **Antivirus or company rules** may block PowerShell: same effect.
