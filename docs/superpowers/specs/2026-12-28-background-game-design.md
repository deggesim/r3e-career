# RaceRoom in the background

**Date:** 2026-12-28. **State:** withdrawn on 2026-12-30: RaceRoom no longer starts with the app and is never
minimized. Only the wait for the garage, which brings the game to the front, is left.

## Intent

RaceRoom opens together with the app and waits minimized. Pressing **Race** then takes the player to the
garage without the wait for the game to start and without switching windows by hand. Zero to Apex, for
Automobilista 2, is the owner's reference.

## What was tried

One try on 28 December 2026, on the owner's PC: RaceRoom 0.9.9.43 open with `-webdev`, `windowMode` 1 in
`graphics_options.xml`, 3440x1440.

| Fact                                                              | How                                |
| ----------------------------------------------------------------- | ---------------------------------- |
| The menu answers and its timers keep their pace while minimized   | Read through the debugger          |
| A race sent while minimized loads in about 9 seconds              | `npm run race-test -- --rivals 11` |
| The game stays minimized after loading and waits in the garage    | Watched for a minute               |
| `ShowWindowAsync` and `SetForegroundWindow` bring it back at once | From PowerShell, not from the app  |
| Minimized at the menu it uses 1 GB of memory, 15% GPU, 0.24 cores | Windows counters, one reading      |

## Behaviour

1. **The app starts.** If RaceRoom is installed and closed, the app starts it through Steam with `-webdev`,
   as Race does today, and minimizes it once when the menu is ready. The game is visible while it loads.
2. **RaceRoom is already open.** The app leaves it alone: the player may be driving.
3. **Race.** The race is sent to the menu. The game comes to the front when the garage page appears, or
   after 60 seconds without it, so that a problem is never hidden. A cancelled race does not bring it up.
4. **Race while the game is still starting.** It joins the start in progress: Steam is not asked twice.
   The same goes for the import of owned content.
5. **The player has closed the game.** Race starts it again, as today.
6. **The start fails.** Only the log says so. Race tries again and falls back to the guided launcher.
7. **After a race, and when the app closes,** the game stays as it is.

## Approaches

- **Start with the app (chosen by the owner).** No wait and nothing to press. It costs memory and GPU even
  when the player only looks at the standings.
- **A "Prepare RaceRoom" button.** Uses the PC only when asked, but is one more step. Proposed and declined.
- **Start minimized from the first moment.** Steam gives no way to ask for it, and it was not tried.

## Where it goes

- `src/main/launcher.ts`: the start shared by its callers, `prepareGame`, and the wait for the garage in
  `launchRace`.
- A small function that minimizes or shows the game's window through PowerShell, as `damageReader.ts` does:
  no native library. If it fails, the race goes on and the log says so.
- `src/main/index.ts`: calls `prepareGame` when the installed app starts. Not in `npm run dev`, which restarts
  often, and not in the automated tests.
- `src/core/`, the saves and the screens do not change. `docs/STATUS.md` gets the new facts.

## Not included

A setting to turn it off, closing the game with the app, minimizing it again after a race.

## Checks

Unit tests, with the system calls replaced: a game already open is not minimized; two callers start it
once; a cancelled race does not show it; it is shown when the garage never appears.

By hand, from a packaged copy, because these are not known yet:

- [x] minimizing right after the start keeps the menu working;
- [x] Windows lets the app bring the game to the front;
- [ ] exclusive full screen;
- [ ] VR, if the owner has a headset.
