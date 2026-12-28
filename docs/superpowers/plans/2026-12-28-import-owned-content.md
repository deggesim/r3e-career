# Import owned content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Before a career is created, read from RaceRoom the cars and tracks the player owns and tick them.

**Architecture:** An importer in `src/main/` drives the game's menu with `openMenu` and `evaluate` of
`launcher.ts` and returns picture addresses. A pure function in `src/core/` turns them into ids. The host
publishes the outcome in `AppState`; the window only sends commands.

**Tech Stack:** Electron, TypeScript, React, i18next, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-import-owned-content-design.md`

## Global Constraints

- The import is optional: **Choose by hand** is always offered.
- The renderer never sends addresses or ids read by itself.
- The menu is always put back where it was, and the importer never starts a race.
- No change to the career engine or to the save format. No new dependency.
- `src/core/`: no Electron, Node, React, `Math.random()`, `Date.now()`.
- Arrow functions, `type`, no classes, named exports, English code.
- New texts go in all of `en`, `it`, `de`, `fr`, `es` under `src/shared/locales/`.
- Before every commit: `npm run lint && npm run format:check && npm test`.

## Review Focus

- The page fills slowly: a half-filled list is not taken as the whole one (Task 2).
- Reading fails or is cancelled: the menu still goes back (Task 2).
- The page changed and gives no picture: a failure, never an empty selection (Task 2).
- A race is waiting, or Race is pressed during an import: the second one is refused (Task 3).
- Cancel, then Import again while the first still waits for the game: the first changes nothing (Task 3).

---

### Task 1: Ids from picture addresses

**Files:** Create `src/core/ownedContent.ts`, `src/core/ownedContent.test.ts`.

**Interfaces:**

- Produces:

```ts
export type Listed = { declared: number; pictures: string[] };
export type OwnedPictures = { cars: Listed; tracks: Listed };
export type Count = { read: number; declared: number };
export type OwnedContent = {
  ownedCarIds: number[];
  ownedTrackIds: number[];
  cars: Count;
  tracks: Count;
};
export const ownedFrom = (pictures: OwnedPictures, catalog: CareerCatalog): OwnedContent;
```

- [ ] **Step 1: Write the failing test**

```ts
const [first, second] = careerCatalog.series[0]!.seats;
const track = careerCatalog.tracks[0]!;

it("reads both address forms, once each, and leaves out what the career does not have", () => {
  const owned = ownedFrom(
    {
      cars: {
        declared: 4,
        pictures: [
          `local://images/1/carlivery_image_${first!.liveryId}.webp?width=512`,
          `/cdn/apex-production/Livery:${second!.liveryId}:small.webp?v=ab`,
          "local://images/2/carlivery_image_999999.webp",
          "/assets/logo.svg",
        ],
      },
      tracks: {
        declared: 1,
        pictures: [
          `local://images/${track.id}/track_fullsizesignatureimage_${track.id}.webp?width=960`,
        ],
      },
    },
    careerCatalog,
  );
  expect(owned.ownedCarIds).toEqual([
    ...new Set([first!.carId, second!.carId]),
  ]);
  expect(owned.ownedTrackIds).toEqual([track.id]);
  // What was read counts also the cars the career does not use
  expect(owned.cars).toEqual({ read: 3, declared: 4 });
  expect(owned.tracks).toEqual({ read: 1, declared: 1 });
});

it("reads the track address of a browser", () => {
  const owned = ownedFrom(
    {
      cars: { declared: 0, pictures: [] },
      tracks: {
        declared: 1,
        pictures: [
          `/cdn/apex-production/Track:${track.id}:image_1_listing_1080p.webp`,
        ],
      },
    },
    careerCatalog,
  );
  expect(owned.ownedTrackIds).toEqual([track.id]);
});
```

- [ ] **Step 2:** `npx vitest run --dir src ownedContent` → FAIL, module missing.
- [ ] **Step 3:** Implement. Cars: `/(?:carlivery_image_|Livery:)(\d+)/`; tracks:
      `/(?:track_fullsizesignatureimage_|Track:)(\d+)/`. A livery gives its car through `catalog.series[].seats`.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat: read owned ids from RaceRoom's picture addresses`.

### Task 2: The importer

**Files:** Create `src/main/ownedImporter.ts`, `src/main/ownedImporter.test.ts`.

