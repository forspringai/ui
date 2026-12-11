# RULES5-REPORT (lane B, rules 4-5, D-168, branch ui-r5b)

Not part of the kit PR: the lead moves this file out.

## What was NOT run (read this first)
- No `node_modules` in this worktree and no browser: `pnpm typecheck`, `tsc -p tsconfig.audit.json`, `pnpm build`, vitest and every browser test were NOT run. Nothing here is compiled or tested.
- `dist/` is NOT rebuilt (dist/audit/basics-measures.js, audit.js, policy.js, types are stale). test/basics-measures.test.ts imports `dist/audit/basics-measures.js` for `contentWidth` and `oneH1`, and test/build.test.ts fails on a stale dist, until someone runs `pnpm build` (or only `pnpm exec tsc -p tsconfig.audit.json` if the PNG step fails) and commits dist.
- `docs/usage.md` and `docs/decisions.md` were edited by hand (they are sources).
- A first attempt to append the tests with a shell heredoc was refused by the box; the tests were added with Edit instead.

## 4. content-width
- Code: `contentWidth` in src/audit/basics-measures.ts; run in the page and each frame (audit.ts); in `basicsMeasures`; `error: true`; rule id in `BASICS_RULES` (policy.ts), `BasicsRule` and `Rule` types.
- Threshold: window width >= 1280 (wide breakpoint; at 380 nothing is read). Each direct child of every `main`: content width (border box less own side padding and border) must be <= 1200 + 1 px. No layout token holds 1200 (the wide breakpoint's description only says "about 1200 px"), so 1200 is a named constant citing brand/README.md:234 and marketing.md:40.
- Not repeated: the 80-character line (`measure`) and the 448/860 px paragraph caps. Only the block width of `main > *` is read, as the brief says.
- Exempt: out of flow (absolute, fixed), hidden, `display: contents`, script/style/template; and a band that paints a background colour or image when all its visible in-flow children fit in 1200 (the band-and-container pattern).
- Finding: `block "Vinterpriser" is 1280px wide; content stops at about 1200px` (named by aria-label, else first heading text up to 40 chars, else the path).
- Fixtures: test/fixtures/content-width.html (red: #wide-block, #bare-band) and content-width-green.html. Invented names only.
- Tests: audit.test.ts `content-width (D-168)` (2 tests); basics-measures.test.ts export, always-an-error, BASICS_RULES; property no-throw law (`contentWidth`).
- False-alarm risks: a full-bleed image or video as a direct child of main (flagged: no band exemption without a painted ground and children; waive by name, or wrap it); a band with a painted ground whose child is a full-width grid or table (flagged, which is intended); a table or code block wider than 1200 as a direct child (flagged). An app page with the sidebar is under 1200 at 1280, so it is quiet. A page whose `main` is not the content root (no main) is not read. Expected to trip: dist/demo/index.html if its main-level blocks have no max-width (the demo page holds its width in a wrapper, unverified); marketing-style fixtures (test/fixtures/marketing.html) if they set full-width blocks. Unverified: I could not render anything.

## 5. one-h1
- Code: `oneH1` in basics-measures.ts. Run by audit.ts on the PAGE only (`inPage(oneH1)`), never in a frame; deliberately NOT in `basicsMeasures` (a region/frame has no h1 of its own, so every product frame check would report "no h1").
- Counts `h1` elements that are visible (`checkVisibility`) and not inside `[role=presentation]` or `[role=none]`. `[role=heading][aria-level=1]` is not counted (brief says h1).
- Finding: one per page: `the page has no h1; a page has exactly one` or `the page has 2 h1 elements, the first two "A" (h1#first) and "B" (h1#second); a page has exactly one`. Error, in `BASICS_RULES`.
- Fixtures: one-h1-none.html, one-h1-two.html, one-h1-green.html (hidden h1, presentation specimen and an h1-less iframe, which must not count). Tests: audit.test.ts `one-h1 (D-168)` (3 tests); basics-measures.test.ts; property no-throw law.
- False-alarm risks, known from grep of the sources (not run):
  - `dist/demo/index.html` has TWO h1 (`Din konto`, and `Log ind på Forspring` in a specimen card, demo/index.ts:524 and :705). The demo audit tests (all seven products) will fail with this rule. Options: wrap the specimen in `role="presentation"`, or make it an h2 (then `pnpm build` and check test/visual baselines, since `.card h1` has its own size in css/components.css:1629). I did not change the demo because dist cannot be rebuilt here.
  - Fixtures with NO h1 (the audit tests that assert `r.ok` or "no finding" on them may now fail): alignment, bar-gap-heading, bar-gap-none, bar-gap-tint, basics, control-wrap-rows, control-wrap, ink, kit-class, kit-leak-html, kit-leak, lang-switch, layout, own-org-list, ui-basics. Fixtures with 2 or more h1: spa.html (3, but written by script into main, probably one at a time), viewport-spacing.html and viewport-spacing-green (one in the page, one in an iframe: fine, frames are not read), tasks.page.ts (2).
  - Pages that are fragments or partial views (a dialog, a region) have no h1 by design: they should be waived by name or not audited as pages.
  - Standard pages in dist/demo/pages and brand pages have one h1 each by grep.

## Commands run
- Read/grep only (git grep). Nothing built or executed.

## Decision
D-168 in docs/decisions.md (Lane A is D-167).
