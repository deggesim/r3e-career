---
name: R3E Career
description: A racing driver's desk behind the garage, in flat racing green with one yellow.
colors:
  racing-green: "#0e3b2c"
  deep-green: "#092a1f"
  line: "#2b5b49"
  chalk: "#f4f6f1"
  moss: "#b3c9be"
  flag-yellow: "#f5c400"
  flag-red: "#ff9b8a"
  ink: "#0a0f0d"
typography:
  display:
    fontFamily: 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif'
    fontSize: "2.5rem"
    fontWeight: 600
    lineHeight: 1.1
  headline:
    fontFamily: 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif'
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.3
  title:
    fontFamily: 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif'
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.1
  action:
    fontFamily: 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif'
    fontSize: "1rem"
    fontWeight: 600
  plate:
    fontFamily: 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif'
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: '"tnum"'
  body:
    fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif'
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  plate: "2px"
  control: "3px"
spacing:
  tight: "0.35rem"
  inline: "0.6rem"
  actions: "0.75rem"
  facts: "1rem"
  card: "1.25rem"
  group: "1.75rem"
  page: "2.5rem"
  block: "3rem"
components:
  button-primary:
    backgroundColor: "{colors.flag-yellow}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "0.6rem 1.1rem"
  button-primary-hover:
    backgroundColor: "{colors.chalk}"
    textColor: "{colors.ink}"
  button-secondary:
    textColor: "{colors.chalk}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "0.6rem 1.1rem"
  button-secondary-hover:
    backgroundColor: "{colors.deep-green}"
    textColor: "{colors.chalk}"
  button-small:
    textColor: "{colors.chalk}"
    rounded: "{rounded.control}"
    padding: "0.25rem 0.6rem"
  input:
    backgroundColor: "{colors.deep-green}"
    textColor: "{colors.chalk}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0.55rem 0.7rem"
    width: "20rem"
  title-bar:
    backgroundColor: "{colors.deep-green}"
    textColor: "{colors.chalk}"
    height: "2.5rem"
  number-plate:
    backgroundColor: "{colors.chalk}"
    textColor: "{colors.ink}"
    typography: "{typography.plate}"
    rounded: "{rounded.plate}"
    padding: "0.1rem 0.4rem"
  card:
    backgroundColor: "{colors.deep-green}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.control}"
    padding: "1rem 1.25rem"
  notice:
    backgroundColor: "{colors.deep-green}"
    textColor: "{colors.chalk}"
    padding: "1rem"
  alert:
    backgroundColor: "{colors.deep-green}"
    textColor: "{colors.flag-red}"
    padding: "0.75rem 1rem"
  dialog:
    backgroundColor: "{colors.racing-green}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.control}"
    padding: "2rem"
    width: "32rem"
---

# Design System: R3E Career

## Overview

**Creative North Star: "The Paddock Office"**

The desk behind the garage, where the team keeps the contracts, the calendar, the mail and the accounts. The
driver comes in between two races, reads what changed, signs what has to be signed, and goes back to the car.
Everything is in its place and nothing is there for show.

The room is painted in racing green, from edge to edge. Papers are only a darker green with a thin line around
them. White number plates are the brightest objects in the lists, because a car is known by its number. One
yellow says where the driver is and what to do next. The lettering is that of road signs.

The app must never look like neon esports (glows, gradients, carbon fibre, slanted panels, RGB accents), nor
like a copy of RaceRoom's menu: nobody may take it for the official game.

**Key Characteristics:**

- One dark theme, flat, with two greens and no shadow.
- One yellow, for the player and the next step.
- Rows and thin lines before boxes.
- Road-sign lettering for names, numbers and actions; the Windows text face for everything else.
- The chequered flag fills up as the year goes on.

## Colors

Two greens make the room, chalk and moss write on it, and one yellow points.

### Primary

