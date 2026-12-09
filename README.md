# ATUS Explorer

The Social Ecology Lab's interactive dashboard for the American Time Use Survey, 2003-2025. Stata turns
the analysis files into aggregate CSVs, and a static Quarto site draws them in the browser with plain
JavaScript (no outside libraries). The look and structure follow the UMIS Malaria Explorer, and the
Plain/Technical switch comes from the NSDUH dashboard.

## Rebuild

1. Run the project pipeline first (00 → 01 → 02 → 05 → 04), plus `12_lpa.do fit` and `14_lpa_who.do compute`
   for the Kinds of Days page and `01b_ingest_wb.do` for the feelings data.
2. From `code/`, in PowerShell:

```powershell
& "C:\Program Files\Stata19\StataMP-64.exe" /e do 15_dashboard_data.do
```

   This writes every CSV in `site/assets/data/` (about 5.6 MB) and takes a few minutes. The log is
   `code/15_dashboard_data.log`.
   Then run `15b_dashboard_sleep.do` the same way (about a minute): bedtime and wake-up times by kind of day
   (`lpa_sleep.csv`, `lpa_sleep_dist.csv`), using the sleep-block definitions of `09_sleep_explain.do`.
   And `15c_dashboard_rhythm_cells.do` (about a minute): quarter-hour activity shares for 374 fine cells
   (age band × sex × race and Hispanic origin × school enrollment × type of day) for the Daily rhythm
   profile builder (`rcell.csv`, `rcell_slots.csv`, about 2.5 MB). The browser adds cells weighted by `sw`.
   And `15d_dashboard_about.do` (seconds; needs 05): the BLS Table 1 comparison for the About page (`validation.csv`).
   And `15e_dashboard_wellbeing.do` (about 3 minutes; needs 16 and the 12 fit): the Well-being page files
   (`wb_est.csv`, `wb_chg.csv`, `wb_kind.csv`, `wb_cells.csv`).
   And `15f_dashboard_perfect_life.do` (about a minute; needs 16): Build your best day files (`pl_*.csv`).
3. Render:

```powershell
& "C:/Program Files/RStudio/resources/app/bin/quarto/bin/quarto.exe" render Dashboard/site
```

## View

The pages load CSV with `fetch`, so they need a web server and will not work from `file://`.

```powershell
& "C:/Program Files/RStudio/resources/app/bin/quarto/bin/quarto.exe" preview Dashboard/site --port 4852 --no-render
```

(`.claude/launch.json` holds the same command as `atus-explorer`.) After a rebuild, restart the preview: it
serves `_site/`, not the source files.

## Pages

