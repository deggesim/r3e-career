# Race Length by Level and Series Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app proposes a race length for each series, the new career chooses Short, Normal or Long, and each championship's length can be changed when it is signed.

**Architecture:** The table of minutes and the two helpers live in `src/core/series.ts`. The length is copied into the championship at signing, like contract and grid. Both new save fields are optional, so `schemaVersion` stays 3.

**Tech Stack:** TypeScript strict, React, Electron, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-race-length-design.md`

## Global Constraints

- Branch `feat/race-length`. Never commit on `master`.
- Arrow functions, `type` not `interface`, named exports, relative imports.
- `src/core/`: no Electron, Node, React, `Math.random()`, `Date.now()`.
- Base minutes by level: 1: 15, 2: 20, 3: 20, 4: 30, 5: 45.
- Series that differ: `truck-racing` 15, `gt4` 30; family `carrera-cup` 30; family `dtm` at level 4 40 (at level 5 it stays 45); family `gt-masters` 40; `p2` 45; `group-c` 60; `hypercars` 50; `fr-us`, `fr-x90`, `fr-x22` 30.
- Formats: short 50%, normal 100%, long 150%, rounded to 5 minutes, halves up.
- Practice, qualifying, rounds, salaries, prizes and damage prices do not change. Series ids do not change.
- Every new text goes in all five files of `src/shared/locales/`.

## Review Focus

- A save made before this change (no `raceFormat`, no `Championship.raceMinutes`): races and proposals keep its own `raceMinutes`. (Task 1)
- Minutes of 0, negative, decimal or not a number sent to sign: refused, nothing signed. (Tasks 1, 2)
- A renewal the next year: the table is proposed again, not last year's choice. (Task 1, by construction: the proposal never reads past championships)
- A seat ticked, its length typed, unticked and ticked again: the typed value is still there. (Task 3)
- Long races such as 90 minutes: the app passes them to RaceRoom as they are; only a real race can tell that the game accepts them. (Manual, not tested)

---

### Task 1: Minutes in the core

**Files:**

- Modify: `src/core/series.ts`, `src/core/careerYear.ts`, `src/core/careerEngine.ts`
- Test: `src/core/series.test.ts`, `src/core/careerEngine.test.ts`

**Interfaces:**

- Produces, in `series.ts`:
  - `RACE_FORMATS = ["short", "normal", "long"] as const`, `type RaceFormat`
  - `LadderSeries.minutes?: number` (only on series that differ; `rung` takes it as an optional fourth argument)
  - `scaledMinutes = (minutes: number, format: RaceFormat): number`
  - `proposedMinutesOf = (career: { raceFormat?: RaceFormat; raceMinutes: number }, seriesId: string): number`: without `raceFormat`, `career.raceMinutes`
  - `raceMinutesOf = (career: { raceMinutes: number }, championship: { raceMinutes?: number }): number`
  - `isRaceMinutes = (value: unknown): value is number`: integer, 1 or more
- Produces, in the types: `Career.raceFormat?: RaceFormat`, `Championship.raceMinutes?: number`, `raceMinutes?: number` on each seat of `contracts-signed`; `NewCareer` also picks `raceFormat`.

- [ ] **Step 1: Failing tests in `series.test.ts`**

```ts
it("proposes the minutes of the series, scaled by the format", () => {
  const career = { raceFormat: "normal" as const, raceMinutes: 20 };
  const proposed = (id: string) => proposedMinutesOf(career, id);
  expect(
    [
      "clio-cup",
      "gt4",
      "wtcc-2014",
      "porsche-992-gt3-cup",
      "gt3",
      "dtm-2002",
      "dtm-2024",
      "dtm-2015",
      "group-c",
    ].map(proposed),
  ).toEqual([15, 30, 20, 30, 30, 30, 40, 45, 60]);
});

it("rounds a format to 5 minutes, halves up", () => {
  expect(scaledMinutes(15, "short")).toBe(10);
  expect(scaledMinutes(15, "long")).toBe(25);
  expect(scaledMinutes(45, "short")).toBe(25);
});

it("keeps the single length of a career without a format", () => {
  expect(proposedMinutesOf({ raceMinutes: 12 }, "group-c")).toBe(12);
  expect(raceMinutesOf({ raceMinutes: 12 }, {})).toBe(12);
  expect(raceMinutesOf({ raceMinutes: 12 }, { raceMinutes: 40 })).toBe(40);
});
```

- [ ] **Step 2: Failing tests in `careerEngine.test.ts`** (helpers `newCareer`, `sign`, `play`, `seatsIn` exist; `newCareer` takes `Partial<NewCareer>`)

```ts
it("fixes the race length when the contract is signed", () => {
  const career = newCareer({ raceFormat: "long" });
  const [offer] = career.year.offers;
  const [seat] = seatsIn([offer!]);
  expect(sign(career, offer!).year.championships[0]!.raceMinutes).toBe(
    proposedMinutesOf(career, offer!.seriesId),
  );
  const chosen = play(career, {
    type: "contracts-signed",
    seats: [{ ...seat!, raceMinutes: 12 }],
  });
  expect(chosen.year.championships[0]!.raceMinutes).toBe(12);
});

