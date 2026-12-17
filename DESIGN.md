# HP-serien design

HP-serien is a league for a group of friends. The home page opens straight on the standings: a one-line title, the top three on a gold, silver and bronze podium, then a plain table for the rest. The site is calm and light: ink on paper, thin lines, LiU cyan for progress and actions. Medal colors appear only on the podium. No decoration for its own sake: no glows, shines, gradients or oversized headings.

All values live as CSS variables in `css/style.css`. Use the names, never raw values.

## Color

Each token has a light and a dark value (`light-dark()`). The theme toggle sets `data-theme` on `<html>`; without it the system setting decides.

| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `#f4f5f3` | `#0b0f11` | Page background |
| `--surface` | `#ffffff` | `#141a1d` | Row hover, inputs, dialogs, module lists, rank circles |
| `--ink` | `#0b1215` | `#edf1f2` | Text, term rules |
| `--muted` | `#566269` | `#9aa7ad` | Secondary text, labels |
| `--line` | `#dbe0e1` | `#253035` | Borders, dividers, empty bars |
| `--liu` | `#00b9e7` | `#00b9e7` | Brand: filled bars, primary buttons, active tab |
| `--on-liu` | `#000000` | `#000000` | Text on cyan |
| `--accent` | `#006f8c` | `#5fd4f2` | Links, quiet buttons (4.5:1 on `--bg`) |
| `--soft` | `#dff4fa` | `#10313c` | Light cyan fill: good badge, hover on quiet buttons |
| `--gap` | `#a9e6f6` | `#17566a` | Bar segment between earned hp and the plan |
| `--good` | `#006f8c` | `#5fd4f2` | Passed results |
| `--bad` / `--bad-soft` | `#b3261e` / `#fcebe9` | `#ff9c92` / `#45201d` | Failed results, falling form, delete |
| `--gold` | `#e2ae2c` | `#c99a2a` | First place: avatar ring and podium step |
| `--silver` | `#aeb9c2` | `#8f9ba5` | Second place |
| `--bronze` | `#c47d43` | `#a96b39` | Third place |
| `--board` | `#0b1215` | `#141b1f` | Toast background |
| `--g-U` … `--g-5` | grey to deep cyan | | Grade distribution bars |

Text on medal colors is black. All fills are flat.

## Typography

- **Display** (`--display`): Bahnschrift on Windows, DIN on Apple, Roboto Condensed on Android, semi-condensed and bold. Used for headings, names on the podium, hp and odds numbers. Numbers use tabular figures.
- **Text** (`--text`): Segoe UI Variable / system-ui, 16px, line height 1.5.
- No web fonts: the CSP allows only the site's own files.

Scale (rem): 0.75 table labels · 0.8 small · 1 body and row names · 1.25 podium hp and odds · 1.75 home title · 2–2.5 place numbers on the steps · 2.75 summary figures · clamp(2.5, 7vw, 4) profile and exam page h1.
Uppercase only for summary labels and badges.

## Spacing and layout

4px base: 4, 8, 12, 16, 24, 32, 48, 64. Content width 1040px with 20px side padding; the podium is at most 600px and centered. Below 760px the table rows put the bar on a second line and the podium shrinks.

## Shape and depth

Radius `--r` 6px on buttons, inputs, badges, dialogs and the tops of podium steps; circles for avatars and the theme button. Bars are square. The only shadow is the dialog's. Focus ring: 2px `--accent` outline, 2px offset.

## Components

- **Header**: on the page background, logo left, tabs with a cyan underline for the active one, theme button right.
- **Home head**: "Topplistan" at 1.75rem with the current term and number of people beside it, and the Ny profil button on the right in edit mode.
- **Podium**: flat steps in medal colors with the place number on them, first in the middle (112/80/60px, phone 88/64/48px). Above each step: the person's initials in a circle ringed in the medal color, the name, hp and odds. The whole place is one link to the profile. With fewer than three people only those steps show.
- **Table** (place 4 and down): plain rows with hairlines. Rank number, name with form and the gap to the plan in one muted line, hp with a thin five-year bar, odds.
- **Bars**: one segment per study year, cyan for earned hp, light cyan for the gap to the plan, an ink tick for the plan.
- **Buttons**: primary is cyan with black text; secondary has a line border on `--surface`; quiet is accent text without a border.
- **Profile and exam pages**: a plain head with a thin line under it, then the content.

## Motion

Plays when a page is opened (`#app.animate`), not on every edit, and stays short:

- Podium steps grow from the floor, bronze, silver, then gold, 100ms apart, and the names fade in after them.
- hp numbers count up from 0 (`data-count`, `countUp()` in `js/app.js`).
- Progress bars fill from the left.

`prefers-reduced-motion: reduce` turns all of it off and shows the final state.

## Icons and imagery

The square cyan logo in `icon.svg` and a few inline SVG and CSS shapes (theme toggle, chevrons, ticks). No photos and no emoji; the form badge arrows are text.
