# Audit calibration: false alarms on our own pages (tick 69j)

Audited sha: `57921929a58d74cd83b007257f963fb2f3336ab4` (branch 69j from main, ui v0.110.0). No rule, src, css, token or test changed. Names in this file are invented (Acme, Globex).

Counts below are findings summed over the four runs a page gets (1280 and 380 px, light and dark), so a fault on one element counts up to 4.

## Rule ids present at this sha

`Rule` union (src/audit/types.ts): page-load, contrast, text-min, font-size, font-family, radius, spacing, target-size, target-primary, palette, primitive, axe, third-party, js-budget, control-gap, control-text-centre, stack-rhythm, form-rhythm, popover-anchor, menu-row-inset, surface-distinct, off-scale, clip, own-org-list, lang-switch, consent-headers, button-shape, field-shape, customer-words, label-in-name, grid-orphan, ai-slop, plus the basics rules below (the union continues with check-shape and the BasicsRule ids).

`BasicsRule` union (src/audit/basics-measures.ts): check-shape, row-action-centre, control-padding, line-clip, kit-leak, kit-class, control-wrap, bar-gap, viewport-spacing, radius-consistency, measure, row-action-size, orphan-glyph, button-gap, hit-area, looks-like-control, bar-overlap, bar-one-look, one-sided-border, control-radius, control-height, oversized-h1, gradient-text, bounce-easing, tight-leading, skipped-heading, icon-tile-stack, kicker-above-heading, marketing-type, marketing-motion, one-cta, suite-row, signin-link, heading-colour, card-flat, text-wrap, product-name, chrome-tone, ladder-role, block-gap, face-by-role, row-control-baseline, status-needs-word, doll-min-size, one-lockup, vague-link-text, focus-ring, accent-heading, alt-says-nothing, page-head, asset-format, stretched-image, skip-link, content-width, one-h1, one-language, section-rhythm, section-grounds, one-dark-surface.

Lane rules D-167 to D-181: **all present** at this sha (rule id in the union, decision in docs/decisions.md): section-rhythm, section-grounds, one-dark-surface (D-167); content-width, one-h1 (D-168); focus-ring, accent-heading (D-172); product-name, chrome-tone (D-173); vague-link-text (D-174); doll-min-size, one-lockup (D-175); status-needs-word (D-176); page-head (D-177); alt-says-nothing (D-178); stretched-image (D-179); asset-format (D-180). None is waiting on an unmerged lane. Of these, only section-rhythm, page-head, one-lockup fired on our pages; the others were silent.

## Run notes

- Commands: `node dist/audit/cli.js '<url>' [--product k] [--profile site] [--marketing]`, JSON kept in the scratch folder, not committed. Demo served by `pnpm demo` on 127.0.0.1:4319.
- The first pass lost the demo server half-way (net::ERR_CONNECTION_REFUSED page-load errors on dataspring and everything after); those runs were repeated on a fresh server. The numbers below are the repeat.
- Products come from tokens' `products`: forspring, spring, sitespring, dataspring, appspring, flowspring, pulsespring.

## Table: run x rule (finding counts)

