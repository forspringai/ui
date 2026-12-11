# Fix report: lane ks4 (D-200)

Whole file `test/audit.test.ts` on this box after the fixes: **297 passed (297)**. `pnpm typecheck` clean, `biome check . --diagnostic-level=error` clean, `dist/audit` rebuilt with `tsc -p tsconfig.audit.json`. No baselines changed.

## 1. skip-link: a header and nav with no skip link: the first tab stop is the logo
- Finding: the rule fired correctly (error, "the first tab stop is <a> "Forspring", not a skip link"). Only the selector differed: the test expected `header.bar > div.wrap > a.brand`, the fixture's real one is `header.bar.bar-one-row > div.wrap.bar-inner > a.brand`.
- Verdict: neither rule nor fixture; the test expectation was written without a browser run. The rule is not weakened.
- Change: expected selector in `test/audit.test.ts`.
- Result: 1 passed.

## 2. the demo page: the confirm page and the open dialog pass
- Finding: skip-link, "stays off the window when focused (x -9999)", at 1280 and 380, selector `body.has-menu > a.skip`, on the `?open=delete-site` URL. The static `delete-site.en.html` is fine (focused x = 8).
- How I know: in Chromium, `a.skip.focus()` with the modal dialog open leaves `document.activeElement !== a`, x stays -9999 (`dialog[open]` true). A modal makes the rest of the page inert, so focus cannot land.
- Verdict (a): the RULE misread. A skip link behind an open modal cannot take focus and nobody tabs to it.
- Change: `skipLink()` in `src/audit/basics-measures.ts` returns nothing when `dialog:modal` is present. New fixture `test/fixtures/skip-link-modal-green.html` (the `skip-link-hidden` page plus an open modal) and a test. `skip-link-hidden` still fails as before, so the rule still catches a hidden skip link on a page with no modal.
- Result: skip-link tests 5 passed; the confirm test passed.

## 3 and 4. help panel (D-136): ui-audit with --basics-error on the help, both case lists
- Finding: they pass now (22 passed for "the help panel"). I did not change anything for them.
- Probable cause (not proven): the `dist/audit/*` files were stale against `src/audit` when these ran; the rebuild (`tsc -p tsconfig.audit.json`) is the only relevant change. I did not re-run on the old dist to confirm.

## Also
- Biome format fixes in `src/audit/basics-measures.ts` and `test/audit.test.ts` (from the WIP commit).
- `dist/audit/*` committed with the sources (they also carry the earlier uncommitted WIP rebuild: `audit.js`, `policy.js`, `types.d.ts`).
- Not committed: `box-audit.sh`, `FIX-BRIEF.md` (not mine).
- Category (c) (another rule failing on main): none found.
