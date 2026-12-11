# RULES7 report, lane F (decision D-175): `doll-min-size` and `one-lockup`

Worker ui-r7f, branch ui-r7f. Both rules are basics, always errors (D-157), in `basicsMeasures()` (every profile), run in the page and in each frame, exported as `dollMinSize` and `oneLockup` from `@forspring/ui/basics-measures`. No version bump. The lead moves this file out of the PR.

## doll-min-size (inventory row 20, README:36, marketing 81)

- **Threshold:** a rendered mark under 16 px tall, 0.5 px tolerance (15.5 passes). Height is the rendered box (`getBoundingClientRect`).
- **Finding text:** `the doll is 12 px tall; the smallest is 16 px` (`the product mark is 14 px tall; ...` for a `.product-mark` tile). Expected: `at least 16 px tall (--space-4)`.
- **What is a mark** (read from the kit's markup): `svg.mark` (the kit's `mark()`), `.product-mark` (read as the tile, so the doll inside is not read twice), `[data-forspring-mark]`, an `img` whose src is `/brand/<product>/mark|logo|icon-512...` or has "doll" in it, and an element whose `background-image` is one of those files.
- **Not read:** a favicon `<link>`, `.app-logo` (the customer's picture), anything not rendered (display none, no box), anything in defs/symbol/mask/clipPath/pattern, anything in a region's own kit (`[data-kit]` outside a `[data-forspring-ui]` island).
- **Why:** README says the head, the eyes and the coil are the doll; below 16 px they run together.
- **Fixtures:** `test/fixtures/doll-min-size.html` (inline doll 12 px, brand image 10 px, product-mark tile 14 px: three errors), `doll-min-size-green.html` (16 px, 15.7 px, 24 px tile with a 12 px doll inside, a hidden doll, a doll in defs, a 12 px `.app-logo`, a favicon link: nothing).

## one-lockup (inventory row 36, marketing 82)

- **Threshold:** two or more lockups in the page body (a document, so a region frame is its own surface). One finding, naming the count and the first three paths.
- **Finding text:** `2 lockups in the page body, outside the bar and the footer (a#body-lockup, p > img, ...); one per surface`. Expected: one lockup per surface; say the rest in words.
- **What is a lockup:** a `.brand` link, an `img` of `/brand/<product>/logo*` (or "lockup" in the name), `[data-forspring-lockup]`, `.lockup`, `svg.lockup`, or a bare `.word` outside all of those. Nested ones count once (outermost).
- **Not counted:** inside `.bar` (the bar's own lockup is the one), `footer` / `[role=contentinfo]` (the suite row), `.product-mark` tiles, a `[data-lockup-sample]` figure, hidden ones, a region's own kit.
- **Conservative choice (as the brief asked):** the selectors cannot tell a product mark in a list of products from a lockup except by the wordmark, so only marks WITH a wordmark count. A bare doll (`svg.mark` outside `.brand`) and the suite grid's `productMark()` tiles are never lockups. A lockup drawn by a product as an inline `svg` with no class from the list, or as a `div` with a doll and a text wordmark that is not `.brand`, `.lockup` or `.word`, is NOT seen (a miss, not a false alarm).
- **Kit change needed to keep the kit's own page clean:** the brand guide shows the Forspring lockup twice (light and dark ground, `demo/brand-visual.ts`). That figure now carries `data-lockup-sample`; `dist/demo/brand/index.html` rebuilt. The attribute is the documented way to show a lockup as a sample.
- **Fixtures:** `test/fixtures/one-lockup.html` (bar lockup + `.brand` link + logo image in the body: one error, count 2), `one-lockup-green.html` (bar lockup, one body logo, footer lockup, suite row of tiles, a sample pair: nothing).

## Tests I RAN (real results)

- `pnpm --dir <wt> typecheck`: pass.
- `pnpm --dir <wt> build`: ran, dist rebuilt (the brand guide page and `dist/audit/*` changed, nothing else).
- `pnpm --dir <wt> exec vitest run test/basics-measures.test.ts test/audit-rules.property.test.ts`: 2 files, 14 tests passed (export of both functions, both always-error, the no-throw law over generated boxes).
- `pnpm --dir <wt> exec vitest run test/audit.test.ts -t "doll-min-size \(D-175\)"`: 3 passed, 288 skipped (red, green, kit demo + button inventory + brand guide at 380 and 1280, clean).
- `pnpm --dir <wt> exec vitest run test/audit.test.ts -t "one-lockup \(D-175\)"`: 3 passed, 288 skipped (red, green, same kit pages clean).
- `pnpm --dir <wt> test:ci`: 66 files, 2344 passed, 2 skipped (includes the dist-stale test).
- `pnpm --dir <wt> knip`: clean.

## What I could NOT run

- The whole `test/audit.test.ts` (brief: never whole), `test/visual.test.ts`, and `pnpm lint:source`. The seven-product demo audit (`?product=<key>`) is not run by me except through the two named describe blocks, which audit the default demo, buttons and brand guide only.

## False-alarm risks (honest)

1. **`.product-mark.small` draws a 12 px doll** (`--space-3`) inside a 24 px tile, under README's 16 px. The rule reads the tile (24 px), so the kit passes, but strictly the doll there IS 12 px. That is a real kit/README conflict; the fix is `.product-mark.small .mark { 16px }` in the CSS (visual baselines change), left for the lead. Say so if you would rather the rule read the doll: it would then fire on the demo's "off" product rows.
2. **Brand-file `img` height is the whole lockup box**, not the doll inside it (a `logo.svg` carries clear space), so a `logo.svg` at 20 px tall has a doll under 16 px and is NOT flagged. Under-reports; it never over-reports.
3. **`one-lockup`:** a page with a bar-less marketing header (`.brand`) plus a hero logo image will fire, correctly. A deliberate second lockup (a partner strip) needs `data-lockup-sample` or a named waiver. A customer's own `.brand` class in a product's CSS (the class name is common) outside the bar would count as a lockup: a name collision I cannot rule out; a waiver names it.
4. The kit's own pages checked: demo index, buttons inventory, brand guide: no finding. `brand/one-page.html`, the standard pages and the seven-product demos were not run through the rules.
