# Sponsors and Living Costs Implementation Plan

> **Changed on 29 December 2026:** Task 2 and every line about living costs were built, then removed. Paying drivers took
> their place: see "Paying drivers" in the spec. The tasks about the sponsor stand.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One optional sponsor a year bets on a championship, and living costs take 35% of the balance above 30,000 when a year closes.

**Architecture:** The sponsor is one optional field of the championship; `championship.ts` derives its money, so `earningsOf` and `balanceOf` include it. Living costs are taken in `finishIfOver`, after the debt is cleared, and stored in the result of the year because they cannot be derived later. Both fields are optional: `schemaVersion` stays 3.

**Tech Stack:** TypeScript strict, React, i18next, Electron, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-sponsors-and-paying-drivers-design.md`

## Global Constraints

- Branch `feat/sponsors`. Never commit on `master`. No version or `CHANGELOG.md` edits.
- Arrow functions, `type` not `interface`, named exports, relative imports, English code and comments.
- `src/core/`: no Electron, Node, React, `Math.random()`, `Date.now()`.
- Amounts, weak / middle / strong: reliability 1,500 / 1,500 / 1,500; clean 2,000 / 2,000 / 2,000; results 1,000 / 2,000 / 3,000. Multiplied by `LEVELS[level].money`.
- Signing: + amount. Closing: + amount if met, − 2 × amount if missed.
- Clean: at most 4 hits in the championship. Damage not read counts as no hits.
- Living costs: `round(35% × (balance − 30,000))`, nothing up to 30,000.
- Salaries, prizes, repairs, seat prices, reputation and levels do not change.
- Every text goes in all five files of `src/shared/locales/`. A hit is `Treffer`, `golpe`, `choc`, `urto`, as in `money.hits`.
- Sponsor names, not translated: Kelthram (reliability), Dromvaska (clean), Ostrellon (results). A web search on 28 December 2026 found no brand with them.

## Review Focus

- A seat for sale that only its own sponsor's advance makes affordable: it can be ticked, and signed once the sponsor is chosen. (Tasks 1, 3)
- The sponsored seat is unticked: the sponsor moves to a seat still ticked, never to one that is not signed. (Task 3)
- Withdrawing from a sponsored championship after a result: the question names the penalty before the player confirms. (Task 3)
- A save made before this change, in the middle of a year: no sponsor, same balance, and living costs at its next closing. (Tasks 1, 2)
- The balance after the last race of a year: the debrief shows it before the living costs, so its rows add up. (Task 3)

---

### Task 1: The sponsor, from the rules to the sign command

**Files:**

- Modify: `src/core/rules.ts`, `src/core/ladder.ts`, `src/core/careerYear.ts`, `src/core/championship.ts`, `src/core/careerEngine.ts`, `src/shared/contracts.ts`, `src/main/appHost.ts`
- Test: `src/core/ladder.test.ts`, `src/core/championship.test.ts`, `src/core/careerEngine.test.ts`, `src/main/appHost.test.ts`

**Interfaces:**

- Produces, in `rules.ts`: `MAX_CLEAN_HITS = 4`
- Produces, in `ladder.ts`:
  - `SPONSOR_GOALS = ["reliability", "clean", "results"] as const`, `type SponsorGoal`
  - `isSponsorGoal = (value: unknown): value is SponsorGoal`
  - `sponsorAmountOf = (contract: { band: Band; level: Level }, goal: SponsorGoal): number`
- Produces, in the types: `Championship.sponsor?: SponsorGoal`; `sponsor?: SponsorGoal` on each seat of the `contracts-signed` event and of the `sign-contracts` command.
- Produces, in `championship.ts`:
  - `type SponsorStatus = { goal: SponsorGoal; amount: number; hits: number; unclassified: number; outcome: "running" | "met" | "missed"; settlement: number }`
  - `sponsorStatusOf = (championship: Championship): SponsorStatus | undefined`. `settlement` is 0 while running, `amount` when met, `-2 * amount` when missed.
  - `earningsOf` adds `amount + settlement`.
- Produces, in `careerEngine.ts`:
  - `signingProblem` takes the optional `sponsor` of each seat and compares the prices with the balance plus the advance
  - `canBeSigned = (career: Career, seats: SeatChoice[], catalog: CareerCatalog): boolean`: true when the seats have no problem as they are, or with one sponsor on one of them in place of the one chosen

- [ ] **Step 1: Write the failing test of the amounts** in `ladder.test.ts`

```ts
it("pays a sponsor by goal, band and level", () => {
  const amount = (band: Band, level: Level) =>
    SPONSOR_GOALS.map((goal) => sponsorAmountOf({ band, level }, goal));
  expect(amount("weak", 1)).toEqual([1500, 2000, 1000]);
  expect(amount("middle", 2)).toEqual([2250, 3000, 3000]);
  expect(amount("strong", 5)).toEqual([6000, 8000, 12000]);
});
```

- [ ] **Step 2: Write the failing tests of the status** in `championship.test.ts`, with its helpers (`raced`, `left`, `scheduled`, `championship`, `scratched`: one hit). The contract is weak, level 1, target 11.

```ts
describe("the sponsor", () => {
  const outcomeOf = (sponsor: SponsorGoal, rounds: Round[], changes = {}) =>
    sponsorStatusOf(championship(rounds, {}, { sponsor, ...changes }));

  it("does not exist unless it was signed", () => {
    expect(sponsorStatusOf(championship([raced(1)]))).toBeUndefined();
  });

  it("pays the advance while the championship runs", () => {
    const rounds = [left, scheduled("2027-04-11")];
    expect(outcomeOf("reliability", rounds)).toEqual({
      goal: "reliability",
      amount: 1500,
      hits: 0,
      unclassified: 1,
      outcome: "running",
      settlement: 0,
    });
    const free = championship(rounds);
    expect(earningsOf({ ...free, sponsor: "reliability" })).toBe(
      earningsOf(free) + 1500,
    );
  });

  it.each([
    ["reliability", [raced(16), raced(16)], "met", 1500],
    ["reliability", [raced(1), left], "missed", -3000],
    ["clean", Array(4).fill(raced(1, scratched)), "met", 2000],
    ["clean", Array(5).fill(raced(1, scratched)), "missed", -4000],
    // Damage not read
    ["clean", Array(8).fill(raced(1)), "met", 2000],
    ["results", [raced(10), raced(12)], "met", 1000],
    ["results", [raced(11), raced(12)], "missed", -2000],
  ] as const)("judges %s at the end", (goal, rounds, outcome, settlement) => {
    expect(outcomeOf(goal, [...rounds])).toMatchObject({ outcome, settlement });
  });

  it("is missed by leaving halfway", () => {
    expect(outcomeOf("results", [raced(1)], { withdrawn: true })).toMatchObject(
      { outcome: "missed", settlement: -2000 },
    );
  });
});
```

- [ ] **Step 3: Write the failing tests of the signing** in `careerEngine.test.ts`, with `withPrices`, `seatsIn`, `play`, `withdraw`, `newCareer`. The balance is 5,000; the first offers are weak, level 1.

```ts
describe("signing with a sponsor", () => {
  const signWith = (career: Career, ...sponsors: (SponsorGoal | undefined)[]) =>
    play(career, {
      type: "contracts-signed",
      seats: seatsIn(career.year.offers.slice(0, sponsors.length)).map(
        (seat, i) => ({ ...seat, sponsor: sponsors[i] }),
      ),
    });

  it("gives the advance at once, and takes it back with a free withdrawal", () => {
    const signed = signWith(newCareer(), "clean", undefined);
    expect(championshipOf(signed).sponsor).toBe("clean");
    expect(balanceOf(signed)).toBe(7000);
    expect(balanceOf(withdraw(signed))).toBe(5000);
  });

  it("pays for a seat that the balance does not cover", () => {
    const career = withPrices(6500);
    const seats = seatsIn(career.year.offers.slice(0, 1));
    expect(signingProblem(career, seats, careerCatalog)).toBe("too-expensive");
    expect(canBeSigned(career, seats, careerCatalog)).toBe(true);
    expect(balanceOf(signWith(career, "reliability"))).toBe(0);
    expect(() => signWith(career, "results")).toThrow("too-expensive");
  });

  it("does not offer a seat above the best advance", () => {
    const career = withPrices(7001);
    const seats = seatsIn(career.year.offers.slice(0, 1));
    expect(canBeSigned(career, seats, careerCatalog)).toBe(false);
  });

  it("refuses two sponsors, or one that does not exist", () => {
    expect(() => signWith(newCareer(), "clean", "results")).toThrow(
      "Illegal career event",
    );
    expect(() => signWith(newCareer(), "huge" as SponsorGoal)).toThrow(
      "Illegal career event",
    );
  });
});
```

Also in the random careers test: after choosing `seats`, with probability 0.5 put a random goal on one of them, count it in `seen.sponsored`, and use the event's seats with it. No other assertion changes yet: `earningsOf` includes the sponsor.

- [ ] **Step 4: Write the failing test of the host** in `appHost.test.ts`: add to the commands of "refuses seats and series of the wrong type" the seats `[{ seriesId: "clio-cup", liveryId: 1001, sponsor: "huge" }]`. Expected answer: the one already there.

- [ ] **Step 5: Run them and see them fail**

Run: `npx vitest run src/core src/main/appHost.test.ts`
Expected: FAIL, `sponsorAmountOf`, `sponsorStatusOf` and `canBeSigned` do not exist.

- [ ] **Step 6: Implement the interfaces above.** `contracts-signed` copies `sponsor` into the championship only when it is set (a save must not change after a trip through JSON), and refuses two sponsors and unknown goals with `refuse`. `isSeatList` in `appHost.ts` checks `isSponsorGoal`.

- [ ] **Step 7: Run them again**

Run: `npx vitest run src/core src/main/appHost.test.ts && npm run typecheck`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/core src/main src/shared/contracts.ts
git commit -m "feat: sponsor a championship when signing"
```

