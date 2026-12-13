# Spike: element role to ladder step (inventory row 13)

Question: is there a small set of element roles whose type step is certain enough that a size on another step is an error? `font-size` (audit.ts) already requires every size to sit on some ladder; this is only about WHICH step. No src or test change; no D-number.

**Verdict: BUILD, narrowed.** The README table as written is NOT usable as a map: the kit's own demos put 329 table heads, 539 table cells and 348 meta lines off it. Six roles hold with under one false alarm per page (below). Everything else stays out.

## Method

Throwaway Playwright script (scratchpad, not committed), after `pnpm build`. A static server over the repo root (as test/audit.test.ts does), light theme, widths 1280 and 380. Every visible element with its own non-blank text node (not `.visually-hidden`, not zero-size) is one text element; its role comes from the map's selectors, its size from `getComputedStyle().fontSize`, and "on the step" means within 0.5 px.

Pages (39, at 2 widths = 78 page-widths; 10,722 text elements):

- the seven product demos `dist/demo/?product=<forspring|spring|sitespring|dataspring|appspring|flowspring|pulsespring>`
- `dist/demo/buttons.html`
- all 29 `dist/demo/pages/*.html`
- `test/fixtures/shadcn.html` (it links `dist/shadcn.css` itself, as the `--rich-app` test loads it; the flag only switches checks on, it changes no CSS)
- `test/fixtures/marketing.html` (it carries the marketing ladder's tokens; measured against that ladder in its own section)

Caveat that matters for the verdict: 37 of the 38 non-marketing pages are the kit's own output on ONE stylesheet. A 100% there says the kit is self-consistent, not that a product's own CSS would be. The only outside sample is shadcn.html (4 table heads, 8 cells, 2 h1, 2 h2, 2 p).

## Map tried (README section 5 as written)

| Role (selector) | Step | px |
|---|---|---|
| `th`, `[role=columnheader]` | chrome.label | 11 |
| `.tag`, `.chip` | chrome.label or chrome.meta | 11 or 12 |
| `td` / `[role=cell]` | chrome.body | 14 |
| `.hint` | chrome.title | 13 |
| text inside `footer` | chrome.meta | 12 |
| `.meta` | chrome.meta | 12 |
| `h1` | content.h1 | 30 to 40 |
| `h2` (in main, or boxed) | content.h2 | 21 |
| `h3` | content.h3 | 18 |
| `p` | content.body or chrome.body | 15 or 14 |

Which step the kit uses where (from `rg -n "font-size" css/components.css` and the measurements): table heads 12 (meta), table cells 15 (content body), `.meta` 13 (content small), `.chip` 14, `.tag` 11 (label), `.hint` 13 (title and content small coincide), footer 12, `legend` 14, `.field` label 14, `fieldset label` 15, `dt` 12, `summary` 13 or 14.

## Result against the README map

Kit pages (37 pages, 74 page-widths) and, apart, shadcn.html.

| Role | Kit n | On step | Share | Off, page-widths | Sizes found (px: count) |
|---|---|---|---|---|---|
| th | 329 | 0 | 0% | 16 of 74 (9 pages) | 12: 329 |
| tag | 180 | 180 | 100% | 0 | 11: 180 |
| chip | 32 | 0 | 0% | 16 | 14: 32 |
| td | 539 | 0 | 0% | 14 | 15: 539 |
| hint | 30 | 30 | 100% | 0 | 13: 30 |
| footer | 172 | 172 | 100% | 0 | 12: 172 |
| .meta | 348 | 0 | 0% | 68 (34 pages) | 13: 348 |
| h1 | 88 | 88 | 100% | 0 | 30: 75, 40: 13 |
| h2 in main | 300 | 296 | 98.7% | 4 | 21: 296, 18: 4 |
| h2 boxed (card, dialog, aside, nav, form) | 102 | 102 | 100% | 0 | 21 |
| h3 in main | 172 | 172 | 100% | 0 | 18 |
| p in main | 726 | 582 | 80.2% | 20 | 12: 22, 13: 60, 14: 58, 15: 524, 16: 62 |
| p boxed | 376 | 194 | 51.6% | 48 | 11: 40, 12: 18, 13: 110, 14: 14, 15: 180, 16: 14 |
| p other (bar, header) | 84 | 0 | 0% | 42 | 11: 84 |

shadcn.html: th 4 at 12 (README 11: off), td 8 at 14 (on), h1 2 at 18 (the Reports title; off), h2 boxed 2 at 21 (on), p boxed 2 at 13 (off).

marketing.html, against the marketing ladder (h1 48 to 72, h2 30 to 36, h3 24, lede 20, eyebrow 13, body 15): every element is on it (h1 48 at 380 and 64 at 1280, h2 30 and 33.28, h3 24, lede 20, eyebrow 13, body 15). Against the product map nothing matches, as expected, so a rule must pick the ladder first (`--marketing`) and map by class (`.eyebrow`, `.lede`), not by tag: a bare `p` is 13, 15 or 20 there.

Not mapped, for scale: 1,012 `code` at 13, 798 `span` at 14, 728 `a` at 15, 584 `span` at 15, `label` 294 at 14 and 168 at 15, `dt` 164 at 12.

## Top mismatch kinds (README map, kit + shadcn)

Only 14 kinds exist; the rest of the 20 are unmapped tags, not mismatches.

| # | Role | Found | Expected | n (pages) | Example selector | Judgment |
|---|---|---|---|---|---|---|
| 1 | td | 15 | 14 | 539 (7) | `table > tbody > tr > td.num` | false alarm: the kit sets cells on content body; README is the stale side |
| 2 | .meta | 13 | 12 | 348 (34) | `a.org-picker-row > span.org-picker-text > span.meta` | false alarm: meta lines are content small in a page, chrome meta in a table |
| 3 | th | 12 | 11 | 333 (9) | `table > thead > tr > th` | false alarm: kit heads are 12 (meta), 11 is for tags and group labels |
| 4 | p boxed | 13 | 14 or 15 | 112 (14) | `div.card > form.form > div.field > p#email-error` | false alarm: hints and errors, small text by design |
| 5 | p other | 11 | 14 or 15 | 84 (21) | `details.bar-menu > div.bar-panel > p.bar-panel-label` | false alarm: a label written as a `p` |
| 6 | p main | 16 | 14 or 15 | 62 (10) | `main#main > p.lede`, `div.data-state > p.data-state-title` | false alarm: lede 16 is on the content ladder |
| 7 | p main | 13 | 14 or 15 | 60 (9) | `div.notice-body > p.error-ref`, `section > p.fine` | false alarm: `.fine` small print |
| 8 | p boxed | 11 | 14 or 15 | 40 (18) | `nav.menu-side > div.menu-group > p.menu-label` | false alarm: a group label (README: label 11) |
| 9 | chip | 14 | 11 or 12 | 32 (8) | `nav.table-filters > ul > li > a.chip` | false alarm or README fault: the chip is a filter control at 14; the README line "chips: meta 12" disagrees with the kit |
| 10 | p main | 12 | 14 or 15 | 22 (10) | `section#approve-reminders > p.approval-kicker` | false alarm: a kicker |
| 11 | p boxed | 12 | 14 or 15 | 18 (9) | `div.table-foot > nav.pagination > p.pagination-range` | false alarm: table footer meta |
| 12 | p boxed | 16 | 14 or 15 | 14 (7) | `div.card > p.lede` | false alarm: lede |
| 13 | h2 main | 18 | 21 | 4 (2) | `section#proposal-2041 > h2#proposal-2041-title` (approval pages) | open: a card title written as an h2; judged false alarm (it is h3's step on purpose), but it is the one real h2 mismatch |
| 14 | h1 | 18 | 30 to 40 | 2 (1) | shadcn.html `main#main > h1` "Reports" | judged FAULT: a page title at the h3 step; an app page may want a smaller h1 though (open question 3) |

The `p` roles are the worst: five of the kinds are a `p` carrying a class that already says what it is (`.fine`, `.lede`, `.menu-label`, `.error-ref`, `.approval-kicker`). Tag is not a role; the class is.

## Narrowed map (under 1 false alarm per page)

Measured on the kit with the kit-observed steps (the README step where the kit agrees, the kit's step where the README is stale):

| Role | Step | n | Off | Per page-width |
|---|---|---|---|---|
| `.tag` | label 11 or meta 12 | 180 | 0 | 0 |
| `.hint` | title 13 | 30 | 0 | 0 |
| `footer` own text | meta 12 | 172 | 0 | 0 |
| `h1` | 30 to 40 (marketing: 48 to 72) | 88 | 0 | 0 |
| `h2` in main or boxed | content h2 21 | 402 | 4 | 0.05 |
| `h3` in main | content h3 18 | 172 | 0 | 0 |

Kept out because the README and the kit disagree, so a rule would be wrong on the kit itself: `th` (README 11, kit 12; accept 11 or 12, which is a two-step set and only says "not 14"), `td` (README 14, kit 15; accept 14 or 15), `.meta` (accept 12 or 13), `.chip`, and every `p`.

Honest limit: 0 false alarms on the kit is mostly the kit agreeing with its own CSS. The rule would earn its keep on a product's OWN markup, which this spike could only sample with shadcn.html (one h1 fault, th at 12). Ship it as `review` severity first.

## If BUILD: the rule

- id: `ladder-role`
- finding text: `<h2> "Spring vil opdatere appen" is 18 px; a page section heading is the content h2 step, 21 px (--text-content-h2)`; others in the same shape: `<h3> "Navn" is 21 px; a block heading is the content h3 step, 18 px (--text-content-h3)`; `<footer> text is 14 px; footer text is the chrome meta step, 12 px (--text-chrome-meta)`; `.tag "Ny" is 14 px; a tag is the chrome label or meta step, 11 or 12 px`
- where: a basics measure in `src/audit/basics-measures.ts`, reading each element's own text and computed size, with the map as a table in `types.ts`; severity `review` in `policy.ts`; wiring list as for any rule (audit.ts, test/audit.test.ts, fixtures `ladder-role-red/green`, docs/usage.md, docs/decisions.md). Under `--marketing` the map is swapped for the marketing ladder and keyed by class, not tag.
- the next plan numbers it from D-188 up.
- skip: `[data-kit]` internals already held by kit rules, hidden or zero-size text, an h2 or h3 with a class from the kit that sets its own step (`.card-title`).

## Open questions (not mappable)

1. A heading inside a card: h3 18, h2 21 or chrome title 13? The kit has h2 boxed at 21 (102) and h3 at 18 (172) in the demos, but the approval card's h2 is 18. No tag-only answer; needs the class or the nesting depth.
2. `p` anywhere: 11 to 16 across 1,186 elements, each by class (`.lede` 16, `.fine` 13, `.menu-label` 11, `.approval-kicker` 12). Needs a class map or none.
3. h1 on an app page: 30 to 40 everywhere in the kit, but shadcn's Reports title is 18. Is a dense app page allowed a smaller h1 (content h3) or is that the fault?
4. Table head: README 11, kit 12. Which is the rule? The README table should be changed to the kit's value, or the CSS to the README's, before any rule; that is a brand decision, not a spike's.
5. Table cell 14 or 15, `.meta` 12 or 13: the same README-versus-kit split.
6. `.chip` at 14: a control (filter) or a tag (README meta 12)?
7. A bare `span`, `a`, `label`, `legend`, `dt`, `summary`: inherit their size from the parent by design; no role.
8. Marketing: map by class (`.eyebrow`, `.lede`), not tag; the marketing ladder has h2 and h1 as fluid ranges, so "within 0.5 px" must become "inside the range".
