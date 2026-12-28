# Many Series, Dated Calendar, Parallel Championships Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A career of dated years, with up to three championships at once, chosen among 79 series on five levels.

**Architecture:** The new core is written next to the old one, in new files, so every task leaves the app working. A simulation decides the numbers before anything uses them. Task 10 connects the new host and screens and deletes the old ones; the last tasks complete the screens.

**Tech Stack:** TypeScript, Electron, React, React Router, Vitest, i18next, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-27-many-series-design.md`

## Global Constraints

- Arrow functions only, no `class`, `type` over `interface`, named exports, relative imports, English comments.
- `src/core`: no Electron, Node, React, `Math.random()` or `Date.now()`. Dates are UTC, written "2027-03-07".
- No new dependency. TypeScript stays below 6.1.
- Files that `tools/race-test.ts` uses, and their value imports, keep the `.ts` extension.
- Every draw uses `createRng` with the seed, the purpose, the year and the series id where there is one.
- At most 24 cars on a grid, 3 contracts a year, 6 offers a winter (8 in the first), 8 rounds a championship.
- Money in whole euros. Rules and numbers live in `src/core/ladder.ts` and `src/core/rules.ts` only.
- Every text exists in the five files of `src/shared/locales/`.
- Branch: `feat/many-series`, cut from `docs/multi-series-design`. Never commit on `master`. It is merged after 0.1 is released.
- Before each commit all of these pass. They do not depend on each other: run them at the same time.
  `npm run lint`, `npm run format:check`, `npm test`, `npm run test:app`
- `format:check` fails on `.superpowers/sdd/probe/offsets.json` on the owner's computer: git ignores that file. Any other name is a real failure.

## Review Focus

1. A game update removes a rival's livery during the year: the race starts without it and its result still matches. Task 9.
2. The player removes a track while a race on it awaits its result: that race stays, later ones move. Task 7.
3. The app is closed during a race of the second championship: the result reaches that championship at the next start. Task 9.
4. The player withdraws from the only championship left: the year closes, winter can start. Task 7.
5. The player owns one make of a series with several: every offer is for that make, in every winter. Task 6.

## Files

| File                                  | Responsibility                                         | Task  |
| ------------------------------------- | ------------------------------------------------------ | ----- |
| `src/core/raceSetup.ts`               | Address of a race, now with a list of rivals           | 1     |
| `src/core/series.ts`                  | The ladder: 79 series                                  | 2     |
| `src/core/catalog.ts`                 | What the installed game has for those series           | 2     |
| `src/core/raceDates.ts`               | Sundays, turns                                         | 3     |
| `src/core/grid.ts`                    | The 24 cars of a championship                          | 3     |
| `src/core/ladder.ts`                  | Levels, reach, targets, terms, reputation              | 4     |
| `src/core/careerYear.ts`              | Types of the save and of the events                    | 5     |
| `src/core/championship.ts`            | Everything derived: standings, trust, money, next race | 5     |
| `src/core/winter.ts`                  | Turns, offers, grids and calendars of a new year       | 6     |
| `src/core/careerEngine.ts`            | `startCareer`, `applyCareerEvent`                      | 7     |
| `tools/game-check.test.ts`            | Ladder against the installed game, and the simulation  | 2, 8  |
| `src/main/yearHost.ts`, `yearFile.ts` | New host and save. Renamed in Task 10                  | 9     |
| `src/shared/yearContracts.ts`         | New messages between the processes. Renamed in Task 10 | 9     |
| `src/renderer/**`, `e2e/app.test.ts`  | Screens                                                | 10–12 |

Deleted in Task 10: `gameData.ts`, `career.ts`, `season.ts`, `offers.ts`, `engine.ts` of `src/core`, with their tests.

---

### Task 1: A race with chosen rivals

This is a gate. It needs the owner at the computer, with RaceRoom.

**Files:**

- Modify: `src/core/raceSetup.ts`, `src/core/raceSetup.test.ts`, `tools/race-test.ts`, `docs/STATUS.md`

**Interfaces:**

- Produces: `RaceSetup.opponents: number | number[]`. A number lets the game draw them, a list names their liveries.

- [ ] **Step 1: Write the failing test** in `raceSetup.test.ts`

```ts
it("names the rivals, one livery each", () => {
  const address = raceAddress({ ...setup, opponents: [11, 12, 13] });
  const { EventSettings } = JSON.parse(
    decodeURIComponent(address.split("data=")[1]!),
  ).SingleRaceSettingsNew;
  expect(EventSettings.NumberOfOpponents).toBe(3);
  expect(EventSettings.OpponentCarLiveryFilter).toEqual([11, 12, 13]);
});
```

`setup` is the timed race that the file already uses. The two recorded addresses must keep passing.

- [ ] **Step 2:** `npx vitest run src/core/raceSetup.test.ts`. Expected: FAIL, the filter is `[]`.
- [ ] **Step 3:** Implement it in `raceAddress`. Update its comment: the menu's own code sends this list, read on 27 December 2026.
- [ ] **Step 4:** Same command. Expected: PASS.
- [ ] **Step 5:** Give `race-test` the options `--class <id>` (default 14240), `--rivals <n>`, `--practice <min>`, `--qualifying <min>`. With `--rivals`, take n liveries of the class with different teams and drivers, never the player's; pass them as the list. The player's car and livery come from the class, or from `--livery`. `checkGrid` and `checkResult` compare with that list, and print `rivals not chosen: none` or their liveries. Without `--rivals` nothing changes.
- [ ] **Step 6: Try it in the game with the owner.** RaceRoom closed at the start of each run. Leave each race after one full lap.

```bash
npm run race-test -- --class 5825 --livery 8291 --rivals 23
npm run race-test -- --class 1922 --rivals 22 --practice 1 --qualifying 5
```

Expected, both times: 23 or 22 rivals on the grid, `rivals not chosen: none` in the result file, no livery twice.
If the owner does not own the car of the second run, use another class with several makes that they own.

**Gate: if the result file holds other liveries, stop and go back to the owner.** Grids of 24 depend on it.

- [ ] **Step 7:** Write the outcome in "What was verified" of `STATUS.md`. Commit: `feat: races with chosen rivals`.

---

### Task 2: The ladder and the catalog

**Files:**

- Modify: `src/core/series.ts` (keep `CLIO_CUP` until Task 10), `src/core/fixtures.ts`, `package.json`
- Create: `src/core/catalog.ts`, `src/core/catalog.test.ts`, `src/core/series.test.ts`, `tools/game-check.test.ts`

**Interfaces:**

- Produces, in `series.ts`:

```ts
export type Level = 1 | 2 | 3 | 4 | 5;
export type LadderSeries = {
  /** Written in the save file: never change it. */
  id: string;
  classId: number;
  level: Level;
  name: string;
  family?: string;
};
export const SERIES: LadderSeries[];
export const seriesOf: (id: string) => LadderSeries; // throws on an unknown id
export const SESSIONS = { practiceMinutes: 10, qualifyingMinutes: 10 } as const;
```

- Produces, in `catalog.ts`:

```ts
export type CarSeat = {
  liveryId: number;
  carId: number;
  carName: string;
  number: string;
  teamName: string;
  driverName: string;
};
export type CatalogSeries = { id: string; seats: CarSeat[] };
export type CareerCatalog = { series: CatalogSeries[]; tracks: CatalogTrack[] };
export const MAX_GRID = 24;
export const MIN_SEATS = 16;
export const readCareerCatalog: (
  text: string,
  ladder: LadderSeries[],
) => CareerCatalog | null;
export const seatsOf: (catalog: CareerCatalog, seriesId: string) => CarSeat[]; // [] when missing
```

`CatalogTrack` is today's type: move it to `catalog.ts` and re-export it from `gameData.ts`.

- Produces, in `fixtures.ts`: `careerCatalog: CareerCatalog`, with the series below, 24 seats each, in 8 teams of 3, and the tracks of `testCatalog`. Livery ids are `base + 1` to `base + 24`, drivers `Driver <livery>`, teams `Team 1` to `Team 8`. The first 12 seats of a series drive car `base`, the others car `base + 50`.

| Series                  | Level | base |
| ----------------------- | ----- | ---- |
| `clio-cup`              | 1     | 1000 |
| `mazda-mx5-cup`         | 1     | 2000 |
| `porsche-944-turbo-cup` | 1     | 3000 |
| `bmw-m2-cup`            | 2     | 4000 |
| `alpine-a110-cup`       | 2     | 5000 |

And `careerGameText(): string`, the same content in the shape of `r3e-data.json`, with a `cars` record for the names (`Car 1000`).

- [ ] **Step 1: Write the ladder.** One entry per line, `id | class | name`, grouped by level and family:

```text
1  clio-cup 14240 Renault Clio Cup · group-2 8483 Group 2 · nxt-gen-cup 13358 NXT Gen Cup ·
   mazda-mx5-cup 10977 Mazda MX-5 Cup · porsche-944-turbo-cup 11564 Porsche 944 Turbo Cup ·
   porsche-964-cup 7287 Porsche 964 Cup · fr-junior 253 FR Junior · crossle-90f 10899 Crosslé 90F