| Run | Headline | Rules (count) |
|---|---|---|
| product demo, each of the 7 products (`?product=<key> --product <key>`) | errors 0, warnings 58 (identical for all 7) | block-gap 58 |
| buttons.html | errors 56 | face-by-role 56 |
| theme-preview.html | errors 4, warnings 62 | js-budget 4, block-gap 62 |
| pages/*.html (29 files, `--product dataspring`): approval da/en | warnings 44 each | palette 24, block-gap 20 |
| connect da/en | warnings 8 each | palette 4, block-gap 4 |
| delete-site da/en | warnings 4 each | palette 4 |
| lead.en | warnings 20 | palette 20 |
| org-picker da/en | warnings 8 each | palette 4, block-gap 4 |
| refused not_a_member, org_required, org_suspended, product_off, role_too_low (da/en) | warnings 4 each | block-gap 4 |
| choose-org, no-org, refused account_unavailable, not_signed_in, org_mismatch (da/en) | 0 findings | none |
| brand/index.html default | errors 48, warnings 48, review 42 | font-size 48, block-gap 48, grid-orphan 6, ladder-role 36 |
| brand/index.html `--profile site` | errors 96, warnings 48, review 6 | font-size 48, section-rhythm 24, one-cta 4, page-head 16, suite-row 4, block-gap 48, grid-orphan 6 |
| brand/index.html `--profile site --marketing` | errors 48, warnings 56, review 6 | section-rhythm 24, one-cta 4, page-head 16, suite-row 4, block-gap 56, grid-orphan 6 |
| brand/one-page.html default | errors 290, warnings 26, review 4 | text-min 32, font-size 48, spacing 120, radius 4, one-lockup 4, tight-leading 8, face-by-role 64, off-scale 8, block-gap 8, stack-rhythm 16, ladder-role 4, palette 2, clip 2 |
| brand/one-page.html `--profile site` | errors 310, warnings 26 | as default, no ladder-role, plus page-head 16, suite-row 4 |
| brand/one-page.html `--profile site --marketing` | errors 306, warnings 26 | as site, font-size 44 |

Waivers applied: none (no waivers file).

## Classification of every finding

Legend: FA false alarm, RF real fault, ? unsure.

| Page(s) | Rule | Selector | Class | Reason |
|---|---|---|---|---|
| 7 product demos, theme-preview (iframe), approval, connect, org-picker, refused-* | block-gap (warning) | `main#main`, `main#main > section`, `section#micro`, `section#toast`, `section#menu-tabs`, `section#approve-reminders`, `section.connect`, `div.card.std-page`, ... | FA | A component catalogue puts a lede at 24 px, then a demo at 16 px, then a note at 8 px on purpose; "one gap per container" reads the mixed header-plus-body stack as uneven. |
| same | block-gap, 12 and 20 px | `.table-select-bar`, `form.demo-row > span.button-progress` (12), `details.explain`, `details.approval-details` (20) | ? | 12 px and 20 px are off the 4/8/16/24/48 set; a disclosure's summary gap may be a real small-gap fault in the kit's CSS (css/components.css). Not decided here. |
| buttons.html | face-by-role | `tr > td.inv-m > span` ("height 44px") | FA | The spec table quotes measures as values to copy; brand/README.md allows Space Mono for identifiers meant to be copied, but the span is not code/kbd/[data-mono]. Fix is in the demo markup or a `[data-mono]` exemption. |
| theme-preview.html | js-budget | `script` (15.5 KB gz in 4 files) | FA | The preview page is a script-driven tool; the default budget of 0 is for server-rendered product pages. |
| standard pages (approval, lead, connect, delete-site, org-picker) | palette (warning) | `a.skip`, `form > button`, `div.actions > button` | FA | Run with `--product dataspring` as the standard-pages test does, but these pages draw other products' accents (#6222b6, #853a18, #32409b, #4e2188): correct colours, wrong product key. |
| brand/index.html default | font-size | h1#bg-title 72, h2.bg-* 36, p.bg-idea/bg-rule 20, specimens 72, weights 24 | FA | These are the marketing ladder (72/36/20); default profile accepts only the content ladder. Gone with `--marketing`. |
| brand/index.html default | ladder-role (review) | h1 72, h2 36, h3 21 | FA | Same cause: a brand page uses the marketing ladder; the rule expects the content ladder without `--marketing`. |
| brand/index.html all | grid-orphan (review) | `ul.bg-products` (7 in 3), `ul.bg-accents` (7), `ul.bg-roles` (13) | ? | The seven products and 13 roles are fixed counts; last row of one is a layout choice, but a spanning last tile would fix it. |
| brand/index.html all | block-gap | `main#main > section.bg-section` 64 px, `details.bg-full` 40 px | FA | 64 px is the section rhythm of the page (D-167 gives 64 px); the rule's list is 16, 24, 48 only. 40 px between a lede and details is off-set (?). |
| brand/index.html site, site+marketing | section-rhythm | `main > section.bg-section` (0 px top padding) | FA | The page spaces sections with `margin-block-end: var(--space-16)` (demo/brand-visual.ts:290), so the gap is 64 px; the rule reads padding only. |
| brand/index.html site(+marketing) | one-cta | `p.bg-hero-actions > a.button` | FA | The second "call to action" is the specimen `button({label:'Gem ændringer'})` in a figure showing the button component; the page's one real CTA is the pack download. |
| brand/index.html site(+marketing) | page-head | description, canonical, og:url, og:image | FA | The brand page is a demo served inside the kit, not a published SiteSpring page; it has no origin to canonicalise. `--profile site` is for marketing sites (D-164). |
| brand/index.html site(+marketing) | suite-row | `body.has-menu > footer` | FA | Same: a demo page with no suite footer. |
| brand/one-page.html (all profiles) | text-min, font-size, spacing, radius, off-scale, stack-rhythm, tight-leading | `.op-*` | FA | A print sheet sized in pt/mm (7 pt is 9.33 px, 40 pt is 53.33 px) and zoomed; screen-px rules measure the wrong unit. |
| brand/one-page.html | face-by-role | `.op-kicker`, `.op-hex`, `.op-type-sample.op-mono`, `.op-traits strong` | ? | Hex codes are copyable identifiers (FA for `.op-hex`); the kicker in Space Mono and the condensed bold trait labels are likely real faults against README section on type. |
| brand/one-page.html | one-lockup | `div.op-lockups > div.op-lockup > img` | FA | The lockups block shows the lockup in two colour versions as a specimen. |
| brand/one-page.html | clip | `body > div.op` at 380 px (413.7 px past the window) | ? | A fixed-width print sheet at a phone width; a real overflow, but of a page nobody reads on a phone. |
| brand/one-page.html | palette | `body` #ffffff in dark | FA | Print sheet is white by design. |
| brand/one-page.html | ladder-role | `div.op-top > h1` 53.3 px | FA | Print scale, as above. |

No finding was classed a real fault in the kit's product screens (the 7 product demos and standard pages have 0 errors).

## Per rule: false alarms and the smallest change

**block-gap** (D-159, warning; all 7 product-demo runs, theme-preview, 9 standard pages): selectors above. It reads the demo's mixed lede/body/note stack as one container with an uneven gap. Smallest change: ignore containers whose children are headings or `p.lede`-class blocks followed by a demo (exempt the first gap after a heading/lede, or require 3 or more equal-role siblings before it compares gaps), and accept 12 px between controls in a `*-bar`/`demo-row`. Cost today: every product that copies the demo takes a warning, not an error, so no waivers yet.

**face-by-role** (buttons.html, one-page): `td.inv-m > span` quotes measures. Smallest change: accept `[data-mono]` on the span (a demo markup edit) or exempt text matching `^\d+px$`-like measures. Without it the product needs a waiver per quoted-value cell (56 findings, one selector).

**font-size and ladder-role** (brand pages, default profile): the brand page is a marketing page. Smallest change: none needed in the rule; the brand pages should be audited with `--marketing` (D-164 allows combining), and the demo run list should say so. With `--marketing` both rules go silent here.

**section-rhythm** (brand/index.html, site profile): reads `padding-top` only. Smallest change: count `margin-block-end` of the previous sibling toward the 64 px, or read the gap between section boxes instead of padding. A SiteSpring site that spaces sections by margin would take one waiver per site otherwise.

**one-cta** (brand/index.html): a component specimen's primary button counts as a second call to action. Smallest change: skip primary buttons inside `figure`, `[data-specimen]` or `.demo-*`; a marketing site rarely has these, so the false alarm is local to the kit's own pages.

**page-head, suite-row** (brand pages, site profile): D-164 says site profile is for SiteSpring sites, not demo pages; the false alarm is the run, not the rule. No rule change; do not run the brand pages with `--profile site` in the standing list, or serve them with a head and a suite footer.

**palette** (standard pages with `--product dataspring`): the test's single key is wrong for pages drawn in another product's accent. Smallest change: the standard-pages test passes the page's own product key, or the rule accepts any product accent when the page sets `data-product`.

**js-budget** (theme-preview.html): default budget 0. Smallest change: run with `--budget-js 20kb`, as the flag help describes for htmx.

**grid-orphan** (brand/index.html, review only): seven products in three columns. Smallest change: skip lists whose count is a fixed taxonomy, or make the last tile span (a demo CSS change, not a rule one).

**text-min, font-size, spacing, radius, off-scale, stack-rhythm, tight-leading, one-lockup, clip, palette** (brand/one-page.html): the print sheet. Smallest change: exclude `one-page.html` from the audit list (it is not a screen page), or detect `@page`/`@media print`-only sheets. No rule change for screen pages.

## Cost in waivers (D-157)

If nothing changes, a product copying our demo pages would need: 1 block-gap waiver per container (about 12 selectors), 1 face-by-role waiver for a quoted-measure cell, 1 js-budget flag-free waiver for a script-driven preview, and per-site section-rhythm waivers when sections are spaced by margin. The brand one-page would need about 25 selectors waived and should instead be taken out of the audited list.

## Follow-ups (not done in this tick)

1. Decide whether the 12 px and 20 px gaps (`.table-select-bar`, `details.explain`, `details.approval-details`) are kit CSS faults (css/components.css).
2. Decide whether the one-page print sheet stays in the audited list.
3. Fix the standard-pages test to pass each page's own product key (test/audit.test.ts).

## stacked-touch (D-240): calibration over our own pages

Audited at the D-240 head on `lead-ui/audit-block-touch` (from main 5cc35507, ui v0.116.0): every `dist/demo/**/*.html` (36 files: the product demo, buttons, theme-preview, blocks, 29 standard pages and the two brand pages), `--settle 600 --product dataspring`, 1280 and 380 px, light and dark = 144 page runs. The rule is geometry only, so the product key does not change it.

| Run | stacked-touch findings |
|---|---|
| first pass (rule as first written) | 4: `brand/index.html` 380 px light and dark, `div.bg-lockup` on `div.bg-lockup` (a light and a dark logo swatch stacked on a phone, 0 px, no border, different grounds: one specimen); `theme-preview.html` 380 px light and dark, the approval actions' "Godkend og send" (a form) above "Ret først" (`a.button.ghost`, a drawn box by its border, not a form control) |
| after the two tightenings | 0 in 144 page runs |

Both first-pass findings were false alarms (no kit fault), so the rule was tightened, the demo left alone: (1) a button or link-button never counts as the lower "box"; (2) two unbordered panels of different grounds are a split-tone pair. Each has a case in `test/fixtures/stacked-touch-negatives.html`. New errors on kit demo pages: 0.

Fixture numbers (`test/fixtures/stacked-touch-red.html`, 1280 px): "Inviter en til at kommentere" (`p#invite-row`) on `div#draft`: 0 px; "Send alle til Spring" (`p#all-row`) on `div#first`: 0 px; `div#one` on `div#two`: 0 px. `stacked-touch-green.html` is the same markup with `--rhythm-stack` (16 px) under each button and `--rhythm-flow` (24 px) between the cards: 0 findings.