---

### Task 2: Living costs, checked on simulated careers

**Files:**

- Modify: `src/core/rules.ts`, `src/core/careerYear.ts`, `src/core/careerEngine.ts`, `tools/careerSimulation.ts`
- Test: `src/core/rules.test.ts`, `src/core/careerEngine.test.ts`

**Interfaces:**

- Consumes: the `sponsor` of a seat in `contracts-signed` (Task 1).
- Produces, in `rules.ts`: `LIVING_COSTS = { above: 30_000, share: 0.35 } as const`, `livingCostsOf = (balance: number): number`
- Produces, in the types: `Year.result.livingCosts?: number`. Always written from now on, 0 included; missing in years closed before.

- [ ] **Step 1: Write the failing tests**

In `rules.test.ts`:

```ts
it.each([
  [0, 0],
  [30_000, 0],
  [30_001, 0],
  [120_000, 31_500],
  [1_000_000, 339_500],
])("takes the living costs of a balance of %i", (balance, costs) => {
  expect(livingCostsOf(balance)).toBe(costs);
});
```

In `careerEngine.test.ts`, "the end of a year":

```ts
it("takes the living costs from what is above 30,000", () => {
  // 5,000 and eight wins with the salary: 37,000
  const career = playYear(started(), 1);
  expect(career.year.result).toMatchObject({
    debtCleared: false,
    livingCosts: 2450,
  });
  expect(career.balance).toBe(34_550);
  expect(balanceOf(nextYear(career))).toBe(34_550);
});

it("takes none after a debt", () => {
  const career = playYear(started(), 20, brokenEngine);
  expect(career.year.result).toMatchObject({
    debtCleared: true,
    livingCosts: 0,
  });
});
```