2  family wtcc: wtcc-2013 1922 WTCC 2013
   family tcr: wtcr-2018 7009 · wtcr-2019 7844 · wtcr-2020 9233 · wtcr-2021 10344 · wtcr-2022 11317
     (names "WTCR 2018"…) · touring-cars-cup 8660 Touring Cars Cup
   family audi-tt-cup: audi-tt-cup-2015 4680 · audi-tt-cup-2016 5726 ("Audi Sport TT Cup 2015"…)
   touring-classics 1712 Touring Classics · truck-racing 9989 Truck Racing · bmw-m235i-cup 6344 BMW M235i Racing Cup ·
   bmw-m2-cup 10909 BMW M2 Cup · alpine-a110-cup 13397 Alpine A110 Cup · cayman-gt4-trophy 6648 Cayman GT4 Trophy ·
   gt4 5825 GT4 · group-4 7304 Group 4 · tatuus-f4 4867 Tatuus F4 Cup
3  family wtcc: wtcc-2014 3905 · wtcc-2015 4517 · wtcc-2016 6036 · wtcc-2017 6309 ("WTCC 2014"…)
   family carrera-cup: carrera-cup-de-2019 7982 Porsche Carrera Cup Deutschland 2019 ·
     carrera-cup-de-2023 12015 Porsche Carrera Cup Deutschland 2023 · carrera-cup-scandinavia 8165 Porsche Carrera Cup Scandinavia ·
     carrera-cup-na-2024 12969 Porsche Carrera Cup North America 2024 · porsche-991-gt3-cup 6345 Porsche 991.2 GT3 Cup ·
     porsche-992-gt3-cup 12302 Porsche 992 GT3 Cup
   family historic-dtm: dtm-1992 3499 DTM 1992
   super-touring 1710 Super Touring · cupra-e-racer 8682 CUPRA e-Racer · ktm-x-bow-cup 5385 KTM X-Bow RR Cup ·
   audi-tt-rs-cup 5234 Audi TT RS Cup · aquila-cr1-cup 255 Aquila CR1 Cup · procar 2378 Procar · gt2 8248 GT2 ·
   silhouette 1717 Silhouette Series · group-5 1708 Group 5 · fr3 5652 FR3 Cup