| Page | File | Shows |
|---|---|---|
| Overview | `index.qmd`, `overview.js` | Headline tiles, the average day 2003 vs 2025, largest changes |
| My day | `mine.qmd`, `mine.js`, `myday-common.js` | Students paint a typical weekday and Saturday in 8 big categories and give a few traits; kind of day from the LPA model. Section 4 "How days like yours felt" (added 2026-12-08): happy/stress/meaning for the top kind of day (`wb_kind.csv`) beside all days and the age group (`wb_est.csv` pd agegrp), and an hours-weighted average of activity ratings (`wb_est.csv` tb acat; free time, housework and travel pool their acat codes by rated-episode n). Descriptive, not a prediction. Saved in localStorage only (key `sel-atus-myday`) |
| Trends over time | `trends.qmd`, `trends.js` | 35 measures × 3 measure types × 15 group splits (age in 8 groups with 15-17 and 18-24 split; family income as quarters or as low/middle/high, `inc3`, added 2026-12-08), level or change since 2003 |
| Compare groups | `groups.qmd`, `groups.js` | Heat map of group differences from everyone (faded if within chance), A−B gap over time |
| Persona builder (turned off in `features.json` since 2026-12-08) | `persona.qmd`, `persona.js` | Race × sex × income quarter × region × age, three periods; two personas or persona vs everyone |
| Daily rhythm | `rhythm.qmd`, `rhythm.js` | Tempograms (share doing each activity every 15 minutes, 30-minute Gaussian smoothing only since 2026-12-08; legend above the charts with what each category includes; hovering either chart shows both groups' full activity mix at that quarter hour, the hovered band highlighted, and a cursor line in both charts) for two groups or years |
| States | `places.qmd`, `places.js` | Key takeaway above the map (state gap vs. a typical margin of error, how many states clearly differ; change view: how many changes exclude zero). Tile map, ranking with intervals, state profile, change after 2020 |
| Activities and feelings | `activities.qmd`, `activities.js` | Lexicon drill-down (tier 1-3) and Well-Being Module ratings |
| Kinds of Days | `days.qmd`, `days.js` | The K=9 latent profiles in plain language: by time use, by people and places (raw and adjusted), states, a "which day was yours?" quiz |
| Compare your day (My day menu) | `compare.qmd`, `compare.js`, `myday-common.js` | The My day diary beside "people like you" or any group: hours, timing (strip over tempogram), typicality, least typical stretches. Sends students to My day if no diary is saved |
| Well-being | `wellbeing.qmd`, `wellbeing.js` | One page-wide measure (7 feelings during activities, 5 life-level items) drives: glance tiles and computed insights (always shown), then five tabs (2026-12-08; `?tab=acts|context|groups|kinds|states`, only the open tab is drawn; old links with gdim/gper/pa open Groups, with adj open States; a tab hides when all its panels are switched off; each tab opens with a computed "Key takeaway" box, `S.takeaway()` in core.js): activity, company, place, hour; a two-profile builder (8 age groups, low/middle/high income); groups by period and change (age in 8 groups `age8`, income in 2021-dollar bands or low/middle/high `inc3`; old `gdim=agegrp` links open age8); the nine kinds of days; state map (as observed or adjusted), ranking, regions |
| Build your best day (turned off: `_bestday.qmd` is not rendered) | `_bestday.qmd`, `bestday.js` | Six feeling sliders within a points budget (20 points per SD from the national mean; budget = 75th percentile of real days, 55 points), optional circumstances (employment × children × age band); matched to the nearest clusters of real days, whose diaries give time per activity, days a week, hour-by-hour shape, day of week, company, places and characteristic transitions |
| Curriculum | `learn.qmd`, `learn.js` | Eleven modules for college students (8-11: well-being track for health-science students: measurement, geography with an Upper Midwest table, activities and places, income and education), with self-checks and tables computed from the data |
| Use cases (top-level menu) | `cases.qmd`, `cases.js` | Cards start folded (title, why, question; "Start" opens steps and answers; `#case-B2` opens and scrolls to one). Guided (B5, I7-I9, A5-A6 on well-being) investigations (beginner, intermediate, advanced) with deep links and computed answers; worksheet |
| About | `about.qmd`, `about.js` | Sources, methods, validation, measure definitions, codebook browser |

Menu (2026-12-08, after student testing): Overview · My day (Fill in my day, Compare your day) · Explore (Trends, Compare groups, Persona builder, Daily rhythm, States, Activities and feelings, The nine kinds of days) · Well-being · Use cases · Curriculum · About. `PAGES` in `core.js` sets the next/previous order.
Chart titles carry a unit (`<span class="unit">`). "How to read this chart" notes (`details.howto`, filled by `S.howto(id, html)` with a worked example from the current view) are on Daily rhythm, the Well-being activity chart, the Kinds of days hours chart and the States map. Use cases whose page is turned off are hidden too, and links to a turned-off page read as plain text.

`assets/js/core.js` holds shared helpers (CSV loading, charts, colors, profile and state lookups, URL state).
Every view stores its settings in the address, so "Copy link to this view" reproduces it.

## Data files (`site/assets/data/`)

| File | Contents |
|---|---|
| `measures.csv`, `dims.csv` | Measure definitions; group splits and their labels |
| `trends.csv` | Mean, % doing, SE for each measure × group × year (or period: 9000 all years, 9001 2003-19, 9002 2021-25) |
| `persona.csv` | Persona cells (n ≥ 30) with means, % doing, approximate SEs, profile mix |
| `rhythm.csv` | Share doing 12 activity groups in each 15-minute slot, by group |
| `lexicon.csv`, `feelings.csv` | Activity-code tables; Well-Being Module ratings |
| `lpa_*.csv` | Profile descriptions, trends, group mixes (raw and adjusted), states, model parameters for the quiz |
| `codebook_*.csv`, `response.csv` | Codebook for background variables; response rates by sample year |
| `validation.csv` | Our estimate beside each BLS published Table 1 value (from 05; rows with weight `tufnwgtp` are a sensitivity check and are not plotted) |
| `wb_est.csv`, `wb_chg.csv` | Well-Being Module estimates with SDR SEs (from 16 via 15e): `src` pd = person-day feelings, rs = respondent items, tb = time-based feelings; groups, periods (`pg_*` = period × group, level = period·100 + group), states, regions, activities (`ap` = activity·10 + period), company, place, hour (`hw` = clock hour·10 + weekend). Change = 2021 minus 2010-13 |
| `wb_kind.csv` | Each well-being measure by kind of day (posterior-weighted, SDR SEs, effective n). Feelings use the activity file with the person-day weight |
| `wb_cells.csv` | Profile-builder cells (sex × age × race × employment × children × income band): v, vy, vy2, vv, n per measure (weights in millions). Feelings: v = sum of a person's activity weights, so cells add up to the national value |
| `pl_meta.csv`, `pl_clus.csv`, `pl_hour.csv`, `pl_trans.csv`, `pl_pct.csv` | Build your best day (15f): budget, national means and SDs; 271 clusters (60+ people each, k-means within employment × children × age band) with mean feelings, life ladder, rested, day of week, minutes and % of days for 19 activity groups, company and place minutes; hourly shares (12 groups); moves between groups per 100 days (under 0.3 dropped). `pl_pct` (raw value to percentile) is not used by the page |

## Rules

- Only weighted aggregates leave Stata. No diary or person record enters `site/`.
- Weights: TUFNWGTP, TU20FWGT in 2020. SEs from the 160 SDR replicates; 2020 replicates from the pandemic file.
- Persona cells under 30 diaries are dropped; 30-99 are flagged. Persona SEs are approximate (SRS ÷ Kish n_eff × median design effect).
- Daily rhythm and Compare cells (`rcell*.csv`, from 15c): no cell under 10 diaries. Small cells are pooled across race (r = 0), then school (u = 0); 70 diaries still in cells under 10 are dropped from these files only (262 pooled across race, 78 of them across school too). Built profiles under 30 diaries are hidden, 30-99 flagged.
- Well-being cells (`wb_cells.csv`, from 15e): no cell under 10 people; pooled across race (r = 0), then income (i = 0), then children (k = 0); 89 people still in small cells are dropped from this file only. Built profiles under 30 people are hidden. SEs approximate (SRS × national design effect).
- States show pooled periods only. 2020 is shaded on every trend chart.
- Numbers in the Learn and Use-case answers are computed from the CSVs at page load, so they update after a rebuild. The prose around them (and the Kinds of Days descriptions in `core.js` `PROFILES`) is hand-written for K=9: edit it if the profile model is refit.
- Footer and captions follow lab conventions: "NOTES: … SOURCE: …".

## Accessibility and small screens

Target: WCAG 2.1 AA (the ADA Title II standard for public university web content).
- `core.js` `keyboard()` gives every clickable chart mark, card or row (`data-k`, `data-id`, `data-code`, `data-leaf`, `data-pick`, `data-fips`) a tab stop, a button role, an accessible name from its tooltip, and Enter/Space. New clickable marks need one of those attributes.
- Tooltips (`data-tip`) also open on keyboard focus and on a tap (phones have no hover); Escape closes them.
- Focus ring: 3 px navy with a white halo. Skip link in `_masthead.html`. Reduced-motion users get no transitions.
- Text on colored fills picks white or dark ink by WCAG contrast (`S.dark`); body text and captions are at least 4.5:1.
- Bar and dot charts shrink their label column below 600 px wide and shorten long labels (the full label stays in the tooltip). Wide tables scroll sideways on phones; the 4 Overview tiles go 2×2 below 900 px and 1 column below 420 px.
- Remaining gap: page-specific SVG charts (see below) have no data table; their values are in tooltips and the text.
- Data tables: every chart drawn by `core.js` (`lineChart`, `dots`, `bars`, `tempogram`, `tileMap`; `dayBar` with `table: true`) gets a collapsible "Show the numbers" table (`dtable()`), with a caption for screen readers. Pass `table: false` to leave one out. Page-specific SVGs (About scatter and columns, Compare strip, sleep densities) have none.
- Wayfinding (`core.js` `wayfinding()`): "Menu" label on the narrow-screen navbar button; a one-time "Start here" pointer to the menu (remembered in localStorage `sel-atus-menu-seen`); Previous / Next links at the foot of each page in the order of `PAGES`. Add new pages to `PAGES`.
- Browsers: checked in Chromium and Firefox 159 (desktop and 390 px) with no script errors. Safari could not be run on Windows; the code avoids APIs newer than Safari 14, the My day painter uses pointer events with `touch-action: none`, and tappable marks carry `cursor: pointer` (iPhone Safari needs it). Check on an iPhone after publishing.

## Privacy and branding

- No outside requests from visitors' browsers: Merriweather is self-hosted (`assets/fonts/`, SIL Open Font License in `OFL.txt`), and the cosmo theme's Google Fonts import is switched off (`assets/css/theme.scss`, `$web-font-path: false`). My day diaries stay in localStorage (`sel-atus-myday`).
- Favicon `assets/brand/favicon.svg` (180 px PNG for iPhone home screens), share preview `assets/brand/share.png` (1200 × 630), page description in `_quarto.yml`. Set `website: site-url` once the address is known, so share previews and the 404 page use absolute links.
- Footer credits BLS and the Census Bureau as the data source and says the site is not produced or endorsed by them. No agency logos.



## Publishing (GitHub Pages)

Live site: https://sdorius.github.io/Social-Ecology-Lab-ATUS/ (repository
`sdorius/Social-Ecology-Lab-ATUS`, public). Source is on `main`; the built pages are on
`gh-pages`, which Pages serves from the root. `site-url` in `_quarto.yml` is set to the
live address. To update: `git pull --rebase` (see below), render the site, commit and push `main`, then from
`site/_site` re-create the gh-pages commit (`touch .nojekyll`, `git init -b gh-pages`,
`git add -A`, commit, `git remote add origin <repo>`, `git push -f origin gh-pages`).
A full render may delete `site/_site/.git`, so re-creating it each time is simplest.
Commits use `sdorius@users.noreply.github.com`.

