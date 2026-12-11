# RULES6-REPORT: lane D (D-170), worker ui-r6d

Rules: `product-name` (inventory row 21, README:63) and `chrome-tone` (row 24, README:252). Both are basics measures in `src/audit/basics-measures.ts` (`productName`, `chromeTone`), run in the page and each frame, always errors (`BASICS_RULES`, `error: true`). Lane C was not mine and is not touched.

## product-name

- **Reads:** visible text nodes (TreeWalker, `checkVisibility`). Regex `(for|site|data|app|pulse|flow|brain)[ nbsp-]?spring`, case-insensitive, not inside a longer word.
- **Finding:** `text says "Sitespring"; write SiteSpring`. One per distinct (spelling, right spelling) per page; the selector names the first element.
- **Thresholds and why:**
  - "for spring" with a space is not a finding (plain English); only the joined `forspring` is. "Spring" and "spring" alone are never read; "Springs" is not a match.
  - Split forms (`Data Spring`, `Pulse spring`, `app-spring`) are findings because the brief names them; `site spring` and `app spring` can be English in rare sentences, an accepted risk.
  - Exempt: code, pre, kbd, samp, script, style, template, noscript, svg, math, textarea, option, head, `[data-slop-ok]`, `[data-user-content]` (my addition: a customer's own words); attributes and URLs are never read (text nodes only).
  - Exempt word forms: the token holds `/ @ : _ \`, a dot followed by a letter (`sitespring.app`), a hyphen beside the name (`sitespring-ui`), or starts with `$`, `~`, `--`. A command: text node all lower case, starts with the name, at most 5 words, no sentence punctuation (`sitespring deploy`). A link whose href holds the lower-case form is not read.
- **Fixtures:** `test/fixtures/product-name-red.html` (7 spellings, plus a list of things left out) and `product-name-green.html` (same page, spelt right). Invented names only (Holm Snedkeri).
- **False-alarm risks:**
  - A sentence in lower case that starts with a name and is short, e.g. `sitespring is fast`, passes as a command (a miss, not an alarm).
  - A legitimate lower-case use not in an address or code, e.g. a text that says "the sitespring package" in a plain `<span>`, is a finding: wrap in `<code>`, or waive.
  - The kit's own pages: I could not look at `dist/demo/brand/index.html`, which documents the wrong forms ("never lowercase") and may well say `sitespring` in plain text (README:44 does in markdown). If it does, wrap those words in `<code>` or mark `data-slop-ok`. ui's demo and buttons pages are clean (see below).

## chrome-tone

- **Reads:** text nodes whose nearest chrome ancestor is one of: `button`, `a[href]`, `[role=button|tab|menuitem]`, `th`, `[role=columnheader]`, `label`, `legend`, `summary`, `caption`, `.notice`, `.toast`, `[role=alert|status]`, `.dialog-title`, `.sheet-title`, `dialog h1-h3`, `.data-state`, `.tab`, `.chip`, `.tag`.
- **Finding:** `button "Gem!" has an exclamation mark; product text has none (brand/README.md section 7)`, or `... has an emoji ...`. One per (selector path, text).
- **Thresholds and why:**
  - `!` or the full-width `！` anywhere in the text.
  - Emoji = `\p{Emoji_Presentation}` or `\p{Extended_Pictographic}` followed by U+FE0F. I did not use bare Extended_Pictographic: it holds the copyright sign, TM, and arrows such as the up-right arrow the kit draws on links, which are text, not emoji.
  - Skip list is `SLOP_SKIP_SELECTOR` copied as a literal plus `[data-user-content]`. A measure runs in the page as source text and cannot import `slop.ts` or call `collectSlopBlocks`, so I could not literally reuse the function; `test/basics-measures.test.ts` holds the literal equal to the export. `data-slop-ok` works as in the slop lint.
  - Body paragraphs, headings outside dialogs and table cells are not chrome, so marketing copy is not read.
- **Fixtures:** `chrome-tone-red.html` (6 findings: button, link with an emoji, th, label, notice title, toast) and `chrome-tone-green.html`.
- **False-alarm risks:**
  - Any `a[href]` in running prose that says "!" is read as a link label; a link inside a customer's text must sit under `data-user-content`.
  - A label or link that quotes a product name or text with "!" (e.g. a documentation link to "!important") is a finding; wrap the part in `<code>`.
  - The kit's demo could carry an example notice or toast with a mark; it did not in the demo and buttons pages (below). Input `value`/`placeholder`/`aria-label` are attributes and are not read; a `<input type=submit value="Gem!">` is a miss.

## Commands run and results

- `pnpm --dir <wt> install --frozen-lockfile --offline` (worktree had no node_modules): ok.
- `pnpm --dir <wt> typecheck`: passes.
- `pnpm --dir <wt> exec tsc -p tsconfig.audit.json`: ok; `dist/audit/*` rebuilt.
- `pnpm --dir <wt> exec vitest run test/audit.test.ts -t "D-170"`: 5 passed, 266 skipped (red and green fixtures of both rules, and ui's `dist/demo/index.html` and `buttons.html` at 380 and 1280, light and dark, with no finding of either rule).
- `pnpm --dir <wt> exec vitest run test/basics-measures.test.ts test/audit-rules.property.test.ts`: 15 passed (export, always-an-error for both rules, skip-list equality, no-throw law over a fake DOM).

## Not run

- The whole `test/audit.test.ts` (about 17 minutes, forbidden by the brief), `pnpm test`, `pnpm test:ci`, `pnpm lint:source`, `pnpm knip`, `pnpm build` (I only compiled `dist/audit`), the visual tests.
- The audit over the brand guide (`dist/demo/brand/*`), the standard pages and the seven products' demo pages other than the default; the audit tests named elsewhere in the file that run every product's demo may now report one of these rules. Not run, so unknown.
- Frames: the rules run through the same frame loop as `text-wrap`; no test puts the words in an iframe.
- No `--redlines` output was checked.
