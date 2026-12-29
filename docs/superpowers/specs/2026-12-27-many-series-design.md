# Many series, a dated calendar, parallel championships — Design

**Date:** 2026-12-27
**Status:** Approved by the owner on 27 December 2026. Built on 28 December on the branch `feat/many-series`,
not released. One year by hand is still to do: see `docs/STATUS.md`. Plan:
`docs/superpowers/plans/2026-12-27-many-series.md`.
**Version:** 0.2. Version 0.1.0 was released first.
**Extends:** `2026-12-26-career-app-design.md` and `2026-12-27-economy-design.md`. Where they differ, this one wins.
**Replaces:** the three themes planned after 0.1 (Clio → M2 → Carrera Cup promotion, life in the team, DTM).

In this document, **decided** marks what the owner chose. Everything else is the writer's call and can be changed.

## Intent

Today a career is eight races in a row with the same car. The owner wants a range of series to start from,
harder categories as the career goes on, a calendar with dates, and several championships in the same year,
in the spirit of Zero to Apex.

**Goals**

- Several starting series, and five levels to climb.
- Real choices in winter: which seats, in which series, on which dates.
- Every result still comes from a race that was really driven, with nothing typed by hand.

**Non-goals:** driver licences, tryouts, substitutions, events outside a championship, mid-season
contracts, weather by date, championships with several classes on track.

**Anti-goals:** invented results; a standings table whose rivals change at every race; a winter with
dozens of offers; an offer for a car the player does not own.

## Decided by the owner

1. Two races never fall on the same day. Two championships whose dates clash cannot both be signed.
2. The ladder below, with "class 2" meaning Group 2.
3. Grids of at most 24 cars, drawn at the start of the season and then fixed.
4. Up to 3 contracts a year. Standings, trust, target and AI level belong to each championship; money and
   reputation are shared.
5. At most 6 offers each winter. Races from March to October.
6. Home shows the next race by date, whatever the championship. Time moves by itself.
7. The current career is a test and is not converted.

## What the game allows

Tried on RaceRoom 0.9.9.43 on 27 December 2026.

| Fact                                                                          | How                                                                 |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| The menu has a screen to choose opponents livery by livery                    | Read in the code of the menu                                        |
| It sends them in `OpponentCarLiveryFilter`, a flat list of livery ids         | Same. A livery wanted twice is listed twice                         |
| A race with 23 chosen GT4 liveries puts exactly those 23 on the grid          | One race: 24 rows in the garage, all 23 chosen drivers, no stranger |
| Without the list, a class bigger than the grid gets different rivals          | 33 GT4 races with 18 cars: 15 grids, 150 liveries                   |
| Series with several makes work                                                | Result files of DTM 1992, WTCC 2013 and 2017, WTCR 2019             |
| Every class has a `PerformanceIndex`: the lower, the faster                   | `r3e-data.json`                                                     |
| 168 layouts on 76 tracks hold 24 cars, after today's `excludedLayouts` filter | `r3e-data.json`                                                     |

This corrects the first design, which said that the menu cannot choose opponents one by one.

**Not known yet, and tried first** (see "Order of work"): the livery ids in the result file of such a race;
the list together with practice and qualifying; a second class. If the result file does not hold the chosen
liveries, stop and come back to the owner: the grids of 24 depend on it.

## Approaches

**What happens when two races clash**

| Option                         | Trade-off                                                              |
| ------------------------------ | ---------------------------------------------------------------------- |
| **They cannot**                | Dates matter when signing. Every result is driven                      |
| The player chooses one to skip | More tension, as in Zero to Apex, but the app must invent race results |

Chosen by the owner: they cannot.

**Where the list of series comes from**

| Option                          | Trade-off                                                             |
| ------------------------------- | --------------------------------------------------------------------- |
| **Written by hand in the code** | A new class needs a new version of the app. Nothing odd gets in       |
| Worked out from the game's data | New classes appear alone, together with esports copies and prototypes |

Proposed to the owner, who confirmed: by hand.

**Which cars race**

| Option                           | Trade-off                                                              |
| -------------------------------- | ---------------------------------------------------------------------- |
| **At most 24, chosen by us**     | Works for every class, and on every track that suits cars              |
| The whole class, as for the Clio | Leaves out Super Touring, TCR, GT4, GT3, Group 2 and 5: 61 to 657 cars |
| Rivals drawn by the game         | Nothing to build, but the standings mean nothing                       |

