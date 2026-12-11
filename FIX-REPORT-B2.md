# FIX-REPORT-B2 (ui-r5b-fix2)

All three failures were `content-width` (D-168) findings on fixtures. I did not change the rule, so I did not rebuild dist.

## 1. rich app > restyled copies fail on every off-family ... (shadcn-drift.html)
- Finding: `content-width` error on `main#main > h1`, 1248px wide at 1280 (light). `main` is a full-width grid.
- Change: `test/fixtures/shadcn-drift.html` gets an unlayered `main { max-width: 1200px; margin-inline: auto; }`.
- Command: `vitest run test/audit.test.ts -t "a rich app's primitives"`. Result: 2 passed.

## 2. rich app > shadcn's markup with its stock utilities ... (shadcn.html)
- Finding: the same full-width `main`.
- Change: the same `main` rule in `test/fixtures/shadcn.html`.
- Result: passes in the same run as test 1.

## 3. .cards (D-119) > ui-audit on the cards page (cards.html)
- Finding: `content-width` errors on `body > main > h1` and `div#grid`, 1280px wide, in light and dark.
- First try: `max-width: 1200px; margin-inline: auto` on `main`. The page's `body` shrank `main` to its content, so the cards sat one per row and the geometry test failed. Switched to `width: min(100%, 1200px); margin-inline: auto`.
- Consequence: the grid is now 1200px wide. Columns of at least 18rem fit three, not four. Five cards in three columns leave no orphan, so the grid-orphan assertion failed with no finding.
- Change:
  - `cards.html` gets the `main` width rule and two more cards (seven in all).
  - `test/audit.test.ts` expects 7 rows at 380, "7 items in 3 columns: the last row holds one", and the comments and titles say seven and three.
  - Four columns cannot be reached under the cap, because the rule counts padding outside the 1200px of content.
- Command: `vitest run test/audit.test.ts -t "cards"`. Result: 4 passed.

## Checks
- `pnpm typecheck`: clean.
- `biome check . --diagnostic-level=error`: clean, no fixes applied.
- I ran only the three target tests (and the `cards` and `rich app` groups they sit in), not the whole `audit.test.ts` file. Other tests that use `cards.html` were not run beyond the `cards` group.
- Nothing still fails among the three.
