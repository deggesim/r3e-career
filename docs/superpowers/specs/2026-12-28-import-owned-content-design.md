# Import owned content from RaceRoom

Approved on 28 December 2026.

## Intent

Creating a career starts by reading from RaceRoom what the player owns, so that cars and tracks come
already ticked instead of being picked by hand among hundreds.

## Goals

- A step before the new career form: **Import from RaceRoom**, or **Choose by hand**. The import is optional.
- After an import the form shows how many cars and tracks were read, with them ticked. The player can
  change every tick.
- While importing: a waiting message with **Cancel**.
- On failure: a message saying why, then try again or choose by hand.
- When fewer are read than the page declares (129 of 130), say so.
- Replacing a career: the ticks start from the current ones, an import replaces them.

Non-goals: import in the garage of a running career (same button, later), any sign-in inside the app.
Anti-goal: a change of KW's page stops somebody from creating a career.

## What the game gives (tried on 28 December 2026, RaceRoom in English)

- With `-webdev` the menu is `game.raceroomracing.com`, already signed in. Its header has a link
  `a[href^="/users/<name>"]`.
- `/users/<name>/owned-content` shows the header links "Cars 130" and "Tracks 65", the cars first. The
  tracks come after a click on the second one.
- The page cannot be loaded in an iframe: the menu itself has to go there and back.
- Picture addresses give the ids. In the game most are `local://images/<n>/carlivery_image_<liveryId>.webp`,
  some `/cdn/apex-production/Livery:<liveryId>:small.webp`. Tracks:
  `local://images/<n>/track_fullsizesignatureimage_<trackId>.webp`; in a normal browser
  `Track:<trackId>:...`.
- The ids are those of `r3e-data.json`: 129 of 129 liveries (129 different cars), 65 of 65 tracks.
- The addresses are there at once, without scrolling; the page needs some seconds to fill.
- The first call to a menu that just opened can fail: retry.

## Approaches

1. **Through the game's menu** (chosen): no sign-in, reuses `openMenu` and `evaluate` of `launcher.ts`.
   The game must run with `-webdev`, and the menu changes screen for a few seconds.
2. A window of the app on RaceRoom's site: works with the game closed, but asks for a sign-in and keeps a
   session in the app.
3. Calling the site's `/iapi/` endpoints: binary answers on addresses with random names. Rejected.

## Parts

- `src/core/`: a pure function from picture addresses and the catalog to `ownedCarIds` and `ownedTrackIds`.
  Unknown ids are left out.
- `src/main/`: an importer that opens the menu (starting the game when closed), goes to the page, collects
  the addresses, and always puts the menu back where it was. It never starts a race.
- A new command without parameters; the renderer never sends addresses or ids read by itself.
- `src/renderer/`: the new step in `NewCareer`. Texts in every locale file.

No change to the career engine or to the save format.

## Left to the builder

- How to find the two tabs without depending on the language of the menu.
- Waiting for the page to fill: compare with the declared counts, with a time limit.
- How app tests stand in for the game.
