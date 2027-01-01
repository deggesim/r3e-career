# Target Bonus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** the team pays one race of salary to a driver with a salary who meets the target.

**Architecture:** `drawWinter` writes `targetBonus` in the contract; `targetBonusOf` in `championship.ts` derives
what was earned; earnings, balance sheet, screens and letter read it from there.

**Spec:** `docs/superpowers/specs/2027-01-01-target-bonus-design.md`

## Review Focus

- A save from before the bonus: its contracts pay nothing and its balance does not change.
- A withdrawal with a good average: no bonus.
- A free seat of an unknown driver: no bonus, although it has no price.

### Task 1: Rules

**Files:** `src/core/careerYear.ts`, `winter.ts`, `championship.ts`, `ledger.ts` and their tests.

**Produces:** `Contract.targetBonus?: number`, `targetBonusOf(championship: Championship): number`,
`MovementKind` `"target-bonus"`.

- [x] Failing tests: bonus met, missed, running, withdrawn, missing; offers with and without a salary; movements
- [x] Implement, then `npm test`

### Task 2: Screens and texts

**Files:** `Contracts.tsx`, `Home.tsx`, `letters.ts` with its test, `locales/*/app.json` and `mail.json`, `CLAUDE.md`.

- [x] Failing test: the closing letter names the bonus only when it is paid
- [x] Implement, then the checks of `CLAUDE.md` and `npm run game-check`
