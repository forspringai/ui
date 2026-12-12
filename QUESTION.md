# Blocked: no node_modules in the worktree

`npx vitest run test/audit.test.ts -t "site help"` fails: Cannot find package 'vitest' (no node_modules in /home/dev/workspace/ui-942). I did not run an install (not in the brief). So vitest, typecheck, biome and build (dist) are NOT run.

Recommendation: the lead installs deps (or links node_modules) and runs: vitest (test/audit.test.ts, -t "site help"), typecheck, biome, build (dist committed).

## Also
- Base has no #222 / #223-#235: only two site-profile rules exist here (icon-tile-stack, kicker-above-heading). SITE_PROFILE_RULES in src/audit/policy.ts lists those two; rebase onto #222+ and add content-width, page-head, asset-format, one-cta, head-unique, suite-row, signin-link, heading-colour, marketing-motion, marketing-type (each with a help line) to the list and to the gate in audit.ts. The new test checks the gate and the list match.
- The gate test reads audit.ts with a regex on `sc.profile === 'site' ? [..]`; keep that shape.
