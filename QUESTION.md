# QUESTION / blocked: no browser on this box

Blocked: `pnpm --dir /home/dev/workspace/ui-eaq build` (needs Chromium for scripts/brand-png.ts) fails:
`chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file`.
`node_modules` was absent; I ran `pnpm install --offline --frozen-lockfile` (worked). No dist/ exists, so no vitest browser test could run.

## Done and checked
- `pnpm typecheck`, `pnpm knip`, `pnpm lint:source`: pass.

## NOT run (needs a browser and a dist build)
- `vitest run test/audit.test.ts -t "one-cta (D-203)"` (new tests, never executed)
- `vitest run test/audit.test.ts -t "D-164"`
- `vitest run test/basics-measures.test.ts` (reads dist/audit/basics-measures.js)
- `pnpm demo` and the one-cta count on dist/demo/brand/index.html under --profile site. D-203 in docs/decisions.md says NOT MEASURED; fill the count in.

## Decisions for the lead
- brand/index.html as a site? Recommendation: no. It is the kit's guide, not a SiteSpring site, with many primary buttons on purpose; it is not run under --profile site in tests.
- I treat an untyped `button` inside a `form` as a submit (it is one by default), beyond the brief's `button[type=submit]`.
- The finding's names keep the first-seen case ("Book et møde"); only the comparing key is lower-cased.
