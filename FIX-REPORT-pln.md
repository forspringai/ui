# Fix report: lane pln (D-202, signin-link)

## Failure 1: signin-link > red with --signin-url /login

Command: `pnpm --dir /home/dev/workspace/ui-pln exec vitest run test/audit.test.ts -t "signin-link"`

Real finding: the rule is right and the fixture is right. The test's expectation was wrong.
AssertionError: expected `['error body', 'error body']` to equal `['error header.bar', 'error footer']`.
I printed the findings: both are real, `selector` is `body > header.bar.bar-one-row` and `body > footer`, messages
"header has no link to the sign-in (/login)" and "footer has no link ...". The red fixture has a header with no
`/login` link and a footer linking `/log-ind`, so exactly two errors is correct. The test took
`selector.split(' > ')[0]`, which is `body` (the path helper starts at body, like the other basics rules) and
expected `header.bar`, which also dropped the second class `bar-one-row`.

Verdict: (b)-like, a test expectation error. Not rule (a), not another rule (c). No measure or fixture change, nothing weakened.

Change (test/audit.test.ts): the test now compares the whole selector (`error body > header.bar.bar-one-row`, `error body > footer`).

Also fixed, found by `biome check`: import order in src/audit/audit.ts (`signInLinks` sorted) and formatting in test/audit.test.ts (`biome check --write` on those two files).

## Results

- `vitest run test/audit.test.ts -t "signin-link"`: 4 passed, 292 skipped (before: 1 failed, 3 passed).
- `pnpm typecheck`: clean.
- `biome check . --diagnostic-level=error`: no errors (warnings and infos only).
- `tsc -p tsconfig.audit.json`: ran, dist/audit rebuilt. The dist/audit changes in the tree (args, audit, basics-measures, policy, types) came with the D-202 work and are committed with it.
- Baselines: none changed. Fixtures: none changed.

## Still failing

Not checked: the other 292 tests were skipped in this run; I ran only the signin-link tests, as the brief lists only this failure.
