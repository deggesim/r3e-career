# Bootstrap and icons

**Approved:** 2026-12-30. The look of the app stays the one of `DESIGN.md`.

## Intent

Standard controls come from Bootstrap instead of our own element styles, and an icon makes menu, sections
and buttons quick to recognise. The player must not feel a different app.

**Goals:** Bootstrap 5.3.9 themed with the colours of `DESIGN.md`; one Bootstrap Icons glyph on each menu
entry, main section and button. **Non-goals:** Bootstrap's JavaScript, its grid, a new layout.
**Anti-goals:** Bootstrap blue anywhere, glows, transitions, a looser CSP, icons without a word.

## Approaches

1. **Bootstrap's compiled CSS in a cascade layer, themed with CSS variables (chosen).** No new build tool, and
   our unlayered styles always win, whatever the loading order.
2. Bootstrap's Sass, with only the parts in use. Smaller file, but one more dependency for the same colours.
3. Only the icons. The lightest, but it does not bring Bootstrap.

## Colours

| Bootstrap                                | `DESIGN.md`                |
| ---------------------------------------- | -------------------------- |
| `--bs-body-bg`                           | racing green               |
| `--bs-body-color`, `--bs-emphasis-color` | chalk                      |
| `--bs-secondary-bg`, `--bs-tertiary-bg`  | deep green                 |
| `--bs-border-color`                      | line                       |
| `--bs-primary`                           | flag yellow, with ink text |
| `--bs-secondary`, `--bs-secondary-color` | moss                       |
| `--bs-danger`                            | flag red                   |

`success`, `info` and `warning` are not used: the palette has no such colours.

## Controls

- **From Bootstrap:** buttons (`btn`), text, number and select fields (`form-control`, `form-select`), tables
  (`table`), cards (`card`).
- **Unchanged, in their CSS modules:** title bar, number plate, season flag, facts, notices, dialog.
- **Checkbox, radio and the arrow of a select stay native:** Bootstrap draws them with `data:` pictures, which
  the CSP of the built app blocks. The CSP does not change.
- Focus is the 3px chalk outline. No glow, no transition.

## Icons

- An icon always comes before a word and takes its colour. It is hidden from screen readers.
- The same action has the same icon everywhere.
- Facts have no icons.
- Under 80rem the title bar drops its icons, so that every language fits. (62rem in the approved version: measured,
  Spanish needs 1265px with the icons and the update button.)

| Where     | Icon                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Menu      | Home `house-door`, Season `calendar3`, Contracts `file-earmark-text`, Driver `person-vcard`, Careers `folder2`, Help `question-circle` |
| Sections  | Mail `envelope`, Bank `bank`, Balance sheet `receipt`, Owned content `car-front`                                                       |
| Race      | Race `flag-fill`, start a year or a career `skip-forward-fill`, import `box-arrow-in-down`, count it `check-lg`, ignore it `x-lg`      |
| Contracts | Sign `pen`, set the level `sliders`, confirm `check-lg`, withdraw `box-arrow-left`                                                     |
| Mail      | Mark as read `envelope-check`, mark all `check2-all`, show all `chevron-down`                                                          |
| Bank      | Take and pay off a loan `cash-coin`                                                                                                    |
| Careers   | New `plus-lg`, open `folder2-open`, rename `pencil`, delete `trash3`, export `upload`                                                  |
| Garage    | By hand `hand-index`, select all `check2-square`, select none `square`                                                                 |
| App       | Update `arrow-up-circle`, install `download`, later `clock-history`, locate the game `search`, search again `arrow-clockwise`          |
| Any       | Save `floppy`, cancel `x-lg`, back `arrow-left`, stay as it is `arrow-return-left`                                                     |

A button that opens a screen has the icon of that screen.
