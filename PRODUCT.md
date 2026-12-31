# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

React in an Electron window, installed on Windows only. There is no browser or mobile version.

## Users

RaceRoom players who race alone against the AI and want a reason to drive the next race. They find the app by
themselves and install it from GitHub, so it has to explain itself on first use.

The owner is the only known user so far (December 2026).

**Situation:** at the rig, between two races. Visits are short: read the result, see what it changed, press
Race, drive again. The screen is often seen from the driving seat. Mouse and keyboard are within reach.

## Product Purpose

R3E Career adds a single-player career to RaceRoom Racing Experience. The player lives the life of a racing
driver: signs contracts, meets the targets of a team, earns and spends money, and climbs five levels of series
year after year.

Success is a player who finishes a race and wants to drive the next one, and who never types a result by hand.

## Positioning

A complete driver's life, made only of races that were really driven. Contracts, money, sponsors and damage
count equally, and the app reads all of it from the game: the grid it asked for, the result, the damage of the car.

Confirmed by the owner on 29 December 2026. It replaces the narrower position of the first specs, "seats and
contracts", where money was only a support.

Alternatives known to the owner: RaceRoom's official career mode, announced for Q1 2027, and the companion apps
Racing Life and Grid to Glory. The comparison is in `docs/superpowers/specs/2026-12-26-career-app-design.md`.

## Operating Context

The loop: Home → Race → drive in RaceRoom → the result is imported by itself → standings, trust, money and mail
change → Home.

- The app and the game run together. The installed app starts RaceRoom, minimizes it, and shows it when the race
  is in the garage. The app must stay open during the race, or the damage is not read.
- Two rhythms: the short visit between races, which comes first, and the winter, when the player weighs offers,
  prices, dates and a sponsor before signing.
- First use: find RaceRoom, say which cars and tracks are owned (read from the game's menu or ticked by hand),
  choose a name and a race length.
- A result that does not match the contract is shown to the player, who accepts or refuses it.

## Capabilities and Constraints

**What it does**

- Years with up to three championships at once, among 79 series on five levels, with dated calendars.
- Offers each winter, with targets, prestige, salary or price of the seat, and share of the repairs.
- One optional sponsor a year, out of four drawn at random among 24, with an advance and a goal.
- Standings, trust, reputation, money, past years, race details.
- Letters from teams, the sponsor, the bank and an agent, written only with facts of the career.
- Many careers: open, rename, delete, export, import.
- Updates, downloaded only when the player asks.

**Limits that design must respect**

- The window has no system frame: the app draws its own title bar. It opens at 1120 × 780 and can shrink to 900 × 520.
- Five languages: German, English, Spanish, French, Italian. Every text exists in all five, so its length changes.
- Pictures of cars and tracks come from RaceRoom's site and some do not exist: a screen must work without them.
- The content security policy of the built app blocks `style` attributes in HTML and every other outside picture.
- The window shows the state and sends commands. It decides no result and computes no rule of its own.
- Grids have at most 24 cars. Driver names and car numbers can repeat: they identify nothing.

**Words with a precise meaning**

| Word         | Meaning                                                                        |
| ------------ | ------------------------------------------------------------------------------ |
| Seat         | A car of a team for one championship, taken from the driver named in the offer |
| Target       | The place the team expects **on average**, not in each race                    |
| Trust        | What one team thinks of the player, in one championship                        |
| Reputation   | What the whole paddock thinks of the player. It decides the offers             |
| Prestige     | How strong and wanted a team is                                                |
| Level        | A step of the ladder of series, from 1 to 5. The **AI level** is another thing |
| Championship | One series in one year. A year can hold up to three                            |

**Undecided**

- Control with the buttons of the wheel: not supported, and not asked for.
- A ranking of the rivals from real results: only an idea.

## Brand Commitments

Binding, whatever the design becomes:

- The **chequered flag** as the mark of the app, which also shows on Home how many races of the year are done.
- **British racing green, number plates and the Bahnschrift typeface.**

Not binding: the name, the app icon (`build/icon.svg`) and the present tone of the texts. The owner left them open to change.

The app is unofficial and says so: "not affiliated with KW Studios". It must never look like a product of
RaceRoom or KW Studios. Sponsors have invented names and logos, never those of real brands.

## Evidence on Hand

- Real content from the installed game: series, teams, liveries, drivers, tracks.
- Real behaviour tried in the game, and what was not tried: `docs/STATUS.md`.
- The texts of the app: `src/shared/locales/`.
- The icon: `build/icon.svg` and `build/icon.png`.

There are no testimonials, user numbers, reviews, press or screenshots in the repository: do not invent them.
German, French and Spanish texts were not read by native speakers. No whole year has been played in the game yet.
Result files hold the names and ids of real players: never show or copy them.

## Product Principles

1. **The next race is one step away.** Between two races the player sees what happened and what comes next, then drives.
2. **Nothing typed, nothing invented.** Results come from races really driven. What could not be read is said, and never charged.
3. **Every number has one simple reason.** Trust, money and reputation change by rules a new player can follow on screen.
4. **The choices are in winter, and they cost something.** Seats, dates and the sponsor are real decisions, few at a time.
5. **No dead ends.** Debt, damage, a missed target or a game update never stop a career.

## Accessibility & Inclusion

No standard was chosen (29 December 2026). The app already has labels, visible keyboard focus and status messages
for screen readers: keep them.
