# blocked: pnpm build (dist/ not regenerated)

`pnpm build` fails on this box at scripts/brand-png.ts:13 (Chromium cannot start):
`chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file`.
It stops before dist/ is written, so `dist/check/before-done-config.js` and `.d.ts` do not exist and test/build.test.ts
(dist is current) will fail until a box with Chromium's libraries runs `pnpm build` and commits dist/.

Not tried: any variation (a hand-run `tsc -p tsconfig.audit.json`, a partial build), since the build also rewrites
other generated files and a hand-made dist/ could differ from the real one.

Recommendation: the lead runs `pnpm build` where Chromium works (or installs libnspr4/libnss3), then commits dist/ with this branch.

Done and green here: `pnpm exec vitest run test/before-done-config.test.ts` (33 tests), `pnpm typecheck`, `pnpm knip`, `pnpm lint:source`, biome on the new files.
