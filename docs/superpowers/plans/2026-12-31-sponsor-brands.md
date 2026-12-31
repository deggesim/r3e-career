# Sponsor Brands Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four sponsors out of 24, drawn at random each winter, each with its logo.

**Architecture:** `src/core/sponsors.ts` holds the brands and draws them from seed and year. The engine writes the brand in the championship when signing. The window draws the logos as inline SVG.

**Tech Stack:** TypeScript, React, i18next, Vitest, Playwright (Electron).

**Spec:** `docs/superpowers/specs/2026-12-31-sponsor-brands-and-mail-design.md`, "Sponsors". Branch: `feat/sponsor-brands`.

## Global Constraints

- The 24 brands and the eight trades of the table in the spec. An id is the name in lower case. Never change one.
- Goals, amounts and rules do not change. The window sends only the goal.
- `sponsorId` is optional: no new `schemaVersion`.
- Names are the same in every language: they live in the core, not in `locales/`.
- Logos: two flat colours, never `#f5c400` or `#f4f6f1` as background, SVG attributes and no `style`, `aria-hidden`.
- A new text goes in all five files of `locales/`.

## Review Focus

- A career saved before this version, with a sponsor: it keeps the old name of its goal.
- An imported career with a `sponsorId` this version does not know: old name of the goal, no crash.
- The app closed and opened again in winter: the same four brands.
- The sponsor confirmed in the dialog is the one written in the contract.
- A trade in German, long: the choice wraps and does not overflow at 900 × 520.

---

### Task 1: The brands and the draw

**Files:**

- Create: `src/core/sponsors.ts`
- Modify: `src/core/careerYear.ts` (`Championship`), `src/core/careerEngine.ts` (`contracts-signed`)
- Test: `src/core/sponsors.test.ts`, `src/core/careerEngine.test.ts`

**Interfaces:**

- Consumes: `createRng`, `shuffle` from `random.ts`; `SPONSOR_GOALS`, `SponsorGoal` from `ladder.ts`.
- Produces:
  - `BRANDS`, `as const`, items `{ id, name, trade }`; `Trade = "lubricants" | "insurance" | "watches" | "drinks" | "tools" | "logistics" | "telecoms" | "software"`
  - `BrandId`, `Brand = (typeof BRANDS)[number]`
  - `sponsorsOf(seed: string, year: number): Record<SponsorGoal, Brand>`
  - `brandOf(championship: Pick<Championship, "sponsor" | "sponsorId">): Brand | undefined`
  - `Championship.sponsorId?: string`

- [ ] **Step 1: Write the failing tests** in `sponsors.test.ts`

```ts
it("has 24 brands, three for each trade, with their name as id", () => {
  expect(new Set(BRANDS.map(({ id }) => id)).size).toBe(24);
  const trades = Map.groupBy(BRANDS, ({ trade }) => trade);
  expect([...trades.values()].map(({ length }) => length)).toEqual(
    Array(8).fill(3),
  );
  for (const { id, name } of BRANDS) expect(id).toBe(name.toLowerCase());
});

it("draws four different brands, always the same for a winter", () => {
  for (let year = 2026; year < 2046; year++) {
    const drawn = sponsorsOf("seed", year);
    expect(new Set(Object.values(drawn)).size).toBe(4);
    expect(sponsorsOf("seed", year)).toEqual(drawn);
  }
});

it("can give any goal to any brand", () => {
  const winters = Array.from({ length: 1000 }, (_, i) => sponsorsOf("s", i));
  for (const goal of SPONSOR_GOALS)
    expect(new Set(winters.map((each) => each[goal].id)).size).toBe(24);
});

it("keeps the old name of a goal without a brand, or with an unknown one", () => {
  expect(brandOf({})).toBeUndefined();
  expect(brandOf({ sponsor: "reliability" })?.id).toBe("kelthram");
  expect(brandOf({ sponsor: "clean" })?.id).toBe("dromvaska");
  expect(brandOf({ sponsor: "results" })?.id).toBe("ostrellon");
  expect(brandOf({ sponsor: "podium" })?.id).toBe("vostrune");
  expect(brandOf({ sponsor: "clean", sponsorId: "gone" })?.id).toBe(
    "dromvaska",
  );
  expect(brandOf({ sponsor: "clean", sponsorId: "tavorsk" })?.id).toBe(
    "tavorsk",
  );
});
```

