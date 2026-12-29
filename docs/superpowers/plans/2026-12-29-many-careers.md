# Many careers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep several careers, switch between them, rename, delete, export and import them.

**Architecture:** Each career has its own folder under `careers/`, read and written by the `loadCareer` and
`saveCareer` of today. `settings.json` names the open one. The host keeps a list of all of them, sent with the state.

**Tech Stack:** Electron, React, i18next, vitest, playwright-core. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-29-many-careers-design.md`

## Global Constraints

- `schemaVersion` stays 3: `Career.name?: string` is optional, at most 40 characters.
- The window sends ids only; the main process accepts an id only when it is in its list.
- The export is `{ "format": "r3e-career-export", "version": 1, "careers": [...] }`.
- `src/core` stays pure. Arrow functions, no classes, `type` over `interface`. Texts in five languages.

## Review Focus

- The app stops, or the disk fails, while a career is created or imported: no half career in the list, none lost (task 1).
- An imported `createdAt` that is a path or not a date: refused, nothing written outside `careers/` (task 1).
- A save that failed, then a switch: the last change is on disk or the switch is refused (task 2).
- The same file imported twice: nothing is added the second time (task 2).
- The open career is damaged at the start: the others can still be opened (task 2).

---

### Task 1: Files

**Files:** Modify `src/core/careerYear.ts`, `src/main/careerFile.ts`, `src/main/settings.ts`. Test
`src/main/careerFile.test.ts`, `src/main/settings.test.ts`.

**Produces:**

- `type LoadedCareer` exported; `loadCareer(folder)`, `saveCareer(folder, career)` unchanged.
- `createCareer(careersFolder: string, career: Career): Promise<string>`: the id, which is the folder's name.
  The folder of a failed save is removed.
- `listCareers(careersFolder: string): Promise<{ id: string; saved: LoadedCareer }[]>`, oldest first, without empty folders.
- `adoptOldSave(userDataFolder: string, careersFolder: string, now: Date): Promise<string | undefined>`: moves the
  save of the old place with its backup.
- `writeExport(file: string, careers: Career[]): Promise<void>`: a temporary file, then a rename.
- `parseExport(text: string): { careers: Career[] } | { failure: "not-export" | "too-new" }`.
- `Settings.careerId?: string`. `archiveCareer` is removed.

- [ ] Tests: create gives `2026-12-26T06-00-00-000Z`, then `-2`; a failed create leaves no folder; the list shows a
      damaged career next to a good one, and is empty without a folder; the old save and its backup are adopted, a
      damaged one under the current time; an export reads back equal and leaves no temporary file; `parseExport`
      refuses `{`, `null`, `{}`, an empty list, a career without a year, `createdAt: "../../x"`, and answers `too-new` for
      version 2 or `schemaVersion` 4.
- [ ] Run `npx vitest run src/main/careerFile.test.ts src/main/settings.test.ts`: they fail. Implement. They pass. Commit.

### Task 2: Host

**Files:** Modify `src/shared/contracts.ts`, `src/shared/locales/*.json`, `src/main/appHost.ts`, `src/main/index.ts`. Test
`src/main/appHost.test.ts`.

**Consumes:** task 1. **Produces:**

- `type CareerEntry = { id: string; isOpen?: true } & ({ name?; driverName; createdAt; year: number; reputation: number } | { problem: "too-new" | "too-old" | "damaged" })`.
- `AppState.careers: CareerEntry[]`; `ReadyState.careerId: string`; `problem` leaves the `no-career` state: the list says it.
- Commands `open-career { id }`, `rename-career { id, name }`, `delete-career { id }`, `export-careers`, `import-careers`.
- `CommandResult` is `{ ok: true; message?: string } | { ok: false; message: string }`: the message of a success is shown too.
- Host options `chooseCareersFile`, `chooseExportFile` (both `(title, filterName) => Promise<string | undefined>`) and
  `trashFolder(folder)`.

- [ ] Tests: a second career leaves the first in the list; open and go back, each where it was; the open one after a
      restart; refused while a race waits (open and create); after a failed save the switch saves first, and is refused
      while the save still fails; rename of the open and of a closed career, trimmed, empty clears it, 41 characters
      refused; delete uses the bin, refuses the open career and unknown ids such as `..`; export and import in an empty
      installation; a second import adds nothing; a career that went on is added; a bad file changes nothing.
- [ ] Run `npx vitest run src/main/appHost.test.ts`: they fail. Implement. They pass. Commit.

### Task 3: Screen

**Files:** Create `src/renderer/components/CareerList.tsx`, `CareerList.module.css`, `src/renderer/screens/Careers.tsx`. Modify `App.tsx`,
`TitleBar.tsx`, `Driver.tsx`, `NewCareer.tsx`, `NextYear.tsx` if its `children` lose their last user. Test `e2e/app.test.ts`.

**Consumes:** task 2. **Produces:** route `/careers`, `CareerList({ careers, onSend })` used there and on the start screen.

- [ ] App test: two careers, switch, rename, delete with its question, export, then import in an empty installation.
- [ ] Implement, `npm run test:app` passes. Look at the screen in a screenshot. Commit.

### Task 4: Documents

- [ ] `CLAUDE.md`, `docs/STATUS.md`, `README.md`, the decision in the first design.
- [ ] `npm run lint && npm run format:check && npm test && npm run test:app`. Commit. One fresh review of the branch.
