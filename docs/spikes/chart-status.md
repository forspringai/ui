# Spike: the chart markup contract, "status never a chart series" and "text beside every chart"

Inventory rows 18 and 48 (brand/README.md sections 4 and 9). Tick forspring/96a, plan yne. No rule changes here, so
no D-number; if a verdict below is BUILD, the next plan numbers it from D-188 up. Nothing in `src/` or `test/` was
touched. Measured on 11 Dec 2026 against `main` at 022bd883 with Chromium (Playwright 1.64), fixtures invented, no
customer names (D-55).

## Verdicts

| Row | Rule | Verdict |
|---|---|---|
| 18 | Status and signal colours (and, with two or more series, the accent) are never a chart series | **BUILD**, a basics measure `chart-status-series`, detector (c) below, finding only on a chart that mixes colours |
| 48 | Every chart has a text summary or a table beside it | **BUILD, narrow**: the measure `chart-text-beside`, but the chart's own `<desc>` must NOT count as the text |

Both share one chart detector. The kit has no chart in any product demo page today, so the first value of the rule is
on the downstream products' pages, not on this repo's demo (section 3).

## 1. The markup contract of every chart helper in `src/`

There is exactly one helper that emits chart markup: `chartSvg()`. `src/html.ts` and `src/react.ts` hold no chart
helper (`rg -n chart src/html.ts src/react.ts` finds nothing). Every other `chart` hit in `src/` is token plumbing
(`theme.ts`, `color.ts`, `emit.ts`, `family.ts`, `check/tokens.ts`) or an icon name (`icons/`).

`chartSvg(chart, { theme, width, height, lang })` in `src/chart-svg.ts:237`. A pure string, for a rasteriser (Slack
image, email, PDF), so it has no class, no CSS variable, no `<style>`, no script. Every colour is a token value copied
in at build time (`src/chart-svg.ts:20`, `ROLES[mode]`).

| Part | What it is | Where |
|---|---|---|
| Root | `<svg xmlns width height viewBox role="img" aria-labelledby="<id>-t <id>-d">` | `src/chart-svg.ts:690` (`doc()`, 680) |
| Name | `<title id="<id>-t">`: the chart's `title`, else "Linjediagram: Butik, Webshop" (kind and series names) | `src/chart-svg.ts:633` and 691 |
| Description | `<desc id="<id>-d">`: kind word, series names, the x range, each series' lowest and highest. Mechanical, not a finding | `describe()` at `src/chart-svg.ts:283` |
| Id | `cs-<fnv1a base36 of the input>`, so it is deterministic and two charts on a page differ (a repeated identical chart repeats the id) | `src/chart-svg.ts:638`, `hash()` at 673 |
| Classes | none. No `class`, no `data-*` on any element | whole file |
| Background | first child `<rect>` filled with the card role, full size | `src/chart-svg.ts:692` |
| Marks, line | `<path d=... fill="none" stroke="<chart-n>" stroke-width="2">` per series, plus a `circle / square / triangle / diamond` marker per point when the line has 31 points or fewer | `src/chart-svg.ts:580`, 620 |
| Marks, bar | `<rect fill="<chart-n>">` per value; with one series the colour is `chart-1` | `src/chart-svg.ts:544` |
| Legend | two or more series only: a `<rect>` swatch (bar) or a short `<line>` with the marker (line) in the series colour, and the label as `<text>` | `src/chart-svg.ts:331` |
| Source line | `<text>` "Kilde: ..." at the foot, 11 px, `muted-foreground` | `src/chart-svg.ts:362` |
| Where the summary or table goes | **nowhere in the markup.** The helper emits the svg only. The caller puts the text next to it. The `<desc>` is the only text inside | brand/charts.md section 4 and 5 ("an email chart is an image with its summary as text beside it") |
| Limits | at most 4 series (`CHART_MAX_SERIES`, line 48), 400 points; the rest is clamped with a footer note, never an "Other" fold | `src/chart-svg.ts:48`, 258 |

