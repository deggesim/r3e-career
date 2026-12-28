# Sponsors and living costs

**Date:** 2026-12-28
**Status:** Approved and built on 28 December 2026, not tried in the game. The approaches and the numbers below were chosen by the owner.
**Changes:** `2026-12-27-economy-design.md`, which left sponsors out, and the known limit "Money piles up
without a use" of `2026-12-27-many-series-design.md`.

## Intent

The owner wants sponsors in the career, and money that stops growing without limit over the years. Today a
driver who usually finishes 3rd has 1 to 2 million after 10 years, and the only optional expense is a seat.

- A sponsor is a decision with a risk, not one more income.
- Living costs grow with the wealth of the driver, and leave a poor driver alone.
- Every amount is still explained by one simple rule.

**Not wanted:** negotiation, several sponsors at once, a relation with a sponsor over the years, logos, real
brands, a change to salaries, prizes, repairs, seat prices, reputation or levels.

**Failures even if it works:** a career stopped by money; a penalty for damage that the app could not read; an
expense that arrives as a surprise.

## Approaches

**Sponsors**

- **A. A bet on one championship.** Chosen: an advance, a goal, a prize or a penalty.
- B. A fixed bonus. The simplest, but only more money and no choice.
- C. A budget only for seats. It does not raise the balance, but it is useful only in the first years.

**Slowing the money down**

- **A. A share of the balance above a threshold, each year.** Chosen: 35% above 30,000. The balance settles
  near 30,000 plus about two years of earnings.
- B. A fixed cost by level. The balance keeps growing: 625,000 after 10 years for a 3rd place driver.
- C. Seats at twice the price. A driver who usually finishes 16th can then hardly ever buy one.
- The softer 25% and the harder 50% were measured too, see "Simulation".

## Sponsors

At most one a year, on one of the championships signed that winter. It is optional and is not renewed.

| Goal        | Met when                                            | Amount, by team: weak / middle / strong |
| ----------- | --------------------------------------------------- | --------------------------------------- |
| Reliability | Classified in every race                            | 1,500 / 1,500 / 1,500                   |
| Clean       | At most 4 hits in the whole championship            | 2,000 / 2,000 / 2,000                   |
| Results     | The team's target is met on average (`isTargetMet`) | 1,000 / 2,000 / 3,000                   |

- The amount is multiplied by the money of the level, like a salary.
- **When signing:** plus the amount. It counts at once for the seats for sale signed together.
- **When the championship closes:** plus the amount again if the goal is met, minus twice the amount if it is
  missed. In total: twice the amount gained, or the amount lost.
- **Withdrawing** before the first result cancels the sponsor with the championship. Later the goal is missed.
- **Damage not read** counts as no hits.
- All three goals are always on offer: nothing is drawn or saved with the offers.
- Each goal has one invented sponsor name, the same in every language.

Accepted: a player can spend the advance of one championship on a seat in another, then withdraw from the
first. The worst case is a debt, which the end of the year clears.

## Living costs

- When the year closes: `round(35% × (balance − 30,000))`, or nothing up to 30,000.
- 30,000 is the highest price of a level 1 seat, so a beginner can always save for one.
- Order: the sponsor (already in the balance), then the debt is cleared, then the living costs.
- They are the same with one championship or three, and apply in a year without races too.
- A career already running pays them from the next year it closes. Past years do not change. A balance of
  1,000,000 loses 339,500 that time.

## What the player sees

Contracts, above the button that signs, once a seat is ticked. With more than one seat ticked the player also
chooses the championship. The amounts are those of that championship:

```
Sponsor (optional, one a year)      Championship [ Clio Cup v ]
(•) None
( ) Reliability   classified in every race            1,500
( ) Clean         at most 4 hits in the championship  2,000
( ) Results       top 16 on average                   1,000
You get the amount now, and again if you make it. If you miss, you give back twice as much.
```

- **Contracts, once signed, and Season:** the sponsor, its goal, how it is going ("2 hits of 4") and, at the
  end, what it paid or cost.
- **Home:** the last race of the championship shows the prize or the penalty, so the balance adds up.
- **End of the year:** balance before, living costs with their rule, balance after.
- **Driver:** next to the balance, the living costs if the year ended today.

## Save

`schemaVersion` stays 3, both new fields are optional.

- `Championship.sponsor?: "reliability" | "clean" | "results"`. Money is derived from it, like the rest.
- `Year.result.livingCosts?: number`. Missing in the years closed before.

## Simulation

120 careers for each row, 10 years, MIXED rivals, the installed game. The sponsor is always "Results", on the
highest championship. The driver never buys a seat. Median balance after 10 years:

| Usual place | Championships | Today     | 25%     | **35%** | 50%     |
| ----------- | ------------- | --------- | ------- | ------- | ------- |
| 3rd         | 1             | 1,025,000 | 453,000 | 325,000 | 201,000 |
| 3rd         | 3             | 1,902,000 | 797,000 | 571,000 | 354,000 |
| 6th         | 1             | 575,000   | 255,000 | 185,000 | 121,000 |
| 6th         | 3             | 1,239,000 | 519,000 | 373,000 | 231,000 |
| 10th        | 1             | 206,000   | 94,000  | 73,000  | 55,000  |
| 10th        | 3             | 557,000   | 220,000 | 158,000 | 105,000 |
| 16th        | 1             | 29,000    | 29,000  | 29,000  | 29,000  |
| 16th        | 3             | 74,000    | 48,000  | 43,000  | 37,000  |

**With the real engine,** 500 careers for each row (`npm run game-check`), at 35%: every wish of the many series
design still passes.

| Usual place | 1 championship | 3 championships |
| ----------- | -------------- | --------------- |
| 3rd         | 325,000        | 566,000         |
| 6th         | 184,000        | 372,000         |
| 10th        | 74,000         | 168,000         |
| 16th        | 30,000         | 43,000          |

- Goals met, over 200 careers: Reliability about 60%, Clean about 47%. Results is certain for a 10th place
  driver in a weak team and 34% in a middle one; for a 3rd place driver in a strong team it is 61 to 63%.
- Years in debt stay under 3%. Reputation and the opening of the levels do not change.

**Known limits**

- Money is slowed down, not scarce: from year 5 a driver who finishes 10th or better can still pay for the
  seat on sale in over 95% of the winters. That needs something new to buy, which is not part of this change.
- The number of hits in a race is an assumption. Check the limit of 4 on real races.

**Checked by** `npm run game-check` from now on: every wish of the many series design passes, and the median balance after 10
years of a 3rd place driver with one championship is under 400,000.

## Places to change

- `src/core`: numbers in `rules.ts`, amounts by band in `ladder.ts`, types in `careerYear.ts`, money in
  `championship.ts` (`earningsOf`), signing and closing in `careerEngine.ts` (`signingProblem`, `finishIfOver`).
- `src/shared/contracts.ts` and the five locale files.
- `src/main/appHost.ts`: check of the sign command. A sponsor that does not exist, or a second one, is refused.
- `src/renderer/screens`: `Contracts.tsx`, `Home.tsx`, `Season.tsx`, `Driver.tsx`.
- `tools/careerSimulation.ts`, the tests, `e2e/`, `docs/STATUS.md`, the two older designs and `CLAUDE.md`.

## Left to the builder

The names of the helpers and of the sponsors (check that no known brand has them), the layout of the choice,
the wording of the texts.