**Interfaces:**

- Consumes: `OwnedPictures`; `openMenu(steamFolders)`, `evaluate(page, expression)`, `Page` from `./launcher`.
- Produces:

```ts
export type ImportFailure = "no-menu" | "unreadable";
export type ImportOutcome = OwnedPictures | { failure: ImportFailure };
/** The expressions run in the menu, exported so that the test can answer them. */
export const PAGE: {
  address: string;   // location.href
  profile: string;   // href of `nav a[href^="/users/"]`
  counts: string;    // numbers of the `header a` without href that have one: [cars, tracks]
  pictures: string;  // src of every img
  openTracks: string; // clicks the second of those links
  goTo: (address: string) => string; // location.assign
};
export const readOwnedPictures = (
  menu: {
    open: () => Promise<Page>;
    evaluate: (page: Page, expression: string) => Promise<unknown>;
    sleep: (ms: number) => Promise<unknown>;
  },
  isWanted: () => boolean,
): Promise<ImportOutcome>;
```

Rules the signature does not show:

- `open` throwing → `no-menu`.
- Every `evaluate` that throws counts as "not there yet": ask again, once a second, at most 30 times.
- Go to `/users/<name>/owned-content`, wait for the counts, collect the pictures; open the tracks, collect again.
- Collecting: keep the pictures that match the kind (Task 1 patterns). Stop when they are as many as declared, or
  when their number is above zero and has not changed for 5 asks. Zero at the end → `unreadable`.
- After the menu left its address, go back to it in a `finally`.
- `isWanted()` false: do not navigate, or stop collecting; the outcome is then ignored by the caller.

- [ ] **Step 1: Write the failing tests** with a fake menu that answers each `PAGE` expression and records the
      addresses asked for, and `sleep` resolving at once:
  - `waits until the list is full`: pictures answers 1, then 2 items, declared 2 → 2 items; same for tracks.
  - `accepts a list that stops short of the declared number`: declared 3, always 2 → 2 items, `declared: 3`.
  - `goes back where it was when the page gives nothing`: always `[]` → `{ failure: "unreadable" }`, last
    navigation is `PAGE.goTo(<first address>)`.
  - `says when the menu cannot be opened`: `open` rejects → `{ failure: "no-menu" }`, no evaluate.
  - `does not move the menu when already cancelled`: `isWanted` false → no navigation.
  - `asks again after a menu that does not answer`: first `evaluate` rejects → still succeeds.
- [ ] **Step 2:** `npx vitest run --dir src ownedImporter` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat: read the owned content through the game's menu`.

### Task 3: Host, commands and state

**Files:** Modify `src/shared/contracts.ts`, `src/main/appHost.ts`, `src/main/appHost.test.ts`,
`src/main/index.ts`, `src/shared/locales/*.json`.

**Interfaces:**

- Consumes: `ownedFrom`, `OwnedContent`, `ImportOutcome`, `ImportFailure`, `readOwnedPictures`.
- Produces:

```ts
// contracts.ts: a new member of AppState, and two commands without parameters
ownedImport?:
  | { status: "running" }
  | ({ status: "done" } & OwnedContent)
  | { status: "failed"; reason: ImportFailure };
| { type: "import-owned" }
| { type: "cancel-import" }   // also forgets a finished one

// HostOptions
readOwnedPictures: (isWanted: () => boolean) => Promise<ImportOutcome>;
```

Rules:

- `import-owned` needs `catalogVersion` in the state, else `unknownCommand`. With a race awaiting: fail with the
  new text `import.raceWaiting`. `race` while running: fail with `import.running`.
- It runs outside the queue (as `race` does) and answers OK when started work ends.
- Each import has a token: `cancel-import` or a newer import makes the older `isWanted` false and its outcome
  is dropped. Imports run one after the other (chain the promises): two must not drive the menu together.
- A rejected `readOwnedPictures` is `unreadable`.
- A successful `create-career` clears `ownedImport`.
- `index.ts`: wire `readOwnedPictures` with `openMenu(await findSteamFolders())`, `evaluate` and a timer. In test
  mode (`testResults`) read the JSON file named by `R3E_CAREER_OWNED`; without it, `{ failure: "no-menu" }`.

