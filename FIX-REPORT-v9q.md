# FIX-REPORT-v9q (D-201 suite-row, whole-file browser failures)

## 1. suite-row (D-201) > a footer with links and no row is one error

- Real finding: `AssertionError: expected [ 'error body > footer' ] to deeply equal [ 'error footer' ]`. The rule fired correctly: one error, on the footer, with the right message. Only the selector string differed.
- Verdict: not the rule, not a fixture. The test expectation was wrong. It was written without a browser.
- How I know: `suiteRowCheck` builds its selector with the same `path()` helper that 31 other measures in `src/audit/basics-measures.ts` use. It stops at `documentElement`, so `body` is included and a direct child of body reads `body > footer`. The fixture `test/fixtures/suite-row-missing.da.html` has a bare `<footer>` under `<body>`, and the footer has no suite row. The rule is right to flag it, and `body > footer` is the shared convention.
- Change: `test/audit.test.ts`, the expectation `'error footer'` became `'error body > footer'`. No rule, fixture, dist or baseline change.
- Commands and results:
  - Before: `vitest run test/audit.test.ts -t "a footer with links and no row is one error"` gave 1 failed, 296 skipped.
  - After: `vitest run test/audit.test.ts -t "suite-row"` gave 5 passed, 292 skipped.
  - `pnpm typecheck` was clean. `biome check . --diagnostic-level=error` was clean.
  - dist was not rebuilt because the rule did not change. The uncommitted dist/ changes in the worktree were already there and I left them alone.
- Still failing: nothing in the suite-row group. I did not run the rest of `test/audit.test.ts`, only the one failing test and then the suite-row group.
