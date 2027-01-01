# Target bonus

Meeting the target of the team gave trust and reputation but no money: only the "results" sponsor paid for it.
Now the team pays a bonus too, so the target is felt in the balance.

## Rules

- **Amount:** the salary of one race: 1,500 / 2,500 / 4,000 for a weak, middle or strong team, multiplied by
  the level like all the money.
- **Who:** only drivers with a salary. Who buys the seat gets none, nor does a driver nobody knows yet (`rookie`).
- **When:** after the last race, if the average place meets the target (`isTargetMet`). Nothing after a
  withdrawal, and no penalty for a missed target.
- It adds up with the "results" sponsor, which looks at the same target.
- It is written in the contract when the offer is drawn (`Contract.targetBonus`, optional). Contracts and offers
  drawn before have none, so past years keep their money and the saves need no migration.
- Shown in the offer, the debrief of the last race, the balance sheet, the letter that closes the
  championship and the manual.

## Approaches

- **Only drivers with a salary** (chosen by the owner): realistic, and it hardly moves the balance of the game.
- Every driver: felt from the first year. Simulated: bankruptcies of the driver who is usually 10th from 64-70% to
  60-68%, and a richer strong driver.
- A bonus after each race: the target is an average, and each race already has a prize for its points.

Simulated before building, 500 careers of 10 years for each row: bankruptcies of the driver who is usually
10th stay at 65-69%, the one who is usually 3rd ends with 106-110 thousand euros instead of 91-103, with one championship
a year. Four times the amount, to every driver, broke the limit of 200,000.
