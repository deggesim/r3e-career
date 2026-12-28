# RaceRoom in the Background Implementation Plan

**Goal:** RaceRoom opens with the installed app, waits minimized, and comes to the front in the garage.

**Spec:** `docs/superpowers/specs/2026-12-28-background-game-design.md`

**Architecture:** `launcher.ts` becomes `createLauncher(findSteamFolders, system)`. Its closure holds the one
opening in progress, shared by the start of the app, Race and the import. `system` holds what touches Windows,
so tests replace it. No new dependency.

## Task 1: the launcher

**Files:** `src/main/launcher.ts`, `src/main/launcher.test.ts`, `tools/race-test.ts`

**Produces:** `createLauncher(findSteamFolders: () => Promise<string[]>, system?: GameSystem)`, which returns
`openMenu(): Promise<Page>`, `prepareGame(): Promise<void>` and `launchRace(address, isWanted)`.

- [x] Tests: a game already open is neither started nor minimized; a closed one is started and minimized once;
      Race during the start does not start it twice and is sent after the minimizing; the game is shown when
      the garage appears, or after 60 seconds; a cancelled race does not show it; a window that cannot be
      moved does not fail the race; a failed start only warns.
- [x] Implement, then `npx vitest run --dir src launcher`.

## Task 2: the app

**Files:** `src/main/index.ts`

- [x] Use the launcher for Race and the import. Call `prepareGame` in the packaged app when the game is found.
- [x] `npm run lint && npm run format:check && npm test && npm run test:app`
- [x] Try a packaged copy with the game, then update `docs/STATUS.md` and `CLAUDE.md`.