it.each([0, -5, 2.5, Number.NaN])(
  "refuses a race of %s minutes",
  (raceMinutes) => {
    const career = newCareer();
    const [seat] = seatsIn(career.year.offers.slice(0, 1));
    expect(() =>
      play(career, {
        type: "contracts-signed",
        seats: [{ ...seat!, raceMinutes }],
      }),
    ).toThrow();
  },
);
```

- [ ] **Step 3:** Run `npx vitest run src/core/series.test.ts src/core/careerEngine.test.ts`. Expected: FAIL, the helpers do not exist.
- [ ] **Step 4:** Implement the interfaces above. In `contracts-signed`, refuse a seat whose `raceMinutes` is given and fails `isRaceMinutes`; store `seat.raceMinutes ?? proposedMinutesOf(career, seriesId)`.
- [ ] **Step 5:** Run `npx vitest run src/core` and `npx tsc --noEmit -p .` (or `npm run build`). Expected: PASS. A test that compares a whole championship may now need `raceMinutes`.
- [ ] **Step 6:** Commit `feat: propose a race length for each series`.

### Task 2: Career format, host and new career screen

**Files:**

- Modify: `src/shared/contracts.ts`, `src/main/appHost.ts`, `src/renderer/screens/NewCareer.tsx`, `src/renderer/screens/NewCareer.module.css`, `src/shared/locales/{en,it,de,fr,es}.json`
- Test: `src/main/appHost.test.ts`

**Interfaces:**

- Consumes: Task 1.
- Produces: `create-career` has `raceFormat: RaceFormat` in place of `raceMinutes`; `sign-contracts` seats have `raceMinutes?: number`.

- [ ] **Step 1: Tests.** In `appHost.test.ts` the constant `newCareer` takes `raceFormat: "normal"` in place of `raceMinutes: 20`. Add:
  - a career created with `"short"` has `career.raceFormat === "short"` and `career.raceMinutes === 10`;
  - in "refuses seats and series of the wrong type", add seats with `raceMinutes: 0`, `2.5` and `"20"`;
  - `create-career` with `raceFormat: "huge"` answers `{ ok: false }`;
  - next to the existing test of the race address: a championship signed with `raceMinutes: 12` launches an address with a 12 minute race.
- [ ] **Step 2:** Run `npx vitest run src/main/appHost.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Host.** `createNewCareer` checks `RACE_FORMATS.includes(raceFormat)` and passes `raceFormat` and `raceMinutes: scaledMinutes(20, raceFormat)`. `isSeatList` accepts `raceMinutes` only when absent or `isRaceMinutes`. The launch uses `raceMinutesOf(state.career, championship)`.
- [ ] **Step 4: Screen.** A `<select id="race-format">` replaces the number input, starting at `current?.raceFormat ?? "normal"`, with the same help paragraph. Remove `RACE_MINUTES` and the `.minutes` style if unused.
- [ ] **Step 5: Texts.** Replace `newCareer.raceMinutes` with:

| Key                        | en                                                                    | it                                                             |
| -------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| `newCareer.raceFormat`     | Race length                                                           | Durata delle gare                                              |
| `newCareer.formats.short`  | Short                                                                 | Brevi                                                          |
| `newCareer.formats.normal` | Normal                                                                | Normali                                                        |
| `newCareer.formats.long`   | Long                                                                  | Lunghe                                                         |
| `newCareer.raceHelp`       | Each series proposes its own length. You can change it when you sign. | Ogni serie propone la sua durata. Puoi cambiarla quando firmi. |
| `contracts.raceMinutes`    | Race length in minutes                                                | Durata della gara in minuti                                    |

Translate the same six into de, fr and es. In `invalidCareer` of every file, "a race length in minutes" becomes "a race length".

- [ ] **Step 6:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 7:** Commit `feat: choose short, normal or long races for a career`.

### Task 3: Length on the offers and on Home

**Files:**

- Modify: `src/renderer/screens/Contracts.tsx`, `src/renderer/screens/Contracts.module.css`, `src/renderer/screens/Home.tsx`, `docs/STATUS.md`
- Test: `e2e/app.test.ts`

**Interfaces:**

- Consumes: `proposedMinutesOf`, `raceMinutesOf`, `isRaceMinutes`; seats with `raceMinutes`; texts `contracts.raceMinutes`, `setup.race`, `setup.minutes`.

- [ ] **Step 1: App test.** In the first test that signs two championships, after both seats are ticked, fill every `getByLabel("Race length in minutes")` with `12` before pressing Sign; later, on Home, expect the text `12 minutes of race`.
- [ ] **Step 2:** Run `npm run test:app`. Expected: FAIL, no such label.
- [ ] **Step 3: Contracts.** `Terms` takes a `minutes: number` prop and shows it as the fact `setup.race`: the proposal for an offer, `raceMinutesOf` for a signed championship. A chosen offer has a required number field (`min={1}`, step 1) labelled `contracts.raceMinutes`, starting at the proposal; what is typed is kept by livery id in the screen's state, and `sign-contracts` sends it as a number.
- [ ] **Step 4: Home.** The next race text and the checklist use `raceMinutesOf(career, championship)`.
- [ ] **Step 5:** In `docs/STATUS.md`, add under "Not verified": a long race (45 minutes or more) started by the app in the real game.
- [ ] **Step 6:** Run `npm run lint && npm run format:check && npm test && npm run test:app`, then `npm run game-check`. Expected: PASS. If `game-check` cannot run (no game), say so.
- [ ] **Step 7:** Commit `feat: show and change the race length of each championship`.
