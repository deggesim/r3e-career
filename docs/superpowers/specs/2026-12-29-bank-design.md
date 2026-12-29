# The bank

**Date:** 2026-12-29
**Status:** Built, not tried in the game. The rules were chosen by the owner, the amounts and rates proposed and accepted.
**Changes:** `2026-12-27-economy-design.md`: loans were a non-goal, "a career that cannot go on because of money" an
anti-goal, and the end of the year cleared a debt. None of the three holds any more.

## Intent

A debt that disappears in December has no weight. Now it stays, the bank helps once, and who cannot pay retires.

## Rules

- **Below zero** nothing goes on, neither a race nor a new year, until the driver takes one of three loans:

  | Loan   | Interest each year |
  | ------ | ------------------ |
  | 5,000  | 5%: 250            |
  | 10,000 | 10%: 1,000         |
  | 20,000 | 15%: 3,000         |

- The bank lends only to who is below zero, and only an amount that covers what is missing.
- **One loan at a time.** The money goes in the balance, so it can pay for a seat too.
- **When the year closes** the bank takes the interest, then the whole loan if the balance covers it. Otherwise the loan
  stays open. A loan taken after the last race pays from the next year.
- **Bankrupt:** below zero with a loan open, whether for repairs, a sponsor or the interest, or when no loan is
  enough. The career is over: it can be read, exported and deleted, and only the mail can still change.

## Approaches

- **One loan at a time.** Chosen: the small one is cheap but leaves nothing for the next crash. With several, the small
  one would always be the best.
- A limit of 20,000 without a choice: 41% of the drivers who usually finish 10th ended bankrupt, but nothing to decide.
- Yearly instalments: two bad years in a row were enough, even with a small debt.

## Save

`schemaVersion` stays 3, the new fields are optional.

- `Career.loan`: the open one, with the rate it had. The money is added to `balance`.
- `Year.result.interest` and `repaid`: what the bank took. `debtCleared` stays in older saves and is not read.
- Bankruptcy is not saved: `bankStatusOf` works it out from balance and loan. So a change to the price of the parts can
  close, or open again, a career of the running year.

## Simulation

`npm run game-check`, 500 careers for each row. The driver takes the middle loan, or the large one when it is not enough.

| Usual place | Bankrupt within 1 year | 3 years   | 10 years   |
| ----------- | ---------------------- | --------- | ---------- |
| 3rd         | under 1%               | under 1%  | 1% at most |
| 6th         | 1 to 2%                | 1 to 3%   | 2 to 5%    |
| 10th        | 3 to 6%                | 28 to 33% | 57 to 63%  |
| 16th        | 18%                    | 96 to 98% | 100%       |

**Known limits**

- It depends on the hits, which are an assumption: 0.6 a race. With half of them, 25 to 29% of the drivers who usually
  finish 10th end bankrupt within 10 years. Set the numbers again after some real races.
- Level 3 is not reached any more by the median driver who usually finishes 10th: the wish is now level 2.
- Closing the app during a race still avoids the repairs. It was accepted before, but now it can save a career.