Existing tests that must follow the new rule:

- In the year of two championships, `expect(career.balance).toBeGreaterThan(before)` becomes `expect(career.balance).toBe(69_000 - 13_650)`: 5,000 and 16 wins of 4,000, less the costs. `before` goes away.
- In the random careers, the expected balance is `closing - livingCostsOf(closing)`, where `closing` is the value expected today.

- [ ] **Step 2: Run them and see them fail**

Run: `npx vitest run src/core`
Expected: FAIL, `livingCostsOf` does not exist.

- [ ] **Step 3: Implement** `livingCostsOf`, and use it in `finishIfOver` after `Math.max(0, balance)`.

- [ ] **Step 4: Run them again**

Run: `npx vitest run src/core && npm run typecheck`
Expected: PASS

- [ ] **Step 5: Sign the sponsor in the simulation.** In `playCareer`, the first of `seats` (highest level) gets `sponsor: "results"`. In `simulateRow`, with `usualPlace === 3 && championships === 1`, add `expect(summary.finalBalance, "balance after 10 years").toBeLessThan(400_000)`.

- [ ] **Step 6: Run the simulation on the installed game**

Run: `npm run game-check`
Expected: PASS, every wish included. Keep the balances printed for Task 4. If a wish fails, stop and tell the owner: the numbers are theirs.