4  family historic-dtm: dtm-1995 7075 · dtm-2002 13264
   family dtm: dtm-2021 10396 · dtm-2023 12196 · dtm-2024 12770 · dtm-2025 13136 · dtm-2026 13571 ("DTM 1995"…)
   family gt-masters: gt-masters-2013 2922 · -2014 3375 · -2015 4516 · -2018 7278 · -2020 7767 · -2021 11566 ("ADAC GT Masters 2013"…)
   gt3 1703 GT3 · gt1 1687 GT1 · gtr2 1704 GTR 2 · gte 8600 GTE · gto-classics 1713 GTO Classics · zonda-r-cup 7110 Zonda R Cup ·
   fr2 4597 FR2 Cup · p2 1923 P2
5  family dtm: dtm-2013 1921 · dtm-2014 3086 · dtm-2015 4260 · dtm-2016 5262 · dtm-2020 9205
   hypercars 13129 Hypercars · mazda-dpi 12003 Mazda DPi · group-c 4121 Group C · fr-us 5383 FR US Cup ·
   fr-x90 7214 FR X-90 Cup · fr-x22 10050 FR X-22 Cup
```

- [ ] **Step 2: Write the failing tests**

```ts
// series.test.ts
it("has 79 series, each with its own id and class", () => {
  expect(new Set(SERIES.map(({ id }) => id)).size).toBe(79);
  expect(new Set(SERIES.map(({ classId }) => classId)).size).toBe(79);
  const perLevel = [1, 2, 3, 4, 5].map(
    (level) => SERIES.filter((series) => series.level === level).length,
  );
  expect(perLevel).toEqual([8, 18, 21, 21, 11]);
});

// catalog.test.ts
it("reads the same catalog that the tests use", () => {
  expect(readCareerCatalog(careerGameText(), SERIES)).toEqual(careerCatalog);
});
it("hides a series with fewer than 16 cars", …); // 15 liveries of one class: that id is missing, the others stay
it("leaves out layouts for fewer than 24 cars, ovals and motorcycles", …);
it("makes each driver of a single-team series a team of their own", …); // teamName === driverName on all its seats
it("refuses a text that is not RaceRoom's data", …); // "", "{}", "[]" give null
```

- [ ] **Step 3:** `npx vitest run src/core/series.test.ts src/core/catalog.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Implement. The excluded layouts are today's `/moto|speedway|^oval$/i`, for every series. The first driver of a livery is its driver, as in `readCatalog`.
- [ ] **Step 5:** Same command. Expected: PASS.
- [ ] **Step 6:** `tools/game-check.test.ts` reads the installed game with `findGame` and expects every series of `SERIES` in the catalog, naming the missing ones. Script: `"game-check": "vitest run --dir tools"`. Run it. Expected: PASS. CI never runs it.
- [ ] **Step 7:** Commit: `feat: a ladder of 79 series`.

---

### Task 3: Dates and grids

**Files:**

- Create: `src/core/raceDates.ts`, `src/core/raceDates.test.ts`, `src/core/grid.ts`, `src/core/grid.test.ts`

**Interfaces:**

- Consumes: `CarSeat`, `MAX_GRID` (Task 2), `createRng`, `shuffle`.
- Produces:

```ts
// raceDates.ts
export const TURNS = 4;
export const firstYearOf: (createdAt: string) => number;
/** The 8 dates of each turn: datesByTurn(…)[turn][round]. */
export const datesByTurn: (year: number, seed: string) => string[][];

// grid.ts
/** Livery ids: `kept` first, then others at random, no driver twice, at most 24. */
export const drawGrid: (seats: CarSeat[], kept: number[], rng: Rng) => number[];
/** How many cars that grid will have. The target is written before the grid is drawn. */
export const gridSizeOf: (seats: CarSeat[]) => number;
```

- [ ] **Step 1: Write the failing tests**

```ts
it("starts in the same year before March, otherwise in the next", () => {
  expect(firstYearOf("2027-02-28T23:00:00.000Z")).toBe(2027);
  expect(firstYearOf("2027-03-01T00:00:00.000Z")).toBe(2028);
  expect(firstYearOf("2026-12-27T20:00:00.000Z")).toBe(2027);
});
it("gives each turn 8 Sundays from March to October, none shared", () => {
  for (let year = 2027; year < 2047; year++) {
    const turns = datesByTurn(year, "seed");
    const all = turns.flat();
    expect(turns.map((dates) => dates.length)).toEqual([8, 8, 8, 8]);
    expect(new Set(all).size).toBe(32);
    for (const dates of turns) expect(dates).toEqual(dates.toSorted());
    for (const date of all) {
      expect(new Date(`${date}T00:00:00Z`).getUTCDay()).toBe(0);
      expect(date >= `${year}-03-01` && date <= `${year}-10-31`).toBe(true);
    }
  }
});
it("races once in every block of four weeks", …); // round r of each turn is in Sundays 4r to 4r + 3 of 2027, from 2027-03-07
it("changes with the seed and the year", …);

it("puts 24 different cars and drivers on the grid, the kept ones included", …); // 60 seats, 10 sharing a driver
it("takes every driver of a small series", …); // 18 seats: 18 cars; 25 seats with 20 drivers: 20, and gridSizeOf says the same
it("keeps the kept livery when another one shares its driver", …);
```

- [ ] **Step 2:** `npx vitest run src/core/raceDates.test.ts src/core/grid.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. The order of the four turns in block `b` is `shuffle([0, 1, 2, 3], createRng(`${seed}:turns:${year}:${b}`))`.
- [ ] **Step 4:** Same command. Expected: PASS. Commit: `feat: race dates and grids`.

---

### Task 4: Levels, targets, terms and reputation

**Files:**

- Create: `src/core/ladder.ts`, `src/core/ladder.test.ts`

**Interfaces:**

- Consumes: `Level` (Task 2); `clamp`, `reputationChange`, `repairCost`, `PRIZE_PER_POINT`, `SEAT_PRICE` from `rules.ts`.
- Produces:

```ts
export type Band = "weak" | "middle" | "strong";
export const LEVELS: Record<
  Level,
  { opensAt: number; ceiling: number; money: number }
