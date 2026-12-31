# The bank

**Date:** 2026-12-29
**Status:** Built, not tried in the game. The rules were chosen by the owner, the amounts and rates proposed and accepted.
**Changes:** `2026-12-27-economy-design.md`: loans were a non-goal, "a career that cannot go on because of money" an
anti-goal, and the end of the year cleared a debt. None of the three holds any more.

## Intent

A debt that disappears in December has no weight. Now it stays, the bank helps once, and who cannot pay retires.

## Rules

- **Below zero** nothing goes on, neither a race nor a new year, until the driver takes one of three loans:

  | Loan   | Interest, in all | Paid back after each of | Instalment |
  | ------ | ---------------- | ----------------------- | ---------- |
  | 5,000  | 5%: 250          | 8 races                 | 657        |
  | 10,000 | 10%: 1,000       | 16 races                | 688        |
  | 20,000 | 15%: 3,000       | 24 races                | 959        |

- **Above zero** the driver can ask for one of the same loans at any time, in the balance sheet or with the offers, for
  example to pay for a seat. Until 2026-12-30 the bank lent only to who was below zero. Until 2026-12-31 the bank
  was in Home, which still shows what is left to give back.
- Below zero the bank lends only an amount that covers what is missing.
- **One loan at a time.** The money goes in the balance, so it can pay for a seat too.
- **An instalment after every race** that counts, in any championship, after prize, salary, repairs and sponsor. It holds
  an equal part of the loan and of its interest; the last one takes the rounding.
- **Paying it off before** costs only the capital of the instalments not paid yet: the interest still to come is saved. It
  can be done at any time, when the balance covers it.
- **Bankrupt:** below zero with a loan open, whether for repairs, a sponsor or an instalment, or when no loan is
  enough. The career is over: it can be read, exported and deleted, and only the mail can still change.
- The instalments are not in the earnings of a championship: a loan says nothing about how it went.

## Approaches

- **An instalment after every race.** Chosen: the debt goes down while racing.
- Interest every year and the whole loan back when the balance covers it. Built first, then replaced: the owner found it
  an overdraft, not a loan.
- Yearly instalments: two bad years in a row were enough, even with a small debt.
- Longer plans of 16, 24 and 32 races, or two instalments that can be skipped: 1 to 3 points fewer bankruptcies in ten
  years, for a rule more or a longer debt.
- Several loans at once: the small one would always be the best.

## Save

`schemaVersion` stays 3, the new fields are optional.

- `Career.loan`: the open one, with the terms it had and how many instalments are paid. The money is added to `balance`.
- `Round.instalment`: what the bank took after that race. `balanceOf` takes it away.
- `debtCleared` stays in the years of older saves and is not read.
- Bankruptcy is not saved: `bankStatusOf` works it out from balance and loan. So a change to the price of the parts can
  close, or open again, a career of the running year.

## Simulation

`npm run game-check`, 500 careers for each row. The driver takes the middle loan, or the large one when it is not enough,
and pays it off when 10,000 are left for the repairs.

| Usual place | Bankrupt within 1 year | 3 years    | 10 years  |
| ----------- | ---------------------- | ---------- | --------- |
| 3rd         | under 1%               | under 1%   | 1%        |
| 6th         | 2 to 4%                | 2 to 4%    | 4 to 6%   |
| 10th        | 9 to 12%               | 37 to 42%  | 64 to 70% |
| 16th        | 24 to 25%              | 99 to 100% | 100%      |

**Known limits**

- The simulated driver borrows only below zero: a loan taken to pay for a seat, which leaves no help for the repairs, is
  not in the table.
- It depends on the hits, which are an assumption: 0.6 a race. With half of them, and two instalments that could be
  skipped, about 35% of the drivers who usually finish 10th ended bankrupt within 10 years. Set the numbers again after
  some real races.
- Level 3 is not reached any more by the median driver who usually finishes 10th: the wish is now level 2.
- Closing the app during a race still avoids the repairs. It was accepted before, but now it can save a career.
