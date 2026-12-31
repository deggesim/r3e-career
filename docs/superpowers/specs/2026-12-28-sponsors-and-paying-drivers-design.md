# Sponsors and paying drivers

**Date:** 2026-12-28, changed on 2026-12-29
**Status:** Built, not tried in the game. The approaches and the numbers below were chosen by the owner.
**Changed on 2026-12-30:** a fourth goal, the podium, and a wider spread of amounts. The simulation table
below is of the three goals before.
**Changed on 2026-12-31:** 24 brands with a logo, drawn each winter, in place of one name for each goal: see
`2026-12-31-sponsor-brands-and-mail-design.md`.
**Changes:** `2026-12-27-economy-design.md`, which left sponsors out, and the known limit "Money piles up
without a use" of `2026-12-27-many-series-design.md`.

## Intent

The owner wants sponsors in the career, and money that stops growing without limit over the years. Today a
driver who usually finishes 3rd has 1 to 2 million after 10 years, and the only optional expense is a seat.

- A sponsor is a decision with a risk, not one more income.
- Above level 1 a driver usually pays for the seat, as in real racing. Only talent is hired without money.
- Level 1 stays free, so a poor driver can always race and save. (Below a reputation of 30 only one seat is, without
  a salary: see `2026-12-29-unknown-driver-design.md`.)
- Every amount is still explained by one simple rule.

**Not wanted:** negotiation, several sponsors at once, a relation with a sponsor over the years, logos, real
brands, a change to salaries, prizes, repairs, reputation or levels.

**Failures even if it works:** a career stopped by money; a penalty for damage that the app could not read; an
expense that arrives as a surprise.

## Approaches

**Sponsors**

- **A. A bet on one championship.** Chosen: an advance, a goal, a prize or a penalty.
- B. A fixed bonus. The simplest, but only more money and no choice.
- C. A budget only for seats. It does not raise the balance, but it is useful only in the first years.

**Slowing the money down**

- **A. Paying for the seat above level 1.** Chosen on 29 December 2026: the expense is the career itself.
- B. Living costs, 35% of the balance above 30,000 each year. Built first, then removed: the owner found them far
  from the career.
- C. A staff that keeps a share of salaries and prizes, up to 55% at level 5. It only halves the growth.
- D. A manager who brings better teams. Harder targets took the 10th place driver from 38 to 21 of reputation.

**When a seat is free**

- **A. "Who dominates pays too".** Chosen: every way up costs money, except into level 3.
- B. A lower threshold, 5 points of prestige less. A 3rd or 6th place driver reaches level 5 without ever paying.

## Sponsors

At most one a year, on one of the championships signed that winter. It is optional and is not renewed.

| Goal        | Met when                                            | Amount, by team: weak / middle / strong |
| ----------- | --------------------------------------------------- | --------------------------------------- |
| Reliability | Classified in every race                            | 500 / 500 / 500                         |
| Clean       | At most 4 hits in the whole championship            | 2,000 / 2,000 / 2,000                   |
| Results     | The team's target is met on average (`isTargetMet`) | 1,000 / 2,500 / 4,000                   |
| Podium      | Among the first 3 of the final standings            | 6,000 / 6,000 / 6,000                   |

- The amount is multiplied by the money of the level, like a salary.
- **When signing:** plus the amount. It counts at once for the seats for sale signed together.
- **When the championship closes:** plus the amount again if the goal is met, minus twice the amount if it is
  missed. In total: twice the amount gained, or the amount lost.
- **Withdrawing** before the first result cancels the sponsor with the championship. Later the goal is missed.
- **Damage not read** counts as no hits.
- All four goals are always on offer: nothing is drawn or saved with the offers.
- Each goal has one invented sponsor name, the same in every language.

Accepted: a player can spend the advance of one championship on a seat in another, then withdraw from the
first. The worst case is a debt, and now the bank: see `2026-12-29-bank-design.md`.

## Paying drivers

**Reach** is the rule of the many series design. A team above level 1 has a second one, 40 points lower:

| Prestige of the team    | Level 1             | Level 2 and above                 |
| ----------------------- | ------------------- | --------------------------------- |
| Up to the reach − 40    | Free, with a salary | Free, with a salary               |
| From there to the reach | Free, with a salary | The driver pays, without a salary |
| Above the reach         | No offer            | No offer                          |

- **Price:** 525 × the points above the reach − 40 × the money of the level, in hundreds. At most 31,500 at level 2,
  42,000 at level 3, 63,000 at level 4 and 84,000 at level 5, except for a renewal by a team now above the reach.
