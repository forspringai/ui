# FIX-REPORT-C: focus-ring findings on the kit's own brand guide (t4g, S34)

Verdict: (a) the RULE measured wrongly. The kit is right: `.button` draws `outline: 2px solid var(--ring); outline-offset: 2px` (css/components.css:150). No kit CSS changed, so no baseline changes.

## Measured (real browser, dist/demo/brand/, 1280 px, focus({ focusVisible: true }))

| finding | outline | offset | button fill | ground around it | --ring at page level | --ring in effect on the element |
|---|---|---|---|---|---|---|
| `a.button` "Download the brand pack", light | 2px solid rgb(126,154,255) | 2px | rgb(126,154,255) | section.bg-hero rgb(31,30,28) (a dark island in a light page) | rgb(58,79,209) | rgb(126,154,255) |
| `form.form > div.actions > button` "Opret kunde", dark | 2px solid rgb(58,79,209) | 2px | rgb(58,79,209) | div.card rgb(255,255,255) (a light island in a dark page) | rgb(126,154,255) | rgb(58,79,209) |

The 380 px findings are the same two elements.

## Why the rule failed (two defects in `focusRing`, src/audit/basics-measures.ts)

1. The surface was taken from the element itself, so with a blue fill and a blue ring the ring was read against its own fill: 1:1. An outline with a positive `outline-offset` is drawn on the ground around the element. Against that ground the ring is about 7:1 on rgb(31,30,28) and about 7.7:1 on white.
2. `--ring` was resolved once at `document.body`. The brand guide shows the product in dark and light islands, and each island sets its own `--ring`. The page-level ring (the other theme's) was compared with an outline that was correct for its island, so the "is --ring" check (within 10) failed as well.

## Change (rule fix, one commit)

- `ringFor(el)`: `--ring` is resolved with a probe next to the element, so an island's own ring counts.
- `surface(el, around)`: an outline with `outline-offset > 0` is read against the nearest opaque ancestor background starting at the parent. An offset of 0 or less, and a box-shadow ring, are read against the element's own fill, as before.
- Fixtures:
  - `test/fixtures/focus-ring-green.html`: a blue-filled button (#2f45c0, not the ring colour) with a blue ring at offset 2px on paper passes, and a button in an island that sets its own `--ring`.
  - `test/fixtures/focus-ring-red.html`: the same button with offset 0, ring on its own fill, is a finding (`button#flush-button`). Its assertion is added in test/audit.test.ts.
- dist/audit rebuilt.
- `biome check --write` was run on src/audit/audit.ts, src/audit/basics-measures.ts and test/audit.test.ts. It sorted the imports in audit.ts and reformatted lines left unformatted by the D-169 commit. Those were the only error-level diagnostics.

## Commands and results

- `vitest run test/audit.test.ts -t "brand guide"` before: 1 failed, 4 `focus-ring` errors.
- `vitest run test/audit.test.ts -t "brand guide|focus-ring"` after: 6 passed.
- `pnpm typecheck`: clean.
- `biome check . --diagnostic-level=error`: no errors (warnings and infos remain, as before).
- Full `vitest run test/audit.test.ts test/basics-measures.test.ts`: 2 files, 278 tests passed (1040 s).

## Baselines

None change: no kit CSS or visuals were touched.
