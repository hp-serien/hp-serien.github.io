# HP-serien design

HP-serien is a league table for a group of friends. The design borrows from sports standings and TV score graphics: a dark scoreboard band at the top, big condensed numbers, ranks in boxes and thin rules between rows. LiU cyan is the one brand color. Everything else is ink, paper and lines.

All values live as CSS variables in `css/style.css`. Use the names, never raw values.

## Color

Each token has a light and a dark value (`light-dark()`). The theme toggle sets `data-theme` on `<html>`; without it the system setting decides.

| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `#f4f5f3` | `#0b0f11` | Page background |
| `--surface` | `#ffffff` | `#141a1d` | Rows on hover, inputs, dialogs, module lists |
| `--ink` | `#0b1215` | `#edf1f2` | Text, strong rules |
| `--muted` | `#566269` | `#9aa7ad` | Secondary text, labels |
| `--line` | `#dbe0e1` | `#253035` | Borders and empty bars |
| `--board` | `#0b1215` | `#141b1f` | Scoreboard band (header and page head) |
| `--on-board` | `#ffffff` | `#ffffff` | Text on the band |
| `--on-board-muted` | `#a6b4ba` | `#a6b4ba` | Secondary text on the band |
| `--liu` | `#00b9e7` | `#00b9e7` | Brand: filled bars, rank 1, primary buttons, active tab |
| `--on-liu` | `#000000` | `#000000` | Text on cyan |
| `--accent` | `#006f8c` | `#5fd4f2` | Links and quiet buttons (4.5:1 on `--bg`) |
| `--soft` | `#dff4fa` | `#10313c` | Light cyan fill: good badge, hover on quiet buttons |
| `--gap` | `#a9e6f6` | `#17566a` | Bar segment between earned hp and the plan |
| `--good` | `#006f8c` | `#5fd4f2` | Passed results |
| `--bad` / `--bad-soft` | `#b3261e` / `#fcebe9` | `#ff9c92` / `#45201d` | Failed results, falling form, delete |
| `--g-U` … `--g-5` | grey to deep cyan | | Grade distribution bars |

No gradients, no glass, no extra accent color.

## Typography

- **Display** (`--display`): Bahnschrift on Windows, DIN on Apple, Roboto Condensed on Android, condensed and semibold. Used for headings, ranks, hp and odds numbers, term headings and column labels. Numbers use tabular figures.
- **Text** (`--text`): Segoe UI Variable / system-ui, 16px, line height 1.5.
- No web fonts: the CSP allows only the site's own files and the page should load at once.

Scale (rem): 0.75 labels · 0.875 small · 1 body · 1.125 row names · 1.375 h2 · 1.75 numbers · 2.75 summary figures · clamp(2.5, 7vw, 4.25) h1.
Labels are display, uppercase, `letter-spacing: .08em`.

## Spacing and layout

4px base: 4, 8, 12, 16, 24, 32, 48, 64. Content width 1040px with 20px side padding. Sections are 48px apart; rows are 20px tall padding.

## Shape and depth

Radius `--r` 3px on buttons, inputs, badges and dialogs; bars and the board are square. No shadows except the dialog's. Focus ring: 2px `--accent` outline, 2px offset (cyan on the board).

## Components

- **Board**: the header and the page head form one dark full-width band. The head ends with a 4px cyan rule. The title is display uppercase.
- **Nav**: tabs on the board; the active one has a cyan underline.
- **Standings**: column labels above the list; each row has the rank in a 36px box (rank 1 filled cyan), name, hp with the five-year bar, form and odds.
- **Bars**: square, one segment per study year, cyan for earned hp, light cyan for the gap to the plan, an ink tick for the plan.
- **Buttons**: primary is cyan with black text; secondary has a line border on `--surface`; quiet is accent text without a border. Disabled is 55% opacity.
- **Badges**: small uppercase display text on `--soft`, red on `--bad-soft` when form is falling.
- **Result dots**: 18px circles, cyan for passed, red for failed, outlined for skipped.
- **Terms**: display heading with a 2px ink rule (cyan when the term is cleared), course rows separated by lines.
- **Dialogs**: `--surface`, 3px radius, one shadow, dim backdrop.

## Icons and imagery

The square cyan logo in `icon.svg` and a few inline SVG and CSS shapes (theme toggle, chevrons, ticks). No photos, no emoji as decoration (the form badge arrows are text).
