# Fix brief: lane B (content-width, one-h1) browser test failures (lead-brand t4g; item 7; Sonnet)

## SHELL FORM FIRST (box rules; a stopped call is not retried in another shape)
NEVER cd. Use `git -C <path>`, `pnpm --dir <path>`, Grep/Read/Glob tools, Write/Edit for every file change (never heredocs, sed, python). One plain command per call; no `$(...)`, loops, `;`, `&&`, `||`, redirects, brace lists or env prefixes except `CI=1`. If a call stops, do NOT retry another shape: name it in your last message and go on. COMMIT before you stop. No push, no gh. A browser exists on this box now (Chromium via Playwright): you CAN run the audit tests: `pnpm --dir /home/dev/workspace/ui-r5b exec vitest run test/audit.test.ts -t "<test name part>"` (one or two names at a time; the whole file takes ~17 minutes: do NOT run it whole).

## State
Branch `ui-r5b` (worktree /home/dev/workspace/ui-r5b): two audit rules written by another worker without a browser: `content-width` and `one-h1` (D-168, src/audit/basics-measures.ts, tests in test/audit.test.ts "content-width (D-168)" and "one-h1 (D-168)"). The whole `test/audit.test.ts` ran on this box: 20 failed of 268. The failing tests (names):
- the demo page: passes as appspring / dataspring / flowspring / forspring / pulsespring / sitespring / spring (7); "passes at 1280 and 380 px, light and dark, with no --allow-spacing (D-14)"; "the confirm page and the open dialog pass"; "without anchor positioning the menus still open at their trigger"
- the bin: "audits the demo from dist/ and exits 0; the fixture exits 1"; "--cookie-env: audits a signed-in page, and the cookie is in neither output"
- signed-in and refusal pages: "a 403 fails unless --allow-status names it"; "--cookie-env's session reaches the page and its stylesheets and fonts; without it the page is a 401"
- single-page apps (D-16): "--settle waits for a page that draws on a timer..."
- .cards (D-119): "ui-audit on the cards page: no error; grid-orphan advises..."
- a rich app's primitives (--rich-app): 2 tests ("restyled copies fail on every off-family radius..." and "shadcn's markup with its stock utilities ... passes...")
- content-width (D-168): its own 2 tests (red page; "the same page with every block held to 1200 px has no finding").
Most are probably `one-h1` hitting the kit's own pages: `dist/demo/index.html` (source demo/index.ts around lines 524 and 705) has TWO h1 (`Din konto` and `Log ind på Forspring` in a specimen card), and several fixtures in test/fixtures have no h1.

## Do, in this order (smallest honest change each; report which you chose)
1. First get the actual finding for ONE failing test of each group (run it, read the AssertionError: which rule, which selector). Do not guess from this list.
2. DEMO: the page must have exactly one h1. The specimen card's second heading should become a non-h1 (an h2, keeping its look via the class it already uses; if the look depends on the tag, wrap the specimen in `role="presentation"` and say why). Rebuild dist (`pnpm --dir /home/dev/workspace/ui-r5b build`; if the brand-PNG step fails say so) and re-run the demo tests. Visual baselines may change: do NOT regenerate them, list the names.
3. one-h1 `no h1` case: the rule must only report "no h1" for a document that is a PAGE: it has a `<main>` landmark. A document with no `<main>` is a fragment (fixtures, partial views) and is exempt for the "no h1" case; "two or more h1" is always reported. Change the rule's code, its doc comment, usage.md and D-168 text accordingly, and add a fixture/test for the fragment exemption. Then re-run the failing groups; for each fixture that HAS a `<main>` and no h1 and still fails: add an `<h1>` to that fixture (minimal text, invented). If more than 8 fixtures need that, STOP and report the count and names instead.
4. content-width: the "green" fixture/test fails because its `main > h1` is 1280 px wide: put the blocks inside `main { max-width: 1200px; margin-inline: auto }` in the green fixture (it is the fixture that is wrong: a full-width main with a full-width block IS the finding). Check the red test's expected selectors (`section#bare-band`, `section#wide-block`) against what the rule really prints (the path helper stops at the first id: `section#c`, not `main > section#c`) and fix the EXPECTATION to the real output when the rule is right.
5. rich-app tests: read the finding; if the cause is a fixture without h1 and with `<main>`, add an h1; if the cause is `content-width` on a shadcn page that is legitimately full width, do NOT silence the rule: report it.
Run each fixed group's tests (`-t`) and `pnpm --dir /home/dev/workspace/ui-r5b typecheck`, `pnpm --dir /home/dev/workspace/ui-r5b exec biome check . --diagnostic-level=error`.

## Report
`FIX-REPORT-B.md` in the worktree root, committed (the lead moves it out of the PR): for each group: the real finding, what you changed (file), the command and its real result; which tests still fail and why; baselines expected to change. Decision text stays D-168.
