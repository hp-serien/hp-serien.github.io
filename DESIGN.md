# HP-serien design

HP-serien is a league for a group of friends. The home page works like a landing page: a big title, the top three on a gold, silver and bronze podium, then the rest of the table. The rest of the site is calm and light: ink on paper, thin lines, LiU cyan for progress and actions. Medal colors appear only on the podium.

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
| `--liu` | `#00b9e7` | `#00b9e7` | Brand: filled bars, primary buttons, active tab, podium glow |
| `--on-liu` | `#000000` | `#000000` | Text on cyan |
| `--accent` | `#006f8c` | `#5fd4f2` | Links, kicker, quiet buttons (4.5:1 on `--bg`) |
| `--soft` | `#dff4fa` | `#10313c` | Light cyan fill: good badge, hover on quiet buttons |
| `--gap` | `#a9e6f6` | `#17566a` | Bar segment between earned hp and the plan |
| `--good` | `#006f8c` | `#5fd4f2` | Passed results |
| `--bad` / `--bad-soft` | `#b3261e` / `#fcebe9` | `#ff9c92` / `#45201d` | Failed results, falling form, delete |
| `--gold` / `--gold-hi` | `#e2ae2c` / `#f8df86` | `#c99a2a` / `#ebc75c` | First place: medal and podium step |
| `--silver` / `--silver-hi` | `#aeb9c2` / `#e6ebef` | `#8f9ba5` / `#c8d0d6` | Second place |
| `--bronze` / `--bronze-hi` | `#c47d43` / `#ecbb92` | `#a96b39` / `#d39a69` | Third place |
| `--board` | `#0b1215` | `#141b1f` | Toast background |
| `--g-U` … `--g-5` | grey to deep cyan | | Grade distribution bars |

Text on medals is black. The medal steps use a short vertical gradient from the `-hi` value to the base to read as metal; nothing else uses gradients except the faint cyan glow behind the podium.

## Typography

- **Display** (`--display`): Bahnschrift on Windows, DIN on Apple, Roboto Condensed on Android, semi-condensed and bold. Used for headings, names on the podium, hp and odds numbers. Numbers use tabular figures.
- **Text** (`--text`): Segoe UI Variable / system-ui, 16px, line height 1.5.
- No web fonts: the CSP allows only the site's own files.

Scale (rem): 0.8 labels · 0.875 small · 1 body · 1.125 lede and row names · 1.25 section titles · 1.5–1.7 podium numbers and names · 2.75 summary figures · clamp(2.5, 7vw, 4) page h1 · clamp(3.25, 11vw, 6.5) home title.
Uppercase only for the small kicker, summary labels, badges and the medal names on the steps.

## Spacing and layout

4px base: 4, 8, 12, 16, 24, 32, 48, 64. Content width 1040px with 20px side padding; the podium is at most 780px and centered. Below 900px the table rows stack; below 760px the podium and hero shrink.

## Shape and depth

Radius `--r` 6px on buttons, inputs, badges and dialogs; 10px on podium steps and table rows; circles for medals, rank numbers and the theme button. Bars are square. Shadows only on medals (a colored glow) and dialogs. Focus ring: 2px `--accent` outline, 2px offset.

## Components

- **Header**: on the page background, logo left, tabs with a cyan underline for the active one, theme button right.
- **Hero** (home): kicker with live facts (people in the series, current term), the title, a one-sentence lede, and the Ny profil button in edit mode.
- **Podium**: three steps, first in the middle and tallest (210/156/116px, phone 150/110/80px). On each: a medal with the place, the name, hp and odds. The whole place is one link to the profile. With fewer than three people only those steps show.
- **Table** ("Resten av serien"): place 4 and down. Rank in a circle, name with the gap to the plan, hp with the five-year bar, form badge and result dots, odds.
- **Bars**: one segment per study year, cyan for earned hp, light cyan for the gap to the plan, an ink tick for the plan.
- **Buttons**: primary is cyan with black text; secondary has a line border on `--surface`; quiet is accent text without a border.
- **Profile and exam pages**: a plain head with a thin line under it, then the content.

## Motion

Plays when a page is opened (`#app.animate`), not on every edit:

- Hero text rises in.
- Podium steps grow from the floor: bronze, silver, then gold, 150ms apart; names and numbers fade up after each step.
- One light sweep crosses the gold step, and the gold medal pulses twice.
- hp numbers count up from 0 (`data-count`, `countUp()` in `js/app.js`).
- Progress bars fill from the left; table rows fade up one after another.

`prefers-reduced-motion: reduce` turns all of it off and shows the final state.

## Icons and imagery

The square cyan logo in `icon.svg` and a few inline SVG and CSS shapes (theme toggle, chevrons, ticks, medals). No photos and no emoji; the form badge arrows are text.