- **A renewal costs like the others,** every year. At level 1 it is always free.
- The weakest team has 10 of prestige, so a level has its first free seats from a reputation of 38, 46, 63 and 87.
  The ceilings below are 37, 54, 60 and 85: only level 3 can be entered without paying.
- **The offers of a later winter,** up to 6: the renewals; the best team within reach at the highest open level; a
  free seat at the highest level, above the first, that gives one; a better team in a series raced last year;
  then free seats of the other series.
- The seat for sale beyond the reach is gone.
- **Always one free seat:** if all the others cost money, the weakest team of level 1 gives one.
- The offers already on the table do not change. A career already running meets the rule in its next winter.

## What the player sees

Contracts, above the button that signs, once a seat is ticked. With more than one seat ticked the player also
chooses the championship. The amounts are those of that championship:

```
Sponsor (optional, one a year)      Championship [ Clio Cup v ]
(•) None
( ) Reliability   classified in every race
                  signing +500 · made +500 more · missed -1,000
( ) Clean         at most 4 hits in the championship
( ) Results       top 16 on average
( ) Podium        top 3 in the championship
You get the amount now, and again if you make it. If you miss, you give back twice as much.
```

- **Contracts, once signed, and Season:** the sponsor, its goal, how it is going ("2 hits of 4") and, at the
  end, what it paid or cost.
- **Home:** the last race of the championship shows the prize or the penalty, so the balance adds up.
- **Offers:** when one has a price, a sentence explains who pays and when a seat is free.

## Save

`schemaVersion` stays 3, the new field is optional.

- `Championship.sponsor?: "reliability" | "clean" | "results"`. Money is derived from it, like the rest.
- The price of a seat was already in the contract.

## Simulation

`npm run game-check`, 500 careers for each row, MIXED rivals. The driver signs "Results" on the highest championship
and buys the best seat that leaves 10,000 for the repairs. "Before" is the same driver, 200 careers, with neither
this rule nor living costs.

| Usual place | Championships | Balance after 10 years, before | Now     | Levels 2, 3, 4, 5 open in year |
| ----------- | ------------- | ------------------------------ | ------- | ------------------------------ |
| 3rd         | 1             | 1,018,000                      | 100,000 | 1, 3, 4, 7                     |
| 3rd         | 3             | 1,693,000                      | 212,000 | 1, 2, 4, 8                     |
| 6th         | 1             | 395,000                        | 55,000  | 1, 3, 5, –                     |
| 6th         | 3             | 1,062,000                      | 89,000  | 1, 3, 5, –                     |
| 10th        | 1             | 209,000                        | 51,000  | 1, 9, –, –                     |
| 10th        | 3             | 513,000                        | 83,000  | 1, –, –, –                     |
| 16th        | 1             | 19,000                         | 32,000  | –, –, –, –                     |
| 16th        | 3             | 25,000                         | 80,000  | –, –, –, –                     |

- Goals met, over 200 careers: Reliability about 60%, Clean about 47%. Results is certain for a 10th place
  driver in a weak team and 34% in a middle one; for a 3rd place driver in a strong team it is 61 to 63%.
- Years in debt stay under 3% in every row.
- A driver who never pays stays in level 1.

**Known limits**

- A 10th place driver with 3 championships a year does not open level 3 any more, a wish of the many series design:
  three seats cost too much. Accepted by the owner. With 1 championship it opens in year 9.
- In the simulation the place does not depend on the team, and the driver is careful with money.
- The number of hits in a race is an assumption. Check the limit of 4 on real races.

**Checked by** `npm run game-check`: the other wishes of the many series design pass, and the median balance after 10
years of a 3rd place driver with one championship is under 200,000.

## Places to change

- `src/core`: numbers in `rules.ts`, amounts, `freeReachOf` and `seatPriceOf` in `ladder.ts`, offers in `winter.ts`,
  types in `careerYear.ts`, money in `championship.ts` (`earningsOf`), signing in `careerEngine.ts` (`signingProblem`).
- `src/shared/contracts.ts` and the five locale files.
- `src/main/appHost.ts`: check of the sign command. A sponsor that does not exist, or a second one, is refused.
- `src/renderer/screens`: `Contracts.tsx`, `Home.tsx`, `Season.tsx`, `Driver.tsx`.
- `tools/careerSimulation.ts`, the tests, `e2e/`, `docs/STATUS.md`, the two older designs and `CLAUDE.md`.

## Left to the builder

The names of the helpers and of the sponsors (check that no known brand has them), the layout of the choice,
the wording of the texts.
