# Sponsor brands and the mail page

**Date:** 2026-12-31
**Status:** Approved in conversation by the owner. Built, not tried with the real game.
**Changes:** `2026-12-28-sponsors-and-paying-drivers-design.md`, which had one fixed name for each goal and left
logos out.

## Intent

Before 1.0.0 the career should feel lived in: people who really write to the driver, and different sponsors
from one year to the next.

**Not wanted:** answers to the mail, negotiation, a relation with a sponsor over the years, new goals or amounts,
real brands, invented names of people for the real teams.

**Failures even if it works:** a letter that says something the game did not measure; a past year whose sponsor
changes name; a letter to read before the next race can start.

## Approaches

**Where the mail is read**

- **A. A Mail page.** Chosen: list on the left, letter on the right. Home keeps the three newest unread ones.
- B. Everything on Home, letters that open in place. Cheaper, but long letters weigh on the standings.

**Which sponsors are proposed**

- **A. Four at random each winter, out of 24.** Chosen by the owner: the same one can come back the year after.
- B. A rotation that shows all 24 in six years. Proposed, refused by the owner.

**Logos**

- **A. 24 drawn SVG symbols.** Chosen: they work offline and pass the content security policy.
- B. Initials in a circle: too alike. C. Generated pictures: not one style.

## Sponsors

- 24 invented brands, three in each of eight trades. Searched on the web on 31 December 2026: no company with
  these exact names was found. It is not a trademark check.

| Trade         | Brands                          |
| ------------- | ------------------------------- |
| Lubricants    | Kelthram, Tavorsk, Grivaldane   |
| Insurance     | Dromvaska, Haldrique, Caldrith  |
| Watches       | Ostrellon, Quillara, Corvanthe  |
| Energy drinks | Vostrune, Zephrane, Jastrovel   |
| Tools         | Skarnholt, Brunskeld, Ulvarest  |
| Logistics     | Fenwarra, Yarrowgant, Halvessar |
| Telecoms      | Ithrenna, Tessarune, Morvenix   |
| Software      | Druvello, Wexmorrow, Nordavelle |

- Each winter four different brands are drawn from the seed and the year, one for each goal. Any brand can have any
  goal. Goals, amounts and rules stay as they are.
- The brand is saved in the championship when signing (`sponsorId`, optional: no migration). The engine writes it:
  the window still sends only the goal.
- A championship signed before has no `sponsorId`: it keeps the old name of its goal (Kelthram reliability,
  Dromvaska clean, Ostrellon results, Vostrune podium). So does an id this version does not know.
- Brand ids are written in the saves: never change one.
- The logo is a square with a solid background and a plain symbol, in two flat colours. Never flag yellow, which is
  for the player, and never a chalk background, which is for car numbers. It always goes before the name and
  is skipped by screen readers.
- Name, logo and trade show in the choice. Name and logo in the confirmation, the contract, the season and the letters.

## The mail

- **Mail** is a new entry of the menu, after Contracts, with the number of unread letters.
- The list has sender, subject and date, newest first, unread in bold. It holds this year and every unread letter; a
  button adds the past years. It scrolls by itself, so opening a letter does not lose the place.
- Opening a letter marks it as read. _Mark all as read_ stays. A bankrupt driver can still do both.
- Home shows at most three unread letters, sender and subject, and a link to the page.
- A letter has sender, subject, date, greeting, two to four short paragraphs and a signature.

| Letter                 | From    | Differs by                                                                    |
| ---------------------- | ------- | ----------------------------------------------------------------------------- |
| Welcome (new)          | Team    | Renewal, seat paid for, unknown driver, hired                                 |
| After a race           | Team    | Win, podium, target met, missed by 3 places or fewer, by more, not classified |
| Trust is low           | Team    | Races left to win it back, or none                                            |
| Championship over      | Team    | Champion, target met, target missed                                           |
| Sponsor signed (new)   | Sponsor | The four goals                                                                |
| Sponsor's result (new) | Sponsor | Goal met, missed, championship left                                           |
| Loan granted (new)     | Bank    | –                                                                             |
| Loan paid off (new)    | Bank    | –                                                                             |
| Bankruptcy (new)       | Bank    | –                                                                             |
| Year over              | Agent   | Reputation up, down, the same                                                 |
| Market open            | Agent   | Number of offers                                                              |

- **After a race** each case has three versions. They take turns, so two races in a row never read the same. A second
  paragraph gives trust and the repairs paid, a third the next race of the championship, or says it was the last.
- **Only facts of the career.** Damage not read: the letter does not mention repairs. A letter is written again each time it is
  shown, so what it says about the future must hold later too: no next race for a bankrupt driver.
- **Signatures:** "Sporting management" for a team, never a person: the teams are real. "Your agent" is only a voice,
  it changes no rule.
- **Tone:** formal for sponsor and bank, direct for team and agent. Nothing says the driver's gender: neutral wording in
  every language.
- A championship left before its first race takes its letters away, as it leaves no other trace.
- The save keeps kind and numbers, and the text is written when it is shown: old letters get the new form too.

## Texts

i18next namespaces, one file each: `locales/<language>/app.json` for the app, the default one, and
`locales/<language>/mail.json` for the letters. The labels of the Mail page are texts of the app.

## Order

Two pull requests: the sponsors, then the mail, which shows their logos. Version 1.0.0 is a separate decision: it needs a
`feat!` title or a `BREAKING CHANGE`.

## Known limits

- German, French and Spanish letters are not read by native speakers.
- A career exported from the new version and opened in an older one shows empty rows for the new letters.

## Left to the builder

The drawing of each logo, the wording of the letters, the names of the helpers.
