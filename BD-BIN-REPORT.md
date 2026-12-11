# BD-BIN-REPORT (ui-hlz, tick bd-bin)

Built `src/check/before-done.ts` (note, settings, --help, shell of run). Added to package.json `bin`, tsconfig.audit.json `files`, knip.jsonc `entry`. scripts/build.ts needed no change (it compiles tsconfig.audit.json). `dist/check/before-done*.js` and `before-done-config*.js` built and committed.
Docs: usage.md section "Before done ... (D-190)", README section "Using it in a product" (it did not exist; I added it with one line), decisions D-190 and D-192.

## Commands and results
- `pnpm install --frozen-lockfile --offline`, `pnpm build`: ok.
- `pnpm exec tsc --noEmit`: clean. `pnpm knip`: clean. `biome check .`: no errors (warnings only, not touched by me).
- `vitest run test/before-done-bin.test.ts test/usage.test.ts`: 123 passed (13 in the new file: note on .css/.md/docs css/test file/node_modules, duplicates, bad stdin, settings == usage.md block, --help, refused host exit 2, nothing pending exit 0 silent, BEFORE_DONE_TEST_THROW exit 2 "This is not a pass").
- Browser tests: not run (none touched).

## Open points
- The PostToolUse `hookSpecificOutput.additionalContext` shape is from my knowledge of the hooks docs; I had no network/doc check in this run, so confirm it (if it is wrong, print the plain line). Same for the `Edit(/path)` ask-rule syntax (`/path` relative to the settings file / project root).
- NOT verified: whether `ask` rules still prompt in bypassPermissions mode (box workers run in bypass). If they do not, D-192's guard is the weekly review only; say so in the PR.
- `note` with an unreadable `.forspring-ui-check.json` falls back to the default globs (the Stop hook reports the file).
- `run` after the checks calls a stub `runAudit()` returning 0; tick bd-observe fills it. Stats subcommand is not built (prints usage, exit 64).
- Version bump is tick release-0110; D-190 says "next minor".