## edge-align and row-align (D-249): calibration over our own pages

Audited at the D-249 head on `lead-ui/rule-f` (main 37685c94, ui v0.121.0): every `dist/demo/**/*.html` (47 files, 188 page runs: 1280 and 380 px, light and dark) and SiteSpring's console harness (`audit:ui --serve`: owner, new, platform, review, review-viewer, a site page, the approve page; 28 page runs).

| Run | edge-align | row-align |
|---|---|---|
| first pass (rule as first written), demo | 0 | 134 |
| after first-line mode and no wrapping rows, demo | 0 | 0 |
| SiteSpring console harness | 0 | 0 |

The 134 first-pass findings were five patterns, all false alarms (no kit fault): an icon or a status mark in a `.notice` beside a multi-line `.notice-body` (the icon sits on the first line; tops and centres differ by design), a `span.sub` in the brand lockup, a ghost small button in the micro demo row, a badge in a wrapping flex row (2 lines, not one), the same inside the theme-preview frame. Fixes, one round: a fourth alignment mode, the centres of the items' first lines within 2 px, and a row that wraps is not read. Each has a case in `test/fixtures/lone-offset-negatives.html`. Red cases are the two plants and an 8 px item in a three-item row. New errors on kit demo pages: 0.


## table-scroll-needless and cell-baselines (D-250): calibration over our own pages

