# AI Level Advice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After the first race of a championship, say which AI level suits the player better.

**Architecture:** A pure function in `aiLevel.ts` compares the best laps of the saved report. The launched round keeps the level it was run at. Home shows the advice in the last result.

**Tech Stack:** TypeScript, React, i18next, Vitest, Playwright (Electron).

**Spec:** `docs/superpowers/specs/2026-12-30-ai-level-advice-design.md`

## Global Constraints

- 0.0047 of the median AI best lap per level; said only when the level moves by 2 or more; result within `AI_LEVEL`.
- Only the first round of each championship, only in the running year.
- `Round.aiLevel` is optional: no `schemaVersion` change.
- New texts in all five files of `src/shared/locales/`, same keys and `{{values}}`.

## Review Focus

- Advice accepted: it must not move again (`aiLevel.ts` reads the round's level, not the championship's).
- No valid lap of the player, or of any AI car: nothing shown.
- A round launched before this version has no level: nothing shown.
- Withdrawn championship or bankrupt driver: no button (the engine would refuse it).
- Player's livery also on an AI car: `playerOf` tells them apart.

---

### Task 1: The rule and the saved level

**Files:**

- Modify: `src/core/aiLevel.ts`, `src/core/careerYear.ts` (`Round`), `src/core/careerEngine.ts` (`race-launched`)
- Test: `src/core/aiLevel.test.ts`, `src/core/careerEngine.test.ts`

**Interfaces:**

- Produces: `Round.aiLevel?: number`; `adviseAiLevel(report: RaceReport, playerLiveryId: number, racedLevel: number): number | undefined`, defined only when the advice differs from `racedLevel` by 2 or more.

- [ ] **Step 1: Write the failing tests** (`raceResult` from `fixtures.ts`, AI laps 90,000 ms)

```ts
describe("adviseAiLevel", () => {
  const advise = (bestLapMs: number | undefined, level = 95) =>
    adviseAiLevel(raceResult([1, 2, 3], 1, { 1: { bestLapMs } }), 1, level);

  it("lowers and raises the level by the gap of the best laps", () => {
    expect(advise(90_900)).toBe(93);
    expect(advise(89_100)).toBe(97);
  });
  it("says nothing for one level, without a lap or past the limit", () => {
    expect(advise(90_400)).toBeUndefined();
    expect(advise(undefined)).toBeUndefined();
    expect(advise(90_900, 80)).toBeUndefined();
  });
  it("says nothing when no AI car has a lap", () => {
    const report = raceResult([1, 2], 1, { 2: { bestLapMs: undefined } });
    expect(adviseAiLevel(report, 1, 95)).toBeUndefined();
  });
});
```

In `careerEngine.test.ts`: after `race-launched` at level 95, then `ai-level-set` to 90, the round still has `aiLevel: 95`.

- [ ] **Step 2:** `npm test -- aiLevel careerEngine`, expected FAIL.
- [ ] **Step 3:** Implement, reusing `playerOf`, `median`, `clamp`, `TYPICAL_GAIN`. Set `aiLevel` in `race-launched`.
- [ ] **Step 4:** Same command, expected PASS.
- [ ] **Step 5:** Commit `feat: advise an AI level from the best laps of a race`.

### Task 2: The advice in Home

**Files:**

- Modify: `src/renderer/screens/Home.tsx` (`LastResult`), the five locale files, `docs/STATUS.md`
- Test: `e2e/app.test.ts` ("plays a year of two championships")

**Interfaces:**

- Consumes: Task 1. Sends the existing `{ type: "set-ai-level", seriesId, level }`.

Shown when `index === 0`, the championship is not withdrawn, the driver is not bankrupt and `adviseAiLevel` answers. While `championship.aiLevel === round.aiLevel`: the sentence and the button. When `championship.aiLevel === advice`: `contracts.saved` in a `role="status"`. Any other level: nothing.

| Key                   | en                                                                                                      | it                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `debrief.levelAdvice` | Going by your best lap, the AI level of this race, {{level}}, does not suit you. Suggested: {{advice}}. | Stando al tuo giro veloce, il livello IA di questa gara, {{level}}, non fa per te. Consigliato: {{advice}}. |
| `debrief.useLevel`    | Use {{level}}                                                                                           | Usa {{level}}                                                                                               |

- [ ] **Step 1: Failing e2e.** `finishRace` takes the player's `bestLapMs`; the first race uses 90_900. Expect the button `Use {level - 2}`, press it, expect `Saved: {level - 2}.` and the championship's `aiLevel` equal to it.
- [ ] **Step 2:** `npm run test:app`, expected FAIL on the missing button.
- [ ] **Step 3:** Implement, translate into de, es, fr, add one line to `docs/STATUS.md`.
- [ ] **Step 4:** `npm run lint && npm run format:check && npm test && npm run test:app`, all pass.
- [ ] **Step 5:** Commit `feat: suggest another AI level after the first race`.
