# TEXTWRAP-REPORT (worker ui-tw, lead-brand t4g, branch ui-tw)

## Done, and what is NOT verified

- Kit CSS, the `text-wrap` audit rule, the tests, docs and D-162 are written and committed.
- **No browser on this box.** Chromium is not installed and `pnpm exec playwright install chromium` fails with no network (ECONNRESET to storage.googleapis.com). So:
  - **NOT run:** `test/audit.test.ts` (including my four new `text-wrap (D-162)` tests), `test/visual.test.ts`, the other browser tests, and `pnpm test:browser`. The new audit rule has never executed in a real Chromium. First thing to do on a box with a browser: `pnpm exec vitest run test/audit.test.ts -t "text-wrap"`.
  - **NOT produced:** the before/after pictures at 390 and 1280. `evidence/` does not exist and no lone-word case is named, because I could not render. I did not make one up.
  - `pnpm build` itself fails at the brand-PNG step (it needs Chromium). I ran the same build steps from a scratch script outside the repo (`/tmp/claude-1000/-home-dev-workspace-ui-tw/995bb8e5-d74a-4f78-b670-ae916f32284b/scratchpad/build-nopng.ts`): tokens, css, assets and the two `tsc` compiles to `dist/`, all but the brand PNGs and `brand/<product>/` copies, which my change does not touch. `test/build.test.ts` passes on that `dist/`. The runner's real `pnpm build` should give the same `dist/`.

## Premises in the brief that did not match the repo

- There is no `src/audit/policy.ts`, no `BASICS_RULES` list and no D-157 in this branch (the last decisions are D-155, D-156). I made the rule "error by default" the way `control-radius` and `control-height` are (D-156): `error: true` on every finding, so it is an error without `--basics-error`. There is no waiver list to name an entry in; an exemption would be a selector in the rule's source with a decision, as `EXEMPT` in control-radius. If t47's policy lands, this rule needs registering there.
- The kit already had `text-wrap: balance` on h1 to h3 and `pretty` on `p` and `.prose` (D-134). I added only what was missing.
- `.card-title` is not a kit class, so it is not in the CSS.

## Files changed

- `css/components.css`: base layer (bare elements, data-kit guarded, D-112): `h4 h5 h6` balance; `li dd figcaption blockquote` pretty. Components layer (next to `.prose`): `.notice-title .data-state-title .dialog-title .sheet-title .approval-title` balance; `.hint .notice-body .approval-summary` pretty. (My first cut put the classes in the base layer; `test/data-kit.test.ts` refused, so they moved.)
- `src/audit/basics-measures.ts`: new `textWrap()`, added to `basicsMeasures()`, rule name `text-wrap` in `BasicsRule`. `src/audit/types.ts` (rule name), `src/audit/audit.ts` (runs it in the page and each frame, like control-radius), `src/audit/args.ts` (help text).
- Tests: `test/fixtures/text-wrap.html` (red), `test/fixtures/text-wrap-green.html`, `test/audit.test.ts` (4 tests), `test/basics-measures.test.ts` (export list, always-an-error), `test/components.test.ts` (the CSS), `test/audit-rules.property.test.ts` (`textWrap` in `DOM_RULES`: never throws).
- Docs: `docs/usage.md`, `brand/README.md` section 5, `docs/decisions.md` D-162 (no version bump).
- Generated: `dist/components.css`, `dist/audit/*`, `dist/demo/brand/index.html`.

## The rule as written

`text-wrap`, always an error. Reads computed `text-wrap-style` (falls back to `text-wrap`).
- Headings: `h1`-`h6`, `[role=heading]`, `.notice-title`, `.data-state-title`, `.dialog-title`, `.sheet-title`, `.approval-title` must compute `balance`.
- Running text: `p`, `li`, `dd`, `figcaption`, `blockquote` must compute `pretty` or `balance`.
- One finding per distinct selector path and kind per page.
- Message: `a heading <h1> has text-wrap "wrap" (text-wrap-style wrap): its last line breaks where the window does` (running text: `running text <p> has ...`).
- Expected: `set text-wrap: balance (headings)` or `set text-wrap: pretty (running text), or balance`.
- Exempt: inside `code, pre, kbd, samp, textarea, [contenteditable], svg`; `text-wrap-mode: nowrap`; no text of its own (a `li` holding only a `p`; the `p` is read); one word or under 12 characters; and **anything inside a `[data-kit]` region outside a `[data-forspring-ui]` island** (my addition, as kit-leak does: that kit draws its own text, D-112; say if you want it checked there too).
- It does not count rendered lines: it checks every element that could wrap, as the brief allows.

## Commands run, real results

- `pnpm install --frozen-lockfile --offline`: ok (node_modules was missing in the worktree).
- build (scratch script, no PNGs): `built 44 files`.
- `pnpm typecheck`: clean.
- `pnpm exec biome check . --diagnostic-level=error`: clean (after `biome format --write` on two files I had written).
- `pnpm knip`: clean.
- `pnpm test:ci` equivalent (all but the browser files), run with the json reporter: 2260 tests, 2257 passed on the first run. The 3 that failed were mine: the data-kit guard test (classes in the base layer, fixed by moving them) and a regex in my own CSS test (fixed). I did not re-run the whole suite after those fixes. I re-ran `components`, `data-kit`, `basics-measures`, `build` and `audit-rules.property`: 134 of 134 pass. `pnpm test:ci` itself prints a large log and I used `vitest run` with the same excludes.

## Visual baselines expected to change (NOT regenerated)

Only elements that gained a value can move, and only where a heading below h3, a list item, `dd`, `figcaption`, `blockquote`, a notice, a title class, or a `.hint` wraps. By inspection, not by render, so treat it as a guess in both directions. All four variants (1280/380, light/dark) of each, `forspring` and `sitespring`:
- Likely: `notices-*`, `states-*`, `dialog-*`, `dialog-open-*`, `approval-*`, `explain-open-*`, `lists-*`, `connect-*`, `form-*` (hints), `lead-*`, `lead-open-*`, `standard-pages-*`, `sign-in-*`, `signals-*`.
- Unlikely: `bar-*`, `buttons-*`, `micro-*`, `product-marks-*`, `table-at-scale-*`, `tables-*`, `toast-*`, `toolbar-*`.
- The runner's `pnpm test:visual:update` will show the true set; look at every changed PNG (D-32).