Audited at the D-250 head on `lead-ui/table-wide` (main e5bc7d00, ui v0.122.0): every `dist/demo/**/*.html` (47 files, 188 page runs: 1280 and 380 px, light and dark), `--settle 600 --product dataspring`, before the demo's new table section was added; the demo index with its section is in the second row.

| Run | table-scroll-needless | cell-baselines |
|---|---|---|
| all 47 demo files, 188 page runs, rules as first written | 0 | 0 |
| demo/index.html with the new "Tabel i fuld bredde" section (4 page runs) | 0 | 0 |

No tuning round was needed, no exemption was added to reach zero, both rules ship as errors. (The run's other findings, palette, spacing and so on, are the `--product dataspring` and `--settle` run's known noise and are not these rules.) Fixture numbers: `test/fixtures/table-wide-red.html` at 1440 px: `div#flows` scrolls (content 900 px in a frame of 710 px) inside `main#box`, capped at 760px, with 260 px of the window free to its right (1280 px; at 1440 more); `td#last`: "Kørt" and "20. dec 2026" are 6 px apart on the baseline. The Flows fixture (Peter's page, 6 columns, 9 rows) before the fix: link 4 px above the signal's baseline; after: 0 px.


## table-scroll-needless on a phone (D-262): calibration over our own pages

Audited on `lead-ui/table-phone-fit` (ui v0.124.0, main 34713b46 merged in) on worker-trial-3: the demo pages that hold tables or table-like blocks, `dist/demo/index.html`, `buttons.html`, `theme-preview.html`, `pages/approval.da.html`, `pages/approval.en.html`, `pages/org-picker.da.html`, `pages/connect.da.html`, `pages/choose-org.da.html`, `pages/lead.en.html` and every `blocks/*.html` (21 files, 168 page runs: `--widths 1280,390,380,360`, light and dark), the rule's second case included.

| Run | table-scroll-needless | table-last-control-visible | page-overflow-x |
|---|---|---|---|
| main's components.css (12rem first column), new rule | 0 | 0 | 0 |
| first version, `min(12rem, 33vw)` on every table | 0 | 0 | 0 |
| final, `min(12rem, 33vw)` only for three columns or fewer | 0 | 0 | 0 |

No tuning round. The demo's tables were not short enough to meet the case: the ones that scrolled at 380 still needed more than the frame at their full width. The final run's counts of every other rule equal main's (`hit-area` 4, `clip` 2, `control-gap` 4, palette 32, kit-class 128, js-budget 8); the first version had removed the 4 `hit-area` findings (a switch in a table cell at a phone width, in a table of four or more columns, since the final rule brings them back: the squeezed first column had moved it). Fixture numbers: `test/fixtures/table-phone-fit-red.html` at 390: `div#steps` scrolls (content 375 px in a frame of 356 px) though its columns need 254 px.

## text rules (D-256): calibration over our own pages

Audited at the D-256 head on `lead-ui/text-rules` (main 7b65f21a, ui v0.123.0): every `dist/demo/**/*.html` (47 files, 188 page runs: 1280 and 380 px, light and dark; `--product dataspring`, the budget off) and, read only, the 14 pages of the design book build in `ui-wt-bookbuild/dist/book` (D-255, PR 299, not merged: 56 page runs). Counts are findings summed over the four runs a page gets.

| Run | em-dash | exclamation-mark | emoji | heading-number | heading-comma | many-commas | alt-text | text-opt-out | product-name |
|---|---|---|---|---|---|---|---|---|---|
| demo/index.html + buttons.html, first pass (many-commas as first written) | 0 | 0 | 0 | 0 | 20 | 72 | 0 | 0 | 0 |
| all 47 demo files, after the one tuning round | 0 | 0 | 0 | 0 | 120 | 36 | 0 | 0 | 0 |
| design book (14 pages, read only) | 0 | 4 | 0 | 0 | 0 | 8 | 0 | 0 | 0 |

- **Errors on the demo: 0.** Seven of the nine rule ids are silent on all 47 pages, so no demo copy was changed (the demo has no exclamation mark, em dash, emoji or number-led heading; the demo stays at 0 for the emoji rule).
- **many-commas, first pass:** 72 on index and buttons, of which 60 were false alarms: the buttons page's spec lines are lists of measures and colour values (`the default control: --control-height tall, 12px by 20px of padding, 600 at 14px, a 1px border`; `border 1px rgb(58, 79, 209) bg rgb(...)`), not sentences. The one tuning round: a comma inside parentheses, and a comma with a digit in the word before or after it, is not counted. After it: 0 on buttons, and the 36 left (9 distinct paragraphs x 4 runs) are real long sentences in our own copy: three in `demo/index.ts` (4, 5 and 4 commas), three in the brand page's word rules (11, 4 and 5 commas, a list of avoided words), and the same three in `theme-preview.html`'s frame. They are review, never an error, and were not rewritten.
- **heading-comma:** 120 = 30 distinct headings x 4 runs, all real by the rule: the Danish demo (`Tomt, henter og fejl`, `Toast, værktøjstip og ikoner`, three `h3` in the micro section with a clause comma), the English block demos (`CalendarGrid, month`, `RecordView, links as tabs`), a date as a heading (`Wednesday, 16 December 2026`), and a refusal title (`Organisationen findes ikke, eller du er …`). No tuning could remove them without removing the rule (a list comma and a clause comma are both what the Danish rule bans), and changing 30 headings would move the demo's visual baselines, so **heading-comma ships as review** (advice, as many-commas; the design book's own plan also calls the comma rules advice, not CI). Not tuned: a date heading and an English component name with a comma are legitimate; that is a reason for review level, not for an exemption.
- **Design book (read only, PR 299's output, not changed here):** `exclamation-mark` 4 = one cell of `08-sprog.html` ("Kontakt os for at høre mere!"), a do-not example that needs `data-example-wrong` in the book source when the book lands on this rule; `many-commas` 8 = two paragraphs (`03-farver`, and `04-skrift`, where the class names inside `code` are not read and leave "Klasserne hedder , , , , , og ." as a false alarm of the comma count; review only, left).
- **Waivers:** none added. **Escape hatches:** `data-example-wrong` only (a count line per page, review); `data-tjek` is an error. Fixture numbers: `test/fixtures/text-<rule>-red.html` / `-green.html`, one pair per rule, run at 1280 px light in test/audit.test.ts, "text rules (D-256)".

**CI follow-up (PR 300, run 50101183017).** My calibration read the demo pages at rest; CI also runs the demo page test (D-14), the no-anchor-positioning test and the help panel's seven states under `--basics-error` with a rule of "no finding at all", review included. They found 32 (demo, twice) and 4 (help panel): all `heading-comma` or `many-commas`, review severity, none of the errors. The 4 are `h2#forspring-help-sent-title` "Tak, vi vender tilbage" at 1280 and 380, light and dark (the help panel's sent state); the 32 are the demo's own headings and long sentences already counted above. No exclamation mark, em dash, emoji, number-led heading or missing alt appeared in any state (menus open, help closed, form, invalid, sent, failed, limited, signin). Fix: the two comma rules are off unless `--comma-advice` is given; the demo and help copy are unchanged. With the flag the demo gives the same 120 and 36 as above.