In `careerEngine.test.ts`, next to the sponsor tests: signing with `sponsor: "clean"` writes
`sponsorId: sponsorsOf(career.seed, career.year.number).clean.id`; a seat without a sponsor has no `sponsorId` key.

- [ ] **Step 2: Run them:** `npm test -- sponsors careerEngine`. Expected: FAIL, `./sponsors` not found.
- [ ] **Step 3: Implement.** Draw key: `` `${seed}:sponsors:${year}` ``. Goal `i` of `SPONSOR_GOALS` takes brand `i` of the shuffled list.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: draw the sponsors of a winter out of 24 brands`

### Task 2: Logos and names on the screens

**Files:**

- Create: `src/renderer/components/SponsorName.tsx`, `src/renderer/components/SponsorName.module.css`
- Modify: `src/renderer/components/Sponsor.tsx`, `src/renderer/screens/Contracts.tsx` (`SponsorPicker` and the dialog), the five locale files, `e2e/app.test.ts`
- Docs: `CLAUDE.md`, `DESIGN.md`, `PRODUCT.md` (line on sponsors), `docs/STATUS.md`, status line of the 28 December spec

**Interfaces:**

- Consumes: `BRANDS`, `Brand`, `BrandId`, `sponsorsOf`, `brandOf` from Task 1.
- Produces: `SponsorName({ brand }: { brand: Brand })`, logo then name on one line; `SponsorLogo({ id, isLarge }: { id: BrandId; isLarge?: boolean })`, 1.5rem or 3rem. The drawings are a `Record<BrandId, ReactNode>` in a 32 × 32 `viewBox`, so a brand without a logo is a type error.

- [ ] **Step 1: Change the app tests first.** Replace each fixed name with the one of the career: a helper `sponsorIn(window, goal)` returns `sponsorsOf(career.seed, career.year.number)[goal].name` from `getCareer(window)`. Ostrellon becomes `results`, Dromvaska `clean`, Kelthram `reliability`. In the first signing also assert:

```ts
const results = await sponsorIn(window, "results");
expect(await sponsor.locator("svg").count()).toBe(4);
// The contract shows the same brand and its logo
const signed = window.getByRole("region", { name: CLIO });
expect(await signed.getByText(results).count()).toBe(1);
expect(await signed.locator("svg").count()).toBe(1);
```

- [ ] **Step 2: Run** `npm run test:app`. Expected: FAIL on the names.
- [ ] **Step 3: Draw the 24 logos.** One idea for each trade, three different shapes: lubricants drops, insurance shields, watches dials, drinks bolts, tools hexagons and jaws, logistics arrows and crates, telecoms waves, software brackets and grids. At 1.5rem each must be told from the other 23.
- [ ] **Step 4: Use them.** Choice: `SponsorName`, trade in moss, then goal and terms as today. Dialog: the title keeps the name, the body starts with `SponsorName`. `Sponsor.tsx`: `SponsorName` as the value of the first fact.
- [ ] **Step 5: Texts.** Remove `sponsor.names`. Add `sponsor.trades.*` for the eight trades (English: Lubricants, Insurance, Watches, Energy drinks, Tools, Logistics, Telecoms, Software). `help.sponsor.body` gains one sentence: four sponsors come forward each winter, drawn at random.
- [ ] **Step 6: Look at it** with `npm run dev` and `R3E_CAREER_RESULTS` set: all 24 logos side by side in a scratch page, then the choice in German at 900 × 520.
- [ ] **Step 7: Docs.** `CLAUDE.md`: brand ids are written in the saves, never change one. `DESIGN.md`: the logo rules of the constraints above. `STATUS.md`: a milestone row.
- [ ] **Step 8: Run** `npm run lint && npm run format:check && npm test && npm run test:app`. Expected: all pass.
- [ ] **Step 9: Commit** `feat: sponsors with a logo, drawn at random each winter`