Chosen by the owner: at most 24. The Clio Cup goes from 29 cars to 24, like the others.

## The ladder

The levels follow the performance index, except for the single-seaters, which have a path of their own, and
the trucks. The number is the class id. **Family:** in one winter at most one offer comes from each family,
renewals aside, so the many DTM years do not fill the list. A series without a family counts by itself.

| Level | Series (class id)                                                                                                                                                                   | Family       |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1     | Clio Cup (14240), Group 2 (8483), NXT Gen Cup (13358), Mazda MX-5 Cup (10977), Porsche 944 Turbo Cup (11564), Porsche 964 Cup (7287), FR Junior (253), Crosslé 90F (10899)          |              |
| 2     | WTCC 2013 (1922)                                                                                                                                                                    | WTCC         |
| 2     | WTCR 2018 (7009), 2019 (7844), 2020 (9233), 2021 (10344), 2022 (11317), Touring Cars Cup, the TCR class (8660)                                                                      | TCR          |
| 2     | Audi Sport TT Cup 2015 (4680), 2016 (5726)                                                                                                                                          | Audi TT Cup  |
| 2     | Touring Classics (1712), Truck Racing (9989), BMW M235i (6344), BMW M2 Cup (10909), Alpine A110 Cup (13397), Cayman GT4 Trophy (6648), GT4 (5825), Group 4 (7304), Tatuus F4 (4867) |              |
| 3     | WTCC 2014 (3905), 2015 (4517), 2016 (6036), 2017 (6309)                                                                                                                             | WTCC         |
| 3     | Carrera Cup Deutschland 2019 (7982) and 2023 (12015), Scandinavia (8165), North America 2024 (12969), Porsche 991.2 GT3 Cup (6345), Porsche 992 GT3 Cup (12302)                     | Carrera Cup  |
| 3     | DTM 1992 (3499)                                                                                                                                                                     | Historic DTM |
| 3     | Super Touring (1710), CUPRA e-Racer (8682), KTM X-Bow (5385), Audi TT RS (5234), Aquila CR1 (255), Procar (2378), GT2 (8248), Silhouette (1717), Group 5 (1708), FR3 (5652)         |              |
| 4     | DTM 1995 (7075), DTM 2002 (13264)                                                                                                                                                   | Historic DTM |
| 4     | DTM 2021 (10396), 2023 (12196), 2024 (12770), 2025 (13136), 2026 (13571)                                                                                                            | DTM          |
| 4     | ADAC GT Masters 2013 (2922), 2014 (3375), 2015 (4516), 2018 (7278), 2020 (7767), 2021 (11566)                                                                                       | GT Masters   |
| 4     | GT3 (1703), GT1 (1687), GTR 2 (1704), GTE (8600), GTO Classics (1713), Zonda R (7110), FR2 (4597), P2 (1923)                                                                        |              |
| 5     | DTM 2013 (1921), 2014 (3086), 2015 (4260), 2016 (5262), 2020 (9205)                                                                                                                 | DTM          |
| 5     | Hypercars (13129), Mazda DPi (12003), Group C (4121), FR US (5383), FR X-90 (7214), FR X-22 (10050)                                                                                 |              |

- **Left out:** classes with fewer than 16 liveries (P1, Praga R1, KTM GTX and smaller), drift, hill climb,
  esports copies, showcase classes, FR X-17, Crosslé 9S.
- Six series have a single team (NXT Gen, Porsche 964, Crosslé 90F, both Audi TT Cups, CUPRA e-Racer). Each
  driver there counts as a team of their own, shown with the driver's name, so there are strong and weak
  seats as elsewhere.
- A series is hidden when the installed game has fewer than 16 of its liveries. The career goes on without it.
- Each entry has: `id` (written in the save, never changed), `classId`, `level`, `family`, `name`. The car is no
  longer part of a series: the livery decides it. Practice stays 30 minutes and qualifying 10 for everyone.

## What the player owns

The app cannot read what was bought. The new career screen asks, as it already does for tracks.

- **Cars, not series:** in a series with several makes the player may own only one. Series are listed by
  level; ticking a series ticks all its cars, and opening it shows them one by one. A car used by several
  classes is one tick for each class it has, because the game gives it a different id in each.
