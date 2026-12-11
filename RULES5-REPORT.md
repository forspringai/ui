# RULES5-REPORT, Lane A (rules 1-3, site profile, D-167), worker ui-r5a

Branch `ui-r5a`, based on the Impeccable port merge (9aa942b5). Not part of the kit PR: the lead moves this file out.

## What was built

Three always-error rules, run only under `--profile site` (D-164), as measures in `src/audit/basics-measures.ts`
(`sectionRhythm`, `sectionGrounds`, `oneDarkSurface`; exported, not in `basicsMeasures()`), run in the page and each direct
frame by the same loop as `iconTileStack`. Rule ids are in `BASICS_RULES` (policy.ts), `BasicsRule` and the audit `Rule` union
(types.ts). `--help`, `docs/usage.md` and `docs/decisions.md` (D-167) updated. `dist/audit/*` rebuilt.

"Sections" = the direct `section` children of `main` (the body when no `main`), visible ones. A `header`/`footer`/`div` band is
not a section here (see risks).

### 1. section-rhythm
- Thresholds: top and bottom padding 64 px (`--space-16`) above 560 px wide, 40 px (`--space-10`) at 560 and under; 24 px
  (`--space-6`) at each side on a phone. Tolerance 1 px. Phone = `window.innerWidth <= 560` (breakpoint.phone).
- Tokens: read in the page by a probe element painted with `var(--space-16,64px)` etc., so a themed or changed token is followed;
  the fallbacks (a page with no tokens.css) are held to `dist/tokens.js` `space` by a test.
- Exempt: first section (whole section, hero), `data-section-tight`, hidden, a band with no own background (no colour, no image)
  under 160 px tall. On a phone a section with no side padding of its own is read through its only child.
- Finding: `section "Prices" has 52px top padding; sections take 64px (--space-16), 40px on a phone` (also `bottom padding`,
  and `has 12px left and 12px right padding; sections take 24px (--space-6) at each side on a phone`).
- Fixtures: `section-rhythm.html` (red: 52 px top, 24 px bottom, plus exempt hero/tight/strip), `section-rhythm-green.html`.
- Tests (test/audit.test.ts, "D-167"): `section-rhythm: 52px above and 24px below are two errors...`, `section-rhythm: on a phone ...`.

### 2. section-grounds
- A section's ground = own computed background colour (composited over the page ground if translucent); none = `background`.
  Muted = within 4 per channel of `--muted` read through a probe (a page without `--muted` is not read).
  A section with a background-image or gradient breaks the run and is not judged. One finding per pair, on the second section.
- Finding: `sections "Prices" and "Contact" are both on the muted ground; alternate background and muted`.
- Fixtures: `section-grounds.html`, `section-grounds-green.html` (alternating; two muted with a gradient between).
- Tests: `section-grounds: two muted sections in a row ...`, `section-grounds: alternating grounds ... give nothing`.

### 3. one-dark-surface
- Page ground = opaque body, else root, else white. Light page: luminance > 0.5. Dark section: WCAG relative luminance < 0.25
  of its own ground (composited). More than one dark section = one finding, on the second, naming the extras; the first is allowed.
  Footer outside `main` is not counted. Image/gradient sections are not judged.
- Finding: `3 sections are dark on a light page (the extra: "Contact", "Visit"); at most one dark surface`.
- Fixtures: `one-dark-surface.html`, `one-dark-surface-green.html`.
- Tests: `one-dark-surface: three dark sections ...`, `one-dark-surface: one dark section, and a dark footer ... nothing`.

Also: `all three are off in the default profile (app)`; test/basics-measures.test.ts lists the three exports and holds the probe
fallbacks to the space tokens.

## Commands run, real results
- `pnpm install --frozen-lockfile --offline --ignore-scripts` in the worktree (it had no node_modules): ok.
- `pnpm typecheck`: passes.
- `pnpm exec tsc -p tsconfig.audit.json`: ok, dist/audit rebuilt (the `pnpm build` PNG step was NOT run: no Chromium).
- `vitest run test/basics-measures.test.ts test/audit-policy.test.ts test/build.test.ts`: 3 files, 113 tests passed.
- `biome check` was run once: it reports hundreds of existing warnings in files I did not touch, so I did not use it as a gate.

## NOT run (no browser on this box)
- The new tests in test/audit.test.ts (all seven), the existing audit.test.ts, the demo under `--profile site`, visual tests.
  The measures have never executed in Chromium: expect to fix a fixture or an off-by-one on the first ralph run. Things most likely
  to need a look: (a) the canvas colour read of `light-dark()`/`color-mix()` backgrounds; (b) `.muted` equals `--muted` exactly in the
  fixtures, but `--muted` and `--secondary` share a value, fine here; (c) the selector text `main > section#prices`;
  (d) that nothing in components.css sets padding on `main > section` (grep found none, only margins).
- `pnpm test:ci` in full, `pnpm knip`, `pnpm lint:source` were not run.

## False-alarm risks (honest)
- section-rhythm is the most opinionated. Any `section` that is a direct child of `main` and is not on 64/40 trips it, including
  deliberate variants (a full-bleed image band, a CTA strip over 160 px tall with no background). Waive by named entry or mark
  `data-section-tight`. The hero exemption is the first section only: a page whose hero is not first, or has a skip link/
  announcement section before it, will see the hero flagged.
- Pages where the padding lives on an inner `.container` and not on the section: vertical padding is read on the section only
  (the side padding has the only-child allowance), so such pages trip on every section.
- Bands that are `div`, `header` or `footer` are not judged by any of the three; sites that build everything from `div.band` are
  silently out of scope. `section-grounds` / `one-dark-surface` on a gradient or photo ground are not judged either.
- one-dark-surface: a dark-themed page (luminance under 0.5) is never judged, by design. A cookie banner or a dark `section`
  card inside main is not counted (only direct children).
- Our pages: the demo (dist/demo/index.html) is an app-profile page and its sections are inside `main` panels: I expect
  section-rhythm to trip on it under `--profile site` (it is not a marketing page; nothing runs it that way, and the D-164 test
  that audits the demo covers only its two rules). The brand guide and `pages/lead.en.html` (the founder's spacing case) have
  not been measured: lead.en.html is the most likely to trip section-rhythm or section-grounds, since it is the marketing-style
  page in the repo. test/fixtures/* other than the six new ones are not run under `--profile site` by any test, so none trips.
- The phone side-padding check will flag a section at 380 px whose `padding-inline` is 16 px (a common value).

## Decision
D-167 (Lane A). Lane B takes D-168.
