# HP-serien design

HP-serien is a league for a group of friends. The home page opens straight on the standings, tidy like a stock list: a one-line title, the top three as cards standing on gold, silver and bronze steps, then everyone in one boxed table with curves and green or red change pills. The site is calm and light: ink on paper, thin lines, LiU cyan for progress and actions. Medal colors appear only on the podium. No decoration for its own sake: no glows, shines, gradients or oversized headings.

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
| `--liu` | `#00b9e7` | `#00b9e7` | Brand: filled bars, hp curves, primary buttons, active tab |
| `--on-liu` | `#000000` | `#000000` | Text on cyan |
| `--accent` | `#006f8c` | `#5fd4f2` | Links, quiet buttons (4.5:1 on `--bg`) |
| `--soft` | `#dff4fa` | `#10313c` | Light cyan fill: good badge, hover on quiet buttons |
| `--gap` | `#a9e6f6` | `#17566a` | Bar segment between earned hp and the plan |
| `--good` | `#006f8c` | `#5fd4f2` | Passed results |
| `--bad` / `--bad-soft` | `#b3261e` / `#fcebe9` | `#ff9c92` / `#45201d` | Failed results, falling form, behind the plan, delete |
| `--gold` | `#e2ae2c` | `#c99a2a` | First place: avatar ring and podium step |
| `--silver` | `#aeb9c2` | `#8f9ba5` | Second place |
| `--bronze` | `#c47d43` | `#a96b39` | Third place |
| `--up` / `--up-soft` | `#0b7a3e` / `#e1f4e8` | `#4ade80` / `#11301e` | Ahead of the plan (change pill) |
| `--board` | `#0b1215` | `#141b1f` | Toast background |
| `--g-U` … `--g-5` | grey to deep cyan | | Grade distribution bars |

Text on medal colors is black. All fills are flat; the only tinted area is the 12% cyan under each hp curve.

## Typography

- **Display** (`--display`): Bahnschrift on Windows, DIN on Apple, Roboto Condensed on Android, semi-condensed and bold. Used for headings, names on the podium, hp and odds numbers. Numbers use tabular figures.
- **Text** (`--text`): Segoe UI Variable / system-ui, 16px, line height 1.5.
- No web fonts: the CSP allows only the site's own files.

Scale (rem): 0.72 table labels · 0.8 small · 1 body and row names · 1.1 table numbers · 2–2.4 podium hp · 1.75 home title · 2.75 summary figures · clamp(2.5, 7vw, 4) profile and exam page h1.
Uppercase only for table column labels, summary labels and badges.

## Spacing and layout

4px base: 4, 8, 12, 16, 24, 32, 48, 64. Content width 1040px with 20px side padding; the podium and the table use the full width. Below 900px the table drops the curves and column labels; below 560px it also drops the odds. Below 760px the podium cards show only medal, name, hp and odds.

## Shape and depth

Radius `--r` 6px on buttons, inputs, badges, pills and dialogs; 12px on the table box and the tops of podium cards; circles for avatars, medals and the theme button. Bars are square. The only shadow is the dialog's. Focus ring: 2px `--accent` outline, 2px offset.

## Components

- **Header**: on the page background, logo left, tabs with a cyan underline for the active one, theme button right.
- **Home head**: "Topplistan" at 1.75rem with the current term and number of people beside it, and the Ny profil button on the right in edit mode.
- **Podium**: three cards, first in the middle, each standing on a flat step in its medal color (40/24/12px, phone 28/16/8px). A card has a 3px medal-colored top edge, the medal number and name, the change pill, the person's name, hp in large numbers, the hp curve and the five-year odds. The whole card links to the profile and lifts 2px on hover. With fewer than three people only those cards show.
- **Table** (everyone): one box on `--surface` with a header row of uppercase labels (#, Namn, Kurva, Poäng, Mot plan, Fem år), hairlines between rows and a cyan-tinted hover. Each row: rank, avatar with initials (medal color for the top three), name with form, hp curve, hp, change pill, odds. A note at the bottom explains the curve.
- **hp curve**: SVG sparkline of hp gathered per term (`hpByTerm` in `js/model.js`) in cyan with a light fill and an end dot, and the plan (30 hp per term) as a dashed grey line.
- **Change pill**: hp ahead of or behind the plan, `+8 hp` green or `−52 hp` red, `± 0` grey.
- **Bars**: one segment per study year, cyan for earned hp, light cyan for the gap to the plan, an ink tick for the plan.
- **Buttons**: primary is cyan with black text; secondary has a line border on `--surface`; quiet is accent text without a border.
- **Profile and exam pages**: a plain head with a thin line under it, then the content.

## Motion

Plays when a page is opened (`#app.animate`), not on every edit:

- The podium steps grow, then the cards rise into place, bronze, silver, then gold, 120ms apart.
- hp curves draw themselves from left to right, then their fill and end dot fade in.
- The change pills on the cards pop in; hp numbers count up from 0 (`countUp()` in `js/app.js`).
- The table fades in and its rows follow one after another, 50ms apart.
- Progress bars on the profile fill from the left.

`prefers-reduced-motion: reduce` turns all of it off and shows the final state.

## Icons and imagery

The square cyan logo in `icon.svg` and a few inline SVG and CSS shapes (theme toggle, chevrons, ticks, hp curves). No photos and no emoji; the form badge arrows are text.
