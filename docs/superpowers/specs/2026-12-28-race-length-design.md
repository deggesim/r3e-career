# Race length by level and series

## Intent

Today one number of minutes, chosen with the new career, is used for every race. The owner wants the
length to change from level to level and from class to class: the app proposes it, the player can change it.

Not wanted: a change to salaries, prizes or damage prices, to practice and qualifying, or to the number of
rounds.

## Approaches

- **A. Length by level with exceptions by series, scaled by a career format.** Chosen: classes of one level
  differ, and one choice makes the whole career shorter or longer.
- B. Length by level only. Simpler, but Truck Racing and GT4 would last the same.
- C. One number of the player, multiplied by level. No difference between classes, and no choice for one
  championship.

## Design

### Proposed minutes

In `src/core/series.ts`: a number for each level, and an optional `minutes` on a series that differs.

| Level | Minutes | Series that differ                                      |
| ----- | ------- | ------------------------------------------------------- |
| 1     | 15      |                                                         |
| 2     | 20      | Truck Racing 15, GT4 30                                 |
| 3     | 20      | Carrera Cup family 30                                   |
| 4     | 30      | DTM family 40, GT Masters family 40, P2 45              |
| 5     | 45      | Group C 60, Hypercars 50, FR US, FR X-90 and FR X-22 30 |

The numbers come from memory of the real formats, cut for a game. They are not checked against a source.

### Career format

The new career screen asks **Short**, **Normal** (default) or **Long** in place of the minutes: 50%, 100%,
150% of the table, rounded to 5 minutes, halves up.

### Signing

Each offer shows its proposed length. A chosen offer has a number field with it: a whole number, 1 or more,
as today. The length is fixed once signed, and a renewal proposes the table again, not last year's choice.

### Save

`schemaVersion` stays 3, both new fields are optional.

- `Career.raceFormat?: "short" | "normal" | "long"`.
- `Championship.raceMinutes?: number`.
- `Career.raceMinutes` stays. A new career writes 20 minutes scaled by its format, so an older app can
  still open the save.

A championship without `raceMinutes` races `Career.raceMinutes`. A career without `raceFormat` proposes its
`raceMinutes` for every series: it was the player's choice. It can be changed at each signing.

### Places to change

- `src/core`: `series.ts`, `careerYear.ts` (types, event), `careerEngine.ts` (`contracts-signed` checks and
  stores the minutes, `startCareer`).
- `src/shared/contracts.ts` (commands) and the five locale files.
- `src/main/appHost.ts`: checks of the two commands, launch of the race.
- `src/renderer`: `NewCareer.tsx`, `Contracts.tsx`, `Home.tsx` (next race and checklist).
- `tools/careerSimulation.ts`, the tests and `e2e/`.

## Left to the builder

The names of the helpers, the layout of the field on the offer, the wording of the texts.
