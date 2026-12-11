# RULES7 report: forspring/qui row 35, alt-says-nothing (D-178)

## Built
- `altSaysNothing` in `src/audit/basics-measures.ts` (rule id `alt-says-nothing`, always `error: true`). Reports a visible `img` with a non-empty alt that is a filename (image extension, or IMG_0042 / DSC_ style), the same as the src's file name (case, dots, dashes, underscores folded; with or without extension), or only a generic word (optionally + number). Word list `GENERIC` in one place: screenshot, image, picture, photo, logo, icon, graphic, img, billede, skaermbillede, skærmbillede, foto, ikon, grafik.
- Left out: empty alt, no alt attribute (axe's), role presentation/none, aria-hidden/hidden, invisible images.
- Wired: `Rule` (types.ts), `BasicsRule` and `BASICS_RULES` (policy.ts), the measure list in audit.ts (page and each frame, app profile).
- Fixtures: `test/fixtures/alt-says-nothing-red.html` / `-green.html` (invented names, data-URI images).
- Tests: `test/alt-says-nothing.test.ts` (Node, fake DOM); browser tests "alt-says-nothing (D-178)" in `test/audit.test.ts`; export and always-an-error in `test/basics-measures.test.ts`.
- Docs: one line in `docs/usage.md`; D-178 appended at the end of `docs/decisions.md` (number per ANSWER.md; the lead renumbers on collision).
- `dist/` rebuilt (`pnpm run build`).

## Results
- `vitest -t "D-178"` and `-t "alt-says-nothing"` pass (3 + 2 browser tests); `tsc --noEmit` clean. Only my own tests were run.
- Kit demo, brand pages (index, one-page), buttons, theme-preview and the lead/approval/org-picker/connect demo pages, 1280 and 380, light and dark (36 page runs): 0 `alt-says-nothing` findings, no false alarm. (Those pages have other, older findings, e.g. font-size on brand pages; not touched.)

## Not done / notes
- No gh, no push, tick not closed (per the brief).
- `biome check` on the touched files reports many existing warnings and one existing error in audit.ts (line 298, not my code); I did not run lint:fix.
- `altSaysNothing` is also in `basicsMeasures()` (the product-facing runner), after `textWrap`.
- `pnpm install --offline --frozen-lockfile` was needed in the worktree (no node_modules).