>;
export const isOpen: (level: Level, reputation: number) => boolean; // level 1 always
export const reachOf: (level: Level, reputation: number) => number;
export const PAID_REACH = 20;
export const bandOf: (prestige: number) => Band; // strong from 70, middle from 40
export const targetOf: (band: Band, cars: number) => number;
/** Per race, multiplied by the level. Who buys the seat gets no salary. */
export const termsOf: (contract: {
  band: Band;
  level: Level;
  price?: number;
}) => { salary: number; repairShare: number };
export const seatPriceOf: (
  level: Level,
  prestige: number,
  reputation: number,
) => number;
export const WITHDRAWAL_COST = 10;
/** What one championship is worth, before the average. */
export const reputationGain: (
  level: Level,
  change: number,
  reputation: number,
) => number;
export const reputationAfter: (reputation: number, gains: number[]) => number;
```

Values: opens at 20, 30, 40, 55, 70; ceiling 45, 55, 70, 85, 100; money × 1, 1.5, 2, 3, 4. Level 1 is open below 20 too.

- [ ] **Step 1: Write the failing tests**

```ts
it("reaches weak teams when a level opens and the best 30 points later", () => {
  expect(
    [1, 2, 3, 4, 5].map((l) => reachOf(l as Level, LEVELS[l as Level].opensAt)),
  ).toEqual([35, 35, 35, 35, 35]);
  expect(reachOf(5, 100)).toBe(95);
  expect(isOpen(1, 0)).toBe(true);
  expect([isOpen(2, 29), isOpen(2, 30)]).toEqual([false, true]);
});
it("lowers the target on a small grid", () => {
  const targets = (cars: number) =>
    (["weak", "middle", "strong"] as const).map((band) => targetOf(band, cars));
  expect(targets(24)).toEqual([16, 10, 5]);
  expect(targets(20)).toEqual([13, 8, 4]);
  expect(targets(16)).toEqual([11, 7, 3]);
});
it("pays by band and level", () => {
  expect(termsOf({ band: "weak", level: 1 })).toEqual({
    salary: 1500,
    repairShare: 0.5,
  });
  expect(termsOf({ band: "middle", level: 2 })).toEqual({
    salary: 3750,
    repairShare: 0.3,
  });
  expect(termsOf({ band: "strong", level: 5 })).toEqual({
    salary: 16000,
    repairShare: 0.1,
  });
  expect(termsOf({ band: "weak", level: 3, price: 1 }).salary).toBe(0);
  expect(seatPriceOf(2, 40, 30)).toBe(11_250);
});
it("stops a gain at the ceiling, never a loss", () => {
  expect(reputationGain(1, 25, 40)).toBe(5);
  expect(reputationGain(1, 25, 60)).toBe(0);
  expect(reputationGain(1, -10, 60)).toBe(-10);
});
it("moves by the average of the championships", () => {
  expect(reputationAfter(20, [15, 6, -3])).toBe(26);
  expect(reputationAfter(20, [])).toBe(20);
  expect(reputationAfter(3, [-10])).toBe(0);
});
```

- [ ] **Step 2:** `npx vitest run src/core/ladder.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. `reachOf` is `35 + 2 × (reputation - opensAt)`; the price is `SEAT_PRICE × (prestige - reach) × money`.
- [ ] **Step 4:** Same command. Expected: PASS. Commit: `feat: levels, reach and money by level`.

---

### Task 5: The save and what is derived from it

**Files:**

- Create: `src/core/careerYear.ts`, `src/core/championship.ts`, `src/core/championship.test.ts`

**Interfaces:**

- Consumes: Tasks 2 to 4; `classify`, `computeStandings`, `pointsFor`; `trustChange`, `reputationChange`, `repairCost`.
- Produces, in `careerYear.ts`:

```ts
export type Contract = {
  teamName: string;
  liveryId: number;
  band: Band;
  level: Level;
  target: number;
  price?: number;
};
export type Round = {
  layoutId: number;
  date: string;
  status: "scheduled" | "awaiting-result" | "done";
  attempts: number;
  launchedAtMs?: number;
  report?: RaceReport;
  damage?: Damage;
};
export type Offer = {
  seriesId: string;
  turn: number;
  contract: Contract;
  /** The team of last year, in the same series. */
  isRenewal?: true;
  grid: number[];
  rounds: { layoutId: number; date: string }[];
};
export type Championship = {
  seriesId: string;
  contract: Contract;
  grid: number[];
  aiLevel?: number;
  rounds: Round[];
  /** Its rounds are then only those already raced. */
  withdrawn?: true;
};
export type Year = {
  number: number;
  phase: "offers" | "racing" | "finished";
  offers: Offer[];
  championships: Championship[];
  /** Set when the year closes. */
  result?: { reputation: number; debtCleared: boolean };
};
export type Career = {
  schemaVersion: 3;
  createdAt: string;
  seed: string;
  driverName: string;
  ownedCarIds: number[];
  ownedTrackIds: number[];
  raceMinutes: number;
  reputation: number;
  /** Money at the start of the running year. */
  balance: number;
  prestige: Record<string, Record<string, number>>;
  year: Year;
  /** The years before the running one, oldest first. */
  history: Year[];
  messages: CareerMessage[];
};
export type CareerMessage = {
  id: string;
  year: number;
  seriesId?: string;
  round?: number;
  kind:
    | "race-comment"
    | "trust-low"
    | "championship-closed"
    | "year-summary"
    | "offers-open";
  params: Record<string, string | number>;
  read: boolean;
};
export type CareerEvent =
  | {
      type: "contracts-signed";
      seats: { seriesId: string; liveryId: number }[];
    }
  | { type: "ai-level-set"; seriesId: string; level: number }
  | { type: "race-launched"; seriesId: string; round: number; atMs: number }
  | { type: "race-cancelled"; seriesId: string; round: number }
  | {
      type: "result-accepted";
      seriesId: string;
      round: number;
      report: RaceReport;
      damage?: Damage;
    }
  | { type: "championship-withdrawn"; seriesId: string }
  | {
      type: "ownership-changed";
      ownedCarIds: number[];
      ownedTrackIds: number[];
    }
  | { type: "next-year-started" }
  | { type: "message-read"; messageId: string };
```

