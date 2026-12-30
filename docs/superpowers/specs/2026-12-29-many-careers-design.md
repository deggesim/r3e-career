# Many careers

## Intent

Today the app holds one career. Starting another moves the first to an archive that the app cannot open. The
owner wants several careers and an easy switch between them, wants to rename and delete them, and wants to
export them to a file, to go on after Windows is installed again.

Replaces decision 9 of `2026-12-26-career-app-design.md` ("One career at a time").

Not wanted: numbered slots or a limit, automatic or cloud backups, careers of versions 1 and 2, sharing owned
cars and tracks between careers. The owner is the only user today, so the files in `archive` are left alone
and never listed.

## Approaches

- **A. One folder for each career, and the settings name the open one.** Proposed: opening a career moves no
  file, so a crash cannot leave it halfway. Load and save already work on a folder, so rename, export and
  import reuse them, and `archiveCareer` goes away.
- B. The archive as the list, and opening swaps files with it. It was the first proposal. Rename and delete would
  need their own code for archived files, and a swap is several moves that can stop halfway.
- C. All careers in one file. A damaged file would take all of them.

## Design

### Screen

A new menu entry, **Careers**, after Driver:

```
Careers                    [New career…] [Export…] [Import…]
  Clio to GT3   Driver A   2027 · reputation 20   started 26/12/2026   Open now    [Rename]
  Driver B      Driver B   2029 · reputation 41   started 28/12/2026   [Open] [Rename] [Delete]
```

- **New career** moves here from the Driver screen. The notice that the current career ends goes away.
- The same list, with Import, is on the start screen when no career is open. This is how a new installation
  starts from an exported file.
- A career that cannot be read stays in the list, says why, and can only be deleted.

### Rules

- **Open** goes on from where that career was left. The open career is remembered at the next start.
- While a race awaits its result, opening or starting another career is refused: the result and the damage
  would be lost. The player finishes or cancels the race first.
- Opening or starting another career saves the open one first, and is refused if that fails.
- **Rename** gives the career a name of its own, up to 40 characters. The driver's name does not change.
  Without a name, or with an empty one, the driver's name is shown. The same name can be given, or left
  out, when the career starts.
- **Delete** asks for confirmation, then moves the folder to the Windows recycle bin. The open career cannot be
  deleted: open or start another first.

### Export and import

- **Export** writes all the readable careers to one file, chosen by the player, and says how many. The open
  career is taken from memory. An existing file is replaced only when the new one is complete.
- **Import** adds the careers of a file to the list. It never replaces one and opens none. A career identical to
  one in the list is skipped; one that has gone on differently is added next to it. The app says how many
  were added and how many skipped.
- The file is `{ "format": "r3e-career-export", "version": 1, "careers": [...] }`. It holds no settings.
- The whole file is checked before anything is written. A file that is not an export, or has a career that this
  version cannot open, is refused with the reason.

### Files

- `careers/<start of the career>/career.json`, with its own backup. A taken name gets `-2`, `-3`.
- `settings.json` gets the id of the open career. When it is missing or wrong, the app shows the list.
- At the first start, a `career.json` in the old place moves with its backup to its own folder and is opened.
- `Career.name?: string` is optional, so `schemaVersion` stays 3.
- The window sends only ids. The main process accepts only an id that is in the list, and builds every path.
  The start date of an imported career is checked before it names a folder.

### Places to change

- `src/core/careerYear.ts`: the optional name.
- `src/main`: `careerFile.ts` (list, create, export file), `settings.ts`, `appHost.ts` (commands, state),
  `index.ts` (save dialog, recycle bin).
- `src/shared`: `contracts.ts` and the five locale files.
- `src/renderer`: the new screen, `App.tsx`, `TitleBar.tsx`, `Driver.tsx`, `NewCareer.tsx`.
- The tests, `e2e/`, `CLAUDE.md`, `docs/STATUS.md` and `README.md`.

### Tests

- Files: the old save moves, a damaged career does not hide the others, a taken name, import of a damaged,
  foreign, newer and repeated file.
- Host: switch and return, restart on the open career, refusals during a race and after a failed save,
  rename and delete, unknown ids.
- App: two careers, switch, rename, delete, export, then import in an empty installation.

## Left to the builder

Names of helpers and commands, layout and wording, how the list travels with the state.
