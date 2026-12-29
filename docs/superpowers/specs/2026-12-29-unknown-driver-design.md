# The unknown driver

**Date:** 2026-12-29
**Status:** Built, not tried in the game. The rules and the numbers were chosen by the owner.
**Changes:** the first winter and the first year of `2026-12-27-many-series-design.md`; "Level 1 stays free" and the
salary of level 1 in `2026-12-28-sponsors-and-paying-drivers-design.md`.

## Intent

A driver nobody knows had a free seat, with a salary, from every level 1 series. Now the way in is narrow: one team
gives a chance, and whoever wants to race more pays for it. The salary comes with the reputation.

## Rules

A driver is **unknown** while level 2 is closed, below a reputation of 30 (`isUnknown` in `src/core/ladder.ts`). It
is not a matter of years: it lasts until the reputation is there, and comes back if the reputation is lost.

| Level 1, each winter  | Unknown                         | From 30                |
| --------------------- | ------------------------------- | ---------------------- |
| Seats without a price | One, at random among the offers | All                    |
| The other seats       | 2,500 each, renewals included   | –                      |
| Salary                | None                            | By team                |
| Repairs               | 50%, whatever the team          | 50, 30 or 10%, by team |

- The prizes stay with the driver. At most 3 championships a year, as before.
- The terms are fixed when signing (`Contract.rookie`): a driver who becomes known keeps them until the winter.
- The seats above level 1 do not change. Below 30 only a renewal can be there, and it has a price.
- Every career starts in 2026, whenever it is created.

## Approaches

- **Until when: the reputation.** Chosen. Only the first year: too short for who does not emerge. All of level 1:
  drivers from the 10th place down stayed without money for ten years.
- **Why 30 and not 38,** where the first salaries of level 2 are: level 1 gives at most 37.
- **How many free seats: one until 30.** Chosen. With one only in the first year, a driver who usually finishes 10th
  opened level 2 in 66% of the simulated careers instead of 96%: the reputation moves by the average of the
  championships, so with a single one a lucky year counts in full.

## Save

`schemaVersion` stays 3: `Contract.rookie` is optional. A contract signed before keeps its salary.

## Simulation

`npm run game-check` fails in 6 of its 17 files, all because of these rules. Its limits wait for the bank, which
changes the same numbers.

- **Usually 16th:** 97% of the years end in debt, against 3% before. The limit is 50%.
- **Usually 10th, one championship a year:** level 3 opens in 35% of the careers with MIXED rivals, against 58%, so no
  longer in the median one. It was the last wish left for this driver.

## Not here

Loans and bankruptcy, which come next and end the clearing of debts.
