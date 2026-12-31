# Balance sheet

A page, opened from Home or the driver's page next to the balance, that shows every movement of money of the
career, so the player can tell where the balance comes from. The bank is on this page too: asking for a loan
and paying it off.

## Rules

- Latest first: date, reason, amount. "Group by year" sums the movements of a year by reason, with a total.
- Reasons: starting capital, seat price, sponsor advance, payment and penalty, salary, prize, repairs,
  loan, instalment, early payoff. A movement of zero is not shown. The movements add up to the balance.
- Salary, prize, repairs and instalment have the date of their race, the end of a sponsor that of the
  last race of its championship. Signing has no date: the first of January. A loan moves money between
  two races: the date of the last race of the year, or the first of January.
- Not asked, so left out: running balance on each row, filters, export.

## Approaches

- **Derive the movements from the career** (chosen): they cannot disagree with the balance. Only the
  loan and its payoff leave no trace, and are saved in `Career.loanMoves`, optional.
- Save a ledger of every movement: simple to show, but a second truth next to the results, with a new
  save version and a migration.

Older saves are not carried over: the app was not yet given to players.