Two details that matter for any detector:

- The `aria-labelledby` points at **both** `-t` and `-d`. There is no `aria-describedby`. A detector that looks for
  `aria-describedby` finds nothing; one that follows `aria-labelledby` to a `<desc>` finds one.
- A line chart's marks are strokes (`fill="none"`). A detector that reads only `fill` sees no mark in a line chart.

Hand-drawn charts exist too. The brand page (`dist/demo/brand/index.html`, built from `demo/brand-visual.ts`) draws
its chart specimen as `<figure class="bg-chart" data-theme=...><svg viewBox role="img" aria-label=...>` with
`fill="var(--chart-n)"` rects and a `<figcaption>`: a `role="img"` and an `aria-label`, none of the `cs-` ids. That
is the shape a product's own chart takes, and the contract detector (a) does not match it.

## 2. What the tests hold (closing row 48's UNCLEAR)

`test/chart.test.ts` is about the palette only, not about a chart:

- exactly the eight roles `chart-1` to `chart-8`, in that order (line 13);
- per theme: a lightness band and chroma floor, 3:1 on `background` and `card`, neighbours apart under protanopia and
  deuteranopia (>= 8) and normally (>= 15), no two slots alike (>= 12), no slot within 7 of an accent or a status
  colour (lines 26 to 75);
- one `-tint` per slot, at 20 % on the card, ink 4.5:1 on it (lines 79 to 99).

`test/chart-svg.test.ts` is about the string:

- series take the slots in order, the single series takes `chart-1`, a stroke per series (lines 45 to 62);
- a bar per value, grouped for two series (64);
- clamping to 4 series and 400 points with a note (224); empty rows say "Ingen data" (249); bad input never throws (262);
- colours are token values, light and dark, the other theme's `chart-1` is absent (208);
- `<title>` is the title or generated; `<desc>` has the kind, the series, the x range and each series' lowest and
  highest (287); `role="img"` with `aria-labelledby` at both ids, ids deterministic and different per input (301).

What neither file holds: **the Other fold** (a ninth series in `muted-foreground`, last): `chartSvg` clamps at 4 and
notes it, so the fold exists only as prose in charts.md; **slot order across eight series** (the helper cannot draw
more than four); **a text summary or table beside the chart** (the only text the tests know is the `<desc>`, which is
generated); **status colours never a series** (the palette test keeps slots away from status colours by distance,
which is a different thing from a chart refusing to take one).

**Verdict on row 48's UNCLEAR:** the rule "text beside every chart" is held by nothing in test or audit. The `<desc>` is
alt text, not the summary charts.md section 4 asks for ("Revenue grew 12% from September to October"): it never states
a finding, it states a range. Row 48 is therefore an unenforced IDEA, not a covered rule, and it is closed here as
"needs the measure below".

Smaller gaps noticed on the way (outside this spike, listed for the planner): bar series are told apart by colour and
a legend swatch only, no pattern or marker, so "never colour alone" holds for lines and not for bars; charts.md says a
single-series chart may use `primary`, while `chartSvg` always uses `chart-1`.

## 3. Measured

Method: a throwaway Playwright script in the session scratchpad (not committed). Pages: the demo at
`dist/demo/?product=<key>` for forspring, spring, sitespring, dataspring, appspring, pulsespring and flowspring; the
brand page `dist/demo/brand/index.html`; and a fixture of seven cases. Each page in light and dark (18 runs). Slots,
success, warning, danger and `--primary` resolved on the page from `dist/tokens.css` (the `light-dark()` values, read
through a probe element), compared within 2 per channel. Detectors:

- (a) contract: `svg[role=img]` with `aria-labelledby="cs-x-t cs-x-d"` and a `<title>` and `<desc>` inside;
- (b) generic: svg at least 120 x 80 px with three or more rect/path/circle marks whose fill is a chart slot;
- (b+) (b) with strokes counted as well as fills, for line charts;
- (c) status-first: svg at least 120 x 80 px with three or more marks, where the distinct chromatic mark colours include
  success, warning or danger, or include `--primary` while there are two or more distinct colours.