- Produces, in `championship.ts`:

```ts
export const debriefsOf: (championship: Championship) => Debrief[]; // today's Debrief and RaceMoney, moved here
export const earningsOf: (championship: Championship) => number; // price included
export const trustOf: (championship: Championship) => number;
export const standingsOf: (championship: Championship) => Standing[];
export const finalPositionOf: (championship: Championship) => number;
export const isClosed: (championship: Championship) => boolean; // no round left
/** Rounded, before the average of the year. A withdrawal is -10. */
export const reputationGainOf: (
  championship: Championship,
  reputation: number,
) => number;
export const balanceOf: (career: Career) => number;
export type NextRace = {
  championship: Championship;
  index: number;
  round: Round;
};
export const nextRaceOf: (year: Year) => NextRace | undefined; // earliest date not done
export const yearOf: (career: Career, number: number) => Year | undefined;
```

- [ ] **Step 1: Write the failing tests.** Build championships by hand, with `raceResult`.

```ts
it("finds the next race by date, whatever the championship", …); // rounds of A on 7 Mar and 11 Apr, of B on 14 Mar: A0, B0, A1, then undefined
it("multiplies salary, prize and repairs by the level", …);
// level 3, middle band, 2nd place, damage { engine: 0.1 }: salary 5000, prize 3600, repairs cost 2000, paid 600, net 8000
it("takes the price of the seat from the earnings", …);
it("counts today's money from every championship until the year is finished", …);
it("asks 10 points for a withdrawal", …);
it("gives 5 points at most to a level 1 champion with a reputation of 40", …);
```

- [ ] **Step 2:** `npx vitest run src/core/championship.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement, moving the logic of `season.ts` onto a championship. `trustChange` and `START_TRUST` do not change.
- [ ] **Step 4:** Same command. Expected: PASS. Commit: `feat: standings and money for each championship`.

---

### Task 6: Winter

**Files:**

- Create: `src/core/winter.ts`, `src/core/winter.test.ts`

**Interfaces:**

- Consumes: Tasks 2 to 5; `drawCalendar(tracks, ownedTrackIds, rng)`; `RENEWAL_TRUST`.
- Produces:

```ts
export const MAX_OFFERS = 6;
type WinterInput = Pick<
  Career,
  "seed" | "reputation" | "ownedCarIds" | "ownedTrackIds" | "prestige"
> & {
  number: number;
  /** The year that has just finished. Missing in the first winter. */
  last?: Year;
};
/** Prestige gains the series and teams that had none; the others keep theirs. */
export const drawWinter: (
  input: WinterInput,
  catalog: CareerCatalog,
) => { offers: Offer[]; prestige: Career["prestige"] };
```

**Algorithm.** The tests alone do not fix it, so follow this order:

1. **Prestige** for every series of the catalog, over all its teams: evenly spread from 10 to 95 with `createRng(`${seed}:prestige:${seriesId}`)`. A team that appears later draws its own, as `addNewTeams` does.
2. **Renewals:** championships of `last`, not withdrawn, trust at least 40, livery still in the catalog and car still owned. No price, `isRenewal`, target and band of today.
3. **Turns:** shuffle the renewals' series, then the other open series where the player owns a car. Deal turns 0, 1, 2, 3, 0… along that list.
4. **Choosing a seat** in a series: among seats with an owned car, whose driver no other offer of the series uses, take the most prestigious team with `prestige <= reach`, then one of its seats at random. Never last year's team of that series.
5. **First winter:** one seat from each level 1 series, 8 at most. No other kind.
6. **Later winters,** until 6 offers: the renewals; one seat from a random series of the highest open level where the player owns a car and a team is within reach; one seat with more prestige than last year's team in a series of `last`; one seat for sale; then the other open series in random order, first those whose turn is not in the list.
7. **Seat for sale:** the most prestigious team, over all open series, with prestige above the reach and at most 20 above. Never last year's team. Its price is `seatPriceOf`.
8. **Families:** offers of steps 6 and 7 that are not renewals never share a family. A series without a family is its own.
9. **Nothing found:** the weakest team with an owned car in a level 1 series, last year's team included.
10. **Then,** for each series with offers: one grid with the liveries of its offers in `kept`, one calendar, the dates of its turn. All its offers share them. The target uses `gridSizeOf`.

- [ ] **Step 1: Write the failing tests** with `careerCatalog`, all its cars and tracks owned unless stated.

```ts
it("opens with one seat from each level 1 series", …); // 3 offers, 3 different turns, no price, band "weak"
it("renews first, on different dates", …); // last year in 3 series with trust 60: 3 renewals, 3 turns, for 200 seeds
it("does not renew below 40 of trust, after a withdrawal, or without the car", …);
it("offers a seat of the highest open level", …); // reputation 30: at least one offer of level 2; reputation 29: none
it("never makes more than 6 offers, and always one", …); // 200 seeds, reputations 0 to 100
it("offers only cars the player owns", …); // only car 1050: every offer has it, in 5 winters in a row
it("uses a family once, renewals aside", …); // a catalog built in the test with wtcr-2018, wtcr-2019, touring-cars-cup
it("gives the offers of a series the same grid, and puts them on it", …);
it("gives series with the same turn the same dates, and others none in common", …);
it("sells one seat just out of reach", …); // price === seatPriceOf(level, prestige, reputation)
it("draws the same winter for the same seed", …);
```

- [ ] **Step 2:** `npx vitest run src/core/winter.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command. Expected: PASS. Commit: `feat: winter offers from many series`.

