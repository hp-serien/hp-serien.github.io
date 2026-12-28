# HP Leaderboard design

HP Leaderboard (the repo is still called HP-serien) is a league for a group of friends. The home page reads like a game leaderboard: a centered title, HP Leaderboard (the header shows only the logo icon, so the name is not repeated), with the term and a countdown under it, a row of tabs, the top three on a gold, silver and bronze podium, then everyone in one boxed table with their points. Two more tabs show predictions and fun facts as cards with one big number each. The site is calm and light: ink on paper, thin lines, LiU cyan for progress and actions. Medal colors appear only on the podium. Decoration stays on the podium: metallic steps and metal medals, a soft light from above behind the title and podium, and the planet's horizon as the podium's floor. Everything else is flat, and nothing glows.

All values live as CSS variables in `css/style.css`. Use the names, never raw values.

## Color

Each token has a light and a dark value (`light-dark()`). The dark neutrals are plain grays with no blue tint, so color comes only from the medals and LiU blue. The theme toggle sets `data-theme` on `<html>`; without it the system setting decides.

| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `#f4f5f3` | `#0d0d0e` | Page background |
| `--surface` | `#ffffff` | `#171718` | Row hover, inputs, dialogs, module lists, rank circles |
| `--ink` | `#0b1215` | `#efefef` | Text, term rules |
| `--muted` | `#566269` | `#a3a3a6` | Secondary text, labels, borders of fields and checkboxes (3:1) |
| `--line` | `#dbe0e1` | `#2c2c2e` | Borders, dividers, empty bars |
| `--liu` | `#00b9e7` | `#00b9e7` | Brand: filled bars, primary buttons, active tab |
| `--on-liu` | `#000000` | `#000000` | Text on cyan |
| `--accent` | `#006f8c` | `#5fd4f2` | Links, quiet buttons (4.5:1 on `--bg`) |
| `--soft` | `#dff4fa` | `#10313c` | Light cyan fill: good badge, hover on quiet buttons |
| `--gap` | `#a9e6f6` | `#17566a` | Bar segment between earned hp and the plan |
| `--good` | `#006f8c` | `#5fd4f2` | Passed results |
| `--bad` / `--bad-soft` | `#b3261e` / `#fcebe9` | `#ff9c92` / `#45201d` | Failed results, falling form, delete |
| `--gold` / `--gold-hi` | `#e2ae2c` / `#f8df86` | `#c99a2a` / `#ebc75c` | First place: medal, podium step, avatar in the table |
| `--silver` / `--silver-hi` | `#aeb9c2` / `#e6ebef` | `#8f9ba5` / `#c8d0d6` | Second place |
| `--bronze` / `--bronze-hi` | `#c47d43` / `#ecbb92` | `#a96b39` / `#d39a69` | Third place |
| `--board` | `#0b1215` | `#141b1f` | Toast background |
| `--g-U` … `--g-5` | grey to deep cyan | | Grade distribution bars |

Text on medal colors is black. The podium steps and medals use a short gradient from the `-hi` value to the base to read as metal.

## Typography

- **Display** (`--display`): Chakra Petch, weight 600 (500 also loaded), with Bahnschrift as fallback. Angular like a scoreboard. Used for headings, names on the podium, hp and odds numbers (`--num`). Numbers use tabular figures.
- **Text** (`--text`): Segoe UI Variable / system-ui, 16px, line height 1.5.
- Chakra Petch is self-hosted in `fonts/` (woff2, Latin subset, about 8 kB per weight, OFL licence in `fonts/OFL.txt`), since the CSP allows only the site's own files. Sizes that depend on the font (podium names, the starfield) are measured again once `document.fonts.ready` resolves.

Scale (rem): 0.75 smallest (phones) · 0.78 feed dates and notes · 0.8 small and tabs · 1 body and row names · 1.1 table numbers · 1.3–1.7 podium names · 1.75 podium hp (2.25 for first place) · 2.75 summary figures · clamp(2.25, 6vw, 3.5) home title · clamp(2.5, 7vw, 4) profile and exam page h1.
The interface is in English; course and programme names come from LiU in Swedish and stay as they are. Numbers and dates use `en-GB` (7.5 hp, 26 Oct), and percentages have no space (91%). The unit stays hp, since the site is named after it. A person with 0 hp shows "No results yet" instead, since that almost always means their certificates are not imported yet. Under each podium name the odds read "91% chance to graduate in 5 years", shortened to "to graduate on time" on phones so it fits on two lines.

Sentence case everywhere: no uppercase labels and no wide letter spacing. Weights 400–600, and hierarchy comes from size and color.

## Spacing and layout

4px base: 4, 8, 12, 16, 24, 32, 48, 64. Content width 1040px with 20px side padding. The podium is at most 780px and centered; the table uses the full width. Below 760px the podium shrinks. Click areas are at least 24px, and tabs and card links 44px on touch screens (`pointer: coarse`). Large vertical spacing, the podium, its medals and the home title also follow the window height through `--u`, a "pixel" that is 1px from 900px height and shrinks to 0.4px in low windows, so the podium and places 4–6 fit on the first screen. Write such sizes as `calc(40 * var(--u))`. Phones keep `--u` at 1px.