Text beside, per the brief: inside the same `figure`, or the next or previous sibling of the chart's nearest block is a
`table`, `figcaption` or `details`, or a `p` of 8 words or more; or the svg's description resolves to 8 words or more
(measured twice: with and without that last clause).

### 3.1 The demo, per product

| Page | Runs | svgs per page | Charts by (a) | by (b) / (b+) | by (c) | Status or accent marks in a chart |
|---|---|---|---|---|---|---|
| `?product=forspring` | light, dark | 127 | 0 | 0 | 0 | none |
| `?product=spring` | light, dark | 127 | 0 | 0 | 0 | none |
| `?product=sitespring` | light, dark | 127 | 0 | 0 | 0 | none |
| `?product=dataspring` | light, dark | 127 | 0 | 0 | 0 | none |
| `?product=appspring` | light, dark | 127 | 0 | 0 | 0 | none |
| `?product=pulsespring` | light, dark | 127 | 0 | 0 | 0 | none |
| `?product=flowspring` | light, dark | 127 | 0 | 0 | 0 | none |

All 127 svgs are the doll mark and 24 px icons (`aria-hidden`, under 120 x 80). The accent resolves differently per
product (for example light `58,79,209` for forspring and spring, `176,70,22` sitespring, `4,115,121` dataspring,
`61,73,0` flowspring), and no detector found a chart to compare it with. **The kit demo has no chart in any product:
both rules have nothing to find there, and so nothing to raise a false alarm.**

### 3.2 The brand page

| Page | Charts | (a) | (b) | (c) | Text beside | Status or accent marks | Verdict |
|---|---|---|---|---|---|---|---|
| `brand/index.html`, light and dark | 2 (`figure.bg-chart`, one forcing each theme) | no (no `cs-` ids) | yes, 48 slot marks each, 8 distinct slots | no | yes, both: `figcaption` inside the `figure` | 0 | correct, no fault |

One thing the page showed: the dark specimen sits on a light page (and the other way round) through
`data-theme` on the figure. A detector that resolved the slots once, on the root, found one of the two charts per run
and missed the other, because the forced theme's `var(--chart-n)` resolves to the other mode's values. Resolve both
modes' slots and match either. Fixed in the script; the table above is the corrected run.

### 3.3 The fixture

Seven cases, each rendered in light and dark. The columns are the same in both themes.

| # | Case | (a) | (b) | (b+) | (c) | Text beside (own words / with `<desc>`) | Status or accent marks | Judged |
|---|---|---|---|---|---|---|---|---|
| 0 | `chartSvg` line, 2 series, a `table` after it in the same `figure` | yes | yes | yes | no | yes / yes | 0 | correct |
| 1 | `chartSvg` bar, 1 series, nothing after it | yes | yes | yes | no | **no** / yes | 0 | **fault for row 48**, hidden by the `<desc>` clause |
| 2 | hand-drawn bars, series 2 filled `--danger` (3 bars of `chart-1`, 3 of danger), nothing after it | no | yes | yes | **yes**, 3 danger marks | no / no | 3 danger | **fault for rows 18 and 48** |
| 3 | hand-drawn bars in `chart-1`, `chart-2`, followed by a `p` of 11 words | no | yes | yes | no | yes / yes | 0 | correct |
| 4 | hand-drawn bars all `--primary`, a status pill in a `ul` beside it | no | no | no | no | not found | 3 primary, one colour | not detected; also not a fault (single series may use the accent), see exempt case 1 |
| 5 | 60 x 20 sparkline in a table cell, `chart-1` | no | no | no | no | not found | 0 | not detected, as wanted (exempt case 2) |
| 6 | hand-drawn `role="img"` `aria-label` bars in 3 slots, a `details` with a table after it | no | yes | yes | no | yes / yes | 0 | correct |

Reading it:

- **(a) contract alone is too narrow.** It finds the two `chartSvg` charts and none of the four hand-drawn ones (cases
  2, 3, 4, 6), and the brand page's own charts. `chartSvg` is for a Slack image or an email; a product page draws its
  own chart. A rule that waits for the helper's id would audit almost nothing.
- **(b) generic finds every case that has three slot-coloured marks**, but case 2 only just: with two `chart-1` marks
  and two `danger` marks (a first run of the fixture) the slot count was 2 and it was missed. The status rule must not
  depend on a count of slot marks: (c) does not, and caught case 2.
- **(b) misses a chart with no slot colour** (case 4, accent only), and any chart drawn in `foreground` or
  `muted-foreground`. For row 48 that is a real hole; for row 18 it is the allowed single-accent chart.
- **The `<desc>` clause hides a fault.** Case 1 (`chartSvg`, nothing beside it) passes only because the generated
  `<desc>` has more than 8 words: a two-series line chart's `<desc>` is about 20, and any non-empty chart reaches 8.
  The clause turns the rule into "a `chartSvg` always passes". Count it out.
- `aria-describedby`: no chart in these runs has one, so the brief's third clause matched nothing (`describedBy` was
  false everywhere). `chartSvg` uses `aria-labelledby`.

### 3.4 Counts