**Pull first.** The admin page (below) commits `site/assets/features.json` to `main` and
`assets/features.json` to `gh-pages` straight from the browser. Always `git pull --rebase`
on `main` before rendering, or the force-push of `gh-pages` puts back an old settings file
and undoes what the administrator published.

## Turning features on and off (admin)

`admin.html` (not in the menu, not in search) signs the administrator in with a GitHub
fine-grained token: Only select repositories → Social-Ecology-Lab-ATUS, Repository
permissions → Contents: Read and write. The token stays in `sessionStorage` (this tab only).
While signed in, every page shows an On/Off switch on each top-level `.panel`, curriculum
module and use case, and a bar at the bottom (this page On/Off, Turn everything on,
Discard changes, Publish, Sign out). Switched-off items are dimmed with a dashed outline
for the admin and removed for visitors. Changes are a draft in `localStorage`
(`sel-atus-features-draft`) until Publish, which writes the settings file to both branches;
Pages serves it within a minute or two.

- `assets/features.json`: `{"off": [...], "labels": {...}, "updated": ...}`. Keys are
  `page:<file>.html` (whole page: menu item, Overview card and next/previous links go,
  and the page shows a "not available" notice), `<file>.html|<slug>` (a panel, named from
  its static heading, `data-fig`, its section heading or its `id`; a curriculum module is
  `learn.html|module-<n>`), and `case:<id>` (a use case). A missing file means everything on.
  A section heading disappears when every panel under it is off.