## Shape and depth

Radius `--r` 6px on buttons, inputs, badges and dialogs; 10px on the tab group and podium step tops; 12px on the table box; circles for avatars, medals and the theme button. Bars are square. Shadows only on medals (a small neutral shadow) and on dialogs. The podium stands on a planet's horizon instead of a floor (see Planet). Focus ring: 2px `--accent` outline, 2px offset.

## Components

- **Header**: no bar. A three-column grid straight on the starfield: the logo icon in the left corner, the theme button mirroring it in the right corner, and the links centered between them. The active link has a short 16px cyan line under it (not a dot, which reads as a notification). In edit mode the publish controls get their own centered row below.
- **Home head**: centered. HP Leaderboard as the title; under it the term number and name (`Term 5 of 10, Autumn 2026`), number of people and the days until the term ends (the last exam date of the term from `dueDate`); then the tabs, and New profile beside them in edit mode.
- **Tabs**: Ranking, Predictions and Fun facts in a segmented control. A marker slides under the chosen tab (`placeIndicator()` in `js/app.js`).
- **Starfield** (`#art`, `paintSky()`): seeded stars without lines between them (lines read as a stock particle network), a few bright stars with a halo, a slow shooting star and colorless haze patches that only show on dark. It covers the whole page height but only outside the list edges, fading out over the last 64px, so the center column stays clean, and the corners with the logo and theme button are kept free of stars. The stars twinkle in three groups rather than one by one, because every animated star becomes its own compositor layer and about a hundred of them made scrolling sluggish. The stars and haze pause while the page opens and scrolls (`restSky()`, class `sky-awake`) and move again after two calm seconds, so they never compete with the opening and planet animations. With reduced motion it stays but does not move. In light mode it is day, so there are no stars. Instead faint gold sun rays (`#rays`) fan out from the sun behind the podium over the whole home page (not the other pages, which have no sun): two `repeating-conic-gradient` patterns with different spacing overlap so the rays vary in width and strength, softened with a 5px blur, over a warm glow at the sun. A mask fades them in above the sun's edge and out toward the top, and dims them behind the title and podium. Stars on a light background read as a pattern laid over the page rather than part of the scene.
- **Overview** (`overview()`): below the planet, instead of a lone table. The table stands narrow on the left (5 of 12 columns), and on the right one fun fact and one forecast ("First to graduate") side by side, each with a link to its full tab, above the latest four exam results (`feedItem()`), one per line. The results card stretches so the right side ends level with the table. On narrow screens everything stacks. This replaced the scrolling margin belts: their content was good but sat in the wrong place, as moving text in the corner of the eye and hidden on mobile. The margins now hold only the starfield.
- **Planet** (`.haze`, `.globe`, `placePlanet()`): the podium stands on the horizon of a dark planet. Along the edge runs a thin aqua line, with an ultramarine haze above it and a fainter aqua band of noctilucent clouds above that. Nothing in the planet loops: an animated mask is repainted every frame and made the page stutter. The cover and table move only with `translate` and `opacity`, so the GPU can move them without repainting. The light is strongest in the middle, as if the sun is just below the horizon behind the podium. It is drawn with radial gradients around a center far below; the radius is chosen from the podium width so the curve is at most 30px below the outer step corners. The haze sits behind the podium and the planet in front of the step feet, so the steps stand just beyond the horizon. The planet has two layers. The floor (`.globe` in `.arena`) always stays as the podium's base and fades out about 360px below the horizon, so it shows as a backdrop behind the top of the table. The cover (`.globe.cover`) is a whole planet over the table on opening, without its own rim and ending 2px inside the floor's edge, so the horizon line never doubles; on it stand places 4–6 as a low "ground" row (a neutral rank chip, name and hp; small pillars under each step on mobile), so the whole group of six is visible on the first screen, and below them "Overview" with a chevron. The ground row is a picture of the table: it is `aria-hidden` and not clickable, the links and screen reader text are in the table. The row sits 56px below the horizon in both modes, clear of the bright edge, and the rank chips are thin rings without a fill. Its grays take the color of the body they stand on: warm brown on the sun, soft blue on the planet. In light mode the sun's orange edge is a narrow band, so the row stands on the pale gold inside it. As soon as you start scrolling (class `sunk`), the cover fades while the ground row on it slides down 56px (the cover itself stays put, since a sliding edge showed up as a second horizon), the haze dims a little and the table lifts forward out of the planet (48px up and fades in); back at the top it all returns. These are timed transitions triggered by scroll, not tied to the scroll position, because a mouse wheel moves the page in jumps of a few hundred pixels and a horizon that followed exactly jumped with it. The pace follows the scroll speed: 0.65 times the CSS timing up to 1 px/ms, so a calm scroll gets a slow reveal, then gradually faster, at most 1.8 times at 5 px/ms, because otherwise, on a fast scroll, you reach the table before it has faded in and see an empty surface. Where the page barely scrolls, or with reduced motion, there is no cover: only the floor and the table. In light mode the circle is a sun instead: washed-out, almost white inside, deepening through pale gold to orange at the edge in a long, soft fade (limb darkening, as on the real sun), with a wide warm corona above it. In dark mode the body is evenly dark under the ultramarine and aqua.
- **Podium**: three metallic steps, first in the middle and tallest (168/116/76px, phone 132/92/60px), with no text on them. Each step goes from the light `-hi` tone at the top through the medal color to a toned-down foot (`--foot`: toward black in dark mode, toward white in light), with a thin light top edge. The shade is a circle around the planet's center (`--mid-x`, `--R`), so it follows the horizon and is equally deep on all three steps; a straight gradient looked stronger on the lower ones. The metal is strongest at the top so the names and numbers outweigh the blocks. Above each step: a round medal with the place, the name, hp and odds. The plan so far is the same for everyone, so it stands once under the title (`Plan 128 hp`) instead of beside every name. The whole place links to the profile. With fewer than three people only those steps show.
- **Table** (everyone): one box on `--surface` with a header row (#, Namn, Poäng av N hp), hairlines between rows and a cyan-tinted hover. Each row: rank, avatar with initials (medal color for the top three), name, and hp. The header says what the plan expects by now (`progress().expected`), so the rows do not repeat it; it is not out of the 300 hp for the degree.
- **Fact card** (`.fact`): surface card with the table's border and radius. A big number in `--display` and `--ink`, a small sentence-case label in `--muted`, one or two sentences, and a link to the person when the fact is about someone. Three in a row on Predictions, an auto-filling grid on Fun facts, one column on phones.
- **Predictions**: three fact cards (first to graduate, biggest climber or furthest from graduating, highest pace), then the table sorted by predicted hp at the end of the term. The rank cell shows the move from today's place in `--good` or `--bad`; under the name sits the pace in hp per term with a trend arrow and the form in words (one arrow per row, so it has one meaning). The model is `predict()` in `js/model.js`.
- **Fun facts**: fact cards from `js/facts.js`. Each rule returns a fact only when the data supports it, so the tab grows as results are filled in. Program-wide facts from the grade statistics always show.
- **Empty profile**: no results means unknown, not behind. The table and the profile both say "No results yet", and the bar shows only the plan.
- **Bars**: one segment per study year, cyan for earned hp, light cyan for the gap to the plan, an ink tick for the plan.
- **Buttons**: primary is cyan with black text; secondary has a line border on `--surface`; quiet is accent text without a border.
- **Lock page** (`viewLocked()`): the first thing a new visitor sees, so it is the same scene as the home page: the title, one sentence about the site, the password field with its button beside it, and an empty podium (medals and steps, no names) on the horizon. The planet fills the rest of the screen.
- **Profile and exam pages**: a plain head with a thin line under it, then the content. Each course row on Exam stats shows the grade distribution of all sittings together, so courses can be compared without opening them.

## Motion

Plays when a page is opened (`#app.animate`), not on every edit:

- The title, subtitle and tabs fade up 6px, 60ms apart, when the page opens, not on tab switches (`#app.arrive`).
- The light behind the title turns on at the same time: it fades in and spreads down from the top over 1.4s. It starts above the top of the page, so it has no straight edge under the header.
- Switching page: the short line under the active header link stretches over to the new link and contracts there, the leading edge first and the trailing edge after, over 600ms (`placeNavMark()`, `translate` and `scaleX` only).
- Switching theme: the new theme grows out from the theme button in a circle over 700ms (View Transitions with a `clip-path` on `::view-transition-new(root)`, `js/theme.js`). The animation keeps its end state (`fill: forwards`), otherwise the page flashes the old theme for a frame when it ends. Without View Transitions or with reduced motion the theme changes at once.
- Switching tabs: the marker slides to the new tab, and the new content slides 12px in from the side of the tab you moved toward.
- The planet glides up 32px, its edge lights in the middle and spreads outward (`clip-path`), and the haze and clouds fade in. Then the podium steps rise out from behind the horizon, bronze, silver, then gold, 80ms apart; names and numbers fade up as each step finishes. Where the planet stays still, the steps are uncovered from the bottom up with `clip-path` instead.
- hp numbers count up from 0 over 900ms, in step with the podium (`countUp()` in `js/app.js`).
- The table fades in as one block after the podium (on Ranking it rises from behind the planet as you scroll). Rows below the fold reveal as you scroll to them (`animation-timeline: view()`).
- Fact cards fade up one by one, 40ms apart; the prediction table follows.
- Progress bars on the profile fill from the left.

One easing curve everywhere, `--ease` (`cubic-bezier(.22, 1, .36, 1)`): 160ms for hover and tabs, 300–700ms for things that enter, and the whole page has arrived in about a second. Nothing bounces or loops.

`prefers-reduced-motion: reduce` turns all of it off and shows the final state.

## Icons and imagery

The square cyan logo in `icon.svg` and a few inline SVG and CSS shapes (theme toggle, chevrons, ticks). No photos and no emoji; the form badge arrows are text.