Over the 18 page runs (14 demo, 2 brand, 2 fixture; the fixture's 5 detected charts counted once per theme):

| | demo | brand | fixture |
|---|---|---|---|
| charts by (a) | 0 | 0 | 2 |
| charts by (b) | 0 | 2 | 5 |
| charts by (c) | 0 | 0 | 1 |
| of those found by (b), text beside (own words) | n/a | 2 of 2 | 3 of 5 (cases 0, 3, 6) |
| marks in success, warning, danger | 0 | 0 | 3 (case 2) |
| marks in `--primary` while another colour is in the chart | 0 | 0 | 0 |

## 4. False alarms and the exempt cases

Row 18, status and accent:

1. **One series in `--primary`** (case 4): charts.md allows it ("a chart with a single series may use the product's
   accent"). The measure fires on the accent only with two or more distinct chromatic colours in the chart. Not a fault.
2. **A status pill, tag or legend beside a chart** (case 4's "Oppe"): it is HTML, not an svg mark, and the detector reads
   svg marks only. A legend that is itself a swatch inside the chart's svg and is in a status colour is a fault: the
   swatch is the series.
3. **A threshold or breach line or band**: charts.md draws it in `muted-foreground` with its word on it. If a team draws
   it in danger it is flagged. That is a real violation of the written rule, but it is the one a team will argue about:
   the finding text must say what to do ("draw the limit in `muted-foreground` and label it").
4. **A status dot or glyph in a table or list that is also an svg** (an icon, a 10 px circle): under 120 x 80 px, never
   a chart. The size floor (120 x 80) and three marks keep icons out; none of the 127 svgs per demo page was caught.
5. **The doll mark and product logos** in the accent: icons and marks, under the size floor; also `aria-hidden`. Add
   `aria-hidden="true"` to the exempt list so a big decorative svg is skipped too.
6. **A chart that shows a monitored state over time** (an uptime strip, green and red bars): this is the genuine
   conflict. Brand README section 4 says "monitored state never in danger or the accent", and charts.md says status is
   not a series. An uptime strip is the case where state is the data. The spike's answer: the rule is for series
   (identity); a state strip may carry a status colour **only if** each segment also carries a word or a pattern, which is
   a different rule (colour never alone). Mark it `data-chart-state` to exempt it; do not guess more than that.

Row 48, text beside:

1. **A sparkline** (charts.md: "in a table row or a stat tile, always beside the number they summarise"): under 120 x 80,
   not a chart for this rule. The number is the text.
2. **A stat tile's inline sparkline** the same. Exempt by size.
3. **A chart in an email** is an image with its summary beside it; this rule is for html pages, so an `<img>` is
   not looked at.
4. **A chart whose figure holds the text inside, not beside it** is accepted (the same `figure` counts), since a
   `figure` with a `figcaption` is the better markup.
5. **A decorative chart** (`aria-hidden="true"`, no role): skipped; it is not information.
6. **A chart wholly described by a heading and a paragraph above it**: the brief's sibling test checks the next and
   the previous sibling of the chart's nearest block; text two blocks away is not found. Accept the false alarm: "beside"
   means adjacent, and a chart a paragraph away from its text is the case the rule should catch.

## 5. Where each rule would live

Both measures sit in `src/audit/basics-measures.ts`, next to `cardFlat` and `chromeTone`, added to `basicsMeasures()`
(line 3044), with the wiring list for a new audit rule: `types.ts`, `basics-measures.ts`, `policy.ts`, `audit.ts`,
`test/audit.test.ts`, fixtures `card-flat-*`, `docs/usage.md`, `docs/decisions.md`. A shared helper
`findCharts(root)` (a, then b, then c as a union, size floor 120 x 80, three marks, `aria-hidden` skipped,
`[data-chart-exempt]` skipped) feeds both. Slots and status are resolved on the element (so a forced `data-theme` on a
stage is right) and matched against both modes.

### Row 18: `chart-status-series`

- Fires when a chart's marks (fill, or stroke when the fill is none) include success, warning or danger, or include the
  accent while there are two or more distinct chromatic colours. One finding per chart, not per mark.
- Finding text: "This chart colours a series in `danger` (3 marks). Status colours mean state, not identity. Colour each
  series by its slot (`--chart-1` to `--chart-8`, in order); draw a limit or a breach in `muted-foreground` with its
  word on it. (brand/charts.md section 2)". With the accent: "...in the accent next to other colours. With two or more
  series the accent is never a series colour."
- Severity: error for a status colour; the accent case a warning, since a one-off brand chart may be on purpose.
- Fixture: case 2 (fault), case 4 (single accent, no finding), case 0 (no finding).

### Row 48: `chart-text-beside`

- Fires when a chart found by the union detector has no `table`, `figcaption` or `details` in its `figure`, and neither
  its nearest block's next nor previous sibling is a `table`, `figcaption`, `details`, or a `p` of 8 words or more. The
  svg's own `<desc>` / `aria-label` does not count.
- Finding text: "This chart has no text beside it. Put a one-sentence summary of what it shows or a table of its
  values next to it (`figcaption`, a `p`, or a `details` with the table), so a screen reader gets what a sighted reader
  gets. (brand/charts.md section 4)".
- Severity: warning to start (the detector is a heuristic: a chart with its text two blocks away is a false alarm), error
  once a product page has run clean for a release.
- Fixture: case 1 and case 2 (fault), 0, 3 and 6 (no finding), 5 (skipped by size).

## 6. Before it is built, decide

1. **Does `chartSvg` own a class or a data attribute?** Today the contract detector has only the `cs-` id and
   `role="img"`. Add `class="chart"` (and let a product's own chart wear it) and the union detector gets cheaper and
   exact. Without it, (b) and (c) carry the work. The recommendation: add `data-chart` to the root, one attribute, no
   effect on resvg. That is a change to `src/chart-svg.ts` and its test, so it is not made here.
2. **Should `chartSvg` emit its own summary?** It does not, and cannot know a finding. The rule is for the page, so
   the caller owns the sentence; the `<desc>` stays alt text. Do not let the rule count it.
3. **The state-strip case** (section 4, row 18, item 6) needs its own marker or its own decision before the rule is
   an error for a PulseSpring uptime strip.

## 7. How to rerun

The script is in the session scratchpad and is not committed: `chromium` from `playwright`, `chartSvg` imported from
`src/chart-svg.ts`, the demo served by `node scripts/demo.ts` on a free port (`PORT=...`, as 4319 is shared with other
checkouts), tokens from `dist/tokens.css`. This worktree had no `node_modules`, so `pnpm install --frozen-lockfile`
was run first (nothing tracked changed).
