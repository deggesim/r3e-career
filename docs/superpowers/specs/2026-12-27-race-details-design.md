# Race details and pictures: design

**Date:** 27 December 2026
**Status:** Approved by the owner. The pictures were added with the approval; how they work is the builder's call.

## Why

The Season screen says where the player finished, not why. R3E Toolbox shows, below the standings of a
championship, the results of every race, the best race laps and the qualifying times. The owner wants the
same here, for the past seasons too, with the pictures of cars and tracks.

**Goals**

- Compare the player with the rivals race by race: result, race pace, qualifying pace.
- Open any finished season again.
- Recognise cars and tracks at a glance.

**Not included:** team and vehicle standings (every car is the same model), penalties, HTML export,
pictures on Home's next race and in the offers.

## What is there

| Fact                                                                             | How                                   |
| -------------------------------------------------------------------------------- | ------------------------------------- |
| The race file has the qualifying time of every car, `qualTimeMs`, -1 without one | Read in four career races             |
| The save already keeps race time, laps and best lap                              | `RaceEntry`                           |
| The results of a season are about 26 kB                                          | The owner's save                      |
| `r3e-data.json` has no pictures and no addresses, only ids                       | Searched the whole file               |
| `https://game.raceroom.com/store/image_redirect?id=<id>&size=thumb` gives them   | Tried: 66×33 px cars, 65×65 px tracks |
| With a **livery** id it gives the car in its own colours                         | Tried with the Clio Cup               |
| It redirects to `https://game.raceroomracing.com`                                | Tried: the page must allow both hosts |
| Missing (404): 6 of 29 Clio Cup liveries, 6 of 165 layouts                       | All of them asked, 27 December 2026   |

R3E Toolbox gets its icons in the same way.

## Approaches

| Option                            | Trade-off                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------- |
| **One grid per subject** (chosen) | As the Toolbox: a column per race, a row per place. Races compare at a glance |
| A page for each race              | Fits the window, but one race at a time                                       |

| Pictures                              | Trade-off                                                               |
| ------------------------------------- | ----------------------------------------------------------------------- |
| **The window loads them** (chosen)    | A few lines. Offline there are only those that Chromium still has       |
| The main process downloads and stores | Always there after the first time, but a cache to write, clean and test |

## Season screen

Below the standings, three buttons choose one table: **Results**, **Best laps**, **Qualifying**. The first
is shown at the start.

- A column for each finished race: number, track, layout, outline of the track.
- A cell: number and picture of the car, driver, time. The player's cells are highlighted.
- The first row has the time, the others the gap to it.
- **Results** keep the order of the game. A car with fewer laps than the winner shows them, "+1 lap".
  Not classified follows the rule of the standings. A car without a time shows "–".
- **Best laps** and **Qualifying** are sorted by time. A car without one is left out. A race without any
  shows "–"; with no qualifying time in the whole season, a sentence takes the place of the table.
- The table scrolls sideways in its own box, also with the keyboard. The column with the place stays put.

Driver names follow the standings: the player has the name of the career.

## Past seasons

`SeasonSummary` gets an optional `rounds`, filled when the next season starts. The season in the table of the
Driver screen becomes a link to `/season/<number>`: the same Season screen, with that season's data.
Seasons finished before this change have no `rounds`, and no link.

## Data

- `RaceEntry` gets an optional `qualifyingMs`. Both new fields are optional: `schemaVersion` stays 2.
- The races already in a save have no qualifying times. They are not looked for again in the old files.

## Pictures

- A car's picture comes from its livery id, a track's from its layout id. They appear in the three tables,
  the standings (Home too) and the calendar.
- A picture that does not load leaves its space empty: number and name are always there as text.
- The `Content-Security-Policy` allows images from the two hosts above and nothing else. Only the id of a
  livery or a layout leaves the computer.

## Left to the builder

Names, file split, exact wording, sizes.