## table-last-control-visible (D-257): calibration over our own pages

Audited at the D-257 head on `lead-ui/table-last-control` (main 43759318, ui v0.123.0): every `dist/demo/**/*.html` (47 files, 188 page runs: 1280 and 380 px, light and dark), `--settle 600 --product dataspring`, on worker-trial-3.

| Run | table-last-control-visible |
|---|---|
| all 47 demo files, 188 page runs, rule as first written | 2 (blocks/typed-value.html, 380 px, light and dark: a link in the last column of the DataTable block, 19 px "cut" at the scroll area's start side, behind the sticky first column) |
| tuning round 1: the scroll area is read at the end it is scrolled to only (the start side is one scroll back; a clipping ancestor such as a cell is still read on both sides) | 0 |

One tuning round, zero false alarms after it; the rule ships as an error. The first hit was not the fault the rule names: that column is wider than the room left beside the sticky first column, so at the far right its first characters sit under it, and one scroll back shows them. Fixture numbers: `test/fixtures/table-last-control-red.html`: `"Output"` in the last column of `div#steps` is cut by `details#out`, 12 px horizontally; green: 0 at 390, 1440 and 1920, light and dark.



## empty-width and page-overflow-x (D-259): calibration over our own pages

Audited on `lead-ui/audit-rules-width` (main c531c3ad, ui v0.123.0): every `dist/demo/**/*.html` (47 files), `--settle 600 --product dataspring`, on worker-trial-3. `--widths 1920,2560,390` (282 page runs, light and dark) for the two rules, then the default widths (188 page runs: 1280 and 380).

| Run | empty-width | page-overflow-x |
|---|---|---|
| first rule, 1920 and 2560 | 84 hits over 47 files (light, dark, two widths): chip lists, a chart legend, the org picker card, a 480 px form in a card, plus the 920 px frame pages | not run |
| tuning round 1: an inline chip or a flowing legend entry is not a row; a card on a narrow page, a combobox and a form in a card are narrow on purpose; a form counts only when 3 fields span it; a block that shares a row is read as the row | 26 per width, light and dark together (all in the 920 px frame, below) | not run |
| page-overflow-x first walk (a scroll frame's content skipped whole) | | 6 over 4 pages, naming a hidden label at 543 px of an 848 px page |
| tuning round 2: an absolutely positioned box whose containing block is outside the frame is read | 26 per width | 4 pages: blocks/data-table.html, blocks/typed-value.html, buttons.html (a visually hidden label, kit CSS fault, fixed with one line), brand/one-page.html (an A4 sheet of 794 px, by design) |
| after the `.visually-hidden` line, default widths 1280 and 380 over all 47 files | 0 (not read below 1920) | 1 page: brand/one-page.html at 380 and 390, light and dark (waiver proposal, none added) |

The 26 `empty-width` hits per width are real: the frame of a page without a table keeps 920 px (`.wrap`, D-250 lifts it only for a table), so a card stack or a list of rows at 1920 is 47.9 percent and at 2560 35.9 percent of the window. They are the page frame's, the faults tick nal asks the next PR to decide, not false alarms; the default audit never reads them (it runs 1280 and 380), so the demo gate is unchanged. Fixture numbers: `test/fixtures/empty-width-red.html` (table `div#rules` 548 px in 1920 px, 28.5 percent, one more block in the column), `empty-width-row-red.html`, `empty-width-green.html` (0 at 1920 and 2560, light and dark); `page-overflow-x-red.html` (one finding at 390), `page-overflow-x-label-red.html` (`span#label`), `page-overflow-x-green.html` (0 at 390 and 380, light and dark).

## cell-two-facts (D-260): calibration over our own pages

Audited on `lead-ui/audit-cell-two-facts` (base `lead-ui/audit-rules-width`, ui v0.123.0): every `dist/demo/**/*.html` (47 files), default widths 1280 and 380, light and dark, on worker-trial-3.

| Run | cell-two-facts |
|---|---|
| first rule | 20 distinct findings over 17 files: 18 in `ul.std-people` (a name span then a mailto link on one line, from `people()` in src/pages.ts: no-org, refused-not_a_member, refused-org_suspended, refused-product_off, refused-role_too_low, both languages) and 2 in an error summary ("skriv en hel mailadresse, fx navn@firma.dk", on index.html and in theme-preview.html's frame) |
| tuning: a sentence that gives an address as an example (an example marker before it, or five words or more besides it, a date counting as one word) is prose, not two facts | 18 left: the `std-people` rows |
| kit fault fixed (one line, `css/components.css`): `.std-people .name { display: block }`, the name is a block over the address | 0 |

The `std-people` hits are real: the same line carried a name and an address, and the address wrapped under the name only by chance. The markup is unchanged, so `test/bar.test.ts` still reads the same string. Fixture numbers: `test/fixtures/cell-two-facts-red.html` (6 cells and list rows, one finding each, at 1280 and 380) and `cell-two-facts-green.html` (0, light and dark, 1280 and 380).

## width-mismatch (D-294): calibration over our own pages

Run on `lead-ui/one-edge` (main c7e9d067, ui v0.127.0) on worker-trial-3: every `dist/demo/**/*.html` (47 files) and the design book (15 pages), at 390, 1280, 1440, 1920 and 2560 px, light (the rule reads boxes, no colours): 310 page runs. A fault is counted once per page and block, whatever the number of widths. Each one was looked at in the page.

| Run | faults named | right | wrong |
|---|---|---|---|
| main's CSS, the rule as first written | 14 | 9 | 5 |
| main's CSS, the rule as it ships | 9 | 9 | 0 |
| the fixed CSS, the rule as it ships | 0 | | |

- **What was wrong, and what changed.** The list of what is not read was written before the first run and has not grown. The code missed two entries of it. (1) A tag or a button is as wide as its words: on demo/index.html two links drawn as buttons, a row of removable tags and a row of cut-off tags (named for its end and for its widths) were read as cards. The first correction read the lines of text and still missed a tag with an icon; the second reads the height, and a box no taller than a control (44 px) is no block. (2) A band painted to the window's sides has no edge in the page: the browser tests found the book's marketing page (test/fixtures/book-marketing.html) named at 1280 and 1440 px, because its `main` is as wide as the window. What stands in a band is now a column of its own.
- **The 9 right ones, at 1920 and 2560 px:** in the book, tables 96 px short of the bar on pages 01, 02, 03 and 04, and samples 96 px short of the code blocks on 06 and 09; in the old brand guide, two card grids 326 and 272 px short of the panel above them; on demo/index.html at 2560 px, `.cards` 326 px short. None at 390, 1280 and 1440 px.
- **The faults of the consoles' walk, built again from the kit's classes with made-up data** (10 pages): the column 56 px short of the bar beside a menu and 320 px with the pages in the bar, a form's card 280 to 1776 px short, a card alone 392 px short of the row below it, a line on a paragraph 432 px short. All right. After the fix only the paragraph's line is left, which a product draws itself.
- **Fixtures of the other rules** (295 files, 380 and 1280 px): 14 files are named, all with a planted or bare layout (a 384 px card in a bare `main`, a bar in a frame over a `main` without one). They are no page anyone reads, and nothing was tuned for them.
- **Pages the rule had not seen** (11 pages that other people made with the kit: prototypes, a dashboard, an experiment; 390, 1280, 1440 and 1920 px, 44 page runs, the final rule, nothing changed after it): one box named, on 2 pages at 390 px. It is a dashed box around one switch, "view as administrator", 299 px wide above cards of 358. By the standard it is right, a drawn box that ends before the others; a person can also call it a control with a frame. Three of the 11 pages draw little without their server.