- [ ] **Step 7: Commit**

```bash
git add src/core tools
git commit -m "feat: take living costs from a high balance"
```

---

### Task 3: Screens and texts

**Files:**

- Create: `src/renderer/components/Sponsor.tsx`: the sponsor of a signed championship, for Contracts and Season
- Modify: `src/renderer/screens/Contracts.tsx`, `Contracts.module.css`, `Home.tsx`, `Season.tsx`, `Driver.tsx`, `src/shared/locales/{en,de,es,fr,it}.json`
- Test: `e2e/app.test.ts`, `src/shared/i18n.test.ts` (already checks that the languages have the same keys)

**Interfaces:**

- Consumes: `SPONSOR_GOALS`, `SponsorGoal`, `sponsorAmountOf`, `sponsorStatusOf`, `canBeSigned`, `MAX_CLEAN_HITS`, `LIVING_COSTS`, `livingCostsOf`, `Year.result.livingCosts`.
- Produces: `Sponsor = ({ championship }: { championship: Championship })`, null without a sponsor.

**Texts,** new keys in English. The other four languages say the same, with the words they already use.

| Key                         | Text                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `sponsor.title`             | Sponsor                                                                                     |
| `sponsor.choose`            | Sponsor (optional, one a year)                                                              |
| `sponsor.championship`      | Championship to sponsor                                                                     |
| `sponsor.none`              | No sponsor                                                                                  |
| `sponsor.names.reliability` | Kelthram                                                                                    |
| `sponsor.names.clean`       | Dromvaska                                                                                   |
| `sponsor.names.results`     | Ostrellon                                                                                   |
| `sponsor.goals.reliability` | Classified in every race                                                                    |
| `sponsor.goals.clean`       | At most {{max}} hits in the championship                                                    |
| `sponsor.rule`              | You get the amount now, and again if you make it. If you miss, you give back twice as much. |
| `sponsor.advance`           | From the sponsor: {{amount}}                                                                |
| `sponsor.hits`              | {{hits}} hits of {{max}}                                                                    |
| `sponsor.unclassified`      | Races not classified: {{races}}                                                             |
| `sponsor.met`               | Goal met: {{amount}} more.                                                                  |
| `sponsor.missed`            | Goal missed: you gave back {{amount}}.                                                      |
| `sponsor.withdrawFree`      | The advance of the sponsor goes back.                                                       |
| `sponsor.withdrawCost`      | You also give back {{amount}} to the sponsor.                                               |
| `money.beforeCosts`         | Balance before living costs                                                                 |
| `money.livingCosts`         | Living costs                                                                                |
| `money.livingCostsRule`     | Each year you spend {{share}} of what you have above {{above}}.                             |
| `money.livingCostsNow`      | Living costs if the year ended today                                                        |

The goal "results" uses `averageTarget`, which exists.

**Behaviour:**

- **Offers:** with at least one seat ticked, a `fieldset` (legend `sponsor.choose`) above the bar with Sign: a radio for "No sponsor", chosen at first, and one for each goal with name, goal and amount. With two or three seats ticked, a `select` labelled `sponsor.championship` with their series. The state keeps the goal and the livery of the select; the sponsored seat is that livery if it is still ticked, else the first ticked one. Amounts follow that seat.
- `submit`, `reasonFor` and the state of Sign use the seats **with** the sponsor. A box that is not ticked is disabled when `canBeSigned` is false for the ticked seats plus that one. A seat that only a sponsor can pay is therefore enabled and still shows "You have …: … short.", which goes when the sponsor covers it.
- The bar adds `sponsor.advance` after the total when a sponsor is chosen.
- Enter in the radio or in the select does not sign, as in the field of the length.
- **`Sponsor`:** title, name and goal; while running, the progress: `sponsor.unclassified`, `sponsor.hits`, or for results the average of `useAverage`; at the end `sponsor.met` or `sponsor.missed` with the amount without a sign. Shown in the card of Contracts and in Season for the championship on screen, running or closed.
- **Withdraw question:** `withdrawFree` before the first result, `withdrawCost` with twice the amount after it, only with a sponsor.
- **Home, `LastResult`:** when the race is the last of a closed championship with a sponsor, a row `sponsor.title` with the signed settlement before the balance. Its balance is the one before the living costs.
- **Home, year over:** when `livingCosts` is above 0, Facts with `money.beforeCosts`, `money.livingCosts` (negative, signed) and `money.balance`, then `money.livingCostsRule`.
- **Driver:** `money.livingCostsNow` in the totals, only while the year is not finished and the amount is above 0.