- **Flag Yellow** (#f5c400): the main button, the current screen, the player's row, the next race, a chosen
  offer, a race that waits for its result, the edge of a notice. On it the text is always ink.

### Neutral

- **Racing Green** (#0e3b2c): the background of the window, dialogs included.
- **Deep Green** (#092a1f): the title bar, cards, inputs, notices, and the hover of rows and secondary buttons.
- **Line Green** (#2b5b49): the thin lines between rows and around cards, and the light squares of a race not driven yet.
- **Chalk** (#f4f6f1): the main text, number plates, the focus outline.
- **Moss** (#b3c9be): labels, table headers, help and details; also the border of secondary buttons and inputs.
- **Ink** (#0a0f0d): text on yellow and on chalk, and the dark squares of the flag.

### Status

- **Flag Red** (#ff9b8a): what went wrong, or why something cannot be chosen. Always with words, never alone.

The red of the window's close button under the pointer (#c42b1c) is the one of Windows, not of this palette.

Text contrast, measured: chalk 11.5:1 on racing green and 14.2:1 on deep green; moss 7.2 and 8.8; yellow 7.6
and 9.4; red 6.1 and 7.6; ink on yellow 11.8. Line green has 1.6:1 on racing green: it divides, it carries no information.

### Named Rules

**The One Yellow Rule.** Yellow means "this is you" or "this needs you now". A yellow thing that is neither is wrong.

**The Plate Rule.** A solid chalk rectangle is a car number. Nothing else in the app looks like one.

## Typography

**Display Font:** Bahnschrift (with DIN Alternate, Arial Narrow, sans-serif)
**Body Font:** Segoe UI Variable Text (with Segoe UI, system-ui, sans-serif)

Bahnschrift is a DIN face, the lettering of road signs. Both fonts ship with Windows, so the app downloads none.

### Hierarchy

- **Display** (600, 2.5rem, line height 1.1, width 80%): the one title of a screen. On Home it is the name of the
  track. Lines are balanced.
- **Headline** (600, 1.375rem, 1.3): the values of the facts, the layout of the track, "Waiting for the result", the
  title above the list of careers on the first start.
- **Title** (600, 1.125rem, 1.1): the title of a section, a series in an offer, the name of the app.
- **Action** (600, 1rem): buttons, menu, filters, small titles inside a card.
- **Plate** (700, 1.25rem, 1.3, tabular figures): only car numbers.
- **Body** (400, 1rem, 1.55): sentences and tables. Sentences stop at 62 characters a line.
- **Label** (400, 0.875rem): the name above a value, details of a car, the sender of a message.

### Named Rules

**The Two Hands Rule.** Bahnschrift writes what is read at a glance: names, values, numbers, actions. Segoe writes
what is read as a sentence. A sentence in Bahnschrift is wrong.

**The Aligned Figures Rule.** Figures in tables, dates and amounts are tabular, so columns can be compared.

## Layout

One column, aligned to the left, up to 64rem wide, with 3rem above and 2.5rem at the sides. The title bar stays
in place and only what is under it scrolls. The window opens at 1120 × 780 and can shrink to 900 × 520.

- **Order:** where the player is (moss, one line), the title, what to do now, then what explains it.
- **Rhythm:** 3rem between the sections of Home, 2.5rem in Season; 1.75rem between fields and above a row of
  buttons; 0.75rem between buttons and between paragraphs.
- **Two or three columns** only for things of the same kind, and only when they fit: grids use `auto-fit` or
  `auto-fill` with a smallest width (18rem for the tables of a race, 17.5rem for cars and tracks).
- **Home** puts the standings next to the unread letters over 62rem, three parts to two: names of drivers and teams need the room.
- **Mail** has two columns at every width: 17rem for the list, which scrolls by itself, and the open letter, in lines of 62 characters at most.
- **Offers** have a fixed first column of 17rem for the seat, so the terms line up from one offer to the next.
- **Under 65rem** the title bar drops its flag and the name of the app and tightens the menu, so that every language fits.
- **Under 88rem** the title bar shows no icons and a tighter menu: with them, the update button and the unread letters, Spanish needs 1397px.

Buttons and facts wrap onto a new line. Texts change length with the language: never give them a fixed height.

## Elevation & Depth

There are no shadows. Depth has two steps: racing green is the room, deep green is anything placed on it. A thin line
green border closes a card. The bar with **Sign** stays at the bottom of the offers with the colour of the room and
a line above it. Only a dialog covers the room, with ink at 70% behind it.

The app has no animation today. The owner allows it, for one purpose only.

### Named Rules

**The Flat Rule.** No shadow, no gradient that imitates light, no blur. The squares of the flag are drawn with
gradients, but they have hard edges.

**The Real Change Rule.** Motion may mark something that really changed, such as a new result or a completed column of
the flag. Motion for its own sake is wrong.

## Shapes

Corners are almost square: 3px on buttons, inputs, cards and dialogs, 2px on number plates. What touches the edge
of the window has none: title bar, menu, notices. Borders are 1px. A 3px line is used for the current item of a menu or filter
and for the left edge of a notice.

The square of the chequered flag is the only ornament: 1.5rem on Home, 0.625rem in the title bar. Both are whole
pixels: a fraction tears the edges.

## Components

Buttons, fields, tables and cards are Bootstrap's (`btn`, `form-control`, `form-select`, `table`, `card`), in the
colours above. `tokens.css` gives them to Bootstrap's variables:

| Bootstrap                                | Colour                     |
| ---------------------------------------- | -------------------------- |
| `--bs-body-bg`                           | racing green               |
| `--bs-body-color`, `--bs-emphasis-color` | chalk                      |
| `--bs-secondary-bg`, `--bs-tertiary-bg`  | deep green                 |
| `--bs-border-color`                      | line green                 |
| `--bs-primary`                           | flag yellow, with ink text |
| `--bs-secondary`, `--bs-secondary-color` | moss                       |
| `--bs-danger`                            | flag red                   |

Bootstrap's `success`, `info` and `warning` keep colours that are not of this palette: they are not used. Neither
are its glows, its transitions and its JavaScript.

### Icons

Bootstrap Icons, through `components/Icon.tsx`: on the menu, on the buttons and on the title of the mail, the bank,
the balance sheet and the owned content.

- **The Word Rule.** An icon comes before a word and takes its colour. An icon alone is wrong; only the window buttons
  have no word.
- **The Same Icon Rule.** One action has one icon everywhere: `x-lg` cancels, `check-lg` confirms, `floppy` saves,
  `box-arrow-in-down` imports, `trash3` deletes. A button that opens a screen has the icon of that screen.
- Facts, tables and links inside a sentence have no icons.

### Sponsor logos

`components/SponsorName.tsx`: a square with a solid ground and a plain symbol, two flat colours, 1.5rem (3rem at the head of a letter), 2px corners. The
idea comes from the trade: drops for lubricants, shields for insurance. The logo always goes before the name, and screen readers skip it. Its ground is
never flag yellow, which is for the player, nor chalk, which is for car numbers.

### Buttons

Plain and firm, like the labels of a switchboard.

- **Shape:** 3px corners, 1px border, padding 0.6rem 1.1rem, Bahnschrift 600.
- **Primary:** flag yellow with ink text. Under the pointer it turns chalk. It is the next step of the screen or of the form it closes.
- **Secondary:** no background, moss border, chalk text. Under the pointer it fills with deep green.
- **Small:** padding 0.25rem 0.6rem, 0.875rem text, never under 24px high. For an action repeated in a list: "select all" and
  "select none" of a level.
- **Disabled:** half opacity and a "not allowed" pointer, and nothing changes under the pointer. The reason is written close by.
- **Focus:** a 3px chalk outline, 3px away; inside the edge in the title bar, where it would be cut off.
- **An action that opens something else** ends its label with "…".

### Cards / Containers

Papers on the desk. Used only for a contract, an offer and the sponsor.

- **Style:** deep green, 1px line green border, 3px corners, padding 1rem 1.25rem.
- **Chosen:** the border turns yellow. Nothing else changes.
- **Spacing:** 0.75rem between offers, 1.5rem between contracts. A card is never placed inside another.

### Inputs / Fields

- **Text, number, select:** deep green, 1px moss border, 3px corners, 20rem wide (6rem for a number). The label is above, the help below in moss.
- **Checkbox and radio:** the native ones, 1.1rem, without margin so that they line up with what is under them, yellow when checked. The whole line can be clicked.
- **Focus:** the same chalk outline as the buttons.
- **Scrollbar and selected text:** moss, on deep green and under ink.
- **Error:** a sentence in flag red next to the choice, linked to it for screen readers.

### Navigation

- **Title bar:** deep green, 2.5rem high, drawn by the app. Flag, name, menu, then language and window buttons. It is also what the player drags.
- **Menu:** Bahnschrift 600, chalk. Racing green under the pointer, a 3px yellow line under the current screen.
- **Filters in a screen:** the same 3px line, without background; line green under the pointer.
- **Links in the text:** underlined, in the colour of the text around them.

### Tables and lists

The main way to show things here.

- **Rows:** a 1px line above each, 0.45rem of space above and below, no stripes and no outer border. Lists without columns use the same line.
- **Header:** moss, regular weight.
- **The player's car, or the next race:** the whole row in yellow, weight 600.
- **A finished race in the calendar:** the whole row opens it, and turns deep green under the pointer.

### Letters

In a list: sender and date in moss, subject under them. Unread ones are chalk, weight 600. The open one has deep green and a 3px yellow left edge.
The letter has no box: the logo of the sponsor or the car of the team, then sender, subject and date, a line, and the text.

### Facts

A label in moss above a value in Bahnschrift, many in a row, 2.5rem apart. This is how the app shows a result, money, trust and the
terms of a contract: without boxes and without icons. Inside an offer the values are 1.125rem.

### Notices, errors and dialogs

- **Notice:** deep green with a 3px yellow left edge. A question, a warning, or what was just done.
- **Error:** deep green, 1px red border, red text. It stays at the top while the page scrolls.
- **Dialog:** racing green, 32rem wide, line green border, padding 2rem. Only for an update of the app; other questions are asked in the page.

### Number Plate (signature)

The number of the car as on its door: chalk, ink figures, 2px corners, at least 2.75rem wide. It comes before the picture of
the car or the name of the team. A picture that does not exist keeps its space, so the columns stay level.

### Season Flag (signature)

The chequered flag at the top of Home: three rows of 1.5rem squares, one column for each race of the year. A race still to
drive is in the two quiet greens; a finished one turns ink and chalk. At the end of the year the whole flag is out. It is
decoration for screen readers: the same facts are in the text below.

## Do's and Don'ts

### Do:

- **Do** use the tokens of `src/renderer/tokens.css`. A new colour needs a reason that no token covers.
- **Do** keep yellow for the player and the next step.
- **Do** show values as facts or rows first. Use a card only for something the player can sign or has signed.
- **Do** write the reason next to a number that changed and next to a button that cannot be pressed.
- **Do** try every new text in the five languages at 900 × 520.
- **Do** keep the space of a missing picture, and put a text next to every picture.

### Don't:

- **Don't** use glows, gradients, carbon fibre, slanted panels or RGB accents: that is neon esports.
- **Don't** imitate RaceRoom's menu, its logo or its layout.
- **Don't** add shadows, or motion that marks no real change.
- **Don't** use an icon without its word, or a second icon for the same action.
- **Don't** set anything but a car number on a solid chalk plate.
- **Don't** write sentences in Bahnschrift, or longer than 62 characters a line.
- **Don't** use `style` attributes in HTML: the built app blocks them. Use CSS modules.