- [ ] **Step 1: Write the failing tests** in `appHost.test.ts` (`createHost` gets a controllable
      `readOwnedPictures`):
  - `publishes what was imported`: state ends `status: "done"` with the ids of the fake pictures.
  - `publishes why the import failed`: `{ failure: "no-menu" }` → `status: "failed"`, `reason: "no-menu"`.
  - `drops a cancelled import`: cancel while pending, then resolve → no `ownedImport`; `isWanted()` is false.
  - `keeps only the newest import`: two started, first resolves last → the second's ids.
  - `does not import while a race is waiting` and `does not race while importing`: `ok: false`.
  - `forgets the import once the career exists`.
- [ ] **Step 2:** `npx vitest run --dir src appHost` → FAIL.
- [ ] **Step 3:** Implement, with `import.raceWaiting` and `import.running` in all five locales.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat: import command and state`.

### Task 4: The step before the new career

**Files:** Modify `src/renderer/screens/NewCareer.tsx` (+ `.module.css` if needed), `src/renderer/App.tsx`
(pass `ownedImport={state.ownedImport}` to both `NewCareer`), `src/shared/locales/*.json`, `e2e/app.test.ts`,
`docs/STATUS.md`, `CLAUDE.md`.

**Interfaces:** Consumes `AppState["ownedImport"]`, `import-owned`, `cancel-import`.

Behaviour of `NewCareer`:

- Step 1 (title, the `replaces`/`problem` notices, help, **Import from RaceRoom**, **Choose by hand**) until
  the player chooses by hand or the status is `done`.
- `running`: the waiting text with `role="status"` and **Cancel**. `failed`: the reason with `role="alert"`,
  and both buttons again.
- Step 2 is today's form, a component of its own so that its `useState` starts from the imported ids, else
  from `current`, else empty. After an import it shows `import.done`, plus `import.short` when `read < declared`.
- **Keep the current career** is in both steps and sends `cancel-import`.
- A control that disappears moves the focus to the heading of what replaced it (the app tests check focus).

Texts (`en.json`, translated in the other four):

```json
"import": {
  "title": "What do you own in RaceRoom?",
  "help": "The app can read your cars and tracks from the game's menu. It starts RaceRoom if it is closed, and can take a few minutes.",
  "start": "Import from RaceRoom",
  "manual": "Choose by hand",
  "running": "Reading from RaceRoom. Do not use the game's menu.",
  "cancel": "Cancel",
  "done": "Read from RaceRoom: {{cars}} cars and {{tracks}} tracks. Check the ticks.",
  "short": "RaceRoom lists {{cars}} cars and {{tracks}} tracks: tick by hand the ones that are missing.",
  "raceWaiting": "Finish or cancel the race first.",
  "failed": {
    "no-menu": "RaceRoom's menu did not answer. If the game is open, close it and try again.",
    "unreadable": "The list of what you own could not be read. Try again, or choose by hand."
  }
}
```

`owned.carsHelp` loses "The app cannot see what you bought in RaceRoom." in all five languages.

- [ ] **Step 1: Write the failing app tests.** The existing ones press **Choose by hand** first. New one,
      `starts from what RaceRoom says the player owns`: `R3E_CAREER_OWNED` with the pictures of one Clio car
      (livery of `careerCatalog`) and four tracks, `declared` one more car than given. Press **Import from
      RaceRoom**; expect the `done` and `short` texts, the label `Renault Clio Cup: 1 of 2 cars`, and **Start the
      career** enabled.
- [ ] **Step 2:** `npm run test:app` → FAIL.
- [ ] **Step 3:** Implement. In `STATUS.md` add the verified facts of the spec and, under "Not verified", the
      import from the installed app and with a menu not in English. In `CLAUDE.md` add one rule: the owned content
      is read from the menu's page by picture address, not from an API; check it after a site change.
- [ ] **Step 4:** `npm run lint && npm run format:check && npm test && npm run test:app` → PASS.
- [ ] **Step 5:** Commit `feat: import owned content before a new career`.
- [ ] **Step 6: With the game, together with the player:** `npm run dev`, import with RaceRoom closed, then
      with it open. Expected: 129 cars of 130, 65 tracks of 65, the menu back where it was. The selectors
      `nav a` and `header a` were not tried on the real page: fix them here if needed.
