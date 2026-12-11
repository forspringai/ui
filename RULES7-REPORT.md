# RULES7 report, lane E (D-174): `vague-link-text`

Branch ui-r7e. Inventory row 31; brand/README.md:336; WCAG 2.4.4.

## Rule
`vagueLinkText` in `src/audit/basics-measures.ts`, run in the page and each direct frame (audit.ts), exported from `@forspring/ui/basics-measures`, and in `basicsMeasures()`. Rule id in `BasicsRule`, `Rule` and `BASICS_RULES`. Always an error (`error: true`, D-157).

**Reads:** `a[href]`, `[role=link]`, `button`, `[role=button]`, `input[type=button|submit|reset]`.
**Accessible name:** aria-labelledby, else aria-label, else content (text, img alt, nested aria-label, a visually hidden suffix is included because it is in the DOM text), else an input's value, else title.
**Compared:** lower-cased, trimmed, one trailing run of arrows, chevrons, `>`, ellipsis, `.`, `:` removed. List: klik her, læs mere, læs mere her, se mere, mere, her, link, tryk her, kom i gang her, click here, read more, learn more, more, here, link, this link, details.
**Exempt:** `[data-slop-ok]`; hidden controls; a region's own `[data-kit]`; a control whose aria-describedby text is longer than its name and not vague; a control inside any ancestor whose aria-labelledby resolves to text (the card case); and (my addition, see below) `.row-menu` and `[aria-haspopup]`.
**One finding** per (selector path, text) per page.
**Finding text:** `<a> "Læs mere" says nothing out of context: name where it goes ("Læs om priserne")` (`<button>` for buttons).

## Why these thresholds
Exact-match on a short list, not a fuzzy match: "Læs mere om priserne" must pass, so only the whole name counts. Arrow and ellipsis are stripped because kit and site links often end in "→" or "…".

## Decision I made that you should check
The kit's own button inventory (`demo/buttons.html`) has the row-menu kebab `button({ icon: "more-horizontal", ariaLabel: "More", rowMenu: true })`, documented in usage.md and used in many fixtures. My first run flagged it (8 findings in the demo test). A kebab named "More" is a convention and not link text, so I exempted `.row-menu` and `aria-haspopup` rather than rename the documented kit API (a rename would touch html tests, bar.test.ts and fixtures of other lanes). If you would rather rename the aria-label to "More actions", drop the exemption.

## Fixtures
`test/fixtures/vague-link-text.html` (red: Danish and English links, a vague aria-label over longer visible text, a "Details" button, two cards with the same text on different paths, 7 findings) and `vague-link-text-green.html` (names that say where they go, sr-only suffix, aria-label, aria-labelledby, aria-describedby, card heading, data-slop-ok, kebab, aria-haspopup button, data-kit region). Invented names only (Holm Snedkeri).

## Tests RAN, real results
- `pnpm --dir <wt> exec vitest run test/audit.test.ts -t "D-174"`: 3 passed (red, green in light and dark, kit demo and buttons inventory at 380 and 1280 light and dark: no finding). A first run failed on the kebab (above); passes after the exemption.
- `vitest run test/basics-measures.test.ts test/build.test.ts`: 88 passed (export list, always-an-error, dist not stale).
- `pnpm typecheck`: clean. `pnpm build` ran (dist rebuilt and committed).

## Not run
The whole audit.test.ts file (brief forbids it), `pnpm test:ci`, `pnpm lint:source`, `pnpm knip`, visual tests. Not added to the fake-DOM no-throw property test (`audit-rules.property.test.ts`): the rule uses `getElementById`, `closest`, `checkVisibility`, and I did not check the fake DOM supports them. The `-t "D-174"` filter also matches nothing else in the file as far as I saw.

## False-alarm risks
- Icon-only kebab or "more" buttons that are not `.row-menu` and have no aria-haspopup (several test fixtures, e.g. shadcn.html, row-actions.html, have `aria-label="More"`) would be flagged if audited with this rule. Those fixtures are only audited for their own rules.
- A "Details" or "More" button that opens a disclosure (aria-expanded, no haspopup) is flagged; waive it by named entry or rename it.
- The ancestor exemption is broad: any ancestor with a resolving aria-labelledby (including a labelled `main`/`section`) exempts every vague link inside it. Chosen over a tighter "heading it points at" check because a link cannot be tied to its heading otherwise.
- Table links named "Details" in a row are flagged unless the row has an ancestor labelling; that is the intended catch.
- The kit's demo pages and buttons inventory: no finding (tested). Other demo pages (`demo/pages/*`, brand pages) were not audited by me.
