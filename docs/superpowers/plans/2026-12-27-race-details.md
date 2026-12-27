# Race Details and Pictures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Season screen shows results, best laps and qualifying of every race, for past seasons too, with pictures of cars and tracks.

**Architecture:** `src/core/raceMarks.ts` turns a saved report into the rows of a table. A finished season keeps its rounds in its summary, so the Season screen can show any season. The window loads the pictures from RaceRoom's site.

**Tech Stack:** TypeScript, Electron, React, React Router, i18next, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-race-details-design.md`

## Global Constraints

- Arrow functions only, no `class`, `type` over `interface`, named exports, relative imports, English comments.
- `src/core`: no Electron, Node, React, `Math.random()` or `Date.now()`.
- No new dependency. `schemaVersion` stays 2: new fields are optional.
- Every text exists in the five files of `src/shared/locales/`.
- No `style` attribute in HTML: CSS modules.
- The tests never reach RaceRoom's site.

## Review Focus

1. A player a lap down with a race time: "+1 lap", not a time gap. Task 1.
2. A player who left while the AI cars have made-up times: not classified. Task 1.
3. A save with races without `qualifyingMs`: the tables open. Tasks 1 and 4.
4. A picture that does not exist, or no network: no broken image, columns stay aligned. Task 3.
5. A past season whose link has a number that does not exist. Task 4.

---

### Task 1: The rows of the tables

**Files:** `src/core/raceReport.ts`, `src/core/standings.ts`, `src/core/raceMarks.ts` (new), `src/core/fixtures.ts`, their tests.

**Interfaces — Produces:**

- `RaceEntry.qualifyingMs?: number`
- `playerOf(report: RaceReport, playerLiveryId: number): RaceEntry | undefined` and `isClassified(report, entry, playerLiveryId): boolean` in `standings.ts`, used by `classify`
- `type RaceMark = { entry: RaceEntry; isPlayer: boolean; isClassified: boolean; timeMs?: number; gapMs?: number; lapsDown?: number }`. The leader has `timeMs`, the others one of `gapMs` and `lapsDown`, or neither
- `resultMarks(report, playerLiveryId): RaceMark[]`
- `fastestMarks(report, playerLiveryId, time: "bestLapMs" | "qualifyingMs"): RaceMark[]`

- [ ] Tests: the parser reads `qualTimeMs` and drops -1; results keep the order of the file, with gap, laps down and not classified; fastest ones are sorted, with gaps, without the cars that have no time.
- [ ] See them fail, implement, see them pass. Commit.

### Task 2: Keep the rounds of a finished season

**Files:** `src/core/career.ts`, `engine.ts`, `season.ts`, their tests.

**Interfaces — Produces:** `SeasonSummary.rounds?: Round[]`; `seasonOf(career: CareerFile, number: number): Season | undefined`: the running season, or a past one rebuilt from its summary with phase `finished`.

- [ ] Tests: a finished season keeps its rounds after the next one starts, with the same standings and debriefs; no rounds or unknown number gives `undefined`.
- [ ] See them fail, implement, see them pass. Commit.

### Task 3: Pictures

**Files:** `src/renderer/components/Picture.tsx`, `Picture.module.css` (new), `electron.vite.config.ts`, `Standings.tsx`, `Season.tsx`, `e2e/app.test.ts`.

**Interfaces — Produces:** `Picture({ id, kind }: { id: number; kind: "car" | "track" })`: empty `alt`, lazy, hidden but in its space when it does not load.

- [ ] App test: the policy of the built app is `default-src 'self'; img-src 'self' https://game.raceroom.com https://game.raceroomracing.com`; the requests to RaceRoom's site are answered by the test.
- [ ] See it fail, implement, see it pass. Commit.

### Task 4: The tables on screen

**Changed after the owner saw it:** `RaceTables` became `src/renderer/screens/Race.tsx`, a page for each race. See the spec.

**Files:** `src/renderer/components/RaceTables.tsx`, `RaceTables.module.css` (new), `Standings.tsx`, `lookup.ts`, `Season.tsx`, `Driver.tsx`, `App.tsx`, `src/shared/texts.ts`, `locales/*.json`, `texts.test.ts`, `e2e/app.test.ts`.

**Interfaces — Produces:** `timeText(ms: number): string` ("1:29.219", "1:02:03.456"), `gapText(ms: number): string` ("+1.386", "+1:02.345"); route `season/:number`.

- [ ] Unit tests of the two texts. App test: results, best laps and qualifying of the season; the link from Driver opens season 1 after season 2 has started.
- [ ] See them fail, implement, see them pass. Look at the screens at 720 and 1120 px, in Italian and German, with the pictures. Commit.

### Task 5: Documents

- [ ] `docs/STATUS.md`, `CLAUDE.md`, data model and screens in the first spec. All checks. Commit.