- A seat can be offered only if its car is owned. The rivals can drive anything.
- A career needs at least one owned car of level 1 and, as today, 4 suitable layouts.
- Cars and tracks can be changed at any time from the Driver screen.
  - **Added:** used from the next draw. The screen that closes the year reminds the player to update them
    **before** opening the winter, when offers, grids and calendars are drawn. For the only case in which
    offers are drawn again, see "Offers".
  - **Car removed:** its open offers can no longer be signed. A championship already signed goes on, or the
    player withdraws from it.
  - **Track removed:** the rounds still to be raced there get another owned layout, with the same dates.
    Removing is refused when fewer than 4 suitable layouts would be left.

## The year

```text
winter ── offers, choose 1 to 3 seats, AI levels ──▶ March … October: races by date ──▶ year closed ──▶ winter
```

### Dates

- The first year is 2026 for every career. (Until 2026-12-29 it depended on `createdAt`.)
- A season has 32 race Sundays from the first Sunday of March, so it ends in October. They form 8 blocks of 4.
- Each series has a **turn** from 0 to 3 for the year and races once in each block. In every block the four
  turns are shuffled onto the four Sundays, the same way for all series. So two series with the same turn
  clash at every round, two with different turns never do, and the gap between two rounds goes from 1 to
  7 weeks.
- Last year's series that offer a renewal get different turns first, so the player can always keep all their
  seats. The other turns are dealt evenly over the other series, after shuffling them.
- Layouts are drawn for each series with today's `drawCalendar`.
- Random dates were discarded: two series would clash two times out of three.

Everything is drawn with `createRng`, with the series id and the year in the purpose.

### Offers

One offer is one seat: series, team, livery, target, dates, salary, share of repairs, and a price if it is for sale.
The target is shown as "on average in the top N": see "The average place".

**First winter:** one offer from each level 1 series the player owns, up to 8. The limit of 6 starts from the second.
While the driver is unknown only one level 1 seat is free: see `2026-12-29-unknown-driver-design.md`.

**Every later winter,** in this order, until there are 6:

1. The renewals of last year's championships with trust of at least 40, up to 3.
2. One offer from the highest open level, if the player owns a car there.
3. One better team, by prestige, in a series raced last year.
4. One seat for sale: see "Paid seats". (Steps 2 to 5 and the paid seats changed with
   `2026-12-28-sponsors-and-paying-drivers-design.md`: above level 1 a seat usually costs money.)
5. Other open series, drawn at random, first those whose turn is not in the list yet.

- Steps 2 and 5 choose the best team within reach that has an owned car. (Step 5 now only among the free seats.)
- A step that finds nothing is skipped. If no offer is without a price, one of the weakest teams of the owned
  level 1 series offers a seat.
- One contract at most for each series.
- Every winter has at least one offer without a price.
- A team never sells a seat while it offers a free one in the same series.
- Offers are drawn again only when a change of cars, or of the installed game, leaves no free offer that can
  be signed.

**Signing:** the player ticks 1 to 3 offers and confirms once. A seat whose turn is taken is disabled, with the
name of the championship it clashes with. The seats for sale must be covered by the balance all together. The
engine checks the same rules. After signing, the only way out is to withdraw: see "Racing".

Then the player confirms an AI level for each championship. The suggestion exists already: it now uses the
class and the layouts of that championship. It locks after 2 results of that championship, as today.

### Racing

- Only the next race by date can be launched. There is no skipping and no choosing the order.
- **Withdrawing** from a championship is always possible, after a confirmation, unless a race awaits its
  result. It is the way out when the game refuses a car. Before the first result it costs nothing, and the price
  of a bought seat comes back. Later it counts as -10 of reputation, with no renewal and no money back. Its other
  rounds are dropped, and no result is invented.
- A championship closes with its last race: final position, average place, message, no wait for the others.
- The year closes when every championship is closed or withdrawn. One left before its first result does not
  count in the average of the reputation. Then reputation moves, a debt is cleared, and the
  player starts the next winter.

## Grids

At the start of winter each series that can make an offer gets its grid for the year:

1. The liveries of all its offers, renewal included. They are chosen first, among all the seats of the series with
   an owned car. (Changed while planning: a grid drawn first could hold no team within reach.)
2. Others at random, until 24 or until the series has no more.

- A driver name appears once. When two liveries share a driver, only the first drawn is kept.
- Only seats on the grid are offered. The grid is saved with the championship and never changes during the year.
- The race sends the grid without the player's livery as `OpponentCarLiveryFilter`, and its length as
  `NumberOfOpponents`.
- **A livery disappears with a game update:** it is left out of the list, and the grid gets smaller. If it is
  the player's, the season goes on with the stored data, as today.