- [ ] **Step 1: Write the failing app test.** In "plays a year of two championships through the screens":

```ts
// After "2 of 3 seats"
const sponsor = window.getByRole("group", { name: "Sponsor" });
await sponsor.getByLabel("Championship to sponsor").selectOption(CLIO);
await sponsor.getByRole("radio", { name: /Ostrellon/ }).check();
await text("From the sponsor: €1,000");
// Unticked, the seat takes its sponsor away; ticked again, it has it back
await window.getByRole("checkbox", { name: CLIO }).uncheck();
expect(await sponsor.getByLabel("Championship to sponsor").count()).toBe(0);
await window.getByRole("checkbox", { name: CLIO }).check();
expect(
  await sponsor
    .getByLabel("Championship to sponsor")
    .locator("option:checked")
    .innerText(),
).toBe(CLIO);

// In "Your contracts"
await window
  .getByRole("region", { name: CLIO })
  .getByText("Ostrellon")
  .waitFor();
expect(
  await window
    .getByRole("region", { name: MAZDA })
    .getByText("Ostrellon")
    .count(),
).toBe(0);

// After the first race the balance is €10,000 instead of €9,000: the advance

// After "is over": 5,000, 16 wins of 4,000, 2,000 from the sponsor
for (const amount of ["€71,000", "-€14,350", "€56,650"])
  await window.getByText(amount, { exact: true }).first().waitFor();
```

Further on in the same test:

- The Driver screen is read after the year is over: `€69,000` becomes `€56,650`, and the earnings of Clio Cup are `+€34,000` (those of MX-5 Cup stay `+€32,000`).
- In the second year, sign the renewals with Kelthram on the one with the earliest race date. After its race, the question of the withdrawal holds "You also give back €3,000 to the sponsor.".

In "asks again for the tracks that a game update took, and sells a seat", the dear seat costs 6,000 with a balance of 5,000. The first `expect(await seat(dear).isDisabled()).toBe(true)` becomes: it is enabled; tick it, Sign is disabled; choose Dromvaska, Sign is enabled; choose "No sponsor" and untick it. The second one, after its car is removed, stays as it is.

- [ ] **Step 2: Run it and see it fail**

Run: `npm run test:app`
Expected: FAIL, no group "Sponsor".

- [ ] **Step 3: Write the texts in the five files, the component and the changes of the screens.** No `style` attributes: the CSP blocks them. The fieldset has the look of `.contract`.

- [ ] **Step 4: Run everything**

Run: `npm run lint`, `npm run format:check`, `npm test` and, after them, `npm run test:app`
Expected: PASS

- [ ] **Step 5: Look at the screens** in the built app, in Italian and in German (the longest texts): offers with two seats ticked, a running contract, the end of a year, Driver. Nothing overflows or covers the bar with Sign.

- [ ] **Step 6: Commit**

```bash
git add src/renderer src/shared/locales e2e
git commit -m "feat: show sponsors and living costs"
```

---

### Task 4: Documents

**Files:**

- Modify: `docs/STATUS.md`, `CLAUDE.md`, `docs/superpowers/specs/2026-12-27-economy-design.md`, `2026-12-27-many-series-design.md`, `2026-12-28-sponsors-and-living-costs-design.md`

- [ ] **Step 1: Update them**
  - The new spec: status "Built", and the balances of the real engine from `npm run game-check` next to the estimates.
  - Economy spec: a line in the header saying that sponsors, a non-goal there, came with the new spec. Many series spec: the same at the known limit "Money piles up without a use".
  - `CLAUDE.md`: the new spec in the list of designs; in Rules, that `sponsor` is derived like the rest of the money while `livingCosts` is stored, because the balance at the start of a past year is not kept.
  - `STATUS.md`: what was built, what was not tried on the real game (the limit of 4 hits first), and "a use for the money that piles up" stays among the later ideas.

- [ ] **Step 2: Check and commit**

Run: `npm run format:check`
Expected: PASS

```bash
git add docs CLAUDE.md
git commit -m "docs: sponsors and living costs are built"
```
