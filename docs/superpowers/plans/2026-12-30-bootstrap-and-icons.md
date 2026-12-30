# Bootstrap and Icons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Standard controls from Bootstrap in the colours of `DESIGN.md`, and icons on menu, sections and buttons.

**Architecture:** `tokens.css` imports both packages in the cascade layer `bootstrap`, then sets the theme outside
it. Components take Bootstrap's class names; an `Icon` component draws the glyphs.

**Tech Stack:** bootstrap 5.3.9, bootstrap-icons 1.13.2, React 19, CSS modules.

**Spec:** `docs/superpowers/specs/2026-12-30-bootstrap-and-icons-design.md`

## Global Constraints

- Both packages in `devDependencies`: they are bundled in the window.
- The CSP does not change, and no `style` attributes.
- No accessible name changes: the app tests find buttons by exact name.

## Review Focus

- The built app loads from `file://` under the CSP: the icon font must load there, not only in dev.
- The menu at 900 × 520 in five languages, with the update button: nothing cut off.
- A disabled button: half opacity, "not allowed" pointer, no hover.
- The player's yellow row: Bootstrap colours each cell of a table, not the row.
- Keyboard focus on a yellow button: it stays yellow, with the chalk outline.

### Task 1: Theme and controls

**Files:** `package.json`, `src/renderer/index.html`, `src/renderer/tokens.css`, every `.tsx` with a button, field,
table or card, and the modules whose element styles Bootstrap's reboot changes.

- [ ] Take pictures of every screen before the change, at 900 × 520 and 1120 × 780.
- [ ] Install the packages, import them in `layer(bootstrap)`, map the variables, drop the rules Bootstrap replaces.
- [ ] `button` → `btn btn-primary`, `btn btn-outline-secondary`, plus `btn-sm` for `small`; fields →
      `form-control` / `form-select`; tables → `table`; offers, contracts, sponsor and loans → `card`.
- [ ] Compare the pictures. `npm run lint && npm test && npm run test:app` pass. Commit.

### Task 2: Icons

**Files:** create `src/renderer/components/Icon.tsx`; modify the components with a button or a section title.
**Produces:** `Icon({ name }: { name: IconName })`, where `IconName` are the keys of the package's
`font/bootstrap-icons.json`, so a wrong name does not compile.

- [ ] In `e2e/app.test.ts`, assert that the icon font is loaded in the built app; see it fail.
- [ ] Write `Icon`, add the icons of the spec, see the test pass.
- [ ] Check the menu in five languages at 900 × 520, with the update button. Commit.

### Task 3: Documentation

- [ ] `DESIGN.md` (icons, Bootstrap mapping) and `CLAUDE.md` (the layer, the native checkboxes).
- [ ] The full check of `CLAUDE.md`, "Before a commit". Commit.