- A result is a `match` when it has the player's livery, every rival of the grid that is still installed, and
  no car outside the grid. Another set is `doubtful`, and the player decides, as today.
- **Guided launch:** the checklist cannot ask for 23 liveries by hand. It asks for class and number of
  opponents, and says that the rivals may differ. The result is then `doubtful`; if accepted, unknown rivals
  enter the standings with their points.

## Rules that change

### The average place

**Decided by the owner on 28 December 2026,** with the numbers of "Prestige and reach". Before, the final position in the
championship judged the season.

- The team's target means "on average in the top N": the mean of the places in the races, not rounded, is not
  above N. A race not classified counts as the last place, the number of cars on the grid.
- Reputation: `clamp(round(2 × (target − average place)), −10, +15)`, plus 10 for the title. The title is
  still the first place in the standings.
- "The AI was too strong" means that a championship raced to the end missed the target of a weak team.
- Trust, salaries, points and standings do not change.

**Why:** the AI rivals are nearly equal. Between two races with the same grid, the finishing orders of the AI cars
have a correlation of 0 to 0.15 in one-make series and of 0.3 to 0.5 with several makes, measured on the owner's result files on
28 December 2026. Equal rivals share the points evenly, so in simulated championships of 24 cars a driver who usually finishes
10th ended 20th in the standings, and lost reputation every year even in the weakest team.

### Prestige and reach

- Prestige keeps its range, 10 to 95 spread evenly, but for each series: a team in two series has two values.
  It still decides target, salary and share of the repairs.
- **Targets on small grids:** with fewer than 24 cars the target becomes `round(target × cars / 24)`. With 16 cars, top
  16, 10 and 5 become top 11, 7 and 3: otherwise "on average in the top 16" could not be missed. Salary and share of the
  repairs follow the team's band (weak, middle, strong), which the contract now stores, not the number.
- Reputation stays one number from 0 to 100 and starts at 20.

| Level | Opens at reputation | Can raise reputation up to | Money |
| ----- | ------------------- | -------------------------- | ----- |
| 1     | always              | 37                         | × 1   |
| 2     | 30                  | 54                         | × 1.5 |
| 3     | 38                  | 60                         | × 2   |
| 4     | 55                  | 85                         | × 3   |
| 5     | 82                  | 100                        | × 4   |

- **Reach:** a team wants the player when `prestige <= 35 + 2 × (reputation - opening)`, with 20 as the opening
  of level 1. A level that has just opened offers its weak teams; 30 points later, its best. Level 5 has only 18
  points left, so there the reach grows faster, by 60 / 18 a point, and is 95 at reputation 100.
- A level closes again if reputation drops below its opening. A renewal is still offered.
- **At the end of the year** each championship gives the change of "The average place". A gain stops at the ceiling of its
  level, and never lowers a reputation already above it. Reputation moves by the average of the
  championships, rounded: more championships bring more money and more variety, not a faster climb.

### Money

- Salary, prize, repairs and seat prices are multiplied by the level. The rest of the economy does not change.
- **Paid seats:** the best team with an owned car, in any open series, with prestige above its reach and at
  most 20 points above. Price: 1,500 × the points above the reach × the level. **Replaced** by "Paying drivers" in
  `2026-12-28-sponsors-and-paying-drivers-design.md`.

### To check by simulation before building the screens

500 careers for each profile, 10 years, with 1 and with 3 championships a year, as in the economy spec. "Reaches"
means that the level is open at the end of a year, in the median career. The player finishes around the same place
at every level: a stronger player raises the AI level instead. `npm run game-check` runs it. Wanted:

- a driver who usually finishes 3rd reaches level 5 in 5 to 8 years, one who finishes 10th reaches level 3;
- one who finishes 16th always has at least one offer, and normally stays in levels 1 and 2;
- at every level a debt is possible but is not the normal result.

If a wish fails, change only the openings, the ceilings, the reach and the money multipliers, and write the new
numbers here. If that is not enough, go back to the owner before touching the change of reputation or the targets.

**Done on 28 December 2026: every wish passes.** Since the drivers pay, the 10th place with 3 championships does not
reach level 3: see `2026-12-28-sponsors-and-paying-drivers-design.md`. With the final position no numbers could satisfy the 10th place, so
the average place was tried and approved. Two kinds of rivals, and the wishes must hold with both: EQUAL ones are
shuffled in each race; MIXED ones have a hidden strength for each championship, with a correlation of 0.4 between two races.

