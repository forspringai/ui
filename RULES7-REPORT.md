# RULES7 report, lane G: `status-needs-word` (D-176), worker ui-r7g, branch ui-r7g

## status-needs-word (inventory rows 16 and 17, README:115 and :147)

Always an error (D-157), `statusNeedsWord` in `src/audit/basics-measures.ts`, in `basicsMeasures()`, run in the page and in each frame (`audit.ts`), in `BasicsRule`, `Rule` and `BASICS_RULES`.

**Bare status mark.** An element 4 to 16 px wide and high, side ratio 0.7 to 1.4 (round or square), background alpha 0.9 or more, equal within 3 per channel to a status token: `--success`, `--warning`, `--danger`, `--destructive`, `--signal-ok`, `--signal-warn`, `--signal-down`, `--signal-off`, `--strip-warn` (the names in dist/tokens.css; each is resolved by a probe span placed beside the mark, so `light-dark()` and `[data-theme]` apply where the mark is). It is a finding when it has no text, no accessible name (`aria-label`, `aria-labelledby`, `title`, img `alt`, svg `<title>`, or visually-hidden helper text), and none of the two nearest ancestors shows 2 characters or more of rendered text. The climb stops at `tr`, table parts, `ul`/`ol`/`dl`, `nav`, `main`, `body`, so a dot in a status column does not borrow the row's other cells. Text counts only if rendered: not `.visually-hidden`/`.sr-only`, not clipped to 1 px, not hidden.
Finding: `a 10 px red dot carries a status by colour alone: add the word (or an icon with a label)` (`square` for a non-round mark; the colour word comes from the token).

**Empty pill.** A visible `.tag`, `.pill`, `.badge`, `.signal` or `.notice` showing no text and holding no labelled icon: `an empty .tag pill carries a status by colour alone: put the word in it (or an icon with a label)`.

**Exempt:** a mark with `clip-path` (the kit's `.signal-mark.warn` triangle and `.down` diamond: a shape is a second cue, so I did not flag them; this is my reading, the brief says "dot"), a transparent or hollow mark, `[data-swatch]`, `.swatch`, any class containing "swatch", `.legend`/`[data-legend]`/class containing "legend", `[data-slop-ok]`, input/button/img/svg parts. The kit has no `[data-swatch]` or `.swatch` markup today (the brand one-pager uses `.op-swatch`, caught by the "swatch" class match; the theme preview uses `#tp-swatches` spans, 16 px, with a name beside each).
`--info` is not treated as a status colour (my choice; add it if you want it).

**Fixtures:** `test/fixtures/status-needs-word-red.html` (empty `.tag`, bare 10 px red dot in a table cell, bare 12 px green square, bare kit `.signal-mark.ok`) and `status-needs-word-green.html` (dot inside "Active", dot with `role=img` + `aria-label`, `.signal` with words, diamond mark beside a word, `data-swatch`, legend, `data-slop-ok`, `.tag` with a word, `.tag` with a labelled svg). Invented name "Holm Snedkeri" only.

**Tests RAN (real results):**
- `pnpm --dir ... exec vitest run test/audit.test.ts -t "status-needs-word"`: 2 passed (red gives exactly the four findings in order, with the messages above; green gives none, at 1280 and 380, light and dark).
- `vitest run test/basics-measures.test.ts test/audit-rules.property.test.ts test/audit-policy.test.ts`: 39 passed (export list and no-throw law include `statusNeedsWord`).
- `vitest run test/audit.test.ts -t "the demo page"`: 15 passed in 263 s (the demo for the default product and all seven products at both widths and themes, plus the standard pages and the regression page, expect no non-review finding: no false alarm there).
- `pnpm typecheck`: clean. `pnpm knip`: clean. `tsc -p tsconfig.audit.json`: dist/audit rebuilt.

**NOT run:** the whole `test/audit.test.ts` (forbidden), the brand guide pages (`dist/demo/brand/`), the theme preview page, and the visual and micro-browser tests: so any false alarm there is unchecked. `biome check` on the touched files reports 1 error and many warnings that are in code I did not touch (audit.ts line ~298 onward); I did not format the repo. No fake-DOM node test (card-flat has one): this measure needs real layout, so it is browser-only.

**False-alarm risks (honest):**
1. The brand guide: colour dots of 16 px or less that happen to equal a status token and sit alone (for example a status-colour demo row where the name is in a sibling two levels up past a `ul`/`tr` boundary). The brand one-pager swatches are 15 mm tall, not small. Unchecked, see above.
2. A custom 12 px circle in a status colour used as an avatar-presence ring or a legend dot in markup without a `legend` class, with its label in a table cell next to it: flagged, a waiver is the way.
3. A `.badge`/`.tag` used only as a hidden-until-filled slot that is visible but empty (a count shown at 0 in the product's own CSS) is flagged on purpose; the kit's `.badge` hides itself when `:empty`.
4. False negatives: hard-coded hex status colours, `::before` dots, a dot whose parent or grandparent holds unrelated words (the rule accepts those).
