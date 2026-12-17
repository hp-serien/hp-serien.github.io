# HP Leaderboard design

HP Leaderboard (the repo is still called HP-serien) is a league for a group of friends. The home page reads like a game leaderboard: a centered uppercase title with the term and a countdown, a row of tabs, the top three on a gold, silver and bronze podium, then everyone in one boxed table with their points. The second tab, Shame board, pins the three furthest behind the plan to a cork board. The site is calm and light: ink on paper, thin lines, LiU cyan for progress and actions. Medal colors appear only on the podium. Decoration stays on the podium: metallic steps, a shine on gold and a glowing gold medal. Everything else is flat.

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
| `--gold` / `--gold-hi` | `#e2ae2c` / `#f8df86` | `#c99a2a` / `#ebc75c` | First place: medal, podium step, avatar in the table, countdown pill |
| `--silver` / `--silver-hi` | `#aeb9c2` / `#e6ebef` | `#8f9ba5` / `#c8d0d6` | Second place |
| `--bronze` / `--bronze-hi` | `#c47d43` / `#ecbb92` | `#a96b39` / `#d39a69` | Third place |
| `--board` | `#0b1215` | `#141b1f` | Toast background |
| `--g-U` … `--g-5` | grey to deep cyan | | Grade distribution bars |

Text on medal colors is black. The podium steps and medals use a short gradient from the `-hi` value to the base to read as metal.

## Typography

- **Display** (`--display`): Bahnschrift on Windows, DIN on Apple, Roboto Condensed on Android, semi-condensed and bold. Used for headings, names on the podium, hp and odds numbers. Numbers use tabular figures.
- **Text** (`--text`): Segoe UI Variable / system-ui, 16px, line height 1.5.
- No web fonts: the CSP allows only the site's own files.

Scale (rem): 0.72 table labels · 0.8 small and tabs · 1 body and row names · 1.1 table numbers · 1.3–1.7 podium names · 1.5 podium hp · 2.75 summary figures · clamp(2.25, 6vw, 3.5) home title · clamp(2.5, 7vw, 4) profile and exam page h1.
Uppercase for the home title, tabs, table column labels, summary labels, badges and the medal names on the steps.

## Spacing and layout

4px base: 4, 8, 12, 16, 24, 32, 48, 64. Content width 1040px with 20px side padding. The podium is at most 780px and centered; the table uses the full width. Below 760px the podium shrinks.

## Shape and depth

Radius `--r` 6px on buttons, inputs, badges and dialogs; 10px on the tab group and podium step tops; 12px on the table box; circles for avatars, medals and the theme button. Bars are square. Shadows only on medals (a colored glow) and dialogs. Focus ring: 2px `--accent` outline, 2px offset.

## Components

- **Header**: on the page background, logo left, tabs with a cyan underline for the active one, theme button right.
- **Home head**: centered. "HP Leaderboard" in uppercase display type; under it the term, number of people and a gold pill with days until the term ends (the last exam date of the term from `dueDate`); then the tabs, and Ny profil beside them in edit mode.
- **Tabs**: Global, Shame board, Weekly, All-time in a segmented control. Global and Shame board work; Weekly and All-time are disabled placeholders with the tooltip "Kommer snart". A marker slides under the chosen tab (`placeIndicator()` in `js/app.js`) and turns red on Shame board.
- **Podium**: three metallic steps, first in the middle and tallest (210/156/116px, phone 150/110/80px), the medal name in small caps on each. Above each step: a round medal with the place, the name, hp out of the plan so far (`120 / 128 hp`) and odds. The whole place links to the profile. With fewer than three people only those steps show.
- **Table** (everyone): one box on `--surface` with a header row (#, Namn, Poäng av N hp), hairlines between rows and a cyan-tinted hover. Each row: rank, avatar with initials (medal color for the top three), name, and hp out of what the plan says you should have by now (`progress().expected`), not out of the 300 hp for the degree.
- **Shame board**: a cork board (`--cork`, wooden `--frame`) with the three people furthest behind the plan as paper notes in yellow, pink and blue, each slightly rotated and held by a red pin. A note has a red stamp (Efterlyst, Saknas, Varning), the name in a handwriting font (Segoe Print, Bradley Hand, Marker Felt), the overall place, hp out of the plan, how far behind, form and odds. Text on the notes is always dark, in both themes. A note straightens and lifts on hover and links to the profile.
- **Bars**: one segment per study year, cyan for earned hp, light cyan for the gap to the plan, an ink tick for the plan.
- **Buttons**: primary is cyan with black text; secondary has a line border on `--surface`; quiet is accent text without a border.
- **Profile and exam pages**: a plain head with a thin line under it, then the content.

## Motion

Plays when a page is opened (`#app.animate`), not on every edit:

- The title, subtitle and tabs fade up when the page opens, not on tab switches (`#app.arrive`).
- Switching tabs: the marker slides to the new tab with a slight overshoot, and the new content slides in from the side of the tab you moved toward.
- Podium steps grow from the floor, bronze, silver, then gold, 150ms apart; names and numbers fade up after each step. One light sweep crosses the gold step and the gold medal glows twice.
- hp numbers count up from 0 (`countUp()` in `js/app.js`).
- The table fades in after the podium and its rows follow 50ms apart.
- Shame board: the notes drop onto the board one by one and settle at their angle, then the pins pop in and the stamps thump down.
- Progress bars on the profile fill from the left.

`prefers-reduced-motion: reduce` turns all of it off and shows the final state.

## Icons and imagery

The square cyan logo in `icon.svg` and a few inline SVG and CSS shapes (theme toggle, chevrons, ticks). No photos and no emoji; the form badge arrows are text.
