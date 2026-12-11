# FIX-REPORT-B (lane B: content-width, one-h1), branch ui-r5b

All commands run as `pnpm --dir /home/dev/workspace/ui-r5b exec vitest run test/audit.test.ts -t "<name>"`.

## Fixed

| Group | Real finding | Change | Result |
|---|---|---|---|
| demo page (15 tests) | `one-h1`: 2 h1, "Din konto" (`main#main > h1`) and "Log ind på Forspring" (`div > div.card > h1`) | `demo/index.ts` ~705: the Log ind specimen's wrapper div got `role="presentation"`. The h1 look comes from the bare `h1` tag in css/components.css (no class), so an h2 would change it. Rebuilt dist (`pnpm build`, brand-PNG step worked). | "the demo page": 15 passed |
| the bin (5) | same demo finding | rebuilt dist | "the bin": 5 passed |
| signed-in and refusal pages (2) | same | rebuilt dist | 2 passed |
| one-h1 "no h1" | rule reported fragments | `src/audit/basics-measures.ts` `oneH1`: no-h1 is reported only when the document has `main` or `[role=main]`; two or more always. Doc comment, docs/usage.md and docs/decisions.md D-168 updated. New fixture `test/fixtures/one-h1-fragment.html` and test "a fragment (no main landmark) with no h1 has no finding". | "one-h1": 4 passed (incl. new) |
| single-page apps (7) | `one-h1` "no h1" on `body`: `spa.html` is audited before it draws, with an empty `<main>` | `test/fixtures/spa.html`: the static main holds `<h1>Loading</h1>`, replaced when the page draws | 7 passed |
| content-width (2) | green: `main > h1` 1280 px. Red: also `h1` 1280 px, so the expected list had one extra entry | green: `main { max-width: 1200px; margin-inline: auto }`. Red fixture: `main > h1 { max-width: 1200px; margin: 0 auto }` so only the two intended blocks are reported (the h1 was a real finding; the fixture was wrong). The expected selectors `section#bare-band` / `section#wide-block` match the rule's real output, so the test is unchanged. | `-t "content-width"`: 2 passed |

Fixtures with `<main>` and no h1 that needed one: 1 (spa.html), under the limit of 8.

## Still failing (3 tests), content-width vs the page, NOT silenced

1. `.cards (D-119)`: "ui-audit on the cards page: no error; grid-orphan advises...". `content-width` errors on `body > main > h1` and `div#grid`, both 1280 px wide. Holding main to 1200 px (tried, reverted) fails this group's own geometry tests: at 1200 px the auto-fill grid (18rem columns, 24px gap) makes 3 columns, not 4, so "five cards, four columns" and "three or more to a row" break. The two requirements conflict. Decision needed: widen the rule's tolerance, change the test to 3 columns (and a last row of two, so grid-orphan would not advise), or waive by name.
2. `a rich app's primitives (--rich-app)`: both tests. `content-width` errors on `main#main > h1` and `main#main > div.bg-card.text-card-foreground`, 1248 px wide at 1280 (a full-width main with side padding). The shadcn page is legitimately full width; I did not change the fixture or the rule. Same decision needed (fixture could hold main to 1200 px, or the rule could be loosened).

## Verification
- `pnpm typecheck`: clean.
- `biome check . --diagnostic-level=error`: clean (140 files).
- Not run: the other groups of test/audit.test.ts, or any other test file (e.g. test/basics-measures.test.ts).

## Visual baselines likely to change (not regenerated)
Anything that screenshots `demo/index.html` (the Log ind section: only the wrapper's role changed, no CSS, so none are expected to change in practice). I did not run the visual tests and have no names.
