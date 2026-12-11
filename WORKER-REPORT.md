# Worker report: forspring/v9q (suite-row, D-201)

Built and committed, but the browser tests could NOT be run on this box.

blocked: `pnpm --dir /home/dev/workspace/ui-v9q exec vitest run test/audit.test.ts -t "suite-row \(D-201\)"` and `pnpm build`
Cause: Chromium (playwright chromium_headless_shell-1248) fails to launch: `error while loading shared libraries: libnspr4.so`. I did not try to install system packages. Because `pnpm build` also needs Chromium, `dist/` is missing, so test/basics-measures.test.ts (which reads dist/) was not run either.

Passed here: `pnpm typecheck`, `pnpm knip`, `pnpm lint:source`, `vitest run test/suite.test.ts` (7 tests, includes the two drift tests).
NOT run: test/audit.test.ts "suite-row (D-201)", "D-164", test/basics-measures.test.ts.

Notes for the lead:
- `-t "suite-row (D-201)"` is a regex in vitest: the parentheses must be escaped (`suite-row \(D-201\)`) or it matches nothing.
- `new URL(href).href` adds a trailing slash to a bare origin, so the wrong.en finding reads `AppSpring links to https://appspring.app/ on an English page; expected https://appspring.app/en/`.
- wrong.en puts the Danish URL on AppSpring (not SiteSpring) because the test runs with product sitespring, where SiteSpring must be plain text.
- "No footer" finding uses selector `body`.
- Needed `pnpm install --frozen-lockfile --offline` (the worktree had no node_modules).