| Usual place | Championships | Rivals | Levels 2, 3, 4, 5 open in year | Open level 5 | One free offer | Years in debt: level 1 / worst level above | Balance after 10 years |
| ----------- | ------------- | ------ | ------------------------------ | ------------ | -------------- | ------------------------------------------ | ---------------------- |
| 3rd         | 1             | EQUAL  | 1, 2, 3, 5                     | 100%         | 0.0%           | 0.2% / 0.0%                                | 1,091,000              |
| 3rd         | 1             | MIXED  | 1, 2, 3, 5                     | 100%         | 0.0%           | 0.4% / 0.0%                                | 1,034,000              |
| 3rd         | 3             | EQUAL  | 1, 2, 4, 7                     | 99%          | 0.0%           | 0.0% / 0.0%                                | 1,996,000              |
| 3rd         | 3             | MIXED  | 1, 2, 4, 8                     | 92%          | 0.0%           | 0.0% / 0.0%                                | 1,900,000              |
| 6th         | 1             | EQUAL  | 1, 2, 4, 7                     | 83%          | 0.0%           | 0.4% / 0.0%                                | 659,000                |
| 6th         | 1             | MIXED  | 1, 2, 4, –                     | 19%          | 0.0%           | 1.0% / 0.0%                                | 572,000                |
| 6th         | 3             | EQUAL  | 1, 2, 5, –                     | 26%          | 0.0%           | 0.0% / 0.0%                                | 1,337,000              |
| 6th         | 3             | MIXED  | 1, 2, 5, –                     | 3%           | 0.0%           | 0.0% / 0.0%                                | 1,229,000              |
| 10th        | 1             | EQUAL  | 1, 5, –, –                     | 0%           | 0.0%           | 1.4% / 0.6%                                | 210,000                |
| 10th        | 1             | MIXED  | 1, 4, –, –                     | 0%           | 0.0%           | 0.8% / 1.1%                                | 210,000                |
| 10th        | 3             | EQUAL  | 1, 4, –, –                     | 0%           | 0.0%           | 1.7% / 0.1%                                | 584,000                |
| 10th        | 3             | MIXED  | 1, 4, –, –                     | 0%           | 0.0%           | 0.8% / 0.0%                                | 580,000                |
| 16th        | 1             | EQUAL  | –, –, –, –                     | 0%           | 8.0%           | 2.8% / –                                   | 34,000                 |
| 16th        | 1             | MIXED  | –, –, –, –                     | 0%           | 8.7%           | 2.4% / –                                   | 31,000                 |
| 16th        | 3             | EQUAL  | –, –, –, –                     | 0%           | 0.9%           | 1.4% / –                                   | 80,000                 |
| 16th        | 3             | MIXED  | –, –, –, –                     | 0%           | 0.6%           | 1.4% / –                                   | 78,000                 |

Medians of 500 careers. A dash is a level that does not open in 10 years. "One free offer" is the share of winters with
only one offer without a price; the 10th place and better always have at least 5. The simulated driver never buys a seat.

**Known limits**

- Money piles up without a use: about 2 million for a 3rd place driver with 3 championships a year. Slowed down
  since then by `2026-12-28-sponsors-and-paying-drivers-design.md`: the balances above are from before it.
- The margins of the 3rd place are thin: with 1 championship and EQUAL rivals the median reputation after year 4 is 81, and level 5
  opens at 82; with 3 championships and MIXED rivals it opens in year 8, the last one wanted.
- Debts are rare above level 1: 1.1% of the years at most.
- In the simulation the player's place does not depend on the rivals, and the form is the same in every series:
  real careers will vary more.
- Offers are fixed for the winter, with one exception: they are drawn again when the player could not go on
  (see "Offers").

## Data

The save goes to `schemaVersion: 3`. Names are a proposal.

```ts
type CareerFile = {
  schemaVersion: 3;
  // createdAt, seed, driverName, ownedTrackIds, raceMinutes, reputation, balance, messages: as today
  ownedCarIds: number[];
  /** By series id, then by team name. */
  prestige: Record<string, Record<string, number>>;
  year: Year;
  /** Whole years: their summaries are derived, like the standings. */
  history: Year[];
};

type Year = {
  /** The calendar year, for example 2027. */
  number: number;
  phase: "offers" | "racing" | "finished";
  offers: Offer[];
  championships: Championship[];
};

/** Everything needed to turn it into a championship: nothing is drawn again when signing. */
type Offer = {
  seriesId: string;
  turn: number;
  contract: Contract;
  grid: number[];
  rounds: { layoutId: number; date: string }[];
};

type Championship = {
  seriesId: string;
  contract: Contract;
  /** Livery ids, the player's included. */
  grid: number[];
  aiLevel?: number;
  withdrawn?: true;
  /** Today's `Round`, plus `date` as "2027-03-07". */
  rounds: Round[];
};
```