- Code: tagging and hiding in `core.js` (`tagFeatures`, `applyFeatures`, `featReady`), the
  switches, bar, sign-in and publishing in `assets/js/admin.js`, styles at the end of
  `explorer.css`. `cases.js` and `learn.js` drop switched-off cases and modules from their
  progress counts.
- Keys come from heading text: renaming a panel's heading turns that panel back on.
- The real lock is the GitHub token; anyone can open `admin.html`, but nothing can be
  published without a token that can write to the repository.

## Download PNG (every figure)

Any element marked `data-fig` gets a **Download PNG** button (added by `figButtons()` in
`core.js`). The PNG holds the title (the figure's first heading, or the `data-fig` text when
given, with the heading kept as a subtitle), a "Showing:" line with the menus, segmented
buttons and sliders inside the figure (plus any listed in `data-fig-show="#id,#id"`), the
figure as drawn, its notes and source (inside the figure, else in its panel, else the page's
`#cap`, else the standard source line), and a credit line with the page link and date.
`data-fig-context="#id"` adds a line above the title; `data-fig-add="#id"` appends an
element such as a shared legend. Controls, tips, "Show the numbers" tables and hover
instructions are left out. The copy is laid out off screen, its computed styles inlined,
and drawn through an SVG foreignObject at 2x. Safari refuses to export that canvas, so it
saves the same picture as an SVG file instead. To add a figure, put `data-fig` on its box.