---

### Task 7: The engine

**Files:**

- Create: `src/core/careerEngine.ts`, `src/core/careerEngine.test.ts`

**Interfaces:**

- Consumes: Tasks 2 to 6; `seatPlayer`, `isFalseStart`, `missingLayouts`, `AI_LEVEL`, `AI_LEVEL_LOCK`.
- Produces:

```ts
export type NewCareer = Pick<
  Career,
  | "createdAt"
  | "seed"
  | "driverName"
  | "ownedCarIds"
  | "ownedTrackIds"
  | "raceMinutes"
>;
export const MAX_CONTRACTS = 3;
export const startCareer: (
  options: NewCareer,
  catalog: CareerCatalog,
) => Career;
export const applyCareerEvent: (
  career: Career,
  event: CareerEvent,
  catalog: CareerCatalog,
) => Career;
/** Why these offers cannot be signed together, or undefined. The screen asks the same question. */
export const signingProblem: (
  career: Career,
  seats: { seriesId: string; liveryId: number }[],
) =>
  | "none"
  | "too-many"
  | "same-series"
  | "same-dates"
  | "not-owned"
  | "too-expensive"
  | undefined;
```

Rules that the tests below fix:

- Signing turns offers into championships and the phase into `racing`. `none` is an empty list.
- A race is launched only if it is `nextRaceOf` and its championship has an AI level. A level locks after 2 results of its championship.
- The last race of a championship writes `championship-closed`. When all are closed, the year finishes: `reputationAfter`, a debt cleared, `year-summary`, `result`.
- A withdrawal is refused while any race awaits its result. Before the first result the championship disappears; later it keeps its raced rounds and `withdrawn`. Either can finish the year.
- `ownership-changed` is refused when fewer than 4 layouts are left, or no level 1 car. Scheduled rounds, and rounds of open offers, on a track no longer owned get another owned layout, never the same track as the round before or after when there is a choice. Key: `${seed}:replacement:${year}:${seriesId}:${round}`.
- `next-year-started` moves the year to `history` with `offers: []`, and draws the next winter.

- [ ] **Step 1: Write the failing tests**

```ts
it("starts in the winter of the first year", …); // year 2027, phase "offers", reputation 20, balance 5000
it("signs up to 3 seats at once", …); // signingProblem for each of its 6 answers, and the event refused in the same cases
it("runs two championships by date", …); // the launch order follows the dates; launching the other one is refused
it("lets a false start be raced again", …);
it("puts the player in their own car when they drove another one", …);
it("closes a championship with its last race and the year with the last championship", …);
it("clears a debt and says so", …);
it("lets the player leave before the first result at no cost", …); // the price is back in balanceOf, reputation unchanged at the end
it("asks 10 points for leaving later, and keeps the races", …);
it("closes the year when the player leaves the only championship", …); // then next-year-started is accepted
it("moves the races of a track that is no longer owned", …); // same dates; done and awaiting rounds unchanged
it("refuses to leave the career without tracks or without a level 1 car", …);
it("stays consistent for hundreds of random careers", …);
```

The last one is today's test on the new engine: 300 seeds, 6 years, random results, withdrawals and changes of tracks. After each event: no date shared by two championships, every player's livery on its grid, at most 24 cars, reputation from 0 to 100, no two rounds awaiting.

- [ ] **Step 2:** `npx vitest run src/core/careerEngine.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement, starting from `engine.ts`.
- [ ] **Step 4:** Same command. Expected: PASS. Commit: `feat: a career of years and championships`.

---

### Task 8: The simulation

This is a gate: no screen before it passes.

**Files:**

- Modify: `tools/game-check.test.ts`, the spec; `src/core/ladder.ts` only if a wish fails

- [ ] **Step 1: Write the simulation** with the real engine and the installed game's data. 500 careers for each row, 10 years, all cars and tracks owned.
  - Rows: usual finish 3rd, 6th, 10th, 16th; 1 and 3 championships a year.
  - A race: the player finishes at the usual place, scaled by `cars / 24`, plus a random -4 to +4, inside the grid. The rivals are shuffled. 6% of the races are left after one lap.
  - Hits: 0.6 for each race on average, each `{ engine: 0.28, transmission: 0.04, aerodynamics: 1, suspension: 0 }` times a random 0.3 to 1.3.
  - Choice: the seats that fit together, highest level first, then prestige. It never buys.
  - Printed for each row: median year in which each level opens, share of careers that open level 5, offers for each winter (minimum and median), share of years ending in debt by level, balance after 10 years.
- [ ] **Step 2: Assert the wishes of the spec**, on medians:
  - 3rd: level 5 opens in year 5, 6, 7 or 8. 10th: level 3 opens within the 10 years.
  - 16th: never a winter without offers; the level at the end is 1 or 2.
  - In every row and level, fewer than half of the years end in debt.
- [ ] **Step 3:** `npm run game-check`. It must finish in about a minute: if it does not, split the rows into tests that Vitest runs in parallel files, and keep the 500 careers.
- [ ] **Step 4:** If a wish fails, change only `opensAt`, `ceiling`, `money` and the two numbers of `reachOf`, and update their tests. **If that is not enough, stop and go back to the owner**: `reputationChange` and the targets are not to be touched.
- [ ] **Step 5:** Write the table and the final numbers in the spec, under "To check by simulation". Commit: `test: simulate ten years of career`.

---

### Task 9: The host

**Files:**

- Create: `src/shared/yearContracts.ts`, `src/main/yearFile.ts`, `src/main/yearHost.ts`, each with its test, starting from a copy of `contracts.ts`, `careerFile.ts`, `appHost.ts` and their tests
- Modify: `src/core/matchResult.ts` and its test

**Interfaces:**

- Consumes: Tasks 1 to 7.
- Produces:

```ts
// matchResult.ts: added, the old one stays until Task 10
export const matchGrid: (
  report: RaceReport,
  expected: {
    layoutId: number;
    carId: number;
    liveryId: number;
    rivals: number[];
  },
) => Match;