- Events name a championship by `seriesId` and a round by its index. `contract-accepted` becomes
  `contracts-signed`, with the list of series ids and liveries. `ai-level-set` gains the series id. New ones:
  `championship-withdrawn` and `ownership-changed`.
- Standings, trust, debriefs and earnings stay derived, and now start from a championship.
- A save of version 1 or 2 is **not migrated**. The app says that the career comes from an older version
  and opens the new career screen; creating one archives the old file, as it already does for a damaged
  one. The migration from version 1 is removed.
- The catalog holds every series: about 3,000 liveries, instead of 29. Sending it with every state would be wasteful:
  the window should receive it once.

## Screens

**Home:** the next race, whatever the championship, and the state of each one.

```text
 Sunday 14 March 2027                                     Balance 12,400   Reputation 34
 ┌──────────────────────────────────────────────┐
 │ Mazda MX-5 Cup · Round 1 of 8                │   Clio Cup       R1 done   4th   trust 56
 │ Zandvoort, Grand Prix                        │   MX-5 Cup       R1 next    –    trust 50
 │ [ Race ]                                     │   BMW M2 Cup     28 March   –    trust 50
 └──────────────────────────────────────────────┘
```

**Contracts, in winter:** offers with a tick, grouped by level.

```text
 [x] Clio Cup      Team A   on average in the top 16   1,500 a race   7 Mar, 11 Apr, …
 [ ] MX-5 Cup      Team B   on average in the top 10   2,500 a race   14 Mar, 4 Apr, …
 [–] Porsche 944   Team C   on average in the top 16   1,500 a race   Same dates as Clio Cup
                                                     1 of 3 seats   [ Sign ]
```

**Season:** all the races of the year in one list by date, with a filter for each championship, then the
standings of the chosen one. Past years too.
**Race:** as today, with the date and the series.
**New career:** name, cars by level and series, tracks, race length.
**Driver:** open levels, what opens next and at which reputation, past years, owned cars and tracks.

New texts go in all five languages. Dates follow the language of the app. If a car has no picture, the plate is
shown, as today.

## Errors

| Case                                                | Behaviour                                                                         |
| --------------------------------------------------- | --------------------------------------------------------------------------------- |
| No series of the ladder in the installed game       | Today's "update the game" screen                                                  |
| The player owns nothing in an open level            | Its step in the offers is skipped. The Driver screen says which level it is       |
| A car ticked by mistake: the game refuses the race  | Cancel the race, untick the car, withdraw from the championship. The others go on |
| Four tracks and three championships                 | Allowed. The new career screen says that tracks will repeat                       |
| The series of a championship leaves the game's data | The championship goes on with the stored data; no new offers from it              |

## Testing

- **Core:** no two signed championships share a date, over many seeds; 8 dates from March to October; grids
  without repeated liveries or drivers, with the renewal in; order and limit of the offers; families; owned
  cars; levels that open and close; reputation ceiling and average; money by level; targets on small grids; withdrawing before
  and after the first result; cars and tracks removed during a year; every illegal event.
- **Series list:** unique ids, and each class present with at least 16 liveries in the installed game. This last
  check needs the game, so it goes in a tool, not in CI.
- **Host:** a result reaches the right championship; an old save is archived, not lost.
- **App:** one year with two championships, played with written result files.
- **Game:** `npm run race-test` gains `--class` and `--rivals`, sends a list of rivals, and checks the liveries in the result.

## Order of work

1. **Release 0.1**, as `docs/STATUS.md` says.
2. **The rest of the proof in the game:** the three unknowns above, with `race-test`.
3. **Core:** series, owned cars, grids, dates, offers, reputation, money, save version 3. Then the simulation.
4. **Host:** catalog of many series, launch with rivals, result for the right championship.
5. **Screens.**
6. **By hand:** one year with two championships, one of them with several makes.

## Left to the builder

File layout, the shape of the messages between the processes, component names, how the car list folds, the exact
wording of the texts.
