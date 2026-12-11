# RULES6 report, lane C (D-169): `focus-ring`, `accent-heading` (worker ui-r6c)

Both are basics measures in `src/audit/basics-measures.ts` (`focusRing`, `accentHeading`), run in the page and each direct frame, in `BASICS_RULES`, always errors (`error: true`).

## focus-ring
- **How:** the audit can run page code, so the measure focuses each `a[href], button, input:not([hidden]), select, textarea, summary, [tabindex>=0]` with `focus({ focusVisible: true })` (the page's `:focus-visible` rules apply), reads the computed outline/box-shadow, and returns focus to where it was. It does NOT read stylesheets. Side effect: the page's focus handlers run.
- **Thresholds:** outline width >= 2px, style not none, alpha > 0; or an outer box-shadow layer with spread >= 2px. Colour within 10 (max sRGB channel difference) of `--ring` (resolved through a probe span so `light-dark()` comes out per theme), OR contrast >= 3:1 against the nearest opaque ancestor background (white if none). Colours go through a canvas pixel so oklch/lab/color-mix work.
- **Finding:** `<a> "Pris" shows no focus ring: draw it with --ring (outline: 2px solid var(--ring)); it has no outline of 2px or more and no box-shadow ring` (the tail names the reason, or "its outline 2px is not the --ring colour and has under 3:1 against the surface"). One per selector path.
- **Exempt:** field whose wrapper (3 levels up) is `:focus-within` with an outline or box-shadow ring; a control still off the window or <= 1px once focused (skip link); disabled, `[inert]`, not visible.
- **Fixtures:** `test/fixtures/focus-ring-red.html` (outline none on link, button, field; faint `#e8e8e8` ring; 1px ring; a parked skip link that must not be found) -> 5 findings. `focus-ring-green.html` (--ring outline, box-shadow ring, dark 3:1 outline, wrapper ring, skip link) -> none.

## accent-heading
- **Thresholds:** heading computed colour equals `--primary` or an `--accent-<name>` property found in a stylesheet (exact sRGB match), and no descendant with text paints a different colour. `--accent` is NOT read: in this kit it is the neutral hover surface (`#e9e7e0`), not the product accent. (No `--accent-<name>` tokens exist in dist/tokens.css today, so in practice it is `--primary`.)
- **Finding:** `heading "Holm Snedkeri builds the kitchen" is wholly in the accent colour (--primary); use one accent word, never a whole heading`.
- **Exempt:** heading inside `.notice`, `.tag`, `.signal`, `[data-tone]`; heading inside any `a` (link heading); a heading with an accent child span/em/a/mark among ink text. One per selector path.
- **Fixtures:** `accent-heading-red.html` (h1, teal `--accent-teal` h2, h2 with all-accent children, `role=heading` div; plus the exempt cases) -> 4 findings. `accent-heading-green.html` -> none.

## Commands I RAN (real results)
- `pnpm --dir <wt> install --frozen-lockfile --offline --ignore-scripts` (worktree had no node_modules): ok.
- `pnpm --dir <wt> typecheck`: clean.
- `pnpm --dir <wt> exec tsc -p tsconfig.audit.json` (dist/audit rebuilt): ok.
- `pnpm --dir <wt> exec vitest run test/audit.test.ts -t "D-169"`: 5 passed, 266 skipped (includes the kit's `dist/demo/index.html` and `buttons.html` at 380/1280, light and dark: zero focus-ring/accent-heading findings).
- `vitest run test/basics-measures.test.ts test/audit-rules.property.test.ts`: 14 passed. (The property test's fake-DOM `basicsMeasures` first threw on `HTMLElement`; fixed with a duck-typed `'focus' in el`.)

## Could NOT run
- The whole `test/audit.test.ts` (brief forbids, ~17 min), `pnpm test`, `pnpm knip`, `pnpm lint:source`, visual tests, the other products' demo audits (`?product=<key>`), `pnpm build` (only the audit tsc). The new fixtures are not in the Node fake-DOM suite (`focusRing`/`accentHeading` are not added to the R1 per-rule list; they run through `basicsMeasures` there without throwing).

## False-alarm risks (honest)
- **focus-ring:** the kit's demo and button inventory are clean in the default product only; other products (accent colours) differ only in `--ring`, which the rule reads, so low risk. Third-party widgets or controls that move/hide themselves on focus may be mis-measured. A ring drawn on a wrapper two-plus levels up for a non-field control (e.g. a custom switch input hidden behind a label, focus ring on the `label` via `:has(:focus-visible)` or `input:focus-visible + label`) will be flagged on the visually-hidden input unless the input is <= 1px/clipped (it is skipped then) -- a 20px "hidden" input would trip it. `[tabindex]` custom widgets with a ring on a child are flagged. Kit's `.segmented-input + label` and `.switch` passed in the demo.
- **accent-heading:** a product whose brand wants an accent-coloured heading (a landing hero) trips it by design. A heading painted in the accent because it is dark-theme foreground equals accent only if tokens coincide (not in this kit). `getComputedStyle` of a heading with a gradient-clipped text colour is not read.