// yearContracts.ts, where it differs from contracts.ts
type NoCareer = {
  status: "no-career";
  gameFolder: string;
  problem?: "career-too-new" | "career-too-old" | "career-damaged";
};
type Ready = {
  status: "ready";
  career: Career;
  suggestedAiLevels: Record<
    string,
    AiLevelSuggestion
  >; /* the rest as today, without the catalog */
};
/** Both also carry `catalogVersion: number`: it changes when the game's data is read again. */
type AppCommand =
  | {
      type: "create-career";
      driverName: string;
      ownedCarIds: number[];
      ownedTrackIds: number[];
      raceMinutes: number;
    }
  | { type: "sign-contracts"; seats: { seriesId: string; liveryId: number }[] }
  | { type: "set-ai-level"; seriesId: string; level: number }
  | { type: "withdraw"; seriesId: string }
  | { type: "change-ownership"; ownedCarIds: number[]; ownedTrackIds: number[] }
  | { type: "start-next-year" }; // replace accept-contract, set-ai-level, start-next-season; the others stay
type AppBridge = { getCatalog: () => Promise<CareerCatalog | undefined> }; // plus today's
// yearHost.ts
export const createYearHost: (
  options: HostOptions,
) => AppHost & { getCatalog: AppBridge["getCatalog"] };
```

- [ ] **Step 1: Write the failing tests.** Keep every test of the copied files that still has a meaning, on `careerGameText()`. New ones:

```ts
// yearFile
it("does not open a save of version 1 or 2, and archives it when a new career starts", …); // kind "too-old"; the old file is in archive/, byte for byte
// matchGrid
it("accepts the chosen rivals in any order", …);
it("doubts a grid with a stranger, a missing car or a livery twice", …); // differences: ["grid"]
// yearHost
it("sends the rivals of the grid, without the player", …); // the 23 ids in the launched address
it("races without a rival that left the game, and accepts the result", …); // reload with one livery less: 22 rivals, the result with 23 cars is a match
it("gives the result to the championship that is racing", …); // two championships; the second race goes to the second one
it("finds the result of the second championship after a restart", …);
it("suggests a level for each championship, from its class", …);
it("refuses car and track lists that are not lists of ids", …);
it("sends the catalog once, and a new version after a reload", …); // no state holds "seats"
it("explains a game without any series of the ladder", …); // "game-outdated"
```

- [ ] **Step 2:** `npx vitest run src/main src/core/matchResult.test.ts`. Expected: the new files FAIL, the old ones pass.
- [ ] **Step 3:** Implement. The car of a race is the one of the contract's livery. If that livery left the game, use the `carId` of the last report of the championship, otherwise refuse the race with a text that suggests withdrawing. The notification names the series before the round. The save's check looks at `year` instead of `season`; the migration and `career.v1.json` go away.
- [ ] **Step 4:** Same command. Expected: PASS. Commit: `feat: host for many championships`.

---

### Task 10: The switch

After this task the new career can be played from the screens.

**Files:**

- Modify: `src/main/index.ts`, `src/preload/index.ts`, every file of `src/renderer`, `src/shared/texts.ts`, the 5 locales, `e2e/app.test.ts`, `src/core/fixtures.ts`, `tools/race-test.ts`
- Rename with `git mv`: `yearHost` → `appHost`, `yearFile` → `careerFile`, `yearContracts` → `contracts`, `createYearHost` → `createAppHost`, `matchGrid` → `matchResult`
- Create: `src/renderer/components/CarPicker.tsx`, `src/renderer/components/TrackPicker.tsx`
- Delete: the old core files listed under "Files", `CLIO_CUP`, `Series`, what only they used in `rules.ts` and `fixtures.ts`

**Interfaces:**

- Produces:

```ts
// CarPicker.tsx and TrackPicker.tsx, used again in Task 12
type PickerProps = {
  catalog: CareerCatalog;
  owned: number[];
  onChange: (owned: number[]) => void;
};
// screen.ts
type ScreenProps = { state: ReadyState; catalog: CareerCatalog; onSend: Send };
// texts.ts
export const dateText: (
  language: string,
  date: string,
  style: "long" | "short",
) => string; // "Sunday 7 March 2027", "7 Mar"; UTC
// Standings.tsx takes `championship: Championship` instead of `season`
```

- [ ] **Step 1: Write the failing app test.** Replace the two season tests. `careerGameText()` is the game.
  1. Opens on "Start a career". With no car ticked, the button is disabled and the reason is on screen.
  2. Ticks "Renault Clio Cup" and "Mazda MX-5 Cup", all the tracks, and starts. Winter shows two offers, with 8 dates each.
  3. Ticks both, signs, sets an AI level for each. Home shows the earlier of the two first races, with its date and series.
  4. Drives the 16 races in the order of `nextRaceOf`, with written result files, one with a stranger on the grid: the doubtful question appears once.
  5. The year is over; "Start 2028" opens the new winter, with two renewals that can both be ticked.
  - A second test writes a version 2 save: the new career screen says that it comes from an older version, and the file is in `archive` after a new start.
  - The checks of today on the window bar, languages, CSP, pictures and the race tables stay.
- [ ] **Step 2:** `npm run test:app`. Expected: FAIL.
- [ ] **Step 3: Connect the processes.** Add `app:getCatalog` to the preload and to `index.ts`. `App.tsx` asks for the catalog when `catalogVersion` changes and shows "Looking for RaceRoom…" until it has it.
- [ ] **Step 4: New career.** Cars by level, then series: a checkbox for the series (mixed when only some cars are ticked) and, when it has several cars, a `details` with one checkbox each. Track list as today. The button needs a level 1 car and 4 layouts.
- [ ] **Step 5: Contracts.** Winter as sketched in the spec: offers by level, one checkbox each, "1 of 3 seats", total of the prices, one _Sign_ button. A seat that cannot be added is disabled, with the reason from `signingProblem`; for the dates it names the other series. After signing: the contracts, each with its AI level form. The confirmed level sends the player to the next championship without one, then to Home.
- [ ] **Step 6: Home, Season, Race, Driver** at their smallest: Home shows the next race with date and series, the last debrief and one block for each championship. `/season/:year?/:seriesId?` shows one championship, with links to the others. `/season/:year/:seriesId/race/:round` is the race. Driver lists past years and championships.
- [ ] **Step 7: Texts** in the five languages. `offers-open`, `championship-closed` and `year-summary` in `mailText`; the sender names year, series and round. "Season" becomes the year where the player reads it.
- [ ] **Step 8:** Delete the old files, rename the new ones, and point `race-test` to `catalog.ts`. `npm run typecheck` finds what still uses them; `grep -rn "CLIO_CUP\|gameData\|yearHost\|yearFile\|yearContracts" src e2e tools` finds nothing.
- [ ] **Step 9:** All the checks of "Global Constraints". Expected: PASS. Commit: `feat!: play several championships in a dated year`.

---

### Task 11: Home and the calendar of the year

**Files:**

- Modify: `src/renderer/screens/Home.tsx`, `Season.tsx`, their CSS modules, the locales, `e2e/app.test.ts`

- [ ] **Step 1: Extend the app test.** On Home, after the first race: the table of the championships has one row each, with position, trust and the date of the next race, and the row of the next race is `aria-current`. On Season: "All" lists 16 races in date order; choosing "Mazda MX-5 Cup" leaves 8 and shows its standings.
- [ ] **Step 2:** `npm run test:app`. Expected: FAIL.
- [ ] **Step 3: Home** as sketched in the spec. The flag has one column for each race of the year, filled when it is done. Standings nearby are those of the championship raced last.
- [ ] **Step 4: Season.** `/season/:year?` is the list of all the races by date, with a filter; `/season/:year/:seriesId` is the same list filtered, with summary and standings. A withdrawn championship says so, and shows the races it had.
- [ ] **Step 5:** All the checks. Expected: PASS. Look at both screens in the running app at 900 and 1,400 pixels of width, with 3 championships. Commit: `feat: the whole year on Home and in the calendar`.

---

### Task 12: Driver: levels, cars, tracks, withdrawing

**Files:**

- Modify: `src/renderer/screens/Driver.tsx`, `Contracts.tsx`, `Home.tsx`, the locales, `e2e/app.test.ts`
- Create: `src/renderer/screens/Garage.tsx` (route `/garage`, opened from Driver)

**Interfaces:**

- Consumes: `CarPicker`, `TrackPicker` (Task 10), `LEVELS`, `isOpen`.

- [ ] **Step 1: Write the failing app test:** withdraw from a championship with no result, after the confirmation: it disappears and Home goes on with the other. Untick a track with races to come: the calendar no longer names it, with the same dates. Driver shows level 1 open and "Level 2 opens at 30".
- [ ] **Step 2:** `npm run test:app`. Expected: FAIL.
- [ ] **Step 3: Driver:** the five levels, with the reputation that opens each, and a line for an open level where the player owns no car. A link to the garage.
- [ ] **Step 4: Garage:** the two pickers and _Save_. It says that new cars and tracks count from the next winter. The screen of a finished year has a link to it, before the button that starts the next one.
- [ ] **Step 5: Withdrawing,** from Contracts: a button opens a question in the page, not a system dialog, that says the cost: nothing before the first result, otherwise 10 points of reputation, no renewal, no money back. Disabled while a race awaits its result.
- [ ] **Step 6:** All the checks. Expected: PASS. Commit: `feat: levels, garage and withdrawing`.

---

### Task 13: Documents and the year by hand

**Files:**

- Modify: `CLAUDE.md`, `docs/STATUS.md`, the three specs (status lines), `README.md` if it names the Clio Cup

- [ ] **Step 1:** `CLAUDE.md`: new files in "Structure"; in "Rules": the grid is chosen and sent as a list of liveries, series ids are never changed, a save older than version 3 is archived. Remove what is no longer true: "Never assume the size of the grid" and the migration rule are rewritten, not deleted.
- [ ] **Step 2:** `STATUS.md`: the new milestones, what was verified, what was not, and the by-hand list below.
- [ ] **Step 3:** Run `npm run game-check` and all the checks once more. Commit: `docs: many series`.
- [ ] **Step 4: By hand, with the owner:** one year with two championships, one of them with several makes. Close the app during one race. Leave one race halfway. Start one race with the guided launcher and accept its result. Withdraw from a third championship before its first race.
- [ ] **Step 5:** Ask the owner before opening the pull request.
