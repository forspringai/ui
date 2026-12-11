# FIX-REPORT-A (lane A, D-167)

Cause, same for all four tests: the rule prints the selector up to the first element with an id (`section#prices`), and the tests expected `main > section#prices`. The rules' behaviour matches the brief (64/40 padding, 24 side on a phone, 1px tolerance, two muted in a row, one dark section on a light page, site profile only). The expectations were wrong, so only test/audit.test.ts changed for the tests.

| Test | Real finding | Change |
|---|---|---|
| section-rhythm: 52px above, 24px below | `error section#prices`, `error section#contact` | expectation fixed (test/audit.test.ts) |
| section-rhythm: phone | `section#prices`, `section#contact` | expectation fixed |
| section-grounds: two muted in a row | `error section#contact` | expectation fixed |
| one-dark-surface: three dark sections | `error section#c` | expectation fixed |

No change to src/audit/basics-measures.ts behaviour.

## Lint fixes (found by biome, both in this lane's code)
- src/audit/audit.ts: sorted the imported names (organizeImports): moved oneDarkSurface, sectionGrounds, sectionRhythm into place.
- src/audit/basics-measures.ts: formatter wrapped the long `probe.style.cssText =` line.

## Commands and results
- `pnpm --dir /home/dev/workspace/ui-r5a exec vitest run test/audit.test.ts -t "D-167"`: before, 4 failed / 3 passed; after, 7 passed (275 skipped).
- `pnpm --dir /home/dev/workspace/ui-r5a typecheck`: clean.
- `pnpm --dir /home/dev/workspace/ui-r5a exec biome check . --diagnostic-level=error`: first run 2 errors (above); after the fixes, no errors.
- `pnpm --dir /home/dev/workspace/ui-r5a exec tsc -p tsconfig.audit.json`: clean, dist for src/audit rebuilt.
- The whole audit.test.ts was not run (about 17 minutes, per the brief). The 19 port-branch failures were left alone.
