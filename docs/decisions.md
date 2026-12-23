# Decisions

Numbered, newest last. The hub's log (`forspringai/forspring`, `docs/decisions.md`) holds the
suite-level decisions this repo follows, mainly D-90.

## D-1 — DTCG 2025.10 tokens, built by a small script of our own to three outputs (2026-10-10)

The tokens live in `tokens/*.json` in the W3C DTCG 2025.10 format: `$value` and `$type` on every
token, `{dot.path}` aliases, colours as `{ colorSpace, components, hex }` and dimensions as
`{ value, unit }`. Raw values (`palette`, `accent`, `status`, `chart`) are separate from the
semantic roles, which only alias them. Light and dark are two sets of the same role names,
`role.light.json` and `role.dark.json`, each read over the shared files: the set-per-theme shape
the DTCG resolver module formalises. A resolver document can be added when a tool needs one.

Three outputs, from hub ui-standard §2:

- `dist/tokens.css`: every role as a custom property on `:root` with `light-dark()` and
  `color-scheme: light dark`. `[data-theme="light"|"dark"]` only sets `color-scheme`, because
  `light-dark()` resolves where a role is used, so every role follows an explicit theme on any
  ancestor. `[data-product="<key>"]` sets `--primary`, `--primary-foreground` and `--ring`; unset
  means Forspring. Geometry and font stacks are plain properties.
- `dist/theme.css`: a Tailwind v4 `@theme inline` mapping each role to `--color-<role>`, plus a
  `dark:` variant that follows the system unless `data-theme` says otherwise. Radii, type and fonts
  carry literal values rather than `var()`, because Tailwind's namespaces use the same names as
  tokens.css and `--font-sans: var(--font-sans)` would refer to itself.
- `dist/tokens.js` and `dist/tokens.d.ts`: typed values (roles per theme, accents, chart slots,
  geometry in px, font stacks) and `themeFor(product, mode)`. Plain JS with a declaration file
  rather than a `.ts` file, so a product imports it without a TypeScript loader.

Role names are shadcn's (`background`, `foreground`, `card`, `muted`, `muted-foreground`,
`border`, `input`, `ring`, `primary`, `primary-foreground`, `chart-1..8`) plus `success`,
`warning`, `danger`, so React apps on shadcn work unchanged. shadcn's `popover`, `secondary`,
`accent` and `destructive` are aliases (note: shadcn's `accent` is a hover surface, not the
product accent, which is `primary`). One role is ours: `body-foreground`, the account's running
text, a step softer than `foreground`, which stays for headings and strong text.

`primary-foreground` is white on the light accents and the dark ground (`#111215`) on the dark
ones: the lifted dark accents are bright enough that white on them is under 4.5:1 (on `#6B83FF`
it is 3.33:1). The account's dark buttons today use white on `#4D68FF` (4.43:1); they change
with the move to this package.

**Build tool: a small TypeScript script, not Style Dictionary.** Style Dictionary 5.6 does read
DTCG 2025.10 colour objects (checked in its `lib/common/transforms.js`, 2026-10-10), so the format
was not the obstacle. The outputs were: `light-dark()` pairs across two sets, the per-product
selectors and the Tailwind `@theme` would each be a custom format, leaving Style Dictionary only
the reading and alias resolution, which `src/dtcg.ts` does in about 160 lines. The script has no
dependencies, runs with Node's own TypeScript support, and reports every invalid token with its
path. Because the tokens are standard DTCG, moving to Style Dictionary later changes the build,
not the source.

## D-2 — Consumed by git tag, with dist/ committed (2026-10-10)

Products depend on `github:forspringai/ui#v<version>` (hub D-90: "consumed by version", each
product pins and upgrades on purpose). A git dependency gets no build unless a `prepare` script
runs, which would need this repo's dev dependencies in every product's install. So `dist/` is
committed and the package is `private` (no registry). `test/build.test.ts` uses `dist/` as the
snapshot: a fresh build must match it byte for byte, so a token change without a rebuild fails,
and a rebuild shows up in review as a diff of the CSS and the types.

## D-3 — Status and chart colours (2026-10-10)

D-90 fixed the accents; this package had to choose the rest. Measured by `test/contrast.test.ts`
and `test/chart.test.ts`.

**Status**, used as text and icons with a word, never colour alone. Each at least 4.5:1 on
background, card and muted in its theme, and at least 10 apart (OKLab x100) from every accent:

| | Light | on paper | Dark | on ground | closest accent |
|---|---|---|---|---|---|
| success | `#26700F` | 6.00 | `#62D162` | 9.65 | DataSpring teal, 13.9 / 18.4 |
| warning | `#7A5200` | 6.74 | `#F2C14E` | 11.16 | SiteSpring terracotta, 12.8 / 20.0 |
| danger | `#9B1020` | 8.21 | `#FF3D5A` | 5.41 | SiteSpring terracotta, 10.6 / 10.2 |

The account's `#B42318` danger was 5 from terracotta and its `#1F7A4A` success 8 from teal, so
both moved: danger deeper and more crimson, success yellower. Success is green and PulseSpring's
accent is magenta for the reason D-90 gives.

**Chart**, eight categorical slots in a fixed order (blue, orange, green, gold, pink, olive,
violet, cyan), the same hue per slot in both themes:

- Light `#6A87F0 #EB681D #0DA26B #AA821E #D868AB #5F7630 #975AD1 #3097B3`
- Dark `#295FD4 #A25834 #3CA368 #B5820C #924D7D #5A7323 #824ACA #077FA8`

They pass the dataviz validator's gates in both themes against paper and card: lightness band,
chroma floor, adjacent protan/deutan separation at least 8 (worst 8.2), adjacent normal vision at
least 15, and every slot at least 3:1 on the surface (WCAG 1.4.11; worst 3.13 light, 3.19 dark).
No two slots are under 12 apart. DataSpring's palette (accent, then greys and teal tints) was the
starting point but is a brand set, not a categorical one: its greys fail the chroma floor and its
teals sit on DataSpring's accent. Eight hues cannot all avoid five accents and three status
colours, so the order and steps were searched to keep each slot clear of them; all but two are at
least 10 away, the closest being olive to success green in light (7.5) and green to DataSpring's
teal in dark (9.7). The test holds that floor at 7.

## D-4 — Two type ladders: Canonify's dense one for chrome, the account's for content (2026-10-10)

Hub ui-standard §2 asks for a type scale for the chrome and one for content, after Canonify's
two ladders. `text.chrome` is Canonify's dense ViewSpec ladder (11 label, 12 meta, 13 title, 14
body, 30 figure) for tables, tags, meta lines and controls. `text.content` is for pages (13 small,
15 body, 16 lede, 18, 21, 30 to 40 for h1). Its steps are the account's rather than Canonify's
product-chrome ladder (14 body), because the account is the reference D-90 builds from and must
move onto this package with no visual change. Nothing is under 11px.

## D-5 — The component layer keeps the account's plain class names, in two cascade layers (2026-10-10)

`css/components.css` is the account's `layout.ts` stylesheet turned into a shared file (hub
ui-standard §2), so its class names are the account's own, plain and unprefixed: `.bar`, `.brand`,
`.card`, `ul.list`, `.table-wrap`, `.button`, `.ghost`, `.small`, `.notice`, `.tag`, `.switch`,
`.or`, `.skip`, `.field`, `.field-error`. Modifiers are extra classes (`.notice.error`,
`.button.ghost`), not BEM. Why not BEM or a prefix (`.fs-button`): the account must move onto the
package with no visual change and as little markup change as possible, and server-rendered pages
are written by hand or by `src/html.ts`, where short names read best. The collision risk a prefix
guards against is small here: the React apps take `theme.css`, not this file. Additions follow
the same style; new blocks that would clash with a common word are compound (`.data-state`, after
the first draft's `.state` collided with the account's switch label `.switch .state`).

Bare elements are styled too, as in the account (a bare `button` is the primary action, inputs,
tables and headings have the family look). Everything sits in `@layer forspring.base` (elements)
and `@layer forspring.components` (classes), declared in that order, so a product's own unlayered
CSS wins without `!important` or specificity games.

Colours come only from the roles. The shades the account kept as extra tokens are mixes of roles,
declared on `:root`, `[data-product]` and `[data-theme]` so they follow the accent: links
(`--_link`, the accent 30% towards the foreground, `#1D36BA` for Forspring light against the
account's `#1D33B8`), hover (`--_hover`, 20% towards the ground in light and the ink in dark, so
the dark buttons' dark text keeps its contrast) and the status tints. The mark
takes the product's accent, as the account's mark takes its blue. The Google button keeps Google's
own colours and lives in `css/google-button.css`, outside the no-literal test.

Type sizes, radii and the main spacing are tokens. A handful of the account's small optical
values sit off the 4px scale and stay as px for parity (all on a 2px grid): heading and paragraph
margins 10 and 14, the list row padding 14/18, the tag padding 2/9, the field gap 6, the bar
padding 10, the switch track 38 by 22. The design audit (a later tick of epic 8f4) should treat
them as the reference, or they move to the scale in a decision of their own. (They moved in D-14.) Where the account
used a size off the ladders, the nearest step replaced it: field labels and legends 13.5 to 14,
the wordmark 22 to 21 (18 on a phone, was 20), a card's h1 28-34 to 30.

**The accent fills actions only.** An accent can be red-ish (SiteSpring's terracotta,
PulseSpring's magenta), so nothing that is not an action or the brand is drawn in the accent's hue
at strength: the plain (info) notice is the card surface with a `--border` hairline, foreground
text and a 3px accent rule at its left edge; `.tag.primary` ("Ny") is neutral text with a small
accent dot; the row a link points at (`tr:target`) is `--muted` with an accent edge rule, where
the account had an 8% accent tint. The first cut drew the info notice as an accent outline and
tint, which on SiteSpring was 10 (OKLab x100) from the error notice's border (controller review,
2026-10-10). `test/notice.test.ts` resolves the notice rules against the tokens for every product
in both themes and holds the plain notice at least 20 from the error notice's border and 4 from
its background (today 50.8 / 5.7 light, 43.4 / 4.7 dark). Success, warning and error notices are
unchanged. Buttons, the checked switch, the mark, the kicker and focus rings keep the accent.

**States** follow Canonify's DESIGN-SURFACE grammar: `.data-state` with `.empty` (by truth, or by
filter: the copy says which), `.loading` (skeleton lines, announced politely, pulse off under
reduced motion) and `.failed` (danger border and title; it says the read failed and never that
there is nothing). Each takes a card's footprint (at least 128px), so the page does not jump when
data arrives.

**Phone (560px and below):** the account's layout plus the standard's floors: buttons, small
buttons and the switcher are 44px tall, the switch's hit area 44px, standalone links (`.go`,
footer) 24px. On desktop the small buttons stay 32px, above the 24px floor. Nothing is under 11px.

**Tables** scroll inside `.table-wrap`, which the helper makes a labelled region with
`tabindex="0"`, and edge shadows (background-attachment local/scroll) show there is more. axe
reports the cells' contrast as "needs review" because of that background image; the text is on
`--card`, the same as the lists, which pass.

## D-6 — Typed HTML helpers that escape by default, compiled to dist/html.js (2026-10-10)

`src/html.ts` gives Workers products the shell and blocks without a framework: `shell`, `button`,
`field`, `notice`, `tag`, `card`, `list`, `table`, `switchButton`, `state`, `orDivider`,
`googleButton`, `mark`, plus `html`` `, `raw`, `esc`, `safeHref` and `fontFaces`. They return an
`Html` value, not a string: inside `html`` ` and every helper, a string is always text and is
escaped, and only `Html` passes through. A plain string could not tell markup from text at run
time, which is how double escaping or, worse, no escaping happens. `String(h)` gives the HTML.
`Html` is recognised by a registered symbol, not `instanceof`, so two copies of the module work
together. Hrefs pass `safeHref`, which turns any scheme but http(s) and mailto into `#`, after
dropping the whitespace and controls a browser would drop (`java\nscript:`).

The helpers carry no copy of their own except the skip link's ("Spring til indhold" / "Skip to
content") and the switch's default state words ("Til" / "Fra"); everything else comes from the
product's catalog.

The build compiles `src/html.ts` with `tsc` to `dist/html.js` and `dist/html.d.ts` (export
`@forspring/ui/html`), because Node will not strip types from a file in `node_modules`; the build
test compiles it again and compares.

## D-7 — Fonts ship as files with a CSS file and a function for other paths (2026-10-10)

`fonts/` holds the account's files (forspring.ai's own cuts) and their OFL licences: Archivo
(variable 100 to 900), Archivo Condensed (700 to 900), Space Mono 400, and Roboto Medium for
Google's button. `dist/fonts.css` points at `../fonts/`, which a bundler resolves inside the
package. A product that inlines its CSS (the account does, to save a request) cannot use relative
URLs, because they resolve against the page, so it copies `fonts/` into its own static assets and
calls `fontFaces("/assets/fonts/")`. Roboto's face is only in `google-button.css`, so it loads on
the sign-in page alone.

`unicode-range` matches what the files contain: Google Fonts' "latin" subset (Basic Latin,
Latin-1, the common punctuation and a few extras such as Œ and €), and Latin-1 for Roboto. The
account declared no range; the files have no Latin Extended glyphs, so declaring that range would
promise what they do not hold. A name with, say, ł or ő falls back to Arial for that letter, as it
does today. A Latin Extended cut is a new file (with a new name, account D-17) if it is wanted.

## D-8 — The design audit: what it checks, and what is an error (2026-10-10)

`ui-audit <url...>` is hub ui-standard §3's enforcement, Canonify's `design-audit` made generic:
instead of probes per selector it measures every rendered element of a page against the tokens.
Each URL runs at 1280 and 380 px wide, light and dark (`prefers-color-scheme` emulated), each a
fresh Chromium context through Playwright, which the product installs (a peer dependency; this
package carries no browser). axe-core is a dependency and is injected from `node_modules`, with
CSP bypassed for the audit only, so a page's strict CSP need not allow it.

| Rule | Checks | Severity |
|---|---|---|
| `contrast` | text colour, alpha composited, against the background found by walking up the ancestors (Chromium's canvas if none paints); 4.5:1, 3:1 for large text (24 px, or 18.66 px at 700); disabled controls exempt | error |
| `contrast` | text over a background image or gradient, which cannot be measured | review |
| `text-min` | text under 11 px | error |
| `font-size` | a size on neither ladder (`text.chrome`, `text.content`); h1 may sit anywhere between `h1-min` and `h1`, because it is fluid | error |
| `font-family` | the first family of every text element is Archivo, Archivo Condensed or Space Mono (Roboto only inside `.gsi`); every loaded font face is one of those | error |
| `radius` | every corner 0, a radius token (3, 6, 8, 10), 50% or a pill (999 px and over) | error |
| `spacing` | margins, paddings, and gaps on flex and grid containers, in px, on the 4 px grid or in `--allow-spacing`; `auto` and percentages skipped | error |
| `target-size` | `a[href]`, `button`, `input`, `select`, `[role=switch]`, `summary` at least 24 by 24 px, with SC 2.5.8's exceptions (a link inside a sentence; a control whose label is 24 by 24; an undersized target whose 24 px circle touches no other target or circle) | error |
| `target-primary` | below 560 px wide, `button`, `.button` and submit inputs at least 44 px tall (the switch and Google's 40 px button excepted, D-5) | error |
| `palette` | text, background and border colours match a token value within 2/255 per channel, any alpha; the tokens include every role for every product in both themes and every `color-mix()` and `light-dark()` components.css derives from them; `--product` narrows the accents to that product's | warning |
| `axe` | every violation of axe's WCAG 2.0, 2.1 and 2.2 A and AA rules | error |
| `third-party` | any request to an origin other than the page's (fonts, analytics, CDNs) | error |
| `js-budget` | script files per page against `--budget-js` (D-9) | error |
| `page-load` | the page did not load, or answered 400 or above | error |

Exit 0 with no errors, 1 with any; warnings and reviews never fail a build. **Palette is a warning**
because the rule is a match against measured colours: D-5 lets a product mix a shade from roles
(`color-mix()`), which is right but is not a token value, and a near miss after a browser's
rounding should not break a build. A product that wants it strict reads `severity` from the JSON.
**Everything the standard states as a floor is an error**, including spacing: geometry is fixed
(D-90), and drifting from the tokens "is a failing check, not a code review comment".

Google's button (`.gsi`) keeps Google's colours, Roboto, its 4 px radius and its 10 px gap, so its
subtree is exempt from palette, family, size, radius and spacing; contrast still applies.

**The parity spacings fail without the flag.** D-5 kept a handful of the account's optical values
off the 4 px scale. Measured on the demo, they are 2, 6, 9, 10, 14, 18 and 22 px: D-5's list
missed the 22 px (the margin under a heading before a list, `.back`, a card's phone padding) and
the 2 px before `.brand .sub`. The audit has no built-in exception for them, so the package's own
demo is audited with `--allow-spacing 2,6,9,10,14,18,22`, and so is every product on the
component layer until these values move to the scale, in a decision of their own. The flag names
the debt where everyone sees it, instead of hiding it in the audit. (Paid in D-14: the component layer has no off-grid
spacing since 0.5.0, and the demo is audited without the flag.)

What the audit does not see: hover, focus and open states (it measures the page at rest),
pseudo-elements, SVG fills, and text positioned over something other than its DOM ancestors.
Opacity other than `disabled` is not factored into contrast.

The first run found two real WCAG 2.5.3 (label in name) failures in the demo, through axe's
`label-content-name-mismatch`: the brand link's visible text read "Forspringkonto" (two spans with
nothing between them) against the label "Forspring-konto, forside", and a "Log ud her" button was
labelled "Log ud på Safari på iOS". The shell helper now puts a space between the word and the
product (invisible in the flex row, a word break to assistive technology), and the demo's labels
start with their visible text.

## D-9 — The script budget counts gzipped script files; off-origin requests are answered, not fetched (2026-10-10)

Hub ui-standard §3 sets the budgets in gzipped bytes: console pages 0 KB by default, about 20 KB
with htmx, a rich app's first route at most 300 KB. `--budget-js` takes the same unit (`0`,
`20kb`, `300kb`; 1 KB is 1024 bytes). For each same-origin script file the audit counts its
transferred body when the server compressed it, and what the body gzips to when it did not, so a
local `wrangler dev` (which may not compress) measures what production will send. Inline scripts
are part of the document and are not counted: the standard's second step, a few lines under a
nonce, stays possible at a budget of 0.

Off-origin requests are recorded as `third-party` findings and answered with an empty 204 by the
audit itself; they are never fetched. The CLI also resolves only the audited hosts in Chromium
(`--host-resolver-rules`), so DNS prefetch and preconnect cannot reach a third party either. A run
is then the same offline as online, a third party's speed or outage cannot change the result, and
the tests need no network. The cost: a third-party script's weight is not measured, which does not
matter, because the request alone fails.

## D-10 — The audit can be given a session and expected refusal statuses (2026-10-10)

The account's pages (its first consumer, account tick kts) are mostly signed in, and three of the
ones people see are refusals: not invited (403), product off (403) and sign-in unavailable (503).
`ui-audit` as first cut audited signed-out 200 pages only, so it gains two flags.

**`--cookie-env <NAME>`** sends the Cookie header value from environment variable `NAME`. A
session cookie is a credential, so: it is read from the environment only, never from argv (any
user on a host can read another's command line); a refusal names the variable, never the value,
and a value given where the name belongs is refused without being echoed; everything the CLI
prints, including an unexpected error's stack, passes a redactor that takes out the whole value and
each cookie's value, raw, URL-encoded, decoded and JSON-escaped. It travels as an extra HTTP
header on the page's browser context rather than as a cookie in the jar: `route.continue()` cannot
set `Cookie` in Chromium (it is dropped, checked with Playwright 1.64), and a jar cookie would need
Domain, Secure and `__Host-` handling over local http. It reaches the audited origin only, because
every other HTTP request is already answered by the audit inside the browser (D-9) and a WebSocket
to another host is closed unopened. Each URL runs in its own context, so two audited origins each
get it; audit one product's pages per run.

**`--allow-status <list>`** (400 to 599) lets a page answer with one of those statuses and still be
audited, instead of failing `page-load`. A refusal page is a page a person reads; it must meet the
standard as much as the home page. Any status not listed still fails, so a page that breaks into a
500 is not hidden by a flag meant for its 403.

## D-11 — The repo is public (2026-10-10)

Peter made `forspringai/ui` public so every product's build (Workers Builds, Google Cloud) installs
it by git tag with no token. It holds only tokens, CSS, fonts (SIL OFL) and the audit tool: no
secrets and no customer data.

Licence: **MIT**, copyright Writeflow ApS (Peter, 2026-10-10). The fonts keep their own SIL Open
Font License 1.1, as LICENSE says.

## D-12 — Redirects: a redirected page fails; an off-origin redirect hop is reported (2026-10-10)

Found in the final review of epic 8f4 (tick 8sn), checked with Playwright 1.64. A route sees only
the first URL of a redirect chain, so when an audited, same-origin URL answers 302 to another
origin, Chromium follows it itself and the route in D-9 never answers it. `--host-resolver-rules`
stops that for names, but an IP literal needs no resolving: a page whose `/r` redirects to
`http://192.0.2.1/` reaches that address. The audit cannot stop the hop from inside the browser,
so it records every redirect hop to another origin as a `third-party` error ("reached through a
same-origin redirect") rather than letting it pass unseen. The `--cookie-env` header was not sent on
any redirect hop, same-origin or not (measured at the receiving server), so the session does not
leak this way.

That second fact made a quieter failure possible: a signed-in URL that redirects is audited signed
out, and the page it lands on (a sign-in page, say) can pass in its place. A page whose own
navigation redirected is now a `page-load` error naming where it led; give the audit that URL. The
account's audited URLs answer directly (200, 403) and are unaffected.

## D-13 — A product menu, crumbs, and a traffic-light signal palette (2026-10-12)

Asked for by Peter reviewing PulseSpring's console: its navigation was rows of links (the org's
name, then the sections, then a breadcrumb) above every h1, and "down" read as the brand, because
the console showed it as a small `--danger` outline tag next to magenta links and buttons.

**Menu.** `shell({ menu })` gives a product's console a real menu: a sidebar beside main on a wide
screen, and the same menu folded under "Menu" (a `details`, no script) below 800px. On top sits the
context, the organisation the console is for, with a switcher when the person has more than one.
Then groups of items, optionally labelled ("Projects"). An item is the page (`current: true`,
`aria-current="page"`) or the page's parent (`current: "parent"`, `aria-current="true"`: a check
under its project); both get the muted surface, ink, and the accent only as a 2px edge rule (D-5).
An item can carry a badge, a count with a signal mark and words for a screen reader ("2", down).
With a menu the frame widens from 920px to 1120px and main keeps a 760px measure. The sidebar and
the fold are two renderings of one menu, so neither depends on `::details-content`; the hidden one
is `display: none` and out of the accessibility tree.

**Crumbs.** `crumbs(label, links)` is the page's parents, quiet (chrome meta size, mono, muted,
no underline until hover), before the h1. The page itself is the h1, never a crumb.

**Signal.** A monitored thing's state (a check up or down, a site reachable) is not a status in
D-3's sense: it is the whole point of a monitoring screen and must read at a glance, as a traffic
light, never as the brand. So it gets its own four colours, `--signal-ok`, `--signal-warn`,
`--signal-down`, `--signal-off`, and its own helper, `signal(word, s)`: a mark and the word, the
word in ink. The mark repeats the meaning in shape as well as colour, since red and green are the
pair colour-blind people confuse most: ok a dot, warn a triangle, down a diamond, off (paused, new,
not judged) a hollow ring. `notice({ signal })` is the neutral card with the signal as its edge
rule and its mark before the title, for "2 checks are down".

| | Light | Dark | mark on surfaces (min) | closest accent |
|---|---|---|---|---|
| ok | `#1E9E48` | `#3DD06A` | 3.07 / 8.54 | DataSpring teal, 15 / 17 |
| warn | `#B87503` | `#F5B830` | 3.32 / 9.65 | SiteSpring terracotta, 12 / 19 |
| down | `#EE0A32` | `#FF2D3F` | 3.92 / 4.67 | SiteSpring terracotta, 10.9 / 11 |
| off | `#7D808A` | `#7C7F88` | 3.48 / 4.30 | DataSpring teal, 11 / 12 |

A mark is a non-text graphic beside its word, so the floor is 3:1 (WCAG 1.4.11) on background,
card and muted, not text's 4.5:1; that is what lets the signals be vivid where `--danger` must be
deep enough to be read as text. Down is 18 from PulseSpring's magenta in both themes (`--danger`
is 13), and every signal is at least 10 from every accent (`test/contrast.test.ts`). `--danger`,
`--success` and `--warning` keep their jobs: an error, a destructive button, an outcome in words.

## D-14 — Control geometry, the select's chevron, and every spacing on the 4px scale; 0.5.0 (2026-10-12)

Asked for by Peter from SiteSpring's console header on 0.3.1: the organisation `<select>` showed
the browser's own chevron jammed against its right border, with 12px of padding at the start and
none at the end, so the text and the arrow read as misaligned. The cause was general: a select
was styled as a text input and kept its native arrow, inputs were 46px tall and buttons 44px, and
nothing tied a control's height to the others'. 0.4.0 was already tagged (D-13), so this is 0.5.0;
an old version with new CSS would leave browsers on a year's cache (account D-20).

**Control heights are tokens.** `geometry.json` gains `control`: `height` 44px, `height-small`
32px and `touch` 44px, each an alias of a space step (`{space.11}`, `{space.8}`), so they are on
the grid by construction. They are emitted as `--control-height`, `--control-height-small`,
`--control-touch`, as Tailwind's `--spacing-control`, `-control-small`, `-control-touch`
(`h-control`) and as `control` in tokens.js. Inputs, selects, textareas and buttons all take
`min-height: var(--control-height)` and 12px of padding; small ones (`.small`) and every input or
select in the bar take the small height and 4px. A control's line-height is what the height
leaves after its padding and two 1px borders (`--_control-line`, 18px; 22px small), so the text of
every control of a size sits at the same height, and a row of them (the bar, `.toolbar`, a form)
shares one baseline whatever its alignment. min-height rather than height, so a long label still
wraps. Under 560px every input, select and button reaches `--control-touch`; a small one takes the
default box with its smaller type, so its text stays centred. A textarea keeps a 20px line for
reading.

**The select draws its own chevron.** `appearance: none`, and two `linear-gradient`s in 5px tiles,
each one diagonal stroke, make a 10 by 5 caret in `--muted-foreground`, 12px from the end, with
`padding-inline-end: 32px` reserving its room. Gradients, not a `url()` or data: SVG, because a
console's CSP is `img-src 'self'` and an image would need `data:` allowed; the stops are a pixel
soft each side so the strokes are antialiased. The control stays native: keyboard, the phone's
picker, the option list in the page's color-scheme. `:dir(rtl)` moves the caret to the start; a
list box (`multiple`, `size` over 1) has none. Disabled inputs and selects are the muted surface
with muted text. `appearance: base-select` (a customisable picker) is left for later.
`shell({ controls })` places controls in the bar after the switcher, and `.toolbar` lays a row of
controls out with a text input taking the room.

**The audit and the chevron.** A background image under text is "review" in the contrast rule
(D-8), and the chevron is a background image, so every select would have become a review item.
The audit now measures a select's text against its own background colour when the select's own
background image is only gradients: the chevron sits in the padding, beside the text. Any other
image, or one on an ancestor, is still a review.

**Every spacing is on the scale.** D-5 kept the account's optical values (2, 6, 9, 10, 14, 18, 22)
for parity, and D-8 made every consumer pass `--allow-spacing` for them. They move to the nearest
step, chosen per place: h1 and h2 to 12 below (were 10 and 14), paragraphs and `.fine` to 16 (14),
`.fine + .fine` and the field gap to 8 (6), the kicker to 12 (10), the bar's padding to 8 (10; the
bar stays 64px), the brand's divider to 12 each side (the 8px gap and 4, then 12; were 8 and 2, then 10), the switcher's
gap to 8 (6), the menu's item and context gaps and the badge's gap to 4 (2, 2, 6), the fieldset row
gap and the list's row gap to 12 (10), list rows to 16/20 (14/18) and 12/16 on a phone (14), the
skip link to 12/16 (10/14), the `h1 + list` and `.back` margins to 24 (22), the tag to 0/8 with a
20px min-height (2/9), the switch to 4px padding and a 40 by 24 track with its thumb 4px in (6,
38 by 22, 3), and on a phone the card and state padding to 24/20 (22/18, 24/18) and table cells to
8/12 (10/12). `test/components.test.ts` now fails on any px literal in a margin, padding, gap or
inset that is not a multiple of 4 (the skip link's -9999px aside), and the demo passes the audit
with no `--allow-spacing` for all five products, at 1280 and 380px, light and dark.

What stays in px, because it is not spacing: 1px borders and hairlines, the 2px focus outline and
its 2 to 3px offsets, the 2 to 3px accent and signal edge rules, the text underline offset, the
marks' own sizes (the 6px chevrons and tag dot, the 10 and 11px signal marks, the 18px checkbox),
the chevrons' 1.5px strokes, and the optical nudges done with `transform`. The audit does not
measure any of them as spacing.

**`.menu` is `nav.menu`.** D-13's `.menu` rule made any element of that class a grid with a 24px
gap; SiteSpring's own `details.menu` (its account menu in the bar) became 68px tall and its avatar
sat off the bar's line. The rules now match `nav.menu`, which is what `shell` writes. The class is
unchanged, so no markup changes.

## D-15 — A product's bar carries only its own name; 0.6.0 (2026-10-14)

Hub D-98 (Peter): a product is its own brand, like Word signed in with an Office account. `shell()`
with a `product` other than `forspring` shows the product's name alone as the wordmark ("SiteSpring"),
with no Forspring mark or name, and titles end in " · <product>". Forspring's own pages (product unset
or `forspring`: the account, forspring.ai) keep the mark, "Forspring" and the small label ("konto").
"Sign in with Forspring" and the account stay Forspring-branded, since the account is the shared one.
Products upgrade to 0.6.0; nothing else changes.

## D-16 — The audit waits for single-page apps, and can allow an API origin; 0.7.0 (2026-10-14)

Asked for by DataSpring, whose console is a React single-page app with lazy routes and its API on
another local port. The audit measured each page at the load event, when such an app has drawn
nothing, and every call to the API was a `third-party` error answered empty, so the app never drew
at all.

**Every page waits until it has settled.** After load, the audit waits until no request is open
and neither the network nor the DOM (a MutationObserver over the document) has changed for 300 ms,
for at most 10 s; then it measures. A static page is quiet at once and costs 300 ms per run (four
runs per URL). A page still changing at 10 s (a poll, a ticking clock) is measured anyway with a
`page-load` review finding, so the run stays bounded and a half-drawn page is visible in the output
without failing it. This is the default rather than a flag, so an app works with no flags, and
Playwright's own `networkidle` (500 ms, network only) was not used because an app draws after its
last response.

**`--wait-for <selector>`** waits for that element to be visible (Playwright's `visible` state)
before the settle step. Not visible within `--wait-timeout <ms>` (default 30000, the same as the
page load's) is a `page-load` error whose selector is the selector and whose value names it and the
page, and the page is not measured, since measuring a sign-in screen or an error state in its place
would pass the wrong page (D-12's reasoning). **`--settle <ms>`** (default 0) is a fixed wait after
the settle step, for a page that draws on a timer with nothing in flight before it.

**`--allow-origin <origin>`** (repeatable, an http(s) origin with no path) lets the page's requests
to that origin through: they are not `third-party` findings, the CLI lets the host resolve, a
WebSocket to it stays open, and its scripts count towards `--budget-js` (they are the product's
code). Everything else off-origin is still answered by the audit and never fetched.

**The cookie goes to the allowed origins too**, rather than through a separate `--cookie-origin`.
`--cookie-env`'s value is an extra header on the browser context (D-10), so it is on every request
the audit lets through; an allowed origin gets the same cookie as the page. That is the simpler
choice and fits the case: a local app and its local API share one session. A run that must not send
the session to an origin does not allow that origin. The API answers the page's CORS itself, as in
a browser; with the header injected below the page, a plain `fetch` with no credentials carries it
(checked with Playwright 1.64 and Chromium, test/audit.test.ts). The same options are fields on the
exported `audit()`: `allowOrigins`, `waitFor`, `waitTimeout`, `settle`.

The tests use `test/fixtures/spa.html`, a page that draws only after an API on a second port
answers, with the session, 600 ms after load.

## D-17 — One bar with org, product and user menus, the standard pages, the refusal vocabulary and React wrappers; 0.8.0 (2026-10-14)

Hub D-99 (one way in, approved by Peter) makes the bar and the screens around signing in the
package's, so no product can drift: hub tick f0t, `docs/one-way-in.md` "The bar, in every product",
"Every screen around signing in" and "One vocabulary for refusals".

**The bar.** `shell()` (and `bar()` alone, for a rich app's own frame) takes three new options:
`org` (the org switcher), `products` (the product switcher) and `userMenu`. Each is a `details`
element like the switcher, so it opens with no script, a keyboard reaches it with Tab and opens it
with Enter or Space. The wordmark stays the product's name alone (D-15, hub D-98) and leads to the
org's home, `/o/<org>/`, when `home` is unset.

- **Org switcher:** the customer's name in the bar; the panel lists every org with the person's role
  ("ejer", "administrator", "medlem", "læser", as the account writes them) and "Administrer folk i
  <org>" to the account's people page. Hidden with one org; the org then shows only in the user
  menu's head. Each link keeps the person's place: `orgPath("/o/acme/runs", "globex")` is
  `/o/globex/runs` (a query or hash kept, a path outside `/o/` the org's home); a page that does not
  exist there is the product's to send home. `href` per org overrides it.
- **Product switcher:** "Produkter"; the panel is "<org> har", the org's products with the current one
  marked "her", and "Alt for <org> hos Forspring" to the account's org page.
- **User menu:** an avatar with the person's initials (`initials()`), its accessible name the
  initials then the name and "din konto" (WCAG 2.5.3: the visible text first). The panel: name,
  address, "<role> i <org>", "Din Forspring-konto", "Agenter og nøgler i <org>", Dansk / English (this
  page in each language, the current one marked and `lang`/`hreflang` set), and "Log ud af Forspring"
  as a small, wide ghost button in a POST form to the product's sign-out with its hidden fields
  (the CSRF token). Sign-out signs out of Forspring (hub D-99 item 3); the product does the redirect.
- `switcher` and `user` still work and are marked deprecated; a product moves to `products` and
  `userMenu` when it adopts the account's org pages. With the bar's org switcher, a product drops its
  menu's `context`: the hub's rule is that org and people are not repeated in the menu.

**The bar's words are the package's.** D-6 kept the helpers free of copy apart from the skip link
and the switch's words. The bar and the standard pages are the exception, in Danish and English:
the point of D-99 is that every product says "Log ud af Forspring" and "Organisationen findes ikke,
eller du er ikke med i den" the same way, and a catalog per product is how they drifted.

**Phone.** At 560px and below every summary is 44px (D-5's touch floor), the avatar 44 by 44, and a
panel's links 44px tall. The panels open full width under the bar (the menus become `position:
static` and the panel is placed against `.bar-inner`, now `position: relative`), so none runs off a
380px screen. At 380 the bar wraps to a second row when it must, and the org's name ends in an
ellipsis past 11rem (16rem on a wide screen); the panel shows it whole.
Panels take `--popover`, the switcher's shadow and radius; the current item has the accent only as
an edge rule (D-5); `.switcher a[aria-current]` replaces `[aria-current="page"]` for that.

**The refusal vocabulary** is `@forspring/ui/refusals`, with no markup and no dependency, so a CLI or
an MCP server imports it alone: `REFUSALS[reason]` gives `status` (HTTP), `exit` (suite-standards
§6) and `da`/`en` `{ title, text, fix }`; `REFUSAL_REASONS` lists the eight in the hub's order and
`isRefusal()` checks a string. The statuses: `not_signed_in` 401, `org_required` 400,
`not_a_member` 404 (the same as an org that does not exist, so names cannot be probed; its words
say "does not exist, or you are not in it" and the page never shows the org's name),
`product_off`, `org_suspended`, `role_too_low` and `org_mismatch` 403, `account_unavailable` 503.
Exit codes 4, 2, 3, 4, 4, 4, 4 and 1.

**The standard pages** are `@forspring/ui/pages`: `chooseOrgPage`, `noOrgPage`, `refusedPage` and
`accountUnavailablePage` return `{ status, title, narrow: true, body }`, to spread into `shell()`
and answer with `status`. Choose an organisation lists each org with the role and when it was last
used (a `Date` is written in the page's language, Copenhagen time), the one this browser used last
(`lastHere`, the product's own cookie, never server state) first, tagged "Sidst brugt her" and the
primary action. No organisation yet says who you are signed in as and who to ask. A refusal is one
card: the reason as a kicker (so an agent or support reads the stable code), the title, the text,
what is specific (the org, the role needed, the credential's org, your orgs, up to three people
who can fix it as mailto links), the fix, the one action that fixes it (sign in, billing, try
again) and the exact command for an agent. The account not answering is 503 with "Nothing is lost;
try again in a minute", never a guess. Classes: `.std-page` plus `.choose-org`, `.no-org` or
`.refused` and `data-reason`, `.std-label`, `.std-people`; `code` is now Space Mono.

**React wrappers** are `@forspring/ui/react`: `Bar`, `ChooseOrg`, `NoOrg`, `Refused`,
`AccountUnavailable`, and `fromHtml()`. Each renders the helper's outer element with its
attributes as props and its inner HTML through `dangerouslySetInnerHTML`, so the markup is the
helpers' own, byte for byte (`test/bar.test.ts` compares `renderToStaticMarkup` with the helper for
every page and reason), and escaping is the helpers'. Rewriting the markup as JSX would have been
a second copy to keep in step, which is what this package exists to prevent. The menus need no
handlers; their links are plain links, so switching org or product is a full navigation, which it
is anyway (another org's data, another product's origin). React is an optional peer dependency
(`>=18`); no JSX, so the file needs no build step of its own. A rich app sets the HTTP status of a
refusal on its server, since the wrapper only draws.

**Build.** `src/html.ts`, `refusals.ts`, `pages.ts` and `react.ts` compile together to `dist/`, with
`rewriteRelativeImportExtensions` so the sources keep their `.ts` imports for Node and the output
says `.js`. The demo shows the new bar (with `?open=org-switcher|product-switcher|user-menu` to open
a panel for a screenshot or the audit), and every standard page as its own page in DataSpring, in
Danish and English, under `dist/demo/pages/`; all twenty pass the audit at 1280 and 380, light and
dark, with no findings.

## D-18 — Marks and wordmarks: the doll in every bar, brand files per product, favicons from shell(); 0.9.0 (2026-10-15)

Hub D-101 (Peter, wordmark option A, all ink). Amends D-15: a product's bar now has a mark, its own.

**The bar.** Every bar is the doll plus the wordmark. A product's: its doll in its accent and its name
in ink, still no Forspring mark or word (hub D-98). Forspring's own pages (`product` unset or
`"forspring"`): the doll in ink (paper on dark), "Forspring" and the small label. The wordmark is
unchanged, Archivo Condensed 900 in `--foreground` at the existing sizes. The React `Bar` is `bar()`'s
markup (D-17), so it follows with no change of its own.

**The doll's colour is a role, `--mark`**, rather than `--primary`: Forspring's buttons and links
stay blue while its doll is ink. `role.mark` is ink in both role files and becomes the accent in
every product's `[data-product]` block, except `forspring`, which keeps ink; `marks` in tokens.js and
`themeFor(...).mark` carry it. A test holds every doll at 3:1 on the page and the card (WCAG 1.4.11).

**`spring` is a product** in `Product`, the tokens and `PRODUCT_NAMES`, its accent an alias of
Forspring's blue (`#2244FF` / `#6B83FF`), so the suite has one blue. The audit and the demo run six
products. The older forspring.ai blue is gone from the repository (a test greps for it).

**Brand files are generated** from the tokens by `pnpm build` into `dist/brand/<product>/` (what
products serve; exported as `@forspring/ui/brand/*`) and the same into `brand/<product>/` for people:
`mark.svg` and `favicon.svg` (cropped to the doll, so 16 px is all doll), each with its dark variant in
a `prefers-color-scheme` rule; `logo.svg`, the lockup with the wordmark as outlined paths and the clear
space as its margin; and PNGs rendered from them in Chromium (favicon 16 and 32, apple-touch 180 and
icon-512 on paper, logo 1200 × 300 transparent). The PNGs make Chromium a build dependency, as it
already was for the tests; it renders the SVGs exactly as browsers will, which no pure JS rasteriser
we could add would promise. The SVGs are part of the dist snapshot (D-2); the PNGs are checked for
their sizes and their pixels' token colours instead, since a renderer update may shift an
anti-aliased edge.

**The wordmark outlines** are `brand/wordmarks.json`, written by `scripts/wordmarks.py` with
fontTools and HarfBuzz from our own `archivo-condensed.woff2` at wght 900, kerned, with the bar's
-0.01em tracking. Python, run by hand when a name changes, because instancing a variable font
correctly is what those two tools do; the build itself stays Node and reads the JSON. The old
`forspring-*` files are removed; nothing referenced them, and `brand/forspring/` replaces them.

**Favicons.** `shell()` writes the PNG icons (with `sizes`, first), the SVG icon and the
apple-touch icon for `product` (Forspring when unset) from `brandBase`, default
`/assets/ui/<version>/brand/` (`DEFAULT_BRAND_BASE`), the versioned path products already copy the
package's files to (account D-20). `favicon` names other files, or `false` leaves them out.
`faviconFor()` and `faviconLinks()` give the same tags to a page not drawn by `shell()`. `VERSION` in
html.ts carries the version for that path; a test holds it to package.json's.

The rules (one mark, colour only in the mark, ink wordmark, the lockup, clear space a quarter of the
doll's height, the smallest doll 16 px) are in `brand/README.md`.

## D-19 — Connect an agent: one panel, interactive sign-in first, keys folded; 0.10.0 (2026-10-16)

Hub D-102 (Peter: the main way to authenticate MCP and the CLI is interactive, headless CLI included;
predefined keys stay supported but are secondary) and hub tick 6h0. The audit behind it,
`docs/agent-connect-plan.md` in the hub, found SiteSpring's console the one surface still leading with
a pasted key, DataSpring with no panel and PulseSpring with no MCP setup anywhere. Three products and
the account's Agents page writing the same four tabs would drift the way they already had, so the
panel is the package's, with its words, as the bar's are (D-17).

**The API** is `@forspring/ui/connect`: `connectPanel({ lang, product, org: { slug, name }, mcpUrl,
cliName?, multiOrg?, installUrl?, keysHref?, createKey?, open?, headingLevel?, id? })` returns `Html`,
a `section.connect`. `connectServerName()` is the client name rule from the plan (`<cli>`, or
`<cli>-<org>` for a person with several orgs, so connections to two orgs sit side by side), and
`cursorInstallUrl()` Cursor's documented deeplink with `{"url": …}` as base64 JSON. The React
`ConnectAgent` is `fromHtml(connectPanel(props))`, the same markup byte for byte, as D-17's wrappers.

**The copy is the hub's, word for word**, in Danish and English; a test checks every sentence. Claude's
own interface words (Customize → Connectors, Authenticate, Connect) stay English inside the Danish,
because Claude has no Danish interface and a person must find the same words on screen; they carry
`lang="en"`. The `{org}` of the sentences is the org's name; `--org` takes its slug.

**No key in the default tabs.** Claude Code is `claude mcp add --transport http --scope user <name>
<url>` with no `--header`, Claude.ai the three connector steps, other clients the URL, the CLI
`curl … | sh` and `<cli> auth login`. A test holds the four tabs free of `Bearer`, `Authorization`,
`API_KEY`, `<nøgle>`/`<key>`, `--header` and `?org=` (the one URL form strict OAuth discovery
refuses, RFC 9728 and Claude.ai's exact `resource` match). Keys are under a `details` "Automatisering
og CI", closed, drawn only when the product passes `keysHref` (its keys page now, the account's
`/o/<org>/agents?product=<p>` after tez) or `createKey` (its own POST form, CSRF fields hidden). The
link reads "Se og tilbagekald alle agenter i {org}", the plan's words for that page.

**Tabs with no script.** Radio buttons, visually hidden, with their labels as the tabs, in a fieldset
with a hidden legend; CSS shows the checked client's panel with `.connect-tabs:has(input[value=…]:checked)`.
Radios rather than an ARIA tablist because a tablist needs script for its keys; a radio group already
gives Tab into the group and arrows across it, and a screen reader says "1 of 4". Rather than `details`
per client because four disclosures read as an accordion and allow none or all open; the person picks
one client. Each panel keeps a heading (hidden when the tabs work); the tabs' rules sit in `@supports
selector(:has(*))`, so in a browser without `:has()` every panel shows under its heading and the tab
row is gone, and nothing is lost. The chosen tab has the accent only as its edge rule (D-5), drawn as an inset shadow so the row
needs no negative margin (D-14). On a phone the labels are 44 px and all four fit one row at 380.

**Copy buttons are progressive enhancement.** Each command or URL is a `pre` with wrapping (a phone sees
the whole command, and no scrolled region needs a tab stop) and `user-select: all` on its `code`, so
with no script one click selects it. The buttons are in the markup but `display: none` until
`CONNECT_SCRIPT` has set `data-forspring-copy` on `<html>`, which it does only with the async clipboard
in a secure context: no button that cannot work. The script is a string the product places itself
(`connectScript(nonce)` writes it as an inline tag with the CSP nonce, stripped to base64 characters),
listens on the document so React panels drawn later work, and announces "Kopieret" in the panel's
status region. Buttons are "Kopiér" with a hidden "kommandoen" or "adressen", the visible word first
(WCAG 2.5.3). The audit's script budget counts files only, so the inline script costs a product nothing
against `--budget-js 0`.

**Not here yet:** an "Add to Claude" button (hub D-100 item 4 waits for a confirmed URL scheme), the
"Forbindelser og nøgler" list (the product's or, after tez, the account's), and the path form
`/mcp/o/<org>` (the product passes whichever URL it serves). The Claude Code steps were checked against
Claude Code's documentation, not run; the hub's plan asks for one clean-machine run before a product
ships them.

The demo shows the panel on the components page (`?tab=claude-ai|other|cli`, `?open=connect-ci`) and
on pages of its own in SiteSpring, `dist/demo/pages/connect.da.html` and `.en.html`, which
test/audit.test.ts audits at 1280 and 380, light and dark, with no findings.

## D-20 — Accents apart from each other and readable on the soft grey; 0.10.1 (2026-11-11)

Peter's brand and design review (hub `docs/brand/review-2026-11-11.md`, hub ticks ok6 and 857) found
two gaps in the colour tests. Accents were tested against the status and signal colours but never
against each other: AppSpring's plum and PulseSpring's magenta are 8.8 apart in light and 7.7 in dark.
Accents were also tested on the page and the card but not on the soft grey (`muted`), where
DataSpring's teal was 4.39:1.

1. **Every pair of distinct product accents is at least 10 apart** (OKLab x100), the bar status
   colours already meet. Spring and Forspring share one blue (hub D-101) and count as one accent. A
   pair waiting for a hub decision sits in the test's `PENDING` set and must still be too close, so the
   exception fails once the fix lands. Today only appspring/pulsespring is pending (hub queue
   brand-2).
2. **Every accent is at least 4.5:1 on every surface,** soft included, and every doll at least 3:1
   on every surface.
3. **DataSpring's light teal is `#0b7a7f`** (was `#0b7c82`), the smallest darkening that passes on
   soft (4.52:1). The two are 0.7 apart, under any visible difference. Hub D-90's table is amended to
   match.

## D-21 — AppSpring is violet; the pending pair is cleared; 0.10.2 (2026-11-11)

Hub D-116 (Peter, on the brand review's option page, queue brand-2). AppSpring's accent moves from plum
`#7b3f8c` / `#b57cc6` to violet **`#5d2eb8` / `#b09af5`**: 14.1 (light) and 11.9 (dark) from its nearest
accent, Spring's blue, against 8.8 and 7.7 from PulseSpring's magenta before. It is 7.27:1 on the soft
grey in light and 7.20:1 in dark, and at least 8.6 from every other accent under protanopia and
deuteranopia. The dolls, favicons and lockup are regenerated. The `PENDING` set in
test/contrast.test.ts (D-20) is now empty, so every pair of accents must be at least 10 apart with no
exception. BrainSpring keeps no token and wears Spring's doll (hub D-116 item 2).

## D-22 — A third type ladder for marketing pages, and the brand templates; 0.11.0 (2026-11-11)

Peter's brand review (hub `docs/brand/review-2026-11-11.md`, hub tick xl9) asked for a marketing type
scale, imagery rules and email, deck and social templates. Content's ladder tops out at a 40 px h1,
which is right for the account's pages and too small for a landing page's hero; the retired
forspring.ai site set its own sizes in CSS (a 48 to 116 px hero), outside any token.

`text.marketing` in `tokens/geometry.json`, beside `chrome` and `content`: eyebrow 13, lede 20, h3 24,
h2 30 to 36, h1 48 to 72. A fluid step is two tokens, `-min` for the phone and the plain name for wide
screens, as content's h1 already is, and a page writes `clamp(var(--text-marketing-h1-min), <vw>,
var(--text-marketing-h1))`. The hero stops at 72 rather than the old site's 116, so a two-line
headline (about 150 px at line-height 1.05), the lede and the call to action fit the first screen at
1280 × 720 under the bar. Running text on a marketing
page stays on content's body (15 px), so a page reads the same as the account. The ladder flows
through the existing build with no change to `src/emit.ts`: `--text-marketing-*` in tokens.css and
theme.css (`text-marketing-h1` in Tailwind) and `text.marketing` in tokens.js. Nothing is under 11 px.

The rules for using it, imagery, the doll in marketing and share images are `brand/marketing.md`; the
templates are `brand/templates/` (email, a 16:9 deck, 1200 × 630 and 1080 × 1080 social images), static
files on the token values, and test/templates.test.ts holds them to the tokens and to no third-party
requests. The design audit's scale still knows the chrome and content ladders only; teaching it the
marketing ladder (and the marketing h1's range) is its own change.

## D-23 — A native dialog, and the destructive-action confirm; 0.12.0 (2026-11-11)

Peter's brand review (hub `docs/brand/review-2026-11-11.md`, hub tick ah0): "No dialog; delete is one
click beside publish." In SiteSpring, "Delete site" sat next to "Publish changes" with only a notice
under it. `@forspring/ui/html` now has `dialog()`, `dialogTrigger()`, `dialogScript()` /
`DIALOG_SCRIPT`, `confirmDestructive()` and `regexEscape()`; `@forspring/ui/react` has `Dialog` and
`ConfirmDestructive`. `field()` takes `pattern`, `title`, `autocapitalize`, `autocorrect` and
`spellcheck`.

**A native `<dialog>`, opened with `showModal()`.** The browser does the hard parts: the rest of the
page is inert (no focus trap of our own to get wrong), focus goes to the `autofocus` element, Escape
closes, and the dialog sits in the top layer above the bar's menus. A `form method="dialog"` closes it
with no request. What the package adds is small: the close button is first in the footer and carries
`autofocus`, so the safe action has focus on open; the script returns focus to the trigger on close
(browsers do this too, but Safari not after a mouse click on a link, which never takes focus) and
resets the dialog's forms. A backdrop click does not close it: a destructive choice is left by a button
or Escape, never a stray click. No entry animation, so prefers-reduced-motion has nothing to stop. A
hand-built ARIA dialog would have needed all of this in script, and every product's copy of it.

**Progressive enhancement.** Opening a modal needs script, so the trigger is a link (`dialogTrigger({
dialog, href })`) to a server-rendered confirm page, and `DIALOG_SCRIPT` turns the click into
`showModal()` (it leaves a modified click, a new tab, to the link). The same helper draws that page
with `page: { keepHref }`: a section with the title as the page's h1, Keep a link back, the same POST
form. The script is a string the product places itself, as `CONNECT_SCRIPT` is (D-19); it listens on
the document, so dialogs React draws later open too.

**The typed name is checked by `pattern` and `required`, with no script.** The input's `pattern` is the
exact name, escaped for a regular expression, and the browser blocks the submit until the value
matches. Browsers compile `pattern` with the v flag, where an unneeded escape (`\-`) is a syntax error
and the browser then ignores the whole pattern, so `regexEscape()` escapes exactly the syntax
characters and `/`, and a test compiles the result as a browser does. Autocapitalize, autocorrect and
spellcheck are off, so a phone does not turn "bakery.example" into "Bakery.example". Until the name
matches, `.dialog-form:has(:invalid)` draws the destructive button in muted words on a hairline rather
than in danger; it stays a live button, so pressing it makes the browser say what is missing, and its
words keep their contrast (a faded button would fail the audit, which cannot know it is unavailable).
Disabling it outright would need script to enable it again.

**The server checks again.** A pattern is the browser's; a request can come from anywhere. The
product's handler compares the submitted name (field `confirm` by default) with the thing's name, and
the CSRF token, before it deletes anything. The helper's doc comment and the README say so.

**The confirm's words are the package's,** as the bar's are (D-17): "Behold" / "Keep", "Det fjerner A,
B og C." / "This removes A, B and C.", "Det kan ikke fortrydes." / "It can't be undone.", and the
field's label names what to type, "Skriv bakery.example for at bekræfte" / "Type bakery.example to
confirm", rather than the review's "Type the site name to confirm", because the helper serves more than
sites and the person should see the exact string. The title, the losses, `keepLabel` and
`confirmLabel` are the product's ("Behold hjemmesiden", "Slet hjemmesiden"). The dialog is an
`alertdialog` described by its body, so a screen reader reads what is lost with the title. Losses up to
four are a sentence; more are a list.

**Look.** `.dialog` is the card's surface at the panel radius with the popovers' shadow, 32rem wide,
`--space-7` of padding (`--space-5` on a phone), the backdrop the foreground (light) or the ground
(dark) at 45%. The footer is a wrapping row of ordinary buttons, so they share one box (D-14); the
destructive one is `button()`'s existing danger variant. The demo shows SiteSpring's case beside
"Udgiv ændringer", with `?open=delete-site` to open it for a screenshot or the audit, and the fallback
page as `dist/demo/pages/delete-site.<da|en>.html`; both pass the audit for SiteSpring and Forspring at
1280 and 380, light and dark, open and closed.

## D-24 — Agent approval, diff and "why it did that"; 0.13.0 (2026-11-11)

Peter's brand review (hub `docs/brand/review-2026-11-11.md`, hub tick sm9): "No agent-interaction
patterns: approvals, diffs and 'why did it do that' live in Spring's code, not the shared standard."
Until now a product asking a person to allow an agent's action had a card and two buttons.
`@forspring/ui/html` now has `approval()`, `diff()` and `explain()`; `@forspring/ui/react` has
`Approval`, `Diff` and `Explain`. No version bump in this change; the next release carries it.

**Why these three.** They are the three questions a person has when an agent acts for them: what does
it want to do (and may it), what exactly changes, and why did it decide this. `approval()` answers the
first and carries the decision; `diff()` the second, for a change to text or settings rather than a
list of items; `explain()` the third, folded away until asked, so it costs a line. Each works alone:
`explain()` also goes under something an agent already did, `diff()` in a review page.

**One request, the same words on a page and in Slack.** Spring already asks for approval in Slack
(Spring's `apps/harness/src/approval-message.ts`, cards built with `cards.ts`). The page reuses its
vocabulary so a person who saw the card in a channel and opens the page reads the same request:

| Spring's Slack card | `approval()` |
|---|---|
| Card title ("Connect a system", "SiteSpring: change something live") | the section's heading, `title`; the agent on the kicker line with "Waiting for approval" |
| Fact "Asked by: Maria via Spring" | dt "Asked by" / "Anmodet af", dd "Maria (Finance) via Spring" (`onBehalfOf`, `agent`) |
| Fact "Why" (and "Why:" on the skill card) | dt "Why" / "Hvorfor", with "Follows <the skill, linked>" |
| Fact "Expires" | dt "Expires" / "Udløber", a Date in Copenhagen's time, or words |
| Fact "What it does" and the closing sentence ("Approving sends exactly this at once …") | dt "What it does" / "Hvad det gør", the `effects`, a warning one marked |
| The diff, or the channel card's "only what changes" lines, "Nothing changes." | dt "What changes" / "Hvad ændres", the items with "+k more"; `diff()` for field and text changes; "Nothing changes." / "Intet ændres." |
| Buttons Approve (primary) and Reject | POST forms: approve (primary, "Approve" by default, the product's "Approve and send"), "Edit first" as a link, reject (ghost), and "See the draft" |
| Decision record "Approved by", "Rejected by", "Already decided" on the other copies | `outcome`: "Approved by Mette Kexample · 4 Nov 2026, 10:41", "Rejected by …", "Expired …", with a note |

The facts are a description list, one row per fact in the card's order, because the card's facts are
label and value pairs; that keeps the two in step when one gains a fact. The labels are the package's,
in Danish and English, as the bar's and the confirm's are (D-17, D-23); the title, summary, items,
effects and button labels are the product's. Reject is a ghost button, not danger: Slack's red marks
the choice that is not the primary one, but in this package danger means something is lost (D-23), and
rejecting loses nothing.

**Spring's Block Kit cards are unchanged.** This tick adds the web side only. Aligning the card's words
with the page where they differ (the card says "Approve" where a product page says "Approve and send",
has no "What changes" label, no "Edit first" and no draft link) is a Spring tick, not this one.

**A decision closes every copy.** Spring sends a request to several approvers, and once one decides it
redraws the others (`otherCopies()`, Spring's D-52), so nobody approves what someone else rejected. The
page does the same with `outcome`: it replaces the buttons and the expiry with a signal and the words
(approved a dot, rejected a hollow ring, expired a triangle; D-13's marks, each with its word), and
keeps the request's facts as the record of what was decided. The decision is the server's: the forms
post to the product, which checks the CSRF token, that the person may decide and that nobody decided
first, then draws `outcome`. The helper's doc comment says so.

**Diffs are the caller's.** `diff()` has no diffing algorithm: the server knows what changed (Spring's
`configChanges()` already compares the fields it cares about) and passes before and after pairs, or
lines with a kind. Field changes are a table of field, before and after (`table()`, so a wide one
scrolls on a phone); a missing value is "None" / "Ingen". Lines are `ins` and `del` with a visible +
or −, the hidden words "Added:" / "Removed:" for a screen reader, and a wash of the success or danger
colour behind them. That is the one place a status colour stands for something other than a status:
added and removed are the state of a line, and the sign and the words carry it, so the colour only
repeats them, as AGENTS.md asks of every status colour.

**"Why Spring did this" is closed by default.** A native `details`, no script, its summary a full
control's height, titled from `agent` ("Hvorfor Spring gjorde det"). The steps are an ordered list:
what it did, what it was based on ("Based on" is the skill card's "Based on" fact), linked when it can
be opened, and the time of day, since a trail is minutes long. The rule or skill it followed closes
it, in the same "Follows" words as the approval's why. `approval({ explain })` draws one inside the
request, between the facts and the buttons.

**Look.** The approval is a card (`--radius-card`, `--space-7` of padding, `--space-6` / `--space-5` on
a phone), its title the content h3 size in the display face, the labels in the mono meta size beside
their values on a wide screen and over them on a phone. The changes are a ruled list in tabular
figures; each effect has a mark (a dot, or a warning's triangle and a danger's diamond in the status
colour, beside bold words). The buttons are ordinary buttons in one wrapping row, so they share one
box (D-14), and on a phone they share the row's width with the draft link on its own line. The demo's
"Agentgodkendelse" section shows the brand review's payment-reminders case waiting, with its trail, one
already approved, and a channel's setup before and after.

## D-25 — A table at scale: search, filters, the stated order and paging; 0.14.0 (2026-11-11)

Peter's brand review (hub `docs/brand/review-2026-11-11.md`, hub tick tiu): "The table helper lists
every row. The pattern adds search, a filter, a sort order and paging." The review's mock-up is
PulseSpring's checks: "Search 248 checks", the chips "Needs attention 2" and "All 248", the columns
Check, State (a signal with its word), Uptime 30d and Response, and the footer "1-6 of 248, worst
first" with Previous and Next. `table()` now takes an optional `controls` part and `Column` an optional
`sort`; `@forspring/ui/html` has `pagination()` and `pageOf()`; `@forspring/ui/react` has `Table` and
`Pagination`. No version bump in this change; the next release carries it.

**Added, not changed (D-5).** `table()` is the API every product already calls. Without `controls` and
without a sorting column it draws the same bytes as before, and a test pins them. With `controls` it
wraps the frame in `.data-table` with the controls above and the footer below.

**A GET form and links, so the URL holds the state.** The search is a `form method="get"` with no
action (it goes to this page) and the filters, the sortable headers and Previous and Next are links.
So the page works with no script, a person can bookmark, share or reload a filtered, sorted page and
get the same rows, Back goes to the page before, and the server, which has the data, does the work.
A GET form replaces the whole query string, so `keep` writes the other parameters in force (the
filter, the sort) as hidden inputs; the page is left out on purpose, so a new search starts on page
1. The filter links are the caller's URLs, so a product decides whether a filter keeps the search.
Filters are links rather than a select or checkboxes because each one is a page you can link to, and
it takes no submit; the current one is `aria-current="true"`, drawn filled with the ink, a change of
fill rather than hue.

**No client-side sort.** A table at this scale is one page of many: sorting the rows in the browser
would sort six of 248 and look right while being wrong. Sorting is a query the server answers, so a
sortable header is a link to the page in that order. The header in force has `aria-sort` and an arrow
beside its word (↑ or ↓, hidden from a screen reader, which has `aria-sort`), so the order is never
told by colour. The order is also said in words in the footer, as the review's "worst first": the
caller's `sort.label`, or, without one, the sorted column ("sorteret efter Tilstand, faldende").
"Worst first" is an order no column header can say, which is why the words come first and the arrow
second.

**Paging is links too, and its arithmetic is shared.** `pagination()` draws "1–6 af 248" / "1–6 of
248" in a labelled nav, the numbers in the page's language (Danish 1.248, English 1,248), and Previous
and Next ("Forrige", "Næste") as links with `rel`. At an end the word stays where it was, a span with
`aria-disabled`, so the row does not shift and a screen reader hears there is no next page. The range
takes an en dash, the range sign in both languages, where the review's mock-up typed a hyphen.
`pageOf(total, page, size)` is the arithmetic the product's query and the links both use: page 0 or
less is the first, a page past the end the last (an old link still shows rows), a broken number the
first, and no rows one empty page ("0 af 0"). It returns the clamped page, so a product can redirect
`?side=999` if it wants a canonical URL. Numbered page links are left out: at 42 pages they are noise,
and a person looking for one check searches.

**The words are the package's,** as the bar's, the confirm's and the approval's are (D-17, D-23,
D-24): "Søg" / "Search", "af" / "of", "Forrige" / "Previous", "Næste" / "Next", "sorteret efter" /
"sorted by", "stigende" / "ascending", "faldende" / "descending", and the landmarks' names "Filtre for
<table>" and "Sider i <table>", so two lists on one page are told apart. The placeholder, the filter
labels and the stated order are the product's. The search's label is the placeholder unless the
caller gives another, and is visually hidden when it says the same.

**Look.** The search and the chips share one row and take the small control box (D-14), as the bar's
controls do, so the field, its button and the chips line up; on a phone they grow to the touch floor
and the search takes its own row. A chip is a pill in the small box with its count in mono, the
current one filled. The footer is the range and the order in the mono meta size, Previous and Next as
small ghost buttons. `empty` draws a `state()` in place of the table when no row matches, as Canonify's
DESIGN-SURFACE asks: say there is nothing matching, and which. The demo's "Tabel med mange rækker"
section is the review's checks in Danish: 248 in all, the first six worst first, with a down, a late
and four up, and passes the audit for PulseSpring and SiteSpring.

## D-26 — Toast, tooltip and an icon set; 0.15.0 (2026-11-11)

Peter's brand review (hub `docs/brand/review-2026-11-11.md`, hub tick vt2): "A chrome kit, not a
library: about 18 helpers, no dialog, toast, tooltip, pagination or icon set." D-23 and D-25 did the
dialog and the paging; this does the other three. `@forspring/ui/html` has `toast()`, `toastRegion()`,
`toastScript()` / `TOAST_SCRIPT`, `tooltip()`, `icon()` with `ICON_NAMES` and the `IconName` union;
`button()` takes an optional `icon` and `field()` an optional `help`, both added, nothing renamed (D-5);
`@forspring/ui/react` has `Toast`, `ToastRegion`, `Tooltip` and `Icon`. No version bump in this change;
the next release carries it.

**A toast is the flash after a POST and its 303.** It floats at the bottom of the window (the end
corner on a wide screen, between the gutters on a phone), the card's surface with the tone as its edge
rule and its icon's colour. The tone is never colour alone: each has its own shape (a tick for
success, a triangle for a warning, an octagon for danger, an i for a fact) and a visually hidden word
read before the text ("Udført:", "Advarsel:", "Fejl:", "Bemærk:"). A danger toast is `role="alert"`;
the others are `role="status"` with `aria-live="polite"`. A page that has just loaded announces no
live region, so the README says to draw the toast at the start of `main`, where a screen reader meets
it first. The tones are those of `tag()` (success, warning, danger) plus info, not `notice()`'s
"error": a toast reports something the last request did, while a notice is part of the page and stays
while it is true (a form's errors, a trial running out). A form's errors are never a toast, so the two
do not overlap.

**Dismiss is a link, not a details or popover trick.** `dismissHref` is the page without the flash
parameter (or the same URL for a one-time cookie flash), so Dismiss works with no script, and after it
a reload, Back or a copied URL no longer shows the message, which only dropping the parameter does.
The alternatives were weighed: a `details` whose summary is "Luk" is announced as an expanded
disclosure, not a close button, and its content cannot follow its summary; a `popover` cannot start
open without script; a `<dialog open>` closed by `form method="dialog"` works with no script and no
request, but makes every toast a dialog to a screen reader. The cost of the link is a request when
there is no script, which is the cost every other no-script control here pays (D-23's confirm page,
D-25's paging). So `dismissHref` is required, an addition to the brief's signature. `toastScript()`
follows `dialogScript()`'s pattern: a nonce, one document listener, a modified click left to the
link. It removes the toast in place and writes `dismissHref` into the address bar with
`history.replaceState`.

**Auto-hide is narrow.** Only `toastScript()` hides anything, and only a success or info toast with
no action (`data-toast-autohide`, which `toast()` writes for exactly those), after 8 seconds, waiting
while the pointer or focus is on it. A warning or danger toast never hides itself: the script checks
the class and the alert role itself, so a hand-written attribute cannot make it, and a test runs the
script to prove it. A toast with an action stays because an "Undo" that vanishes before a person
reaches it is a time limit (WCAG 2.2.1). Under `prefers-reduced-motion` the script hides nothing and
only makes Dismiss instant. There is no entry animation, as the dialog has none.

**A tooltip is a button and a native popover.** `popover="auto"` with `popovertarget` and
`popovertargetaction="show"` opens it on a press or a tap and closes it on a press elsewhere or
Escape, with no script; "show" rather than "toggle" so a press after a hover has opened it does not
close it again. The trigger is `aria-describedby` the text, which is markup in the DOM throughout
(closed it is `display: none`, which a description still reads), not a `title`, which touch screens
never show. Hover is progressive through `interestfor`, not CSS: content shown by CSS `:hover` or
`:focus-visible` cannot be hidden with Escape, which WCAG 1.4.13 asks of content on hover or focus,
while an interest invoker is the browser's own and hides on Escape. Baseline, as of this change:
`popover`, `popovertarget` and `popovertargetaction` are widely available (newly in April 2024);
CSS anchor positioning, with a popover's invoker as its implicit anchor, is newly available (January
2026, Firefox 147), so the tooltip opens above its button with `position-area: top` and flips below
when there is no room, behind `@supports`, and an older browser shows it where it centres a popover;
`interestfor` is Chromium only (142) and not Baseline, so elsewhere a tooltip opens by press alone.
The rule is in the doc comment and the README: **a tooltip never holds the only copy of something a
person needs to act.** What a field needs is its hint, which is always shown; the tooltip is for the
curious. `field()`'s `help` draws it beside the label and outside it, because a button inside a label
is invalid and would join the field's name.

**The icons are Lucide's, vendored, not drawn here.** 32 icons, the names the suite's screens use
(check, x, alert-triangle, alert-octagon, info, help-circle, the four chevrons, arrow-up and down,
search, filter, plus, minus, edit, trash, external-link, copy, download, upload, settings, user,
users, log-out, eye, eye-off, clock, calendar, mail, more-horizontal); alert-octagon and help-circle
are beyond the brief's list, for the danger toast's shape and the tooltip's trigger. Drawing our own
would mean thirty drawings to keep consistent and review; Lucide is already one stroke weight on a 24
grid with round caps, which is the look asked for, and DataSpring's React screens already use it, so
the server pages and the boards now draw the same pencil. The paths are copied from lucide-react
1.46.0 with the React keys dropped and some renamed to the suite's words (Lucide's triangle-alert,
octagon-alert, circle-question-mark, funnel, pencil and ellipsis). **Licence:** Lucide is ISC
(Copyright 2026 Lucide Icons and Contributors), and its icons derived from Feather, most of these, are
MIT (Copyright 2013-present Cole Bemis). Lucide's LICENSE, both notices, sits beside the code in
`src/icons/LICENSE`, the build copies it to `dist/icons/LICENSE`, and `src/icons/lucide.ts` carries the
same text as a `/*! @license` comment, which bundlers keep, so a product that bundles `html.js` keeps
the notice too. Nothing loads from a CDN: the paths are in the markup (account D-17).

**`icon(name, { label? })`** writes an `<svg class="icon">` with the stroke attributes set once,
`currentColor`, `viewBox="0 0 24 24"`; without a label it is `aria-hidden` and the words beside it
carry the meaning, with one it is `role="img"` with that `aria-label`. An unknown name throws rather
than drawing nothing. `.icon` is 1em square, set a little below the baseline as a capital sits, so
its size comes from the type ladder of the text it is in; no new size. In a button the icon goes
before the label, and a `button` holding one is a flex row with the link button's gap. `fromHtml`
now reads attribute names with a capital (an svg's `viewBox`) and maps the stroke attributes to
React's names, so `Icon` draws the same bytes.

**Look and the rules.** The toast's buttons are the small ghost box (D-14), 44px on a phone; Dismiss
shows only its x, with "Luk" / "Dismiss" hidden and the toast's text as its description. The
tooltip's trigger is the small control box, square, the icon at the h3 size, 44px on a phone; the
bubble is the popover role with the chrome body size. Every spacing is a `--space-*` token and every
colour a role. The demo's "Toast, værktøjstip og ikoner" section shows one toast per tone in place,
the CVR field's tooltip, buttons with icons and every icon with its name, and passes the audit for
Forspring and DataSpring.

## D-27 — Motion, shadow, breakpoint and line-height tokens, and the chart rules; 0.16.0 (2026-11-11)

Peter's brand review (hub `docs/brand/review-2026-11-11.md`, hub tick sbb): "Thin token coverage: no
motion, shadow, breakpoint or line-height tokens. Charts get 8 colours and no rules." components.css
wrote `0.15s` and `1.4s`, two shadows built by hand, some forty unitless line-heights and the 560 and
800 px media queries as literals, so a product copying the look had to copy the numbers. No version
bump in this change; the next release carries it.

**Motion** (`tokens/motion.json`, DTCG `duration` and `cubicBezier`): `motion.duration.fast` 150 ms
(what every transition used), `base` 250 ms (something moving across a product's screen), `slow` 600
ms (marketing, inside brand/README.md section 10's 0.4 to 1.2 s band), and `pulse` 1400 ms, the
skeleton's loop. pulse was not in the brief's three: the skeleton's 1.4 s is a loop's period, not a
transition's length, and folding it into slow would have changed the skeleton or broken the band.
`motion.ease.standard` is CSS's own `ease` (0.25, 0.1, 0.25, 1), so the transitions look exactly as
before; `motion.ease.out` (0.22, 1, 0.36, 1) is for things arriving and for marketing's ease-out. The
skeleton keeps the `ease-in-out` keyword, a symmetric pulse no token needs to name. Out as
`--motion-duration-*` and `--motion-ease-*` in tokens.css, `--ease-*` and Tailwind's default
transition duration and curve in theme.css, and `motion` (seconds, control points) in tokens.js.
Under reduced motion every duration is 0: tokens.css sets each `--motion-duration-*` to 0s in a
`prefers-reduced-motion` block, so a product's own animation on the tokens stops too, and
components.css keeps its `transition: none; animation: none` block for anything not on them.

**Shadow** (`tokens/shadow.json`, DTCG `shadow`): `shadow.raised` 0 1 2 px for the switch's thumb and
`shadow.overlay` 0 4 16 px for the bar's menus, popovers, the dialog, toasts and tooltips, its offset
and blur aliases of `space.1` and `space.4` (the reader now follows aliases inside a composite). Each
has a light and a dark value because `--_shadow` differs by theme: ink at 25% in light, the dark
ground at 25% in dark. The shadow file states those colours as components with `alpha: 0.25`
(DTCG cannot alias a colour and change its alpha), and test/tokens.test.ts holds them to the
`foreground` and `background` roles. `light-dark()` takes colours only, so the build pairs the colour
and keeps the geometry outside (`0px 4px 16px 0px light-dark(...)`), and refuses a shadow whose light
and dark geometry differ. The computed value is the same `rgba(20, 21, 26, 0.25)` as the old
`color-mix()`. `--_shadow` stays for the table's scroll shadows and the dialog's backdrop, which are
gradients and a tint, not elevation. Cards keep no shadow (brand/README.md section 6).

**Breakpoints** (`breakpoint` in geometry.json, DTCG `dimension`): phone 560 (D-5's, the audit's
`PHONE_WIDTH`), tablet 800 (where an app's sidebar folds, already in components.css) and wide 1280
(full width, the width the audit and reviews use). A custom property cannot be read in a media query,
so they go to tokens.js (`breakpoint`) and theme.css (`--breakpoint-*`, Tailwind's `phone:` and
`max-phone:`), not tokens.css; components.css keeps `@media (max-width: 560px)` and `800px` as
literals, and test/components.test.ts fails on a media query width that is not a breakpoint, and on
`PHONE_WIDTH` differing from `breakpoint.phone`.

**Line-height** (`leading` in geometry.json, DTCG `number`): a parallel group, `leading.<ladder>.
<step>` beside `text.<ladder>.<step>`, because the emitter reads every `text` step as a px dimension;
the build fails when a step lacks a leading or a leading lacks a step. Chrome: label 1.3, meta 1.4,
title 1.3, body 1.3, figure 1.1. Content: small 1.4, body 1.55, lede 1.4, h3 1.3, h2 1.15, h1 1.05.
Marketing: the deck template's values, eyebrow and lede 1.5, h3 1.2, h2 and h1 1.05. `leading.solid`
(1) is for one line in a box of its own. Out as `--leading-*` in tokens.css and theme.css (Tailwind's
`leading-*`), as the `--text-*--line-height` companion so `text-content-body` sets both, and as
`leading` in tokens.js. Every font shorthand and line-height in components.css now names its step's
leading. Where a rule had used another value at that step, it takes the step's: chrome meta at 1.2
(the person's address, the switcher, a bar item's meta), 1.3 (table heads, a user's role) and 1.5
(the footer) are 1.4; chrome body at 1.2 (signals, the table search's label, the phone's menu fold)
and the tooltip's 1.45 are 1.3; the approval title's 1.25 is h3's 1.3. Each is a pixel or two on one
line; the audit passes. The 1s (the wordmark and its sub-line, initials, count badges, the "or" rule, the tooltip's
icon) are `leading.solid`. The connect panel's code at 1.85 was a 24px line to sit level with the
copy button, so it is now `calc(var(--control-height-small) - 2 * var(--space-1))`, geometry rather
than a leading. test/components.test.ts fails on a bare duration, a box-shadow that is not a token,
none or an edge rule, and a line-height that is not a leading, a control's line box or a calc.

What stays literal, and why: control line boxes (`--_control-line*`, D-14), which are what a control's
height leaves, not type; the textarea's `var(--space-5)` line, a reading line on the grid; the 2 to 3
px inset edge rules (`box-shadow: inset 2px 0 0 var(--primary)`), which are borders drawn without
moving the box (D-14's kept px), not elevation; the media query widths, held by the test; the
skeleton's `ease-in-out`; and brand/templates/, static files whose line-heights already equal the
marketing leading.

**Charts** get their rules in `brand/charts.md`, linked from brand/README.md section 4: which chart for
which question (a line for change over time, bars for comparison, a stat tile for one number, a table
for exact values; no pie past three parts, never 3D), the slots in fixed order with a ninth as Other in
`muted-foreground`, the accent only for a single-series chart, status and signal colours never a
series, direct labels over legends, bars from zero, unit and source on every chart, the dark slots on
dark surfaces, and a text summary or table beside every chart with series told apart by more than
colour. The 3:1 rule is test/chart.test.ts's, unchanged.

## D-28 — A web manifest per product, in the brand files; 0.17.0 (2026-11-11)

Hub tick 5nx. The package generates every product's favicons and app icons (hub D-101 item 6, D-18)
but no web manifest, so AppSpring's shell wrote its own, naming the icons and colours by hand. The
build now writes `site.webmanifest` into `dist/brand/<product>/` and `brand/<product>/` beside the
icons it names, from `PRODUCT_NAMES` and the tokens, so a product drops its own copy. No version bump
in this change; the next release carries it.

- **`name` and `short_name`** are the product's name ("AppSpring"); every name is short enough for a
  home screen, so the two are the same.
- **`icons`**: `icon-512.png` (512x512, purpose `any`) and `apple-touch-icon-180.png` (180x180). The
  paths are relative to the manifest, which a browser resolves against the manifest's own URL, so the
  folder works under `/assets/ui/<version>/brand/<product>/` or wherever a product serves it.
- **`background_color`** is paper (light), the ground the app icons are rendered on.
- **`display` is `browser`**, not `standalone`. The consoles are pages opened in a tab, signed in
  through the account and moving between products by link; an installed shortcut in a standalone
  window would lose the address bar and the back button. Nothing in the repo asks for an app window,
  and Chromium offers no install prompt for a `browser` manifest, which is what a console wants.
- **No `theme_color`.** Browsers paint their own chrome with it. The family's chrome is paper, never
  the accent alone (brand/README.md), and a manifest has one value with no dark variant, so any colour
  set here would be wrong in one of the two themes. No test or browser behaviour here needs it.

`faviconFor()` names the manifest too (`manifest`), and `faviconLinks()`, so `shell()`, writes
`<link rel="manifest" href=".../site.webmanifest">` after the icons; a `favicon` a product names itself
gets the link only when it gives `manifest`. Products serve the file as `application/manifest+json`,
and a strict CSP needs `manifest-src 'self'` beside `img-src 'self'` (README).

## D-29 — The audit knows the marketing ladder, when the run asks; 0.17.0 (2026-11-11)

Hub tick pg3. D-22 added `text.marketing` (eyebrow 13, lede 20, h3 24, h2 30 to 36, h1 48 to 72) and
left the audit for later: its `font-size` rule knew the chrome and content ladders only, so a marketing
page built on the tokens failed on its lede, its h3 and its hero. Consoles must keep the strict check,
where a 48 px heading is a mistake, not a hero. No version bump in this change; the next release
carries it.

**The opt-in is a flag, `--marketing`** (`marketing: true` in `AuditOptions`), and only a flag. A page
attribute such as `data-ui-scale="marketing"` was the other choice; it was left out because it would
let any page loosen its own audit, a console included, with nothing in the CI configuration to show
it. The audit is the standard made executable (D-8): what a run accepts is stated where the run is,
beside `--allow-spacing` and `--allow-status`. A product with both kinds of page runs the audit twice,
once over its marketing URLs with the flag and once over the rest without.

**With the flag**, the marketing steps join the scale, and each fluid step is a range: a step with a
`-min` token (D-22's shape) accepts any measured px from the `-min` value to the plain one, because a
page clamps between them on the viewport's width and the audit measures the computed size. The ranges
apply to any element, not only h1 and h2, because marketing markup puts the hero size on whatever
element carries the headline; content's own h1 range stays on h1 only, as before. A size between the
ranges (42 px, say) still fails. **Without it** nothing changes: the same scale, the same note.

test/fixtures/marketing.html uses every marketing step, the fluid ones at 5vw and 2.6vw so the measured
size sits between the tokens at 1280; test/audit.test.ts holds that it passes with `--marketing` at
both widths and themes and fails without it, naming each off-scale size.

## D-30 — The helpers do what docs/usage.md says: an error summary, required words, the ref; 0.18.0 (2026-11-11)

Hub tick qs6. Writing docs/usage.md (hub tick tdg) found the helpers short of the guidance in five
places: `button()` takes `disabled` and the demo drew a disabled "Ikke nu" (against D-23); there was no
error summary and `notice()` cannot take an id, tabindex or autofocus, so usage.md told products to wrap
it by hand; nothing showed hub D-88's `ref`; `field({ required })` wrote no word, and the demo labelled
an optional field with the placeholder "Valgfri"; and `notice()` had two stacked doc comments. Nothing
is renamed or removed (D-5); no version bump in this change, the next release carries it.

- **`errorSummary({ lang, errors, title?, id? })`**, and `ErrorSummary` in React: the error notice
  (`.notice.error`, plus `.error-summary`) with `role="alert"`, `tabindex="-1"`, `autofocus` and an id
  (`error-summary` by default), an h2 ("Ret disse felter" / "Fix these fields") at the notice title's
  size, and a list of links to `#<field id>`, one per error. Nothing for an empty list, so a product can
  always call it. The words are the package's, in a catalog beside the field's. It takes focus on a page
  load (`autofocus`) and, in React, on mount (`autoFocus`, which `fromHtml()` now passes as a boolean);
  React writes it as `autofocus=""`, so the helper does too and the two stay byte for byte the same.
  The demo drops only the autofocus, since the summary sits mid-gallery and would scroll every visit.
- **`field()` writes the word.** `required: true` now adds "(påkrævet)" / "(required)" inside the label,
  as `.field-mark` (regular weight, `--muted-foreground`), so it is in the accessible name; new
  `optional: true` adds "(valgfri)" / "(optional)". **This changes visible output for every field
  passed `required: true`**, a deliberate fix (usage.md: required is said in words) for the release
  notes; no test pinned the old label. A form marks whichever is rarer, so new `requiredWord: false`
  keeps the attribute (the browser's check, the screen reader's "required") without the word, for a
  form that marks its optional fields or says once that all are required. `confirmDestructive()` uses
  it: its label already says what to type, so its output is unchanged. New `lang` picks the words,
  Danish by default like `switchButton()`'s, so a caller that passes none keeps compiling. The words are
  "påkrævet", as the brief asked, rather than usage.md's earlier "skal udfyldes": one word reads as a
  quiet mark beside a label, where a clause reads as part of it.
- **The `ref` (hub D-88)** is `ref` on `notice()`, `state()` (failed only), `refusedPage()` and
  `accountUnavailablePage()`, and `errorRef({ lang, ref })` alone: "Fejlkode: 4bf92f35" / "Reference:
  4bf92f35", the ref in `<code>` with `user-select: all` so one click selects it for a copy, and under it
  "Nævn den, hvis du skriver til os." / "Quote it if you contact us." Escaped like everything else. A
  plain refusal needs none (its reason is the stable code); the account not answering is upstream, so
  the demo's account_unavailable pages carry one. `state()` was not in the brief; usage.md section 5 asks
  for the ref there too, and its text is a `<p>`, where `errorRef()` could not go.
- **`disabled` stays** on `button()` (D-5), with a doc comment saying not to use it and why; the demo's
  "Ikke nu" is replaced by the pattern usage.md describes: no button, and the reason in words.
- **`notice()`** has one doc comment and a named options type, `NoticeOptions`.

usage.md now names `errorSummary()` and `errorRef()` (test/usage.test.ts requires it) and no longer
tells products to wrap a notice, write the ref or mark required fields by hand. The demo's form shows the
summary over two field errors with the required fields marked; the tooltip's form shows the other
convention, an optional field marked and a required one with `requiredWord: false`.


## D-31 — CI: a ui-ci Workers Build on every push, and the browser checks before the push (2026-11-11)

Every product pins this package, and until now nothing ran its tests but the person releasing it.
GitHub Actions cannot run for the `forspringai` org, so CI follows the suite's recipe (hub
`docs/suite-infrastructure.md`, "CI on Cloudflare"), shaped like `forspringai/account`'s (account
D-41) with PulseSpring's branch trigger so a PR gets the check.

- **`ui-ci`**, a Workers Build with two triggers, `ui-ci main` and `ui-ci branches` (every other
  branch), every path except `.tick/*`. Build command `bash infra/ci-worker/build.sh`: install,
  typecheck, `pnpm test:ci` with two workers (`CI_TEST_WORKERS` overrides), ending in a `VERDICT`
  line. Deploy command: the inert stub in `infra/ci-worker/`. `NODE_VERSION=24.22.3` (pinned to the Node security floor on 2026-11-25; it was the floating `24`).
- **The builder has no browser**, so `test/audit.test.ts` (Chromium: the design audit over the demo
  for every product) is not in `test:ci`. It is `pnpm test:browser`, run by `.githooks/pre-push`
  when a push touches what it checks, and part of the full `pnpm test` before a release. The visual
  tests (hub tick 860) join it there.
- `pnpm ci:log` (copied from the account) reads a build's whole log.
- Made 2026-11-11 through the Workers Builds API with `forspring`/`prd_deploy` (no dashboard): stub
  Worker `ui-ci` (script tag `588774dad9c2433fba8912f14cd74a2b`), repo connection
  `04f5c066-a838-4afc-938b-8745122faf3b`, triggers `ui-ci main` `e432ae85-764d-4542-8be5-c3b72ea5c704`
  and `ui-ci branches` `62e7d0f8-c259-4fbf-a829-1e3f9f70b4a3`, the suite's build token, `NODE_VERSION=24.22.3` (pinned 2026-11-25; it was `24`).
  First build on main: 46601624, green, 704 tests, 74 s.

Not chosen: a self-hosted runner with a browser on the shared dev host (it would compete with the
agents' work), and Cloudflare Browser Rendering (it would change how the audit drives Chromium for
one CI job).

## D-32 — Visual regression tests over the demo, against PNG baselines made on the dev host (2026-11-11)

Hub tick 860, from Peter's brand review: the audit (D-8) checks every value against the tokens, not
whether a layout broke. A padding that moves a button by 4 px is on the grid, in a token and
passes; so does a wrapper that collapses. `test/visual.test.ts` catches those.

- **What it shoots.** Every top-level section of the built demo (found by its heading and named in
  the test, so a new section without a name fails), the bar, the open explain fold (`?open=explain`,
  the approval card) and the open dialog (`?open=delete-site`, the window over its backdrop): 18
  shots at 1280 and 380 px, light and dark, for Forspring (the ink mark) and SiteSpring (a coloured
  accent). 144 baselines, `test/visual/<shot>-<product>-<width>-<theme>.png`, 6.3 MB. Element
  screenshots, not the whole page, so a change shows up in the sections it touches and the failure
  names them. One product with an accent is enough: the products differ only in the accent, which
  the audit and the contrast tests check for all six.
- **How.** The demo is served and Chromium launched as in `test/audit.test.ts` (no host but
  127.0.0.1 resolves). Device scale factor 1, emulated `prefers-color-scheme` and reduced motion,
  Playwright's `animations: "disabled"` and `caret: "hide"`, and `document.fonts.ready` before the
  first shot. Plain `playwright`: `@playwright/test`'s `toHaveScreenshot` is not installed, and
  neither are `pngjs` or `pixelmatch`, so the test carries a small PNG reader and writer on
  `node:zlib` (no new dependency).
- **The threshold.** A pixel differs when any channel moves by more than 16 of 255; a shot fails when
  more than 0.1% of its pixels differ, or its size changes. On the baselines' own Chromium the
  render is deterministic (a second run passed every shot), so both numbers are margins for
  antialiasing jitter, not a budget for change. They are low enough that a 4 px padding change on
  `.tag` failed the buttons (2.2 to 2.7%), lists (0.2 to 0.45%) and tables (2%) shots, and nothing
  else. A one-glyph text change can fall under 0.1% in a large section; the test is for layout,
  and the words are reviewed in the diff of the helpers and the demo.
- **On failure** the actual shot and a diff (the baseline faded, differing pixels red) are written to
  `test/visual/__diff__/` (gitignored), and the message names each shot, its share and both files.
- **Baselines are made on the dev host (ralph)**, Linux x64, with the pinned Playwright's Chromium
  (1.64.0, Chromium 156.0.8078.4, in `test/visual/meta.json`). Another OS or Chromium renders text
  differently, so the test skips there and says why, rather than failing on pixels nobody changed.
  A Playwright upgrade therefore means new baselines, on the dev host, in the same commit.
- **New baselines are a deliberate step**: `pnpm test:visual:update` (`UPDATE_VISUAL=1`) rewrites
  them, removes the ones for shots that no longer exist and rewrites `meta.json`; every changed PNG
  is looked at in the diff before the commit.
- **Where it runs.** In `pnpm test:browser` with the audit, so in `.githooks/pre-push` and the full
  `pnpm test`, and not in `test:ci` (ui-ci's builder has no browser, D-31). About 45 s. The hook's
  paths now include `fonts/` (a font change moves every glyph, and the audit checks the families
  too) and the browser tests themselves (`test/audit.test.ts`, `test/visual*`), so a push that only
  changes a baseline is checked.

Not chosen: whole-page screenshots (one failure for any change, and a long page's tail shifts with
every section above it); `@playwright/test` for `toHaveScreenshot` (a second test runner for one
assertion); all six products (the accents are covered elsewhere, and the baselines would triple).

## D-33 — A shadcn preset on data-slot, and the audit's rich-app mode; 0.19.0 (2026-11-11)

Hub tick 7z3, from Peter's brand review: "Rich apps can drift: DataSpring and AppSpring style shadcn
themselves. Only token values are checked." shadcn copies each component's source into the app, and
the app then owns the classes. The colours already come from `theme.css`'s roles; the geometry did
not. DataSpring's dashboard (`apps/dashboard/src/components/ui/`, 12 components) gets its radii by
renaming Tailwind's scale in its own CSS (`--radius-md` is 3px there, `--radius-lg` and `-xl` 6px,
`-2xl` to `-4xl` 8px), so `rounded-md` means 3px in DataSpring and 6px in stock shadcn, and the
rest is whatever the copy says: buttons and inputs `h-9` (36px, the family's control is 44), button
text `text-sm` (14px against 15), inputs `text-base md:text-sm` (16 then 14), the select trigger
`rounded-md` (3px, a button's radius on a field), the dialog `rounded-lg` (6px, the panel is 10) with
an 18px title, the badge `rounded-sm` (3px, the family's tag is a pill) with 2px of padding, and
shadcn's 3px translucent box-shadow ring instead of the family's outline. Every one of those is a
token value, so the audit passed them. AppSpring's legacy web app (28 components, frozen) derives
its radii from shadcn's single `--radius` knob and polices them with a source grep: the same
problem solved a third way.

**A CSS layer on `data-slot`, `@forspring/ui/shadcn.css`.** shadcn v4 marks every part it ships
with `data-slot` (`button`, `input`, `select-trigger`, `card`, `dialog-content`, `table-head`,
`badge`, ...; DataSpring's copies carry them all) and buttons and select triggers with `data-size`.
The preset sets the family's geometry on those attributes: radii (button 3, field 8, card, popover
and menu 6, dialog 10, badge a pill), control heights (D-14: 44, 32 at `sm`/`xs`/`icon-sm`, 44 for
all under 560px; icon buttons square), type sizes with their step's leading, families (Space Mono
on table heads and badges, Archivo Condensed 800 on a dialog's title) and the focus outline in
`--ring`. Controls take content body 15 and small 13, the same box as components.css's (D-14), not
chrome body 14: a server-rendered page's button and a React app's are then the same button. Dense
parts take the chrome ladder: table cells and menus 14, table heads 12, a card's title 13 (its block
title step), badges 11. Three stock values off the 4px grid are corrected in passing (the small
button's 6px gap, items' 6px vertical padding, the badge's 2px); nothing else touches spacing.

The layer is declared after Tailwind's four (`@layer theme, base, components, utilities,
forspring-shadcn;`, the statement in the file itself, so the order holds wherever it is imported),
so it ranks above the utilities a copied component carries and wins over `h-9` and `rounded-md`
without the app editing anything. The brief asked for "an app's utilities still win where they
must": they do through an important utility (`!h-12`) or unlayered CSS, both visible in review, and
both reported by the audit below. A layer under the utilities would have done nothing for stock
copies, which set every one of these properties.

Not chosen: **our own shadcn registry** (forked component source served to `shadcn add`). It still
copies source into each app, which can drift again the day after; it needs hosting, an
`--overwrite` upgrade per app per change, and a fork of upstream's every release. The data-slot
hook is shadcn's own and stable, the layer changes no line of an app, applies to copies the app
already has, and moves with the package's version pin like the rest of the CSS. **React wrappers**
(D-17's way) for these primitives: a rich app uses shadcn to own its components; wrapping Radix
here would be a component library to keep. **Remapping Tailwind's radius scale** (DataSpring's
way): it changes what `rounded-md` means app-wide and still lets a copy pick the wrong step.

**What stays the app's own:** colours, by role (the palette rule checks them), spacing on the 4px
scale (the spacing rule), layout, variants, composition, weights, a textarea's height, and every
slot the preset does not name (headers, footers, triggers, containers).

**The audit's rich-app mode**, `ui-audit --rich-app` (`richApp` in `AuditOptions`): on each rendered
element whose `data-slot` is in `RICH_SLOTS` (src/audit/audit.ts), it compares the computed
border-radius (every corner), min-height (and the rendered height, so a fixed `height` under a
right min-height is caught too) and font-size with the slot's token, at `sm` sizes the small
control's and under 560px the touch floor. An off value is a `primitive` error naming the element
(its short path ending in `[data-slot="..."]`), the value and the token expected, as the spacing rule
does. Error, not warning: geometry is fixed (D-8). Without the flag nothing changes; the slots are
measured but give no findings. A flag rather than automatic on any `data-slot`, because other kits
use the attribute too, and, as for `--marketing` (D-29), what a run checks is stated where the run
is. `RICH_SLOTS` and shadcn.css state the same table twice, once as tokens to measure and once as
CSS; test/components.test.ts holds them equal both ways (every slot the audit knows has those
declarations, and every slot the CSS sizes is one the audit knows), and holds shadcn.css to the
component layer's rules (no colour literal, ladders, radius tokens, spacing on the scale, leading
tokens, breakpoint widths).

test/fixtures/shadcn.html is shadcn's markup with its stock utilities, in Tailwind's layer order,
on tokens.css, fonts.css and shadcn.css: it passes with `--rich-app` at 1280 and 380, light and
dark, with no finding. test/fixtures/shadcn-drift.html is the same kind of app after its copies were
edited (important utilities and an unlayered rule, all on token values): it passes the audit at 1280
without the flag and fails with it on all nine edits (test/audit.test.ts).

**Adopting it in DataSpring and AppSpring is each product's tick, not this one**: import the file,
drop the radius remapping and the role mapping theme.css already gives, run the audit with
`--rich-app`. AppSpring's legacy web app is frozen; its successor adopts the preset when it builds
on shadcn. No version bump in this change; the next release carries it.

## D-34 — A customer's theme as a checked file: validateTheme() and customerTheme() (2026-11-11)

Hub tick fh6, from Peter's brand review and hub D-117; the format agreed with lead-canonify in hub
tick 25i. AppSpring's customers wear their own brand on their own surfaces (hub D-103 item 4), and
AppSpring's kernel decided in its question 8 (appspring `docs/design/kernel/pages.md`) that the
customer theme is accent, surface tint and logo, "through ui's `customerTheme(brand)` ... values,
never geometry". It was planned here and never shipped; AppSpring's renderer (appspring n3z) and its
compile check (zcr) wait for it.

1. **The file.** A small DTCG-shaped JSON in the app's bundle: `level` (`default`, `brand`,
   `guideline`), `brand` (`accent` and `tint` as `{ light, dark? }`, `logo` as
   `{ light, dark?, alt }`) and `guideline` (`font`, `radius`, `density`). A colour is `#rrggbb` or a
   DTCG 2025.10 `srgb` value, opaque. `schema/customer-theme.schema.json` (JSON Schema 2020-12,
   exported) states the shape; test/theme.test.ts reads it with a small interpreter and holds it to
   what `validateTheme()` calls off-schema, file by file.
2. **`validateTheme(file, { product? })`** returns `{ ok, errors, warnings }`, each
   `{ path, code, message, fix? }`, with stable codes (README, "A customer's theme"). The rules are
   test/contrast.test.ts's, applied to the theme: the accent 4.5:1 on background, card and muted in
   both themes (on the tinted surfaces when there is a tint), its label 4.5:1 on it, and at least 10
   (OKLab x100) from success, warning, danger and every signal colour; every text role 4.5:1 and every
   signal mark 3:1 on the tinted page and soft surface. A colour refusal names a `fix`: the nearest
   colour at the same hue that passes every rule there, searched over OKLab lightness (0.002 steps)
   and chroma (down to grey), least OKLab distance wins. D-20 did this by hand for DataSpring's teal.
   A missing dark value is derived the same way from the light one (the nearest passing in dark) and
   reported as a warning with the value, never refused. `product` adds a warning when the accent is
   within 10 of that product's own, so a customer's views could read as the product's chrome; a
   warning because the customer's brand is theirs.
3. **The tint is the soft surface**, and the page is the same hue moved by the family's own step from
   soft to page (lighter in light, darker in dark). The family's grounds are built that way, paper a
   faint warm and soft the stronger one. Setting the page to the tint with a darker soft step under
   it, as AppSpring's legacy code did, fails the 3:1 mark rule for almost every tint: the family's
   signal-ok mark is only 3.07:1 on its own soft grey. shadcn's `secondary` and `accent` are the soft
   grey under other names and follow it.
4. **`customerTheme(file, { selector?, product? })`** throws `ThemeRefused` (naming each code and
   path) on an invalid file, and otherwise returns `{ level, roles, css, logo }`: every role per
   theme with the customer's values in place, and CSS on role names only (`--primary`,
   `--primary-foreground`, `--ring`, `--mark`, `--background`, `--muted`, `--secondary`, `--accent`)
   under the caller's selector, with `light-dark()` pairs. The component layer's three accent shades
   (`--_link`, `--_hover`, `--_shadow`) are declared again under the selector, because a custom
   property resolves its `var()`s where it is declared; a test holds them equal to
   css/components.css. No geometry, no font, no raw palette name. The Default level writes no CSS.
5. **The Guideline level is in the schema and refused** with `theme.guideline.unavailable` (hub
   D-117: later, after AppSpring's Brand level). Its types, the empty approved-font list and the
   radius and density presets are data in src/theme.ts behind `GUIDELINE_AVAILABLE = false`. The
   preset values there are a draft for that decision, not approved, and nothing applies them. Each
   approved font's files and metrics ship here when the list fills (hub tick 25i).
6. **The entry** is `@forspring/ui/theme` (dist/theme.js and .d.ts, compiled with the helpers, with
   dist/color.js and dist/family.js). It reads no files, so it runs in a Worker, a browser or a
   compiler: the role values it checks against are src/family.ts, written by `pnpm build` from the
   tokens like dist/, and test/build.test.ts fails when it is stale.

**From AppSpring's legacy files** (appspring `apps/web/src/theme/derive-org-tokens.ts` and
`packages/core/src/brand-safe.ts`, frozen and unchanged):

- Moved: deriving a dark surface from the light tint (its hue at the family's dark lightness, chroma
  capped at 0.05 so it stays a surface: `MAX_SURFACE_CHROMA`); the label picked from two poles by
  contrast (`emailAccentForeground`, the ssc bug class); the logo allowlist (`safeLogoUrl`: `https:`
  and `data:image/`).
- Changed: the poles are the family's label and its ink, not `#FFFFFF` and `#000000`. The dark tint
  sits at the family's dark soft lightness, not the legacy 0.18/0.22/0.26 terminal ladder. The
  derived dark text colours (`deriveAAForeground`) are gone: the theme keeps the family's text roles
  and refuses a tint they cannot read on, rather than inventing new inks. Colours are `#rrggbb` or
  DTCG only, not `rgb()`, `hsl()` or named colours (`safeCssColor`): a checked file is compared
  exactly, and a hex is injection-safe by its pattern. Logos also take a relative path in the bundle
  (no `..`, no `//`), and `data:image/` is limited to png, jpeg, gif, webp, avif and svg+xml.
- Not moved: the card and border mixes (`deriveOrgLightPalette`: the card stays the family's white,
  borders the family's lines), the font allowlist (`SAFE_FONT_FAMILIES`, seven legacy families: the
  platform font is Archivo, appspring question 7, and fonts wait for the Guideline level), the colour
  mode setting (`safeColorMode`: the person's or the system's choice, not the customer's), and the
  plum default accent (`CANONIFY_DEFAULT_ACCENT`: the Default level is the product's own accent).

## D-35 — A page never tells a person to run a command; the doll has a size without CSS; 0.21.0 (2026-11-12)

From AppSpring's P1 on app.appspring.app, reported by lead-canonify. Peter: an end-user page must never
tell people to run a CLI command. The same run showed the AppSpring doll at the window's full size on a
page whose stylesheet was missing (fixed on AppSpring's side in forspringai/appspring#1286).

1. **The agent's words are their own field.** `RefusalText` gains `agent?`: what an agent does about a
   refusal, for an API, CLI or MCP answer only. `not_signed_in` ("An agent runs auth login.") and
   `org_required` ("An agent names it with --org, <PRODUCT>_ORG or .forspring.json.") move their
   agent sentence out of `fix`, which is now the person's words alone. `agentFix(reason, lang)` joins
   the two for an answer to an agent; a product that sent `REFUSALS[r].en.fix` to agents switches to
   it to keep the hint. A test holds every `title`, `text` and `fix` free of command words. A page
   that wants the exact command for an agent still passes `refusedPage({ command })`, shown small
   under "From an agent:".
2. **No code as words.** `refusedPage()` no longer draws the reason (`not_signed_in`) as a kicker
   above the title. The stable code stays in the card's `data-reason`, for machines and tests.
3. **The doll has a size.** `mark()` (and so the bar) carries `width="28" height="28"`, the same
   28 px as `--space-7` that the CSS sets. With the stylesheet the CSS wins; without it the doll stays
   small instead of filling the window.

## D-36 — Dark soft is a step you can see on the card; 0.22.0 (2026-11-14)

From lead-ui's review of the screens check's rules (via lead-bench). In dark, `muted` (= `secondary`,
`accent`) was `#1a1b1f` on a `#17181c` card: 3/255 apart, 0.013 in OKLab lightness, where light has
0.043. The dark palette was tuned against the page, never against the card, so a table head inside a
card, a hover row in a card and a disabled field (soft on a card-coloured field) all but vanished in
dark, and the screens check's verdict differed by theme.

1. **Dark soft is `#202126`** (was `#1a1b1f`): 0.039 above the card, light's step, and 0.067 above the
   page. Light is unchanged.
2. **Everything on it still passes as it was,** no threshold lowered: the worst accent is Spring and
   Forspring's blue `#6b83ff` at 4.83:1 (was 5.17), `muted-foreground` 6.09:1, and the dolls, status
   and signal colours keep their tests.
3. **A test holds the step:** `muted` at least 0.03 in OKLab lightness from the page and from the card,
   in both themes (`test/contrast.test.ts`).
4. **Customer themes follow:** their dark tint sits at the family's dark soft lightness (D-34), so a
   theme's dark `muted` moves the same step (the example in `test/theme.test.ts` goes from `#171d19`
   to `#1d231f`). The dark visual baselines are re-rendered; no light baseline changed.

## D-37 — Each chart slot has a named tint for identity surfaces; 0.23.0 (2026-11-14)

From lead-bench's screens check (#1419): ui-audit's palette rule warned 76 times on Shift's DayGrid
block, `#dce2f8`, a `color-mix()` in AppSpring's renderer (chart-1 at about 22 % on the page). Shift's
prototype mixed the same kind of surface at 14, 16 and 22 %: a free mix drifts, and an audit that
accepted any mix would bless the drift.

1. **`--chart-1-tint` to `--chart-8-tint`**: each slot at `chart.tint` (0.2, in `tokens/chart.json`)
   on `--card`, per theme, derived by the build (`src/emit.ts`, `mix()` in `src/color.ts`, the same
   arithmetic as `color-mix(in srgb, …)`). They are roles like any other: in `tokens.css`, in
   `theme.css` (`bg-chart-1-tint`), in `tokens.js`, and so token colours to ui-audit.
2. **For identity surfaces only:** a calendar block, a timeline bar, a lane (brand/charts.md section
   2). Text on a tint is `--foreground` (the screens check's gray-on-color rule); an edge is the slot
   itself, 3:1 on the card. The block names itself in words; the tint is never the only cue.
3. **Tests** (`test/chart.test.ts`): one tint per slot and nothing else, each exactly the slot at 20 %
   on the card, ink at least 4.5:1 on it (12 to 15:1 today), and at least 5 apart (OKLab x100) from
   the card (7.1 to 10.3), in both themes. The slot's own contrast on its tint is not required (2.5 to
   4.2:1): the edge sits against the card, where the slot is 3:1.

## D-38 — The menu frame is public, its fold is a landmark, and the sidebar has a width token; 0.24.0 (2026-11-14)

From lead-ui's AppSpring app-shell review (AppSpring #1455), which draws the console chrome through
`bar()` and the menu: AppSpring and Account each copied the private menu markup (with a parity test to
guard the copy), and copied the sidebar's 13.5rem into their own page widths.

1. **`menuFrame()` and `menuBody()` are exported** from `src/html.ts`: the frame (the sidebar, the
   narrow fold and `main`) and the menu's contents alone. A product that draws its own document
   calls them instead of copying the markup (docs/usage.md, Page frame).
2. **The narrow fold is a landmark while closed.** At 800 px and below the only menu sat in a
   `nav` inside a closed `details`, so a screen reader's landmark list had no navigation until the
   fold was opened. The `nav` (`.menu-fold-nav`, with the menu's name) now wraps the `details`; the
   list inside the fold is a `div.menu`, so an open fold adds no second landmark. CSS shows one of
   the two navs at a time, so each layout has exactly one menu landmark. The look is unchanged.
3. **`--layout-menu` (216 px, 13.5rem at the 16 px root)** in a new `layout` group of
   `tokens/geometry.json`: in `tokens.css`, `tokens.js` (`layout.menu`) and `tokens.d.ts`.
   `components.css` draws the sidebar column from it; a product's own widths read it, never a copy.
4. **Copies:** products whose frame still has the old markup keep working (the `nav.menu` rules
   stay), but lose point 2 until they call `menuFrame()`.

## D-39 — Icons for the kernel's pages and a pinned set for app nav; 0.25.0 (2026-11-15)

From lead-ui's nav review (AppSpring tick 1j7): the kernel gives each page kind a default icon, and
none of its 11 names were in `ICON_NAMES`, so `icon()` threw and AppSpring's renderer drew no glyph.

1. **The kernel's defaults are vendored:** file-text, kanban, chart-gantt, calendar-days,
   calendar-range, square-pen, file-diff, paperclip, chart-column, list, layout-dashboard.
2. **A pinned set for an app author's own nav,** 16 names: building-2, users-round, calendar-heart,
   wine, shirt, truck, package, receipt, house, store, briefcase, wallet, shopping-cart, map-pin,
   inbox, clipboard-list. lead-ui's eight, plus the places, money and work a small business's apps
   are about. A name outside the set is a request to add it here, never a drawing in a product.
3. **Same source and terms as D-26:** Lucide's own paths from lucide-react 1.46.0, unchanged. The
   names are Lucide's, except building-2, which 1.46.0 keeps as an alias of building-complex (the
   comment beside it says so). The licence text in `src/icons/LICENSE` is unchanged: the upstream
   notice, Feather list included, is the same file.
4. **59 icons, capped at 64** in `test/toast.test.ts`: the set grows by decision, not by the hundred.
   Every icon is held to the same test as the first 32 (24 grid, `currentColor`, one stroke, nothing
   fetched).
5. **In a menu** an icon sits before the words and never replaces them (docs/usage.md, Icons).
6. **All or none per menu group** (settled with lead-ui after the tag, AppSpring 7xb): a group draws
   icons only when every item resolves to one and no two match; otherwise it is words only. Two pages
   of the same kind share a default, so their group goes words only unless the author picks icons.

## D-40 — A menu item has an icon, drawn by ui with the all-or-none rule; 0.26.0 (2026-11-15)

From lead-ui's nav PR (AppSpring #1474, on 0.25.0), which inserted `icon()` before `.menu-text` in
its own copy of each item.

1. **`MenuItem.icon?: IconName`.** `menuBody()` (so `menuFrame()` and `shell()`) draws it before the
   label, `aria-hidden`, in the item's colour, never shrunk. The words stay the item's name.
2. **All or none per group, in ui** (D-39 point 6): a group draws icons only when every item has one
   and no two match; otherwise the whole group is words only. Groups decide alone. A product resolves
   a kernel default to a name before it passes the item; the rule then holds without its own code.
3. **`@forspring/ui/icons`: one export per icon and `iconSvg()`.** lead-ui first asked for this to
   cut the 2.8 KB the full table adds to AppSpring's client; the first answer was no, since run-time
   names need the whole table. Then lead-ui named the client's real uses, all fixed at build time:
   the honest-state marks (eye-off, alert) and the pager's chevrons and calendar; the nav is already
   drawn on the server. So the paths moved to `src/icons/paths.ts`, one `iconX` export per name
   (`icon` plus the name in camel case, which also keeps `package` from being a reserved word), with
   the licence comment; `src/icons/lucide.ts` builds `ICON_NAMES` and `ICON_PATHS` from them, and
   `icon()` draws through the same `iconSvg()`, so both write the same bytes (a test holds every name
   to it). Measured with bun's bundler, minified: five icons from `@forspring/ui/icons` are 586 B
   gzip without the licence comment (2.1 KB with it inline); the same five through `icon()` from
   `@forspring/ui/html` are 5.9 KB.

## D-41 — Rhythm tokens, an action row, one button face, anchored menus, panes on a grey page, and five layout rules; 0.27.0 (2026-11-15)

From Peter on a test page drawn with this package's helpers (the ui-sdk-trial's "ours": bar()'s product
switcher, two field() selects and a Save in a bare form, a dialogTrigger() "Remove lead"): "Spacing.
Esp buttons look completely off", and on SpringML's screens: "all white on white, areas floating
together". The page had no vertical rhythm (Products touched the Stage label, Save sat on Remove lead),
buttons stacked in a column with no row, the Products trigger in the mono face, and at 390 px the open
menu at the foot of the page. The founder's rule (hub ADR 0077) is that an agent cannot build a screen
that is not correctly designed, so the defaults carry the fix: markup with no class comes out right.
lead-brand set the design; lead-bench defined the checks and wires them into the screens bench.

1. **Rhythm tokens.** `rhythm` in `tokens/geometry.json`, each an alias of a space step: `field` 8
   (label to control), `help` 4 (control to hint or error), `stack` 16 (between fields), `flow` 24
   (between blocks in main, a card, a dialog body), `section` 48 (between page sections), `actions` 8
   (inside a button row, and the least gap two controls may have). Emitted as `--rhythm-*` in
   tokens.css and `rhythm` in tokens.js and tokens.d.ts, the way D-38's `layout` is.
2. **Defaults with no class**, in `:where()` so they weigh nothing and any class wins, in the
   components layer so they win over the base layer's element margins. The children of `main`, a
   classless `section`, `.card` and `.dialog-body` sit `flow` apart; a classless `form`'s sit `stack`
   apart. Margins, not gap, so the containers keep block layout (an inline form, a button beside a
   link) and nothing doubles a container's own gap; a hidden input, script or template is not "the
   block before", and a dialog or popover keeps the margins that centre it. Text keeps its measure:
   paragraph to paragraph is the paragraph's 16, and a heading, crumbs, kicker, label or legend binds
   to what follows by its own margin. Two controls side by side in a flow keep the actions gap.
   `.form` and `.stack` take `stack`; `field()` takes `field` and `help`. The base margins move onto
   rhythm steps, so a page's gaps are tokens: h1 16 (was 12), h2 8 (12), the kicker and crumbs 8 (12),
   the lede 24 (28), sections 48 (40), `.or` 24 (20), the standard pages' meta line 16 (12), the
   toast's action gap 8 (4); the approval's draft link goes to the row's far end (an auto margin).
3. **`actions()` and `.actions`.** `actions({ primary, secondary, destructive })`: the primary first,
   the secondary after it, the destructive in `.actions-end` at the far end (`margin-inline-start:
   auto`); one height (the row stretches), the actions gap; at 560 px and under a column of full-width
   buttons with the same gap. `.actions` was an inline-flex row already (the standard pages); it is a
   block row now, and `span.actions` (a pair of links in a list row) stays inline. React: `Actions`.
   A dialog's footer stays `dialog()`'s own, safe action first (D-23).
4. **One face.** Buttons and `.button` links are Archivo 600 at the chrome body size (14, was 15),
   small ones at 13 as before; the bar's menus (`.switcher > summary`) are the small button's face,
   600 at 13 on the small control's line box, in ink (they were Space Mono 12 in muted). The org
   switcher's name follows (13, was 14), like the bar's selects. The phone fold's summary was already
   600 at 14. Each control's line box is what its height leaves (D-14), so its words sit in the middle.
5. **Menus anchored at every width, no script.** With anchor positioning (`position-area` and
   `anchor-scope`), every `.switcher` panel (the bar's org, product and user menus, the legacy
   switcher) is fixed against its own summary: below it along its start edge, its end edge when that
   would overflow, above it when there is no room below, and across the window under or over it when
   neither edge fits. The margins (4 px from the trigger, 16 px from the window on the far sides) are
   inside each try, and the flips swap them. The phone rule that hung the panels full width under
   `.bar-inner` (`.bar-menu { position: static }`) is gone: outside the bar it anchored to the page,
   which put Peter's open menu at the foot of it. Without anchor positioning a panel opens below its
   trigger as before, never wider than the window. The tooltip kept its D-26 anchoring.
6. **Panes on a grey page.** The prototypes Peter compared with put white panes on a page about 0.03
   OKLab L darker; ours were 0.0095 apart in light. Light paper goes to `#f6f6f4` (L 0.973, was
   `#fcfcfa`), card stays white (step 0.027); dark card goes to `#1a1b1f` (L 0.223, step 0.040 from the
   paper), dark soft to `#212227` (0.253) and dark line to `#2c2e34` (0.302). The bar and the sidebar
   take the card surface (the sidebar a bordered pane, `--radius-card`, its top level with main's
   first line); main stays on the page and its cards, lists, tables and dialogs carry the panes.
   `test/contrast.test.ts` holds the card 0.025 L off the page in light and 0.035 in dark, and a border
   0.02 off soft and 0.04 off the page. Customer themes follow the family's paper (D-34): the example's
   tinted light page goes from `#fefffe` to `#f3fbf5`.
   - **Light soft moves to `#ecece7` (L 0.942), 0.031 under the grey page,** so D-36's rule holds
     without exceptions: soft is at least 0.03 from the page and from the card in both themes. Two
     colours that sat on the old soft were darkened by the least that keeps their contrast on the
     new one, keeping their hue (cos, 2026-11-15: "Peter's whole point is visible delineation"):
     DataSpring's light teal `#0b7a7f` to `#01767c` (4.56:1 on soft, hue within 1 degree, 1.3 apart
     in OKLab x100), and signal-ok `#1e9e48` to `#199b46` (3.05:1, 0.9 apart). DataSpring's dolls,
     favicons and logo are regenerated from the token.
   - **Three chart slots move by about 0.005 L** so every mark keeps 3:1 on the new surfaces
     (WCAG 1.4.11): light chart-2 `#eb681d` to `#e9661a` and chart-5 `#d868ab` to `#d666a9` on the
     darker page, dark chart-5 `#924d7d` to `#955080` on the lighter card. Their tints (D-37) follow.
7. **Five layout rules in ui-audit, written once** (the screens bench runs ui-audit, so these are the
   suite's), on lead-bench's definitions. All five are **warnings**: taste-class, landing warn-first
   (lead-bench's warnSince), so a product's build does not fail on the upgrade; ui's own tests hold
   the demo, the standard pages, the connect and confirm pages and the regression page to none.
   - `control-gap`: two controls (buttons, button links, inputs, selects, textareas, summaries, the
     ARIA control roles) whose border boxes overlap by 1 px or more on one axis and are under 8 px apart
     on the other (or touch, or overlap), in any containers. A composite's parts are skipped: a control
     inside another in the DOM, or whose box lies inside another control's box wherever it sits in the
     DOM (an input's clear or reveal button, a date field's calendar button, an icon button in a
     combobox's wrapper); siblings in one parent framed on all four sides with nothing between them (a
     segmented group); tabs of one tablist; radios of one name (one choice); a checkbox or radio
     measured by its own label. Boxes are clipped by overflowing ancestors; off-page ones are skipped.
   - `control-text-centre`: the union of a button-like control's visible text boxes (a Range over
     its text nodes; visually-hidden, clipped, zero-size, invisible and aria-hidden words left out)
     against its content box, within 1 px; with no visible words, its glyph (the icon's svg).
   - `stack-rhythm`: a one-axis flex or grid container, or one of the default flow containers, with
     three or more visible in-flow children: the gaps between neighbours equal within 1 px, or each a
     rhythm token within 1 px; one finding per gap that is neither. A gap after an auto margin or a
     growing empty spacer (the bar's) is deliberate and skipped, as are neighbours on another line of
     a wrapped row and two blocks side by side on one line of a flow.
   - `popover-anchor`: the audit measures what is open at rest, then opens each menu (a closed
     `details` whose panel is positioned), each `[popovertarget]` button and each script-driven menu
     button (`aria-haspopup` with `aria-controls`) in turn, scrolled into view, waits two frames,
     measures and closes it (Escape, then the DOM). A popover's trigger is the button that names it
     (`popovertarget`, `aria-controls`), else the element its `position-anchor` names; an open popover
     with none is a finding of its own, "no trigger found". The panel's near edge within 8 px of its
     trigger, overlapping its inline span, inside the window: past the window's bottom is the menu
     that should have flipped up. `probePopovers(page, layoutScale(rhythm))` is exported for the bench's own probe.
   - `surface-distinct` (lead-brand and lead-bench's edge cases): a region is `.card`, `.panel`,
     `aside`, `[role=region]`, `dialog`, or a `section` only when it paints a fill or a border on
     all four sides of its own (a plain section with a heading is part of the page, and one with a rule
     on one side is divided, not framed). Its fill at least 0.02 OKLab L from the
     nearest painted ancestor (composited; the page when none paints), or a border on all four sides at
     least 0.04 L from it. A transparent region with no border fails. A region inside a filled region
     card is skipped: that is the nested-card rule's, and the fix there is to flatten it.
8. **A regression page** (`dist/demo/pages/lead.en.html`): Peter's markup as he drew it, then the same
   lead with `actions()`. The visual test shoots it at rest and with the product menu open; the
   audit tests run all five rules over it.
9. **Baselines.** Every one of the 144 changed, for causes this decision names: the page's ground
   (every shot shows it), the bar and sidebar on the card surface, the button face (15 to 14 px), the
   headings' and sections' rhythm steps (most sections a few px shorter), field() help 4 px under its
   control, the demo's form and dialog rows drawn with `actions()`, the approval's draft link at the
   row's far end and the dark card and soft. Sixteen are new: the lead page at rest and open.

Not chosen: a gap-based flow (`display: flex` on main and cards), which would stretch or reflow inline
content and add to every container's own gap; a script to place menus (they are details elements and
must work without one); new spacing values (every rhythm step is a space step).

**0.27.1 (2026-11-15): the fallback is tested.** A Chromium cannot be told to drop anchor positioning
(the blink flag leaves `CSS.supports('position-area: block-end')` true), and WebKit doesn't run on the
build box, so the menus' fallback (Firefox today) went untested. ui-audit now exports
`ANCHOR_SUPPORTS` (the exact condition both `@supports` blocks key on) and
`withoutAnchorPositioning(css)`, which rewrites it to a never-true condition, so the stylesheet
applies as it would in a browser without anchor positioning. `test/audit.test.ts` serves the
regression and demo pages under `/no-anchor/` with that rewrite. The probe opens each menu, and
popover-anchor finds nothing at 1280 and 380, light and dark. A unit test fails if the condition's
wording drifts, so the rewrite can't silently miss. The screens bench uses the same helper for its
second probe pass.

**0.27.2 (2026-11-15): 0.27.1's fallback test measured the anchored menus.** lead-bench's per-page
proof found two faults in `withoutAnchorPositioning()`:
- It joined with `(--forspring-no-anchor: 1)`. A custom property is valid with any value, so that
  @supports was true and the fallback never applied. The test passed on the anchored layout.
- It split on the exact spaced string, so minified CSS (apps/shell's client.css) got no rewrite.

Now it joins with `NO_ANCHOR`, `(forspring-no-anchor: 1)`, which no browser supports, and it matches
the condition with any whitespace. The audit test proves the fallback is in force before it measures:
`CSS.supports(NO_ANCHOR)` is false, and an opened menu's `position-area` is `none` under the rewrite
(and not `none` without it). With the fallback really applied, it found a real fault: at 380 the org
switcher's panel ran 51 px past the window (Firefox today). Without anchor positioning nothing can
measure the trigger, so at phone width the org switcher's panel now hangs from its end edge, as the
user menu's always has. popover-anchor is 0 under the fallback on the lead and demo pages.

## D-42: Labels centred by their ink; off-scale and clip; the basics fail CI (0.28.0, 2026-11-17)

**Why.** Peter found day chips in the b4 schedule with their words 2px high (8px above, 12px below in
a 31px box) and "Book" 1.5px high. `control-text-centre` passed them: it centred the line boxes, and a
line box can be centred while the letters in it sit high. cos asked for a basics check that fails CI,
fixed at token and component level.

**The measure.** `control-text-centre` now takes a control's label from the first line's cap top to
the last line's baseline, against the padding box (the border box less its borders). The baseline is
the text's content-area top plus the font's ascent, both whole pixels as the browser lays them out;
the cap height is the font's H. A descender, an accent or a lowercase word doesn't move it. It fails
when one side has more than 1px more room than the other (centre off by more than half a pixel), as
an error. `test/audit.test.ts` holds the band to a screenshot's ink rows within a pixel on ui's own
controls (`test/fixtures/ink.html`). Chips (`a.chip`) and menu item roles are measured now too.

**The fix is in the font, not the controls.** Archivo's metrics centre its cap band in the line
(ascent 87.8%, descent 21%: off by 0.009em). But the browser rounds ascent and descent to whole
pixels separately and floors half a pixel of leading, so ui's 44px controls had 15px above the cap
band and 17px below, and the chips were a pixel high. `fontFaces()` (and `fonts.css`) now give
Archivo `ascent-override: 90.5%; descent-override: 18.3%; line-gap-override: 0%`. The sum is the
same, so `line-height: normal` is unchanged. Across 11 to 24px on every line height from 1 to 1.7,
the cap band now sits within 0.5px of a centred line's middle (the old metrics: up to 1.5px). A test
sweeps all 192 cases. Every control in every product that serves ui's font faces is centred, with no
change to its CSS. Text everywhere moves down by up to a pixel inside its line box; the visual
baselines are re-recorded.

Not chosen:
- `text-box: trim-both cap alphabetic`. It trims block containers, but ui's controls are inline-flex,
  and a flex container's text sits in an anonymous item it never reaches. It fixed bare `<button>`
  only.
- A 1px padding nudge. It is off the 4px grid (the `spacing` rule), right for one size and font only,
  and every product would have to copy it.

**off-scale** (error). The room between two siblings, edge to edge along a stack (block flow in ui's
flow containers, flex rows and columns), is a step of `space.*` within 1px, or none. Not measured: a
grid's gaps (its tracks set them, and the `spacing` rule checks the declared gap), space a flex
container shares out (`justify-content: space-*`), and gaps across an auto margin or a wrap. A
browser's own heading margin (18.7px under an h2) is a finding: ui's CSS sets them. The declared
`spacing` rule (a multiple of 4px) stays as it was.

**clip** (error). Three findings:
- `cut`: words cut by the nearest box that clips them, against its padding box. It is not a cut when
  the box means it: `text-overflow: ellipsis` across, a line clamp down, or a scroller.
- `spill`: words out of the painted box they are written in (a fill or a four-sided border), when
  nothing between them clips.
- `viewport`: the outermost box past the window's start or end, unless a box that clips or scrolls
  holds it. A skip link parked off-screen is not counted.

**Severity.** D-41's four (`control-gap`, `stack-rhythm`, `popover-anchor`, `surface-distinct`) stay
warnings. The three basics are errors: `ui-audit` exits 1. A product finds them on its next bump. ui's
demo, standard pages, lead, connect and confirm pages have none.

**Who.** Split with lead-ui (kw55-c2fix): ui-audit's three rules and the font fix here; the renderer's
gallery, CI test and its own rules in apps/shell.

**0.28.1 (2026-11-17): two the account found in ui's own CSS.** Bumping the account to 0.28.0, its
`audit:ui` failed on two, both ui's:
- `control-text-centre`: the side menu's org switcher (a two-line summary: a mono label over the
  name) had 11px above its ink and 12.2px below. The name's body leading (1.3) left the extra room
  under its baseline. The name now takes a heading's leading (1.15): 11 and 11.1. ui's demo has only
  the single-org context, a div, so its tests never measured the summary.
- `off-scale`: a back link straight over a section stood 72px apart. `.back` is inline-block, so its
  24px margin adds to the section step (48px) rather than collapsing. A section after a back link now
  takes no margin of its own, as a heading after one does: 24px.

`test/fixtures/basics.html` holds both on ui's CSS. The audit test fails on 0.28.0's CSS and passes on
this one.

**0.28.2 (2026-11-17): a scroller with no cue is a cut.** lead-ui's basics worker (kw55-c2fix) found
a false negative. A day grid capped at 80vh ended at its last visible row at 1440 x 900, and `clip`
passed it, because a scroller counted as showing the rest. It shows the rest only to a reader who
knows to scroll. An overlay scrollbar (macOS, phones) is not drawn until they do. `clip` now also
finds a box that scrolls down (overflow-y auto or scroll) with more than 1px below and no background
layer that scrolls with its content (`background-attachment: local`, `.table-wrap`'s shadows). A
platform scrollbar is no cue. Sideways scrollers are not counted, because a cut column reads as
more. The audit's window is 900px tall, so a box capped in vh is measured as a reader sees it. ui's
own pages have none.


## D-43: FlowSpring's accent, moss (0.29.0, 2026-11-18)

**Why.** Hub D-120 (Peter's pick, lead-brand's options sheet) gives FlowSpring, the agent-defined
workflow product, its own accent: moss `#3d4900` light and `#9fab02` dark. It is a new product, so
the key is in `tokens/accent.json`, `Product` and `PRODUCT_NAMES`, its name in `scripts/wordmarks.py`,
and the doll, favicons and lockup are generated as for the others (same doll, colour only).

**The numbers** (the package's own arithmetic, `test/contrast.test.ts`): light 8.24:1 on the worst
surface, white label on moss 9.76:1; dark 6.27:1, `#111215` label on dark moss 7.40:1. Nearest
statuses by OKLab x100: warning 11.4 and success 12.0 apart (light); success 10.8 and signal-ok 11.8
(dark).

**The rule it carries.** Moss is close enough to the status greens and yellows that the bar is the
10 every other accent keeps, and a named test ("FlowSpring's moss stays 10 from every status and
signal", both themes) holds it, so it survives a change to any status. Beside FlowSpring's accent a
status is always a labelled pill, word and colour, never a dot or a tint alone (brand/README).


## D-44: One notice style, a tinted fill with no coloured edge (0.30.0, 2026-11-18)

**Why.** Peter, via cos, with lead-brand's adjustments: a notice, card or panel never has a coloured
left border. A notice is a whole tinted fill in its tone, the tone's icon on the left, the label in
small caps in the tone colour, and an action button in the tone (reference: Peter's markup of the
"Storage reminder" and "Workshop note" twins, bench round exp-judge, `hc3-r2b`).

**What changed.**
- `.notice`: no border-left. `--_fill` is `color-mix(tone 14%, card)` in the light theme and 9% in the
  dark one (`light-dark()`); 14% takes the dark danger label to 4.29:1. Markup: icon, `.notice-body`
  (`.notice-label`, `.notice-title`, text, ref), and an optional action. `notice()` takes `label`,
  `icon` and `action`; the default label is the tone's word in da and en (hub D-120: the word carries
  the meaning), the default icon is info, check, alert-triangle, alert-octagon.
- Info is neutral: `--muted` fill, icon and label in `--muted-foreground`. Not an accent tint
  (decision of 2026-10-10: an accent can read as an error on SiteSpring and PulseSpring).
- Signal notices join it: neutral fill, the signal's mark as the icon, no edge.
- Buttons: `.success` and `.warning` are filled, label `--primary-foreground`. `.critical` is the
  danger outline; `.danger` keeps meaning destructive. `.button.ghost` is info's action.
- `errorSummary()` is the critical style (icon, "Fejl" label). The toast loses its edge too; an
  info toast's icon is neutral instead of the accent.
- Not changed: the selected row, menu item and tab keep their accent edge rule. They mark a position
  in a list, not a notice, card or panel.

**The numbers** (`test/notice.test.ts`, every product, both themes). Tone label on its tint: light
5.03 success, 5.61 warning, 6.54 danger; dark 7.54, 8.53, 4.55. Body text on the tint at
least 8.2. Fill from page and card at least 4.6 (light) and 4.6 (dark, from the card). Filled
buttons: 6.16 success and 6.92 warning light, 9.65 and 11.16 dark. Info: 5.46 light, 6.02 dark.
Plain against error: ink 18.1 and 23.4 apart, fill 3.4 light and 2.9 dark. The fill alone cannot
reach 4 there, because the muted surface is the page's own neutral; the icon, the word and the ink
carry the difference, and the test holds the measured floors (ink 15, fill 2.5).

**Breaking.** The `.notice` markup gained children and the edge rules are gone. Products that draw
`.notice` by hand add the icon and `.notice-body`, or switch to `notice()`.

**Two families (same release).** Peter flagged three faces on one screen, and his hand-written
reference uses two; lead-brand decided (hub ui D-44): Archivo for text and labels, Archivo Condensed
for display, Space Mono only for code and identifiers meant to be quoted (`code`, `kbd`, the error
ref, keys, a diff's sign). Every `var(--font-mono)` label in `css/components.css` and `css/shadcn.css`
(tag, kicker, table heads, meta lines, chips, counts, menu labels, crumbs, footer, the approval's
kicker and facts) moved to Archivo: 600 for the uppercase labels, tag and table head, 400 for meta
lines, `tabular-nums` on counts. brand/README section 5 says so. Fonts stay self-hosted; Space Mono
is still loaded for code. Not changed: marketing.md's eyebrow (a marketing page, not product UI).

**Amended 0.30.1 (2026-11-18).** `.critical` is filled, not an outline: `--danger` background and edge, label
`--primary-foreground`, hover an 85% mix with `--foreground`, like success and warning. `.danger` stays
the red outline and still means destructive. Decision: Peter, via lead-brand (brand-22). The test
`critical is filled and never looks like .danger` holds the label at 4.5:1 and above on the fill and on
its hover, both themes.

## D-45: An app palette: its own states and chart slots; contrast refuses, taste warns (0.31.0, 2026-11-18)

Peter adopted the Fable memo on 2026-11-18 (hub coordinator/areas/ui/springml-fundamentals-fable.md,
via cos). Its change 2 lets an app declare its own colours, and its principle decides what blocks:
the platform owns what must be true (who reads which value, the legal actions, the writes), the
author owns what is seen. lead-brand's condition: Forspring's look stays the library's default.

- **One theme file, one validator.** The app palette is D-34's Brand level, extended. `brand` takes
  `charts` (chart-1 onward, up to eight; `chart-N-tint` derived as D-37 does) and `states` (the app's
  own state keys, `^[a-z][a-z0-9_]{0,39}$`, up to 24, each to a colour). The accent is no longer
  required: a brand block sets at least one of accent, tint, charts or states. AppSpring's kernel calls
  `validateTheme()` on the theme built from an app's `settings.json` palette, so this package and the
  kernel cannot disagree.
- **What an app may set.** The accent, the tint, the chart slots and its state keys. Everything else
  stays the library's: the grounds and surfaces (except through the tint), the inks, borders, the
  status tones and the signals. The platform's own notices and refusals keep their meaning; an app
  shows its states through state keys, not by repainting danger. Forspring's chrome (the shell bar,
  the account, sign-in) never takes an app's colours.
- **States.** `customerTheme()` writes `--state-<key>`, `--state-<key>-foreground` (the family's label
  or the ink, whichever reaches 4.5:1) and `--state-<key>-soft` (the hue at the notice shares on the
  card, 14% light and 9% dark) per theme, and returns them in `t.states`.
- **Contrast refuses.** `theme.state.mark_contrast` (3:1 on background, card and muted),
  `theme.state.label_contrast` (4.5:1 on the fill) and `theme.chart.mark_contrast` (3:1 on the page
  and the card, the family's own chart rule), each with a fix at the same hue. The accent and tint
  contrast refusals stay.
- **Taste warns.** `theme.accent.status_clash` moves from refusal to warning: same code, same meaning.
  New warnings: `theme.state.status_clash`, `theme.state.close` and `theme.chart.close` (normal vision
  and simulated deficiencies; the chart thresholds are the family's own, 15 and 8),
  `theme.state.dark_derived` and `theme.chart.dark_derived`.
- **No soft-fill check.** At the notice shares the ink keeps 4.5:1 on a soft fill for every hue; a
  test sweeps the wheel and the extremes instead of a code that cannot fire.
- **Not changed.** The Default level is the family's look and writes no CSS. Products, the shell and
  the account are untouched.
- **Amended 0.31.1 (2026-11-19).** The exported `ThemeFile` type now matches what `validateTheme()`
  accepts: `brand.accent` is optional, and `brand.charts` and `brand.states` are typed (a bare colour
  or `{ light, dark? }`). 0.31.0 shipped the runtime and the schema but the old type, so a typed caller
  (AppSpring's kernel, K2) had to pass an untyped object. The palette test is now typed `ThemeFile`, so
  tsc catches a drift.

## D-46: No inline-start active bar; a small app's pages in the bar (0.32.0, 2026-11-19)

Peter, via cos and lead-ui on the AppSpring default shell (#1724): he has rejected coloured left edge
bars many times. D-44 took the edge off notices and kept it on "the selected row, menu item and tab";
this takes it off those too, except the tab's rule, which runs along the foot.

- **Gone:** the accent's inset edge at the side of `.switcher a[aria-current]` (the bar's menus),
  `.menu-group a[aria-current]` (the sidebar and the fold), `details.menu-context a[aria-current]` and
  `tr:target td:first-child`. Each chosen item now has the muted surface and weight 600; the row a link
  points at keeps its muted surface.
- **Kept:** a chosen tab and the bar's shown page have a 2px accent rule along their foot, the way a
  link is underlined. The `.brand .sub` divider is a 1px rule in `--input`, not a marker.
- **Guard:** `test/components.test.ts` allows an inset edge only with an x offset of 0, and an
  inline-start border only as a 1px divider in `--input` or `--border`.

**`bar({ nav })` and `shell({ nav })`.** A small app's pages as one row after the wordmark, the look
lead-ui's shell settled on: each page a chrome-body link, the shown one `aria-current="page"` with the
muted surface, ink, weight and the foot rule (the bar's only accent). With a nav the org and product
switchers move to the bar's end beside the person, so the bar reads as the app's zone, then the
platform's (lead-brand's two-zone rule for the AppSpring app bar, 2026-11-19). Fewer than two pages draw nothing. At 800px and under
the row goes, and `shell()` folds the same pages under the nav's `toggle` with menuFrame's fold; the
sidebar column is not drawn (`body.nav-in-bar`). A `menu` wins over `nav`: pages in groups, or more
than one row holds, belong in the sidebar.

**Breaking (visual only).** Products that relied on the side edge to find the chosen item now see the
muted surface. No markup changes outside the new option.
- **2026-12-09, quote line removed (D-144):** one-sided borders are banned (Peter, 9 Dec). The help panel's `.help-case-answer` was a 1px `--border` line at the inline start; it is now a subtle box: `--muted` background, no border, `--radius-card`, `--space-1` above and below and `--space-3` at the sides (`--space-2` made the help panel with six cases 8 px taller than its window at 1280, a scroller with no cue, so the clip rule failed). Label ("Vores svar" / "Vores spørgsmål") and pre-line text are as before. The bar's `.brand .sub` divider stays: a 1px `--input` rule inside the bar beside the wordmark, a divider and not a card, callout or quote.

## D-47: An app frame's own brand in the bar (0.33.0, 2026-11-19)

lead-ui, for AppSpring's default shell (#1724) after Peter's shell-nav decision: the app owns the bar
up to the platform's corner, and its brand is the app's, never the product doll or Forspring's mark
(hub D-98; lead-brand's app-zone rule; the Forspring lockup appears only in the platform's panels,
the launcher and sign-in).

- **`bar({ app: { name, logo? } })`** (and `shell`, which passes it on): the wordmark is the app's name,
  and the logo, when given, is an `<img class="app-logo" alt="" referrerpolicy="no-referrer">` in the
  doll's 28px box (`object-fit: contain`): a logo on an outside host never learns the page's URL. No doll is drawn. The link's accessible name is the app's name.
- **The logo URL** follows the theme file's rule (an https: URL, a data:image/ URL of a raster or SVG
  type, or a path in the app's bundle); anything else draws no image. The rule moved to `src/logo.ts`
  so the theme check and the bar share one copy.
- `productLabel` still names the product in the page title.

## D-48: The platform's loud strip (0.34.0, 2026-11-19)

lead-ui for AppSpring's shell (#1724), from cos and Peter: the view-as strip changes what is true, so
it must be loud, and the D-44 warning soft tint read beige on beige. No existing role passed: the full
`--warning` is brown in light (ink 2.63:1) and yellow in dark, and the light ink fails on the dark
theme's amber (1.52:1).

- **Roles:** `--strip-warn` is the signal amber at full strength (`signal.warn`), and
  `--strip-warn-foreground` is its ink: the light theme's ink, and the dark card in the dark theme.
  4.85:1 light and 9.65:1 dark; the strip is 3:1 or more against the page and 10 or more from every
  product accent (`test/contrast.test.ts`).
- **`strip({ title, text, action })`** and `.strip.warning`: 28px, full width, the bold lead and the line
  (cut with an ellipsis on a phone), and one way out as a link or a POST form. The button is
  transparent with a 1px border and text in the strip's ink, and its focus ring is the same ink. The
  strip is `role="status"`, so assistive tech hears it when it appears without a reload.
- **Where:** above the bar, outside every app frame; the platform's, never an app's colour. Not for
  news or errors, which are notices (D-44).

## D-49: Counts in the bar's nav; an app's catalog icon beside its name (0.35.0, 2026-11-19)

lead-ui, moving AppSpring's shell (#1724) onto `bar({ app, nav })`: two things the old nav had.

- **Badges.** A `BarNav` item takes the menu item's `badge` ("Leads 5", with an optional signal mark
  and words for a screen reader), drawn with the same `.menu-badge` look. A count is information, not
  decoration, and it must not vanish when the same pages move from the sheet or the sidebar into the
  bar. The badge is neutral (muted ink); the accent stays only on the shown page's foot rule.
- **The app's icon.** `bar({ app: { icon } })` takes the app's catalog icon, the ui icon name its author
  chose (AppSpring's `AppDecl.icon`), and draws it in ink at 20px before the name when there is no
  logo. It is the app's own, the same icon as its tile in the launcher, so the bar and the tile agree.
  The logo wins over the icon; an unknown name draws nothing rather than throwing, since the name
  comes from an app's declaration.

## D-50: Access level, not role (0.36.0, 2026-11-19)

Peter adopted the access model (coordinator/areas/ui/access-model-fable.md, via lead-ui and cos): the
four rungs Owner, Admin, Member and Viewer are an **access level** ("adgangsniveau"), set in the
Forspring account; a **role** ("rolle") is a job in AppSpring. The package called the levels roles.

- **Exports:** `AccessLevel`, `ACCESS_LEVELS` and `ACCESS_LEVEL_NAMES` (the same values and words as
  before). `Role`, `ROLES` and `ROLE_NAMES` stay as deprecated aliases, so nothing breaks. `Org.role`
  and the refusal reason `role_too_low` keep their names: they are wire and API names, not words.
- **Words a person reads:** the `role_too_low` refusal now says "Dit adgangsniveau rækker ikke til det
  her" / "Your access level cannot do this", "a higher access level", and to ask an owner or admin. The
  refusal page's "Har rollen …" / "Det kræver rollen …" become "Har adgangsniveauet …" / "Det kræver
  adgangsniveauet …" ("Have the admin access level", "It needs the admin access level").
- **The glossary** is in brand/voice.md §6 (Words for who may do what), English and Danish, with the
  retired words. cos fixed all the Danish: adgangsniveau and its four levels, rolle, produktrolle,
  gæst (only on access screens, always with its role: "Gæst: Leverandør"), besøgende, Forsprings
  medarbejdere (never shortened to "medarbejdere"), agent and automatisering.

## D-51: The old Role names are removed (0.37.0, 2026-11-19)

cos: AppSpring will next rename its "group" to "role" (a job, per D-50). If `@forspring/ui` still
exported `Role`, `ROLES` and `ROLE_NAMES` for the access levels, the old name would come back with a new
meaning in the same codebase. So the deprecated aliases from 0.36.0 go now, before that rename.

- **Breaking.** `@forspring/ui/html` no longer exports `Role`, `ROLES` or `ROLE_NAMES` (nor do
  `pages` and `react`, which re-use them). Use `AccessLevel`, `ACCESS_LEVELS` and `ACCESS_LEVEL_NAMES`:
  same values, same words. `Org.role` and the reason code `role_too_low` keep their wire names.
- **Who it touches:** at the time of writing, one import: SiteSpring's `workers/api/src/console.ts`
  (`type Role`, pinned at 0.28.0), a one-word change when it bumps. AppSpring, the account, DataSpring,
  PulseSpring and Spring import none of the three.
- **Not touched:** `@forspring/ui/theme`'s `Role` is a colour role (background, primary, chart-1), a
  design-token word, unrelated to access.

## D-52: A removable tag (0.38.0, 2026-11-21)

lead-ui: AppSpring's People page (appspring#1792, ADR 0082 D6) lets the Owner take a role away from a
person, and composed the tag and its x by hand. `@forspring/ui` had `.tag`, the filter `.chip` and the
toast's dismiss, but no tag with a remove control in it.

- **`removableTag({ text, tone?, remove: { label, name?, value?, form?, formAction? } })`**: the tag's
  words, then a `<button type="submit" class="tag-remove">` with the x and `remove.label` as visually
  hidden text, the same way the toast names its dismiss (a translator reaches it; an aria-label it may
  not). A submit, so it works with no script, as every action in the family does.
- **Target.** The x is a 24 x 24 px round button (WCAG 2.2 AA, 2.5.8) at the pill's end, so a removable
  tag is 26 px tall (the x and the border) where a plain one is at least 20. On a phone it is a button
  like any other: the touch floor (44 px), and the pill grows with it, so the audit's primary-control
  rule needs no exception.
- **Look.** The x takes the tag's colour (muted, or the tone's); pointed at, the muted fill and the ink.
  The focus ring is the global one. No new tokens.
- **The label is required.** An empty `remove.label` throws: the x is its only content, so the button
  would have no name.

## D-53: Micro-interactions at component level (0.39.0, 2026-11-22)

lead-ui, from lead-bench's Pax round (pax-2screen) and Peter: seven small behaviours belong in
`@forspring/ui`, so every product gets them from the package and none is composed by hand. Each is
markup that works with no script, a script as progressive enhancement in the package's shape (a
`*_SCRIPT` text and `*Script(nonce)` writing the tag), CSS from tokens only, the words in Danish and
English or the product's own, and a React twin (`fromHtml`). Under `prefers-reduced-motion` nothing
moves and the state change stays visible as a static mark.

1. **Working, then a tick.** `button({ progress: { lang, state? } })`: the button sits in a
   `.button-progress` span with an empty status region and a tick in a `<template>`. State is server-drawn
   (`working`: spinner and word, `aria-busy`; `done`: tick and word) or script-drawn: `buttonScript()` sets
   working on submit, the product sends `ui:button-done` / `ui:button-working` / `ui:button-reset`
   (bubbling, on the button or its form). Still focusable; a second press is ignored; announced once,
   through the status region, never through the button. `pageshow` from the back-forward cache resets it.
2. **Changed-value highlight.** `changedValue()` and `[data-changed]`: a layer behind the value
   (`::after`, `z-index: -1`) in the accent at 16% opacity, fading over `--motion-duration-pulse`. A
   layer, not the element's own background, so the audit's palette rule never samples a half-faded
   colour and the text sits on exactly the accent at 16% over its surface. Under reduced motion the tint is static and the script
   removes it after the same 1.6 s (with no script and reduced motion nothing can clear it). Contrast of
   `foreground`, `body-foreground` and `card-foreground` on the tint is tested for every product in both
   themes (test/micro.test.ts).
3. **Undo toast.** `toast({ undo: { action, fields?, label?, seconds? } })`: Undo is a POST form; with
   `toastScript()` a bar and "8 s" show the time left, hover or focus pauses it, Escape dismisses (only
   when focus is on the toast or on nothing, and no dialog is open), and a cancelable `ui:undo` event on
   the toast lets a product do the undo itself. When it runs out the toast goes, also under reduced
   motion (the bar and the seconds step each second). An undo and an `action` are refused together.
   **COMPONENT ONLY:** this changes no product's confirm. **When to use undo:** the action is reversible
   and cheap to reverse (archive, move, hide, rename, a status change), so an Undo for a few seconds is
   kinder than a question before it. **When a confirm stays:** the action is destructive (delete, purge)
   or outward (send, publish, charge, invite, anything another person or system sees or pays for), or
   undoing it needs more than the product can promise. Which verbs may skip a confirm is a product
   decision, not this package's.
4. **Drag-select rows.** `table({ selectable })`: a checkbox column inside a form (GET or POST, hidden
   fields, the actions under the table). `tableSelectScript()` adds a pointer drag from one checkbox over
   the rows (the range shrinks again when the pointer goes back), Shift+click, Shift+Space, Arrow keys
   between the checkboxes and Shift+Arrow to extend. On touch only the checkbox column pans sideways
   (`touch-action: pan-x`), so a drag starts only there and the page still scrolls. The count ("3 selected")
   is drawn visibly as a drag moves, and written once to a status region when the selection settles.
5. **Hold to confirm on phones.** `holdToConfirm()` is the confirm's own trigger (a link carrying
   `data-dialog-open`, so `dialogScript()` opens the dialog and the no-script page answers) with a
   hidden POST form. `holdScript()` acts only on a touch or pen pointer on a `(pointer: coarse)` screen
   held for a full second; a click is never an act. A hold let go after 200 ms swallows the click that
   follows, so cancelling does not open the dialog; a quick tap still goes to the confirm. The fill is
   solid danger wiped in from the start, with its own copy of the hold word in the primary-foreground
   ink. Under reduced motion it steps by quarters; the hold still takes the full second.
6. **Cut-off countdown.** `cutoff({ at, now, lang, warnWithin?, words? })` is the tag pill with the
   state's own icon (clock, triangle, octagon) and words, so colour is never the only change.
   The minutes are rounded up, so a chip says 40 min until 39 are left and never 0 min with time still to go.
   `countdownScript()` rewrites each chip every minute from the browser's clock. `sortByCutoff()` sorts
   what is to come soonest first, then what has passed (latest first), then rows with no cut-off; stable,
   a copy. `timeLeft()` is the words alone.
7. **Honest progress.** `progress({ value, max, label })` is a native `<progress>` with `role="progressbar"`
   and aria-valuenow/max, named by its visible label. Value 0 draws an empty track; only
   `value === max` is full; a value outside the track is held to it; `max` not above 0 throws.

- **No new tokens.** Spacing, motion and colour come from the existing ones.
- **Demo.** The section "Små bevægelser" shows each as the server draws it. Its scripts load only with
  `?live` in the address, so the visual baselines stay still.

## D-54: A customer tint keeps the grey-page delineation (0.40.0, 2026-11-25)

lead-brand, hub tick lg7. Since D-41 a customer theme's page is its tint moved up by the family's
soft-to-page step, so a very light tint gave a near-white page (the README's own example made #fbfffc)
and panes lost the grey-page delineation Peter asked for; cards passed only through their border.

- **`theme.tint.page_delineation`** (an error, light only): the page the tint makes must sit at least
  0.025 OKLab L under the card, the same step `test/contrast.test.ts` holds the family to. Its fix is the
  nearest passing tint at the same hue (the tint rule's search now includes this check, so a contrast fix
  never lands on a too-light tint either). Dark is unaffected: its card sits 0.04 over the page.
- **The example moves** from #eef6f0 (page #fbfffc) to its fix, #e7efe9 (page #f1f9f3), in the README and
  the tests. A product whose saved theme now fails gets the fix in the refusal; customerTheme() throws
  as for any refused theme.

## D-55: No customer names in this public repo (0.40.1, 2026-11-26)

Papercut order item 1 (leaks first, Peter 2026-11-26). This repo is public. Its README, demo, doc comments
and tests used real customer and org names as examples. They are now fictional: org slugs `acme` and
`globex`, and the site `bakery.example`. The demo's dialog and lead baselines were regenerated; no behaviour
changed. The names stay in git history; rewriting history isn't worth it for example strings. New examples
use invented names only.

## D-56: The suite's one org picker (0.41.0, 2026-11-26)

lead-ui (design approved by Peter; hub plan suite-org-picker-plan-2026-11-26), released by lead-brand.

- **`orgPicker(o)` and `orgPickerPage(o)`** in `@forspring/ui/pages`, and **`OrgPicker`** in `@forspring/ui/react`.
  This is the one org picker suite-wide (Peter): one clickable row per org, in one language. Each org is its
  own POST form, so it works with no script. The account draws it after sign-in when a product asks for an org.
- **One org is no page:** the caller skips the step. With none, it shows the no-org sentence.
- `chooseOrgPage()` overlaps it (GET links to an org's home, and US spelling). Its future is lead-brand's
  call under the one-picker rule: a follow-up tick.

## D-57: A guard against customer names in this public repo (2026-11-26)

cos, after real names came back once (D-55, ui#53). ui-ci runs `scripts/name-guard.ts` before the tests.
- **What it does:** scans every tracked text file for a live customer or org name of one to four whole words, and fails with file and line only.
- **The list is not in the repo, not even as hashes.** UI_NAME_GUARD is a secret variable on the ui-ci trigger: the comma-separated SHA-256 of each normalized name.
- **Who makes it:** whoever may read the account's customer list, with `node scripts/name-guard.ts --hash < names` on their own machine.
- **Without the variable** (a fork, a laptop) the scan is skipped. No package or version change.

## D-58: chartSvg, a chart as an SVG string for places with no browser (0.42.0, 2026-11-26)

lead-ui for lead-forspring (rich answers v1, the `Chart` of the presentation contract). lead-brand releases; no version bump in this change.

- **`chartSvg(chart, { theme, width, height, lang })`** in `@forspring/ui/chart-svg`, plus `formatNumber`, `formatDate` and `niceTicks`. Line and bar, up to 4 series and 400 points.
- **Look:** the chart slots, `border`, `muted-foreground` and `card` of the theme, as the SpringML Chart draws them (2 px lines, a 1 px grid, 12 px labels, nothing under 11 px). One series uses `chart-1`. A series also has its own marker (circle, square, triangle, diamond) on a line of 31 points or fewer, so colour is never the only cue.
- **Alt text and values:** the SVG carries `<title>` and `<desc>` (kind, series, x range, value range) so the PNG's alt text can come from it. A bar carries its value where it fits the bar's width; a line carries its last value (a second label that would overprint is dropped).
- **Colours** are the generated role values of `src/family.ts` (chart slots, border, muted-foreground, card); the module holds no hex literal, and a test checks that.
- **For a rasteriser, not a browser:** only plain presentation attributes. No script, no foreignObject, no external href, no `<style>`, no CSS variables. Pure and deterministic; months and number marks are tables, never Intl.
- **Fonts:** the text is `Archivo, Arial, sans-serif`. resvg-wasm has no system fonts and reads TTF/OTF, not woff2: the renderer must load Archivo as TTF or OTF (regular and bold) and set `defaultFontFamily` to `Archivo`. Nothing loads a font at runtime. Archivo here is a variable font; a renderer that cannot pick its weight draws the title at regular weight.
- **Never throws:** more than 4 series or 400 points are cut and said so in a note under the chart; empty data draws "Ingen data" / "No data".
- **Tests:** structure, escaping, da and en formats, colours from the tokens, clamping, empty, determinism, and resvg rendering both themes, both chart types, at 800x400 and 480x270 (`test/chart-svg.test.ts`, `@resvg/resvg-js` as a devDependency).

## D-59: One org list suite wide, and the checks that keep it one (0.43.0, 2026-11-26)

lead-ui (cos approved the plan; Peter: "make sure we only have ONE org picker suite wide"). Released by
lead-brand.

- **One list, two modes.** `orgList()` (in `@forspring/ui/html`, with `orgMark()`) draws every list of
  organisations to choose from, in D-56's row look: the org's mark, its name, your access level. Choices
  (`orgs`, `action`): each row is the submit button of its own POST form carrying the caller's opaque value.
  Links (`links`): each row is a link to the `href` the caller gives, for navigation. The list builds no URL
  from an org. `orgPicker()` takes either (`links` is its link mode).
- **Thin wrappers.** `chooseOrgPage()`, `refusedPage()`'s "your organisations" and the bar's org switcher
  now draw `orgList()`; their options and callers are unchanged. The look moves on purpose: the row is the
  link (no separate "Open" button), with the mark and a chevron; in the bar's panel the rows have a smaller
  mark and no chevron. "Last used here" stays a tag after the name.
- **The marker.** Every `orgList()` carries `data-forspring-org-list`.
- **`forspring-ui-check org-lists`** (a bin, `@forspring/ui/check` for tests): a static check a product runs
  in its CI, no browser. Rules: `words` (a picker's heading written by hand), `control` (a map over orgs
  that makes a choice control, a control carrying an org field, a select of orgs), `class` (the package's
  org-list classes or marker written by hand). Exceptions live in the consuming repo's
  `.forspring-ui-allow.json` (read from where the check runs), each with a tick, or the run fails; ui ships no
  allowlist of other repos. Fixtures in `test/fixtures/org-lists/` copy the shapes of the hand-drawn lists the suite
  had (invented code).
- **ui-audit `own-org-list`** (error): on a rendered page, two or more controls in one list box that lead to
  or choose different orgs (links to `/o/<org>/` or with `?org=`, submits, radios or checkboxes named `org`
  or `org_id`), or a select of orgs, outside the marker. It sees what the static check cannot read
  (Python-rendered or generated pages).
- **One English spelling: British "organisation"** (lead-brand; as the brand texts: colour, licence). Every
  user-visible English string says "organisation": the standard pages, the refusals, the bar. Exported
  identifiers keep their names. "Organization settings" in the connect panel stays: it quotes another product's
  menu. Closes hub tick akf.


## D-60: chartSvg review fixes (0.43.1, 2026-11-26)

lead-ui's follow-ups to D-58, released by lead-brand.
- **Accessible name:** the SVG is `role="img"` with `aria-labelledby` pointing at its `<title>` and `<desc>` (an id deterministic per chart).
- **Title fallback:** when no title is given, the title is "Linjediagram: <series>" / "Line chart: …".
- **Description:** `<desc>` adds each series' lowest and highest value, per language.
- **Labels:** bar labels show only when there are at most 12 bars and each label fits. Last-point labels sit off the line.
- **Test:** one pins straight M/L paths, so lines are never smoothed.

No visual baseline moved.


## D-61: the allowlist takes rule names, said plainly (0.43.2, 2026-11-27)

lead-brand, from lead-ui (DataSpring's CI, their PR #97, was the first consumer and asked).
- **Docs only for the check:** `docs/usage.md` and `forspring-ui-check --help` now say that an entry's `rule` is a
  rule NAME (`words`, `control`, `class`), that `file` is the path as the finding prints it, that one entry covers
  every finding of that rule in that file, and show one example entry. No behaviour change.
- **Also released:** #59's invented names in the demo and tests (no API change).


## D-62: a theme preview a customer can open (0.44.0, 2026-11-27)

lead-brand, hub tick gj2 (papercut: a customer or their agent could not preview a theme file against the family's
screens without this repository).
- **The page:** `dist/demo/theme-preview.html` (demo/theme-preview.ts). Load or paste a theme file; it runs
  `validateTheme()` and `customerTheme()` from `../theme.js` in the browser and shows every error and warning
  with its suggested value, the states and chart slots, and the logo. The screens are the demo's own pages in a
  same-origin frame (the components page, an AppSpring record, the org picker, connect, a refusal, a
  destructive confirmation), light, dark or as the system, so the preview is the package's real CSS. A refused
  file leaves the family's look on the screens. Nothing is sent anywhere.
- **The link carries the file:** `#theme=<base64url JSON>`, so an agent drafting a theme can hand a person a
  preview to look at, with no upload and no storage.
- **Where:** https://ui.appspring.app/theme-preview, an assets-only Worker `ui-demo` on appspring.app (customer
  themes are AppSpring's), the package's `dist/` and `fonts/` as `pnpm demo` serves them, with a strict CSP
  (own files only, plus a theme's https: or data: logo). `pnpm publish:demo` publishes it after a release tag;
  the schema's description links it. AppSpring's theme setting can link the same address.
- **Example:** an invented bakery's theme that passes with one warning, so the first look shows a warning too.


## D-63: the theme preview's public host waits for Peter (0.44.1, 2026-11-27)

cos: publishing to a new public host is Peter's call, so no released doc may point at ui.appspring.app until he
says yes. The schema's description and the README now name `dist/demo/theme-preview.html` instead, and the release
steps no longer run `pnpm publish:demo`. The page stays in dist/demo. If Peter says yes, the publish and the link go
back in together (hub tick gj2 stays open). D-62's "Where" is the plan, not live.


## D-64: the theme preview is live on ui.appspring.app (0.44.2, 2026-11-27)

Peter approved the host (Inbox, 2026-11-27: "Yes, on ui.appspring.app"), so D-63 is undone in one change:
- **Live:** https://ui.appspring.app/theme-preview, the assets-only Worker `ui-demo` (custom domain ui.appspring.app).
  Proven on the live page: the example theme passes with its one warning and the framed screen wears it (the
  primary button #6c3012); a `#theme=` link with a refused file opens with the file and its error.
- **Linked again** from the schema's description and the README; the release steps publish it after every tag.
- **Its token:** `UI_DEMO_DEPLOY_TOKEN` in forspring/prd_deploy (user token 79516a21, minted with cf-tokens):
  Workers Scripts Write on the account, Workers Routes, DNS Write and Zone Read on appspring.app only. The
  suite's deploy token had no rights on appspring.app, so the first publish uploaded the Worker but could not
  attach the domain.
- **One redirect, not two:** `/theme-preview` goes straight to `/dist/demo/theme-preview`.

## D-65: the theme preview's papercuts, fixed where they live (0.45.0, 2026-11-27)

Peter looked at the live preview ("many small errors and papercuts … check alignments and spacing everywhere");
cos's pass found 22. The ui-wide ones are fixed in the components, not on the page:
- **Display headings** (h1, h2): the condensed face's narrow space, minus the negative tracking, ran words
  together ("Preview a customer theme"). They get `word-spacing` back (0.12em, 0.08em).
- **A notice with text straight in the box** (no `.notice-body`) has no margins on its text, so its padding is
  even top and bottom.
- **A toolbar's text input** gives way first (`flex: 1 1 8rem; min-width: 0`), so a button doesn't wrap
  while the field could still shrink.
- **A removable tag on a phone** stays a tag's size: its x keeps the 44 px touch box but overhangs by negative
  margins and draws a 24 px circle, so the pill is no longer 44 px tall (D-52 amended).
- **A file input's button** is a ghost button, not the browser's grey one.
- **A table's caption** keeps its cells' start edge on a phone (the cells' padding drops to 12 px there; the
  caption's didn't). Found with the open-source alignment measurer (raphaelsalaja/skill), confirmed on a 2x crop.

The page itself: the preview takes the page's width (the desktop layout; "Width: Phone" shows 390 px) and its
screen's full height, so the page scrolls and the frame doesn't. The file, the buttons and the result sit in a
column that stays in view. Only the frame wears the theme (the page's own logo and background had); the frame's
own product and theme switchers are hidden, and the one set of controls above the frame sets both. An empty
check says so; an uploaded file is laid out like the example; an error's suggestion has a "Use" button that
puts it in the file. The words are for a customer, not a developer. The components screen's delete button opens
the destructive confirm; the record screen's Save is the primary button.

## D-66: alignment red-lines in ui-audit (0.46.0, 2026-11-27)

Peter asked whether an agent can review alignment the way a design lead does, with red lines. cos ran the
open-source alignment skill's `measure.js` (raphaelsalaja/skill, commit aa9f452, MIT, no network calls) on the
theme preview, and brand checked every finding on 2x crops (coordinator areas/brand/theme-preview-qa-2026-11-27).
Two rules held up as faults; most of the rest were false on our pages (icon-only buttons, items in closed
menus, left-aligned table headers, Google's own button, a frame clipped by its card).
- **Vendored unchanged** at `src/audit/vendor/alignment-measure.js`, under its licence header, copied to
  `dist/audit/vendor/` by the build. The audit evaluates it in the page after axe and before the popover probe.
- **Errors, from 2 px:** `alignment-shared-edge`, and `alignment-shared-baseline` when the texts are on one line
  (the spread under half the smaller size) and plain: our own re-measure leaves out text inside a control or
  on a surface, since a control centres its label in its own box (the bar's wordmark against the org switcher
  was flagged on every page). Under 2 px, or not plain, they are review.
- **Review:** `alignment-ink-centre` (the vertical case), `alignment-padding-over-gap`, `alignment-even-gaps`,
  in the red-line report only: a run without `--redlines` carries just the errors, so a product's JSON and the
  demo's "no finding at all" tests stay quiet.
- **Dropped** until one proves itself: on-scale (our `spacing` rule already holds the 4 px scale),
  icon-side-padding, icon-with-label, optical-glyph, whole-pixels, concentric-radius and concentric-floor.
- **The red-line report:** `--redlines <dir>` draws the pages at device scale 2 and writes `index.html` with a
  crop of each finding, its box outlined in red and, for a shared edge, the edge it missed. `publish:demo`
  writes the demo's to https://ui.appspring.app/alignment/ (ui-ci is Workers Builds, which keeps no artifacts).
- **Fixed with it:** the bar's small label ("ui" beside "Forspring") sat 2 to 2.5 px above the wordmark's
  baseline; `top: 0.2em` brings it within half a px at both bar sizes.
- **0.46.1:** `publish:demo` stopped the demo server, and its exit trap's second `kill` then failed under
  `set -e`, so a successful publish exited 1. Both kills now ignore a server that is already gone.

- **2026-11-30, Peter: the bar's wordmark stays centred (0.57.2).** In every bar the wordmark (21px, centred in the bar)
  sits about 1.5 to 2 px below the baseline of the switchers' labels (13px, each centred in its bordered box). Measured on the
  demo at 1280: 38.5 against 37.0 px; it is below, not above as lead-brand first said. Peter kept it: moving the wordmark up
  onto the labels' line would take it off the bar's centre and off its line with the doll. So a shared-baseline finding
  whose re-measure leaves fewer than two plain texts (a wordmark beside controls' labels) is dropped, not listed for review.
  Plain texts of two sizes are held as before: an error from 2 px.
- **0.57.5, the KEEP with an app's pages in the bar.** AppSpring's bar (ui 0.56, its pages in the bar, D-46) still
  had 18 shared-baseline errors on the live pass: the wordmark (21px) 2.5 px off the plain 12px page links. Those links
  are plain text, so the re-measure above held them. Peter's decision is about the wordmark, whatever sits beside it, so
  the re-measure now leaves out the bar's own wordmark (`header.bar a.brand`); any other plain texts of two sizes are
  held as before. The fixture has the row; it failed before the change.
- **0.57.6:** the live re-run on 0.57.5 still had the 18: AppSpring wraps ui's app zone (wordmark and pages) in its own
  `div.bar-app`, so the wordmark is not a child of the bar's row. The re-measure now leaves out a child whose first text
  is inside `header.bar a.brand` at any depth. A second fixture row has the wrapper; it failed before the change.

## D-67: a contrast fix keeps the colour's hue (0.47.0, 2026-11-27)

Peter's review of the theme preview (#19): a bright yellow accent (#ffff00) was told "#636361 is the nearest
that passes", a grey, and the hue was lost. Two causes, both in `nearestPassing()`:
- **The search asked for more than the error.** The accent's `passes` also wants the colour clear of the
  status colours, a warning since D-45; every olive is near warning's amber, so the nearest colour clear of
  everything was a grey. A contrast or label error now searches `readable` (contrast and a label only); the
  clash, if the fix has one, stays a warning and the author's call. A clash alone still searches `passes`.
- **Chroma past the gamut.** Each lightness was tried at the colour's own chroma and fractions of it; at a
  low lightness a yellow's chroma is out of sRGB, so only near-greys were left there. Each lightness is now
  tried from the most chroma sRGB holds at that hue (up to the colour's own) down to grey.
Yellow now gets #6e6e00 (an olive at its own hue, 109.8°); light green, light blue and cyan keep theirs too.
The theme preview's "Use" button applies it.

## D-68: the theme preview's frame shrinks back (0.47.1, 2026-11-27)

cos, capturing the review set on 0.47.0: after the window went to a phone's width and back, the page was
47,718 px tall with ~36,000 px of blank frame under the screen's footer. The frame was sized from the framed
document's `scrollHeight`, which is never less than the frame's own height, so a frame grown for a taller
state (a phone width, a longer screen) could not shrink. It is now sized from the body (whose min-height
the page takes off), and `test/theme-preview-browser.test.ts` (in test:browser) checks, in light and dark,
that after every control change and window width the frame is as tall as its screen: no blank below, no
scroll inside. On the old code it fails at "back to a desktop window: frame 17599 for content 12141".

## D-69: Peter's review of 0.47.1: symbols on their line, one action row, one focus ring, one button system (0.48.0, 2026-11-27)

Peter annotated the theme preview's review set (coordinator areas/brand/theme-preview-qa-2026-11-27/review-0.47.1).
- **Symbols on their line.** A notice's signal mark sat 7 px above its title's line, its icon 2 px off; a phone's
  toast icon 2 px low; a signal whose words wrap had its mark between the lines. A leading symbol now centres on
  the cap centre of its words' first line: the notice sets the line (`--_line`, the body's or the small label's)
  and moves the symbol by half the room it leaves; a signal aligns to the top and does the same. measure.js's
  icon-with-label could not see this (only SVG icons, only in controls under 56 px with a surface), so ui-audit
  has a rule of its own, **`alignment-symbol-line`**, an error from 1.5 px: every `svg.icon` or `.signal-mark`
  leading words in a row. Trailing symbols (a list row's chevron) centre on their row and are not held to it.
  On the demo's 8 pages at both widths every leading symbol is within 0.5 px.
- **One action row.** A form's actions are one row everywhere: the primary first, the destructive one at the end,
  wrapping only when there is no room. The phone's column of full-width buttons (D-41) is gone. The record screen
  is one form on `actions()` (it showed a bare form beside the actions() one).
- **One focus ring.** cos's rule: a separate ring, not a border change: an outline (it survives forced colours)
  in `--ring`, 2 px out, for `:focus-visible` only, the same on every control. Fields lose their own (offset 0
  and an accent border); buttons go from 3 to 2 px. The destructive confirm's fallback page sets no autofocus:
  a page load drew the ring on "Keep site" with no keyboard behind it (Peter's "double border"). The dialog
  keeps it; opened by mouse it shows no ring, by keyboard it does (tested).
- **One button system, with evidence.** `dist/demo/buttons.html` (https://ui.appspring.app/buttons) draws every
  button the package has, at rest and with the ring, and measures each against its size's tokens (default 44,
  small 32, icon-only squares, the tag's 24 px x, the filter chip, Google's own). It found five drifts, fixed: an
  icon-only small button 39 px wide (now `.icon-only`, a square, at the touch floor on a phone), a toast's close
  31 px wide, the file input's button 36 px with its own padding and 14 px type (now the small ghost button's
  box), and the strip's action a 24 px box with 12 px type (now the small button's). `test/buttons-browser.test.ts`
  (test:browser) loads it in every product and theme and fails on any mark, and on a `:is(button, .button).x`
  variant in components.css that has no row, so a new variant cannot drift unseen.
- **org-lists** (lead-ui's suite scan): a map over orgs that builds a control in client script
  (`el("option", ...)`, `createElement`, `h`, `new Option`) is a `control` finding too.

## D-70: shareImage(): a page's share image from its h1 (0.49.0, 2026-11-27)

Papercut (hub tick ayt, brand.md b1): share images were made by hand from brand/templates/social-1200x630.svg,
by opening it, typing the h1, swapping the lockup and taking a screenshot, for every page, and a customer's
SiteSpring site got none. `@forspring/ui/share-image` exports `shareImage({ headline, domain, product | logo |
name, size, fontBase })`, the template as an SVG string:
- **Pure.** No file read, no network, no font engine, so a SiteSpring build step or a Worker can call it. The
  lockups are data (`src/lockups.ts`, written by the build from src/brand.ts like family.ts, light colours
  inline); the colours are the family's roles.
- **Fits the h1.** Wrapped by words with the condensed face's own advances (measured from
  fonts/archivo-condensed.woff2 at 800, a table in the module), at most three lines (four in the square),
  stepped down 72, 64, 56, 48 (text.marketing.h1's range); past that the last line ends in an ellipsis.
  test/share-image-browser.test.ts sets headlines in Chromium with the real face: every line inside the
  margin, the table within 3% of the measured width.
- **A customer's site:** their logo (https: or data:image/ only, as a theme's logo) or their name in the
  headline face. Light theme only, as the template: a share image never follows a viewer's theme.
- **Text, not outlines:** the renderer supplies the faces; `fontBase` points `@font-face` at the package's
  fonts/ for a browser render. Rendering to PNG is the product's (SiteSpring's build step, tick for
  lead-sitespring).

## D-71: TrueType copies of the share image's faces (0.49.1, 2026-11-27)

lead-sitespring renders shareImage() to PNG with resvg in its build container (tick goe), and resvg's font
database reads TrueType and OpenType, not WOFF2. ui ships `fonts/archivo-condensed-800.ttf` and
`fonts/space-mono.ttf`, written by `scripts/ttf.py` (fontTools) from the WOFF2 files:
- **Archivo Condensed is instanced at 800**, the weight shareImage() sets and measures, as a static face
  named family "Archivo Condensed", style ExtraBold, weight class 800, so a renderer that ignores a
  variable font's wght axis, or matches by family and weight, draws the right face.
- **test/fonts-ttf.test.ts** reads the TTF's own tables: static, the names and weight, and every advance in
  shareImage()'s table equal to the TTF's to a thousandth of an em; Space Mono regular and monospaced.
- **Licence:** both families are OFL 1.1 with no Reserved Font Name, so the instanced copy keeps its name;
  OFL-archivo.txt and OFL-spacemono.txt travel with them in fonts/.

## D-72: share-image headlines: balanced, and dates, prices and times whole (0.49.2, 2026-11-27)

cos, on SiteSpring's first live cards: "Koncert: Anker & Ankerkæde, 9." / "november". Two rules in shareImage():
- **No break inside a date, price or time.** The headline is cut into tokens first: a number keeps a unit,
  currency, month or the next number beside it ("9. november", "12 kr", "3 dage", "1. december 2026",
  "30 %"), a month its day ("November 9"), a short abbreviation its word ("kl. 19", "nr. 4"). A number
  before an ordinary word may still break ("Top 10" / "tips").
- **Balanced lines**, as text-wrap: balance sets a heading: at the chosen size, the fewest lines the greedy
  wrap needs, made as even as they can be (the narrowest width that still gives that many lines, found
  by halving). "Koncert: Anker &" / "Ankerkæde, 9. november".
Tests: that title, Danish and English dates, prices and times at both sizes, and balance (the shorter line at
least 0.6 of the longer).
- **0.49.3: no line ends on a joiner** (cos: "Koncert: Anker &" split a name). "og", "and", "eller", "or", "+"
  and the dashes go with the word after them; "&" holds both its neighbours, since it is usually inside a
  name ("Anker & Ankerkæde", "Æble & Co"). The Koncert title now sets "Koncert: Anker & Ankerkæde," /
  "9. november", balance's choice with the name and the date whole.

## D-73: the suite, once (0.50.0, 2026-11-27)

Papercut (hub tick q2v, brand.md b2): marketing.md section 10's suite row and llms.txt's suite section were
copied into five sites (two SuiteRow.astro files, three hand-written), so a new product's site meant five hand
edits. `@forspring/ui/suite` exports `SUITE` (the products with a site, vision.md's order, each one's address
per language and its one line word for word), `suiteRow({ lang, current })` (the footer row, `.suite-row` in
components.css) and `suiteLlms({ current })` (llms.txt's "## The Forspring suite"). Their output is what the
sites served by hand (tests hold pulsespring.app's row and appspring.app's section), with one choice made for
all: the site's own product is plain text in both, as pulsespring.app had it. The module imports nothing and
returns strings, so a SiteSpring site vendors the one file and a server-rendered product imports it.

## D-74: the red-line queue, triaged: measure what a reader sees (0.51.0, 2026-11-27)

cos: triage the 178 review findings at ui.appspring.app/alignment, fix the real ones at component level,
propose any rule that proves reliable for gating. The 178 were 89 findings, each in light and dark. Each was
judged on its 2x crop, and those in menus also with the menu open. Three of them were faults, all in the
bar's menus; the rest were the measurer seeing what a reader does not.
- **Faults, fixed in components.css.**
  - The user menu's sign-out button sat 4px further in than the language toggle and the rows above it, with
    8px under its divider where the panel's other dividers have 4px. It now has one divider rule (4px, the
    rule, 4px) and the rows' inset.
  - The product menu's "here" sat 1.3px off its product's baseline. A row with a meta word is now one
    wrapped flex line, centred by align-content, its items on the baseline.
- **What a sighted reader sees is what is measured** (ui-audit, src/audit/alignment.ts).
  - Labels only a screen reader reads (.visually-hidden, any clipped 1px box) are hidden while measure.js
    runs. It took them as ink: the toast's "Luk" behind its ×, the table's "Vælg", "Language:",
    "Henter kunder". That was 70 of the 178.
  - Each closed menu or disclosure is measured on its own, with only it open, and its crops are taken then.
    Before, its items were measured closed and cropped blank. With every menu closed, their items are left
    out. A menu's pass measures within that menu only (measure.js's own root option), about 15 ms each.
  - ink-centre keeps only a box with a surface of its own (a fill, a shadow, a border all round) and one
    line of text. A panel's foot or sign-out row under a divider is a section the reader weighs against the
    divider and the panel's edge, and wrapped text was weighed by its first line (12 findings, none a
    fault).
  - Not a fault, and still reported for a person:
    - padding-over-gap: toasts' 8px padding around 44px buttons, a menu's section gap, the demo's own
      controls;
    - shared-baseline: wrapped rows, and a wordmark against a control.
  - The queue is now 56 findings, 28 in each theme. The run's other 4 errors were the buttons page's 15px
    list margin, now on the scale, so the demo audits clean.
- **Proposed for gating, not built:** menu-row-inset. In an open menu (a switcher's panel, [role=menu], a
  popover list), every row or control at least half the panel's width shares the panel's inline inset,
  within 1px. Prototyped on the demo's menus at 1280 and 380 px, it flagged the sign-out on every page of
  0.50.0 and nothing on 0.51.0. On content disclosures (a details with prose links or a form) it is false,
  hence menus only. ink-centre is not proposed: control-text-centre (D-42) already gates a control's label
  to 1px, and what ink-centre adds, badges and chips, had no fault to prove it on.

## D-75: a choice list takes no click for its first second (0.52.0, 2026-11-27)

lead-ui, from lead-forspring's security read of PulseSpring's MCP consent (forspringai/pulsespring#53): double-click
clickjacking. A one-tap org row is a bigger target than the old Allow button, and ?org= decides which row is on
top. A page could ask for a double click, then open the consent page in its place, and the second click would
land on a row and give consent. orgList's choice mode (each row a POST form's button) now arms after a second.
Every consent page gets it, with no script: SiteSpring's device and OAuth consent, PulseSpring's MCP consent,
and orgPicker at sign-in.
- **How:** the list carries `.org-picker-choices`, with a transparent `::after` layer over the rows. An
  animation of the layer's visibility (`forspring-arm`, 1s, step-end) takes it away. Visibility is animated,
  discretely, by every engine; pointer-events is not certain to be in older WebKit.
- **Reduced motion keeps it.** It moves nothing, and a reader who asked for less motion is as open to the trap
  as anyone. The override sits in forspring.base, beside the reduced-motion rule that sets
  `animation: none !important`: an !important in an earlier layer beats one in a later.
- **Not held up:** a list of links (the bar's switcher, navigation), and the keyboard, since a page cannot aim
  a key press at a row.
- Tests: a click and a double-click on a row in the first second post nothing, and a click after it posts.
  Both run with and without reduced motion, the arming animation paused and then finished rather than waited
  for. A list of links carries no layer.
Not ui's: Cache-Control: no-store on consent pages (they carry the CSRF token) is each product's.

## D-76: menu-row-inset, a gate (0.53.0, 2026-11-27)

cos, on D-74's proposal: "GO on the menu-row-inset gate (menus only, 1px, as prototyped)". With every menu and
popover open in turn (the D-41 probe), each row and control at least half the panel's inner width is
measured: its inset from the panel's inner edges, at the start and the end.
- **The menu's inset** is the one most of those rows share. On a tie it is the smaller, the panel's own
  padding before anything added.
- **An error:** a row or control more than 1px off that inset, at either end. The finding names the row
  and its menu.
- **Menus only:** a positioned panel (a details menu, an open popover), as popover-anchor measures. A content
  disclosure's links and fields are inline in prose and hold no such line, and the prototype flagged them
  falsely.
- **Evidence:** the 0.50.0 demo's user menu failed on every page at both widths (the sign-out, 8px against
  the rows' 4px), and 0.52.0's demo passes, every page, both widths and themes.
- **Tests:** a fixture menu with that sign-out fails, the same menu on one inset passes, and a content
  disclosure with an indented field is not held. Unit tests cover the majority inset, the 1px tolerance, an
  end-only miss, a lone row and a tie.

## D-77: a consent page is never framed and never stored (0.54.0, 2026-11-27)

cos, on tick 39b, after D-75's first second: consent and picker pages must refuse framing, through a ui helper
each product's consent route uses, with a test, and the per-product Cache-Control no-store documented.
- **`consentHeaders(own)`** (`@forspring/ui/html`, also `@forspring/ui/headers`; no imports, plain records).
  It takes the page's own headers and sets, over them:
  - its CSP with every other directive kept and `frame-ancestors 'none'` in place of any it had;
  - `X-Frame-Options: DENY`, for browsers older than frame-ancestors;
  - `Cache-Control: no-store`, since the page carries a CSRF token and the person's orgs.

  Framing is refused outright because a framing page could put its own button over a row at any moment;
  the first second (D-75) covers only the click before the page.
- **ui-audit `consent-headers`, an error:** a page whose choice rows (`.org-picker-choices`) post somewhere is
  answered without `frame-ancestors 'none'` (`'self'` is a gap too) or without `no-store`. X-Frame-Options
  alone is not enough, and its absence is not a gap. It is checked once the page has drawn, because
  SiteSpring's console inserts the rows by script. A list posting to `#` (ui's own demo sample, which the
  theme preview frames) gives nothing and is not held.
- **Per product, 27 Nov:**
  - the account's org choice (its layout) and SiteSpring's device and OAuth consent (its console's headers)
    already send both;
  - PulseSpring's MCP consent sends `frame-ancestors 'none'` but no `no-store`, so it is the one to change;
  - Spring and DataSpring draw no choice list on main.
- **Tests:** unit tests for the helper's merge and the gaps. Audit fixtures served three ways (no headers;
  no-store but framed by `'self'`; consentHeaders()) and a `#` sample.
- **Also, papercut brand (d)1, a doc only:** usage.md's page frame now says that Forspring is `shell()`'s default
  chrome, not a tenant. A customer's surface passes its `app` or theme, so it never shows Forspring's brand by
  omission.

## D-78: button-shape, and a page that leaves by script (0.55.0, 2026-11-27)

cos's systemic live pass: hold each product's live pages to the button inventory and the red-lines.
- **`button-shape` (a warning):** every button that draws a box (a fill or a border) is one of the inventory's
  sizes: default, small, icon-only small, or a tag's x.
  - On a phone a small control takes the 44 px touch box and keeps its type (D-65).
  - The sizes are in token terms (control heights, space steps, the button radius, the chrome and small type),
    resolved in the page's own tokens. ui's defaults apply where a page has none.
  - Not held: the switch, Google's button, an org list's rows, a link-styled button, and a rich app (`--rich-app`,
    which its data-slot checks hold).
  - The finding names the nearest size and what is off ("padding x 10px (20)").
  - The table is what the inventory measures. A browser test runs the audit on the inventory and expects no finding
    at either width, so a size changed in components.css without the table fails ui's own CI. It is a warning until
    the products' first live results are triaged.
- **A page that leaves by script after load** (a redirect to sign-in, a client router) was a crash of the whole run,
  with no report: "Execution context was destroyed". It is now a page-load error for that page, naming where it
  went, and the other pages are audited. A page whose address changed while it settled is not measured under the
  address it was asked for. The live pass met it on SiteSpring's console and DataSpring's app.
- **Tests:**
  - ui's buttons pass, and two drawn to sizes of their own warn at both widths;
  - the inventory itself is clean;
  - a page that redirects by script is a page-load error while the next page is still audited.

## D-79: what the live pass changed in ui (0.56.0, 2026-11-27)

cos's systemic pass audited every product's live signed-in pages with `coordinator/bin/test-owner-audit` (ui-audit at
1280 and 380 px, light and dark, with red-lines). The counts and the product-side ticks are in coordinator
areas/brand/live-audit-2026-11-27/. Most of what it found goes with each product's next ui bump. What was ui's:
- **`.go` is a 24 px target at every width** (WCAG 2.2 2.5.8). It had one only on phones. Two stacked in a table's row
  header were 17 px lines 0 px apart at 1280 on AppSpring's deliveries: 218 errors (axe target-size and the audit's own).
  The demo's lists gain a pixel, and its visual baselines are updated with that.
- **`--redlines` saves each page as audited**, light, at each width, at most 4000 px down, as JPEG in the report
  ("The pages as audited"). It is the before picture for a finding with no crop of its own: spacing, a button's size, a
  menu's inset.
- **A session goes into the browser's jar over https.** It is one host-only, HttpOnly, Secure cookie per pair for each
  audited and allowed origin; over local http it stays a header.
  - The fixed header overrode the cookies a product sets or rotates as it answers.
  - On SiteSpring's console every request after a rotation went out signed out and started a new sign-in, until its limit
    (10 sign-in starts a minute per IP) stopped the run.
- **With a session, the audit paces its page loads** (500 ms apart). It stops after two pages in a row bounce away
  (redirected, or left by script), rather than send every remaining page into the product's sign-in.
- **Tests:**
  - the report holds the page JPEGs;
  - a session run stops after two bounced pages;
  - the visual baselines are updated for `.go`.
- **0.56.1: a bounce means a sign-in.** Only a page that goes to another origin or to a sign-in path (sign-in, login,
  auth, oidc) counts towards the two-in-a-row stop. FlowSpring's `/` for an owner of one org redirects to that org's home,
  as designed. 0.56.0 counted it and stopped the run after the first page. A page that leaves by script is now reported
  with where it went once the address has changed. Before, a fast redirect was caught before it committed and was
  reported as "another page".

## D-80: the sign-in failed words, once (0.57.0, 2026-11-27)

lead-ui for lead-sitespring: suite-signin returns only a refusal reason, so each product drew its own sign-in failed
page, with different words for each reason and none for most. Peter met binding_mismatch on his phone: a sign-in started
in an app's own browser and finished in Safari.
- **`SIGN_IN_REFUSALS`** (`@forspring/ui/refusals`, no markup) holds every suite-signin refusal. It is CallbackRefusal
  at suite-signin 972c94c plus the start's rate_limited: 12 reasons.
  - Each has a title, a text and a fix, Danish first, then English.
  - Each has the status a page answers with: 429 to wait, 502 when the account did not answer, 401 to sign in again,
    403 when refused, otherwise 400.
  - The words never name a command (D-35).
  - binding_mismatch and rate_limited start from SiteSpring's texts.
- **`signInRefusal(reason, lang)`** takes any string, since a reason from a URL is untrusted. One this version does not
  know gets `SIGN_IN_REFUSAL_FALLBACK` ("Login mislykkedes" / "Sign-in failed") and reason "unknown".
- **`signInFailedPage({ lang, reason, retryHref?, detail?, ref? })`** (`@forspring/ui/pages`) is refusedPage's card:
  - the title as h1, the text, then product_refused's detail from the product's onSignIn hook, escaped;
  - the fix;
  - "Log ind igen" / "Sign in again" when the product gives its start ("Prøv igen" / "Try again" after a wait or an
    unanswered account);
  - the ref for support.
- **Tests:**
  - the reasons match suite-signin's list;
  - both languages are complete, with distinct titles;
  - no command in any text;
  - unknown and hostile reasons fall back;
  - the page with its status, detail escaping, buttons and ref.

## D-81: control-text-centre holds across platforms (0.57.0, 2026-11-27)

t21, verifying FlowSpring on a Mac, saw ui-audit fail ui's own bar summary. It was 11.1 px above the label and 10 below
at 1280 (17.1 and 16 at 380), on macOS Chromium, light and dark. The same page passes on Linux.
- **The cause:** the ink's centre sat 0.55 px from the box's. Two platforms rasterise the same font about half a pixel
  apart, and the rule allowed 0.51.
- **The fix:** it now allows the ink's centre 0.75 px from the box's (above and below up to 1.5 px apart). A label a
  whole pixel off (above and below 2 px apart) still fails.
- **Why not CSS:** `text-box-trim` could not fix it in components.css. It applies to a block container's lines, not to
  the products menu's bare text in a flex summary, and Firefox does not support it.
- **Effect:** every product's bar has the same summary, so the patch fixes the Mac run for all of them with the bump.
- **Tests:** the Mac case (11.1/10) and 1.5 px apart pass; 9/11 still fails.

## D-82: org-lists' words rule stands down where ui's picker is drawn (0.57.1, 2026-11-27)

lead-ui: `forspring-ui-check org-lists` flagged the account's src/signin/org-choice.ts:333 ("Vælg organisation") as a
hand-written picker heading. That page is ui's `orgPicker`: the words title the package's own list, and the account had to
allowlist it (tick ad5).
- **The rule:** in a file that imports `@forspring/ui` and calls `orgPicker`, `orgPickerPage`, `chooseOrgPage`, `orgList` or
  `<OrgPicker>`, the words rule does not report.
- **Still checked:** the control and class rules still read that file, so a second list drawn by hand in it is still found.
- **Still a finding:** the phrase in a file without the package's picker, including one with a local function named
  orgPicker.
- **Tests:** the account's case and React's `<OrgPicker>` pass; the phrase alone and a fake orgPicker are still found; a
  hand-drawn list beside ui's picker is still found by control.
- **For the account:** with the bump, the ad5 allowlist entry becomes unused, which the check reports, so it can go.

## D-83: a hint in a stack keeps the stack's gap (0.57.3, 2026-11-30)

lead-sitespring, fixing tick wpx: `.hint { margin: 0 }` came after `.stack > * + *` at the same specificity, so a hint that
is a block of its own in a stack (a form's lead hint, the console's device page) sat 0px under the block before it.
- **Fix:** `.stack > * + .hint` gets the stack's gap (`--rhythm-stack`).
- **Unchanged:** a field's own hint, inside `.field`, keeps the field's step (`--rhythm-help`).
- **Test:** a browser test checks both against the tokens.

## D-84: the menu's org switcher is the package's org list (0.57.4, 2026-11-30)

lead-forspring, bumping the account to 0.57.3: ui-audit's own-org-list rule (D-59) reported 120 errors on the account's
org menu. The lists were ui's own: `menuBody`'s context switcher (`details.menu-context > ul`, in the sidebar and in
the phone fold) had no `data-forspring-org-list`, so the audit counted it as drawn by the page.
- **Fix:** the switcher's `<ul>` carries `data-forspring-org-list`.
- **Unchanged:** the rule, and the one-org context (plain text, no list).
- **Test:** the html test checks the marker on the switcher.
- **Also:** micro-browser's changed-value tint test flaked under load (1 red in 3 pre-push runs): `clock.install()` lets
  fake time run with real time, so the 1.6 s clear fired before `runFor(1000)`. The test now pauses the clock; red
  proven with a real 800 ms wait before the pause, green with it.
- **Sweep (lead-brand, after the tag):** the same flaw sat in every `open({ clock })` test, so `open()` now pauses the
  clock as soon as it installs it, and only `runFor`/`pauseAt` move it. Red proven with a real 1.2 s wait after load:
  both undo-toast countdown tests failed ("10 s"/"7 s" drift, the flakes seen on 27 Nov); green with the pause. Test
  only, no release.

## D-85: forspring-ui-check overrides: a product does not style ui's components from outside (0.58.0, 2026-12-01)

lead-ui, cos GO (lead-brand agreed; fix A of the outtrue comparison, coordinator/areas/ui/outtrue-2026-12-01.md). Products
style the insides of ui's components from their own CSS: the AppSpring shell had 97 of 431 rules naming a ui class, and on
30 Nov deleting one such override broke a dry run (#1891).
- **The check.** `forspring-ui-check overrides [--allow] [--json] [--report] <path>...` over a product's `.css`. Three rules:
  `reach-in` (a ui class in a selector's non-last compound), `restyle` (the subject carries a ui class and the rule sets
  more than placement; a product's own class composed onto a ui component counts) and `important`. Placement is margin,
  inset, position, z-index, order, grid and flex placement, sizes and `display: none`.
- **No hand list.** ui's classes are read at run time from the package's own `components.css` (the copy in `dist/`).
- **Roll-out, as org-lists.** Step 1 (this release): `--report` only, counts per product (exit 0 always). Step 2: each
  product's allow file with a tick per exception. Step 3: the gate (exit 1 on a finding not allowed).
- **One allowlist.** The same `.forspring-ui-allow.json` as org-lists; each check ignores the other's rule names (org-lists
  skips `reach-in`, `restyle`, `important` entries; overrides skips `words`, `control`, `class`).
- **Parser.** A small tokenizer in `src/check/overrides.ts` (comments, strings, at-rule blocks, selector lists, `:is()`/
  `:where()`/`:not()`/`:has()`, CSS nesting); no new dependency.
- **Review (lead-ui) folded in.** (1) A page-state class ui puts on `<body>` is not a component: `BODY_CLASS`/`BODY_CLASSES`
  (`has-menu`, `nav-in-bar`; `src/body-classes.ts`, exported from `html.ts` and used by `shell()` and by the check), so
  `.has-menu .wrap { max-width }` is nothing and `.has-menu .wrap { padding }` is a restyle of `.wrap`. (2) One finding per
  selector: a selector that both reaches in and restyles is a reach-in only. (3) A `<style>` block inside a `.ts`, `.tsx`,
  `.js`, `.jsx`, `.mjs`, `.cjs` or `.html` file is read, with the host file's line numbers (`${}` interpolations are
  blanked; `.test`/`.spec`/`.d.ts` files are skipped).
- **Run it only on code that loads `@forspring/ui`'s CSS.** A product that does not (the DataSpring site) but names a class
  like ui's (`.card`, `.wrap`, `.kicker`) is read as overriding it: 5 false positives on 1 Dec.
- **A wrong path is never a pass (both checks, org-lists included).** A named path that does not exist, a run that scanned no
  file (also with `--report`), exit 64 naming the path; before, `forspring-ui-check org-lists nope-dir` and `overrides nope.css`
  scanned nothing and passed, so a product CI with a mistyped path was green for ever. An absolute path also scanned nothing
  (the cwd was joined in front of it); it now works, and a finding names the file relative to the cwd when inside it, else
  absolute. The text output ends with `scanned N files`, and `--json` has `scanned`. One shared helper, `src/check/paths.ts`.
- **Next step (2).** An allow entry matches by (file, rule), which is coarse for CSS; step 2 adds an optional `selector`
  field before the allow files are written. Step 3 is the gate.
- **Not covered.** Inline `style=""` and CSS-in-JS objects (`style.setProperty`, emotion, styled-components), a ui class
  reached through a custom property or an attribute selector. `tokens` (fix B) is separate.

## D-86: forspring-ui-check mcp-discovery (0.59.0, 2026-12-01)

Peter, via lead-forspring (30 Nov): every product tells an agent how to connect over MCP, and the metadata points there.
Six products wrote the same test six ways (PulseSpring, FlowSpring, Spring, the account CLI, DataSpring, SiteSpring), none of
which fetched the served file.
- **Rule 1:** `llms.txt` has a `## Connect over MCP` section with the MCP URL, `claude mcp add --transport http --scope user
  <name> <url>` and "Sign in with your Forspring account; your access follows your role in the org."
- **Rule 2:** the OAuth protected-resource metadata has `resource_documentation`, an absolute URL ending `/llms.txt`.
- **Why live, not static:** in all six the metadata is built in code (a function of the origin, a Python dict, a constant),
  never a static file; the `llms.txt` is a TS string, a generated and ignored file, or lives in another repo's site. The check
  fetches the metadata (path-suffixed well-known, else the bare one), follows `resource_documentation`, and reads rule 1 off
  that body: the file it checks is the one the metadata names. Node `fetch`, no browser, 10 s per request, redirects followed
  (a finding names the final URL). Not in ui-audit: that loads pages in Chromium per viewport and theme; these are a JSON and a
  text file.
- **The URL:** the metadata's `resource`, or the same with its org path segment written `<org>` (FlowSpring), with or without
  one trailing slash (DataSpring's `/api/mcp/`). Nothing looser: `/mcp` is not found inside `/mcp/o/<org>`. Only the section
  counts, not the same lines elsewhere in the file.
- **No allowlist** (two text fixes per product); **no CLI-help rule** (not one of the two). `--name` is required.
- **Test:** a local `node:http` server per test (Acme, Globex), each rule red then green, the `<org>` and trailing-slash cases,
  both well-known forms, `--llms`, the timeout, the exit codes.

## D-87: ui-audit `form-rhythm` (error) and `--crawl <depth>` (0.60.0, 2026-12-01)

SiteSpring's console booking form (`form.step`, drawn by a client script) stood with its fields flush against each
other and the Save button against the last field: ui spaces only a class-less form and `.form`, and nothing measured it.
- **Rule:** in each visible form (and fieldset): (a) stacked consecutive fields one `--rhythm-stack` apart, +-1px;
  (b) the last field to the actions one `--rhythm-stack`, +-1px; (c) a stacked label one `--rhythm-field` above its own
  control, +-1px, and nearer it than the field above; (d) the controls of one column across rows of label+control
  pairs on one left edge, +-1px. Thresholds come from `tokens/geometry.json` (field 8, stack 16), never literals.
  A finding names the form, both elements and the measured px. Severity error.
- **Measure, not guess:** the audit reads boxes, so a form spaced by its own gap passes. No blanket CSS change in ui:
  a form with a class gets ui's form rhythm only as `.form` or `.stack`.
- **Table rows:** a label beside its control (they overlap vertically) makes a table row, not a stacked field: (a) does not
  apply between such rows. Consecutive rows with nothing between them need equal gaps, +-1px; a note, a heading or
  any other box between two rows breaks the run. (d) holds as before.
- **Not measured across:** (a) and (b) apply only when nothing visible stands between the two fields, or between the last
  field and the actions. A heading or a note between them is not measured (ui's own heading margins would make false
  errors); the field-to-heading step is not measured either.
- **Left out:** inline forms (the actions beside the fields), a dialog footer (`.dialog-actions`), checkbox and radio
  controls as fields (a fieldset of them is one item).
- **`--crawl <depth>` (1 to 5):** also audit same-host `<a href>` pages up to that depth, GET only, 50 pages at most
  including the given ones. A path whose last segment matches `ACTION_SEGMENT` (sign-out, delete, approve, export, ...
  copied from `coordinator/bin/test-owner-audit`, exported once from ui) and a link with an `action` query parameter
  are never opened.
- **Test:** unit tests on boxes for all four measurements; a browser fixture shaped like the Booking form (red) beside
  green forms; ui's demo pages green at 380 and 1280, light and dark; a test pins the `ACTION_SEGMENT` source.

## D-88: the language switcher shows the current language (0.61.0, 2026-12-01)

Peter (Inbox, via cos): forspring.ai's switcher showed the OTHER language as a command ("EN" on a Danish page), which
reads as the page's own language. The product sites had the same (sitespring.app, appspring.app, www.flowspring.app,
dataspring.app).
- **The rule** (brand/marketing.md section 10): a switcher shows the language the page is in, as state, named
  "Sprog: Dansk" / "Language: English", and lists every language by its own name, the current one marked, each linked
  with hreflang.
- **The default:** `langSwitch({ lang, href })` in `@forspring/ui/suite` (self-contained, a string): a details element
  with a globe and the current code, opening to the languages with the current one marked (aria-current and a check).
- **Any site's look** (Peter: customers' sites too): `lang-switch.css` holds only the structure; every colour, font,
  radius, border, spacing and the open list come from `--lang-switch-*` properties, and with none set it takes the
  page's own colour, font and canvas. No Forspring colour or font is in it. `components.css` carries it in its layer
  and sets the properties from the tokens. Proved on a Forspring product look and a customer theme (a serif, a pill,
  its own palette), light and dark: lead-brand's areas/brand/lang-switch-0.61.0/.
- **Not a requirement** (Peter): a site may draw its own switcher. ui-audit's `lang-switch` rule (review) tests the rule
  on the rendered page: a visible link to another language whose words are that language's code or name, with nothing
  near it (its list, nav, details or group) showing the page's own language: its code or name as words (marked or
  not; "Dansk · English" shows both, as ui's demo does), or a control named for it ("Sprog: Dansk"). The fixture has a command (reported), ui's switcher, a site's own
  switcher, a sentence naming a language, a hidden link and a footer's plain link to the other language (none
  reported: a footer link is a link, not a switcher's face; ui's own shell() footer has one).
- **0.61.1:** axe's label-content-name-mismatch on the switcher (found on appspring.app's preview): its face shows "DA" but
  its name was "Sprog: Dansk", so a voice user who says "DA" could not reach it (WCAG 2.5.3, Label in Name). The name is
  now "Sprog: Dansk (DA)" / "Language: English (EN)". The fixture's switcher has it, and the lang-switch rule reads it
  the same.
- **0.61.2:** "Sprog: Dansk (DA)" still failed axe's label-content-name-mismatch on the preview: axe wants the visible
  words at the start of the name. Tried on one page: "Sprog: Dansk (DA)" fails, "DA, Sprog: Dansk" passes. The name is
  now "DA, Sprog: Dansk" / "EN, Language: English", and the lang-switch fixture's test holds axe to it.

## D-89: a narrow bar chart names every short category (0.61.3, 2026-12-01)

lead-brand, for Spring's rich answer mail: a mail chart is drawn at 360 px wide so its 12 px
labels stay at 11 px or more on a 360 px phone, and at that width chartSvg showed only every other weekday.
- **Bar labels:** a category label needs its own width plus 8 px, at least 24 and at most 40 (it was always 40). Seven
  weekdays show at 360 px; long labels still thin at 40 px a slot and are cut to their band as before. Lines are
  unchanged.
- **Test:** `test/chart-svg.test.ts` "a narrow bar chart names every short category".
- **Email template for Outlook** (the mail's readers are on Microsoft 365): `brand/templates/email.html` gains an
  `[if mso]` head block (Segoe UI for Outlook desktop, which can fall back to Times New Roman when the stack's first
  font is missing; `PixelsPerInch` 96 for scaled Windows screens) and `mso-hide: all` on the preheader, which Outlook
  desktop otherwise shows. Nothing changes for other clients.


## D-90: short date labels on a chart's axis, spaced by the points (0.61.4, 2026-12-01)

lead-brand, from a review of Spring's rich answer mail: a 13-week line chart at 360 px showed two x labels, "31. aug
2026" and "19. okt 2026".
- **Date axis labels** (`dateAxisLabels`, exported): weekly data (three or more points, each exactly 7 days after
  the last) is named by ISO week, "uge 36" / "wk 36"; dates that all share one year leave the year out, "31. aug";
  otherwise the full date as before. The `<desc>` keeps the full dates.
- **Line label spacing:** a line labels every k-th point, k the fewest steps between neighbouring points that hold a
  label plus 16 px (it divided the whole width into label slots, which gave four labels where five fit). A label
  that would come within 8 px of the one before it is skipped (a left-anchored first label reaches further right).
  The 13-week chart at 360 px now shows five labels.
- **brand/charts.md section 3:** the rule in words.
- **Tests:** ISO weeks across a year end (2026 has 53 weeks), the same-year and multi-year forms, five labels on
  the 13-week chart.

## D-91: a line's last value clear of the line; money in whole kroner from 10.000 (0.61.5, 2026-12-02)

lead-brand, from a review of Spring's rich answer mail (a weekly line chart at 360 px).
- **Last value placement:** the label ends at the last point and runs left over the line's last stretch. It went
  above or below by the previous point only, so an earlier peak or dip under its width could cross it. It now goes
  above the highest or below the lowest point of every line under its width (`lineSpan`), the side the line leaves
  free first (below when the line arrives from above), and may rise into the unit's row. A label pushed more than
  16 px off its point reads as another point's value, so it is left out; the mail's summary and table carry it.
- **Money decimals:** a money series with no `decimals` showed cents at any size ("1.234.567,89"). Now cents
  only while the series' largest value is under 10.000; above, whole units. A series' own `decimals` still wins.
  Applies to the last value, bar values and the `<desc>` range.
- **brand/charts.md section 3:** both rules in words.
- **Tests:** whole kroner above 10.000, cents below, explicit decimals kept; the label clear of the line with a
  peak two points back and after a high week; no label where the only free place is far from the point.


## D-92: an overrides allow entry may name one selector (0.62.0, 2026-12-02)

lead-ui, cos GO (A step 2 of the overrides check, D-85). An allow entry matched by (file, rule), which for CSS is coarse: allowing
one old rule in a file also allowed every new one in it, until the entry was removed.
- **Entry:** `{ file, rule, reason, tick }` plus an optional `"selector"`: the selector text as the finding prints it, compared with
  whitespace collapsed on both sides (`.a   .b` = `.a .b`; `.a>.b` is not `.a > .b`). With it the entry covers that selector in
  that file and rule only; without it, the whole file and rule, as before. For an `important` finding the selector is the rule's
  whole selector list. A selector must be a non-empty string, or the entry is a problem.
- **Unused** is still per entry: a selector entry that matches nothing is reported (a rule removed or renamed), and no longer
  hides behind another entry for the same file.
- **org-lists** rejects a `selector` on its own entries (words, control, class have no selector) with a problem, and keeps
  skipping the overrides entries, selector or not.
- **`--report`** adds an `allowed` column per file (and `counts.allowed` in `--json`): how many of the file's findings the
  allowlist covers. The raw counts stay, so the report still shows what the product has, and what is excused.
- **Next (part 2):** each product's allow file with a tick per entry, and a CI stage that runs the check, one PR per product.


## D-93: `--crawl` visits two pages at a time (0.63.0, 2026-12-02)

cos: a crawl opens many Chromium pages, and ui-audit is a heavy job. `--crawl` now visits the pages of one level two at a time
(`--crawl-parallel <n>`, 1 to 4, needs `--crawl`); with `--cookie-env` it visits one (the session's pages are paced, and two
bounces in a row stop the run). Results stay in queue order. README and usage.md tell a product to run every ui-audit, and
every `--crawl`, through its host's heavy-job wrapper.
- **Test:** a local server answers 7 pages after 400 ms and counts the pages it is answering at once: 2 by default, 1 with
  `--crawl-parallel 1`, more than 2 and at most 4 with `--crawl-parallel 4`. The serial crawl of 0.60.0 gave 1.


## D-94: ui-audit `field-shape` (warning) (0.64.0, 2026-12-02)

Item D of the outtrue comparison (coordinator/areas/ui/outtrue-2026-12-01.md), cos GO: `button-shape` (D-78) holds every button to the inventory's sizes; nothing held a field.
- **Rule:** every visible input, select and textarea that draws a box (a fill or a border) is one of ui's field sizes: height
  (--control-height, or --control-height-small; on a phone --control-touch), corner (--radius-input), border (1px), type
  (--text-content-body, or -small) and inline padding (--space-3). A textarea is held to its min-height (twice --space-16), a
  list box and a date or time field to at least the default height (Chromium draws a time field 47.8px). One finding per
  property: the element, the property, measured against expected. Severity warning, like `button-shape`.
- **Tokens, never literals:** the sizes come from `tokens/geometry.json` through `fieldScale()`; a missing token throws, naming it.
  The 1px border is the hairline `components.css` writes as a literal, as `button-shape`'s does.
- **Left out:** checkbox, radio, hidden, range, colour, file and button-type inputs, the switch, Google's button, a slot's field
  (`--rich-app` holds those), and a borderless transparent field (it draws no box).
- **Proof:** a fixture with a hand-built 36px input, a 6px-radius select and a 14px textarea is red; ui's demo pages and the
  theme preview are green at 380 and 1280, light and dark. SiteSpring's console (owner, review, platform, new) first found 96
  on its weekday time inputs (47.8px), which made the time-field rule; it has none now.

## D-95: ui-audit `customer-words` (warning); Integration is the customer's word (0.65.0, 2026-12-02)

Peter's naming rule (2026-12-01, via cos): what connects a product to an outside system is an Integration to a customer.
Spring and AppSpring check their sources; nothing checked a rendered page, whatever drew it.
- **Rule:** in what a customer reads (visible text, `aria-label`, `title`, `placeholder`, `alt`, the document's title),
  Executor and connector (any form) and Danish forbindelse (any form or compound: forbindelsen, AI-forbindelser,
  forbindelsesadresse) are reported, with the text around them. Severity warning; at most 20 per page.
- **Not read:** `code`, `kbd`, `samp`, `pre` (identifiers and commands), hidden elements, and an element marked
  `data-third-party-words`, whose words are another product's own labels (claude.ai's "Add custom connector").
- **ui's own pages:** `connectPage()` marks Claude's labels `data-third-party-words`, and its Danish no longer says
  "forbindelsen": "du kan altid fjerne adgangen igen", "tilføjer en ejer adressen under". (The hub's
  agent-connect-plan.md section 2 had the old words.)
- **brand/voice.md section 6:** the word table (Integration, AI-assistenter, MCP-adresse, "Tjek, at du er online").
- **Test:** a fixture with the words in text, a name and a placeholder (reported), and in code, a marked third-party
  label, hidden text and a script (not reported).

## D-96: forspring-ui-check tokens (0.66.0, 2026-12-02)

lead-ui, cos GO (fix B of the outtrue comparison, coordinator/areas/ui/outtrue-2026-12-01.md: outtrue's known-tokens and part of
no-raw-values / semantic-tokens-only). A `var(--name)` that nothing defines renders nothing, and `var(--x, 4px)` hides the typo;
a colour written by hand stops following the theme and dark mode. ui-audit sees the rendered result, not the source.
- **The check.** `forspring-ui-check tokens [--allow] [--json] [--report] <path>...`, built on overrides' tokenizer, file walker,
  `<style>`-block reading, paths.ts (exit 64 on a missing path or no file scanned), `--report`, `--json` and the allow file.
- **`unknown-var`.** Defined means: declared in ui's own CSS (read from the package at run time: every css file beside the check,
  tokens, theme, components and its parts), or declared in any scanned file (`--name:`, `@property`, and in a host file a quoted
  key or `setProperty("--name")`). A fallback does not excuse it; the finding says it has one. One per file and name.
- **`raw-colour`.** Hex, `rgb()`/`hsl()`/`hwb()`/`oklch()`/`oklab()`/`lab()`/`lch()` with a number of its own, `color()`, and on a
  colour-bearing property a named colour. Not findings: a custom property's value, `transparent`/`currentColor`/the keywords,
  anything in `url()` or a string, colours made only of `var()`s (relative colours, `rgb(var(--x) / 50%)`, `color-mix` of
  vars). A literal inside a var() fallback is one (the weakest). One per file, selector and property.
- **Allow entries** `{ file, rule, reason, tick, selector? }`: for `unknown-var` the `selector` is the var name, for `raw-colour`
  the rule's selector (whitespace collapsed). org-lists and overrides skip the tokens rule names, and tokens skips theirs.
- **Counts, 2 Dec, each product's origin/main, its own sources:** AppSpring shell 3 unknown-var + 3 raw-colour, DataSpring 0 + 1,
  SiteSpring 0 + 5, account, PulseSpring, Spring and FlowSpring 0 + 0 (coordinator/areas/ui/tokens-counts-2026-12-02.md, with the
  hand check of all 12: 1 false positive by scope, a test helper under src/; 1 minor, a fallback literal of an existing token; 1 benign, a print rule).
- **ui's own CSS** (`css/`, `dist/`, `demo/`): demo and the generated token files 0; 28 explained findings in components.css,
  lang-switch.css and google-button.css (script-set `--_hold`, the switcher's input properties with fallbacks by design, Google's
  fixed button colours). ui's own CSS is not a product's: it is not scanned in CI.
- **Not covered.** `@keyframes`, `@font-face`, inline `style=""`, CSS-in-JS objects, a colour held in a string constant or a var
  set only in a file outside the scan. Roll-out as overrides: report counts (this), then each product's allow file with ticks and
  a CI stage.

## D-97: ui-audit `grid-orphan` (review) (0.67.0, 2026-12-02)

lead-brand, cos OK (1 Dec): sitespring.app showed seven cards in three columns, the seventh alone on its row, where it reads as
left over (the site went to six). No rule saw it.
- **Rule:** a rendered grid (`display: grid` or `inline-grid`) of three or more column tracks, with two or more rows of items,
  whose last row holds one item. Items are the grid's rendered, in-flow children; a row is the items whose tops are within 2 px.
  Severity review: an odd count can be meant.
- **Not a finding:** a last item wider than 1.5 times the first (it spans the row: a choice), two columns, one row, a hidden
  grid. Flex rows that wrap are not read (a wrapping row of chips ends short by design).
- **Test:** seven items in three columns reported; six, a spanning seventh, two columns, one row and a hidden grid not.

## D-98: chartSvg: a small dip under zero, and one last value with several series (0.67.0, 2026-12-02)

lead-forspring, from a customer's weekly mail chart at 360 px (four series, the largest about a million a week, the smallest
with one week at -6.358).
- **Axis:** one small negative value moved the axis down a whole step (0 to -500.000 with a 500.000 step). Now a dip under zero of
  at most 5 % of the top keeps 0 as the lowest tick, and the plot runs a short stub under it to the dip; no tick, no label.
  A larger negative part gets its own ticks as before.
- **Last value:** every series could carry its last value, so a second label (a small series near the zero line) stood at the
  same edge and read as the first series'. Now only the first series carries it (a product orders the largest first: Spring
  does); the legend names the others, the table beside the chart has every value.
- **brand/charts.md section 3:** both rules in words.
- **Tests:** a four-series chart with a -6.358 week keeps 0 as the lowest tick and one label; a -300.000 week still gets
  negative ticks.

## D-99: ui-audit `palette` is per theme; `--palette-error` (0.68.0, 2026-12-02)

lead-ui, cos GO (C step 1 of the outtrue comparison, coordinator/areas/ui/outtrue-2026-12-01.md: rules #10 semantic-tokens-only and #14
no-theme-overrides). ui-audit built ONE palette from both themes, and a rendered colour within 2 per channel of ANY token passed:
a light-only colour on a dark page passed if its contrast held.
- **Per theme.** `palettes()` returns the token colours of each theme: the hex values of tokens/*.json under a `light` or `dark` key
  (a value under neither counts for both), the product accent of that theme, and the role and derived expressions of components.css
  (links, hover, notice tints, shadows, every `color-mix()` and `light-dark()`) resolved in that theme. `findings(obs, sc, width, theme)`
  checks a page's colours against its own theme's palette; the 2 per channel tolerance and any alpha are unchanged. `palette()` stays
  as both themes' colours together, and `findings()` with no theme (or a scale with no `palettes`) behaves as before, for callers
  that did not pass one (canonify's bench).
- **The finding names the theme:** "a token colour of the dark theme (any alpha)".
- **`--palette-error`:** palette findings are errors (they stay warnings without it): the per-product switch, to turn on when the
  product's pages are clean.
- **Size of the change:** light 59 and dark 60 distinct token colours, 57 and 58 of them in one theme only (118 together): a page
  could draw about twice as many colours as either theme allows.
- **Counts, report-only, before and after** (coordinator/areas/ui/palette-counts-2026-12-02.md): ui's demo, every product look
  (the existing audit tests), 0 findings before and after; SiteSpring's sign-in, console, device and consent pages 0 and 0;
  PulseSpring's three preview pages 0 and 0; the account's sign-in pages 0 and 0. DataSpring and Spring were not run (no
  ui-audit script in either repo).
- **Tests:** unit tests on the rule's decisions (test/palette-theme.test.ts, in `test:ci`) and a rendered fixture
  (test/fixtures/palette-theme.html, in the browser suite): a light-only colour is a finding in dark and none in light, each theme's own
  colour none, the flag turns them into errors.

## D-100: ui-audit `ai-slop` (warning), English and Danish (0.69.0, 2026-12-02)

Peter (2 Dec): an "AI slop lint", in English and Danish, for SiteSpring and every product. lead-brand checked the maintained
linters (Vale 3.29 with vale-ai-tells, textlint and slopless, LanguageTool, proselint, write-good, alex, retext): none has Danish
slop rules, and the good English lists are Vale packages. cos chose a ui-audit rule with our own lists, so every product and
SiteSpring's page audit get it, with no second engine.
- **Rule:** each visible block of text (paragraph, list item, heading, cell, quote, caption, summary, label, button) that holds no
  such block, read in its language (the nearest `lang`; Danish for `da`, English otherwise), against `src/audit/slop.ts`:
  contrast by negation ("X, not Y", "ikke X, men Y", "Det handler ikke om X. Det handler om Y", "no X, no Y"), an em dash or a
  spaced en dash, openers ("In today's … world", "I dagens digitale verden"), flourishes and hedges, Danish "selve", closers and
  a short word list per language. Each finding names the phrase, the pattern and the fix. Severity warning; at most 5 per block
  and 30 per page.
- **Not read:** code, `kbd`, `samp`, `pre`, hidden elements, `data-third-party-words`, and an element marked `data-slop-ok` (a
  quote, a name, a deliberate line).
- **Source:** several English patterns are ported from vale-ai-tells (MIT, (c) Tony Burns), narrowed to product pages; the
  Danish ones are ours. brand/voice.md section 3 lists them with examples.
- **Tests:** each pattern finds its phrase and leaves plain sentences near it alone (45 cases, both languages); the fixture
  reports Danish and English slop by block language and not plain copy, code, a marked quote or hidden text.

## D-101: a last value closer to its point; customer-words reads past "i forbindelse med" (0.69.0, 2026-12-02)

- **chartSvg:** D-91 left a last value out when it would sit more than 16 px off its point. A customer's weekly chart (four
  series, ui 0.67.0) still drew it 16 px up, over the peak two weeks back, where it read as the peak's value. Now 10 px (a
  plain place is 3 to 7 px). Test: that shape draws no last value.
- **customer-words (D-95):** the Danish idiom "i forbindelse med" ("in connection with") is not the thing an Integration is;
  it is common in legal text (a data processing agreement had 7 of them). It is no longer reported. Test: the fixture's
  "i forbindelse med leveringen" is not reported.

## D-102: tokens check: function words are not colours; a help string defines no var (0.70.0, 2026-12-02)

lead-brand's review of the tokens check (D-96), two nits, plus the README's "New in" order.
- **Nit 1, raw-colour:** a CSS function word was read as a named colour: `tan` in `calc(tan(45deg) * 1px)` on `color` was the colour tan.
  Now a word directly followed by `(` is a function, and a word inside a maths function (`calc`, `min`, `max`, `clamp`,
  the trig functions, `pow`, `sqrt`, `hypot`, `log`, `exp`, `abs`, `sign`, `mod`, `rem`, `round`) is never a named colour. The colour `tan`
  elsewhere on a colour property still is one.
- **Nit 2, unknown-var:** `declaredInHost` took any `--flag:` in a host file (`.ts`, `.tsx`, `.js`, `.html`) as a definition, so
  a CLI's help string ("use --flag: value") widened the known set. A host file now defines a var only by a declaration in a
  `<style>` block or a style attribute, `@property`, a quoted key (`"--x":`) or `setProperty("--x")`. This also reads
  `@property` inside a `<style>` block in a host file, which it missed before.
- **README:** the "New in" list is in strict descending version order; no wording changed.
- **Test:** red first on three Acme fixtures (named-vs-function.css, help.ts with uses-flag.css, defs-host.ts with uses-host.css).

## D-103: `@forspring/ui/slop`, the ai-slop rule on its own (0.71.0, 2026-12-02)

lead-sitespring: SiteSpring's site audit does not run ui-audit (its own SEO and AEO checks and axe run in a container), so a
ui bump alone shows no ai-slop on a customer's site. It reads each built page's text blocks in the Worker (HTMLRewriter, no
browser) and needs the rule itself.
- **Export:** `@forspring/ui/slop` is `dist/audit/slop.js` (`findSlop`, `SLOP_RULES`, the `SlopRule`, `SlopHit` and `SlopLang`
  types). It imports nothing, so it runs in a Worker; ui-audit uses the same file.
- **The blocks to read** (as ui-audit does, D-100): visible `p`, `li`, `h1` to `h6`, `td`, `th`, `blockquote`, `figcaption`,
  `caption`, `dd`, `dt`, `summary`, `label`, `button` and `legend` that hold no such block; text inside code, `kbd`, `samp`,
  `pre`, `script`, `style`, `template`, `noscript`, `[data-third-party-words]` and `[data-slop-ok]` left out; the language is
  the nearest `lang`; whitespace collapsed, at most 2,000 characters; `findSlop(text, lang, 5)`, at most 30 per page.
- **Test:** the export points at the built file, the file imports nothing, and importing it finds a Danish pattern.

## D-104: ai-slop's fix in the block's language (0.72.0, 2026-12-02)

cos: on a Danish page the dash rules' fix read in English ("a full stop, comma, colon or parentheses ..."). The Danish rules
had Danish fixes and the English rules run only on English blocks; the two dash rules run on both and had one English text.
- **Fix per language:** a rule of any language carries its fix in each (`fix: { en, da }`); `findSlop` gives each hit the fix
  in the block's language. A one-language rule keeps one text. `SlopHit.fix` is still a string.
- **Type change:** `SlopRule.fix` is `string | Record<SlopLang, string>`. A consumer that reads `SLOP_RULES[i].fix` directly
  (rather than a hit's) handles both; `findSlop` callers change nothing.
- **Test:** every hit on a Danish block has a Danish fix; every any-language rule has both.

## D-105: ai-slop and customer-words read a closed `<details>` (0.73.0, 2026-12-02)

A count check against SiteSpring's `audit slop` (which reads built HTML in a Worker, D-103) found a phrase ui-audit missed: an
FAQ answer in a closed `<details>`. The browser reports its content as not visible, so both text rules skipped it; a reader
reads it once opened.
- **Readable:** a block or text is read when it is rendered, or when it sits in a closed `<details>` that is itself rendered.
  Hidden text elsewhere (`display: none`, `hidden`) is still not read. `ai-slop` and `customer-words` share the test.
- **Counting, for anyone comparing:** ui-audit collapses identical findings (same rule, selector and phrase) on one page, so
  twelve spaced dashes in paragraphs that share a selector show as fewer. SiteSpring's `audit slop` counts each occurrence;
  quote that number.
- **Tests:** the ai-slop and customer-words fixtures each have an FAQ answer in a closed `<details>`, reported.


## D-106: ui-audit `label-in-name` (warning), WCAG 2.5.3 Label in Name (0.74.0, 2026-12-02)

cos order, with lead-brand's notes. A person who drives a page by voice says the words on a control ("click DA"); the control must
answer to them. D-88 met this once, by hand, on the language switcher; axe's own rule for it is experimental and off in our run
(audit.ts), so no rule held every control to it. This rule also covers lead-brand's parked idea that a lang-switch name starts
with its code.
- **Controls:** `button`, `a[href]`, `summary`, `input[type=button|submit|reset]`, and an element with the role button, link, tab,
  menuitem, menuitemcheckbox, menuitemradio, option, switch, checkbox or radio. Not a `select`, a text field or a combobox button
  (a shadcn Select trigger; their words are a value), not a hidden, `aria-hidden` or `inert` one.
- **Visible text** is the rendered text (`innerText`, an input's value) without `aria-hidden` subtrees and screen-reader-only
  spans (`.visually-hidden`, `.sr-only`, or one pixel and clipped), whitespace collapsed. They are not words a person sees. A text
  with no letter or digit, or one character ("x", "...", "i" in a circle), is an icon and is not read; a control with no visible
  words is skipped, its name can be anything.
- **Name** is Chromium's computed accessible name, read over CDP (`DOM.querySelector` and `Accessibility.getPartialAXTree` on
  each marked control). The audit does not compute a name itself. A control the tree leaves out is not judged.
- **Comparison** (`labelInName()`): lower case, whitespace collapsed, punctuation and symbols trimmed at the edges, whole words
  ("DA" is not in "Sprog: Dansk"). A space after a dot, slash, underscore, at-sign or hyphen is dropped from both: a `<wbr>`
  in an address ("bager-holmen.<wbr>example") is a space in Chromium's name and none in the text.
- **Two findings, one rule, one per control:** the name does not contain the visible text (the WCAG failure); the name contains it
  but does not start with it (stricter; what axe wanted of the language switcher in D-88). Both are warnings.
- **Not axe's rule:** on the fixture axe's `label-content-name-mismatch` reports the same four controls, and also a `hidden` one
  that ours skips, and calls the icon button "incomplete"; ours has the whole-word and start checks, the skip list and one
  note per control.
- **Only hidden parts:** if nothing but `aria-hidden` or sr-only parts shows words, the control has no visible words and is skipped
  (a switch's "Til"/"Fra", the language switcher's code "EN" in an `aria-hidden` span). A switch's name must not change with its
  state (the state is `aria-checked`), and an `aria-hidden` monogram is decoration; the rule follows the markup, so the helpers stay.
- **Helpers** (lead-brand's list), each result:
  - `bar()` brand link: the default name is the shown words and passes. A `homeLabel` that does not start with them ("Til forsiden")
    was a failure and now follows them ("SiteSpring, Til forsiden"); one that does start with them is used as given. Words shown
    unchanged; the accessible name of such a link changes: a product that sets `homeLabel` and tests the brand link by its exact name sees
    that name change at its bump (a substring match does not). This is the one helper change. Test in `test/html.test.ts`.
  - The bar's org switcher summary ("Bager Holmen ApS" + sr-only ", skift organisation"), the user menu summary ("MK" + sr-only
    name) and the `.go` links (the glyph is CSS `::after`, not text): pass.
  - `langSwitch()`: its code is an `aria-hidden` span, so the rule skips it (no visible words); its name starts with the code by construction
    ("EN, ...", D-88 and `test/fixtures/lang-switch.html`). A visible code with a name that starts with it passes (`button#lang-ok`).
  - `switchButton()` and `orgMark()` (an `aria-hidden` monogram next to the name): pass with no change.
- **Test:** red first on Acme fixtures (DA / "Sprog: Dansk", "Sprog: Dansk (DA)", "DA, Sprog: Dansk", an icon button with an
  `aria-label`, a select, a link whose name is its text, "Save" / "Submit form"), plus a hidden and an `aria-hidden` control, a
  role=tab, a combobox button, a text input, `&hellip;`, a one-letter icon, an `aria-hidden` monogram, an sr-only span, a switch with only an
  `aria-hidden` state word, and a `<wbr>` address; one mutation per behaviour.

## D-107: Danish "Brugere", not "Folk"; customer-words warns on "folk" as a label (0.75.0, 2026-12-02)

Peter (2 Dec, on the account's org menu): "Folk" does not work in a Danish UI. The people in an organisation are "Brugere",
as in Google Workspace, Microsoft 365 and e-conomic; "Medlemmer" (Slack's word) clashes with our access level medlem.
- **brand/voice.md section 6:** the word table has people -> brugere (one of them a bruger); the access levels stay ejer,
  administrator, medlem, læser.
- **ui's own words:** the bar's link to the account's people page says "Administrer brugere i <org>" (was "Administrer folk i");
  the demo's table and account page say "Brugere og produkter". English is unchanged ("Manage people in <org>").
- **customer-words:** on a Danish element, "folk" (folk, folket, folks) in a label is reported: a link, button, summary,
  heading, tab, menu item, legend, table head or caption, an `aria-label` or `title` of up to 60 characters, and the document
  title. Running text is a sentence and is left to a person ("invitere folk" still reads as Danish; the product owners change
  it with the label).
- **brand/voice.md section 6** also says "SpringML elements", never "ViewSpec" (the old Canonify-era name), in what Peter or
  a customer reads (cos, 2 Dec).
- **Test:** the customer-words fixture's "Folk" nav link is reported; "invitere folk" in a paragraph is not.

## D-108: UI basics: `check-shape`, `row-action-centre`, `control-padding` (warnings) (0.76.0, 2026-12-02)

Peter, on the Salg app (2 Dec): a next-step box drawn 16 x 44 px, a header button crowded in its band, and a 44 px segment with
8 px sides. Cause (lead-ui): the app's own kit set a height on its buttons but not a min-height, so ui's base 44 px won. The fix
is lead-ui's (D-109); these rules make each shape measurable on every page, the first entries of the UI basics plan
(coordinator/areas/brand/ui-system-plan-2026-12-02.md).
- **check-shape:** a checkbox or radio, or a box that draws like one (empty, 8 to 32 px wide, bordered on four sides, or by an
  inset ring `box-shadow: inset 0 0 0 1.5px`, or an outline), is square: an aspect of 0.8 to 1.25. A switch is a track and is
  left out.
- **row-action-centre:** an action in a band (the nearest ancestor, up to 4 levels, with its own fill or a top or bottom rule,
  that holds a heading or is a header or toolbar, and is one row: at most 96 px and 2.5 times the action's height) has the
  same space above and below it within 2 px, each at least --space-2 (8 px). A kit's 30 px button in a 51 px band (10.5 each)
  passes; ui's 44 px button in it (3.5 each) is the crowding.
- **control-padding:** a pressable one-line control with words (a button, tab, radio segment; not a tag, which labels, and not
  an icon button's glyph): the space above and below its text is at least half its side padding, and its side padding at least
  three quarters of that space. A 44 px segment with 8 px sides reads as a narrow pill.
- **Proof:** lead-ui's offline repro of the Salg page (coordinator/areas/ui/salg-states/repro): with ui's base, all three rules
  report the faults (the box 16x44, the header button 3.5/3.5, the segments 15/8); the kit alone, none. ui's demo and fixtures:
  none. Fixture `test/fixtures/ui-basics.html` (named `basics.html` in 0.76.0 by mistake, see D-110) holds each fault's shape and its fixed shape.


## D-109: a button's box is ui's only on a class-less button and on ui's own classes (0.77.0, 2026-12-02)

Salg's CRM (an AppSpring region frame, which injects ui's components.css): its own classed buttons drew 44px tall. `forspring.base` gave
every `button` `min-height: var(--control-height)`, padding and a border, and a product's classed button that sets a `height` but no
`min-height` met a 44px floor: a 16x16 tick box was 16x44, a 26px segment 44px, a 30px header button 44px, a pill 44px. The phone's touch floor
(`:is(button, .button):not(.switch, .gsi)`, 560px and under) did the same. Measured offline, the kit page with ui's sheets against the kit alone
(coordinator/areas/ui/salg-states/repro).
- **The rule, as D-87 does for forms:** the box (min-height, padding, border; at 560px and under also the touch floor) is for
  `button:is(:not([class]), <ui's classes>)`. A product's own classed button keeps the box its CSS gives it, with ui's typography, cursor,
  radius, primary look and focus ring (those are not geometry).
- **The list** is every class ui puts on a `<button>`: small, ghost, wide, danger, warning, success, critical, icon-only, switch, gsi,
  connect-copy, org-picker-row, tag-remove, tooltip-trigger, strip-action. It is not by hand: `test/button-geometry.test.ts` fails when a button in the
  built demo carries a class that is not in the list (or the list holds one ui never draws), and when the base layer's and the phone's lists differ.
- **Proof:** the Salg repro with this sheet: the tick box 16x16, the segment 26, the header button 30, at 1280 and 380, light and dark, the
  same as the kit alone. `test/fixtures/button-geometry.html` (an Acme kit next to ui's buttons) is red before (the tick box was 16x44) and green after, at both
  widths. ui's demo, the button inventory and the visual baselines do not move: every button there is class-less or a ui class.
- **What it can change:** a product's own classed button that relied on ui's 44px. On the product pages reachable offline (SiteSpring's harness: 6
  pages and 38 buttons; PulseSpring's 3 previews; the account's 3 sign-in pages) none changes size at 1280 or 380: every button there is a ui class,
  or is class-less. SiteSpring's one author-classed button, `button#toggle-revoked.link`, keeps its size. Measured with ui's sheet swapped between
  origin/main and this branch, so only this change differs. A product with a classed button that wants the touch floor on a phone sets it
  (ui-audit's target-size and button-shape report one that does not).
- **Not changed:** the region frame sheet in AppSpring.

## D-110: `--basics-error`, and `@forspring/ui/basics-measures` (0.78.0, 2026-12-02)

cos: the UI basics checks (D-108) must stop the next app in its own CI, not only report in ui's. Warnings do not fail CI, most
apps pin an older ui, and AppSpring, where the Salg faults were (Region code), runs no ui-audit at all.
- **`--basics-error`:** ui-audit makes check-shape, row-action-centre, control-padding and line-clip errors, as `--palette-error` does for
  palette. A product turns it on once its pages are clean; never with findings suppressed (cos: each finding a tick, fixed
  first). Owners filed the bump and the flag as ticks (account, Spring, PulseSpring: forspring ywj; SiteSpring: hub 6xf;
  DataSpring; FlowSpring 66w).
- **`@forspring/ui/basics-measures`:** the three checks as plain DOM functions, `checkShape(root)`, `rowActionCentre(root,
  minGap = 8)`, `controlPadding(root)`, `lineClip(root)` and `basicsMeasures(root)` (all four), each returning `BasicsFinding[]` ({ rule,
  selector, message, expected, note, rect }). They import nothing and use only the DOM and getComputedStyle, so a product
  bundles them into its own frame: AppSpring's region check at catalog.apply (lead-appspring), whose done is a re-apply of the
  Salg kit as it was refused, and passing once fixed.
- **One rule set:** ui-audit runs the same functions in the page (each is self-contained, sent as source); the inline copy in
  the page collector is gone.
- **Tests:** the fixture's eight findings become errors with the flag and the run is not ok; the export points at the built
  file, which imports nothing and exposes the four functions.
- **A fourth check, `line-clip`** (cos, from the Salg kit's own render): a box that clips its text (overflow hidden or clip, or
  a line clamp) shows whole lines only. overflow clips at the padding box, so a 2-line clamp with 10 px of bottom padding showed
  59 % of line 3 under a card title's divider. Read from the text's own line boxes: a line crossing the clip edge with 15 to
  85 % inside is a finding. `clip` (D-42, an error) stays for text cut with no ellipsis or clamp; this is the deliberate cut
  landing mid-line, and it has the same flag as the other three (`lineClip()` in basics-measures, in `basicsMeasures()`).
- **A correction:** 0.76.0 wrote its fixture over `test/fixtures/basics.html`, D-42's page (the org switcher and a back link
  over a section), so D-42's test ran on the wrong page since. D-42's page is back as it was; the UI basics fixture is
  `test/fixtures/ui-basics.html`.
- **A flaky test:** micro-browser's touch drag-select test (two CDP touch drags, 1.4 s alone) timed out at the default 5 s on
  a loaded host in a pre-push hook; it now has 30 s, as the audit tests.


## D-111: a field's box, a section's margin and the .go link are ui's only on class-less elements and ui's own classes (0.79.0, 2026-12-02)

cos reviewed the Salg after-shots (0.77.0): the button boxes were right, but ui's other bare-element rules still reached the kit: a ~48px band under
the toolbar at 1280 and 380, and the search input's text 10px to the right. A full element diff, with the kit alone as the reference (212 elements, 1280 and 380, light and
dark), found every cause; they are in the same family as D-109.
- **Section (components.css 86, 1449):** `section { margin-top: var(--rhythm-section) }` gave each `section.pl-lane` 48px, and `* ~ section` too. Now
  `section` is `:is(section):where(:not([class]), .approval, .card, .connect, .dialog, .dialog-page, .toast-region)`: the classes ui draws on a section, and `.card`, which a product's own section wears (SiteSpring's
  device and OAuth pages lost 48 to 24px without it).
- **Field (145, 159, 170 to 196, phone floor):** `min-height`, `padding` and `border` of `input`, `select`, `textarea`, a textarea's `min-height`, a select's `padding-inline-end` and the phone's
  `min-height: var(--control-touch)` are now `:is(input, select, textarea):where(:not([class]), .small)`. The list is the one class ui puts on a field, kept by
  `test/field-geometry.test.ts`. Type, radius, colour and the focus ring stay for every field. The scope adds no specificity, so the select and list-box rules that follow still win.
- **`.go` (1499):** `a.go` only: ui draws it on a link, and the Salg kit has a `button.pl-act.go` that took ui's 24px floor and its chevron. The kit's class name is ui's own, so scoping cannot separate them
  beyond the element; the kit renames it (`pl-go`).
- **Proof:** `test/fixtures/field-geometry.html` (an Acme kit next to ui's elements) at 1280 and 380: red before (the lane had `48px`), green after. The Salg repro, every element at 1280 and 380, light and dark, against the kit alone:
  68 elements differed at 380 with 0.77.0 (the 1280 count was not taken before); now 7 at 380 and 13 at 1280, and every one of them is a class-less element
  inside the kit's own classed container, below.
- **What still differs, and why it is not this rule:** the kit's `h1` ("Pipeline"), its five `h2` lane heads, and its search `input`: all class-less elements inside the kit's own classed container.
  - **Headings:** ui's `h1`/`h2`/`h3` set `line-height` through the `font` shorthand, already as a unitless ratio per step (`--leading-content-h1` 1.05, h2 1.15, h3 1.3), so the
    Salg h1 is 15.75px (15 x 1.05) and an h2 lane head 15.5px (13.5 x 1.15). The kit sets size and weight only and inherits its own body leading, 1.45: 21.75 and 19.6px
    alone. So the gap is not a fixed length; it is that ui sets a heading line-height at all. Removing it would make every ui heading inherit the body's 1.55 and move
    ui's own heading pixels (an h1 of 40px from 42 to 62px), so it is not done here. The display family also differs (ui's `--font-display`), so an h2 is 1 to 3px wider.
  - **Search input:** `.ax-search input` clears border and background, not padding: ui's class-less field box applies, 12px against the browser's 2px, 44px tall.
  - A rule keyed on the element's own class cannot tell these from ui's own class-less headings and fields.
  - **Headings in the products** (every h1, h2, h3 on the pages below, at 1280): SiteSpring harness 36 (2 h1, 24 h2, 10 h3), PulseSpring previews 3, account sign-in 3. None carries a class,
    and every one takes ui's ratio (1.05, 1.15, 1.3). Scoping the heading rules to class-less would change none of them today.
- **Class-less elements inside a region kit (the Salg kit's h1/h2 and its search input):** solved by the planned data-kit guard, not by this release. AppSpring marks the frame root `data-kit`, ui's
  base rules get `:where(:not([data-kit] *))`, and lead-brand's kitLeak check audits it. The numbers above (line-height 15.75 and 15.5px against 21.75 and 19.6px; the input's 12px padding
  against 2px and 44px tall) are what that guard has to remove. The region inventory (coordinator/areas/ui/salg-states/kit-inventory.md) counts what relies on ui's base look today: the Salg kit in 10 of 11 files
  (4 outright, 6 partly) and the two fixtures CALENDAR and BOARD.
- **One kit item:** rename `button.pl-act.go` (`pl-go`), above.
- **What it can change:** a product's own classed section, field or `.go` button that relied on ui's rhythm or box. On the pages reachable offline (SiteSpring's harness: 6 pages and 84 sections, fields and links; PulseSpring's 3 previews: none; the account's 3 sign-in pages: 1
  field and 1 link) none changes size or margin at 1280 or 380, ui's sheet swapped between origin/main and this branch. `dist/demo` is byte-identical.


## D-112: the data-kit guard: a class-less element inside a region kit takes no ui base style (0.80.0, 2026-12-02)

The Salg after-shots (0.77.0, then D-109 and D-111) showed ui's bare-element base rules reaching an author's own kit: its class-less h1, h2 and search input took ui's type and box, and every
such gap needed a rule scoped one tag at a time. cos approved the general guard: AppSpring marks the region frame's root `data-kit`, and ui's base rules do not reach a class-less element inside it.
- **The guard:** every selector part in `forspring.base` that targets a bare element, including the `*` box-sizing reset (`*:where(...)`, `*:where(...)::before`, `*:where(...)::after`: the guard before the pseudo-element), ends in
  `:where(:not([data-kit] *), [class])`: the headings, p, b and strong, section, a, label, button, input, select, textarea, fieldset, legend, table, th, td, tr, main. It adds no specificity, so with no `data-kit` root nothing in the cascade moves. Not guarded: the token scopes (`:root`, `[data-product]`, `[data-theme]`), `html` and `body`
  (the type, colour and box-sizing a kit still inherits; they get their own `html, body { box-sizing }` line), the focus ring, rules whose subject is a ui class, and, by name, the reduced-motion rule (`*, *::before, *::after { transition: none !important; ... }` inside `@media (prefers-reduced-motion: reduce)`): it respects the user's
  motion setting and must reach a kit's elements too. The Salg kit sets its own `* { box-sizing: border-box }`, so guarding ui's reset leaves its diff at 0.
- **Why `[class]` and not the bare `:not([data-kit] *)`:** an element with a class keeps ui's base inside a kit. That is ui's own markup in a kit (the region kit's `ui.*` helpers, CALENDAR's `button ghost`,
  `section card`, `p muted`) and, unavoidably, the author's own classed elements: ui cannot tell a kit class from a ui class by name. For the author's classed elements the box was already scoped (D-109, D-111); their primary look, type and colour from base still apply (the look
  question lead-brand holds). Without `[class]`, `button.ghost` in a kit would lose its font, cursor and radius.
- **The gap, stated plainly:** an AUTHOR's own classed element inside a kit (`.ax-btn`, or a classed `<h2 class="x">`) still gets base's look (typography and colour, radius, background); its box is scoped by D-109 and D-111. Only class-less elements are stripped.
  ui cannot tell a kit class from a ui class by name. What the author's classed elements should take from base is lead-brand's open "look" question, and the kitLeak check must use the same rule (class-less only).
- **Components layer:** ui's classes are untouched, but the bare-element rules in it that name no ui class carry the same guard, by the same transform: `code`, `footer`, `footer a`, `main`, `td`, `th`, `th[aria-sort]`, `input[type="file"]` and its
  `::file-selector-button` (the guard sits before the pseudo-element), `button:has(> .icon)` and `button:has(> .spinner)`, `:is(button, .button):disabled`, `tr:has(td.select input:checked) td`, and the phone's touch floor for class-less buttons and fields (the Salg diff caught the
  field one: 44px at 380). `@keyframes` selectors and rules under a ui class (`.switcher a`) are not elements and are left as they are.
- **Test:** `test/data-kit.test.ts` parses the built `dist/components.css`: every bare-element selector part in `forspring.base` ends in the guard, the unguarded base parts are exactly the exempt list, the `*` reset is guarded and the only unguarded `*` rules are the reduced-motion ones (an allow-list by name), the guard is a `:where()`, and the components layer has no unguarded bare-element part
  (a part whose subject is a bare element and that names no ui class; the allow-list is empty). A new bare-element rule without the guard fails.
- **kitLeak, run on the guarded repro** (every class-less element inside `[data-kit]`, every ui style rule of `forspring.base` and `forspring.components`, every `@media` whatever the viewport): the 0.79.0 sheet reaches 6 of the 48 class-less elements through 8 distinct ui rules (the `*` reset, h1 to h3, h1, h2,
  `b`, the field type, the field box, and the components layer's phone touch floor on `input#ax-q`); this branch reaches 0, bar the reduced-motion rule, which is allowed by name.
- **Proof:** (a) `test/fixtures/data-kit.html` (`<html data-kit>`, class-less h1, h2, p, section, input, button, table, td, a, label beside ui-classed elements), red before (the class-less h1 took ui's margin and weight) and green after:
  the class-less ones equal the same markup with no ui stylesheet (margins in em, padding, min-height, border, display, weight, background, radius, collapse, decoration), the classed ones keep ui (ghost 44px, small field 32px, card margin, `a.go` 24px), and the same markup without `data-kit` takes ui's base. Five mutants die (a rule loses its
  guard, the guard loses `[class]`, the button box loses its guard, a new unguarded rule, the guard as `:is()`).
  (b) The Salg repro with `data-kit` on its root, every element (212) against the kit alone at 1280 and 380, light and dark: **0 differences** (before D-112, with D-111: 13 at 1280 and 7 at 380: the h1, five h2 and the search input). (c) `dist/demo` is byte-identical, the visual baselines do not move: no page of ui or a product has a `data-kit` root.
- **What changes for lead-appspring:** nothing until the region frame marks its root `data-kit`. Then, for the region code in the inventory (coordinator/areas/ui/salg-states/kit-inventory.md), a class-less element in a kit stops looking like ui: the Salg kit's class-less `p` and `section` (its `_record` files and `sales_home`, no rule of their own; its h1, h2, b and input have rules, and their gaps are the ones measured above) and the two repo fixtures CALENDAR (class-less `a`, `h2`: ui's link colour and heading type go) and BOARD (`h2`, `h3`). The fixtures' classed elements (`button ghost`, `section card`, `p muted`) keep ui. Probe modules in the region browser tests that create a class-less `button`, `p` or `input` will lose the base look; none asserts it.

## D-113: ui-audit `kit-leak`, the check for D-112's guard (0.81.0, 2026-12-02)

D-112 stops ui's element rules at an app's own kit (`[data-kit]`, as AppSpring marks a region frame). This check keeps it so:
a new element rule in ui without the guard, or a product's own sheet in ui's layers, shows at once.
- **Rule:** a style rule in the `forspring.base` or `forspring.components` layer (through @media and @supports, whatever the
  viewport) that matches a class-less element inside `[data-kit]` is reported once, with the rule's selector and how many kit
  elements it reaches. A classed element is out of scope (ui's classes work in a kit by design, D-112). Not elements: the
  document's own html, head and body (the inheritance a kit receives, wherever the marker sits). Allowed: rules inside
  `@media (prefers-reduced-motion)`, which honour the reader's motion setting everywhere.
- **Flags:** a warning; an error with `--basics-error` (D-110). In `@forspring/ui/basics-measures` as `kitLeak(root)` and in
  `basicsMeasures(root)`, so AppSpring's region check runs it at catalog.apply.
- **Proof:** lead-ui's Salg repro with the marker: on 0.79.0's CSS, 7 rules leak (the box-sizing reset on 48 elements, the
  h1-h3 rules on the 6 headings, b/strong, the field box and the phone touch floor on the search input); on 0.80.0's, none.
- **Tests:** a kit with two unguarded rules (reported), a guarded one, a reduced-motion rule, a classed h2 and a heading
  outside the kit (not); the marker on `<html>` with html and body rules (not) and an unguarded h2 (reported).


## D-114: `signInButton()` and `signInAware()`, a sign-in link that knows (0.82.0, 2026-12-03)

cos-approved (Peter 2 Dec); design in coordinator/areas/sitespring/signed-in-header-design-2026-12-02.md. Every product's session cookie is
host-only, `SameSite=Lax` and `Secure`, and every promo site is the same origin or the same site as its app, so a credentialed `fetch` to
the app's `/.well-known/forspring-session` carries the cookie and no redirect or cross-domain hint is needed.
- **`signInButton({ product, lang, signInHref, sessionUrl })`** (suite.ts, next to `langSwitch`): a static, cacheable `<a class="sign-in">`,
  "Log ind" / "Sign in", with `data-session` and `data-signed-in-label` ("Gå til SiteSpring" / "Go to SiteSpring"; `product: "forspring"` gives
  "Din konto" / "Your account", for lead-brand to word). Every value escaped; no script in it.
- **`signInAware(nonce?)`** and `SIGN_IN_AWARE_SCRIPT`: delivery as `connectScript()` / `CONNECT_SCRIPT` (an inline `<script nonce>`, or the
  text as a file for a CSP with no inline script). For each `a[data-session]`: `fetch(url, { credentials: "include" })`, aborted after 2 s.
  Only an ok answer with `signed_in === true` (strictly) and an `href` that is https and of the same origin as the session address changes
  the link: text by `textContent`, then `href`. Anything else, false, a non-ok status, bad JSON, a timeout, a block, a foreign, http or
  relative `href`, leaves "Log ind". Nothing else of the answer is read. A session address that is not https is not asked.
- **Same origin, not same site:** `*.sites.sitespring.app` (customer sites) is the same site as app.sitespring.app; an exact origin match
  keeps a sibling from steering the link.
- **Tests:** `test/sign-in-aware.test.ts`, red first, `fetch`, `AbortController`, `setTimeout` and `URL` passed in at the boundary.

## D-115: ui-audit `control-wrap`, a button's label on too many lines (0.83.0, 2026-12-03)

cos (lead-sitespring's papercut): on a phone, sitespring.app's "Anmod om adgang" wraps onto three lines.
- **Rule:** a pressable control's label stays on at most two lines, and a primary action's on one. Read from the label's own
  line boxes. Controls: button, `[role=button]`, submit and button inputs, and a link that draws as a button (a fill of its own
  or a border on four sides, and side padding; a plain text link is left out). Primary: marked so (`.primary`, shadcn's
  `data-variant="default"`), drawn in the page's `--primary`, or a filled link (a call to action).
- **Flags:** a warning; an error with `--basics-error` (D-110). `controlWrap(root)` in `@forspring/ui/basics-measures`, and in
  `basicsMeasures(root)`.
- **Proof:** sitespring.app at 380 px: the header's "Anmod om adgang" (a bordered link, 82 px wide) on 3 lines; the owner fixes
  the instance.
- **Test:** a label on three lines, a primary on two and a filled call-to-action link on two are reported; a secondary on two,
  one-line buttons and a wrapping text link are not.

## D-116: control-wrap counts how far a label wraps, not how many parts a row has (0.84.0, 2026-12-03)

lead-sitespring, switching `--basics-error` on: control-wrap (D-115) reported ui's own org picker rows (`orgPicker()`, a
monogram, the org's name over its role) as a label on three lines, though nothing wraps: the row is built of parts by design.
- **Lines:** the most lines any one run of visible text takes (its line boxes, one line per band of vertical overlap), not the
  bands of the whole control. aria-hidden decoration (the monogram, an icon) and a screen-reader-only label are not read.
  "Anmod om adgang" on three lines is still three; a name over a role is one.
- **Test:** ui's org picker row with ui's CSS is not reported; the same row so narrow that its name wraps onto three lines is.

## D-117: ui's own markup in a kit is a `data-forspring-ui` island; the guard no longer lets any class in (0.85.0, 2026-12-03)

D-112 guarded ui's element rules with `:where(:not([data-kit] *), [class])`: the `[class]` branch kept ui's base for ui's own classed markup in a kit, but ui cannot tell a kit class from a ui class, so a kit's classed elements still took it.
Measured on the real Salg frames (kw56-site-orgs): company_list `th.hide-s` and `th.r` (ui's th font rule: line-height 18.2px against normal, sort buttons 2 to 5px wider) and deal_record `p.rc-empty` (ui's p margin 0 0 16px against 13.5px).
- **The guard** is now `:where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)` everywhere D-112 applied it (the base element rules, the `*` reset before its pseudo-element, the components layer's bare-element rules). The stated gap of D-112 (an author's classed element still gets base) is closed. Exemptions are exactly D-112's.
- **`data-forspring-ui`:** ui's own markup in a kit (the platform's region helpers, CALENDAR's `button ghost`, `section card`, `p muted`) sits in an island: an element with `data-forspring-ui` and everything inside it keeps ui's base. **What canonify must do:** the region helpers and the CALENDAR markup add `data-forspring-ui` on their roots, in the same PR as canonify's ui bump, so nothing moves before.
- **kit-leak** (D-113, lead-brand's code; flagged for review) now checks every element inside `[data-kit]` that is not inside `[data-forspring-ui]`, classed or not, so it agrees with the guard; its fixtures keep passing and a classed kit `th.r` is a new red case.
- **Tests:** `test/fixtures/data-kit.html` gains a kit `th.r`, `p.rc-empty`, `h2.x` and `button.ax-btn` (each must equal the kit with no ui stylesheet) and a `[data-forspring-ui]` island holding `button.ghost`, `section.card`, `p.muted`, `.small`, `a.go` (must equal the same markup outside any kit). Red on 0.84.0 (k-th took ui's rules), green now. `test/data-kit.test.ts` expects the new guard text.
- **Salg frames** (local, `frame-diff.mjs` with the guard swapped in the frames' injected ui sheet: the sheet in the frames is an older build than main's, so only the guard text differs): 0.84.0 guard 380 differences (company_list th.hide-s 8, th.r 4, p.rc-empty 8 property diffs, and the button/svg/path line-height 36, the rest rect); with `data-forspring-ui` 240, all rect only, in company_record and deal_record: `aside.rc-side > .lbl` (9.45 against 18.84px) and the div, dt and dd rows that follow it and move with it; the cause is AppSpring's renderer `.lbl` (renderer.css:1731), lead-appspring's row I(b). company_list is 0.
  Outputs: coordinator/areas/ui/salg-states/diff/after-frame-diff-main-0.84.0.json and after-frame-diff-data-ui-island.json.
- **Marker name (lead-brand review):** `data-forspring-ui`, namespaced, so a kit author's own `data-ui` cannot switch ui on.
- **Known limit, nesting:** `[data-forspring-ui] *` also reaches an own-look kit nested inside an island (`:where` cannot say "nearest ancestor"). kit-leak uses the nearest ancestor (`el.closest('[data-kit],[data-forspring-ui]')` is a `[data-kit]`), so such an element is reported, not silent (fixture: island > nested `[data-kit]` > classed h3, red).
- **`.button` without an island:** an own-look kit using ui's `.button` (`.button ghost`, `.button danger`) with no marker must look and measure as outside any kit. It was red: the `*` box-sizing reset no longer reaches the link in a kit, so `min-height: 44px` in content-box made `a.button` 70px. Fixed in the class: `.button` carries `box-sizing: border-box` (fixture and test). Not covered: a class-less `input` inside ui's `.field` wrapper in a kit with no island loses base (the field wrapper is ui markup and belongs in an island; ui's class carries no input rules to fix).
- **kit-class (advisory):** kit-leak is split. (a) `kit-leak` (error with `--basics-error`) reports only ELEMENT-level rules, those whose rightmost compound names no ui class (the rules that carry the guard), reaching a kit element outside an island, classed or not. (b) A new `kit-class` finding, always review (even with `--basics-error`, since ui cannot tell intent by name): a kit element outside an island wears a class that ui's rules use. One finding per class with the count; the message names the ui rule's selector and its layer (`forspring.base` or `forspring.components`): "if it is the kit's own class, rename it; if it is ui's, wrap the markup in an island". Fixtures: a kit `button.button` and `div.card` give kit-class and no kit-leak; the same markup in a `data-forspring-ui` island gives neither.
- **Salg frames, three runs** (16 frames, every element, local): the 0.84 guard `[class]`: 380 differences; the island guard: 240, all rect-only in the record frames; the island guard with AppSpring's `.lbl { text-box: cap alphabetic }` rule (the frames' injected head) removed: **0 on all 16 frames**. So the whole remainder was that one rule (lead-appspring's row I(b)); nothing else differs. Files: coordinator/areas/ui/salg-states/diff/after-frame-diff-{main-0.84.0,data-ui-island,island-no-lbl}.json, script frame-diff-swap.mjs (`DATA_UI=1 NO_LBL=1 OUT_TAG=...`).
- **Rhythm rules (a gap D-112 also had):** the flow, stack, section, text-measure, back-link and actions rules (components.css "Rhythm", `main > * ~ *`, `form:not([class]) > ...`, `p > button + button`) had unguarded ELEMENT containers, so the children of a kit's own `main`, class-less `section`, class-less `form` or `p` got ui's margins (the Salg diff was 0 only because that kit has none). The element part of each container now carries the guard (`:where(:where(main, section:not([class])):where(<guard>), .card, .dialog-body)`); the ui-class part (`.card`, `.dialog-body`) is unchanged; `:where()` keeps specificity 0, so nothing outside a kit moves. Fixture: a kit `main`, `section` and `form` with three class-less children and two buttons, margins equal to the kit alone (red before). `test/data-kit.test.ts` now also requires every selector chain rooted in a bare or class-less element container (left of `>`, `+`, `~`, no ui class on the root or the subject) to carry the guard on that container: red on 24cb855 (7 chains), green now; it found no other unguarded chain.

## D-119: .actions centres a link or words; .cards; row-action-centre counts the words of a row (0.86.0, 2026-12-03)

Peter, twice (account /admin, 3 Dec): "Filtrér" (a button) and "Nulstil" (a link) in one `.actions` row, the link's text at the top. Cause:
`.actions {display: flex; align-items: stretch}` stretches the `<a>` to the button's height, and an inline link draws its words at the top of
its box. Account's markup is `<div class="actions"><button type="submit">Filtrér</button><a href="...">Nulstil</a></div>`.
- **Fix, at the component:** `.actions > :where(a:not(.button), span) {display: inline-flex; align-items: center}`. The link or the words stay
  stretched (the whole box is the target, the phone's 44 px floor included) and their words are centred. A `.button` link, a form and a
  button already centre their own. A class rule under `.actions`, so the data-kit guard is not involved.
- **Rule, extended (lead-brand: no new rule):** `row-action-centre` also reports, in a flex row (a row direction, align-items not baseline)
  that holds a control (button, .button, input, select, or a form with one) and a link or words (an `a`, `span`, `small`, `strong`, `em`,
  `b`, `i`, or a text node), the first lines of their words more than 1 px apart. A row that wraps onto more than one flex line, a
  plain item with more than one line, an item with no words, a container (a div, a nav, a paragraph) as an item, and words in a
  visually hidden box are left out. Warning by default, error with `--basics-error`, as before.
- **Proof, red first:** `test/fixtures/row-action-words.html`: five `.actions` rows (a plain link, a `.button ghost` link, words, a form with a
  button, the inline `span.actions`) and one hand-made stretched row. On main the rule reports the link row, the words row and the stretched
  row at 1280 and at 380; after the fix only the hand-made row. ui's own demo pages (six pages, 380 and 1280, light and dark) have no finding.
  A first version without the flex-line, hidden-words and item-kind limits flagged 12 places on the demo (wrapped rows at 380, a visually
  hidden label, a paragraph with a bottom margin beside a button): the rule was narrowed, not the demo.
- **`.cards`:** a handful of cards that each lead somewhere (a product picker): `display: grid`, `repeat(auto-fill, minmax(min(18rem, 100%), 1fr))`,
  gap `--rhythm-flow` (the step between a page's blocks, as the blocks in main; `--rhythm-section` is for a page's sections), and `.cards > .card`
  with no margin. `min()` with 100% gives one column on a phone with no sideways scroll. Test: five product cards, three or more to a row at
  1280, one column at 380, no margin on the second card. grid-orphan advises on this fixture (five cards in four columns at 1280: the last row
  holds one); the rule is unchanged, the test records the advice.

## D-118: palette v2: ten ramps, the roles drawn from them, Indigo for Forspring (0.87.0, 2026-12-04)

Peter approved the palette concept (coordinator areas/brand/palette-concept-2026-12-02, after Volkan's ten-ramp palette):
"let's do the proper switch". ui's tokens are the source of truth; products get it with a ui bump.
- **Ramps:** `tokens/palette.json` `palette.ramp`: Paper, Stone, Slate, Graphite, Indigo, Sky, Coral, Amber, Sage and Crimson,
  50-900, as read off the source. Private like the rest of the palette: products use roles.
- **Light:** page Paper 50 #f3f1ec, card white, ink Graphite 900 #1f1e1c, body Graphite 800, muted text Slate 700 #4f5359
  (Slate 600 is 4.47:1 on Paper), faint Graphite 600, hairline Stone 200, field border Stone 300. Soft is derived: Paper 50
  with OKLab L 0.031 lower (#e9e7e0), the same step as before, so a customer tint still makes the same page.
- **Dark:** page Graphite 900, ink Paper 50, body Graphite 200, muted Graphite 300, faint Graphite 400, lines Graphite 700/600.
  Card #2a2927 is derived between Graphite 900 and 800: the concept's 800 card left Indigo 400 at 4.3:1. Soft #181715 is a
  well under the page (OKLab L 0.035 lower), so every accent and text role keeps 4.5:1 on all three surfaces.
- **Primary:** Forspring and Spring on Indigo 600 #3a4fd1 / Indigo 400 #7e9aff (white on 600: 6.5:1). Org forspring's
  AppSpring theme already uses the same pair (3 Dec).
- **Accents moved by the least that keeps the D-90/D-20 rules** (4.5:1 on page, card and soft; 10 apart from each other and the
  status colours): SiteSpring light #b04616 (was #b8442a), DataSpring light #047379 (was #01767c), AppSpring #6222b6 / #c89af1
  (was #5d2eb8 / #b09af5, 8.8 from Indigo). The product-accent redesign from the new ramps is a separate step, for Peter to pick.
- **States:** success, warning and danger keep their tuned values, except dark danger #ff8497 (was #ff3d5a, 4.2:1 on the new
  dark card). The ramps' Sage, Amber and Crimson collide with FlowSpring's moss, DataSpring's teal and SiteSpring's terracotta
  under the 10-apart rule, so they move with the accent redesign. New role `--info`: Sky 700 #1e5780 / Sky 300 #8ec4f1.
  The light warning strip gets its own token (`signal.strip`, #b77d0a): ink 4.5:1 on it and 3:1 off the warmer page.
  Signal ok light #149844.
- **Notices:** the light tint is 18% of the tone over the card (was 14%): at 14% success and warning sat 3.1-3.4 from the warm
  page; FILL_APART is 4.
- **Charts:** every slot moved by the least that keeps 3:1 on the new page and card, the band, and the colour-blind and
  normal-vision separation (light: under 1.1 OKLab x100 per slot; dark: up to 4.0).
- **Shadows:** light ink and dark ground are now the same Graphite 900, so the shadow is one value.
- **Tests:** every existing contrast, notice, chart and theme rule passes unchanged in its thresholds; pinned values are updated
  and say D-118. Brand templates use the new values (templates test: every hex is a token).

## D-120: the brand guide, generated from this package and published on its own host (0.88.0, 2026-12-04)

Peter: "we should have an official canonical brand guide that we share instead of colour tables and notes (they should be
contained in that)". cos: one guide, generated from the source of truth, at a stable public address, with an asset pack.
- **Where:** `dist/demo/brand/index.html`, made by the build (`demo/brand-guide.ts`). `pnpm publish:demo` serves it at
  https://ui.appspring.app/brand and, as the Worker `forspring-brand`, at https://brand.forspring.ai/ (Peter, 3 Dec: "we collab
  on the site, so fine to put live"; only that hostname's record in the zone, forspring.ai's own site untouched).
- **Host-agnostic:** every link on the page is relative (`../../tokens.css`, `../../brand/`); on its own host the folder is the
  root with the linked files beside it, and a path above the root resolves to the root. Links into the component gallery are
  absolute (ui.appspring.app), as that site is the gallery's home.
- **Generated, so it cannot drift:** colours, contrast figures, accents and chart slots from `tokens/*.json` (contrast computed
  by `src/color.ts` at build time); the marks and logos from `dist/brand/`; buttons, tags and notices drawn by `src/html.ts`; the
  written rules from `brand/README.md` and the voice from `brand/voice.md`, rendered by a small Markdown renderer
  (`demo/markdown.ts`). Links into private repositories read as text.
- **The pack:** `forspring-brand.zip`, made by the publish step: every product's brand files, the fonts with their OFL
  licences, `tokens.css`, `fonts.css` and the DTCG token JSON.
- **Public, so no customer names:** customer-specific spellings stay out of the guide (an internal annex in the coordinator).
- **Test:** `test/brand-guide.test.ts`: every role, accent and chart value is on the page; every relative link is a file the
  package ships and none is root-absolute; no private-repository link and no customer name; Markdown tables render as tables.

## D-123: productMark(); the brand guide keeps the team's references out and its host on https (0.89.0, 2026-12-04)

- **productMark()** (cos, for the account's Overblik as in Anders' proposal; lead-forspring's spec): the doll in the product's
  `--mark` on a tile of the same colour at 14% alpha (a token at an alpha, as the palette rule asks; on a card, a 14% tint). 40 px with a 20 px doll above a product's name in a card; `small`,
  24 px, inline in a row ("Tilføj et produkt"); `off`, a grey tile and doll (`--muted`, `--muted-foreground`), for a product the
  org has not switched on. The tile takes the input's radius (8 px), softer than a button's 3 px, as it is not a control. It is
  decoration beside the name (`aria-hidden`); with `label` it is an image with that name. Any product key ui knows; an unknown
  one throws. Test: the doll is 3:1 or more on its tile for every product in both themes, and the grey doll on the grey tile
  (WCAG 1.4.11); the markup. The demo shows six product cards in `.cards` and two "add" rows (visual baselines `product-marks-*`).
- **The guide's public text** (cos, from Peter's review of the guide, 4 Dec): the voice and the rules were rendered from their
  Markdown sources with the team's references in them (decision numbers, file names, "hub", ticks, section numbers, names).
  `publicText()` in `demo/brand-guide.ts` joins each wrapped paragraph onto one line, cuts a parenthesis or a ", from <file>,"
  that only cites one, keeps a link's words when it points into a source file, drops a sentence that still names one (a table
  row whole), and drops what the cuts leave as a fragment. The sources keep everything. Test: the page's text has no `D-<n>`,
  `.md`, "hub ", tick, "section <n>" or name; publicText's cases. A redesign of the guide follows; this is the quick fix.
- **The Markdown renderer** looped for ever on a list that opens with an indented item (what a cut parent leaves). Such an item
  now opens the list, items at its indent are siblings, deeper ones nest, and the loop always moves on. Test.
- **brand.forspring.ai on https:** the `forspring-brand` Worker now has a script that runs before the files
  (`scripts/brand-worker.ts`): http -> 301 to the same path on https; on brand.forspring.ai an https answer carries
  `Strict-Transport-Security: max-age=31536000`, without includeSubDomains, since the other forspring.ai hosts are not ours to pin;
  for the same reason this is not the zone's "Always Use HTTPS". The deploy config names no route: the custom domain is attached
  to the Worker in Cloudflare, so a deploy leaves it alone and the deploy token never needs the zone. Test: the Worker's three cases.
- **`/brand/`** on ui.appspring.app was a 404 while `/brand` redirected; both redirect now.

- **The alignment measurer, one local line:** the vendored measure.js (D-66) samples an SVG path 4 times per unit of its own
  length, not per screen pixel. The doll is drawn in a 368-unit viewBox, so a 20 px doll in a tile (which the measurer checks as
  a control, rightly: is the doll centred in it?) took about 10,000 `getPointAtLength` calls per path, and the demo's page of
  product marks took minutes per width and theme. The count is now 4 per screen pixel, at most 512 (`LOCAL (ui D-123)` in the
  file; its test pins that one line). The demo audit: 38 s again.
- **The theme preview's phone frame** has a 1 px border and a border-box, and `fit()` set its height to the content's, so the
  frame scrolled by 2 px (seen once the demo's last section changed). The height now holds the borders.
- **The palette check and product scopes:** a page audited as one product (`--product`) passes only that product's accent, but a
  product mark shows another product's colour on purpose, inside its own `data-product`. A box inside a `[data-product]` scope
  below the page's own (html, body) is now checked against every product's palette of the theme; everything else as before.

## D-122: findSlop reads words in any script, both apostrophes, any whitespace, any case; oracle files (0.90.0, 2026-12-04)

lead-ui, 2026-12-04, on behalf of pengelbrecht. An oracle for ai-slop (`test/slop.oracle.test.ts`, `@tanstack/oracles`) failed on
0.86.0 under its approved laws, and `src/audit/slop.ts` was fixed oracle first:
- **Word boundary:** JavaScript's `\b` is ASCII-only even with the `u` flag, so "\bselve\b" matched inside "øselve" (and "Søfolk"-type
  words). Every rule's `\b` is now a boundary between a letter, mark, digit or `_` in any script and anything else.
- **Apostrophe:** `in-todays`, `lets-dive`, `heres-the-thing`, `thats-the-power`, `whether-youre` and `worth-noting` accept ’ (U+2019),
  as `not-x-but-y` already did.
- **Whitespace:** `findSlop` reads any run of whitespace as one space (the audit already collapsed it; a direct caller did not).
- **Case:** `x-not-y` and `x-ikke-y` had no `i` flag; an upper-case line was missed.
- **Laws:** S1 caught (any case, ' or ’, any whitespace), S2 Unicode boundary, S3 clean text, S4 every listed entry, S5 at most `max`,
  S6 the fix in the block's language (D-104). Only the listed word forms count; the hit's `match` text is a limit.
- **Customer theme oracle** (`test/theme.oracle.test.ts`): L1 a fix passes where given, L2 it keeps the hue, L3 the refusal rule
  against an independent WCAG/OKLab model, L4 values land on the roles, L5 a derived dark passes, L6 no throw on JSON, L7 one result
  per file, L8 fixes converge. Its gap check was not completed (about 90 s per mutant).
- **Fixes converge, tint first (cos):** `validateTheme` fixes the tint first, and every other fix and derived dark (accent, states,
  charts) passes on the surfaces the fixed tint makes as well as on the file's own, so writing every suggested fix of one call gives a
  file it accepts (L8). Before, 43 of 281 refused random files stayed refused after one round.
- **What changes for an author:** suggested fixes for a refused theme can differ from 0.89 when the tint is refused too (they now
  converge); accepted themes and refusals are unchanged. `vitest.oracle.config.ts` holds only the oracle files; fast-check is a dev
  dependency.

## D-124: the brand guide, redesigned (0.91.0, 2026-12-04)

Peter, on the 0.88 guide: "Frankly not overwhelmed with the design quality of that site. Kinda ironic for a brand page." It read as
the team's documents on a page: dense tables in one long column, the brand small and in tables. cos's brief: each section opens with
a big picture, then the rule in a sentence or two, then the detail; it should look like the best public brand guides and, above all,
like Forspring.
- **Still generated:** every value comes from the package as before (tokens, the doll from `mark()`, the components from
  `src/html.ts`, the words from `brand/voice.md` and `brand/README.md`); colours are CSS variables, so a light and a dark panel side
  by side are one piece of markup under `data-theme`. New: `demo/brand-visual.ts` (hero, mark, colour) and `demo/brand-sections.ts`
  (type, components, voice, downloads).
- **Layout:** ui's own menu as the side navigation (sticky on a wide screen, folded under "Sections" on a phone); no new layout code.
- **Hero:** the Spring doll large on Graphite, the brand's one line taken word for word from the voice, the pack's download. On a
  dark page the panel takes the card step, so it stands off the page.
- **The mark:** the lockup on Paper and Graphite; every product's doll on both; the clear space drawn (a quarter of the doll's
  height) and the doll at 64, 32, 24 and 16 px; six do's and don'ts rendered for real (stretched, recoloured with a status colour,
  outlined, on a busy picture), each with its verdict in words and colour.
- **Colour:** Paper, Graphite and Indigo as grounds; the ten ramps as continuous strips with their steps below; each role as a card
  with its light and dark value, an "Aa" in it and WCAG badges (AAA, AA, AA large) computed from the tokens; product accents with
  `productMark()`; the eight chart slots on a small stacked chart, light and dark. A value copies itself when pressed (one small
  script, with a live region).
- **Type:** the three families as specimens, the content ladder at its real sizes with a Danish line from the voice, the weights.
- **Components:** one small screen (a form in a card, a notice, buttons, tags) in both themes, and the button rule as a picture:
  square is a button, a pill is a tag.
- **Voice:** the four traits as cards, each with "we say" (the founders' letter) and "we don't say". The second is new in
  `brand/voice.md`: one `Not:` line under each trait, so the guide still copies nothing by hand. Before and after pairs, the rules for
  words (each rule's bold lead and first sentence), and the voice and brand rules in full, folded.
- **Downloads:** the brand pack, and cards for logos and dolls, tokens, fonts and components. A one-page PDF (in the brief) is not
  made yet.
- **Audited:** the guide is a public brand page, so it is audited on the marketing ladder (`--marketing`). Its quotes of what we don't
  write are marked `data-slop-ok`, and the folded full texts `data-third-party-words` as well (they quote the words they forbid).
  ui-audit's palette check now lets a box inside a nested `[data-theme]` (a dark panel on a light page) wear either theme's colours,
  as D-123 did for a nested product scope. Test: the guide passes the audit at 1280 and 380 px, light and dark, with only review
  notes (`test/audit.test.ts`); the voice's four traits each have both lines; the hero's line is the voice's, word for word.

- **One radius for every box** (Peter: the side menu's card and the hero panel had different corners): every box on the guide (the
  hero, panels, cards, tiles, chips) takes `--radius-card`, the menu card's own. Only a control (the copy buttons) keeps the
  button's radius. A lint rule against mixed box radii on one page comes from lead-ui.
- **No machine text for people** (Peter, 4 Dec 2026: "never lead with JSON for humans. Fix globally."): a rule for words in
  `brand/voice.md` (a mail, a Slack message, a PDF, a card, a notice or a product screen never shows raw JSON, a record's id, an id
  field, a hash or a command line; say the result in plain words), which the guide's word rules show, and a slop rule of any
  language, `machine-text`: a JSON object or an array of objects, a prefixed id with a digit (`flw_01...`), an `..._id` field, a hex
  hash of 32 or more, a shell prompt, or a known CLI with a flag. Like every slop rule it reads rendered text outside code, pre, kbd
  and samp, as a warning (`--basics-error` does not change it). Test: hits and near misses in both languages (`test/slop.test.ts`).

## D-121: `--page-top-gap` 24 under the app bar, ui-audit `bar-gap`, row-action-centre counts bare text (0.92.0, 2026-12-04)

cos order ("a ui-audit basics rule so every app is checked"). Peter: about 48 px of empty page under the app bar before the app starts. Measured on AppSpring (coordinator/areas/ui/header-gap): 24 shell padding (`.sp`) + 24 flow margin (`.region`), and the first ink is inside a region iframe. lead-appspring fixes the shell; this rule keeps any product from doing it again.
- **The bar:** ui's `header.bar`, else the widest `header` or `[role=banner]` whose top is at the viewport's top and whose width is at least 90 % of it. No bar, no finding. In a frame there is no bar to look for.
- **Ink:** the first element below the bar's bottom, per five columns (10, 30, 50, 70, 90 % of the width), that has visible text (the text's block), an img, svg, canvas or video, a visible border, a box-shadow, or a background different from the colour behind it (a full-width tint is content). Position:fixed (any ancestor), hidden, zero-size and visually hidden elements do not count, nor does an element that begins above the bar's bottom (a wrapper). The smallest distance wins.
- **Limit:** `--page-top-gap` read from the page (a probe element with `var(--page-top-gap, var(--space-6))`, 24 when undefined) plus 1 px. A band over it is a warning, an error with `--basics-error`. The message names the element that ends the band and the margins and paddings on the way (`div.sp padding-top 24px, div.region margin-top 24px`).
- **Frames (the way chosen):** `barProbe()` runs in the page and in each DIRECT frame (Playwright's `frame.evaluate`, so a sandboxed region frame, which a page cannot read, is read too); `barGapFindings(main, frames)` maps a frame's ink to page coordinates through its iframe's box and takes the smallest distance. In a frame the html and body backgrounds are paint (the frame is an opaque island whose host colour is unknown), so any background counts: a transparent frame with a background equal to the page would read as ink; rare, noted. Nested frames are not followed.
- **The token (Peter, via t23, 3 Dec):** ONE token, `--page-top-gap` = `{space.6}` = 24 px (`tokens/geometry.json` group `page`; `tokens.css`, `tokens.js` `page`, `tokens.d.ts`), for every app page under a bar at ALL widths. ui's `main` padding-top reads it (was `--space-11`, 44, and `--space-7` on a phone), as does the sidebar's top margin; AppSpring's `.sp` already reads `var(--page-top-gap, var(--space-6))`, so only ui's default matters. A narrow card page (`main.narrow`, padding-top `max(--space-11, 8vh)`, about 72) keeps its own top and is exempt from the rule; marketing is out of scope. ui's first section in a `main` or section no longer carries the 48 px section margin (it stacked on the gap: the demo's connect page drew 72 px); a section after another keeps it.
- **Shared helper:** `framesInView(page, fn)` in `src/audit/page.ts` runs one function in each direct frame and returns its answer with the iframe's index; bar-gap uses it (lead-brand's control-consistency reuses it).
- **kit-class, any compound (lead-brand review note on D-117):** `kit-leak` and `kit-class` read a selector part by every compound, not only the last: a ui class anywhere in it makes the rule a class rule (advisory), so `.notice > p` in a kit is a kit-class on the kit's `.notice`, not a kit-leak on its `p`.
- **row-action-centre counts a bare text node (D-119 follow-up):** the words of a text node directly in the flex row were never read (a tree walker visits only descendants, so `words(node)` on a text node returned null); they are now measured with a Range on the node itself. Fixture `row-action-bare.html`: a stretched row of a button and bare text is reported, the same row centred is not (red before the fix).
- **Exports:** `barProbe`, `barGapFindings` and `BarProbe` in `@forspring/ui/basics-measures` (usage.md), the same two callers as the other basics.
- **Tests:** `test/fixtures/bar-gap-*.html`, at 1280 and 380: the AppSpring shape (57 px bar, `.sp` padding 24, a visually hidden h1, a `margin-top: 24` block holding an iframe with its ink at its top) is 48 and red, with the chain in the message; 24 total, a title at 24, a 48 px tinted band, no bar, a page whose `--page-top-gap` is 40 with a 40 band, and a narrow card page at 72 are green; ui's old main at 44 is red; a fixed toast beside the bar does not hide a 48 px band (red). Red first: the same tests fail on the code without the rule (log scratchpad/bgap/red.log), green with it (green.log). Five mutants die (frames not searched, tint not ink, threshold, fixed overlays counted, text not ink).
- **On the measured AppSpring page** (coordinator/areas/ui/header-gap, sales-home 1280 and 380; the saved page lacks its /assets/client.css, so the shell rules of table.md were rebuilt on top of ui's dist, the frames are the real ones): band **48 px** at both widths, bar bottom 57 and 49, chain `div.sp padding-top 24px, div.region margin-top 24px`.

### D-124, 0.92.1 (2026-12-04): no price model on the brand guide

cos, after the 0.91 guide went live: the folded "rules in full" still quoted the retired price model ("The hiring levels": AI
employees hired at one of four levels, each with a setup fee and a monthly price). The guide is public. The example is gone from
`brand/voice.md` section 4 (the list renumbered), the type specimen's mono line no longer shows an amount in kroner, and
`test/brand-guide.test.ts` fails on the price model's words or on any amount in a currency anywhere in the page's text, the folded
full texts included.

### D-122, 0.92.2 (2026-12-04): a tint's fix keeps the theme's passing colours passing

A random run of the theme oracle (L8 "fixes converge", seed -1087669541, from a reviewer's test:ci on 0.92.0) found a file where
writing every suggested fix still left a refusal: tint `#b2fdf9` is refused (`theme.tint.page_delineation`) with the fix `#b1fcf8`,
and chart-1 `#14a469`, which passes 3:1 on the file's own tinted page and so gets no fix, falls just under 3:1 on the page the fixed
tint makes. A refused tint's fix is now the nearest tint that passes its own rule and keeps every accent (4.5:1), state and chart
colour (3:1) the file gives that passes on the file's own tint above its floor on the new page and soft surface; if no tint at that
hue keeps them all, the plain nearest fix is suggested as before. Accepted themes and refusals are unchanged; only the suggested
tint value can differ. The case is a constructed history in `test/theme.oracle.test.ts`.

## D-125: ui-audit `viewport-spacing`, spacing that changes with the window (0.93.0, 2026-12-04)

cos, from a CRM kit frame: the greeting `h1.greet {font-size: 28px; font-weight: 600; margin: 7vh 0 18px}` (and `.hello {margin: 8vh 0 18px}`)
sits 63 px under the frame's top in a window 900 px tall, 42 px in one 600 px tall and 98 px in one 1400 px tall. Spacing is a step of the
scale (D-14); a gap that grows and shrinks with the window is wrong, whatever the window.
- **Rule:** a margin or padding, any side, physical or logical, declared in a viewport unit (vh, vw, vi, vb, vmin, vmax and their
  s, l and d forms), alone or inside calc(), clamp(), min() or max(), or through a custom property that holds one, on an in-flow
  block. The computed value is always px, so the unit comes from the source: every style rule of the page's readable sheets
  (through @media, @layer, @supports, @import and nesting) and every style attribute. Only the declaration in force counts: its
  value, set on a probe beside the element, gives the element's computed px (a vh rule another rule overrides is not reported).
  In-flow: not display none or contents, not position absolute or fixed, not the html or body root, not `.visually-hidden` or
  `.sr-only`; a pseudo-element is not an element. One finding per element and property. Run in the page and in each of its
  direct frames (an AppSpring region frame is a sandboxed iframe: Playwright reads it, `framesInView`, the helper D-121 added in 0.92.0).
- **Not the rule:** height and min-height in vh (a hero or full-bleed section that sizes itself), fluid type (`clamp(..., 4vw, ...)`,
  D-29), width and max-width in vw, gap. Nothing else is exempt.
- **Finding:** names the element, the property, its px at this window and the declared unit and text
  (`margin-top is 63px at this window, declared in vh: "7vh" (rule ".greet")`); expected: "use a --space token (var(--space-4),
  var(--space-6) ...)".
- **Flags:** a warning; an error with `--basics-error` (D-110), as `control-wrap` and `line-clip`: the measure is certain, so it is
  not advisory like `kit-class`. `viewportSpacing(root)` in `@forspring/ui/basics-measures`, and in `basicsMeasures(root)`.
- **ui's own case, fixed:** `main.narrow` (the standard pages' card column) had `padding-top: max(var(--space-11), 8vh)`: 48 px
  in a window 600 px tall, 64 at 800, 72 at 900, 86.4 at 1080 (the 44 px floor only below 550). It is now lead-brand's 72 px at
  every window height, `calc(var(--space-16) + var(--space-2))` (cos; no new token). The repo's only other viewport units
  are sizes (the base `min-height: 100vh`, fluid h1 type, popover and toast max-widths in vw, the theme preview's max-block-size in
  dvh), none a margin or padding.
- **Test, red first:** `test/fixtures/viewport-spacing.html` (the kit's two rules, names invented, plus a clamp() in a layer, a style
  attribute, a custom property holding vh, a vw margin under @supports and the greeting in a sandboxed frame) gives seven findings;
  a vh hero, absolute, fixed, hidden, contents, visually hidden, the body, an overridden rule, a pseudo-element, fluid type and tokens
  give none. `viewport-spacing-green.html`, the same greeting on `margin: var(--space-8) 0 var(--space-4)`, gives none at 1280 and 380.
- **Also in this release:** ai-slop's not-x-but-y rule takes its first part lazily ([^.!?;:—]{1,60}?), so two contrast sentences in a row
  each get their own hit instead of one hit spanning both; a random run of the slop oracle (S1) found it (seeds 666211844 and
  -2086328402), and it is now a constructed history there.

## D-127: the slop patterns checked by hand become rules (0.94.0, 2026-12-04)

cos (3 Dec 2026), on Peter's question "shouldn't your knowledge about slop patterns be embedded in the slop checker?": any slop pattern an
agent checks by hand goes into `@forspring/ui/slop` as a rule with tests; no side scans. The brief listed nine Danish and four English
patterns; five were already rules, so this adds what was missing:
- **Already rules:** "ikke bare/kun/blot … men" (`ikke-x-men-y`), "i en verden hvor" (`i-en-verden`), "sømløs" and "game changer" (`ai-ord`),
  "seamless(ly)" (`ai-word`).
- **New, Danish:** `det-handler-om`: "Det handler (i bund og grund) om" opening a sentence; mid-sentence "handler om" is plain Danish
  ("7 handler om levering"). `kort-sagt`. `nemt-og-enkelt`: two of nemt, let, enkelt, hurtigt, simpelt (also bekvemt, smertefrit,
  ubesværet) joined by "og"; "let og vejer to kilo" is not one. `loefte`: løfte + a possessive + forretning, virksomhed, salg, brand and
  the like, or "løfte … til et nyt niveau"; the noun ("løftet i aftalen") and the physical verb ("løfter kassen") are left alone. The old
  `ai-ord` entry "løfte din/jeres forretning til" is folded into it. `skræddersy` in every form (skræddersyr, skræddersyet, ...), in `ai-ord`.
- **New, English:** `isnt-just` ("isn't / is not / it's not just"; "just below" and "justified" are not). `unlock` with a figurative
  object (growth, value, insights, potential, ...); "unlock the door / your phone" is not one; replaces the narrower `ai-word` entry.
  `empower` in every form except "empowered to" and "empowered by" (a mandate, as in a contract); replaces the narrower `ai-word` entry.
- **Apostrophes and word boundaries** came with 0.90 (D-122: ’ as well as ', a boundary in any script); these rules use them.
- **Not a rule:** a list of three ("X, Y og Z."). The hand scan found 11 such sentences on forspring.ai, all plain Danish.
- **Not done:** a model read of tone, as a second, informational layer. The phrase rules stay the gate; a model layer would need a cost
  cap and a separate decision.
- **Tests:** `test/slop.test.ts` D-122: a hit and a near miss for each pattern. Sentences from forspring.ai's live copy are marked "real";
  the site had no instance of most of the new patterns, so those hits are invented. Hits on live forspring.ai (75 pages, 4 Dec, before
  any rewrite): 0 for every new rule; one for `ai-ord` ("Skræddersyet", a comparison page).

- **One hit per entry, with the oracle (D-122's S1, S2, S4):** a new rule never reports what an older one already does:
  `isnt-just` leaves "It's / This is / That's not just X, it's Y" to `not-x-but-y`, and `det-handler-om` leaves the second half of
  "Det handler ikke om X. Det handler om Y" to `handler-ikke-om` (also when a letter is glued to its first word). The oracle's catalog
  (`test/slop.oracle.test.ts`) follows: the unlock and empower phrases move from `ai-word` to their own rules, "løfte ... til"
  moves from `ai-ord` to `loefte`, the skræddersy forms are listed, and each new rule has entries. Two full oracle runs, random seeds,
  green.

## D-126: shared-baseline measures one flex line, and not a block of two lines (0.95.0, 2026-12-04)

account's audit (lead-forspring, 4 Dec) listed every row of ui's `list([{name, meta, action}])` as `alignment-shared-baseline`
for review: "Text at 11, 14px in one row with baselines 22.4px apart" at 1280 and 57 to 69 px at 380, on the Overblik's terms
rows, the sessions list, invitations and "Tilføj produkt". Measured on the same markup (`test/fixtures/list-baseline.html`):
measure.js takes the first text of each child of a flex row. `ul.list li` is `display: flex; align-items: center; flex-wrap:
wrap`, so it measured the first line of span.grow (the name, `<br>`, the meta line) against the action centred beside the
whole block: the distance is about half the block. At 380 the block narrows (`.grow`'s min-width is 8rem on a phone) and takes
more lines, so the action, still on the same flex line, sits further from the first line: 57.3 px on the terms row, as account
measured. No text in those rows is off a baseline it should share.
- **The re-measure (`plainBaselineSpread`) leaves out a child holding more than one line of text** (its text rects sit on more
  than one line box: a `<br>`, or text that wraps). A block of lines centred beside a one-line sibling has no first baseline in
  common with it.
- **It measures each flex line on its own.** Children are grouped by the line they sit on (their boxes overlap vertically), so
  a link that wraps onto a line of its own (#wrap-action at 380) is not held to the name above it.
- **It now runs on every shared-baseline finding, not only on errors.** The account's findings were review (the spread was more
  than half the smaller size, which D-66 calls two lines), and review findings never passed the re-measure, so neither the
  D-66 control rule nor the two above reached them. A finding whose re-measure leaves no two plain texts of two sizes on one
  line is dropped; one that is left stays as measure.js graded it (an error from 2 px stays an error, under 2 px it is review
  as before; a review finding is never raised to an error).
- **Still flagged:** two single-line plain texts of two sizes in one row with baselines 2 px or more apart (#misaligned: 14 and
  11 px, top-aligned, 3 px apart: an error at 1280 and 380), and `test/fixtures/alignment.html`'s #baseline, as before.
- **What else changed in the repo's own pages** (every `test/fixtures/*.html`, the demo index, buttons, theme preview and
  seven demo pages; light, 1280 and 380, with `--redlines`): seven review findings drop, all of a kind D-66's queue already
  called "not a fault, still reported for a person", and all by the third point (the control and wordmark rules now reach
  review findings): the undo toast's words beside its Undo and Dismiss buttons (buttons page at 1280 and 380, demo index at
  380), and the bar at 380, where it wraps and the wordmark sits beside the switchers' labels (demo index, connect,
  delete-site, refused-product_off). No error changes: `alignment.html`'s #baseline stays an error at both widths.
- **Not changed:** the vendored measure.js (D-66, unchanged under its licence); the rule's text and thresholds.
- **Not in this release:** a long .tag in a list() name overflows .grow at 380 px (tick olx).

### D-121, 0.95.1 (2026-12-04): the first ink is measured over every ink-bearing element, not five columns

lead-sitespring, a real false report: at 1280 px with `main.wrap` 920 px wide and centred, a short breadcrumb line (`nav.crumbs`) at
exactly bar bottom + 24 (bar bottom 65, crumbs top 89) fell between the five sampled columns (10, 30, 50, 70, 90 % of the width), so
`bar-gap` took the h1 further down as the first content and reported "h1#site-name 56 px ... main#main padding-top 24px"; on another
page a short left `h2` was passed over for the list below it. A sampled measure misses whatever is narrow enough to sit between samples.
- **Now:** `barProbe()` takes the first ink as the smallest top over EVERY ink-bearing element below the bar, in the page and in each
  direct frame, with no columns. Ink: visible text in the element's own text nodes, an img, svg, canvas, video, picture, input, button,
  select, textarea or hr, a visible border, an outer box-shadow (an inset one alone is not), or a background different from the colour
  behind it. Not ink: the bar and what is inside it; fixed and absolutely positioned elements and what is inside them (overlays: a
  toast, a menu, a skip link; an iframe placed absolutely in its slot still counts as a frame, only a fixed one is left out); display
  none, visibility hidden, opacity 0 (and what is inside), visually-hidden (clipped) and zero-size elements; elements off the page sideways.
- **An inline element's line:** a block's text line starts at the block's top (half the leading included), an inline element's box is its
  glyph box, half the leading lower. An inline element with its own text (the crumbs' links) is measured from the top of its line
  (its box top minus the whole px of half of line-height minus its box height, as Chromium places it: 15/20 Arial, a 17 px box, 1 px
  above), so crumbs at 24 read 24, not 25 or more depending on the font.
- **Fast on large pages:** one pass over the elements in document order (the 5000 cap kept); a parent's verdict (hidden, fixed,
  absolute) passes to its children through a map instead of a walk up per element; each element's style and box are read once, with no
  write between reads (the gap probe, the one write, comes first); the path and margin chain are built only for the winner.
- **Unchanged:** the message text, the limit (`--page-top-gap` plus 1 px), the narrow-page exemption, `framesInView`. `BarProbe.cols`
  (five entries) is now `BarProbe.first` (one, or null); no product reads it (searched the product repos).
- **Tests:** `test/fixtures/bar-gap-crumbs.html` (short crumbs at 24 in a centred 920 px main, the h1 56 px lower) and
  `bar-gap-heading.html` (a short left h2 at 24, the list 60 px lower) are green at 1280 and 380; they were reported on the old probe
  (80 px at 1280, red first). `bar-gap-crumbs-48.html` (crumbs at 48) is reported as 48 px naming `main#main > nav.crumbs > a`.
  Every earlier fixture keeps its verdict. Survey of every demo page and fixture (83 pages) at 1280 and 380, bar-gap findings before
  and after: unchanged on 79, including every demo page (none had one); changed only on the three new fixtures and on
  `lang-switch.html` (a fixture for another rule), whose "99 px ... main > p > a" at 1280 goes: its second `header` starts at the bar's
  bottom with a globe icon at the left edge, which no column reached, the same false report. On a 6000-element page the probe takes
  43 to 47 ms against 69 to 79 ms before.

### D-122, 0.95.2 (2026-12-04): a colour the tint's fix has to move gets a fix of its own

A random run of the theme oracle (L8 "fixes converge", seed -609047880, from a worker's test:ci on 0.95.1) found a file where
writing every suggested fix still left a refusal: tint `#befaf9` is refused (`theme.tint.page_delineation`), and the bare state
`open` `#e66100` passes 3:1 on the file's own soft surface. No tint at that hue both clears the panes and keeps the state at 3:1,
so the 0.92.2 rule fell back to the plain nearest tint `#bdf9f8`, which puts the state at 2.97:1, and the state had no fix. Now a
colour (accent, state or chart, in either theme) with no problem on the file's tint that fails on the tint fix's surfaces gets a
warning, `theme.accent.tint_fix`, `theme.state.tint_fix` or `theme.chart.tint_fix`, whose `fix` passes on both, so taking every
suggested fix gives an accepted theme. These are new warning codes (warnings never refuse); refusals and accepted themes are
unchanged. The case is a constructed history in `test/theme.oracle.test.ts`.

### D-127, 0.95.3 (2026-12-07): the two "not just" rules share one hinge

A random run of the slop oracle (S1 caught, seed -791181152, on main 0.95.2) put the catalog's `isnt-just` sentence "This is not
just another dashboard." before "That's the power of automation.": `isnt-just` went quiet and `not-x-but-y` reported the pair as
one contrast. Both rules took a full stop and any pronoun as the contrast's hinge. Across a full stop the second sentence is now
the contrast only when it opens "It's" or "This is" and is not "It's worth/important" (a preface) or another "not" sentence
("That's ..." points back). `isnt-just`'s lookahead is the same hinge, so a "not just" sentence is one rule's hit or the
other's. Comma, dash, colon and semicolon hinges are unchanged; "This is not about tools. It's about results." still hits.

## D-128: ai-slop reads ARIA table cells; the block selector and skip list are exported (0.96.0, 2026-12-04)

cos (via lead-brand): copy that sits directly in an element with a table role was never read. forspring.ai's comparison row is
`<span role=cell>Fast pris til hele virksomheden, ikke pr. bruger.</span>`: an x-ikke-y that no check flagged, because the block
selector (D-100) listed `td` and `th` but not the roles that stand in for them.
- **Selector:** `[role=cell]`, `[role=gridcell]`, `[role=rowheader]`, `[role=columnheader]` join the blocks. Everything else is
  unchanged: a block that holds another block is skipped (its inner blocks are read), 3 to 2,000 characters, 400 blocks a page.
- **Exports from `@forspring/ui/slop`:** `SLOP_BLOCK_SELECTOR` (the tag list plus the four roles) and `SLOP_SKIP_SELECTOR`
  (`code, kbd, samp, pre, script, style, template, noscript, [data-third-party-words]`, used with `Element.closest()`). `collect()` in
  page.ts runs inside Chromium as stringified source and cannot import, so audit.ts passes both as the argument of
  `page.evaluate(collect, { block, skip })`; the page code has no copy of either. SiteSpring imports the two constants.
- **Not done (undecided):** counting any element with its own visible text as a block.
- **Tests:** `test/fixtures/slop-roles.html` (rowheader, columnheader, gridcell, cell, the comparison row, a clean cell not flagged);
  `test/slop.test.ts` pins the exports and that page.ts and audit.ts use them. Demo pages: no ai-slop finding changes.

## D-129: loose text is a block; one shared definition of the blocks, exported (0.97.0, 2026-12-04)

cos (4 Dec), after D-128: text in an element that is not a listed tag was still never read. The rule is the shared definition in the
hub's coordinator note u23, written once so ui-audit and SiteSpring's audit slop cannot read different blocks.
- **Listed blocks** (D-100, D-128) are unchanged: a listed block holding no listed block is read whole, minus skipped elements.
- **Loose block:** an element that is not listed and not transparent, with no listed block, skipped element or hidden element
  (`[hidden]`, `aria-hidden="true"`, an inline `display:none`, or not rendered) as an ancestor or itself, and with own visible text:
  a non-whitespace text node whose nearest non-transparent ancestor it is. Its text is its own text nodes plus those of its
  transparent descendants, at any depth, whitespace collapsed. **Transparent:** a, abbr, b, bdi, bdo, cite, data, dfn, em, i, mark,
  q, s, small, strong, sub, sup, time, u, var, br, wbr (a transparent element that is itself a listed block, such as a `strong`
  with `role=rowheader`, is that block, not part of its parent). A `span` is not transparent: it is a block of its own.
- **Point 4:** a loose block may hold listed blocks and other loose blocks; each is read with only its own text (`<div>Intro
  <p>Para</p></div>` gives "Intro" and "Para"). Blocks are in document order by their first word; 3 to 2,000 characters; 400 a page,
  loose and listed together.
- **Exports from `@forspring/ui/slop`:** `collectSlopBlocks(config): SlopBlock[]` (`{ n, tag, lang, text }`; self-contained, so it can
  go to a browser as `page.evaluate(collectSlopBlocks, SLOP_BLOCK_CONFIG)` or be called where `document` is a DOM), `SLOP_BLOCK_CONFIG`
  (`{ block, skip, transparent }` from `SLOP_BLOCK_SELECTOR`, `SLOP_SKIP_SELECTOR`, `SLOP_TRANSPARENT_SELECTOR`), the type
  `SlopBlock`. `mark: "<attribute>"` in the config sets that attribute to the block's `n` on its element so the caller can find it.
  ui-audit calls it in one `page.evaluate` and hands the result to `collect()` in the next, which turns each marked element into a selector.
- **Element tree and attributes only (cos, for SiteSpring's audit slop, which runs in plain Node on linkedom):** `collectSlopBlocks` uses
  the element tree and attributes only; hidden is `[hidden]`, `aria-hidden="true"` and an inline `display:none` (on the element or an
  ancestor), for listed and loose blocks alike, and no layout or computed style is read, so the browser and linkedom give identical
  block lists (`collectSlopBlocks(config, doc?)` takes the document as an optional second argument; the global `document` when omitted).
  Block order comes from one walk of the tree, not `compareDocumentPosition` (linkedom orders it differently). ui-audit keeps what it
  did before, leaving out text the browser does not render, by setting `layoutHidden: true` in the config (a plain boolean, so it
  survives `page.evaluate`): then `checkVisibility()` is used when the DOM has it (a closed details' content is still read); audit
  slop does not set it. One change for ui-audit: a listed block under `aria-hidden="true"` is no longer read (it was).
  Checked: the u23 rows, `slop-own-text.html`, `slop-roles.html`, `ai-slop.html` and an extra page (listed blocks hidden three ways,
  closed details, a style-sheet display:none) give the same `n`, `tag`, `lang`, `text` in Chromium and linkedom 0.18.15.
- **`SLOP_SKIP_SELECTOR` is longer:** it also skips svg, math, select, option, textarea, head and `data-slop-ok` (the spec's list);
  the internal-words checks (D-95) keep their own shorter list.
- **Tests:** `test/fixtures/slop-own-text.html` (the u23 comparison row plus loose div, span, transparent text, point 4 and the
  not-read cases); `collectSlopBlocks` cases in `test/audit.test.ts` (point 4, the row with and without the roles, a span, br, hidden,
  code, the 400 cap).

## D-130: ui-audit `radius-consistency`, a literal radius or two surfaces side by side with different corners (0.98.0, 2026-12-04)

Peter, on the brand guide redesign (via cos): the side-nav card and the hero panel have different corner radii, "that should be
lint-prevented". The existing `radius` rule (D-8) only refuses a value off the scale (3, 6, 8, 10, 0, 50%, a pill); a 6 px card beside
a 10 px panel, or a literal `6px` that happens to equal a token, passes it. The class is "a surface's corners are not the family's
token, or not its neighbour's", so the rule checks both.
- **Surfaces:** an element that draws a box (a fill that differs from the ground behind it, a border on all four sides, or an
  outer shadow), at least 48 by 32 px and narrower than its document (a full-width band's corners do not show): cards, panes,
  panels, menus, popovers, dialogs, notices, list and table wrappers. Not surfaces: controls (button, input, select, textarea,
  summary, label, option, `.button`, a link in a nav, a link that holds words only (a link drawn as a button; a card that is a
  link holds blocks and stays a surface), `[aria-current]`, the control roles), anything inside one, and a box that holds pressable controls only (a segmented
  control, a button group; a nav card of links stays a surface); tags, chips,
  badges, pills and avatars (by class and by size: under 48 by 32 px is a mark); images, svg, canvas, iframes, progress and meter;
  table cells; pseudo-elements; a box that draws nothing (a radius alone is not a box).
- **Literal:** the radius declaration in force is a `--radius-*` token, a custom property that resolves to one (followed to the
  declaration the element inherits, or to its fallback), calc() of those, or 0. A literal (px, rem, em, %) is reported, even on a
  token's value. The computed value is px, so the declaration is read from the source as `viewport-spacing` (D-124) reads it:
  every readable style rule (through @media, @layer, @supports, @import and nesting) and every style attribute; each one's value,
  set on a probe beside the element, says whether it is the one in force (an overridden literal, a wide-screen rule that does not
  apply, are not reported). Known limit: when a literal and a token rule give the same px, the token is assumed in force. A
  declaration in a sheet the audit cannot read is not reported (`radius` still checks the value).
  Finding: `border-radius is 12px, declared "12px" (rule ".side-card"); the nearest token is --radius-panel (10px)`; expected:
  "use var(--radius-card) (or the --radius-* token of that role)".
- **Side by side:** two surfaces that are siblings at most 48 px apart (a grid's diagonal too: siblings scattered down a
  long page are not one layout), or neighbours in one row (their vertical bands overlap, at most 48 px apart)
  or one column (horizontal bands overlap, at most 48 px apart), whose drawn radii (the largest corner, at most half the shorter
  side) differ by more than 0.5 px: one finding per pair, naming both, their radii, the role a class tells (card, pane, panel,
  menu, popover, dialog, notice, toast, sheet, drawer) and the token both should use (`--radius-card`, or `--radius-panel` when
  neither is a card and one is a panel or dialog). A surface nested in another is never compared with it, nor with a surface that has a different enclosing surface (the brand guide's product cards each hold a 0 px tile: a tile is not set against the next card, 7 Dec): peers share the surface that encloses them, or none. An inner box may have a
  smaller radius by design, and a card's own header shares its corners. A floating layer (absolute, fixed, a dialog or
  `role="dialog"`, a popover) is compared only with what floats inside it: a dialog floats by meaning, even where a page or a
  fixture draws one in flow.
- **Flags:** a warning; an error with `--basics-error` (D-110), as `control-wrap` and `line-clip`. Run in the page and in each
  direct frame (`framesInView`, the helper D-121 and D-124 add, copied as is). `radiusConsistency(root)` in
  `@forspring/ui/basics-measures` and in `basicsMeasures(root)`; it carries the four token values itself (a region frame need not
  load tokens.css) and `test/basics-measures.test.ts` holds them equal to `tokens/geometry.json`.
- **Test, red first:** `test/fixtures/radius-consistency.html` (the guide's nav card on a literal 12 px beside its hero panel on
  `--radius-panel`, names invented) gives eight findings: six literals (the nav card, a 6 px literal in a layer, a rem in a style
  attribute, a custom property holding 4 px, a wide-screen @media rule over a token rule, the nav card in a sandboxed region frame)
  and two pairs (the nav card and the hero panel, a card above a panel in one column). Tokens, an alias of a token, calc() of a
  token, an overridden literal, nested surfaces, controls, a tag, a chip, an avatar, a mark, an svg, a radius on a box that draws
  nothing, a pseudo-element, far surfaces (siblings 96 px apart too), a floating menu, a dialog drawn in flow beside a card and a
  link drawn as a button beside a card give none. `radius-consistency-green.html`, both on
  `var(--radius-card)`, gives none at 1280 and 380.

## D-131: the brand guide's one-page summary, printed to a PDF (0.99.0, 2026-12-07)

The redesign brief (4 Dec) asked for a one-page PDF among the guide's downloads, for someone who prints the brand or attaches it to
a brief. `demo/brand-onepage.ts` builds `dist/demo/brand/one-page.html`: an A4 sheet (210 x 297 mm, nothing scrolls) with the
brand idea, the mark and its rules (clear space, smallest size, never stretch or recolour), Paper, Graphite, Indigo and the four
status colours, every product's doll in its colour, the three type families, and the four voice traits. Like the guide it is
drawn from the sources, so it cannot drift: the dolls from `src/html.ts`, every colour from the tokens, the brand idea and each
trait's "which means" sentence from `brand/voice.md` through the guide's `publicText`.
- **Printing:** `scripts/brand-pdf.ts` opens the built page in Chromium with the package's fonts and prints it (`preferCSSPageSize`,
  backgrounds on). `scripts/publish-demo.sh` runs it after the build: the PDF goes into the brand pack and beside the guide on
  ui.appspring.app and brand.forspring.ai, as `forspring-brand.pdf`. The guide's Downloads has a "One-page summary" card (PDF and
  the page).
- **Tests:** `test/brand-onepage.test.ts` (the idea and the traits word for word, every colour the token's value, only shipped
  files linked, no internal reference, price or customer name); `test/brand-pdf-browser.test.ts` (prints to exactly one page;
  nothing past the sheet; the three families loaded). `test/components.test.ts` accepts the sheet's own `op-*` classes, each with a
  rule in its own style, as it does the guide's `bg-*`.


## D-132: two phone-width options, `bar({ oneRow })` and `list(items, { stack })`; a tag in a list row's name wraps (0.100.0, 2026-12-07)

t46 (the account product), ticks rsz and olx: the account kept four phone-width reach-ins in its own CSS (account cb4492a, cos 4 Dec:
"the top bar stays one row at phone width; attention rows stack their action"), which `forspring-ui-check overrides` (D-85) counts as
reaching into the bar and the list. The class is "a layout a product needs at phone width that ui's component cannot be asked for", so
the fix is an option on the component, never a product's rule on its insides. The defaults do not change.
- **`oneRow`** on `BarOptions` (so on `bar()`, `shell()` and the React `Bar`): the header gets `bar-one-row`. At 560 px and under,
  `.bar-one-row .bar-inner` stops wrapping and its gap is `--space-2`; the brand and the user menu are `flex: none`; the org switcher
  is `flex: 0 1 auto; min-width: 0` and its summary `max-width: 100%; min-width: 0` (over the phone's 11rem), so `.bar-menu-name`
  cuts the name with its ellipsis; the summary's chevron keeps its size. The account's rules, moved here as they were. It is for a bar
  of the brand, the org switcher and the person: the product switcher and `controls` keep their own width (a one-row bar with them
  can run past the window at 380, which `clip` would report), and the pages in the bar (`nav`) are folded under 800 px anyway. Above
  560 px nothing changes: the bar is one row there already.
- **`stack`** on a new `ListOptions`, `list(items, o?)`: the list gets `list-stack`; at 560 px and under its rows' `.grow` is
  `flex: 1 1 100%`, so the row (which wraps already) puts the action on a flex line of its own under the text, at the row's start.
  `alignment-shared-baseline` does not count an action on its own flex line (D-126), and the action keeps the touch floor.
- **olx, a long tag in a row's name:** `.tag` is `white-space: nowrap` and `.grow` has a fixed least width (12rem, 8rem on a phone),
  so at 380 a tag longer than `.grow` ran out of it and under the action (list-baseline `#tagged`: the tag to x 345, `.grow` ending
  at 197, the button from 213; on phone-rows.html `clip` reported the name "33px past the window's end"). `.grow .tag` now wraps
  (`white-space: normal; overflow-wrap: anywhere`), and its corners are `--radius-panel`, 10 px, half the tag's 20 px one-line
  height: one line is the same pill as before, and two or more lines keep their words clear of the curve (a 999px radius on a tag
  of three lines makes each end a half circle as tall as the tag, which cuts into the 8 px inset). A removable tag keeps its pill radius (its height is the 24 px x's). Wrap, not truncate:
  the tag is the row's name (the terms to accept, for which org), and an ellipsis would hide the part that differs. A tag anywhere
  else (a paragraph, a table, a std page's name) stays one line.
- **Not in the option:** the bar's other items. Shrinking the product switcher's word or the controls would hide what they are;
  a bar that needs them on a phone wraps, as it does today.
- **Tests, red first:** `test/fixtures/phone-rows.html` is `shell()`'s own output (`test/fixtures/phone-rows.page.ts` draws it;
  test/bar.test.ts holds the file equal), the three together: a one-row bar with a long org name, a stacked list of two rows, a
  default list row whose name is a long tag, and a tag in a paragraph. test/audit.test.ts (D-132 block): at 380 the brand, org
  summary and avatar overlap in one band, the brand is its natural width, the org name is cut with an ellipsis, nothing runs past
  the bar or the window, and with `bar-one-row` removed the same bar wraps (light and dark); at 1280 the whole name shows; the
  stacked rows' actions sit under the text at 380 and beside it at 1280, and beside it at 380 without `list-stack`; in list-baseline
  and phone-rows no box inside `.grow` runs out of it or over the action, at 380 and 1280; the paragraph's tag stays 20 px tall.
  Before the CSS, six of the eight failed (the bar wrapped, the actions stayed beside, `#tagged` and `#terms` overflowed, the audit
  had two `clip` findings). ui-audit on phone-rows.html at 1280 and 380, light and dark, with `--basics-error`: no finding at all.
- Also: the radius-consistency comments and finding notes said D-128; they say D-130.

## D-133: five Danish stock phrases; a hidden descendant adds no text (0.101.0, 2026-12-07)

lead-sitespring (cos review of SiteSpring's website-check samples, tick l5o) found stock phrases in AI paragraphs that nothing flagged, and lead-brand's review of 0.97 (tick xae) found that a hidden descendant still added its text to a block.
- **Rules (da, warnings):** `dette-kunne` (a sentence opening "Dette kunne", unless a pronoun or "ikke" follows the verb: "Dette kunne vi ikke levere før 1. marts" is a plain statement); `styrke-position` (styrk-e/er/ede/et + sin, deres, din, jeres, vores, virksomhedens + position, "yderligere" allowed between); `paalidelig-partner`; `effektiv-fyld` (a verb of improving + own + "effektivitet"; "effektiv" before løsning, proces, værktøj, arbejdsgang, workflow, platform, system; a pair "præcise/hurtige/fleksible/... og effektive"); `chatbot-anbefaling` (gennem, via, ved hjælp af, med, implementere, indføre, integrere, oprette, bruge, anvende, tilføje + "en chatbot"). The bare words "effektiv", "effektivitet" and "chatbot" are not rules: "Pumpen har en effektivitet på 92 procent.", "Kurset gør dig mere effektiv i Excel på to dage." and "Chatbotten på siden blev lukket i 2024." stay quiet.
- **Hidden descendants (xae):** `collectSlopBlocks` skips a descendant that is itself `[hidden]`, `aria-hidden="true"` or inline `display:none`, in `textOf` (loose and listed blocks) and in `hasOwnText`, so `<div><i aria-hidden="true">x</i></div>` is no block and `Se vores priser <i aria-hidden="true">skjult</i>nu` reads "Se vores priser nu". Ancestors were already checked.
- **Tests, red first:** `test/slop.test.ts` "D-133" (the five must-flag sentences from the website check, six invented hits, eight clean sentences; 11 failed before the rules); `test/audit.test.ts` "a hidden descendant ..." (failed with "Se vores priser skjult tekstnu").


## D-134: the measure, `--layout-measure` 448 px, paragraphs and `.prose` held to it, `text-wrap: pretty`; ui-audit `measure` (0.102.0, 2026-12-07)

Peter's UI terms (6 Dec, via cos, coordinator `areas/ui/ui-terms-gaps-2026-12-06.md`, picks 1 and 12): content width and line
length had no token and no rule, and `text-wrap: pretty` was missing. Every suite product inherits ui's paragraphs, so the fix
lands here first. ui's own pages set about 110 characters a line: `.app > main` is 760 px, and a 15 px paragraph across it holds
102 to 116 characters (the demo, the theme preview, the brand guide, `connect()`); `buttons.html`'s lede set 180 at 1240 px.
- **The token:** `layout.measure`, 448 px (`--layout-measure`; 28rem at the 16 px root; in `tokens.css`, `tokens.js`,
  `tokens.d.ts`). The DTCG format has no `ch` or `em` and ui's geometry is px (emit.ts refuses anything else), so the value is
  chosen in characters measured in Chromium with Archivo: prose averages 6.9 px a character at 15 px (`1ch`, the width of "0",
  is 9 px, so "65ch" would set about 85 real characters, over the rule). 448 px holds about 65 characters of content body (15 px),
  64 of the lede (16 px), 75 of small (13 px), and stays under the rule's 80 down to 12.5 px. It sits under the frame widths
  already in use for one column of reading: `main.narrow` and `.form` are 480 px.
- **Paragraphs:** the base `p` rule (with the data-kit guard, D-112) sets `max-inline-size: var(--layout-measure)` and
  `text-wrap: pretty`. A cap on the paragraph's box only: `main` and its tables, forms and lists keep their width. A paragraph
  in a narrower box is unchanged. A centred block of text centres its paragraphs itself (`margin-inline: auto`); none of ui's own
  does. Headings keep `balance`.
- **`.prose`:** a new class for a block of running text that is more than paragraphs (a rendered document, a list or quote
  between paragraphs, a description list): the block takes the measure, so its lists line up with its paragraphs, and
  `text-wrap: pretty`, which inherits (headings keep their own `balance`). A list item is not capped bare: `.list li` is a row
  with an action at its end.
- **The rule, `measure`:** a p, li, dd or blockquote laid out as flow (a flex or grid li is a list row, not text), visible, two
  lines or more, that sets more than 80 characters on one line. Read from the rendered lines: a Range rect per character of the
  text that sits in the block through inline elements only (a nested block is measured on its own; an inline-block such as a tag
  or button, and a control's or label's words, are not the block's text); a character below the line's bottom starts the next
  line; a line counts its drawn characters, spaces too (collapsed white space draws nothing); a line of one character or less is
  not a line. Not measured: a block in a control, a label, code or pre, a table cell (a row is read across), or a nav. A single long
  line is not reading and is not reported. A marketing hero is not exempt: no existing rule exempts one, and a long line in a hero
  is as hard to follow. One finding per block, at most 20: `154 characters on the longest line (2 lines, 15px text, 1000px wide):
  "Every order you take at the counter or o…"`; expected: "at most 80 characters a line: put the text in .prose, or limit its
  width to var(--layout-measure)". Warning, error with `--basics-error` (D-110); the page and each direct frame (`framesInView`,
  as D-130). `measure(root)` in `@forspring/ui/basics-measures` and in `basicsMeasures(root)`. In audit.ts it is imported as
  `textMeasure`: `auditPage` has a parameter named `measure` (the alignment script).
- **Questioned first:** run on ui's own pages before the CSS, the rule gave 34 findings at 1280 (light; the same in dark), every
  one a real line of 102 to 180 characters in ui's own paragraphs (the demo's section intros, `connect()`'s lede and panel text,
  the brand guide, the theme preview's frame, the buttons and theme-preview ledes) and none at 380. The rule was right; the fault
  was the component (a bare paragraph had no measure), so the fix is the `p` rule above, no allow-list. After it: none on the demo
  pages, the standard pages and test/fixtures. A prototype over test/fixtures flagged one list row in list-baseline.html (a meta
  line of 107 characters in a flex `li`); the rule leaves flex and grid rows out, as above.
- **Tests, red first:** `test/fixtures/measure.html` (a bakery's ordering notes, names invented, in a 1000 px column on Arial):
  a paragraph, a list item, a description, a quote and a paragraph in a sandboxed region frame are reported at 1280 with their
  counts; a long single line, short text, pre, a table cell, a label in a paragraph, a flex list row, a nav and hidden text are not;
  nothing at 380. `measure-green.html` is the same page on ui's CSS (the paragraph with no class, the rest in `.prose`, the frame
  capped by its own rule): nothing at 1280 and 380, light and dark. test/tokens.test.ts holds the token in every output;
  test/components.test.ts the `p` rule and `.prose`; test/basics-measures.test.ts the export.
- **Visual baselines (D-32), meant:** 108 of test/visual/'s PNGs, both products, light and dark. At 1280 every section with a
  paragraph across main grows by the lines the measure adds (the dialog 148 to 194 px, connect 459 to 528, toast 1761 to 1854), and
  the sections below a taller one move by a fraction of a pixel (a body line is 23.25 px), which shifts text antialiasing in
  tables, lists and the toolbar. At 380 only `pretty` moves breaks (a lone "sig." joins "for sig."). Each diff was looked at; 20
  PNGs the update rewrote within the test's tolerance were left as they were.

## D-135: ui-audit `row-action-size`, `orphan-glyph`, `button-gap`: a row's actions (0.103.0, 2026-12-07)

The owner, on an app's task table drawn by AppSpring's shell on ui (Danish "Opgaver"; via the orchestrator, a priority): every row's
actions, "Markér færdig" and "…", were the full-size 44 px button and a small ghost one with no margin, stuck to the cell's top, so
every row was as tall as the button; the "Fra møde" link wrapped onto two lines with its chevron in a column of its own; the gap
between the two buttons was about 1 px. The renderer fix is AppSpring's; ui's part is the check, so this class fails CI for every product.
Three rules in the basics family, each questioned against the standard before any component changed:
- **Rows and cells:** a table row (`tr`, `role="row"`) or a list row (`li`, ui's `list()`). A row's cells are its td/th (a tr) or its
  child nodes (an li). A cell whose visible words all sit inside controls is an ACTION cell; its controls (button, `a.button`,
  `role="button"`, `summary`, an `aria-haspopup` trigger) act on the row. A cell with words of its own is a TEXT cell: its lines are
  its words' line bands (Range rects merged by line), each with the largest computed line-height of its words. Only a control BESIDE
  the text counts (its box overlaps the text cells' height): an action on a line of its own, a stacked row (`list-stack`, D-132) or a
  card in a list, is a layout of its own.
- **`row-action-size`:** SIZE: a control's border-box height is at most the row's text height plus the OVERHANG of ui's small control
  over one line (`control.height-small`, 32 px, less the first line's line-height; at 560 px and under `control.touch`, 44 px, where
  every ui control grows to the touch floor), plus 1 px. ui's small button in a one-line row (15 px at 1.55: a 23.3 px line, 8.8 px
  overhang, 33 px allowed) passes; the full-size 44 px button fails. A row whose text is several lines may hold a control up to its
  text's height plus the same overhang (the brief's "any control up to the row's text height", with the small button's overhang
  kept: a two-line ui list row, 41.5 px, holds the 44 px button, as the account's attention rows do; strictly at the text height
  that row failed by 2.5 px, which no reader sees). CENTRE: the control's centre is within 2 px of the centre of the row's first
  text line (the text cell with the most lines), or of the middle of that cell's text (ui's cells are `vertical-align: middle`).
  This is tighter than the brief's "within the first line box": that box is 23 px tall, so a 32 px button stuck to the top of a
  one-line cell (centre 16 px, line centre 11.6 px) passed it, and that is the fault. Finding: `"Mark done" 44px tall; the row's
  text is one line (line-height 23.3px, 23.3px in all), so a control in the row is at most 33px (...); its centre is 10.5px below
  the centre of the row's first text line (...)`; expected "use the small button (class small) in rows, centred on ..."; note "a
  row's height comes from its content ...".
- **`orphan-glyph`:** a glyph is an element of one or two symbol characters (an arrow or chevron: any Unicode symbol but a currency
  sign, and the guillemets; not letters, digits or text punctuation such as `*` `·` `|`), an element holding only a small svg (24 px
  or less), or an element's `::after` of such a text. The shell's fault was ui's own `a.go` (`::after` "\00a0›", inline-flex) with
  the product's `white-space: normal`: the words wrapped and the `::after` became a flex item, a column of its own. The glyph's text
  is the previous sibling with words, or for an `::after` the element's own words. Orphaned: that text, one part, wraps onto more than
  one line; or, for a glyph element beside one line, the glyph's centre is outside that line's box (half its line-height + 2 px). A
  text of several parts (words in more than one block, or a `<br>`: a name over a meta line) is a row whose trailing chevron centres
  on the row (D-69) and is not checked: the first pass flagged ui's org-picker rows at 380 (a meta line that wraps) and the rule was
  wrong there, not the component. A glyph inside a control is the control's. Expected "keep link and glyph on one line (white-space:
  nowrap on the link cell)".
- **`button-gap`:** the controls of one row's action group (a table row's action cell; every action of a list row) that sit on one
  line beside the text: each gap between neighbours is `--rhythm-actions` (8 px, D-41) within 1 px, so all gaps are equal. The odd
  one is reported on the control after it, with its px and the group's other gaps.
- **Flags:** warnings; errors with `--basics-error` (D-110). In the page and in each direct frame (an AppSpring region frame draws its
  tables there). `rowActionSize`, `orphanGlyph`, `buttonGap` in `@forspring/ui/basics-measures` and in `basicsMeasures(root)`; they
  carry 32, 44, 560 and 8 themselves (a region frame need not load tokens.css) and `test/basics-measures.test.ts` holds them equal to
  `tokens/geometry.json`.
- **Our own pages (the rules run on all of `dist/demo/**` and `test/fixtures`, 1280 and 380):** three faults, fixed where they live.
  (1) ui's `.actions` in a table cell: at 380 a table squeezed to its least width stacked the row's buttons and broke "Mark done" onto
  two lines (62 px). A table scrolls in its frame (`table()`), so in a cell `.actions` is `flex-wrap: nowrap` and a button's label is
  `white-space: nowrap` (components.css, guarded for a kit). (2) The brand guide's colour legend: its hex copy buttons were 44 px at
  every width beside one 15.6 px line; they take ui's geometry, `--control-height-small` and the touch floor under 560 px
  (demo/brand-visual.ts). (3) The buttons inventory put a dialog's actions, with the dialog's 24 px top margin, in a table cell, 13 px
  below its row's middle; the specimen cell drops it, as it drops a notice's (demo/buttons.ts). After them: no finding on any demo page
  or other fixture.
- **Tests, red first:** `test/fixtures/row-actions.html`, the screenshot's shape with invented names (Acme, Globex) and tasks: a table of
  one-line and multi-line titles, a "From meeting" cell with ui's `a.go` made to wrap and one with a chevron span, the full-size button
  and a small ghost "…" with no margin stuck to the top, a three-button group with one 11 px gap, a one-line list row with the full-size
  button, and a one-line link whose chevron a column drops under it. test/audit.test.ts "D-135" (written first: 2 failed, 0 findings)
  pins seven `row-action-size`, three `orphan-glyph` and four `button-gap` findings with their values; `--basics-error` makes them
  errors; `row-actions-green.html` (small buttons in one `.actions`, nowrap link cells, ui's cells as they come, a two-line list row
  with the full-size button, a whole-row link with a trailing chevron) gives none at 1280 and 380; ui's demo, the buttons inventory,
  the standard pages, list-baseline and phone-rows give none at 380 and 1280, light and dark.

## D-136: the suite's help button, `help()` and `bar({ help })`; "Hvad skete der?" and "Mine sager" (0.104.0, 2026-12-07)

Peter said yes (via the orchestrator, kw56): one shared "Hjælp" button in every suite product, built here once, so each product
gets it on its next ui bump. The class is "a person needs to tell us something went wrong, from wherever they are": one component,
the same words in every product, never a product's own form.
- **Where:** `bar({ help })` (so `shell()` and the React `Bar`) draws it right before the person's avatar, the last thing in the bar
  but the person, in both bar layouts (with and without `nav`). `help(o)` draws it alone for a frame of one's own. A small ghost
  button, the switchers' face: the help-circle icon and the word. In a one-row bar at 560 px and under (D-132) it is the icon alone,
  a 44 px square (the glyph 18 px, `--text-content-h3`, the control's line at the touch floor), the word visually hidden and still its accessible name,
  so the org switcher keeps room for its name; a bar that wraps keeps the word. `.help-trigger` joins the button box list (D-109).
- **The panel** is a native modal `<dialog>` on `.dialog` (D-23), three views: "Hvad skete der?" (one required textarea, labelled;
  the context as read-only rows in a small `dl` on the muted surface: product, page, org, time, browser, app version; the
  screenshot box; Send), the confirmation ("Tak, vi vender tilbage", focus on its heading), and "Mine sager" (ui's `state()`
  loading, a `list()` of rows with the status as a tag, empty, failed with a retry; at 560 px and under the status goes under the
  title). A failed send shows an error `notice()` right above the button, which says "Prøv igen"; the text stays. The form is
  `novalidate`: an empty send says "Skriv, hvad der skete." in the panel's language, not the browser's. The foot (the error and the
  actions) is sticky on the card's surface, so on a window too short for the panel the retry and its error never scroll away. A
  view's heading takes the focus without a ring (it is not a control).
- **The screenshot** exists only when the product passes `capture()`: the box is a `<template>` until then, so without it nothing is
  drawn at all. Off by default, with the note that it can show data on the page. ui never rasterises the page and ships no
  screenshot library; `capture({ panel })` is called only when the box is ticked, while the panel is open, so the product leaves
  the panel out of its picture. What it returns (a Blob or a `data:` URL) rides to `submit` unchanged.
- **The contract** is the helpdesk intake's (`@forspring/helpdesk-intake`, lead-appspring, appspring PR #1941; coordinator
  `areas/support/helpdesk-intake-module-interface.md` and `helpdesk-intake-wire.md`), so a product passes it through. ui posts
  nothing. `HELP_SCRIPT` / `helpScript(nonce)` defines `window.forspringHelp`; the product calls `configure({ submit, list,
  capture, id? })` after it, or pushes the same object onto `window.forspringHelp` (an array) before it; each call sets the
  callbacks it names. `submit(body, extra)`: `body` is the intake's HelpBody, `{ kind: "help", submission_id, text, language,
  page_url?, app_version?, browser? }`, for the product's `POST /api/help` as it is. `submission_id` is a UUID (v4, from
  `crypto.getRandomValues`, so it works on an http page too) made once per report and sent again on every retry, dropped once
  received. `page_url` is origin and path only, and left out on a page that is not https (the intake takes https only and
  drops query and fragment). `browser` is a short label from `navigator.userAgentData` (the named brand over Chromium, never
  the "Not A Brand" filler) or a small parse of the User-Agent ("Chrome 131, macOS"), at most 80 characters and never holding
  "Mozilla/" (the intake refuses that); `forspringHelp.browserLabel()` exposes it. Optional keys are left out, never "".
  Org, product, name and email are never in the body: the server takes them from the person's session; the panel shows
  product and org from the options and the time it opened, which the server stamps itself. `kind` is typed open for "error"
  with a `trace_id` (the failure component, a later release). `extra.screenshot` is capture()'s picture: the intake's body
  has no screenshot, so the product decides where it goes. The result is the intake's: `{ ok: true, case_id, created }` shows
  the confirmation; `{ ok: false, status, reason, note, retry_after_s? }` shows "Vi kunne ikke sende din besked" as the
  notice's title and as its text the server's note, then what to do (429 with `retry_after_s`: "Prøv igen om {n} min.",
  rounded up; 401 or `not_signed_in`: "Log ind igen, og send den så."), then "Din tekst er her stadig."; a throw shows the
  last alone. `list()` returns the intake's MyCase, `{ id, title, status, first_seen?, last_seen?, answer?, href? }`, status one of
  `HELP_CASE_STATUSES` (received, in_progress, answered, waiting_for_you, resolved, closed), each with words in da, en and es
  (waiting for you a warning tag, answered the accent, resolved success, the rest plain; one the panel does not know reads as
  received, as the intake maps it), and `answer` under the case on a 1px divider with its label "Vores svar" once sent; every
  value is set as text. Without `list` there is no "Mine sager". The React `Help` (and `Bar`'s `help`) take the options and
  the callbacks as props and configure the script from an effect (or its queue). Types: `HelpLang`, `HelpKind`, `HelpOptions`,
  `HelpCallbacks`, `HelpConfig`, `HelpBody`, `HelpResult`, `HelpCase`, `HelpCaseStatus`, `HelpProps`.
- **es is es-MX** (lead-brand, t23: the brand's Spanish voice is Mexican): tú, "¿Qué pasó?", "pudimos", "montos",
  "Intentar de nuevo", "computadora"; never vosotros, usted or Spain's perfect for a finished past ("hemos podido").
  test/help.test.ts holds the words and refuses those forms.
- **Languages:** the help's own words have Danish, English and Spanish (`HelpLang`, "da" | "en" | "es"); the global `Lang`, the bar's
  and the pages' words are unchanged. `notice()` is given the error label, so its two languages suffice.
- **`before`:** an empty slot above the text field, kept for "ask Spring first, then file" (an answer or suggestion there).
- **Not in it:** a no-script panel (the panel needs the product's callbacks, which are script); `href` makes the trigger a link to a
  support page or `mailto:` for a browser with no script. The dialog component itself still has no scroll cue when a modal is taller
  than the window (true of every `.dialog`; a local background as .table-wrap has would put the dialog's text under a background
  image, which the contrast check reports for review), so the help keeps its foot in reach instead.
- **Follow-up (lead-ui, lead-brand t23), red first against 5ec9e0e:** a plain resolve with no value is a success (a simple
  product that only throws); a case may carry `href` (the title links there, a script URL becomes "#"), and `first_seen`
  and `last_seen` are optional; the React hook hands configure() only the callbacks given (`helpConfigOf()` in
  @forspring/ui/react), so a Help with only `list` no longer clears a `submit` set elsewhere (configure() sets every key it
  is handed, undefined too), and its effect depends on the callbacks' identities (usage.md: memoise them); es is es-MX
  (above). Against 5ec9e0e three es tests and two browser tests (the plain resolve, the case link) failed; the hook's test
  drives `helpConfigOf` against the real script in Chromium (configure submit, then a Help's config with only list: the
  send still reaches submit). The es pictures showed the screenshot label wrapping to two lines with the box centred between
  them: the row now starts at the top and the 18px box is nudged (`translate`) to the middle of the label's 24px first line.
- **Fable's read of the pictures (NOT PASS, 6 should-fix), red first against 66f108b:**
  1. The sticky foot cut the read-only rows with a hard edge on a short window: it has a 1px top rule and a fade above it
     (the foot's `::before`, `--border` and a gradient to `--card`), the fade as tall as the foot's top margin, so with
     nothing scrolled it lies over empty card. Light and dark.
  2. A 429 drew "Prøv igen" while the words said to wait 25 minutes: a 429 now hides Send (the foot keeps "Luk"; the focus
     goes there), and opening the panel again brings it back as "Prøv igen" for the same report.
  3. A 401 had no way to sign in: `signInHref` on HelpOptions (an https URL or a path on this site, `/^https:\/\/\S+$/i` or
     `/^\/(?![/\\])\S*$/`; anything else is dropped) draws a hidden link-button "Log ind" / "Sign in" / "Iniciar sesión"
     beside Send; a 401 shows it in Send's place, with the focus. Without it a 401 keeps the words and "Prøv igen".
  4. The status tags had two structures (the accent's dot, the outline tones): every status is ui's outline tag now, no dot
     (answered is plain; waiting for you the warning outline, resolved the success outline).
  5. At 380 a case read title, answer, status: it reads title, status, answer at both widths (`.help-case-status`, a line
     of its own under the title).
  6. Two error looks in one panel: a failed list is the same error `notice()` as a failed send, its retry a `button.small
     .critical` inside it as the notice's action (`.notice > :is(.button, button)`).
  7. The time row showed the ISO string: it shows the moment the panel opened with `Intl.DateTimeFormat` in the panel's
     locale (da-DK, en-GB, es-MX; "7. dec. 2026 16.14"), the ISO instant as its title. Not sent.
  Nits: the one-row phone bar's spacer gives back one gap (`margin-inline-start: calc(-1 * var(--space-2))`), so every item
  is 8px from the next; the screenshot label takes the field label's size (`--text-chrome-body`). The pictures' fixture has
  a `cases-all` state, one case of each status. Against 66f108b six unit tests and eleven help browser tests failed.
- **Fable's second read (2 should-fix), red first against 64091f8 (main 0.103.0 merged in):**
  1. A failed list had its retry as a solid critical button inside the notice, a failed send as the foot's primary: one
     action, two looks, and the red read as destructive. The list's notice is words only now, and its "Prøv igen" is the
     cases foot's primary (a class-less button after "Luk", hidden until the list fails); it takes the focus, Luk stays.
  2. A case "Venter på dig" said nothing of what to do. In the intake a waiting_for_you case carries support's question in
     `answer` (customer_answer), so the fixture's row now has an invented question, usage.md says a waiting_for_you case
     should carry it, and its label reads "Vores spørgsmål" / "Our question" / "Nuestra pregunta" (`data-question` on the
     label; "Vores svar" for the rest). lead-appspring: the intake sets waiting_for_you only once the question was sent, so
     customer_answer always holds it; as a fallback only, a waiting case with an empty `answer` shows a fixed line, "Vi
     har stillet dig et spørgsmål: åbn sagen" / "We have asked you something: open the case" / "Te hicimos una pregunta:
     abre el caso", the last words a link to the case's `href` when it has one, plain words when not.
  Nits: where the browser has scroll-state queries (the dialog is a `container-type: scroll-state` container), the fade
  above the foot is 32px while the panel has more below, else the 16px that lies over empty card. The time row is the
  viewer's own zone (Intl.DateTimeFormat with no timeZone): the 16.13 / 17.12 Fable saw were two capture contexts, one in
  UTC and one in Europe/Copenhagen, not the component. Against 64091f8 four unit tests and three help browser tests failed.
- **The intake's shapes, red first:** the first cut handed submit() `{ text, context, screenshot? }` with the full
  User-Agent. Against that commit the new tests failed: test/help.test.ts 24 of 38 (the body's words, the six statuses, the
  browser labels: `browserLabel` did not exist) and the help block in test/audit.test.ts 7 of 13 (the body, the four
  failures, the cases' statuses and answers).
- **Tests, red first:** `test/help.test.ts` (18 in the first cut, 38 now: the label table of ten User-Agents and three
  userAgentData cases, the six statuses in three languages, the queue; the words in three languages, the one field, the context rows, the template-only
  screenshot box, the error and the retry words, the cases templates, `before`, `href`, ids, escaping, the bar's placement, the
  script tag and nonce, React, the fixture equal to its page); before the code it failed at import (`helpScript is not a
  function`). `test/fixtures/help.html` is `shell()`'s own output (`test/fixtures/help.page.ts` writes it) with the real script and a
  few lines standing in for a product (`?state=`). test/audit.test.ts "the help panel (D-136)" (13): keyboard (Enter opens a
  modal with the focus in the field, Escape closes and returns the focus), no capture no box, no list no "Mine sager", the empty
  send, a send with the intake's body and capture only when ticked, four failures (502, 429, 401, a throw) and a retry with the same submission_id, the cases' loading, rows,
  empty, failed and retry (configured through the queue), the one-row bar at 380 (light and dark) and at 1280, and ui-audit
  with `--basics-error` over twelve states (a 429 and a 401 among them) at 1280 and 380, light and dark: no finding. Before the CSS was built the bar tests
  failed (the trigger 83 px wide, its word shown) and the audit had 22 findings (the `dl`'s margins, the stacked rows clipping the
  dialog); on the way the audit caught a 46 px trigger (a 20 px glyph) and a 96 px textarea (field-shape), both fixed in the CSS.

## D-138: the touch floor is the hit area, not the drawn box; `row-menu`; ui-audit `hit-area` (0.106.0, 2026-12-08)

Context: the SpringML review's change B (coordinator `areas/ui/springml-rca-2026-12-07.md`, D2, D3, D5). At 560 px and under the kit grew
every small, ghost and icon-only button, and every chip, into a 44 px drawn, bordered box. In a title row the "..." of a list or table
row became a bordered 44 px square beside one line of text, and an app's own header button became a boxed square in a 48 px band.
Decision:

- **The hit area carries the floor.** In `@media (pointer: coarse), (max-width: 560px)` a `button`/`.button` with `.small`, `.ghost` or
  `.icon-only`, `button.switch`, Google's `button.gsi`, `.tooltip-trigger` and `.chip` get an out-of-flow `::after`: `inset-block` and `inset-inline` are
  `min(0%, calc((100% - var(--control-touch)) / 2))`, so the box is the larger of the drawn box and 44 px, centred on it, and a control
  that is already 44 px wide or tall gains nothing on that axis (no layout moves; `.tag-remove`'s overhang, D-65, by a pseudo-element
  instead of a negative margin, which would move the neighbours). `position: relative` is `:where()`, zero specificity: a rule that
  makes a button absolute or sticky wins and still anchors the area. Two hit areas that overlap (two icon-only buttons 8 px apart: 4 px)
  belong to the later one, so each tap on a centre picks its own button. The phone's 44 px `min-height` and the small control's
  padding and line-height stay only for the default-size button, `input`, `select` and the bar's controls, which are drawn boxes and
  have no pseudo-element, and the help button (a bar control, D-136) keeps its 44 px box. A `.ghost` that is not small is the default 44 px box, as before. ui-audit's `button-shape` phone table now holds the small and icon-small shapes at the small box (32 px, `--space-1` padding).
  The width query is the one the phone's floor already used; `(pointer: coarse)` adds the tablet that was left at 32 px.
- **Review fixes (same day).** `.icon-only` is `aspect-ratio: 1` (a 32 px square at its own height), and in an `.actions` row that holds a default-size button
  (the row stretches to 44) a small icon-only button is 44 wide too (it was a 32 x 44 slab; aspect-ratio cannot read a stretched height). The hit area's sideways inset stops at half the actions gap (4 px from the padding edge, 3 beyond the 1 px border): two
  neighbours 8 px apart never take each other's taps (2 px of dead zone between), and a lone 32 px icon is 38 px wide by 44 tall (inside `hit-area's 4 px slack). The last control of a row, `.row-menu`, has the full 44 x 44 on its outer side (and on the inner side when no control precedes it). `.row-menu` is
  pulled outward by `--space-2` so its glyph lines up with the row's text inset, and in a two-line list row (`li:has(> .grow .meta)`)
  it is `align-self: flex-start` with a margin that centres its box on the name's line box (body size x leading; one-line rows stay centred).
- **`.row-menu`**, `button({ icon: "more-horizontal", label: "", ariaLabel, variant: "ghost", small: true, rowMenu: true })`: a row's
  folded actions. On the phone or a touch screen it has no border and no fill (a muted fill on hover); it stays the small 32 px square,
  so a row's cell (vertical-align: middle) or list item (align-items: center) centres it on the title line, and `row-action-size`
  (D-135) no longer sees a 44 px square beside one line. On a mouse it is the ordinary ghost small icon button. Its class joined the
  base layer's button list and the phone list (test/button-geometry.test.ts keeps them equal).
- **A non-control never draws a button box.** The kit's instances of a button's radius on something that is no control, found by
  grepping `--radius-button`: `.org-picker-mark` (a 40 px muted square, inside the row that is the control), `.product-mark.small`,
  `.changed-value`, `.skeleton`, `.tooltip`, `.skip:focus`. None draws a button's 1px border, and each has a fill or no box of its own,
  so none is changed; `.tag` is a 999px pill with a hairline, a label's shape, not a button's. D3's bordered "F" is the shell's
  (`chrome.css`), not the kit's. `hit-area` is the check that catches a drawn-like-a-control box the other way round.
- **ui-audit `hit-area`** (basics rule, a warning; an error with `--basics-error`; `hitArea` in `@forspring/ui/basics-measures`, run in
  the page and each frame): at 560 px and under or on a coarse pointer, each shown control (button, `a.button`, `a.btn`, input, select,
  textarea, summary, `[role=button|switch|tab|menuitem]`) is probed 18 px left, right, above and below its centre (4 px inside the 44 px square, so a 36 px box passes) with
  `elementFromPoint`; a point that lands on the control, its label or another control passes. Not the corners (a rounded box does not
  take them), a bare checkbox or radio (its label is the target and ui's labels are a text line tall: left for a later step), an
  inline link in text (WCAG 2.5.8's exception), a control that is hidden, disabled or covered at its centre. It scrolls each control
  to the middle and puts the scroll back. Nothing at 1280 with a mouse.
- **Tests, red first:** `test/fixtures/hit-area.html` (a 24 px square, a 28 px icon, two 20 px buttons 2 px apart, all a product's own
  classed buttons) gives four findings at 380 and none at 1280; `hit-area-green.html` (ui's small, ghost and icon-only buttons, a
  link button, two chips and a row menu, a field, a select, a checkbox, an inline link) none at 380 and 1280, light and dark; ui's demo
  and buttons inventory none at 380. Against the old CSS the test pinning 32 px drawn and a 44 px `::after` fails (the small buttons were 44 px drawn).
- **Left:** a bare checkbox and radio at the floor (the label's height); the shell's own header and org mark (other repo); the
  "..." in the shell's `verbs.tsx` needs `rowMenu` or the `row-menu` class, then nothing else.

## D-139: the phone header's kit parts: `bare` icon control, `orgBadge`, ui-audit `looks-like-control` (0.107.0, 2026-12-08)

Context: the SpringML review's change C (coordinator `areas/ui/springml-rca-2026-12-07.md`, D2 and D3, changes 3 and 5). The shell's phone
header drew its nav button as a bordered 44 px box (a ghost small button, D-138's old floor) and the org's initials as a `span role=img`
with a hairline and the button's radius, which did nothing when tapped. The shell draws the platform's header controls; ui gives it the
parts so it writes no px.

- **`bare` icon control**: `button({ icon, label: "", ariaLabel, bare: true })` (a link with `href`) draws `ghost small icon-only bare`.
  The fewest new names: it is the existing icon-only small button with its box taken off, so it takes the focus ring, the hit area
  (a 44 px `::after` at 560 px and under or on a coarse pointer, D-138) and the base layer's button list for free, and `.row-menu` is the
  same idea plus the row's outdent. At rest no border and no fill; `:hover` a `--muted` wash; `:active` a deeper one
  (`color-mix` of `--muted` and `--foreground`); the glyph is `--text-content-h3`, as the bar's help button's. The new `menu` icon
  (Lucide's three lines) is its usual glyph. On the button inventory as a row (an icon-small shape).
- **`orgBadge(name, src?)`**, class `.org-mark`: the org's initials (or logo) in a `--space-8` muted circle, no border, 999 px radius (not
  the button's), `cursor: default`, `role="img"` named by the org. The existing `orgMark()` stays (an `aria-hidden` square inside the
  org list's row, itself the control). To make a mark clickable, put it inside a button or link.
- **No corner divider in the kit.** ui's bar draws no hairline between the bar and its corner; the one in the shell is `chrome.css`'s
  `.corner { border-inline-start }`, so the shell drops it on a phone. (`.brand .sub`'s divider is the product's sub-label, not the corner.)
- **ui-audit `looks-like-control`** (basics rule, a warning; an error with `--basics-error`; `looksLikeControl` in
  `@forspring/ui/basics-measures`; page and frames): an element that is not a control (not button, a[href], input, select, textarea,
  summary, label, option, a button-like role, tabindex or onclick, nor inside one) but has a border of at least 1 px on all four sides,
  visible, the corner radius of `--radius-button` (read from the page's tokens), and is at most 48 px tall and 12 em wide. Pills
  (`.tag`, `.chip`, 999 px) and cards (10 px) are not the button's radius, so are not read. Left out: tooltips, dialogs, menus,
  popovers, `code`, `kbd`, `samp`, `pre`, and a span with `.button` or `aria-disabled` (a disabled pagination step stands in for a
  button on purpose). Red `looks-like-control.html` (a bordered chip with `role=img`, a bordered status word) gives two findings at
  1280 and 380; `looks-like-control-green.html` (written by `looks-like-control-green.page.ts` from ui's helpers: `orgBadge`, a tag, a
  chip, a card, buttons and a link) none, light and dark; ui's demo and button inventory none.

- **`.row-menu` is borderless at every width (D-139, review).** The "..." had no border on a phone but a hairline box on a desktop, so the
  same control looked like two. It now has no border and no fill at rest at all widths, a `--muted` wash on hover, a deeper one pressed
  (`.bare`'s states), stays the 32 px square, and its 44 px hit area is still the touch block's. The outdent (`margin-inline-end:
  calc(-1 * var(--space-2))`) and the first-line placement in a two-line row moved out of the touch media query with it: they hold at
  every width. The button inventory's "A row's folded actions" row is measured at 1440 px, so it now measures the borderless box.
- **The phone filter's classes, for the shell's `narrowing.tsx` (D-139).** Class names are the API:
  - `sheet({ id, title, body, close, footer?, form? })` and `.sheet` (`.sheet-form`, `.sheet-header`, `.sheet-title`, `.sheet-body`,
    `.sheet-footer`): a native `<dialog>` that is a bottom sheet at 560 px and under (full width, anchored to the bottom, top corners at
    `--radius-panel`, at most 85dvh with a vh fallback, the body scrolls, the header and footer stay, the footer takes the bottom
    safe-area inset) and `.dialog`'s centred card above. `dialog()` could not do it: its body and actions are one fixed pair and the
    close is a word in the footer; `sheet()` is a header with an x (a form method="dialog", the focused control), a body and an
    optional footer, with an optional form around them. It opens from `dialogTrigger()` and `dialogScript()` as a dialog does.
  - `.filter-groups` > `.filter-group` > `.filter-group-label` + chips (a `ul` or `.filter-group-chips`): one grid, the label above its
    chips for every group (presets too), one type and one gap, the chips wrapping `--space-2` apart. A group is a `fieldset` with a
    `legend.filter-group-label`, or a `div` with a label.
  - `.chip-row`: one chip row that does not wrap, scrolling sideways, its end fading, snap to the chips. Put the active chip first or
    scroll it in; CSS cannot.
  - `.badge`: a count pill (primary fill, 20 px, tabular figures), hidden when empty, `[hidden]` or `[data-count="0"]`. The Filter
    button is `.button.small` (or `button.small`) with a `.badge` after its words: drawn at the small size, the 44 px hit area of any
    small button.
  Not done: a ui-audit measure that a group's label is above its chips on a phone (not a cheap one); the grid makes it the only layout.
- **Review fixes to the above (same day).** The org mark is a `--muted` rounded-square tile at `--radius-card`, so it never reads as the
  circular avatar (a tint of the accent is refused by notice.test.ts: only roles). Wrapped chip groups take a 12 px (`--space-3`) row gap on
  touch, so 32 px chips' 44 px hit areas meet and never overlap; the sheet header's close x is outdented to the 20 px gutter (hit area
  overhangs); `.bare` as the first or last child is outdented by `--space-2`; the sheet footer has a fade above it and its primary button
  fills the row on a phone; the group label is `--foreground`. The fixture's six chips, badge (6) and chip row agree.
- **Second review (same day).** The org mark has no container at all: bold initials in `--muted-foreground` with a `--space-2` gap
  before what follows, so beside the avatar it is an identity, not a second button (a logo keeps its picture). The sheet's close x has its
  glyph, not its box, on the 20 px gutter. The filter fixture's page is a `.wrap` (a 20 px gutter; the chip row starts on it). The chip-row
  picture is taken at both ends of the scroll so the badge's 6 matches the filled chips shown.
- **Third review (same day).** The sheet's close x box (32 px visible) ends on the 20 px gutter; its hit area overhangs. The chip row fades at
  each end that has more to scroll to (two `@property` lengths driven by a scroll timeline: `--chip-fade-start` 0 to `--space-6` over the
  first 24 px of scroll, `--chip-fade-end` 24 px to 0 over the last). The org mark is 600 at the meta size with a `--space-4` gap.

## D-140: slop rule `gaeldet-stavefejl`: "gældet" and "galdt" (0.107.1, 2026-12-09)

Context: AI-written Danish copy sometimes writes the past participle of "gælde" as "gældet" or "galdt". The right form is "har gjaldt".
- **Rule (da, warning):** `gaeldet-stavefejl` matches the words `gældet` and `galdt`; the fix says "skriv 'har gjaldt'". "Aftalen har gjaldt siden januar." and "Det gælder alle kunder." stay quiet.
- No other rule, config or API changed; the patch only adds an entry to the Danish list.

## D-141: the bar is one row on a phone by default; the product switcher and the help are icon only there (0.107.2, 2026-12-09)

Support issue: a SiteSpring page at 390 px on 0.104.0 drew the bar on two rows (the wordmark, "Products" and a boxed "Help" on the first, the avatar alone on the second). `bar()` without `oneRow` (D-132) wrapped, and the words of the two buttons filled the row. On 0.107.1 the same bar wraps at 320 and 360 px in English, and at 320, 360 and 390 px in Danish.
- **Default.** `bar()` and `shell()` add `bar-one-row` unless `controls` is given (a product's own markup in the bar may not fit) or `oneRow: false` is passed. The D-132 rules apply as they were.
- **Product switcher.** Its summary holds a `layout-dashboard` icon (`.bar-menu-icon`, hidden except in a one-row bar at 560 px and under) and the word (`.bar-menu-word`). On a phone in a one-row bar it is the icon alone, a `--control-touch` square with no chevron (D-138); the word is clipped, so it stays the accessible name. Above 560 px the markup draws as before.
- **Help.** Already icon only in a one-row bar (D-136); now that is the default.
- **Measured** (ui-audit fixture test `bar-one-row`, test/fixtures/bar-phone.{en,da}.html): wordmark, switcher, help and avatar on one row at 320, 360 and 390 px, en and da, the two buttons 44 by 44, nothing past the window; at 1440 px the words show.
- **Not done:** a long app name is not shortened (the wordmark keeps its width, D-132); a name longer than about 16 characters beside the three 44 px items can still run past 320 px. `oneRow: false` keeps the old wrap.

## D-142: one look for every bar item; the app name gives way, never sits under a button; ui-audit `bar-overlap` and `bar-one-look` (0.107.3, 2026-12-09)

Report: an iPhone at 390 px showed one app bar with three looks and an overlap: a menu button in a large box beside the end of the app name, a boxed org mark chip, a borderless apps icon, and a page header "..." in a large box. On 0.107.2 the same bar from ui's helpers (a long app name, a ghost burger, a ghost org chip, a bare apps icon, help, the person) drew boxes for the ghost buttons and the switchers, none for the bare one, and ran 24 to 92 px past a 320 to 390 px window.
- **One look, at every width.** In `.bar-inner`, `.switcher > summary` (org, products, person), the help button, `.bar-item` and any ghost, icon-only or bare button have a transparent border and no fill at rest, a `--muted` wash on hover and while a menu is open, the foreground colour, a 32 px box (`--control-height-small`; icon-only is a square) and 44 px (`--control-touch`) square at 560 px and under, so the hit area is the box. The person's avatar keeps its muted disc (a mark of who). A menu's panel and the help dialog are left alone. The switchers lose their outline on a desktop too: a bar that mixes bordered words and borderless icons is the report.
- **API.** `button({ bar: true })` is a bare icon control with class `bar-item` (also on `a.button` with `href`); `.bar-item` alone works on a product's own element (it carries the whole face). `button({ pageMenu: true })` is a page header's "..." (ghost small, `row-menu` so borderless at every width and the dots on the gutter, plus `page-menu`). ui has no page header component; the class names the intent.
- **No overlap.** In a one-row bar (the phone default, D-141) the brand is `flex: 0 1 auto; min-width: 0` and its `.word` and `.sub` are `overflow: hidden; text-overflow: ellipsis`; the org switcher gives way first (`flex-shrink: 1000`, D-132); buttons, `.bar-item`, the product switcher and help keep their width. At 320 px with five 44 px items the name is down to the doll (its link keeps the accessible name). The bar draws no divider between the app name and the menu button; one the shell draws is the shell's own and `bar-overlap` sees what it does to the boxes.
- **ui-audit `bar-overlap`** (basics rule, always an error, with or without `--basics-error`; `barOverlap` in `@forspring/ui/basics-measures`): the bar is `header.bar`, a `[role=banner]` or a page-level `header`; its items are the row's children (a `display: contents` wrapper replaced by its children, out-of-flow panels left out). Fails when two item boxes overlap by more than 1 px in both axes, when an item's drawn text (cut by every clipping ancestor, so an ellipsis counts as cut) lies under another item's box, or when an item's box runs past the window. Computed boxes only, no product class names.
- **ui-audit `bar-one-look`** (always an error; `barOneLook`): the bar's buttons, summaries, `a.button`, `[role=button]` and `.bar-item` (not plain links, fields or panels) are all bordered or all borderless. A border is a side of 1 px or more in a visible colour that is not the box's own fill. The minority is reported.
- **Tests, red first:** `bar-one-look-red.html` (a product's own boxed burger over the app name, a boxed chip, a borderless apps icon) fails both rules as errors at 320, 360, 390 and 1440. `bar-one-look.{en,da}.html` (written by `bar-one-look.page.ts` from ui's helpers, 'Acme CRM Support') fails both rules against the 0.107.2 `components.css` (window overflow at 320 to 390, a borderless apps icon among four bordered controls at all four widths) and passes with this CSS at 320, 360, 390 and 1440, light and dark, `--basics-error`.
- **Not done:** a bar of five items at 320 px shows the doll without the name; a product that draws its own bar with its own classes gets the rules, not the look.

## D-143: "Mine opgaver" in the bar, `taskRow()` and `chipFilter()` (0.107.4, 2026-12-09)

TaskSpring's first visible step (design of 8 Dec 2026): one checklist icon in every product's bar that counts what waits on the person, and the kit pieces of the page it opens. Kit only; the task record and its API are another package's.
- **`bar({ tasks })`.** `{ count, href, label?, current? }`; `shell()` and the React `Bar` take it. An `a.button.ghost.small.icon-only.bare.bar-item.bar-tasks` with the `clipboard-list` icon (already in the set, so no new icon name), placed right before the help button: wordmark, switchers, tasks, help, person. It is a bar item, so it has the one look (D-142) and keeps its width in a one-row bar (D-141). Icon alone at every width: a word beside it would be the one item that grows at 561 px and over, and the badge already carries the number. The accessible name is the item's only name, so there is no visible label to match (WCAG 2.5.3).
- **The count.** The page's `.badge` on the icon's corner (`position: absolute`, a `translate(25%, -25%)` nudge, a 2 px `--card` outline ring so it never merges with the icon in dark mode, no pointer events): 1 to 99 as the number, above 99 "99+", at 0 no element at all. A count that is not a whole number from 0 is 0. The badge is `aria-hidden`; the link's name says it: "Mine opgaver, 6", "My tasks, 6", "Mine opgaver, 99+". `label` replaces the words (Spanish: "Mis tareas"); the bar's own words are Danish and English only. `current: true` sets `aria-current="page"` and draws the icon in the accent.
- **`taskRow(o)`** returns a `list()` item: the title (its `id` is what the buttons' `aria-describedby` names, so three "Godkend" are told apart), a `.task-meta` line (kind tag, source tag, the due text, "Høj" danger tag, `flags`), and a `.task-by` line (who asked, "Se detaljer"). The due text is plain, or `today` (700 weight, ink, a clock) or `overdue` (700, `--danger`, a triangle): a shape and a word, never colour alone. An approval row ends with Godkend and Afvis as POST forms in an `.actions` group; any other row ends with `menu`. Use `list(rows, { stack: true })` so the approval's buttons sit on their own line on a phone.
- **`chipFilter(o)`** is a nav with a group's name above a wrapping row of `.chip`s, each with an optional count (`.chip-count`), the one in force `aria-current="true"`. On a phone the page shows one `.chip-row` and puts the other group in `sheet()` (D-139); the fixture does both.
- **Fixtures** (written by `node test/fixtures/tasks.page.ts`, held equal to the helpers' output by test/bar.test.ts): `tasks.da.html` (the list page with Danish stand-in data: two approvals, four tasks, count 6) and `bar-tasks.{en,da}.html` (the app bar with products, tasks at "99+", help and the person). ui-audit passes both with `bar-overlap`, `bar-one-look` and the basics as errors.
- **Not done / known:** the dark-mode primary colour (the badge and Godkend are `--primary-foreground` on `--primary`) is the kit's existing colour and has a lower contrast than the other roles; it is lead-brand's. The embedded `tasks({ source })` slice and the task detail panel are not drawn. A very long app name still gives way first (D-142), so five items at 320 px keep the doll without the name.
- **Warning notices are filled amber, system-wide.** `notice({ tone: "warning" })` is filled with `--strip-warn`, the strip's amber at full strength (it was an 18% / 9% tint), with its text, label, title and icon in `--strip-warn-foreground` (the D-48 roles): 4.7:1 in the light theme, 8.2:1 in the dark one (test/notice.test.ts computes both from the real tokens). Its action is an outline button in that colour. There is no option: every warning notice, the shell's "reported" band included, takes it. The toast takes the tone as its icon colour only and the tag as an outline, neither a fill, so they are unchanged; info, success and danger are untouched. A visual baseline that draws a warning notice changes with it.
- **The help panel decides by status, not reason (t4f, account#160).** `HELP_SCRIPT` matched `/rate_limited$/` and `"not_signed_in"` on a failed submit's `reason`, so every signed-in page carried those machine words and a product's "a raw code must not reach a person" grep failed. The script now reads `status` only (429 limited, 401 signed out); no reason code is in the script or the help markup (test/help.test.ts greps both). `reason` stays a field of `HelpResult` for the product's logs. A product that answers a rate limit with another status shows an ordinary failure with its `note`: use 429.
## D-144: the look rules are errors on platform-drawn parts, advice on an author's own (0.107.5, 2026-12-09)

Rule of the suite: look rules BLOCK on what the platform draws and advise on what an author chose. Until now `hit-area` and `looks-like-control` were warnings unless `--basics-error` was set, so a fault in the kit's own bar or panel passed a default run.
- **Platform-drawn** is decided per finding, from the element alone: it is inside `header.bar`, `.bar-inner`, `.sheet`, `.dialog`, `.help-panel`, `.notice`, `.chip-row` or `.filter-groups`; or it or an ancestor has an attribute named `data-platform-*` (the shell's marks, such as `data-platform-panel`); or it has at least one class and every class is one of the kit's component classes (`button`, `ghost`, `danger`, `small`, `wide`, `icon-only`, `row-menu`, `bare`, `bar-item`, `page-menu`, `help-trigger`, `chip`, `tag`, `badge`, `switch`, `org-mark`, and the status variants). A class of a product's own, or no class, is an author's element. No product class name is read.
- **Severity.** `basicsFindings()` makes a finding an error when `asErrors` (`--basics-error`), when the measure says `error` (as before) or when it says `platform`. The finding record gets `platform: true`; `BasicsFinding.platform` and `Finding.platform` are new, optional. `--basics-error` behaves as before.
- **The five rules.** `hit-area` and `looks-like-control` decide per element. `bar-overlap` and `bar-one-look` (D-142) were already always errors and now say `platform: true`. There is no audit rule named `bar-one-row` (D-132, D-141 are CSS and the `bar-one-row` fixture tests): a bar that wraps or runs past the window is caught by `bar-overlap`, an error.
- **`one-sided-border` (Peter: no one-sided accent borders anywhere; same decision, second commit).** A box with a border on exactly one side, 2 px or wider in any colour (a grey bar is still a bar) or of any width in a coloured border (channel spread over 24 of 255), is a finding: an error on a platform-drawn part, a warning on an author's element (an error with `--basics-error`). Allowed: a 1 px neutral line (divider, row rule, the bar's bottom rule); the bottom side of a link, button, `[role=tab]`, `[role=menuitem]` or anything in a `nav` or `[role=tablist]` (the current tab or nav item's underline); table parts and `hr`. A focus ring is an outline and is never read. `oneSidedBorder` in `@forspring/ui/basics-measures`. Tests (test/fixtures/one-sided-border{,-green}.html): amber left 3 px, grey inline-start 4 px, primary top 3 px, coloured 1 px line, and a kit notice turned into a bar (error); green: neutral 1 px divider, tab underline, bordered card, table rules, the kit's four notice tones (computed: four sides and a background). The rule targets a border on one side of a card, callout or quote container. It exempts the current nav item's underline (`aria-current`) and neutral 1 px dividers (the bar's rule, footer rules, list and table rules, anything inside a bar, header, nav, footer or table). A 1 px neutral line on the left or right of a box that sets its text off (padding on that side or a fill of its own) is a quote line and a finding, outside those parts; red fixture: a padded paragraph and a filled box with `border-inline-start: 1px solid var(--border)`; green: the bar's product-word divider, list and footer rules. The kit's CSS has no accent bar: its one-sided borders are 1 px `--border`/`--input` dividers (the bar's sub-name divider beside the wordmark is a divider inside the bar, not a container; `.help-case-answer`'s quote line was removed in this decision) and 1.5 px chevron corners (two sides, on pseudo-elements). The one bar in the package is the brand guide demo's `.bg-say` (demo/brand-sections.ts, 3 px grey inline-start inside a bordered card); the audit's own demo pages do not draw it, and it is now a muted box (`--muted` fill, no border, `--radius-card`, `--space-2` and `--space-3` padding), no baseline changed (the visual shots do not include the brand guide).
- **Tests, red first** (test/fixtures/platform-errors.html): the same two faults (a control forced to 24 px, a bordered box that is no control) in the kit's bar, in a `data-platform-panel` details, as a kit-classed control with a style override, and as an author's own element in `main`. Red on 0.107.3 (all warnings); green with this change: errors without the flag on the platform parts, a warning on the author's, an error on it with `--basics-error`.
- **Not done:** a classless `button` in `main` is the author's (the kit styles it, but nothing marks it as the kit's); a platform part outside the listed containers and with no `data-platform-*` mark stays advice until the shell marks it.

## D-146: the source lint, `pnpm lint:source`: the kit does not hand-draw a size or a colour (no version bump)

Context: kit lint gate G (Board card "Salg UI systemic fix"). Platform source drew its own values instead of the kit's tokens, and nothing failed. Decision: `scripts/lint-source.ts` scans `css/*.css` and the CSS strings, inline styles and string literals of `src/*.ts` (the theme functions `theme.ts`, `color.ts`, `family.ts` and the token files are exempt for colour) and fails ui-ci (a stage after `name-guard`) on three rules.
- **colour:** a `#hex`, `rgb()`, `hsl()`, `oklch()` (and kin) or named colour.
- **touch-floor:** a px `width`, `height`, `min-height` or `min-width` under 44 on `button`, `input`, `select`, `.chip`, `.badge`, outside a `::after`/`::before` hit area (D-138).
- **one-sided:** `border-left/right/inline-*` (any colour), or `border-top/bottom` with a non-neutral colour, on a selector naming a card, callout, notice, quote, alert, banner, note, panel, tile or toast (D-144). A neutral full-width divider and the 2 px active nav marker pass.
Existing legitimate hits are entries `{ file, rule, match, reason }` in `lint-allow.json`; they match by file, rule and text, not line. A stale entry or one without a reason fails the gate. Proof: `test/fixtures/lint-source-red.css` must be caught by all three rules (test/lint-source.test.ts), and the real tree is green.

## D-147: A customer tint keeps the delineation in dark too (0.107.6, 2026-12-10)

lead-brand. D-54 held the card a visible step over the tint's page in light only and called dark
unaffected. It is not: the dark page is the tint moved UP by the family's soft-to-page step (0.030 OKLab L),
so a lighter dark tint (a near-grey #1d1d1d, or any hue at L 0.22 and over) closes the page on the card,
and past L 0.25 puts the page above it. A sweep of 710 dark tints across hues, L 0.20 to 0.30, found 579
with a page under 0.035 from the card and no refusal. In light, white and every pale tint swept (hue every
15 degrees, L 0.95 to 1, chroma 0 to 0.04) were already refused, so light needed no change; its tests now
name #ffffff and #fcfffe.

- **`theme.tint.page_delineation` applies in both modes**: card minus page, signed, at least 0.025 in light
  and 0.035 in dark, the step `test/contrast.test.ts` holds the family to. The fix is the nearest passing
  tint at the same hue, as before, and every case's fix passes the rule. A dark tint derived from a light one
  is searched on the same rule, so it never lands on a closed page.
- The oracle's L3 law and the README row state both thresholds.
- **The demo's example dark tint moves** from #26211d to its fix, #1c1916 (the old one made a page 0.020 from the
  card), and the oracle's constructed dark tint from #1c2028 to its fix, #151921. `dist/` is rebuilt.

## D-148: the approval page's kit parts: `approval({ details, changes.groups, outcome.label, outcome.undo })`, `segmented()`, `revisions()` (0.108.0, 2026-12-10)

Context: a partner's design of the approval page (8 points; the coordinator's approval-page review of 8 Dec 2026). The design is
adopted, the draft's HTML is not (own colours, inline px, hand-drawn buttons: the RCA's D2/D5 class). The page is platform-drawn, so it is
built from the kit and the kit's look rules apply to it. Five kit parts; points 2, 3 and 5 already existed (facts, a warning effect, the
buttons).
- **`details`** (point 1): `{ label?, items: [{ label, value }] }`, a native `details.approval-details`, closed, after the facts and any
  `explain()` trail, before the buttons or the outcome; the explain fold's look (one shared rule), each value as `code`, broken anywhere
  so a long id never widens the card. "Tekniske detaljer" / "Technical details". The heading and the summary stay outside it.
- **`changes.groups`** (point 4): `{ groups: [{ label, items: [{ line, name? }], total?, moreHref? }] }`, one `.approval-group` per kind
  of change, its label with the count (`.approval-group-count`, in the page's number format) over its own ruled `.approval-changes` box,
  one change a row. The kernel gives one item per change and `line` is the whole sentence, which already names the thing ("Nyt felt på
  Aftale: Forventet lukket (dato)."), so the kit draws `line` alone; `name` ("Aftale") is only the caller's sort and group key and is
  never drawn (an earlier draft drew it over the line, which said the name twice). The count is the group's number of items, or
  `total`; the kit never reads or invents a count inside a sentence ("4 aftaler flytter med" is the sentence's own words). An empty group is left out; no group with anything in it is "Intet ændres.". The flat
  `{ items }` is kept as the simple case (the kit is public, so no break): a list of like things such as 14 reminders. `ApprovalChanges`
  is the union.
- **`outcome.label` and `outcome.undo`** (point 8): `label` replaces the status word ("Live nu"), `by` and `at` follow as before.
  `undo: { label?, action, fields? }` puts "Fortryd" / "Undo" after the line (`.approval-outcome-line`, wrapping) as a POST form with
  the caller's hidden fields: a `button({ variant: "ghost", small: true })`, not hand-drawn, so it has the kit's hit area on a phone.
  Approved only: a rejected or expired request has nothing to take back. The server keeps the undo window (until a newer version goes
  live, at most 7 days, for an app); `undo.until` is that window in the page's words, drawn under the line
  (`.approval-undo-until`), and the kit computes nothing from it.
- **`segmented()`** (point 6, and filters): `{ name, legend, options: [{ value, label }], value?, id?, hideLegend?, form? }`. Real radios
  in a fieldset with a legend, so it works with no script (arrow keys, the form posts `name=value`, a screen reader hears a radio group);
  it has no button of its own. The radio is clipped, not hidden, and keeps the focus; the ring is drawn on its label. Each label is the
  control's height (`--control-height`, 44 px) and at least `--control-touch` wide, so the hit area is the drawn box at every width (D-138,
  no `::after` needed). The row's box has the field's hairline and `--radius-input`, not the button's radius: a box of choices, and
  `looks-like-control` reads a button-radius box as a pretend button. The chosen segment is filled with the ink (as the chip in force).
  On a phone the row fills the width, the segments share it equally (`flex: 1 1 0`) but never shrink below their longest word
  (`min-width: auto` there: the 44 px floor overrode it and "administratorer" ran 1.3 px out of its box at 380, a `clip` error), and a
  long label wraps in its segment. An empty legend or no options throws.
- **The phone's facts stretch (a fix to D-24's layout).** At 560 px and under `.approval-facts` is a flex column that kept the wide
  grid's `align-items: baseline`, so each fact shrank to its content and a ruled box of changes stopped short of the card's edge (242
  of 316 px at 390). It is `stretch` now; the flat list's box on the components page had long enough items to fill the row, so no visual
  baseline changed.
- **`revisions()`** (point 7, also SiteSpring's and DataSpring's histories): `{ lang, id, items: [{ title, meta?, current?, restore? }],
  label?, currentLabel? }`, a `ul.list.list-stack.revisions`: the current row tagged with the success `tag()` ("I drift nu" / "In
  production"), every other row with `restore` a ghost small "Gå tilbage hertil" / "Restore this" in a POST form. No approval words and
  no role logic: who may go back (for an app: everyone who may approve) is the page's decision, made by passing `restore` or not.
  `button({ describedBy })` is new for it (`aria-describedby`), so ten equal buttons are told apart by their row's title.
- **No one-sided border.** The new boxes are full-box hairlines (`.approval-changes`, `.segmented-options`, the list); the folds and the
  rows use the kit's existing full-width neutral dividers.
- **Fixture:** `dist/demo/pages/approval.{da,en}.html` (demo/approval-page.ts), all five parts with invented data and the partner's own six change sentences word for word, in AppSpring's bar. Off
  the components page, so the visual baselines do not change. test/audit.test.ts runs ui-audit on it at 390 and 1440, light and dark,
  with `--basics-error`: no finding.
- **Words:** Danish and English, in the existing `AGENT` table (`details`, `undo`) and a new `REVISIONS` table.
- **Order:** this release follows 0.107.5 (#158, D-144) and the theme tint (#157, D-147); it merges after both.

## D-149: ai-slop is measured: a labelled corpus, precision and recall with floors (no version bump)

Context: the slop oracle (test/slop.oracle.test.ts) proves every listed form is found and nothing else is; it cannot say whether the list catches the slop a reviewer sees, or how often it flags clean copy. Decision: `test/evals/slop-corpus.json` holds 93 blocks of invented copy (Acme, Globex), 46 English and 47 Danish, each labelled slop or clean by a reviewer reading it against brand/voice.md, with the reason. `test/evals/slop.eval.test.ts` runs `findSlop` on each (flagged = at least one hit), prints precision and recall overall and per language with the missed slop and the false alarms by id, and fails below its floors. It runs in ui-ci with the rest of vitest.
- **First figures:** all precision 90.2%, recall 77.1%; en 90.0% / 75.0%; da 90.5% / 79.2%. Misses: stock mission and service sentences ("passionate about delivering exceptional experiences", "dedicated team of experts", "one-stop shop", "to new heights", "streamline your workflow", "brænder for", "helhedsorienteret", "kunden i centrum") and `in-todays` with two adjectives ("fast-paced digital landscape"). False alarms: `x-not-y`/`x-ikke-y` on a real limit ("free on Danish orders, not on orders abroad"), `ai-word` on finance "leverage", `selve` where it separates ("Selve huset er fra 1920").
- **Floors:** all 85% / 72%, each language 80% / 70%. A miss added to the corpus is a reason for a rule; lowering a floor is a decision. Labels come from reading, never from running the rules.
- **Not done:** no rule was changed in this decision; the misses and false alarms above are the next rules' work list.

## D-150: the dead-code check, `pnpm knip`: an unused file, export or dependency fails ui-ci (no version bump)

Context: tick 0of, approved by Peter (area 2). Nothing failed on dead code, and a package with a public API cannot tell by eye which export is dead. Decision: knip (`knip.jsonc`, exact-pinned dev dependency) runs as a ui-ci stage after `lint:source` and fails on any unused file, export, exported type or dependency. The entry points are the src files the package.json `exports` map and `bin` compile to (so every public export counts as used), the scripts, the demo, the Worker stub and the tests. `dist/` (committed build output) and `test/fixtures/` (text and pages the checkers read, not imports) are ignored; `axe-core` is ignored as a dependency because src/audit/audit.ts resolves it at run time. A new public entry goes in the exports map and in knip's `entry`.

The first run found 21 exports and types used only inside their own file (src/brand.ts, check/*, dtcg.ts, emit.ts, audit/types.ts); they are no longer exported. None is reachable through the exports map, so the public API is unchanged and there is no version bump; dist/ is rebuilt for the check and audit modules. Proof, red first: knip on the tree before the change exits 1 with those findings, after it exits 0.

## D-151: the browser scripts are typed TypeScript compiled to their string, BUTTON_SCRIPT first (no version bump)

Context: the `*_SCRIPT` constants in src/html.ts were untyped JavaScript in template strings, so nothing typechecked or linted the code every page runs. Decision (pilot, `BUTTON_SCRIPT`):
- The source is `src/scripts/button.ts`: strict TypeScript against the DOM (`tsconfig.scripts.json`, lib `DOM`, no Node types), still a script, not a module (one IIFE, no import or export), so the tests can run it with stand-in globals.
- `pnpm build` compiles it with tsc (`scripts/page-scripts.ts`, comments removed) and writes the JavaScript into the generated `src/page-scripts.ts` as `export const BUTTON_SCRIPT`. It does this before it imports anything from src/, because src/html.ts imports the file. src/html.ts re-exports the constant, so `@forspring/ui/html` keeps the same name and value kind (a string; its declared type is now `string` rather than the literal text). `dist/page-scripts.js` is new, imported by dist/html.js.
- `pnpm typecheck` runs `tsc -p tsconfig.scripts.json` as well; tsconfig.json excludes src/scripts/. test/build.test.ts fails when src/page-scripts.ts is missing or differs from a fresh compile.
- **Behaviour is the same, and the logic is the same text.** The emitted script differs from the old literal only in tsc's layout, a leading `"use strict"` (the script uses nothing sloppy mode changes), redundant parentheses and one trailing comma. Type-only syntax (`!`, `as`) is erased, so no fallback, no `String()` and no other code was added. Proof: both scripts compared with layout, `use strict`, parentheses and the trailing comma removed are equal. test/button-state.test.ts, test/micro.test.ts and the browser tests (test/buttons-browser.test.ts, test/micro-browser.test.ts) are green on the compiled text.
- **Next:** the other scripts (`DIALOG_SCRIPT`, `HELP_SCRIPT`, `TOAST_SCRIPT` and the rest of D-53's) move the same way: a file in src/scripts/, an entry in `PAGE_SCRIPTS`, and the file in `tsconfig.scripts.json`.

## D-152a: R2 (hit-area is monotone in a control's hit area) counts only the controls the rule measures (no version bump)

Context: ui-ci failed on fast-check seed 1367575834 (`test/audit-rules.property.test.ts`, R2): button (2,300) 54x10 hit 13, a tooltip, and a bare `[tabindex]` div; growing the tabindex box's hit area from 0 to 1 gave the button a hit-area finding. Decision: the rule is right and the property's premise was wrong. `hitArea()` measures and accepts as "another control" only its own CONTROL selector, where a bare `[tabindex]` (no role) is not listed (D-138: "[tabindex] with a click role"); a probe point that lands on one is a non-control, so a gap. R2 now picks the grown box from the controls the rule knows (`HIT_CONTROLS`, without bare tabindex). The seed stays fixed in the test and a plain regression test holds the three boxes. No rule changed, no dist change.

## D-153: the slop contrast rule also finds ", ikke som ..." / ", not as ..." (no version bump)

Context: Peter, reviewing a prospect deck (11 Dec), asked for the lint to catch "Software bygget til den måde, I arbejder på, ikke et standardsystem" and "Det kører i hverdagen, ikke som et projekt ved siden af". `x-ikke-y` and `x-not-y` (D-100, D-127) took a tail of at most three words after an optional article, so "ikke som et projekt ved siden af" (six words after "ikke") was missed.
- `x-ikke-y` and `x-not-y` take a second form after the comma: `ikke som` / `not as`, an optional article and up to five more words, then the sentence end. The first form is unchanged. No new rule id.
- Tests: both of Peter's sentences and an English form in `test/slop.test.ts` (hits), plain negations that must stay quiet ("Vi sender ikke noget, før du har sagt ja.", "Vi sender det ikke som pakke.", "We did not send it as a parcel."), and a sentence that goes on after the contrast ("..., ikke som gæst, så vi bad hende vente."), which is not the trailing cadence. The oracle catalog has one more listed form per language, at the end of the list (its histories pick entries by index).
- A sentence that ends on a full stop is needed, as before; the comma before "ikke"/"not" must follow one word.
- `dist/audit/slop.js` is rebuilt. No version bump: it goes in the next release.

## D-154: a multi-select combobox, `multiCombobox()`, with its model typed and tested apart from the page (no version bump)

Context: the kit had single choice controls (segmented, select, the kernel's combobox) and no way to pick several from a list a person searches. Decision: `multiCombobox()` in src/html.ts, `MULTI_COMBOBOX_SCRIPT` / `multiComboboxScript()`, the React `MultiCombobox`, CSS in components.css, a demo section (`#multi-combobox`: empty, three chosen, 60 options, at max, disabled, an option with no label). The contract, in short:
- **Markup:** `.multi-combobox[data-multi-combobox][data-name]` holds `label.mc-label`, `.mc-field` (one box: `ul.mc-chips` of `li.mc-chip` with `button.mc-chip-remove` "Remove {label}", then `input.mc-input` role combobox), `ul.mc-listbox` role listbox aria-multiselectable of `li.mc-option` (aria-selected, aria-disabled), `p.mc-help`, `p.mc-status` role status, and one `input[type=hidden]` per chosen value in order of choice, so a form works with no script for what was drawn chosen.
- **Keys (APG editable combobox, list autocomplete, multi-select):** typing filters by label, case- and accent-free, by prefix of the label or a word; chosen options stay in the list. ArrowDown/Up move and wrap; Home/End only in an open list with the caret at that end; Enter toggles, keeps the list open, clears the text; Backspace in empty text removes the last chip; Delete never removes; Escape closes, then clears. A chip's remove button is a real button before the input in tab order; the focus goes to the next one or the input.
- **Wire value:** the whole chosen set (replace, not patch), no duplicates, never above `max`, unknown values dropped. A blank label is drawn as the value with `mc-option-unnamed` / `mc-chip-unnamed`, in the status too: never blank.
- **Words:** Danish and English in the package (`Fjern {label}`, `{n} valgt`, `Højst {max}`...), sent to the script as `data-words`. The status says "Ines selected, 3 selected", "Ines removed, 2 selected", and the result count once typing pauses (500 ms).
- **Scale:** every option is drawn; at most 100 matches are shown with "{n} more: type to narrow".
- **The model is pure** (`src/scripts/multi-combobox.ts`: `reduce()` over filter, toggle, remove-last, the active index, the status text) and exported for tests. That made the file a module, so `scripts/page-scripts.ts` gained `module: true`: the compiled output loses its `export` words and is wrapped in one IIFE, and the build fails if it would still export or import anything. BUTTON_SCRIPT is unchanged.
- **Look:** the field is the input's box (hairline, radius, 44 px); the chip is the removable tag's pill and its x takes `.tag-remove`'s values, including the 44 px overhang on a phone (D-65), in rules of its own (test/components.test.ts reads `.tag-remove`'s block as it is); options are 32 px, 44 px on a phone or touch screen; the list is about 8 rows and scrolls, under the field at its static position, above it (data-up) when the room below is short. `.mc-chip-remove` joined the button box lists (D-109). `.mc-input` is not in the field box list (D-111): `.mc-field` is the box, so test/field-geometry.test.ts excepts it as it does `segmented-input`.
- **Tests:** test/multi-combobox.test.ts (the model, the markup, and the compiled script on a stand-in page, as test/button-state.test.ts does). The property tests and the real-browser keyboard test are a separate worker's (test/multi-combobox.property.test.ts, test/multi-combobox-browser.test.ts).
- **Not checked on this box:** no Chromium, so the demo audit, the visual baselines (the demo grew a section: they need `pnpm test:visual:update` on the dev host, every PNG looked at) and the brand PNG render did not run here; dist/ was built with the committed brand PNGs.
- **After main's D-155 (merged in):** `.mc-field` takes `--radius-control` (3 px) and keeps `--control-height`. The demo audit was red on the new section: form-rhythm measured the label to the input inside the box (13 px, 85 px under wrapped chips) and the fields 21 px apart, and control-gap saw the chips' x overhangs (D-65) overlapping. The look is right; the audit's observer was wrong. `.mc-field` now carries `data-control-box`, the audit's one marker for a composite control's drawn box: control-gap counts the controls inside one box as one control's parts (beside tabs, radios, a box inside a box and a framed group); form-rhythm measures the label to the box and takes the element that holds the box as the field (its label and help with it); control-radius and control-height measure the box in place of its parts (the input has no corner of its own, the x buttons are round). No waiver: an unmarked wrapper is measured by its parts, as before. Tests: test/fixtures/form-rhythm-composite.html (green) and -red.html (the same markup unmarked: red) in test/audit.test.ts, the observation shapes in test/audit-form-rhythm.test.ts, the box against its parts on the fake DOM in test/control-geometry.property.test.ts.

No version bump: it goes in the next release.

## D-155: one control radius and one control height (no version bump)

Context: on Peter's sign-in page an e-mail field (the input radius, 8 px) sat above a button (3 px): two corners in one form; Google's button beside them was 40 px tall and 4 px round, the other controls 44 px and 3 px.
- **One token, `radius.control` = 3 px (`--radius-control`).** Every control takes it: buttons of every variant, inputs, selects, textareas, the segmented control, the file input's button, the bar's controls, pressable chips (`.chip`, no longer a pill) and Google's button. Read-only tags, badges and avatars stay pills: they are marks, not controls. Card 6 and panel 10 are unchanged. The non-control boxes that used the input's 8 px (`.product-mark`, `.connect-code`, the theme preview's swatches) take the card's 6.
- **`radius.button` and `radius.input` are deprecated aliases** of `radius.control` (3 px both, so `--radius-input` drops from 8 to 3 for a product that names it) for one release; then lint:source refuses new uses. The non-control rules that read `--radius-button` (menu items, tooltips, the skeleton) keep it until then.
- **Google's button takes the control box:** `height` and `min-height` `var(--control-height)` (44 px) and `var(--radius-control)`. Google's branding guidelines set no fixed height and no radius; the button may be scaled with the logo's aspect kept and may be rectangular. Its colours and type are Google's, as before.
- **The guard is ui-audit, not radius-consistency**, which leaves controls out by design (D-130). `control-radius`: the controls of one container (the nearest `.card`, `.panel`, `dialog` or `main`, else the form, else the page) share one computed radius within 0.5 px. `control-height`: the kit's controls there share one height, apart from the small variant (class `small`, or `--control-height-small`, 32 px). Each finding names both values and both elements; both are errors (D-156). The multi-select combobox (D-154, built apart) must take `--radius-control` and the control height too.
- shadcn.css's button, input, select-trigger and textarea take `--radius-control`, and `RICH_SLOTS` with them; field-shape and button-shape read `--radius-control`.
- Tests: the sign-in shape red and green (test/fixtures/control-radius*.html, control-height*.html in test/audit.test.ts), property tests on a fake DOM (test/control-geometry.property.test.ts), dist/tokens.css (test/radius-control.test.ts), and every control class in the demo at one radius (test/control-radius-browser.test.ts).
- Tiles keep 8 px (t4g, on the baseline review): the product mark's 40 px tile is a mark, not a control. New token `radius.tile` = 8 px (8 is on the radius scale already, so the `radius` rule stays quiet), used by `.product-mark` only; the product-marks baselines are unchanged by this decision. `.connect-code` (an inset code box) takes the control's 3 px.

## D-156: control-radius and control-height are errors without --basics-error; an exemption is a decision (no version bump)

Context: the UI basics are warnings until a product turns on `--basics-error` (D-110), and the look rules are errors on what the platform draws (D-144). Two controls with two corners or two heights in one form are a broken page in any product, like a bar that overlaps itself (D-142). Decision: `control-radius` and `control-height` set `error: true` on every finding, so `basicsFindings` makes them errors whatever `--basics-error` says, on an author's element and a platform part alike. control-radius has a named exemption slot in its source (`EXEMPT`), for a control whose corner a vendor's brand rules fix. It is empty: Google's button takes the control radius, as Google's guidelines allow. A selector goes in it only with a decision that names the vendor's rule.

## D-157: ui-audit's basics findings are errors by default; a false alarm gets a waiver with a named reason; one headline counts every finding (no version bump)

- **Errors by default.** `basicsFindings()` makes every basics finding an error, on an author's element as on a platform part (D-110, D-144 made the author's a warning unless `--basics-error`); kit-class stays review. `--basics-error` is still accepted and changes nothing, so a product's existing CI line keeps running. No flag makes a basics finding a warning; `--skip`, `--rules`, `--only`, `--exclude`, `--ignore`, `--disable`, `--except` (ui-audit has none of them) naming a basics rule are refused, exit 2, `basics_rule_kept`.
- **Waivers.** A false alarm is waived in the repo's own `.forspring-ui-allow.json` (the forspring-ui-check file, `--allow <file>` for another): an entry `{ rule, page, selector, reason, owner, tick }` (`page` is the audited URL or its path) waives that finding only; it is listed, counted as waived and no longer fails the run. The run refuses (exit 2, `invalid_waiver`) a reason under 20 characters or holding "kit noise", "false alarm" or "by design", and an entry with no owner or no tick. A waiver that matches nothing is stale: a warning line in the text, `waivers.stale` in the JSON. forspring-ui-check's readers skip entries with a `page`.
- **Headline and report.** Every run (text, JSON `headline` and `counts`, the `--redlines` report) says "errors E, warnings W, for review R, waived V", and "0 findings" only when all four are 0. The report (now "ui-audit report") lists every finding of the run, alignment, basics and the kit's other rules, by page, waived ones greyed with their reason, the waivers applied and the stale ones, then the alignment crops. Without `--redlines` alignment review findings are still left out of the run (D-66).
- **Kit waivers.** None were needed: the demo and fixture tests that must be clean already assert no warning (D-110 onwards), so no demo page has a basics finding to turn into an error. A kit-owned waiver would take tick id `kw133`. The browser fixtures that draw basics faults on purpose expect errors now (test/audit.test.ts).
- **Tests.** test/audit-policy.test.ts (node, in test:ci): default severity, exit decision, waiver applied, each refusal, stale, rule-drop refusal, headline counts, the report; test/audit.test.ts (browser): the bin exits 1 on hit-area.html, then 0 with a waiver per finding. No rule's measure changed; dist/audit and dist/check are rebuilt.

## D-158: `card-flat`, an audit basic: a card in flow has no drop shadow and no gradient (no version bump)

Context: brand/README.md says cards are a 1 px border with no drop shadow, and tokens/shadow.json says elevation is for what floats; nothing in `ui-audit` checked it. Decision: a new basic, `card-flat` (`cardFlat` in `@forspring/ui/basics-measures`), a normal basics rule (same shape and wiring as `hit-area` and `radius-consistency`; severity follows the basics policy, nothing special-cased).
- **Surface:** the D-130 definition (draws a box, at least 48 x 32 px, narrower than its document; not a control, tag, chip, image or table part, nothing inside a control).
- **Finding:** a surface that does not float and has an outer `box-shadow` layer or a gradient `background-image`. Floating is: the element or an ancestor is absolute or fixed, a dialog, `[role=dialog|alertdialog|menu|tooltip]`, `[popover]`, `.popover`, `.menu`, `.toast`, `.tooltip` or `.sheet`. Message: `card "Pris" has box-shadow 0 8px 24px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)`; for a gradient `card "Plus" has a linear-gradient background; cards are flat (1 px --border, one plain fill): a gradient is not used on a card`. The card is named by its `aria-label` or first heading, else by its path.
- **Exempt by rule, not by waiver:** a zero-offset, zero-blur ring (`0 0 0 Npx`) on an element that is `:focus-visible` now; the kit's switch (`.switch`, `[role=switch]`, its thumb's `--shadow-raised`); a scroll cue (a gradient with `background-attachment: local`, the kit's `.table-wrap`). An inset 1 px edge is not exempt; nor is a ring on an element without focus.
- **Where it lives:** in `src/audit/basics-measures.ts`, appended at the end, not in a file of its own: ui-audit sends each measure's source into the page, and the export's test requires the built file to import nothing, so a measure cannot import a sibling file.
- Tests: `test/fixtures/card-flat-red.html` and `card-flat-green.html` with an audit test (browser, on GitHub); `test/card-flat.test.ts` runs red and green in Node over a fake DOM, with two fast-check laws (a clean layout, flat or floating, never finds; adding a blurred shadow or a gradient to a card in flow always finds, naming the card and its numbers); `cardFlat` is in the no-throw law of `test/audit-rules.property.test.ts`.
- Not run here: the browser audit test and a run over the kit demo and brand guide (no Chromium on this box). Read in the CSS: the kit's own shadows are `--shadow-overlay` on floating layers, `--shadow-raised` on the switch thumb, and the scroll-cue gradients on `.table-wrap` and `.sheet-body`; the Google button's shadow is on a control.

## D-162: text-wrap: headings balance, running text pretty, and the audit checks the computed value (no version bump)

Context: a lone last word and headings of uneven line length depend on the window's width, so fixing them page by page never ends (Peter, t4g). The kit already set `balance` on h1 to h3 and `pretty` on `p` (D-134); the rest of the headings and the running text had nothing.
- **The kit sets it once, in the base layer of `css/components.css`.** `text-wrap: balance`: h1 to h6 and the kit's title classes (`.notice-title`, `.data-state-title`, `.dialog-title`, `.sheet-title`, `.approval-title`). `text-wrap: pretty`: `p`, `li`, `dd`, `figcaption`, `blockquote`, `.hint`, `.notice-body`, `.approval-summary`, `.prose`. The bare elements carry the data-kit guard (D-112). Not on table cells, buttons, labels, inputs, code or pre (single-line chrome has nothing to balance; pre keeps its breaks). The brief's `.card-title` is not a kit class, so it is not in the list.
- **A rich app takes it from `css/shadcn.css`.** A rich app (shadcn, SpringML pages) loads `theme.css` and `shadcn.css`, never `components.css`, so `shadcn.css` carries the same two lines in `@layer base`, at zero specificity (`:where(h1..h6)` balance, `:where(p, li, dd, figcaption, blockquote)` pretty): a Tailwind utility or an author's class still overrides. Found by the `--rich-app` audit tests on #183. Test: test/components.test.ts.
- **ui-audit `text-wrap`** reads the computed `text-wrap-style`: a heading (h1 to h6, `[role=heading]`, the title classes) must be `balance`, running text (p, li, dd, figcaption, blockquote) `pretty` or `balance`. One finding per distinct selector path and kind on a page, naming the element and its computed value; the fix is "set text-wrap: balance (headings) or pretty (running text)". Left out: inside code, pre, kbd, samp, textarea, `[contenteditable]` or svg; an element that cannot wrap (`text-wrap-mode: nowrap`); one with no text of its own (a li that holds only a p); text of one word or under 12 characters; and a region's own kit (`[data-kit]` outside a `[data-forspring-ui]` island, which draws its own text, D-112).
- **Always an error**, like control-radius (D-156): `error: true` on every finding. It is in the policy's `BASICS_RULES` list (D-157), so no option drops it, and a false alarm gets a named waiver in `.forspring-ui-allow.json` like any basics finding.
- Tests: test/fixtures/text-wrap.html (red) and text-wrap-green.html and the browser tests in test/audit.test.ts, the demo and button inventory with no finding, the CSS in test/components.test.ts, the export and always-an-error in test/basics-measures.test.ts.

## D-166: the org list's choice rows are not controls for control-height or control-gap (no version bump)

Context: lead-sitespring's bump PR (kit 0.109.0) got `control-height` errors on /device and /oauth ("64px tall beside a 44px button") and `control-gap` warnings ("1px apart") from the kit's own org list. `.org-picker-row` (the rows of `orgList()`, `orgPicker()`, `chooseOrgPage()`) is a two-line list row of about 64 px, divided from the next by the list's 1px `li + li` border. It is a choice row, not a control box.
- **control-height skips `.org-picker-row`** (`src/audit/basics-measures.ts`). A real control drawn 64 px tall (a kit-classed div button) beside a 44 px one is still a finding.
- **control-gap counts two `.org-picker-row` controls of one `.org-picker-list` as one composite** (`src/audit/page.ts`, with the segmented-group and tab cases), so their 1px separator is not a gap. A row beside another control (a button under the list) is still measured.
- The component's CSS is unchanged.
- Tests: `test/fixtures/org-picker-rows.html` (the kit's list markup, three rows, a 44 px button in the card) and `org-picker-rows-control.html` (64 px non-row control, green twin), three browser tests in test/audit.test.ts named D-166; the first two fail on main.

## D-163: five text and motion rules from the Impeccable trial, in our engine (no version bump)

Context (lead-brand t4g, 11 Dec 2026): `impeccable@4.11.1` (Apache-2.0, 62 rules) was run beside ui-audit on five public pages and the kit demo; the trial table is kept in the factory's own notes, not in this repo. The faults it found and we missed were about text shape and decoration, none about alignment or spacing. Decision: port the ideas of five rules, written from their descriptions and the trial's examples in our engine (a measure in `basics-measures.ts`, computed styles and boxes of one document, run in the page and each frame, our thresholds and words); no code was taken, and NOTICE credits the catalogue. All five set `error: true`: errors without `--basics-error`, as D-156.
- `oversized-h1`: the h1's font size above 72 px (the marketing ladder's top), or its box over 45% of the window height, or over 90 characters at 40 px or more.
- `gradient-text`: `background-clip: text` over a gradient with a transparent fill.
- `bounce-easing`: a cubic-bezier with y1 or y2 outside 0 to 1, or a `linear()` stop outside it, on an element that runs an animation or transition; a rotate-only infinite spinner is exempt. Per-keyframe easing is not read.
- `tight-leading`: p, li, dd, blockquote, figcaption or td of two lines or more under 1.3 times its size; `line-height: normal` is not read.
- `skipped-heading`: a jump of more than one level, or a first heading below h2; presentation, hidden and closed-details headings do not count.
- Not ported: cream-palette (it is our Paper, D-118), straggler and unbalanced-heading (text-wrap in the base CSS, D-162), and the rest of the 62.
- Tests: red and green fixtures per rule (test/fixtures/<rule>*.html, test/audit.test.ts).

## D-164: the site profile, `ui-audit --profile site` (no version bump)

Context: two more rules of the trial are real tells on a marketing site and the kit's own pattern on a product screen (the demo's product cards, the notice label, D-44). Decision: a profile option, `app` (default, today's behaviour) or `site`. `site` adds `icon-tile-stack` (a 24 to 64 px rounded-square icon tile directly above a heading in three or more sibling cards; `.product-mark` exempt) and `kicker-above-heading` (a small tracked or upper-case label directly above an h1 to h3 in two sections or more; `.notice`, `.notice-label` and one hero `eyebrow` exempt). Both are always errors (D-163's rule). The profile is for sites on SiteSpring, never the kit's product screens; `--marketing` (the type ladder) is separate and may be combined. `iconTileStack` and `kickerAboveHeading` are exported from basics-measures but are not in `basicsMeasures()`, which stays the app profile.

## D-165: a menu and tabs for a React app: `Menu` and `Tabs`, and their classes (no version bump)

Context: a single-page app on shadcn (DataSpring's console) had no kit part for a row's "..." menu or for tabs; the SPA class list (spa-classes, Gaps 1 and 2) said to hand-draw both. Decision: two kit parts, each a React component and the classes it draws, so an app that keeps its own components uses the same classes.
- **Menu.** `Menu`, `MenuTrigger`, `MenuItem`, `MenuSeparator` (src/react-menu.ts, exported from `@forspring/ui/react`): controlled (`open`, `onOpenChange`, `onSelect(value)`), the WAI-ARIA menu button pattern. The trigger is a real `<button>` with aria-haspopup="menu", aria-expanded and aria-controls; the panel is `role="menu"` named by it; the items are real `<button>`s, or `<a>` with `href`, `role="menuitem"`, out of the Tab order. Keys: ArrowDown or a click opens on the first item, ArrowUp on the last; the arrows move and wrap; Home, End; a letter goes to the next item starting with it; Escape and a choice close and focus the trigger; Tab closes and moves on from the trigger; a press outside closes and leaves focus alone. A disabled item is `aria-disabled`, reached by the arrows, chosen never (the pattern's advice); the kit still prefers leaving it out.
- **Where the panel is.** A native `popover="manual"` in the top layer (a table's scrolling frame, which a row menu lives in, would cut an absolute panel), placed by the component with `position: fixed` under the trigger, its start edge on the trigger's, flipped above when there is no room below and more above, lined up on the trigger's end edge when it would pass the window's, its height capped to the room so it scrolls inside. CSS anchor positioning is not on in every Chromium the suite meets, so the placement is script: `placePanel()` in src/roving.ts, a plain function. `hidden` goes with the popover state, so a closed menu stays hidden where the popover's UA style is missing.
- **Tabs.** `Tabs`, `TabList`, `Tab`, `TabPanel` (src/react-tabs.ts): controlled (`value`, `onValueChange`), the tabs pattern with automatic activation: the arrows move and choose, wrapping, in the page's direction; Home and End; only the chosen tab has tabindex 0. Tabs are `<button role="tab">` with aria-selected and aria-controls; every panel is drawn (`role="tabpanel"`, aria-labelledby its tab, tabindex 0, `hidden` but the chosen), so every aria-controls names an element and a panel's form keeps its text. Ids come from `useId()` and the value, written as `idPart()` (no space, no clash).
- **Classes.** `.menu-panel` (not `.menu`: that is the shell's nav), the bar menus' surface: `--popover`, 1 px `--border`, `--radius-card`, `--shadow-overlay` (it floats; card-flat exempts it), `--space-1` padding that is the rows' only inset (menu-row-inset). `.menu-item`: the small control's height (`--control-height-small`) and corner (`--radius-control`), no box at rest, the `--muted` wash on hover and focus, the ring drawn inward; `.menu-item-danger` the danger colour on the words; `[aria-disabled]` muted; `.menu-separator` a 1 px `--border` line. `.tab-list` a row that never wraps and scrolls sideways (`overflow-x: auto`), a 1 px neutral line under it; `.tab` the connect panel's tab look (D-19): muted words, ink and an inset 2 px `--primary` edge rule when chosen (a shape, so not colour alone; a 2 px border under forced colours, which drop box-shadow), the ring inward so the scroller does not cut it. On a phone or a coarse pointer every menu row and tab is `--control-touch` tall and a tab at least as wide. `menu-item`, `menu-item-danger` and `tab` join the button box list (D-109) and the phone's touch floor list.
- **The demo** draws both with the components (renderToStaticMarkup, an id prefix each) in "Menu og faner": a row's "..." menu with a link, buttons, a disabled item, a separator and a destructive item, a toolbar's "Eksporter" menu, and six tabs. The demo page has no React, so a few lines of its own script stand in for the components (open, place, keys, close), for a person and for ui-audit's popover probe, which opens each menu and measures it. ui-audit over the demo: 0 errors, 0 warnings at 1280 and 380 px, light and dark.
- **Tests.** test/roving.test.ts (Node): the key laws, type-ahead and placement, with fast-check laws (next then previous returns; a placed panel stays in the window, within the gap, across its trigger), and the usage.md lines. test/react-menu.test.ts and test/react-tabs.test.ts run the components in happy-dom (a new dev dependency, in test:ci): the aria wiring and every key law above. happy-dom has no layout or popover API: the panel's place is held by placePanel's tests and by ui-audit on the demo. The demo's new section changes the visual baselines; they are regenerated on purpose, not here.
- **Tests, in Chromium** (test/react-menu-browser.test.ts, excluded from test:ci, on the page harness shared with test/react-dialog-browser.test.ts in test/helpers/react-page.ts): the real `Menu` and `Tabs`: a row menu in a scrolling table frame opens in the top layer under its trigger, start edges lined up; a trigger near the window bottom flips the panel above; one at the right edge lines up on its end edge; the panel stays in the window at 1280 and 380 px; Escape, Tab and a press outside; the arrows on tabs. No behaviour, CSS or baseline change.
## D-173: product-name and chrome-tone, two audit basics for brand/README.md sections 2 and 7 (no version bump)

Context: the inventory (evidence-INVENTORY.md rows 21 and 24) found two sentences of the brand guide no check held: the product names are written Forspring, Spring, SiteSpring, DataSpring, AppSpring, PulseSpring, FlowSpring (and BrainSpring in text), and product chrome has no exclamation mark and no emoji (Peter, t4g).
- **`product-name`** reads the visible text nodes of the page and each frame. A joined name that matches case-insensitively but is spelt otherwise (`Sitespring`, `SITESPRING`, `Data Spring`, `Pulse spring`, `app-spring`) is a finding, `text says "Sitespring"; write SiteSpring`, one per distinct (spelling, right spelling) on a page. Not flagged: "for spring" (English; only the joined `forspring` is the name), "Spring" and "spring" alone, "Springs", text in code, pre, kbd, samp, script, style, svg, textarea, option, `[data-slop-ok]` and `[data-user-content]`, attribute values and URLs (only text nodes are read), a word that is an address, path, e-mail, flag or package name (a dot and a letter, `/`, `@`, `:`, `_`, a hyphen beside the name, a leading `$`, `~` or `--`), an all-lower-case command of at most five words that starts with the name (`sitespring deploy`), and the text of a link whose href holds the lower-case form.
- **`chrome-tone`** reads the text nodes inside chrome: button, link, `[role=button|tab|menuitem]`, th, label, legend, summary, caption, `.notice`, `.toast`, `[role=alert|status]`, dialog and sheet titles, `.data-state`, `.chip`, `.tag`. An exclamation mark (also the full-width one) or an emoji is a finding, `button "Gem!" has an exclamation mark; product text has none (brand/README.md section 7)`. An emoji is an Emoji_Presentation character or a pictograph with the variation selector U+FE0F: the copyright sign, TM, arrows and check marks that draw as text are not. Skipped: the slop lint's skip list (SLOP_SKIP_SELECTOR, copied into the measure because a measure runs in the page and cannot import; a test holds the two equal) plus `[data-user-content]`, the mark for a customer's own words. A paragraph of body copy, a heading outside a dialog and a table cell are not chrome. Em dashes stay with the slop lint. One finding per distinct (selector path, text).
- **Always errors**, in `BASICS_RULES` (D-157), in the page and each frame; a false alarm gets a named waiver.
- Tests: `test/fixtures/product-name-red.html` and `-green.html`, `chrome-tone-red.html` and `-green.html`; five browser tests named D-173 in test/audit.test.ts (the fifth runs ui's demo and button inventory); the export, always-an-error and the skip-list equality in test/basics-measures.test.ts.

## D-169: ActionButton and LinkButton, the React button for an app (no version bump)

- **What.** `ActionButton` (src/react-button.ts, exported from `@forspring/ui/react`) is a real component: `children`, `onClick`, `type` ("button" unless given), `disabled`, `busy`, `variant`, `size`, `iconOnly` with a required `aria-label`, `className` after the kit's classes, `ref` as a prop, and the rest (data-*, aria-*, id, name, value) on the `<button>`. `LinkButton` (src/react.ts) is the same for `<a class="button ...">` with `href` through `safeHref`.
- **Why.** A single-page app (DataSpring's console) could not use `Button`: it is `fromHtml(button(props))`, so it has no handler, children, ref, className or passthrough.
- **Naming.** The old `Button` stays and works as before (a product may use it, and D-5 says add, never rename); the new one is `ActionButton`, the button that does something in the page, next to `LinkButton`, the one that goes somewhere.
- **Same markup.** It draws button()'s classes in its order (variant, small, icon-only) and its attributes; test/react-button.test.ts compares the two per variant and size. No CSS was added. The kit has no outline or secondary look: `ghost` is the quiet bordered one, so `variant="secondary"` is ghost.
- **Busy.** `aria-busy="true"` and the kit's `.spinner` before the words, no kit script; a press is ignored and the button stays focusable. It has no `.button-progress` wrapper (the tree would change and lose focus when `busy` flips), so the progress cursor is not drawn.
- **React 18.** `ref` as a prop is React 19; on 18 pass no `ref` (the peer range is still >=18).
- **Tests.** The click, disabled and busy tests are in test/react-button-browser.test.ts (a browser, excluded from test:ci).
- **Number.** Written as D-161 on branch kw140/react-button; D-161 went to another rule, so it lands as D-169 (D-167 and D-168 are held by other branches in flight).
- **asChild** (lead-dataspring's ask: a router Link drawn as the kit's button). `ActionButton` and `LinkButton` take `asChild`: the one child element is the button, Radix Slot's merge, no wrapper. The child takes the kit's classes, then `className`, then its own; its own props win; an `on*` handler runs the child's first, then ours unless the child called preventDefault; both refs get the node (React 19 reads the child's ref from its props, 18 from the element). A `<button>` child keeps button()'s markup (no `button` class, `type="button"` unless it has one, `disabled` the attribute); any other child (an `<a>`, a router's Link) takes `class="button ..."` as button() with `href` does, and `disabled` is `aria-disabled="true"` (the CSS draws both the same) with the press stopped: no handler runs and the default is prevented, so a link or a router does not navigate. `busy` stops the press the same way and puts the spinner inside the child before its own children. A text child or more than one is refused (React's `Children.only`). The merge is `slot()` in src/react-button.ts, not exported from the package.
- Tests: test/react-button.test.ts (every variant and size with an `<a>` child against button() with `href`, a `<button>` child, a router-style Link, class order, disabled, busy, the refusals), test/react-button-dom.test.ts (happy-dom: no wrapper, handler order, a child's preventDefault, busy and disabled links do not navigate, both refs, a Link that navigates after our onClick) and test/react-dialog-browser.test.ts (Chromium: an asChild link's click runs our onClick and navigates, a busy one does not). The children of `asChild` are optional in the types only so that `createElement(C, props, child)` typechecks; with no element child it throws.

## D-170: ActionDialog, the controlled React dialog (no version bump)

Context: lead-dataspring's console (React on shadcn) asked for a Dialog with `open`, `onOpenChange`, `children` and `onConfirm`. The kit's `Dialog` is `fromHtml(dialog())`: closed, opened by DIALOG_SCRIPT from a link, no handlers.
- **Name.** `Dialog` keeps its meaning (D-5: add, never rename); the new one is `ActionDialog`, next to `ActionButton`. An app may import it as `Dialog`.
- **Markup.** dialog()'s, with `alert` when `destructive`: `<dialog class="dialog">`, `h2.dialog-title` (the accessible name, aria-labelledby), `div.dialog-body`, `div.dialog-actions` with the safe action first (an ActionButton, ghost, 44 px) and the confirm after it (primary, or `danger` when destructive). `role="alertdialog"` and aria-describedby the body when destructive (D-23); with `description`, a `<p>` first in the body and aria-describedby that. No close x (dialog()'s rule; the sheet has one). No CSS was added: `.dialog` already floats on `--shadow-overlay` with the ::backdrop dim, and card-flat leaves a dialog alone.
- **Controlled.** `open` true is `showModal()` (never the `open` attribute, which is a non-modal dialog with no trap and no Escape), false is `close()`. The dialog never changes its own state: the safe action and Escape call `onOpenChange(false)` (the `cancel` event is prevented, so a parent that keeps it open keeps it open); a close the browser makes anyway (Chrome lets a second Escape with no activation through with no cancel event) is reported the same way, and if `open` stays true it opens again. `onConfirm` is called on the confirm and does not close: the parent sets `open` false, after the work (`busy` makes the confirm busy) or at once.
- **What DIALOG_SCRIPT does, done here.** Focus on open goes to the safe action (showModal() alone takes the first field of the body; React does not write `autofocus`). On close focus goes back to the element that had it when the dialog opened (and on unmount while open), and the forms in the dialog are reset. A press on the backdrop does nothing (D-23: a choice is left by a button or Escape). It needs no page script; it renders on the server too (closed), as the demo does.
- **Words.** The kit ships Danish and English (`lang`, required, as confirmDestructive's). The safe action's default is the confirm's "Behold" / "Keep" when destructive and the help panel's "Luk" / "Close" otherwise, through `dialogWords(lang)` in html.ts; no word was added. The kit has no generic "Confirm" / "Bekræft", and a confirm that says what it does is the kit's rule, so `confirmLabel` is required with `onConfirm` (the types say so).
- **React 18.** Works; the safe action is found from the footer's element, not by a ref on the button.
- **Demo.** A last section, "React-knap og dialog" (visual name `react-dialog`): an asChild link, and the dialog drawn by ActionDialog on the server, opened by its trigger through the page's dialogScript (the page has no React) or `?open=react-dialog` for the audit. Its baselines are new and made in the runner; no existing baseline moves.
- Tests: test/react-dialog.test.ts (happy-dom: the markup against dialog(), the words in both languages, the names, showModal not show, focus on the safe action, the safe action, the confirm, busy, Escape, a parent that refuses, the backdrop, the forms reset, unmount while open, open from the first render) and test/react-dialog-browser.test.ts (Chromium: the real Escape key, the focus trap, focus back on the opener, the backdrop press, the page behind inert; ui-audit on the demo with the dialog open, no errors).
## D-171: looks-like-control no longer reads the segmented control's box as a pretend button (no version bump)

Context: a worker put `segmented()` on a real page and `ui-audit` gave a `looks-like-control` error on `div.segmented-options` (113 x 46 px at 1280, a 1px border and the 3px control radius). D-148 gave the box the field's radius so the rule would not read it; D-155 then gave every control one radius (`--radius-control`, 3px) and the segmented box took it, so it matched the rule's test exactly.
- **Which side was wrong: the rule.** The box is a group of real controls (radio inputs and their labels, each segment the full control height); tapping it does something. Changing its border or radius would break D-155's one-radius rule.
- **Fix (`looksLikeControl`, `src/audit/basics-measures.ts`):** an element is left out when it holds at least one `input[type=radio]` and every one of its element children is a radio input or a `label` with a `for`. By structure, not by class name, so a product's own radio group is covered, and a box of spans, a styled div, or a radio box that also holds a stray span is still an error. The component is unchanged.
- Tests: `test/fixtures/looks-like-control-segmented.html` (the markup `segmented()` writes) and `looks-like-control-segmented-fake.html` (a span look-alike, a styled div, a radio box with a stray span); two browser tests named D-171 in test/audit.test.ts. The first fails on main (the box, at 1280 and 380, light and dark); the second passes before and after and proves the exemption did not open the rule.

## D-183: the modal dialog's dim is proven to cover the viewport; the dark dim made visible (no version bump)

Context: a picture of the kit dialog showed the dim stopping halfway down a tall page. In a browser the native `::backdrop` is `position: fixed`, inset 0, in the top layer, so it cannot follow the page; this needed a test, and a look for any path where it is not so. (Numbering: t4g holds D-174 to D-181 and D-182 is left free, so this one is D-183.)
- **Paths.** Every kit dialog and sheet opens with `showModal()`: `dialogScript()`/`DIALOG_SCRIPT` (html.ts), the help panel's script, `ActionDialog` (react-dialog.ts), the demo and the fixtures. The only non-modal thing is `.dialog-page`, the no-script confirm page: a `<section>`, not a `<dialog>`, in the flow by design (no dim wanted). No kit path opens a `<dialog>` with `show()` or the `open` attribute, so none lacks a `::backdrop`; a product that does it itself (docs/usage.md already says never) gets no dim, no trap and no inert page. No CSS changed for the geometry.
- **Test** (`test/dialog-backdrop-browser.test.ts`, Chromium, `test:browser`; fixture `test/fixtures/dialog-tall.html`, a 4000 px page; PNG reader `test/helpers/png.ts`). At 1280x800 and 390x844, light and dark: the dialog is `:modal`; the computed `::backdrop` is `fixed`, top/left/right/bottom `0px`, width and height the viewport; viewport screenshots at scroll 0, 1500 and the very bottom, read at the four corners and the middle of both edges against the same page without the dialog; the point and the link behind are covered (elementFromPoint, a real click does nothing).
- **Measured, light.** Page luma 241 becomes 146 at every point and every scroll (144 at the mid edges on the phone): 39% darker, well over the 25% asked. The dim is the full viewport at the top, the middle and the bottom.
- **Finding, dark (fixed).** The dark dim was `--background` at 45%, and the page's own ground is `--background`: luma 30 stayed 30 (29 at the phone's mid edges), zero levels at every point. The dim was real and covered the viewport, but on the bare page it changed nothing.
- **Fix.** `.dialog::backdrop` and `.sheet::backdrop` are now `light-dark(color-mix(in srgb, var(--foreground) 45%, transparent), color-mix(in srgb, black 55%, transparent))`. The light value is unchanged (foreground at 45%); dark dims towards black at 55%.
- **Measured, dark, after.** Page luma 30 becomes 13 at every point and every scroll at 1280x800 and at 390x844 (12 at the phone's mid edges): 17 to 18 levels darker, well over the 8 asked. The former `test.fails` is now a plain test: every point more than 8 levels darker than the page, in the same four cases as the geometry.
- **Baselines that move.** Every dark visual screenshot with an open dialog or sheet. Today that is four: `dialog-open-{forspring,sitespring}-{1280,380}-dark` (82% of pixels differ at 1280, 52% at 380). Light shots and every shot without an open dialog or sheet do not change; the confirm and approval pages use `.dialog-page` (in the flow, no dim) and no demo page opens a sheet. Baselines are regenerated in the GitHub runner, not here.

## D-159: the audit's `block-gap`: the gap between two blocks is a rhythm token, and one container keeps one (no version bump; a warning first)

Context: `stack-rhythm` (D-41) needs two gaps to compare and `off-scale` (D-42) accepts any step of the 4 px scale, so two cards 36 px apart passed both. The brand README asks for "equal gaps in a stack or a rhythm token" and marketing.md for one section rhythm.
- `block-gap` (`blockGap` in `@forspring/ui/basics-measures`, a normal basics rule, in the page and each frame): in a `main`, `section`, `article`, `aside`, `form`, `.card`, `.panel` or `[data-slot="card"]`, the drawn vertical gap between two consecutive in-flow blocks is within 1 px of `rhythm.help` 4, `field` 8, `actions` 8, `stack` 16, `flow` 24 or `section` 48. Two blocks are compared with the token set, not with each other. A container whose gaps are two different tokens ("16 here, 24 there") is one more finding, on the container.
- Measured on the boxes, so a margin collapse is read as drawn. Not read: the gap after a heading (the kit sets its margin), the two sides of an `hr` or separator, a pair side by side or wrapped (no horizontal overlap), a gap of 1 px or less, a container that is a table or list or sits in a nav, bar, menu, popover, tooltip or dialog, and a container that shares out its free space (`justify-content: space-between`, `space-around`, `space-evenly`).
- Under `--marketing` only, `blockGapMarketing` reads a `section` that is a direct child of `main` or `body`: its padding above and below is `space.16` (64 px) on a wide window and `space.10` (40 px) at 560 px and under, within 1 px; a side with no padding of its own is left to the content.
- Severity: a WARNING in ui-audit (the one basics rule that is not an error, an exception to D-157), until the count per product is known; the lead flips it to an error after the count is reported. `basicsFindings` makes `block-gap` a warning; it is not in the policy's `BASICS_RULES` on purpose.
- Tests: `test/fixtures/block-gap-red.html` (36 px; 16 then 24), `block-gap-green.html`, `block-gap-marketing-red.html` and `-green.html`; the browser test in `test/audit.test.ts`; `test/block-gap.test.ts` in Node over a fake DOM, with four laws (a stack on one token is clean; one gap on no token is always a finding that names it; two tokens in one container is always a finding on the container; a heading, a rule, a side-by-side pair and a gap of 1 px or less are never read); `test/basics-measures.test.ts` holds the rule's tokens equal to `tokens/geometry.json`.
- The rule lives in `src/audit/basics-measures.ts` with the others: that file's export imports nothing, so a separate file would have to be inlined into it.
- `dist/audit/*` is rebuilt with `tsc -p tsconfig.audit.json` and `tsc -p tsconfig.html.json`. No version bump.
- The kit's own tests of its demo and brand guide ignore `block-gap` (and only that rule, `ownPages` in test/audit.test.ts) until tick 7s6 moves their gaps onto the rhythm tokens.

## D-160: ui-audit `face-by-role`, Archivo Condensed for display and Space Mono for code only (no version bump)

Context: brand/README.md section 5 and brand/marketing.md give each face one job: Archivo Condensed for display (headings at 700 to 900 and the wordmark), Space Mono for code and quoted identifiers, and the marketing eyebrow. Nothing in the audit read it, so a paragraph in Condensed or a label in Mono passed.

- **The rule.** `faceByRole(root)` in `@forspring/ui/basics-measures`, a normal basics rule (`face-by-role`; an error, like every basics finding since D-157; the page and each direct frame). The face is the first family of the computed `font-family`, on an element with text of its own. Archivo Condensed is a finding on running text (a `p`, `li`, `td`, `dd`, `label`, a button label, a text node of 40 characters or more, or one set on two lines or more) and on a heading (`h1` to `h6`, `[role=heading]`) under weight 700; a heading at 700 to 900 passes, however long. Space Mono is a finding outside `code, kbd, samp, pre, [data-mono]`, except the marketing eyebrow (`.eyebrow`, `[data-eyebrow]`), which must be upper case at 13 px. Text in an `svg` (the wordmark paths) is a drawing and is left out. One finding per element, at most 20.
- **Finding.** `p uses Archivo Condensed (display only: headings 700 to 900)`, `label uses Space Mono (code and identifiers only)`; the text is quoted in `expected`.
- **README.** brand/README.md section 5 said Space Mono is "never labels"; marketing.md sets the eyebrow label in Space Mono. The rule follows marketing.md for the eyebrow only, and the sentence says so.
- **Specimen marker.** A deliberate Space Mono specimen (a type or code sample in a guide) is marked `data-mono` on the element, or sits in `code`, `kbd`, `samp` or `pre`; there is no other marker, and the brand guide uses `data-mono` for its specimens. A hero kicker is an eyebrow only at the marketing size (13 px, `--text-marketing-eyebrow`, upper case): at `--text-chrome-meta` (12 px) it is chrome text and takes Archivo. A type specimen of EITHER face in a brand or type guide takes `[data-specimen]` (face-by-role is skipped inside it and no other rule is); never use it for running product text; `data-mono` stays for Space Mono in code-like output.
- **Where it lives.** In `src/audit/basics-measures.ts`, not its own file: the built `dist/audit/basics-measures.js` must import nothing (test/basics-measures.test.ts), and a product runs it in its own frame.
- **Test, red first:** `test/fixtures/face-by-role-red.html` (a paragraph and a button in Condensed, an h2 in Condensed at 400, a label and a paragraph in Mono, an eyebrow in lower case at 12 px) and `face-by-role-green.html`; `test/audit.test.ts` runs both in the browser (GitHub). `test/face-by-role.test.ts` runs red and green here over a fake DOM, with law F1: a clean page never has a finding, and adding one fault always does.
- No version bump.

## D-161: `row-control-baseline`: controls in one row share one label baseline (no version bump)

Context: brand/README.md section 6 says "a row of controls shares one height and one baseline", and nothing measured the baseline. `control-text-centre` (D-42) centres a label in its own box; a provider button drawn 40 px beside a 44 px button, tops aligned, passes it twice and still puts the two labels 2 px apart. Decision: a basics rule (`rowControlBaseline(root)` in `@forspring/ui/basics-measures`, rule `row-control-baseline`, run in the page and in each frame like the others; severity as the other basics, nothing in the severity code changed).
- **Group:** controls (button, input, select, combobox, `.button`, `a.btn`, `a.chip`, `[role=button]`; not checkbox or radio) in one container (the same parent), not nested in another control. A ROW: boxes overlap vertically by more than 0 and are at most 24 px apart sideways. Controls that touch (under 1 px) are one box and are not joined. Stacked controls that overlap horizontally are a column of fields and are not compared. Controls on different flex lines do not overlap vertically, so they are not one row (the same grouping as `plainBaselineSpread`, D-126).
- **Measure:** each control's label ink centre, cap top to baseline with the canvas font metrics, as `control-text-centre` (page.ts) finds it; an icon-only control uses its svg's centre; an input or select its box's middle. A row is a finding when its highest and lowest centres are more than 1 px apart; one finding per row, naming the two controls in document order: `"Fortsæt" and "Send" in one row have label centres 2.0 px apart (y 360.5 and 362.5)`; expected "one baseline: same control height and padding".
- **Exempt:** a container that is a segmented control or button group (`role` group, radiogroup, tablist, toolbar, `.segmented`, `.button-group`, or a box bordered on four sides); a `.small` control beside a normal one (a height finding, D-155); a textarea; a control whose label runs over more than one line.
- **Where it lives:** in src/audit/basics-measures.ts, at the end of the file, not in a file of its own: the built basics-measures.js imports nothing (test/basics-measures.test.ts) so a product can bundle it into a frame.
- Tests: test/fixtures/row-control-baseline-red.html and -green.html with an audit test (test/audit.test.ts, browser, runs on GitHub); test/row-control-baseline.test.ts runs red and green, the exemptions and two fast-check laws (a row aligned on its middle never gives a finding; one control moved 2 to 10 px always does) over a fake DOM in Node; the rule is also in R1's no-throw list.
## D-206: the React export names are a recorded list: add, never rename (no version bump)

Context: DataSpring's console and the shell import `@forspring/ui/react` by name; lead-dataspring and lead-ui agreed (follow-up 9) that a name is added, never renamed, as a rename breaks a product on a kit bump (D-5, D-165, D-169, D-170).
- **The list.** `REACT_EXPORTS` in test/react-exports.test.ts holds every run-time export of src/react.ts, sorted. A recorded name that is gone fails with "export <name> removed from @forspring/ui/react: add a new name, never rename (D-206)"; a new name not yet recorded fails with "record <name> in REACT_EXPORTS", so an addition is deliberate. The same names must appear in dist/react.d.ts (dist is committed, D-2), so a forgotten build fails too. Types are not in the list.
- **Docs.** docs/usage.md has one table of the React components: name, what it draws, its decision.
- **Number.** D-206, lead-ui's number after the ranges D-182..D-205 were handed out (D-174 is held by another branch).
- No export was renamed or removed, no CSS or demo changed.
## D-199: the demo's section order is a recorded list; a section before the last recorded one fails (no version bump)

Context: a demo section put in the middle of `demo/index.ts` shifted every later section's screenshot by a fraction of a pixel, about 80 visual baselines changed, and main went red twice. `SECTIONS` in test/visual.test.ts only checks that each heading has a shot name, not the order, and runs in Chromium only.
- **Decision:** `test/demo-order.test.ts` (Node, in `test:ci`, no browser) parses `demoPage()` with happy-dom, takes the h2 of every top-level section of `main` in page order, and compares with the recorded `DEMO_ORDER`. The recorded list must be a prefix of the page's; a moved or missing heading fails with `demo section <name> moved: new demo sections go last (D-32, AGENTS.md)`, and a new heading after the last recorded one fails until it is added at the end of `DEMO_ORDER` in the same PR.
- The demo is not reordered, `SECTIONS` and the baselines are unchanged, no CSS change. AGENTS.md points to the test under the visual baselines rule.
## D-198: the React Menu and Tabs classes are platform-drawn, and one test holds the copies equal (no version bump)

Context: D-144 decides per finding whether the platform drew an element (inside KIT_PARTS, under a `data-platform-*` mark, or every class in KIT_CLASSES). D-165's Menu and Tabs draw `.menu-panel`, `.menu-item`, `.menu-item-danger`, `.tab-list` and `.tab`, none of them listed, so a fault in the kit's own menu was only advice.
- **Lists (`src/audit/basics-measures.ts`).** `.menu-panel` and `.tab-list` join KIT_PARTS; `menu-item`, `menu-item-danger` and `tab` join KIT_CLASSES. The copies stay self-contained in `hitArea`, `looksLikeControl` and `oneSidedBorder` (the function source is sent into the page, so it cannot import). `.menu-separator`, `.tabs` and `.tab-panel` are not controls and sit inside or beside the listed parts, so they are not added.
- **What a menu row does with the other measures** (read before adding): `hitArea` reads a row by `[role=menuitem]` / `[role=tab]` and, on a phone or coarse pointer, wants the 44 px hit area; the row is `--control-height-small` (32 px) drawn and `--control-touch` tall there (D-165), so it passes, and a row forced to 24 px is a platform-marked error. `controlHeight` has its own class list (`KIT`) which has no menu-item or tab, so a classed row is "the author's" there and is never compared with a 44 px field; adding it would make every menu row a finding, so it is left alone. `looksLikeControl` skips anything inside a control or `[role=menu]`, and a row has no border, so the new classes change only the `platform` mark.
- **One test.** `test/basics-measures.test.ts` extracts every `KIT_PARTS` string and `KIT_CLASSES` set from `src/audit/*.ts` with a regex and expects them all equal (and to hold the five new names), so the next hand edit cannot miss one. kw149 (tick c9h) adds `large`, `link`, `selected` by hand; it was not on main when this was written, so it must add them to every copy and the test will say if it misses one.
- **Fixture and test.** `test/fixtures/platform-menu-errors.html`: a 24 px `.menu-item` inside `.menu-panel`, a bare `.menu-item`, `.menu-item.menu-item-danger`, a bare `.tab`, and a product-classed tab inside `.tab-list`; the test in test/audit.test.ts ("D-198") expects five hit-area errors, each `platform: true`. No product class name added; `css/components.css` untouched.

## D-220: `ControlledMultiCombobox`: the multi-combobox for a React app that keeps the chosen values in state (no version bump)

Context: the React `MultiCombobox` (D-154) draws the server markup once; an app that holds the chosen values in state had no way to feed them in and read them back (DataSpring console, tick 1gb). Decision: a second export, `ControlledMultiCombobox` in `src/react-multi-combobox.ts`, with `value` and `onValueChange`, drawing the same markup as `multiCombobox()` from the D-154 model (`createModel`, `reduce`, `initState`), so the page script never acts on it (a React root is never in the script's `lives`). The static `MultiCombobox` stays; the export is added to the recorded list (D-206), never renamed.
- **Props.** `label name options value onValueChange max? hint? placeholder? required? disabled? lang? id?`. `hint` is the helper's `help`. There is no `error` prop: the helper draws no error markup yet (D-184 adds it to the helper); the controlled one follows when the helper has it.
- **Test.** `test/react-multi-combobox.test.ts`: happy-dom, and `renderToStaticMarkup` equal to `multiCombobox()` for the same inputs.
- **Known gap.** `multiComboboxText(lang)` returns a new object on each call, so the words and the model are rebuilt on every render; memoising on `lang` is tick-sized and does not change output.
- Number: D-220, lead-ui's range for new entries after D-206 (D-207 to D-219 are lead-brand's).
## D-176: `status-needs-word`, an audit basic: a status is never colour alone (no version bump)

Context: brand/README.md (lines 115 and 147) says a status is text or an icon with a word, never colour alone; `ui-audit` did not check it. Decision: a new always-error basic, `status-needs-word` (`statusNeedsWord` in `@forspring/ui/basics-measures`, in `basicsMeasures()`, run in the page and in each frame). Two finds:
- **A bare status mark:** an element 4 to 16 px wide and high, side ratio 0.7 to 1.4, with a solid background (alpha 0.9 or more) equal within 3 per channel to `--success`, `--warning`, `--danger`, `--destructive`, `--signal-ok`, `--signal-warn`, `--signal-down`, `--signal-off` or `--strip-warn` (each read through a probe element placed beside the mark, so `light-dark()` and `[data-theme]` resolve where the mark is), with no text, no accessible name (`aria-label`, `aria-labelledby`, `title`, an img `alt`, an svg `<title>`, or hidden helper text) and no rendered word of 2 characters or more (or `aria-label`/`aria-labelledby` on an ancestor, e.g. an icon-only button) in the nearest ancestor within two levels. A `tr`, table, list, `nav` or `main` stops that climb, so a dot in a status column does not borrow the row's other cells. Message: `a 10 px red dot carries a status by colour alone: add the word (or an icon with a label)` (`square` for a square one).
- **An empty pill:** a visible `.tag`, `.pill`, `.badge`, `.signal` or `.notice` that shows no text and holds no labelled icon (an `[aria-live]`, `[role=status]` or `[aria-busy=true]` slot is left out): `an empty .tag pill carries a status by colour alone: put the word in it (or an icon with a label)`.
- **Left out by rule:** a mark with a `clip-path` (the kit's `.signal-mark.warn` triangle and `.down` diamond are a shape, which is a second cue), a hollow mark (transparent fill), `[data-swatch]`, `.swatch` or a class containing "swatch", a legend (`.legend`, `[data-legend]`), `[data-slop-ok]`, controls, images and svg parts. `--info` is not a status colour here (it is the link-adjacent blue).
- **Not caught:** a status drawn in a colour that is not one of the tokens (a hard-coded hex), a pseudo-element dot (`::before`), and a dot in a cell whose own parent or grandparent shows unrelated text.
- **Writes to the DOM:** the probe span is appended beside a candidate mark and removed at once (the other basics only read); it can reach a page's MutationObserver. False-alarm risks: a status-colour circle used as a presence ring or legend dot without a `legend` class, with its label in another cell (waive it).
- Tests: `test/fixtures/status-needs-word-red.html` and `-green.html` with an audit test (browser); `statusNeedsWord` is in the export list test and the no-throw law of `test/audit-rules.property.test.ts`.
## D-175: `doll-min-size` and `one-lockup`, two brand basics (no version bump)

Context: brand/README.md section 2 and marketing.md say the smallest doll is 16 px tall and a surface shows one lockup; nothing checked either. Decision: two always-error basics (D-157's rule), in `basicsMeasures()`, every profile, run in the page and each frame.
- **`doll-min-size`:** a rendered mark under 16 px tall (0.5 px tolerance) is a finding, `the doll is 12 px tall; the smallest is 16 px`. A mark is an `svg.mark`, a `.product-mark` tile (read as the tile, so the doll inside it is not read twice), `[data-forspring-mark]`, an `img` of `/brand/<product>/mark|logo|icon-512` or whose file name has "doll" as a word (`doll.svg`, `brand-doll@2x.png`; not `dollar.svg` or `dollhouse-hero.webp`), or a background image of one. Not read: a favicon `<link>`, `.app-logo` (the customer's picture), anything not rendered, in defs, symbol, mask, clipPath or pattern, or in a region's own kit.
- **`one-lockup`:** a lockup is `[data-forspring-lockup]`, a `.brand` link that holds a doll or an app icon (`.brand:has(> svg.mark, > .app-icon, > .app-logo)`), the inline logo (`svg:has(> path.word)`), or an `img` of the brand `logo` file or a file named for a lockup as a word. A bare `.brand` (a "brands we carry" grid), a bare `.word` (split-text headings) and `.lockup` are not counted: they are generic class names (review t4g, F2). More than one in the page body is one finding naming the count and the first three. Not counted: inside `.bar`, `footer` or `[role=contentinfo]`, a `[data-lockup-sample]` figure (the brand guide's light and dark pair, now marked in demo/brand-visual.ts), `.product-mark` tiles, hidden ones. A doll alone and the suite grid's tiles are not lockups: only marks with a wordmark count.
- **Known gap, not changed here:** `.product-mark.small` draws a 12 px doll (`--space-3`) in a 24 px tile, under README's 16 px. The rule reads the tile (24 px), so the kit passes; making the inner doll 16 px is a CSS and baseline change, a tick of its own (review N2).
- Tests: `test/fixtures/doll-min-size*.html` and `one-lockup*.html` with browser tests in test/audit.test.ts (also over the demo, the button inventory and the brand guide), the export and always-error tests in test/basics-measures.test.ts, both in the no-throw law of test/audit-rules.property.test.ts.
## D-174: `vague-link-text`, an audit basic: a link or button must name where it goes (no version bump)

Context: brand/README.md says never "Klik her" or "Læs mere", and WCAG 2.4.9 (Link Purpose, Link Only) asks for a link purpose a reader can tell; nothing in `ui-audit` checked it (lead-brand t4g, 11 Dec 2026, evidence inventory row 31).
- **The rule** (`vagueLinkText` in `@forspring/ui/basics-measures`, run in the page and each frame): a `a[href]`, `[role=link]`, `button`, `[role=button]` or `input[type=button|submit|reset]` whose accessible name is on a short list, compared lower-cased, trimmed, with a trailing arrow, chevron, ellipsis, colon or full stop taken off. Danish: klik her, læs mere, læs mere her, se mere, mere, her, link, tryk her, kom i gang her. English: click here, read more, learn more, more, here, link, this link, details.
- **The accessible name is computed:** aria-labelledby wins, then aria-label, then the content (visible text, an image's alt, a nested aria-label, and a visually hidden suffix such as `<span class="sr-only">om priser</span>`), then an input's value, then title. So "Læs mere" plus a hidden "om priser" is fine, and an aria-label that is itself vague over a longer visible text is not.
- **Left out:** the kit's `.row-menu` kebab (`button({ icon: "more-horizontal", ariaLabel: "More", rowMenu: true })`, D-138) and any control with `aria-haspopup` (a menu button named "More" is a convention, and the kit's own button inventory has one); a control whose aria-describedby text is longer than its name and not vague; one inside an ancestor with aria-labelledby that resolves (a card pointing at its heading); `[data-slop-ok]`; hidden controls; a region's own kit (`[data-kit]` outside a `[data-forspring-ui]` island, D-112). One finding per distinct selector path and text on a page.
- **Finding:** `<a> "Læs mere" says nothing out of context: name where it goes ("Læs om priserne")`. Always an error (`error: true`, in `BASICS_RULES`, D-157); a false alarm gets a named waiver.
- Tests: `test/fixtures/vague-link-text.html` (red) and `vague-link-text-green.html`, three browser tests in test/audit.test.ts, the export and always-an-error in test/basics-measures.test.ts. Headings are not in scope.
## D-172: `focus-ring` and `accent-heading`, two audit basics (no version bump)

Context: brand/README.md says "focus is always visible, drawn with --ring" (section 7) and "the accent is for one thing per view: the action or the key word. Never decoration" (section 4); nothing in `ui-audit` checked either. Decision: two new basics (`focusRing`, `accentHeading` in `@forspring/ui/basics-measures`), wired like `card-flat` and `text-wrap`: run in the page and in each direct frame, in `BASICS_RULES`, always errors (`error: true`, D-157: a false alarm gets a named waiver, no flag drops it).
- **`focus-ring`** focuses each focusable control in the page with keyboard modality (`focus({ focusVisible: true })`, so the page's `:focus-visible` rules apply; focus, and the caret and selection of a field, go back afterwards) and reads the computed style. A visible indicator is an outline of 2 px or more in a colour that is not transparent, or an outer box-shadow layer with a spread of 2 px or more; its colour is within 10 (largest sRGB channel difference) of `--ring`, or has 3:1 against the surface behind it. `outline: none` with nothing in its place is the finding: `<a> "Pris" shows no focus ring: draw it with --ring (outline: 2px solid var(--ring))`. One per selector path. Left out: a field whose wrapper (within three levels) is `:focus-within` and draws an outline or box-shadow ring; a skip link that is still off the window or 1 px small once focused; disabled and `[inert]` controls.
- **`accent-heading`** reads each heading (h1 to h6, `[role=heading]`): its computed colour equal to `--primary` or an `--accent-<name>` token a stylesheet defines, with no child painting another colour, is wholly in the accent: `heading "X" is wholly in the accent colour; use one accent word, never a whole heading`. `--accent` itself is the kit's neutral hover surface and is not read. One accented child among other text (the allowed key word), a heading inside `.notice`, `.tag`, `.signal` or `[data-tone]`, and a heading inside a link are left out.
- **Review fixes (same decision).** An outline with an offset of 0 or more, and an outer box-shadow ring, is drawn outside the border edge and is read against the ground around the control; only a negative offset is read against its own fill. Every outer box-shadow layer is judged and one that is `--ring` or has 3:1 passes (a Tailwind `ring-offset` puts the background-colour layer first). A field also passes when its next-sibling `label` or `label[for]` draws the ring. `focusRing` is not in `basicsMeasures()` (it moves focus, so a product's check on a live page must not run it): it is ui-audit only, run after layout and axe, and it puts back the focus and the caret and selection of the field the person was in. `accent-heading` ignores an accent token whose colour is the body's text colour. Both are in the no-throw property law's `DOM_RULES`.
- Tests: `test/fixtures/focus-ring-red.html` / `-green.html` and `accent-heading-red.html` / `-green.html`, five browser tests in test/audit.test.ts named D-172 (they include the kit's demo and button inventory with no finding, light and dark, 380 and 1280), the export and always-an-error in test/basics-measures.test.ts.
## D-178: alt-says-nothing: an image alt that says nothing is an error (no version bump)

Context (lead-brand t4g, 11 Dec 2026, inventory row 35): axe proves an `img` has an alt; it does not read it. An alt that is the file name ("acme-team-photo.png", "IMG_0042") or one generic word ("Screenshot", "Image") is a screen reader reading noise in place of the picture.
- **`alt-says-nothing`** (`src/audit/basics-measures.ts`, `altSaysNothing`) reads each visible `img` with a non-empty alt and reports it when the alt is: a filename (ends in an image extension, or a camera or export name such as `IMG_0042`, `DSC_1234`); the same text as the src's file name, with or without its extension (compared with case, dots, dashes and underscores folded), but only when that name is short or numbered (at most two words, or a run of 3+ digits), so a descriptive slug such as `team-at-the-spring-meeting.webp` with the same alt is fine, and never for a `data:` or `blob:` src; an OS screenshot name with a date-time tail ("Screenshot 2026-01-01 at 10.15.32"); or only a generic word, optionally followed by a number ("Screenshot 2"). The word list is `GENERIC` inside the function, in one place: screenshot, image, picture, photo, logo, icon, graphic, img, banner, hero, placeholder, thumbnail, avatar, untitled, and Danish billede, skaermbillede, skærmbillede, foto, ikon, grafik. An alt of several words that contains one ("Screenshot of the inbox with three open cases") passes.
- **Left out:** an empty alt (a decorative image, as the standard says), an img with no alt attribute (axe's), `role="presentation"` or `none`, `aria-hidden`, `hidden` and invisible images.
- **Always an error** (D-157): `error: true`, in `BASICS_RULES`; a false alarm gets a named waiver. Run in the page and each frame, like card-flat.
- Tests: `test/fixtures/alt-says-nothing-red.html` (four images) and `alt-says-nothing-green.html` (the same four with real alts, a decorative one); `test/alt-says-nothing.test.ts` runs the word list and the src comparison in Node over a fake DOM (D-178).
## D-177: page-head, the site profile checks the head of a page (no version bump)

Context: a marketing page shared or found in search shows its description, canonical address and og image; a head with one missing or wrong reads as unfinished (brand triage, inventory rows 29 and 42). Decision: `page-head` joins the site profile (D-164) as an always-error rule (D-157: waivers by named entry only). Per page: `meta[name=description]` present, 1 to 160 characters; `link[rel=canonical]` present, on the page's origin, no `.html` or `index` in its path; `og:url` present, absolute (the Open Graph protocol requires it: Facebook, LinkedIn and Slack do not resolve a relative one) and equal to the canonical; `og:image` present, absolute, not an SVG (no major scraper draws one: a png or jpeg, webp where supported), loaded and at least 1200 px wide at a ratio of 1.91:1 within 0.02 (so 2400 x 1260 passes; the platforms' rule, not exactly 1200 x 630). The image is measured from the page's origin or an origin the run allows with `--allow-origin`; the audit answers any other origin empty and never fetches it, so a CDN image is measured only when the CI line names the CDN. Addresses resolve against `document.baseURI`. One finding per missing or wrong tag, naming it. Not read: that descriptions are unique across pages (needs a multi-page run). `pageHead` is async (it loads the image), runs in the page only (a frame has no head), and is exported from basics-measures but is not in `basicsMeasures()`. D-number given by lead-brand; renumber at merge if it collides.
- Tests: test/fixtures/page-head-red.html (four faults, four findings) and page-head-green.html (none), page-head-2x, -cdn and -relative.html, og-1200x630.png, og-2400x1260.png and og-800x400.png (the test server writes its origin over `__ORIGIN__`); test/audit.test.ts and test/basics-measures.test.ts, "D-177" / "page-head".
## D-180: `asset-format`, a site-profile rule: fonts swap, images are svg, webp or avif at display size (no version bump)

Context: papercut inventory row 27 (brand, k68). A slow marketing site is mostly its fonts and its images, and Lighthouse is a run we do not want in the audit. Decision: a basics rule `asset-format` (`assetFormat` in `@forspring/ui/basics-measures`), read in the page and in each frame, added to the **site profile** only (D-164), so `basicsMeasures()` and the app profile are unchanged. Always an error (D-157): in `BASICS_RULES`, `error: true`; a false alarm gets a named waiver.
- **Fonts:** every `FontFace` in `document.fonts` with status `loaded` has `display` swap or optional. auto, block and fallback are errors, one per face (family, weight, style). The finding's selector is `@font-face "Family weight style"`, which is what a waiver names.
- **Images:** a drawn `img` (loaded, visible, with a box) whose `currentSrc` is a png, jpeg, gif, bmp, tiff or ico (by the file extension, or the mime type of a `data:` URL) is an error naming the file and its sizes. A URL with no extension is left out: the page cannot tell its type without a fetch, and a guess would be a false alarm. A raster image (not svg) whose natural width is over twice the width it is drawn at (a 2x screen shows no more; one pixel of rounding is allowed) is an error naming the file, its natural width, the drawn width and the width that would do. svg is exempt from the size check. CSS backgrounds are not read.
- **Drawn width follows `object-fit`** (cover, contain, scale-down, none): a 1000 px hero cropped in a 380 x 400 box is drawn at 710 px, and its 2x is 1420 px, not 760. **The type is the one the server sent** (`PerformanceResourceTiming.contentType`) before the extension, so an image CDN's `/hero.jpg?fm=webp` is webp; with no served type, a CDN format hint in the URL (`fm=`, `f=`, `format=`, `auto=format`) leaves the image out. The size check runs only for a known raster type (png, jpeg, gif and so on, webp, avif): an extensionless svg is not called oversized. Faces whose family matches icon, symbol, awesome or glyph are left out of the font check (Font Awesome and Material Symbols are `font-display: block` on purpose).
- **Not read:** a `loading="lazy"` image the audit has not scrolled to (not complete), CSS backgrounds, `srcset` candidates other than the one chosen (`currentSrc`).
- One finding per distinct file and kind. Not a Lighthouse run: no network, no timing.
- Tests: test/fixtures/asset-format.html (red: a font with no display, a png, a 600 px webp drawn at 120), asset-format-cdn.html (a jpg path served as jpeg red, the same path with ?fm=webp served as webp green) and asset-format-green.html (swap, optional, a webp at 2x, a cropped cover hero, an svg, an img not drawn); the images are made on a canvas by the fixture, so no binary is checked in. Browser tests in test/audit.test.ts named D-180 (red, green, off in the app profile, the kit demo clean), the export and always-an-error in test/basics-measures.test.ts.
- The D-number was taken as the next free one after D-174 (vague-link-text) without a view of the open PRs; renumber on merge if another PR took it. It was D-175 on its branch; doll-min-size and one-lockup hold D-175, so kit train 3a (kw184) renumbered it D-180, the free number in the train's range.
## D-181: `forspring-ui-check mcp-discovery`: llms.txt closes with "The Forspring suite" (no version bump)

Context (lead-brand t4g, 11 Dec 2026; triage row 43): every product's `llms.txt` is meant to end by pointing an agent at the rest of the suite, but nothing checked it, so the section drifted away from the end or went missing. Decision: a pure text rule `suite` in `src/check/mcp-discovery.ts`, run with the other file rules on the body the metadata points at (live) or on `--llms` (offline): the last `## ` heading of `llms.txt` must read exactly `The Forspring suite` (trailing blanks ignored; a `###` heading is not a `## ` heading, and a `## ` line inside a code fence is not a heading; case counts). Otherwise one finding names the last `## ` heading found, or says there is none. It is always a finding, with no allowlist (D-157). No browser, so no audit fixture: the red and green texts are in test/check-mcp-discovery.test.ts (`llmsFor` now ends with the suite section; a body without it, one with another `## ` heading after it, a `###` after it, a lookalike heading).
## D-179: `stretched-image`: an image is drawn at its own proportions, or the audit says both ratios (no version bump)

Context (lead-brand t4g, 11 Dec 2026; papercut inventory rows 19 and 42): a doll or a logo drawn at the wrong ratio is the plainest broken-image look, and nothing in `ui-audit` read it. Decision: a basic, `stretched-image` (`stretchedImage` in `@forspring/ui/basics-measures`, run in the page and each frame), always an error (`error: true`, in `BASICS_RULES`, waiver by named entry only, D-157).
- **Finding:** a visible, loaded raster `img` (natural size from `naturalWidth` and `naturalHeight`) whose content box (padding and border taken off) has a width/height ratio more than 2 percent off the natural one. Message: `image img#doll is drawn 200 x 100 px (ratio 2) but its natural size is 100 x 100 (ratio 1): it is stretched by 100 percent`.
- **Exempt by rule:** `object-fit` cover, contain, scale-down (the brief's three) and none (it keeps the image's own proportions too); an image not loaded or broken (no natural size); a box under 8 px a side. An `img` whose source is an svg file (a `.svg` path or a `data:image/svg+xml` url) is not read: an svg root defaults to `preserveAspectRatio="xMidYMid meet"`, so a file with a viewBox letterboxes instead of stretching, and the page cannot read the file's own setting without a fetch (checked in Chromium). An inline `svg` is read only when it sets `preserveAspectRatio="none"`, has a viewBox, and is content (`role="img"` or a `<title>`, not `aria-hidden="true"`): `none` on a decorative wave or slant divider is the author asking for the stretch.
- Not checkable, out of scope: a doll redrawn at the wrong proportions.
- Tests: `test/fixtures/stretched-image-red.html` (a PNG doll at 200 x 100, a squeezed PNG logo, a stretched content svg) and `stretched-image-green.html` (also an svg file with a viewBox drawn off-ratio and an aria-hidden `none` divider), audit tests named D-179 in test/audit.test.ts (browser), the export and always-an-error in test/basics-measures.test.ts, `stretchedImage` in the no-throw law of test/audit-rules.property.test.ts.
## D-203: `one-cta`, one call to action per page, in the site profile (no version bump)

Context: brand/marketing.md section 9 and brand/README.md section 10: one call to action per page, said the same way everywhere it appears (the same verb, words and destination), a filled button in primary. Decision: a third rule in the site profile (D-164), `oneCta` in src/audit/basics-measures.ts, run under `--profile site` in the page and each frame, always an error, not in `basicsMeasures()`.
- **What counts.** A visible `a[href]`, `button` or `[role=button]` whose computed background equals the element's own `--primary` (a hidden probe inside the element takes `background-color: var(--primary)`, so both are read back in the same form; channels within 2) and is not transparent. Left out: `a.sign-in`; a submit button (`button[type=submit]`, an untyped `button`, `input[type=submit]`) inside a `form`, the form's own action; `[role=tab]`, `[aria-pressed]`, `[aria-current]`, `.lang-switch`; anything in `[data-kit]` outside a `[data-forspring-ui]` island (D-112); hidden elements.
- **Key.** Name (aria-label, else text; lower-cased for comparing, spaces collapsed, a trailing arrow, chevron or full stop removed) plus destination (origin + path, no trailing slash; none for a button). Two or more distinct keys: one finding on the first call to action, naming each key and how often it appears. The same one repeated is fine.
- **Left out on purpose.** 'The same way on every page' (needs a multi-page run, as head-unique does); email and deck. D-174 (vague-link-text) keeps the wording quality; this rule only reads that wording and destination are one.
- **Stated choices.** An untyped `button` inside a `form` counts as a submit (it is one by default), so it is left out like `button[type=submit]` and `input[type=submit]`. The finding's names keep the first-seen case ("Book et møde"); only the comparing key is lower-cased.
- **Colour spaces.** `--primary` may be `oklch()` or a `color(srgb ...)` from `color-mix()`, and Chromium serialises the computed background in that space. The rule skips a transparent background by string (`rgba(0, 0, 0, 0)`, `transparent`), compares the two computed strings first, and uses the channel tolerance of 2 only when both parse as rgb.
- **Dialogs and banners.** A primary action inside `dialog`, `[role=dialog]`, `[role=alertdialog]` or `[aria-modal=true]` (a site's cookie banner "Accepter alle", an open confirm) is not the page's call to action and is left out. A cookie banner that is not marked up as a dialog still counts.
- **Scan and probe.** The scan includes `input[type=submit|button]` outside a form. The `--primary` probe is a hidden span appended to the element's parent and removed at once, so it writes into the audited page's DOM: a MutationObserver on the page sees one insertion and removal.
- **The kit's brand guide.** It is the kit's guide, not a SiteSpring site, and shows primary buttons on purpose, so it is not run under `--profile site` in tests. Measured with `node dist/audit/cli.js http://127.0.0.1:4319/dist/demo/brand/index.html --profile site`: 4 `one-cta` findings (one per width and theme run, the same one each: "Download the brand pack" x2 against the specimen button "Gem ændringer"). Verdict: not a fault of the rule or of the guide; the guide shows a button specimen on purpose and is not a site.
- Tests: `test/fixtures/one-cta-red.html` (four primary links, three keys), `one-cta-green.html` (the same one three times, a ghost link, a form's 'Send', a header sign-in), `one-cta-oklch.html` (`--primary` in oklch(), two keys) and `one-cta-dialog.html` (a primary in a dialog and a role=dialog banner); the describe 'one-cta (D-203)' in test/audit.test.ts, at 1280 and 380.
## D-204: `head-unique`, an audit rule of the site profile: no two pages of a run share a meta description or a share image (no version bump)

Context: brand/README.md section 10 says every page has its own 1200 x 630 share image and its own meta description of 160 characters or fewer. D-177 (page-head) reads presence, length and image size on one page and says "Not read: that descriptions are unique across pages (needs a multi-page run)". This is that part.
- **Where.** An audit.ts rule (a `Finding`, severity `error`), not a basics measure, because it compares pages. `head-unique` is in the `Rule` union, not in `BasicsRule` or `BASICS_RULES`. It runs only under `--profile site` and only when the run holds two or more distinct pages (several URLs, or `--crawl`). Waivers apply as to every finding (D-157).
- **What is read.** Once per page, at its first width and theme: the meta description (trimmed, whitespace collapsed), `og:image` and the canonical, the last two resolved against the page URL. The head is kept in a Map in `audit()` keyed by the page's first `PageResult`; the JSON shape does not change, and a run where the rule does not run is byte-for-byte as before.
- **Comparison.** Empty values are skipped (page-head reports a missing tag). A page with a page-load error is skipped. Two pages with the same canonical count as one (`/` and `/index`). For each later page in a group, an error on its first PageResult names the first page's path and the first 60 characters of the text.
- **Order.** The comparison walks the pages in queue order and looks each head up in the Map, so under `--crawl` (pages finish in parallel) the page that carries the error and the page it names are the same on every run (a waiver names a page and a selector, D-157).
- **Language versions.** Pages that list each other in `link[rel="alternate"][hreflang]` are one page in two languages: they may share an `og:image`. The description is still compared, since its text differs by language. A third page on the same image is reported against the first page that is not its alternate.
- **Question: should a crawl that stops early (CRAWL_CAP, or a stopped session) still compare what it read? Yes.** It compares the pages it audited; the finding is about two pages that were read, and one missing page does not make that untrue.
- Tests: `test/fixtures/head-unique/a` to `g.html` (f and g are the language pair), describe 'head-unique (D-204)' in test/audit.test.ts.
## D-201: suite-row, the footer holds the suite row suiteRow() draws, a site-profile rule (no version bump)

Context: brand/marketing.md section 10 asks for a suite row in the footer, in every language the page has: Forspring first, then the other products in vision.md's order, each linked to its site in the page's language, the page's own product plain text with `aria-current="page"` (triage row 41).
- **`suite-row`** (`suiteRowCheck(expected)` in basics-measures, site profile only like D-164, not part of `basicsMeasures()`, always an error) takes the list in: ui-audit passes `FORSPRING` and `SUITE` from src/suite.ts and `current` (`--product` when it is one of SUITE's keys, else none), because a measure imports nothing. The check and `suiteRow()` are one list, so a product added to SUITE is required on every site at its next audit.
- **What it reads.** The page's language is `html lang` (starts with "en" is English, else Danish). The footer is the last `footer` or `[role=contentinfo]` outside article, section and main. The row is the element in it whose text starts "En del af Forspring" or "Part of Forspring".
- **Findings** (one per page): no footer; a footer with no row; a wrong row, naming the first difference: the names out of order, missing or extra, Forspring not first (its href is compared as `new URL(href).href`, so a trailing slash is the same link), a link whose address (`new URL(href).href`) is not the product's address in the page's language, the own product linked or without `aria-current="page"`.
- **Left out.** The row's colour and size (the kit's `.suite-row` sets them), a second language row on a bilingual page. A product site that lists BrainSpring or Spring before they are in SUITE gets "extra": intended, add each one to SUITE when its site exists.
- Tests: `test/fixtures/suite-row-green.da.html` and `.en.html`, `-missing.da.html`, `-wrong.da.html`, `-wrong.en.html`, `-green-slash.da.html` (a trailing slash on the Forspring href), `-forspring-last.da.html`; `suite-row (D-201)` in test/audit.test.ts; test/suite.test.ts holds each green fixture to `suiteRow()` verbatim.
## D-200: skip-link, an always-error audit basic for brand/README.md section 9 (no version bump)

Context: brand/README.md section 9 says "A skip link on every page." axe's `bypass` passes on a landmark, so it never caught a page with a header and no skip link; D-169 (focus-ring) leaves out a skip link that is still off the window or 1 px small once focused, and says this rule is where that is caught.
- **Scope.** The page has a visible `header`, `nav`, `[role=banner]`, `[role=navigation]` or the kit's `.bar` outside `main`. A page with none (a single sign-in card) gets nothing. Page only, not frames: a frame has its own tab order and no skip link is expected there (audit.ts runs it once with `inPage`, outside the frames loop).
- **Tab order.** Positive tabindex first (ascending), then document order of `a[href]`, `button`, `input` (not hidden), `select`, `textarea`, `summary`, `[tabindex="0"]`, `[contenteditable]`. Left out: disabled, under `[inert]`, `display: none`, `visibility: hidden`, `tabindex="-1"`. An off-screen element stays in: the kit's `.skip` waits at `left: -9999px` until `:focus`.
- **Three findings, each `error: true`, selector the first tab stop.** (A) the first stop is not an `a` whose href is `#` plus an id: "the first tab stop is <a> "Forspring", not a skip link". (B) the fragment names no element (`getElementById(decodeURIComponent(id))` is null): "points at #indhold, which is not on the page". (C) focused with `focus({ focusVisible: true })` and read, then the previous focus is restored: the box is outside the window, or under 24 px wide or tall: "stays off the window when focused (x -9999): show it on :focus" (a box that is inside the window but too small says its size instead). One finding at most per page.
- **Left out.** Frames; a page without a header, nav or bar; a skip link that is not the first stop (it is A); whether the target is the main landmark (only that it exists); the focus ring of the link (focus-ring, D-169).
- **Wiring.** `BasicsRule` and `Rule` take `'skip-link'`, `BASICS_RULES` lists it, `skipLink` is its own export of `basics-measures`, not part of `basicsMeasures()` (like `iconTileStack`, D-164): it reads the top document, moves focus and is for a page, not a frame or region. audit.ts runs it once with `inPage`. Self-contained, like every measure. The focus reading is taken with the page scrolled to the top (the kit's `.skip:focus` sits at the top of the document) and the scroll is restored.
- Tests: `test/fixtures/skip-link-{missing,target,hidden,green,nonav-green}.html` and `skip-link-small.html` (a `.skip` 11 px tall on focus: the "only W x H px" message), `skip-link-scrolled-green.html` (a 300vh page audited at `#end`: nothing) and the describe 'skip-link (D-200)' in test/audit.test.ts (each red fixture gives exactly its one finding; both greens give none at 1280 and 380); 'skip-link is always an error' and the export list in test/basics-measures.test.ts.
## D-202: signin-link, the product's sign-in linked from the header and the footer, with `--signin-url` (no version bump)

Context: brand/marketing.md section 10 says the product's own sign-in is linked from the header and the footer, at the address its app answers. The audit cannot know that address; without it a check is a guess (the link text "Log ind"). Decision: a flag, `--signin-url <url>` (an absolute http(s) URL or a path starting with `/`; anything else is refused, `invalid_signin_url`), and one measure, `signInLinks` in basics-measures.
- **Rule.** Only when the flag is given, in either profile, on the page and not its frames; without it the rule is silent (no review note), so no existing CI line changes. The header is the first `header`, `[role=banner]` or kit `.bar` outside main, article, section, aside and dialogs (`dialog`, `[role=dialog]`, so a cookie banner's header is not picked); the footer the last `footer` or `[role=contentinfo]` outside them. A link matches when it resolves to the same origin and the same pathname, a trailing slash removed; the query and the hash are ignored (`/login?next=/` matches `/login`). Findings, always errors (D-157), in `BASICS_RULES`: `page has no header` or `no footer, so no sign-in link in it`, and `header has no link to the sign-in (/login)`, the same for the footer, naming `signInButton()` from `@forspring/ui/suite`, which draws the header's.
- **Visibility.** A link counts when it is in the DOM and not inside `[hidden]`, `[aria-hidden=true]` or `[inert]`; it need not be visible at this width, because a phone menu folds the header's links into a closed details or sheet, and that is fine. Fetches nothing: it compares hrefs only (D-12, D-16).
- **Known case.** With `--cookie-env` and `--allow-origin <app>`, `signInAware()` can rewrite the kit's `a.sign-in` href to the app's "go to" address, and the header check then fails. Out of reach by default (the audit answers off-origin requests itself); in that setup pass the rewritten address as `--signin-url`.
- **Open point.** Making `--signin-url` required for `--profile site` is left to lead-sitespring.
- Tests: `test/fixtures/signin-link-red.html` (a header with no sign-in link, a footer link to the wrong path) and `-green.html` (the kit's `a.sign-in` in the header, `/login?next=%2F` in the footer); the browser tests named D-202 and the `--signin-url` parsing cases in test/audit.test.ts; the export and always-an-error in test/basics-measures.test.ts.
## D-168: `content-width` and `one-h1`, two audit basics from the brand guideline (no version bump)

Context: brand/README.md and marketing.md say content is about 1200 px wide and a page has one h1; nothing checked either (inventory rows 4 and 5; lead-brand t4g).
- **`content-width`** (`contentWidth`): when the window is 1280 px or wider (the wide breakpoint), each direct child block of `main` has at most 1200 px of content (its width less its own side padding and border, 1 px tolerance). **A site-profile rule** (review fix): brand/README.md lists it under "For marketing pages", and a product app has a full-width `main` with 16 to 24 px padding, so it runs only with `--profile site` (D-164), like `icon-tile-stack`, and is not in `basicsMeasures()`; it stays in `BASICS_RULES`, so it is an error on a site page. The first version ran it for every app and bent the shadcn, shadcn-drift and cards fixtures to fit; those are back as they were. No token holds 1200, so it is a named constant citing brand/README.md. Message: `block "Vinterpriser" is 1560px wide; content stops at about 1200px`. Only the block is read: a line's length is `measure`'s and a paragraph's width D-134's, so the 860 and 448 px caps are not repeated. Left out: out-of-flow (absolute, fixed), hidden, `display: contents`, script, style, template; and a band, painted or not, when every visible in-flow child has at most 1200 px of content, measured as the block is (border box less padding and border; margins were never part of the border box, so they are not subtracted). The usual white-on-white `<section>` holding a `.container` of 1200 px is fine. Runs in the page and each frame, under the site profile.
- **`one-h1`** (`oneH1`): the page document has exactly one visible `h1` (hidden ones and ones inside `[data-ui-audit-specimen]` are not counted: `role=presentation` on a wrapper does not take an h1 out of the accessibility tree, and axe's `page-has-heading-one` still sees it, so it is no exemption; the marker is for a specimen a page shows, such as the demo's sign-in card). Two or more is one finding naming the count and the first two; none is a finding only for a page, a document with a `main` (or `[role=main]`) landmark: a document with no `main` is a fragment (a partial view, a fixture) and is exempt from the no-h1 case. Page only: ui-audit does not run it in a frame, and `basicsMeasures` omits it (as it omits `content-width`), because a region has no h1 of its own. Heading order stays `skipped-heading`'s.
- **Both always errors** (`error: true`), both in `BASICS_RULES`, so waivers by named entry only (D-157).
- Tests: fixtures content-width, content-width-green, one-h1-none, one-h1-two, one-h1-green; browser tests in test/audit.test.ts; the export and always-an-error in test/basics-measures.test.ts; both in the no-throw law of test/audit-rules.property.test.ts.

## D-197: a single-choice listbox for an app's Select: `.select-trigger`, `.select-listbox`, `.select-option` (no version bump)

Context: lead-dataspring's console (React on shadcn) wants a Select whose list the app draws, not the browser. The kit had the native select and the multi-select (`.mc-*`, D-154), no single-choice listbox.
- **Classes only.** No html.ts helper and no page script (a server page keeps the native select), no search or typing in the trigger, and the native select and the `.mc-*` rules are unchanged. The React part is another tick.
- **Trigger.** `button.select-trigger`: a real button with the native select's box (D-14: `--control-height`, 1 px `--input` border, `--radius-control`, the same two-stroke chevron with no image request, the end padding `--space-8`), `.small` at `--control-height-small`, both at `--control-touch` on a phone or a coarse pointer. `aria-invalid` is the danger border, `:disabled` the muted look, an open one (`aria-expanded`) the ring colour border, `[data-placeholder]` the muted words. The role (combobox) and the aria wiring are the app's. `.select-trigger` is on the button box list (D-109; the base box and the touch floor), and its own rules, in the components layer, override the global button fill and hover of the base layer.
- **Panel.** `.select-listbox[role=listbox]` takes the `.menu-panel` surface (D-165): `--popover`, 1 px `--border`, `--radius-card`, `--shadow-overlay`, `--space-1` padding as the rows' only inset (menu-row-inset), eight rows tall and then it scrolls. It sets no position: the app places it, and drawn in flow it sits one `--space-1` under its trigger.
- **Rows.** `.select-option[role=option]`: the menu row's height, corner and inset. The tick column is always there; `aria-selected="true"` fills it with a check mark and sets the weight to 600, so the choice is never colour alone. `aria-disabled="true"` is the muted words; `[data-active]` (the arrows, aria-activedescendant) the `--muted` wash of a menu row's hover, with the ring drawn inward because focus stays on the trigger.
- **Audit, two rule corrections (no waiver).** The open listbox drawn in flow in the demo's card read as a shadowed card: `card-flat` (basics-measures.ts) now counts `[role="listbox"]` among what floats by meaning, as it does `[role="menu"]`. `button-shape` (page.ts) leaves `.select-trigger` out, as it does `.org-picker-row`: the trigger is a button that is a field, measured by the field's box (control-height and control-radius still read it).
- **Demo.** A last section, "Valg fra liste" (visual name `select-listbox`): closed, open with the listbox drawn, no choice yet, invalid, disabled, small. Its baselines are new and made in the runner; no existing baseline moves.
- Tests: test/components.test.ts, "the select trigger and listbox (D-197)"; ui-audit over the demo for every product exits 0.
## D-184: multiCombobox({ error }), an error state like field() (no version bump)

Context: `field()` takes `error` (aria-invalid, a `p.field-error`, described by); `multiCombobox()` had none, so a required multi-select submitted empty, or refused by the server (over `max`), could not say what was wrong next to the control.
- **Decision:** `error?: Content` on `MultiComboboxOptions`. Given: `p.field-error` id `${id}-error` after the help line; the input gets `aria-invalid="true"` and `aria-describedby` in the order help, error, status; `.mc-field` gets `data-invalid` and its border takes `--danger` (tokens only). Not given: none of it is drawn.
- The text is the caller's words: no new phrase-table words, no new locale. The script does not clear the error on change; the server redraws. React `MultiCombobox` gets it through props. No demo card in #multi-combobox (it would shift later baselines); the demo states tick adds it in a new last section.
- Tests: test/multi-combobox.test.ts, markup with and without `error`.

## D-185: multi-select tells the page: `ui:multi-combobox-change` and React `onValuesChange` (no version bump)

Context: D-154's `MultiCombobox` was `fromHtml` only and its script changed the hidden inputs without any event, so a React (or plain) page could not enable a save button or show a count on a change. Decision:
- **Event.** `send()` in src/scripts/multi-combobox.ts dispatches a bubbling `CustomEvent('ui:multi-combobox-change', { detail: { name, values } })` on the root, after the paint, when the chosen set differs from the one before (a pick, a chip's remove button, Backspace). `name` is `data-name`; `values` is the whole chosen set in order of choice and equal to the hidden inputs. The wire value is a replace, not a patch; no duplicates, never above `max`, unknown values dropped, a blank label drawn as the value (all D-154). A step that leaves the set alone (refused by `max`, a disabled option, typing, open/close) sends nothing. The model still imports nothing; the wiring now also touches `CustomEvent`.
- **React.** `MultiCombobox` takes an optional `onValuesChange?: (values: string[]) => void` (React props only; `MultiComboboxOptions` and `multiCombobox()` stay string-only). A ref on the root and one `addEventListener`, removed on unmount; the latest callback is read through a ref, so a new function each render does not re-subscribe. Still uncontrolled: no `value` prop, the markup is not redrawn from React state, the export is not renamed.
- **Tests.** test/multi-combobox.test.ts (the stand-in page gets `CustomEvent` and `dispatchEvent`): one event per change of the set for pick, chip remove and Backspace, `detail` equal to the hidden inputs; none for a refusal by `max`, a disabled option or typing. test/react-multi-combobox-values.test.ts (happy-dom): `onValuesChange` receives the same arrays, and not after unmount.

## D-186: the multi-select stays fast with 5000 options: a speed fix, no change in behaviour (no version bump)

Context: D-154's multi-select drew every option and painted each keystroke by looking each `li` up in `model.options` with `find()` (and again per chosen value for chips), so one key with n options cost O(n²) (5000 options: about 25 million comparisons a key). `view()` folded every label on every call, and `reduce()` called it up to three times per action.
- **Decision: a speed fix only.** What the control does, says and draws is unchanged: every option is still in the HTML, at most 100 matches are shown with the "{n} more" line, `SAY_MS` is still 500, no CSS change. No virtual scrolling, no server search, no new option shape.
- **How (`src/scripts/multi-combobox.ts`):** `createModel()` builds a value-to-option `Map` (`byValue`) and each option's folded text and words (`folded`) once. `paint`, `chipFor`'s lookup, `toggleValue` and `cleanSelection` use the Map; `paint` holds the chosen values in a `Set` and the existing chips in a Map; `view()` filters on the folded text; `reduce()` computes the view at most once per action, and only when the action needs it. The model stays pure and import-free; `matches()`, `blocked()` and `view()` keep their signatures.
- Tests: one new test in test/multi-combobox.test.ts (5000 options, 30 type actions and 10 picks on the stand-in page: no `Array.find` over the options, under 1500 ms). Every existing test is unchanged.

## D-187: the platform's refs kind drawn with `multiCombobox()`: the contract, pinned (no version bump)

Context: the platform's refs kind (a field holding several record ids) will be drawn with `multiCombobox()`; the platform side is lead-appspring's. This is the kit side only: no code change, a test and a docs paragraph.
- **Contract (D-154's wire value, applied to refs):** options are the refs as `{ value: id, label: title ?? '' }`; (1) one hidden input per chosen id in order of choice, the whole set (replace, not patch); (2) a null or blank title is drawn as the id with `mc-option-unnamed` / `mc-chip-unnamed`, and the status says the id; (3) duplicate ids keep the first, repeats in `selected` are dropped, never above `max`; (4) a selected id not in `options` is dropped from the drawn chosen set, so a replace-submit would delete it from the stored set.
- **Rule 4 is today's behaviour, pinned, not a fix.** The platform must put every currently chosen ref in `options`, also refs its list would filter out (docs/usage.md, "Refs fields"). Keeping unknown selected values in the kit would change the wire value of D-154 (unknown values dropped): that is the lead's decision, not made here.
- Tests: test/multi-combobox-refs-contract.test.ts. Docs: the "Refs fields" paragraph under `multiCombobox()` in docs/usage.md.
## D-191: the page list file `.forspring-ui-check.json`, read by the before-done check (no version bump)

Context: the before-done check is a new bin in the kit (one source, not a copied script); this is its first piece, `src/check/before-done-config.ts`, with no CLI of its own (the bin is tick bd-bin).
- **A fixed key set:** base, start, ready, pages, profile, cookieEnv, allowOrigins, waitFor, globs, budgetJs, product, marketing, richApp, allowStatus, observeUntil (`$schema` is allowed for an editor). Any other key is refused (exit 2, naming the key). allowSpacing, skip, rules, only, exclude, ignore, disable, except, severity and mode are refused with the note "no key drops, demotes or loosens a rule (D-157): waive the one finding". The shape is `schema/forspring-ui-check.schema.json` (exported); a test holds the schema and the reader to the same key list.
- **Values:** base is http(s) only (`file://` is `invalid_url`, as in ui-audit); cookieEnv is an environment variable NAME, never a value (D-10); allowStatus is 400 to 599; budgetJs is a size as `--budget-js` takes. `globs.include` and `globs.exclude` are added to the defaults and never remove one.
- **`observeUntil` is meant to be the only mode switch, from tick bd-block**: today the mode is always observe and the key is read and checked but nothing acts on it, so no config makes `run` block yet. It is refused when it is more than 14 days after today, so observe mode cannot be stretched quietly.
- **The page source, first hit wins.** With `start`, the hook always starts its OWN server on a free 127.0.0.1 port (`PORT` in the environment, `{port}` replaced in base and start; a loopback base with no `{port}` has its port replaced), in its own process group that `stop()` ends, because several worktrees on one box share ports and a server already on base may be another worktree's code. Without `start`, a server already answering on base is used; else `dist/` is served by a small node:http server (a path outside dist/ is a 404); else the run is refused with what to add. A page answering 4xx or 5xx that allowStatus does not list is refused with its status and URL.
- **Pages:** at most the first 5 listed (a route file is not yet mapped to its path), the rest counted as skipped; none listed means the ready path.
- The glob matcher is our own (the shapes the default lists use: `**`, `*`, `?`, `{a,b}`), because `path.matchesGlob` is experimental on Node 22 and prints a warning. No new dependency.

## D-190: the bin `forspring-ui-before-done` (note, run, settings), a public export (next minor version, tick release-0110)

Context: an agent's Stop hook should run the design audit; one source in the kit, not a script copied into each product.
- **The bin:** `forspring-ui-before-done` of @forspring/ui (`dist/check/before-done.js`), subcommands note, run, settings (stats comes later). It runs the audit as `process.execPath <its own package>/dist/audit/cli.js`, the same package version's ui-audit, never through bin/heavy or any wrapper: the box is the heavy place.
- **Host refusal:** on a host whose short hostname (lowercased, cut at the first dot) is in `UI_CHECK_REFUSE_HOSTS` (comma list, default `ralph`), `run` exits 2 with `before-done: not on <host>; run this agent on a worker box` (the host that matched).
- **Exit codes:** `run` exits 2 on any failure, including an exception (`audit could not run (...). This is not a pass.`), never 1, which does not block in Claude Code. `note` never blocks: an error is one stderr line and exit 0.
- **note** reads `tool_input.file_path` and `cwd` from the hook JSON, finds the repo root with git, and appends a UI file (D-191 globs) to `.forspring-ui-check.pending`, and answers with `hookSpecificOutput.additionalContext` for PostToolUse.
- Test hook: `BEFORE_DONE_TEST_THROW=1` forces the top-level guard (tests only).
- This tick is the bin, note, settings and the shell of run; the audit run is tick bd-observe.
- ui repo: observe from 2026-12-14 to 2026-12-21 (`observeUntil` in `.forspring-ui-check.json`; the command is `node dist/check/before-done.js`, since a package's own bin is not linked into its own node_modules/.bin).

## D-192: the hook never touches `.forspring-ui-allow.json`

- The hook never writes, appends, formats or deletes `.forspring-ui-allow.json`. The settings snippet puts Edit and Write on that file under `permissions.deny` (holds in every mode, unlike `ask`; a guard against a slip, a shell write is not covered, the weekly review of waivers is the real check). A waiver is added only by lead-brand or cos (cos decision 3); a worker proposes one in its report.

## D-193: before-done observe: one ui-audit per page, 20 lines, a log line per run (no version bump)

Context: cos decision 2 (t49): OBSERVE for one week in the ui repo (report, never block), then BLOCK (tick bd-block).
- **One `ui-audit` per page**, `process.execPath <package>/dist/audit/cli.js <url> --format json` plus the file's options and `--allow <repo root>/.forspring-ui-allow.json`, run with the repo root as its cwd and as its own process group (a timeout kills the group, so Chromium goes with it), so a cut knows which pages ran. A page is killed at 60 s (less when the run's 90 s are nearly used); no page starts after 90 s by the hook's own clock. A cut prints `before-done: skipped, over 90 s (audited N of M pages: ...). Not a pass.`
- **ui-audit exits:** 0 and 1 are results; 2 passes its JSON `note` on (a refused waiver is `invalid_waiver`); 5 prints `pnpm exec playwright install chromium`; 64, anything else, or JSON that does not parse is `audit could not run ... This is not a pass.` The first such page ends the run.
- **The report** (`src/check/before-done-report.ts`, pure): findings merged by page, rule and selector across widths and themes (first kept, the rest counted as `(+N)`); at most 20 lines, errors cut first with `... N more errors`; warnings at most 5; review counted in the headline, never printed; the paste-ready waiver entry for the first error only, owner, tick and expiry `<fill>` (the expiry placeholder says YYYY-MM-DD, at most 90 days ahead; D-192, D-194); the clean line says `0 findings` only when errors, warnings, review and waived are all 0 (D-157). Every line passes the audit's redactor with the cookie value (D-10).
- **The log:** one JSON line per run, appended to `<git common dir>/forspring-ui-check.log` (all worktrees share it), `UI_CHECK_LOG` overrides. It has no cookie.
- **Observe:** every audit outcome exits 0. The host refusal, an unreadable pending file and the top-level guard keep exit 2 (D-190): they are not audit outcomes. After a clean run `.pending` is emptied; after anything else it stays.

## D-194: waivers carry an expiry (no version bump)

Context: cos (t49, decision 3): a waiver is a named line (rule, page, selector, reason, owner, tick, expiry) in the waivers file, added only by lead-brand (or cos); a worker proposes one in its report. D-157 had every field but the expiry.
- **`expiry`** (`YYYY-MM-DD`, a real date) is read by `readWaivers` (`src/audit/policy.ts`); anything else is refused (exit 2, `invalid_waiver`: "expiry must be YYYY-MM-DD"). It is on `Waiver` and on `Finding.waived` (`src/audit/types.ts`).
- **In 0.110.0 a waiver without an expiry still applies** and prints `waiver without expiry: <rule> <page> <selector>: add one (D-194)`. A waiver whose expiry is before today (UTC; the expiry day itself still applies) is **not applied**: its finding counts again, so the run can fail, and it prints `expired waiver <rule> <page> <selector> (owner, tick): fix the cause or ask lead-brand to renew it`. `conclude(pages, waivers, today = new Date())` takes the day so tests inject it; the expired ones are `waivers.expired` in the result.
- **forspring-ui-check entries** (`{ file, rule, reason, tick, selector? }`) may carry `owner` and `expiry`: their readers (`readOverridesAllow`, `readAllow`, the tokens reader) keep the entry as it is and ignore extra keys.
- **The kit's own pages have no waivers** (D-157, "Kit waivers: none"), so the demo audit is unaffected.
- Tests: the "waiver expiry (D-194)" block in test/audit-policy.test.ts: no expiry applies with the warning, a future expiry (and today) applies, a past one does not and the run fails, a bad date is refused.

## D-195: `forspring-ui-check waivers`, the legacy entries as proposals and the weekly review as a script (no version bump)

- **`forspring-ui-check waivers [--json] [--review] [<dir>...]`** (`src/check/waivers.ts`) reads `<dir>/.forspring-ui-allow.json` for each dir (default `.`; a missing file is "no file", not an error). An entry is a **named audit waiver** (has `page`; rule, page, selector, reason of 20+ characters without a refused phrase, owner, tick, expiry), a **named check entry** (has `file`, a rule of org-lists `words|control|class`, overrides `reach-in|restyle|important` or tokens `unknown-var|raw-colour`; reason, owner, tick, expiry), else **legacy**.
- **Read-only: it never writes, formats or rewrites an allow file** (D-192). For each entry with a gap (no owner, no tick, no expiry, no page, no selector, a short or refused reason, an unknown rule) it prints the gaps and a proposal: the entry with its fields kept and each missing one `"<fill>"`. An entry with no `file` and no `page` gets both shapes and "a person decides: a file entry for forspring-ui-check or a page entry for ui-audit". Exit 0 when every entry is complete, 1 otherwise, 64 on a usage error. `--json`: `{ dirs: [{ dir, file, entries: [{ index, kind, gaps, proposal }] }] }`.
- **Open question for the lead:** every forspring-ui-check reader refuses an entry with no tick (`readOverridesAllow`), yet the review reports 40 legacy entries on important, reach-in, restyle, raw-colour, words and control with "rule + reason, no page/owner/tick". Either those entries have a tick or those repos' checks fail today. The fixture covers both (entries with a tick and without); the tool treats both as legacy and names the missing fields.
- **`--review <dir>...`** prints the weekly review as markdown and always exits 0: per dir the counts (named audit, named check, legacy, incomplete), every expired or within-7-days expiry, every reason holding a refused phrase, every audit waiver on a rule in `BASICS_RULES` (a rule waived more than once across the dirs: "kit bug candidate (D-166 case)"), and, when the dir is a git repo, the entries added in the last 7 days with their commit author (read from each commit's version of the file against its parent's), so a waiver an agent added is visible.
- Tests: test/check-waivers.test.ts, with test/fixtures/waivers/.forspring-ui-allow.json (nine legacy entries, invented names) and test/fixtures/waivers/named/.forspring-ui-allow.json.

## D-205: brand/README.md sections 5 and 6 are pinned to the tokens by a test (no version bump)

Context: section 4 (Colour) was held to the tokens by test/brand-readme.test.ts (D-118); the numbers in sections 5 and 6 were not, so the prose could drift (inventory row 45). A test, not an audit rule. Prose parsing is brittle, so only the sentences with a number are pinned, one test each, its name quoting the sentence; a regex that does not match fails with "README sentence not found (reworded?)" instead of skipping.
- **Section 5 (Type):** the ladder table (each chrome step equals `text.chrome.*`, each content step `text.content.*`, "h1 (phone to wide) 30 to 40" is `h1-min` and `h1`); "eyebrow 13, lede 20, h3 24, h2 30 to 36, h1 48 to 72" is `text.marketing.*`; "Nothing under 11 px" is the smallest step of any ladder; "running text at 1.55, chrome at 1.3 to 1.4 (a figure 1.1), headings tightening to 1.05" is `leading.content.body`, the min and max of `leading.chrome.*` without figure, `leading.chrome.figure`, and the min of the h steps.
- **Section 6 (Layout):** radii (control, card, panel), the spacing scale in order (`space.1` to `space.16`), control heights (`control.height`, `height-small`, `touch`), `shadow.overlay` (0 4 16 px) and `shadow.raised` (0 1 2 px) against the offsets and blur in tokens/shadow.json, breakpoints (phone, tablet, wide), motion durations (fast, base, slow, pulse in seconds).
- **README fix:** `leading.chrome.figure` is 1.1, outside "chrome at 1.3 to 1.4": the sentence now says "(a figure 1.1)" (a metric value is one line in its own box, like `leading.solid`). No token changed.
- **Not pinned:** `radius.tile` (8 px) is not in the README (no prose added; a question for lead-brand). Sections 2 and 3 (16 px minimum, quarter clear space, the lockup's 12 px at 56 px) are literals in the drawing code of src/brand.ts, or a derived value, not named tokens, so they stay out.
- **Negative check:** `radius.card` set to 7 in tokens/geometry.json: the Radii test failed (expected [3, 6, 10] to equal [3, 7, 10]); reverted.
## D-214: contrast measures text on the background colour under an edge-cue image (no version bump)

Context: every table's `.table-wrap` paints four no-repeat gradients (scroll shadows) over a solid `--card`; `contrast` read any background image as "text over a background image or gradient" and reported 20 reviews per product, all false.
- **Rule.** When every background-image layer is `no-repeat` and has a px width narrower than the box (height `auto`, or 100% or less), the images are an edge cue and the text is measured on the background colour, as a select's chevron already is. `auto`, `cover`, `contain`, a full-width size or any repeat keeps the "for review" finding.
- **Tests.** `test/fixtures/contrast-edge-shadow.html` (edge shadows: no finding; a full-box gradient and a repeating pattern: kept), browser test D-214 in test/audit.test.ts; the demo tests now expect no finding at all.

## D-215: form-rhythm skips the gap between fields in different flex lines (no version bump)

Context: `theme-preview`'s `form#tp-controls` is `display: flex; flex-wrap: wrap`; at 380 px its pairs wrap and the row gap was read as "between fields".
- **Rule.** Two consecutive fields whose nearest common ancestor is a `display: flex; flex-wrap: wrap` row, in different items of it, with the second's top at or below the first's bottom, are in different flex lines: the between-fields gap is not measured for that pair. Label-to-control, the actions gap and stacked forms are unchanged. Thresholds stay the tokens (D-87).
- **Tests.** `test/fixtures/form-rhythm-wrap.html` (a wrapping filter row at 380 px: no between-fields finding; a plain stack with 12 px between fields: kept), browser test D-215 in test/audit.test.ts.

## D-216: x-not-y and x-ikke-y skip a clause after a semicolon or colon in a long block (no version bump)

Context: evidence-CALIBRATION.md, a false alarm: `buttons.html`, ai-slop on `ul#inv-sizes > li` (demo/buttons.ts line 40): "a filter chip: ... pressed, so a control, not a pill), 500 at 14px; a filter, not an action". A precise definition in a spec line, not a generated cadence.
- `x-not-y` and its Danish twin `x-ikke-y` do not fire when the "X, not Y" clause follows a `;` or `:` inside the same block and the block has more than 12 words (whitespace-separated). Short blocks (12 words or fewer) and a clause that opens the block still fire. Implemented as an optional `skipIf` on a rule in `src/audit/slop.ts`.
- No skip for `<li>` as such: copy in a list on a landing page is where the cadence is common. `demo/buttons.ts` carries no `data-slop-ok`. D-153 (", not as ...", a block's end ends the sentence) is unchanged.
- D-149: the corpus has five new labelled cases (3 clean: en spec line, en colon definition, da spec line; 2 slop: "Fast, not slow.", "Tools, not toys"); the precision and recall floors are unchanged and pass.
- Fix after review: the skip is scoped to the sentence holding the match (from the last `. `, `! ` or `? ` before it to its end mark), and a clock time (`9:00`) or a URL's `://` is not a break. A colon in an earlier sentence no longer switches the rule off; four corpus cases (en-s92..94, da-s90) and the oracle model hold this.

## D-207: heading-colour, a site-profile review rule (no version bump)

Context: brand/README.md says hierarchy is size and weight, not colour; brand/marketing.md gives `--muted-foreground` to the eyebrow and `--body-foreground` to running text and the lede, never to a heading. Nothing held it. Spike awu (11 Dec) measured 742 kit headings: 0 findings, 0 false alarms; its control run caught all five planted faults.
- **Decision.** `heading-colour`: every visible h1 to h6 and `[role=heading]` has the computed colour of `--foreground` resolved on that element (a hidden probe child with `color: var(--foreground)`), within 2 per RGB channel. Otherwise one finding per distinct selector path, naming the role the colour matches (`muted-foreground`, `body-foreground`, `accent-foreground`, `card-foreground`) or `rgb(...) (no role)`. Colours are compared as the browser paints them (a 1px canvas), so oklch, color() and hex tokens all work; a token the page does not define is absent, never matched (the probe has a sentinel fallback); transparent text (gradient-text's, D-163) is skipped: one fault, one finding. `muted-foreground` is reported at every level, h1 to h6.
- **Left out.** A heading inside a, summary or button (it takes the control's colour); a heading in `--primary` (accent-heading, D-172, reports that; one fault, one finding; PR #195 was not on this branch when built, so the skip is in the measure regardless); a kit's own heading (`[data-kit]` outside a `[data-forspring-ui]` island, D-112); hidden, zero-size and closed-details headings.
- **Site profile only**, in `--profile site` (D-164), and `advisory: true`: severity `review`, not an error. `headingColour` is exported from basics-measures, not in `basicsMeasures()`.
- **Limit.** A heading on a dark surface is checked only where the surface sets `data-theme` (the probe then resolves the dark foreground); a white heading on a photo or brand-colour hero is a finding ("no role"), by design for a review rule. No suite site was measured: the box has no internet. It must run on the six suite sites before it becomes an error.
- Tests: `test/fixtures/heading-colour-red.html` (four findings; `--primary` and a correct dark-section heading give none), `-oklch-red.html` (oklch tokens, one muted finding; an undefined `--primary` and `--body-foreground` do not hide or rename it; a transparent gradient heading gives none) and `-green.html`; three browser tests named D-207 in test/audit.test.ts (the third runs ui's demo and test/fixtures/marketing.html under the site profile); the export in test/basics-measures.test.ts.

## D-217: a control drawn as a pill is a control-radius finding, alone or not

Context: Anders's draft product pages set `border-radius: 999px` on 20 to 23 buttons and passed. `control-radius` (D-155) only compared corners within a container, so a lone pill, or a container where every control was a pill, had nothing to differ from; the `radius` rule's text also offered "50% or a pill (999px)" as acceptable.
- **Decision.** A control (button, a.button, a.chip, input, select, textarea, [role=button]) whose border-top-left-radius is at least half its height (minus 0.5 px) or 999px is a `control-radius` error, if that corner is also more than 0.5 px above the token (a 6 px grip at 3 px is not a pill): `border-radius <value> on <path> "<text>" draws a pill`, expected `var(--radius-control) (3px)`. A pill is for read-only marks (.tag, .badge, an avatar).
- **One fault, one finding.** A pill control is left out of the group comparison. The textarea rule and the skip for controls taller than 1.5 control heights are unchanged; marks, checkbox switches, a button-drawn switch or radio (`[role=switch]`, `[role=radio]`, shadcn's `data-slot` switch and radio-group-item: round by design, also out of the group comparison) and the multi-select box (`[data-control-box]`, its chip x inside) are exempt by the existing structure. The EXEMPT slot stays empty (D-155).
- The `radius` rule's expected text now says 50% or a pill is for tags, badges and avatars only (text only; what it accepts is unchanged).
- Tests: `test/fixtures/control-radius-pill-red.html` and `-green.html`; browser tests named D-217. A product with pill buttons gets new errors on bumping.
- **Kit train 4 merge.** The D-155 property laws in test/control-geometry.property.test.ts generated 999px and 50% corners and held that controls sharing one corner give no finding; D-217 makes a shared pill a finding, so those laws now take square corners only and a third law says every pill control is exactly one finding on itself, whatever its neighbours.

## D-209: `marketing-motion`: animation duration, easing and off-screen loops on a marketing site (no version bump)

Context: brand/marketing.md says marketing animation is 400 to 1200 ms and eases out; nothing checked it (D-163's `bounce-easing` only catches overshoot). Spike ius read `document.getAnimations()` one second after load. Decision: one in-page measure, `marketingMotion`, that runs only with `--profile site` AND `--marketing` (D-164 and D-29); the audit waits 1000 ms after the settle when both are set, because the settle (300 ms of quiet) does not wait for a running animation.
- **Check 1 (error).** An animation that is not chrome lasts 400 to 1200 ms inclusive and eases out: `ease-out`, `var(--motion-ease-out)` (`cubic-bezier(0.22, 1, 0.36, 1)`), or a cubic-bezier with y1 >= x1, x2 < 1 and y2 >= 0.95 (ease-in, ease-in-out, linear and `ease` fail; a curve with y outside [0, 1] is bounce-easing's and skipped). The easing is read from `getKeyframes()[].easing`, never `getTiming().easing` (always `linear` for a CSS animation); the last keyframe is left out, as no interval follows it. `steps()` easings and zero-duration animations are skipped. One finding per target and kind (duration, easing).
- **Check 2 (review, advisory).** An infinite animation on a non-chrome target whose top is more than 2 x `innerHeight` down the page at load.
- **Chrome is left out by both tests:** an animation name starting `forspring-`, or a target inside button, a (not a card link: `a:not(:has(h1,h2,h3,h4,p,img))`), `[role=button|menu|menuitem|tooltip|status|switch|tab]`, input, select, textarea, label, summary, nav, dialog, `.toast`, `.spinner` or `.skeleton`. D-27: chrome motion uses the short tokens (150 ms) and 1400 ms loops; the rule never applies to chrome. With both, the kit demo, buttons and the org-picker gave 0 false alarms.
- **Not reported twice:** a bounce easing is `bounce-easing`'s (D-163). Transitions are not read: they exist only after a state change (the spike's hover probe), so a slow or linear transition is not caught.
- **The spike's limits (this ships behind both flags because of them):** no suite site was measured, only the kit's pages and the fixtures; an animation that starts on scroll is not seen, (an init script records every CSS animation at `animationstart`, so a short animation without fill-mode forwards is still seen; a Web Animations API `.animate()` is read only while it is still running); "starts near the viewport" is not measurable at load, so check 2 uses the 2 x innerHeight distance instead.
- Exported from `@forspring/ui/basics-measures` as `marketingMotion`, not part of `basicsMeasures()`. Tests: test/fixtures/marketing-motion-{red,green}.html, test/audit.test.ts "D-209".

## D-212: `one-language`, a block in the other language on a da or en page (review) (no version bump)

Context: brand/README.md section 7 says customer-facing copy is Danish with English available, one language per page; internal docs and operator screens may be English. A spike (11 Dec, evidence-SPIKE-eqv-one-language.md) tried a stop-word detector over the 29 kit pages.
- **Rule.** `one-language`, review severity (`advisory`, as `lang-switch`), all profiles, pages whose `<html lang>` is `da` or `en` (first subtag, lower-cased; any other page gives nothing). A block (p, li, td, th, dd, figcaption, blockquote, h1-h6, label, button, a; visible; its own text: text nodes and inline descendants, not a nested block, a `[lang]` descendant or code) of 6 words or more is the other language when that language's stop-word hits are at least 2 and at least twice the page language's. One finding per block, 30 a page: `<p> "We build your" reads as English on a Danish page (lang=da): translate it or mark it lang="en"`.
- **Never read.** An element (and its subtree) in code, pre, kbd, samp, `[translate=no]`, script, style or template, and one whose nearest `lang` differs from the page's: an element with its own `lang` is correct markup for a quote (WCAG 3.1.2). No "internal page" exemption: the site profile has no such mark.
- **Words.** Identifiers go before the split (a token with `_`, `/` or `.`, and camelCase), so `not_signed_in` adds nothing; split on non-letters (æøå stay), words with a digit and the suite's names (forspring, dataspring, sitespring, appspring, pulsespring, flowspring, spring, brainspring) are dropped. Danish stop words (28): og, er, det, til, på, med, for, ikke, vi, du, af, der, som, har, kan, jeres, din, dit, jer, om, fra, eller, skal, vil, når, hvis, en, et. English (25): the, and, is, to, of, in, for, with, you, we, your, not, this, that, are, it, be, can, will, or, from, if, when, our, an. `for` counts for both. `at` is left out of the Danish list: the spike's one false alarm at N=6 was "Text at least 4.5:1, marks at least 3:1" on the English brand page, and with `at` out no true hit on the kit pages is lost (there were none).
- **Spike counts (11 Dec).** 29 kit pages, the Danish demo, the brand guide, buttons: 0 true faults and 0 false alarms at N=6 (N=4 had two false alarms: an identifier split on underscores, and English "at least"). N=6 is the minimum. A planted English paragraph on a Danish page was caught; a `lang="en"` paragraph, and "Single Sign-On" and "e-mail" in a Danish sentence, were not.
- **Limit.** The six suite sites (forspring.ai, sitespring.app, dataspring.app, appspring.app, pulsespring.app, flowspring.app) were NOT measured (no internet on the box): that is where mixed copy is most likely, so the rule stays a review. Only da and en are read; `aria-label`, `title`, `option` and image text are not. A block with fewer than 6 words, or with one stop word, is not classified, so a short English line on a Danish page is missed.
- **A real fault fixed.** The brand guide (`lang="en"`) quoted Danish copy without `lang`: voice.md's Danish column and the six Danish lines for the copywriters, and "Ejer, Administrator, Medlem, Læser" and "du er medlem". `demo/markdown.ts` now gives a table column headed "Danish" `lang="da"` on its cells and takes a list of Danish phrases (`da`) to wrap in `<span lang="da">`; `demo/brand-sections.ts` lists them (a phrase gone from voice.md stops the build).
- **Tests.** `test/fixtures/one-language-red.da.html` (a bare English paragraph: one finding; the Danish paragraph and a `lang="en"` quote: none), `-green.da.html` (`Afvist: not_signed_in`, Single Sign-On and e-mail in Danish sentences, code), `-green.en.html` ("at least"); three browser tests named D-212 in test/audit.test.ts, the third over the 29 kit pages, the demo index and the brand guide.

## D-218: marketing-type, the marketing roles' face, weight and colour (`--marketing` only)

Context: nothing checked the marketing roles' face and weight. The drafts set display headings in Archivo 500 at 46 px; the kit's marketing display is Archivo Condensed 700 to 900 (brand/marketing.md).
- **Rule.** `marketing-type`, an error, only with `--marketing` (`marketingType` in basics-measures, gated in audit.ts on `sc.marketing`; exported, not in `basicsMeasures()`). Every visible `.eyebrow` or `[data-eyebrow]` (the selector of D-160, not a substring match) is the mono face (`--font-mono`) and `--muted-foreground` (within 2 per channel when both are `rgb()`, equal strings otherwise). An h1, h2 or h3 set ON THE MARKETING LADDER is the display face (`--font-display`) at weight 900, 800 and 700 or more: h1 at `--text-marketing-h1-min` or more, h2 from `--text-marketing-h2-min` to `--text-marketing-h2`, h3 at `--text-marketing-h3` or more (each within 0.5 px). Tokens resolve through probe spans; a face matches when the first family equals the probe's. One finding per element, listing every miss.
- **Content-ladder headings are left out.** The kit's own bare h1 (Condensed 800) and h3 (Archivo 600) in `components.css` are on the content ladder, below those sizes; they are face-by-role's (D-160), so a page built from kit markup alone does not fail under `--marketing`.
- **Dropped.** The eyebrow's size and case: face-by-role (D-160) errors on an `.eyebrow` that is not upper case at 13 px, and on a Condensed heading under 700; reporting them again doubled each finding.
- **Exemptions.** `[data-specimen]` (as face-by-role); headings inside `[data-kit]` outside a `[data-forspring-ui]` island (D-112).
- **Tokens not loaded.** If `--font-display` is empty on the root, every `var()` probe would fall back to the element's own value and all checks would pass; the measure gives one finding, "tokens not loaded", instead.
- **Fixtures.** `marketing-type-red.html` (Archivo 500 h1, h2 in Archivo 800, two eyebrows: wrong face, foreground colour), `marketing-type-green.html` (also a `hero-eyebrow-row` wrapper, content-ladder h1 and h3, a `[data-specimen]`). `marketing.html`: its eyebrow sets `color: var(--muted-foreground)`, its h3 uses `--font-display`.
- **Open.** marketing.html sets the eyebrow at weight 600 while brand/marketing.md says Space Mono 400; the rule does not check weight. A tick for the brand lead.

## D-208: `ladder-role`, an audit basic: six roles whose type step is certain sit on it (no version bump)

Context: spike dpd (11 Dec 2026, docs/spikes/ladder-role.md on branch dpd; plan yne2, reviewed by lead-brand 12 Dec). `font-size` already requires every size to sit on some ladder; this asks WHICH step. The README's role table is not usable as written (the kit's own demos put th at 12 not 11, td at 15 not 14, `.meta` at 13 not 12), so the rule is built on the narrowed map only: 0 false alarms on 37 kit pages for these six roles, except four approval h2s at 18 px (a D-162 title class).
- **Map** (within 0.5 px): `.tag` on chrome label or meta (11 or 12 px); `.hint` on chrome title (13); text the page footer's elements own on chrome meta (12); `h1` on the content h1 range (30 to 40); `h2` in `main`, `.card`, `dialog`, `aside`, `nav` or `form` on content h2 (21); `h3` in `main` on content h3 (18). The sizes are read from the tokens through a hidden probe span per token (`font-size: var(--text-chrome-label, 0px)` and the others), never copied; a probe that resolves to 0 (a page without the kit's tokens) falls back to the spike's px.
- **Left out:** a `footer` inside an article, dialog, card, section, aside or main (its actions), a control's text (`button`, `a.button`, `[role=button]`, input, select, textarea, label, `.chip`) and any h2 or h3 under a footer (a footer's nav column headings); hidden, zero-size and `.visually-hidden` elements; `[data-kit]` outside a `[data-forspring-ui]` island (D-112); an h2 or h3 with a D-162 title class (`.notice-title`, `.data-state-title`, `.dialog-title`, `.sheet-title`, `.approval-title`, checked: the approval page's `h2#proposal-2041-title` is `.approval-title`) or `.card-title`; th, td, `.meta`, `.chip` and every `p`.
- **Review severity** (`advisory: true`), all profiles, in `BASICS_RULES`. One finding per selector path and role.
- **`--marketing` or `--profile site`:** `ladderRoleMarketing` replaces `ladderRole` (picked in audit.ts; a site is a marketing page): only the h1 is read, against `--text-marketing-h1-min` to `--text-marketing-h1` (48 to 72). The marketing map by class is not built here.
- **Spike open questions, not decided here:** 1 a heading inside a card (h3 18, h2 21 or chrome title 13): READ at review severity as h2 21 and h3 18, pending the question; 2 `p` anywhere (needs a class map or none): left out; 3 h1 on a dense app page (30 to 40 everywhere in the kit): READ, so shadcn's Reports at 18 is a finding, pending the question; 4 table head 11 or 12 (README against kit); 5 table cell 14 or 15 and `.meta` 12 or 13; 6 `.chip` at 14 (control or tag); 7 a bare span, a, label, legend, dt, summary (inherit by design).
- Tests: `test/fixtures/ladder-role-red.html` (six findings) and `-green.html`; four browser tests named D-208 in test/audit.test.ts (red, green, the seven product demos, buttons.html and every demo page clean with shadcn.html's one h1 finding under `--rich-app`, and marketing.html under `--marketing`). The shadcn test of the primitives now leaves out this one review finding.

## D-230: every basics rule has a red fixture, a green fixture and a usage.md line (no version bump)

Number: written as D-220 on its branch (PR 232); D-220 was already taken by the `ControlledMultiCombobox` entry on main, so kit train 4 renumbered this entry to D-230 in every line the branch added (this heading, the test's comments and its test name).

Context: the UI basics grew to 32 rules over many ticks, and nothing checked that a new one came with its proof. A count found `control-radius` and `control-height` in the `BasicsRule` type but not in the policy's `BASICS_RULES` (so `args.ts` accepted a flag naming them, against D-157), and `kit-leak` and `control-wrap` with no line in docs/usage.md.
- **The rule-coverage test is a repo rule.** Every `BasicsRule` has at least one red fixture, at least one green fixture and a docs/usage.md line that names it in backticks. A new rule without them fails `test:ci`.
- **`BASICS_RULES` equals the `BasicsRule` union.** `control-radius` and `control-height` are in the list (D-155, D-156: always errors, an exemption is a decision; D-157: no option drops a basics rule). The test reads the union from the source text and compares the two sets.
- **The table is `RULE_FIXTURES`** in test/rule-coverage.test.ts. A fixture that holds both the fault and its fixed shape (ui-basics.html, kit-leak.html) may stand as both. A rule tick that adds a rule adds its row.
- **usage.md** gains a sentence each for `kit-leak` (D-113, D-117) and `control-wrap` (D-115). The export list in test/basics-measures.test.ts now names every measure function.
- Tests: test/rule-coverage.test.ts (Node, no browser), test/basics-measures.test.ts.
- **Kit train 4 merge.** The branch was cut before the rules of trains 3 and 4 landed; the merge adds a `RULE_FIXTURES` row for each of them (block-gap, face-by-role, row-control-baseline, status-needs-word, doll-min-size, one-lockup, vague-link-text, focus-ring, accent-heading, alt-says-nothing, page-head, asset-format, stretched-image, skip-link, content-width, one-h1, one-cta, suite-row, signin-link, heading-colour, marketing-motion, marketing-type, one-language, ladder-role) and the D-217 pill fixtures to control-radius's row. `block-gap` is the one `BasicsRule` left out of `BASICS_RULES` on purpose (a warning, D-159), so the union test names it as the one exemption rather than adding it to the policy list.

## D-219: a decision number is used once; the log's numbering is a test (no version bump)

Context: parallel lanes used the same number twice (D-169, D-170, D-174 and D-175), and the log had six inversions from lanes that landed out of order.
- **Rule.** Every `## D-n` heading in this file is unique (`D-152a` is its own id). A `### D-n, <version>` follow-up refers to a `## D-n` above it. A new `## D-n` heading has a higher number than the heading above it: take the next number above the last one (`rg '^## D-' docs/decisions.md | tail -1`).
- **Frozen.** The six inversions already on main (118 after 119, 122 after 123, 121 after 124, 126 after 127, 163 after 166, 169 after 173) are a frozen list in the test, not reordered: open lane PRs append near the end and a reorder would conflict with each.
- **Kit train 4 merge.** Trains 3a and 4 merge lane branches whose numbers were handed out in ranges, in merge order, so the log there holds sixteen more inversions (159 after 183, 199 after 206, 198 after 199, 176 after 220, 175 after 176, 174 after 175, 172 after 174, 177 after 178, 179 after 181, 201 after 204, 200 after 201, 168 after 202, 207 after 216, 209 after 217, 208 after 218, 219 after 230) and, with the last merge, 213 after 219. They are frozen in the same list, measured on the train; numbers are final and the file is not reordered. No number is used twice.
- **Test** (`test/decisions-log.test.ts`, Node, in test:ci). The messages name the number and both lines: "D-174 is used twice: lines 4400 and 4512; take the next free number".

## D-213: the kit's three rhythm faults from the calibration of plan yne are fixed (no version bump)

Context: the calibration of plan yne (11 Dec) audited the kit's own pages and found three real rhythm faults (evidence-CALIBRATION.md, "Findings that are real faults").
- **`.error-ref`** sat `var(--space-3)` (12 px) below the actions on `refused-account_unavailable.{en,da}.html`: a space step, but not a rhythm step, so `stack-rhythm` warned on `main#main > div.card.std-page`. It is now `margin: var(--rhythm-stack) 0 0` (16 px; rhythm steps are 4, 8, 16, 24, 48). The ref follows the actions as one more field-sized block, so the stack step fits, not `--rhythm-field` (8 px, a label to its control).
- **`demo/buttons.ts`**: `#inv-controls p` put label and select 4 px apart (`--space-1`); now `gap: var(--rhythm-field)` (D-41, D-87).
- **`demo/theme-preview.ts`**: `#tp-controls p` the same fix. `#tp-form` now uses `gap: var(--rhythm-stack)` between fields, and each label and its control sit in a `p` that is a grid with `gap: var(--rhythm-field)` (the `<br>` after each label is gone). The 12 px between wrapped selects of `#tp-controls` at 380 px was a false alarm, which D-215 (branch bwt) fixes: **D-213 depends on D-215 for the 380 px width**. Kit train 4 merged D-215 first, so the test below runs theme-preview at 1280 and 380 px and expects no `form-rhythm` finding at all.
- **Test** (`test/audit.test.ts`, "kit rhythm (D-213)"): both refusal pages (dataspring) have no `stack-rhythm` finding on `.std-page`; `buttons.html` has no `form-rhythm` finding; `theme-preview.html` (1280 and 380, after D-215) has no `form-rhythm` finding.
- **Baselines.** `.error-ref` is a kit CSS change every product sees, so `dist/` is rebuilt and committed. Visual baselines are regenerated in the GitHub runner, not here (see D-183); the local visual run fails on every shot from this machine's rendering, so none were updated locally. **Merge note, baselines that move:** `.error-ref` goes from 12 to 16 px on every refusal page of every product, and in the demo index's error notice, so the `states-{forspring,sitespring}-{1280,380}-{light,dark}` shots (section "Tomt, henter og fejl", 8 PNGs) will differ; no committed shot shows a refusal page itself. Regenerate them in the runner.

## D-231: before-done block mode: observeUntil, exit 2, the retry bounds (no version bump)

Context: cos decision 2 (t49): observe for one week in the ui repo, then BLOCK (tick bd-block). D-191 made `observeUntil` the only mode switch; this tick acts on it.
- **Mode:** `observeUntil` (YYYY-MM-DD) on or after today's LOCAL date (the 14-day maximum in `observeUntil` counts local days too) is observe; after it, or no key, or a page list file that cannot be read, is block. No env var or flag switches it. The log says `mode` `observe` or `block`.
- **Block mode exits 2** (report on stderr, which Claude reads) for an unwaived error on a reached page, `could-not-run`, `no-page`, `invalid-input` (including ui-audit exit 2, a refused waiver, and a bad page list file) and a refused host. Warnings and review findings exit 0. An over-budget skip (the run's 90 s, `skip-budget`) exits 0 with its skip line only when no unwaived error was found on the pages reached; an error found makes it exit 2. A single page that hits its own 60 s is `could-not-run` ("`<path>` did not finish in 60 s. This is not a pass."): it blocks and counts toward `ask a person`. `blocked` in the log is true exactly when the run exits 2 for an audit outcome.
- **Observe mode** prints the same report and exits 0 (`blocked` false), and ends with `before-done: observe mode until <date>; from <date+1> this blocks`. The host refusal, an unreadable pending file and the top-level guard still exit 2 in both modes (D-193).
- **Retry bounds:** `<git common dir>/forspring-ui-check.state`, JSON keyed by the hook's `session_id`: `{ blocks, couldNotRun }`. `stop_hook_active` false deletes that session's entry first. A block adds 1 to `blocks`; `could-not-run` and `no-page` blocks also add 1 to `couldNotRun`. From the second block the report ends with `second block: fix or waive, do not retry unchanged`; from the third could-not-run block with `ask a person` (both still exit 2). A clean run deletes the entry. `retry` in the log is `blocks` before this run.
- **ui-audit starts in the repo root**, so it finds `.forspring-ui-allow.json` wherever the hook ran.
- **Tests:** `test/before-done-browser.test.ts` runs the bin in Chromium over the fixtures `test/fixtures/before-done/red` and `green` (a card with a box-shadow, rule `card-flat`, D-158, and the same card flat): observe, block, second block, clean, a waiver, a refused waiver, a page list file with the refused key `allowSpacing`. Without Chromium (`test/before-done-report.test.ts`): `blocksIn` for every outcome in both modes (`skip-budget` with and without an error found), a page that hits its 60 s, a bare repo three times for `ask a person`.

## D-167: three marketing-page rules in the site profile: section-rhythm, section-grounds, one-dark-surface (no version bump)

Context (lead-brand t4g, 11 Dec 2026, row 7b of the brand-guideline inventory): the guideline's marketing rules on section spacing and grounds (README "section rhythm", "alternate the grounds", "one dark surface"; marketing.md) were prose with no check. Decision: three always-error rules (D-157: waived by named entry only), run only under `--profile site` (D-164), written as measures in `basics-measures.ts` (`sectionRhythm`, `sectionGrounds`, `oneDarkSurface`, exported, not in `basicsMeasures()`), run in the page and each direct frame. The sections are the direct `section` children of `main` (of the body when there is no main).
- `section-rhythm`: top and bottom padding of `--space-16` (64 px) at a wide window and `--space-10` (40 px) at 560 px and under; 24 px (`--space-6`) at each side on a phone (read through the only child when the section has none of its own). The three values are read from the page's tokens by a probe element; a page with no tokens gets the same numbers as fallbacks (test/basics-measures.test.ts holds them to geometry.json). Tolerance 1 px. Exempt: the first section, `data-section-tight`, a hidden section, a band with no background of its own under 160 px tall.
- `section-grounds`: two sections in a row whose ground is `--muted` (within 4 per channel; a section with no background is on `background`; an image or gradient breaks the run and is not judged).
- `one-dark-surface`: on a light page (ground luminance above 0.5) more than one section with a ground luminance under 0.25 is one finding naming the extra ones; the first is the allowed one. A footer outside `main` is not counted.
- Tests: red and green fixtures per rule (test/fixtures/section-rhythm*.html, section-grounds*.html, one-dark-surface*.html), test/audit.test.ts "D-167", test/basics-measures.test.ts. The browser tests were written on a box with no browser and are run on ralph.
## D-232: `errorState()`, the one error component: what happened, Detaljer with the trace id, retry only when safe (no version bump)

Context: tick appspring/8zv, audit rows 1:44 and 2:37. The kit had `help()` ("Hvad skete der?"), `errorRef()` and `notice({ ref })`, but no error with a "Detaljer" fold or a "Prøv igen" that depends on the action.
- **API:** `errorState({ lang, text, trace, retry? })`. `text` is one plain sentence. `trace` is the failed request's trace id (32 hex, or the platform's short ref), drawn by `errorRef()` inside a closed `details.error-details` under "Detaljer" / "Details". `retry: { href, safe }` draws a "Prøv igen" / "Try again" link button only when `safe` is true; no `retry`, or `safe: false`, draws none. The kit cannot know what is safe, so the caller says; the default is no retry.
- **Markup:** the error `notice` (role alert, icon, label "Fejl"), so it looks like every other error. The fold reuses the explain and approval-details fold CSS. No new colour or size.
- **Not here:** the kit files no case. The auto-filed support case is the product's: it posts `HelpBody` with `kind: "error"` and the same `trace_id` (Hjælp case filing, appspring PRs 1958 and 1966). One id, two places: the one under Detaljer is the one the case carries.
- **What each product passes in:** `lang` (the page's); `text` (its own words for what failed, never the raw error); `trace` (the request's trace id from its traceparent, 32 hex). `retry` only for a safe action: AppSpring a read or a save carrying an idempotency key; DataSpring a read or a re-run of a query, never a write to a customer's data; SiteSpring a re-check or a re-fetch, never a publish. Each product's `submit()` for the auto-filed case sends `kind: "error"`, `trace_id` and `page_url`, `app_version`.
- **Tests:** `test/error-state.test.ts` (red first): both languages, the fold closed with the id once, no retry unless safe, escaping. Demo section "Fejl med detaljer", last, with and without retry in da and en.

## D-210: `canvas-motion`: a marketing canvas is hidden from screen readers, draws no 3D and is not redrawn at its size while idle (no version bump)

Context: brand/README.md section 10 allows no 3D or WebGL on a marketing page, and a canvas is decoration. Spike ius (evidence-SPIKE-ius-motion.md) checks 3, 4 and 6. Decision: one in-page measure, `canvasMotion`, error, only with `--profile site` AND `--marketing` (the same gate as D-209).
- **Recording.** An init script (audit.ts, added before `page.goto`, so it runs before the page's own scripts, in every frame) wraps `HTMLCanvasElement.prototype.getContext` (the context id asked for, per canvas) and the `width` and `height` setters (one timestamped write each, same-value writes too, since a write clears the canvas). The record is `window.__fsMotion`.
- **Idle window.** After load, the settle and the 1000 ms of D-209, the audit marks the start, waits 3000 ms with no viewport change, and marks the end. A canvas with any write inside the window is one finding, whatever the count: `canvas#c5 is redrawn at its size 180 times in 3 s with no resize; set its size on resize only (brand README section 10)`. The wait runs only under both flags, so a run without them adds no time; it costs 3 s a view with them (docs/usage.md).
- **WebGL.** Any recorded `webgl`, `webgl2`, `experimental-webgl` or `webgpu` context is one finding per canvas: `canvas#c4 asks for a webgl context; marketing pages draw no 3D (brand/README.md section 10)`.
- **aria-hidden.** A canvas with no layout box is left out; any other with no `aria-hidden="true"` on itself or an ancestor: `canvas#c3 is not hidden from screen readers; a decorative canvas takes aria-hidden="true"`.
- **The spike's limits.** A canvas created and sized after load by a script that runs only on scroll or on a click is not seen; the 3 s window sees only what an idle page does (a resize observer that fires on window resize is exactly what the rule asks for and is not triggered); a context asked for on an `OffscreenCanvas` (`transferControlToOffscreen`) is not recorded; a canvas inside a cross-origin frame is not read.
- Exported from `@forspring/ui/basics-measures` as `canvasMotion`, not part of `basicsMeasures()`. Tests: test/fixtures/canvas-motion-{red,green}.html, test/audit.test.ts "D-210".

## D-211: `reduced-motion`: no non-chrome animation still runs with `prefers-reduced-motion: reduce` (no version bump)

Context: D-27 says that under reduced motion durations are 0 and animations are off; nothing checked a marketing page for it. Decision: one in-page measure, `reducedMotion`, error, the same gate as D-210 (`--profile site` with `--marketing`).
- **Rule.** After every other measure has run, the audit calls `page.emulateMedia({ reducedMotion: 'reduce' })`, waits 100 ms, reads `document.getAnimations()` (in the page and each direct frame), and restores with `emulateMedia({ reducedMotion: null })`. A CSS animation (a transition is skipped) whose `playState` is `running` is one finding per target and animation name: `h2.hero animates under prefers-reduced-motion: reduce; stop it or make it instant there (D-27)`.
- **Skipped:** a zero-duration animation; an animation whose every keyframe easing is `steps()` (a timer, such as the org-picker's `forspring-arm`, steps(1)); chrome, by D-209's list: a name starting `forspring-`, or a target inside button, a (not a card link), the `[role]` list, input, select, textarea, label, summary, nav, dialog, `.toast`, `.spinner` or `.skeleton`. The chrome spinner in the fixture keeps running under reduce and is not reported. The list is a second copy of marketing-motion's (measures are self-contained and cannot import); test/audit.test.ts holds the two equal.
- **emulateMedia or reload.** In the measurement (the fixture: an animation declared in `@media (prefers-reduced-motion: no-preference)` is dropped, and one with `animation: none` under `reduce` is cancelled) `emulateMedia` re-evaluates the page's media queries and cancels the animations without a reload, so the audit does not reload the page. Its limit: an animation that a script started with `.animate()` and that never checks `matchMedia` keeps running and is reported, as it should be; one that a script starts only after a `change` event on the media query is also seen.
- **The spike's limits.** Only animations running 100 ms after the switch are read; one that starts later (a scroll trigger) is not seen. A running transition is not read. No suite site was measured: only the kit's pages and the fixtures (demo index, buttons, the org-picker pages, test/fixtures/marketing.html: none).
- Exported as `reducedMotion`, not part of `basicsMeasures()`. Tests: the same fixtures, test/audit.test.ts "D-211".

## D-233: a notice keeps the flow step from what is above it and takes its container's width; `notice-touch` audits it (no version bump)

Context: tick appspring/qdr, a papercut Peter saw on SiteSpring's transfer page. After accepting a transfer, the success notice (`<p class="notice success" role="status">`) sat flush on the card above and was narrower than it. The notice had only a bottom margin (`0 0 space-6`) and, as a `p`, was held to the paragraph measure (D-134, 448 px), so it was narrower than any wider card. The fault was in the component, so the fix is too: no page margin.
- **Gap:** `* + .notice` takes `margin-block-start: var(--rhythm-flow)`. In a block the margins collapse with the card's; in a flex or grid parent the step is what separates them.
- **Width:** `.notice` takes `inline-size: 100%`, `max-inline-size: none`, `align-self: stretch` and `justify-self: stretch`: the container's whole width in a block, a flex column and a grid, and not the paragraph measure when the notice is a `p`.
- **Empty status:** `.notice[role="status"]:empty` has no padding, border, margin or height. It is zeroed, not `display: none`: a live region that is not rendered is not announced when the page fills it.
- **Audit:** `notice-touch`, a basics rule, always an error (D-157). A visible `.notice` or `.toast` whose top edge is within 1 px of the bottom edge of the previous sibling above it, or that differs in width by more than 1 px from a bordered or filled block-level previous sibling, is a finding naming both. A sibling beside it in a row, an empty notice and a region's own kit are left out. Running text above a notice is not width-matched (it has no box).
- **Tests:** `test/notice-flow-browser.test.ts` (red first: gap 0, empty stub), `test/notice.test.ts` (the rules), `test/audit.test.ts` (`notice-touch-red.html`, `notice-touch-green.html`, the demo at 0), `test/rule-coverage.test.ts`.
- **Number:** D-233 was the next free one on this branch; the lead checks open PRs. The rule name `notice-touch` is for lead-brand's t4y (audit lane) to confirm.

## D-234: Mexican Spanish (es-MX) in the kit's phrase tables (no version bump)

Context: PR #170 (D-150 and D-152 on its own branch, 10 Dec) gave the kit Spanish, but main was reformatted and refactored since, so it could not merge. This is the same work re-applied by hand on main. `es` is the language code, `es-MX` the locale.
- **No customer org gets Spanish by default.** Spanish shows only where a person or an org chose `es` and the product passes it as `lang`. Every default stays as it was (Danish where a helper defaults, the products' own choice elsewhere).
- **`Lang` widens to `"da" | "en" | "es"`**, so every `Record<Lang, …>` table has an `es` entry or the typecheck fails: access levels, the bar, language names, the skip link, button progress, form and error words, notice labels, the error state, tasks, revisions, the multi-combobox, the table, selection, confirm, help, toast, agent (approval, diff, explain), the locales, hold and cut-off. `HelpLang` is now `Lang`. `refusals.ts` takes `RefusalLang` (the same three; the file has no imports), `pages.ts` and `connect.ts` have an `es` table.
- **The code no longer picks between da and en:** `shell()`'s skip link reads a table, `help()` passes its own `lang` to `notice()`, the approval's "and" is the confirm's `and` ("y"), and connect marks Claude's English labels `lang="en"` on every page that is not English. `UserMenu.languages` is `Partial<Record<Lang, string>>`: the menu links the languages the page has.
- **Words:** the 137+ texts of the Spanish sheet and PR #170 were reviewed by the customer's reviewer with one change: `basedOn`, the start of explain()'s "Based on <source>" line, is "Basado en" (the sheet had "Con base en"); capital B, since it starts a meta line. Register: tú, never vosotros or usted, Mexican words ("pasó", "montos", "pudimos", "agregar").
- **New since PR #170, written in the same register:** the error state (`Detalles`, `Intentar de nuevo`, D-232) and the multi-combobox's words (D-154). Two counts are one invariant form, since the code cannot choose a singular: `SELECT.count` "Seleccionados: {n}" and the multi-combobox's `count` "{n} en la selección".
- **Still English on purpose:** Claude's own interface labels in the connect panel (Authenticate, Customize → Connectors, Add custom connector, Add, Connect, Organization settings → Connectors), marked `lang="en"`, because Claude has no Spanish interface; product and client names. "Error" and the units d, h, min are the same word in both languages.
- **Left as they were:** `suite.ts` (`SuiteLang`), the chart descriptions and number marks (`chart-svg.ts`), the audit's language rules, the multi-combobox script's English `DEFAULT_WORDS` (used only for a control drawn without its words; `multiCombobox()` always draws them) and the demo pages (`approvalPageBody` takes da or en); Spanish is not in them yet.
- **Test:** `test/lang-es.test.ts`: every Lang table has exactly da, en and es with the same shape; no es text equals its English one or holds an English word; no vosotros, usted or Spain-only word; "Basado en"; an es call per component with no placeholder or "undefined". It reads `LANG_TABLES_FOR_TEST`, `PAGES_WORDS_FOR_TEST` and `CONNECT_WORDS_FOR_TEST`, exported for it only.
- **Visual baselines:** none should change; the demo is drawn in da and en.

## D-235: a form dialog fits the window, and `dialog-fit` holds it (no version bump)

Context: the Ugemøde app's "Tilføj punkt" dialog was 440 px wide and taller than a 2000 px window (seven stacked fields, two large text areas), so its buttons sat below the fold (tick a0g, Peter, 13 Dec).
- **Height.** `.dialog[open]` (not the help panel, which scrolls itself with a sticky foot) is a flex column with `max-block-size: 90dvh` (90vh first). The title and `.dialog-actions` do not shrink; `.dialog-body` takes the rest and scrolls (`overflow-y: auto`), with a 4px padding cancelled by a negative margin so a field's focus ring is not clipped at the body's edge.
- **Width.** A dialog that holds a field (input but hidden, select, textarea) and is not an `alertdialog` takes `min(45rem, 92vw)` (720px); a confirm with no field and a destructive confirm keep 32rem. Chosen by `:has()` on the fields so an app's own markup, not only `dialog({ form })`, gets it. On a phone (560px and under) it is the full width on the bottom edge (side margins 0, no bottom border or corners), still scrolling inside.
- **Text areas** in a dialog: `field-sizing: content` with the kit's own minimum (twice `--space-16`, 128 px, which `field-shape` holds: a 3-line minimum of 86 px was flagged by the help panel's audit and is dropped) and 6 lines at most, then they scroll.
- **`dialog-fit`** (always an error, the page only): an open dialog taller than the window; its actions not fully inside the window or outside the dialog's own box; a dialog with more than two fields narrower than 560 px in a window of 1000 px or more. Exported as `dialogFit`, not part of `basicsMeasures()` (it reads the top window, like `oneH1`). The name `dialog-fit` is the brief's; it is not yet confirmed with lead-brand t4y.
- **Tests:** test/dialog-form-browser.test.ts (Chromium; red before the CSS: 1280x720 the bottom edge is inside, the actions are in view and clickable, the body scrolls; 2000 px wide at least 600; 390 full width on the bottom edge; text area 3 to 6 lines; field row at 1280, 561 and 390; a confirm stays narrow); fixtures dialog-form-7, dialog-fit-tall, dialog-fit-narrow, dialog-fit-green; audit.test.ts 'dialog-fit (D-235)'; rule-coverage row; usage.md.
- **Not done here:** no demo section was added (a section needs visual baselines, which this box cannot make); dialog-form-7.html is the 7-field fixture. The help panel keeps its own layout.

## D-236: with an org switcher, the one-row bar is two rows on a phone (no version bump)

Context: SiteSpring reported (12 Dec 2026) that the 0.109 one-row bar did not fit the brand, the org switcher, the product switcher, the help and the person menu in one row at 390 px: the org name was cut to a few letters and the wordmark looked clipped (tick uhv). D-132 chose to cut the org name; with the product switcher and help added since (D-141, D-136) there is no room left for a name at all.
- **Phone (560 px and under), a `.bar-one-row` whose `.bar-inner` holds an `.org-switcher`:** the row wraps (`:has(> .org-switcher)`), the org switcher takes `order: 1; flex: 1 1 100%`, a full-width row under the others, its summary up to the row's width (the 11rem phone cap lifted), so the whole name shows and is cut with the ellipsis only past the row's width. The brand is `flex: none` (never shrinks), and the spacer's negative margin (the gap it gave back, D-132) is 0: the first row has room. Supersedes D-132's "the org name gives way" for that case.
- **Without anchor positioning** (Firefox, the fallback of D-41): the product switcher's panel hangs from the first row's foot (`--space-2` plus `--control-touch`), not the bar's, which is now the org row's (the audit's `popover-anchor` found it 52 px below its trigger).
- **Untouched:** a one-row bar without an org switcher (still one row; the brand still the last to give way with an ellipsis, D-142, as `bar-one-look` needs at 320 px with a long app name and controls), the plain wrapping bar, and every width above 560 px (at 1280 the switcher keeps its 16rem cap).
- **Order:** the org switcher is drawn second in the markup and shown last, so keyboard focus goes brand, org switcher, then the first row's products, help and person. Kept: the markup order is the bar's API (D-17) and the switcher still reads right after the brand.
- **Tests:** test/bar-one-row-phone-browser.test.ts (Chromium, in `test:browser`, excluded from `test:ci`; red on 0.112.0: the org name was cut at 390 and 360): at 390 and 360 with a long org name no item clipped (scrollWidth of the brand, its word and the org summary), no two items overlap, nothing outside the window, the org name in full, the org switcher on its own full-width row under the brand; at 390 brand, help and the person with no org switcher stay one row; at 1280 every item's box equals the one recorded on 0.112.0 to 1 px. The audit's `bar-overlap` (D-142) holds the overlap rule on every page. test/audit.test.ts's rsz test and the help panel's 380 px bar test now expect the D-236 rows (the org switcher under brand, help and person); 'without anchor positioning the menus still open at their trigger' holds the fallback panel; test/components.test.ts's select-listbox check no longer asks for the last section (the order is test/demo-order.test.ts's, D-199).
- **Demo:** the section "Topbjælke på telefon" (last, D-199): the bar in two 390 px frames, with a long org name and without an org switcher. New visual baselines `bar-phone-{forspring,sitespring}-{1280,380}-{light,dark}.png`; the demo's own bar at 380 changes too, its org switcher now on the second row (`bar-{forspring,sitespring}-380-{light,dark}.png`, 380x65 to 380x113), and so does the page behind the open dialog at 380 (`dialog-open-{forspring,sitespring}-380-{light,dark}.png`, about 5%).

## D-237: a footer link and `.back` take the touch floor through a hit area (no version bump)

- **Fault (5ne story 13, SiteSpring console at 390):** the footer's Privacy and Terms links were 24 px high and 33 to 39 px wide, and the `.back` link ("Back to the website ›") was 24 px high. The small, ghost and icon-only buttons already take 44 px through an invisible `::after` (D-138); these two links had none. A drawn 32 px small button is by design: read its hit area with `elementFromPoint`, not its box.
- **Change:** on a phone (560 px and under) or a coarse pointer, `footer a` and `.back` get the same hit area as the buttons of D-138: relative position at zero specificity and a `::after` at least `--control-touch` tall, as wide as the link plus the half-gap on each side. The drawn box and the layout do not move.
- **Not changed:** a link inside a run of text stays exempt (WCAG 2.5.8). A product's own toolbar (the guest review toolbar) is the product's.
- **Test:** test/components.test.ts holds that both selectors are in the hit-area block.

## D-238: `@forspring/ui/blocks`: AppShell and PageHeader, the first two AppSpring blocks (no version bump; epic doz)

- **Why:** AppSpring's React screens start from the same two things: the app bar with a main slot, and a page's header. Both exist in the kit as HTML helpers (the bar, D-17, D-236; `.back`, `.lede`, `.actions`); a React app on shadcn/ui had to put them together by hand, and its buttons were its own.
- **AppShell** (`src/blocks/app-shell.ts`) is `Bar` of `@forspring/ui/react` with the props an app has: `product`, `orgs` as orgList's links (name, `role` AccessLevel, `href`, `current`), `user`, `lang`, the product switcher and a help link. The box and the behaviour are the helpers' (the test compares the bar's outer HTML with `bar()`'s), so the details menus, the phone's two rows and the skip link are one implementation. **No DropdownMenu:** the details pattern does everything the bar needs with no script, so no `@radix-ui` is vendored.
- **PageHeader** (`src/blocks/page-header.ts`): one h1, a lede, `.back`, a shadcn `Badge` for the status (always a word), the primary first then the secondary actions as shadcn `Button`s. At 560 px and under the actions stack, each full width, 44 px from `shadcn-theme.css`; from 561 px the row is title left, actions right.
- **shadcn parts** (`src/blocks/ui/button.ts`, `badge.ts`) are shadcn new-york-v4 (MIT) as source with `class-variance-authority`, `clsx` and Radix Slot replaced by a lookup and the kit's `slot()`: no new dependency. They write `data-slot`, `data-variant` and `data-size`, the attributes `shadcn.css` and `shadcn-theme.css` read, and leave out what the theme owns: height, radius, the ring and the shadow (the kit has no elevation but its two tokens). Destructive is the family's danger look (D-44), not shadcn's filled `text-white`; outline and ghost write `text-foreground` because the kit's bare-button rule paints a button primary where it reaches one.
- **The island (D-112):** a shadcn app marks its root `data-kit`, which stops the kit's base rules on class-less elements. Both blocks draw a `data-forspring-ui` island (the bar's wrapper, the header), so the bar, the h1 and `.back` keep the kit's rules inside such an app.
- **Proof:** `dist/demo/blocks/index.html` and `blocks/bare.html` (`demo/blocks.ts`, written by `pnpm build`), light and dark at 1280 and 380 in the audit (0 findings), pictures at 1440 and 390. The demo has no Tailwind build, so `UTILITIES` in `demo/blocks.ts` is the stand-in for the utilities the blocks write (as test/fixtures/shadcn.html does), and test/blocks.test.ts holds that every class a block writes is in it or is the kit's. The page is in `.forspring-ui-check.json`.
- **Tests:** test/blocks.test.ts: the recorded export list, the bar's markup equal to `bar()`'s, the org list's names, levels and links, escaping, the header's parts and its phone classes, no raw colour in a class.

## D-239: barecn mode for the buttons: `setUi('kit' | 'barecn')` and a per-call `ui` option (no version bump)

Context: epic doz. The server-drawn consoles (FlowSpring, SiteSpring, PulseSpring, account) move to barecn/Basecoat markup, so the helpers must be able to draw it. Default stays `kit`; the default markup is byte-identical.
- **API:** `setUi(mode)` and `getUi()` in `@forspring/ui/html` (module state; a Worker calls `setUi` once at module start). `ui?: 'kit' | 'barecn'` on `ButtonOptions` (so on `button()` and the React `Button`), on `dialogTrigger()`, and on `ActionButton` and `LinkButton`; it overrides the default for that call. Code is `src/ui-mode.ts`, which imports nothing.
- **Map:** `class="btn"`; secondary (React) -> `data-variant="secondary"`; ghost -> ghost; danger, critical -> destructive; warning, success keep their name; small -> `data-size="sm"`; icon-only -> `data-variant="ghost" data-size="icon"` (a named variant wins over ghost; aria-label stays); `wide` stays as a class (`btn wide`); row-menu, bare, bar-item, page-menu and a caller's className stay next to `btn`. `<a>` takes the same. Every other attribute is as in kit mode. In kit mode React `secondary` is still the ghost.
- **Helpers that draw buttons follow the default** (they have no per-call option): notice action, errorState retry, pagination, toast action, undo and dismiss, dialog footer and close, help panel, approval and request buttons, tasks bar item, holdToConfirm.
- **Not covered yet:** fields, notices, tables and tags (their barecn CSS does not exist); buttons made by page scripts' own markup, `.strip-action`, `.mc-chip-remove`, `.org-picker-row`, `switchButton`, `googleButton`, the tag remove button, the tooltip trigger.
- Test: test/set-ui.test.ts. Docs: one line under `button()` in docs/usage.md.

## D-240: `stacked-touch`: a control or a box glued to the box below it is an audit error (no version bump)

- **Fault (cos 7831, SiteSpring's review workspace):** a 44 px button, "Inviter en til at kommentere", sat with 0 px between it and the work-area card under it, and "Send alle til Spring" sat on the first comment card in the right panel. The alignment audit passed both: `block-gap` reads the gap only between blocks of a `main`, `section`, `article`, `aside`, `form` or card, ignores a gap of 1 px or less ("blocks that touch") and is a warning, and `button-gap` reads the buttons of one row.
- **Rule:** `stacked-touch`, a basics rule, always an error (`error: true`). Consecutive in-flow, visible siblings, one directly above the other and overlapping sideways. (1) The upper one is a control or an actions row (a button, link-button, `[role=button]`, or a block that draws no box and whose last visible child is one, up to four levels down, with no trailing text) and the lower one is a card, panel, table, fieldset, notice or any block that draws a border or a fill: the gap is below `--rhythm-stack` (16 px) -> finding. (2) Both draw a box (border or fill), both are block-level and neither is a form control, and the gap is 1 px or less -> finding. The finding sits on the lower block and names both, the measured gap and the tokens (`--rhythm-stack` 16, `--rhythm-flow` 24, `--rhythm-section` 48). The smallest rhythm step for blocks is `--rhythm-stack`; 4 and 8 px stay legal inside a field and an actions row.
- **Exempt (conservative):** a pair inside a parent that draws a border or a fill (the rows of a card), a table, thead/tbody/tr, `ul`, `ol`, `dl`, `.segmented`, `details`, `[role=tablist|toolbar|group|radiogroup|list|table|grid|row|menu|listbox]`, a bar, nav, dialog or popover, a region's own kit (`[data-kit]`), a pair that overlaps, absolute, fixed or sticky boxes, and a gap of 16 px or more. Cards in a `.cards` grid with a gap pass because the measured gap is the drawn one. A heading above a button is not read.
- **Calibration:** see docs/calibration-yne.md, "stacked-touch (D-240)": the numbers over every page in dist/demo.
- **Tests:** test/audit.test.ts `stacked-touch (D-240)`: `stacked-touch-red.html` (three errors), `stacked-touch-green.html` (the same markup with the tokens: none), `stacked-touch-negatives.html` (a form, a list, rows in a card, a table, a cards grid, `.segmented`, `details`, text under a button: none), the demo and button inventory at 0; test/rule-coverage.test.ts.
- **Number:** D-240 is the next free on origin/main plus the open branch lead-ui/setui-buttons (D-239); the lead checks open PRs.

## D-241: `@forspring/ui/blocks`: DataTable, FormBlock, ActionButton and TypedValue, the second batch of AppSpring blocks (no version bump; epic doz, tick lxx)

- **Number:** D-239 (lead-ui/setui-buttons) and D-240 (lead-ui/audit-block-touch, and provisionally lead-brand/blocks-batch3) are taken on open branches, so this is D-241. Renumber at merge if the order changes.
- **Why:** AppSpring's list, edit and act screens repeat four things: a table of typed columns, a form with fields and errors, a button for an action that is dry first and then commit, and a value drawn by its kind. Each is built once, from the kit's rules, so no screen draws its own.
- **DataTable** is controlled and decides nothing: the app sorts and slices. Semantic table in a labelled, focusable region that scrolls inside itself; the sorted header has `aria-sort` and an arrow; numbers and money at the end in tabular figures; one row action is a small button, two or more the kit's `Menu` row menu (D-165, the "..." with a 44 px tap), centred on the row's first line as `row-action-size` asks.
- **FormBlock and FormField** use the kit's `ErrorSummary` (D-30) at the top and spacing classes that are the rhythm tokens: 16 px between fields, 8 px label to control, 4 px control to hint. The error is words with an icon beside the invalid control. Pending disables the buttons and stacks the idle and working words in one grid cell, so the button is as wide in both states.
- **ActionButton** follows the offers of sdk-shape-1: `hidden` draws nothing; `refused` is `aria-disabled`, still focusable, with the refusal's words on the page under it (no tooltip: a tooltip is not reached by touch); `legal` is dry run, preview, commit, with a pending and an error state per step and Retry.
- **TypedValue** has one rule for what a viewer may not see: `withheld` takes no value, so the value and its length cannot reach the markup. An empty value is an en dash with "no value" (or "ingen værdi") for a screen reader. The lock is Lucide's (ISC), drawn inline: the kit's icon set has no lock yet.
- **shadcn parts** (`src/blocks/ui/field.ts`): Label, Input, Textarea, a native Select (the slot of shadcn's select trigger, so shadcn-theme.css gives it the control box) and Checkbox, as source, no `@radix-ui`, `class-variance-authority` or `clsx`: no new dependency. The blocks use the kit's `Menu`, `ErrorSummary`, `Icon`, `.spinner` and `pageOf`.
- **Proof:** dist/demo/blocks/data-table.html, form.html, action-button.html and typed-value.html (`demo/blocks/batch2.ts`), drawn in a `[data-kit]` app so only the blocks' classes and shadcn-theme.css style them; `UTILITIES_2` is the stand-in for the Tailwind classes they write, and test/blocks-2.test.ts holds the list complete.
- **Tests:** test/blocks-2.test.ts (markup, wiring, words in both languages, escaping, the sort cycle, paging, the dry-then-commit flow with pending, failure and Retry, focus) and the recorded export list in test/blocks.test.ts.

## D-242: `@forspring/ui/blocks`, batch 3: navigation, states, approval, confirm, filter and toast (no version bump; epic doz, tick lxx)

- **Why:** AppSpring's app generator needs the rest of the predefined set that an app's screens are made of (lxx, Peter 15 Dec 2026: apps are React + shadcn/ui; agents start from blocks). Batch 1 (D-238) was the shell and the header; this batch is eleven more names, built by two workers on the batch-1 pattern and joined by lead-brand. Batch 2 (DataTable, FormBlock, ActionButton, TypedValue) is lead-ui's.
- **NavTabs, NavBar, SideNav:** one family inside AppShell's main. Real `<a href>` links (works server-rendered), `aria-current="page"` drawn by weight and shape as well as colour, a count is a Badge, 44 px at 560 px and under, tabs scroll sideways with the ring whole on four sides. SideNav folds into a native `details` on a phone; on wide screens it shows the list through `::details-content` (Chromium 131+, current Safari and Firefox): an older browser keeps it folded.
- **RefusedState:** the kit's warning notice with the words of `src/refusals.ts` (title, text, fix) in `da` or `en`, `role="status"` or `"alert"` with `assertive`; its title is a `div` because a `strong` inside an island takes the page's colour over the notice's (1.58:1 in dark). **EmptyState**, **StatStrip** (a `dl`; a delta's direction is a glyph plus a hidden word, its colour neutral since up is not always good).
- **ApprovalCard:** with no handlers a `form method=post` with two submit buttons (`formaction`, `name`, `value`): works with no script; a decided card shows the outcome word and no buttons. **ConfirmDestructive:** the kit's native `dialog` as `role=alertdialog`, Cancel focused, Escape cancels, `typeToConfirm` keeps Confirm disabled until the text matches. **HoldToConfirm:** fires only after a hold of 800 to 5000 ms (pointer, Space, Enter), never on a click, no transition under reduced motion. **FilterBar:** a `form method=get role=search`, native selects, removable chips, a polite count. **ToastRegion:** a named `section`, a polite and an assertive area, undo toasts held at least 8 s and paused on hover or focus, never takes focus.
- **No new dependency, no CSS change:** blocks use the vendored shadcn Button and Badge, `data-slot="card"` surfaces and the kit's `.dialog`/`.notice` classes. The ghost Button variant gets `bg-transparent` (the kit's bare `button` rule had painted it primary).
- **Proof:** `dist/demo/blocks/nav-states.html`, `actions.html` and `dialogs.html#d-site` / `#d-order` (`demo/blocks-pages-3.ts`, written by `pnpm build`), 0 audit findings at 1280 and 380, light and dark; pictures at 1440 and 390. Tests: test/blocks-3a.test.ts and test/blocks-3b.test.ts, and the recorded export list.
- **Known limits:** the opened phone SideNav and the keyboard ring on all four sides were checked by lead-brand in pictures; the dialogs' demo is static markup (a small script opens them).

## D-243: `@forspring/ui/blocks`, batch 4: RecordView, CalendarGrid, SpringChatPanel and BoardLanes (no version bump; epic doz, tick lxx)

- **Why:** the last four pieces of the set an app's screens are made of (lxx, Peter 15 Dec 2026): one record's page, a calendar, Spring's chat panel and a board. No new dependency, no CSS change, no new vendored shadcn part: they sit on Button, Badge, ActionButton, TypedValue, NavTabs, ApprovalCard, EmptyState and the field parts.
- **RecordView:** `lang`, `facts[{label, value}]` (a TypedValue kind each: a `withheld` fact shows a word and a lock, never the value), `factsHeading`, `sections[{heading, facts?, content?, tab?}]`, `tabs` (real links with `aria-current="page"`, or controlled `{items, tab, onTab}` drawn as buttons; sections with a `tab` show only on it), `offers[]` (ActionButtons in a `role="group"`: legal, refused with its reason on the page, hidden draws nothing, as sdk-shape-1). Facts are one column on a phone and two from 561 px.
- **CalendarGrid:** `view` month or week, `date`, `today` (passed in, the block never reads the clock), `events[{id, title, start, end?, time?, href?}]`, `maxPerDay`, `onDate`, `onEvent`, `lang`. A `role="grid"` with seven column headers (the full weekday name hidden visually), Monday first, one tab stop (the selected day), arrows move a day or a week, Home and End the week's ends, PageUp and PageDown a month. Today is the word "Today" or "I dag" and a filled circle. A day over `maxPerDay` shows "+N more". Below the grid the selected day's events are listed in full (or an EmptyState); on a phone the cells show a count and that list is the way in. The title is `aria-live="polite"`.
- **SpringChatPanel:** `messages[{id, from, text, at, note?, extra?, approval?}]`, `onSend`, `pending`, `error`, `onRetry`, `lang`, `title`, `maxLength`. The app owns the messages; the block's own state is the composer text. `role="log"` `aria-live="polite"`, focusable to scroll, scroll-to-newest and a cue when more is above or below. Pending shows "Spring is working" and Send busy; the error is `role="alert"` with Try again; Enter sends, Shift+Enter is a new line, IME composition is ignored; a message with `approval` draws an ApprovalCard. The sender is "Spring".
- **BoardLanes:** `label`, `lanes[{id, heading, cards}]`, `onMove(cardId, toLaneId, fromLaneId)`, `lang`. A section per lane with a count Badge; a card has a title (a link with `href`), facts in a `dl` and a status Badge with its word; every card has a labelled "Move to..." select (no drag needed), the move is announced politely and focus returns to the moved card. Lanes scroll inside themselves (focusable, with a cue), an empty lane is a compact EmptyState, lanes sit in a row from 561 px.
- **Proof:** `dist/demo/blocks/record-view.html`, `calendar.html`, `spring-chat.html`, `board.html` (`demo/blocks-pages-4a.ts`, `4b.ts`), 0 audit findings at 1280 and 380, light and dark; pictures at 1440 and 390 looked at.
- **Known limits:** the demo pages are static markup, so the calendar's keys and the board's move are proven by the mounted tests; the chat log shows at its top in the static picture because scroll-to-newest runs in a browser.

## D-244: barecn mode for `table()`, `tag()` and `notice()`: the `ui` option and `setUi` reach them (no version bump; epic doz)

- **Context:** D-239 did the buttons. The consoles' table, tag and alert CSS now exists (barecn-console-table-tag, barecn-console-fields-alerts). Default stays `kit`; the default markup is byte-identical (tested against fixed strings).
- **API:** `ui?: 'kit' | 'barecn'` on `TableOptions` and `NoticeOptions`; `tag(text, tone?, { ui })` takes a third argument. Unset, `setUi()`'s default. The table's search button follows the table's `ui`; a notice's action button follows the notice's.
- **Map:** table: the `.table-wrap` frame stays, `<table class="table">`. Tag: plain -> `badge` `data-variant="outline"`, primary -> `badge` (default variant), success, warning kept, danger -> `destructive`. Notice: `div.alert` with `data-variant` destructive (error), success, warning, none for info; the role is as in kit mode; children are the icon, `<strong>` label, `<section>` (title as `<p><strong>`, text, ref) and `<footer>` for the action. A signal notice has no variant and drops its `signal-*` class (barecn has no name for it).
- **Not covered:** `errorSummary`, `errorState` (still `.notice.error`), `removableTag`, the task bar's and help status tags use `tag()` with the default only, `state()`, `strip()`, the table's pagination and chips, `field()` and the form helpers.

## D-245: barecn mode for `field()`, `errorSummary()`, `errorState()`, `removableTag()` and `pagination()` (no version bump; epic doz)

- **Context:** D-244 did table, tag and notice. These five are the rest of the forms and alerts the consoles draw. Default stays `kit`; the default markup is byte-identical (tested against fixed strings).
- **API:** `ui?: 'kit' | 'barecn'` on `FieldOptions`, `ErrorSummaryOptions`, `ErrorStateOptions`, `RemovableTagOptions` and `PaginationOptions`. Unset, `setUi()`'s default.
- **Map:** field: `div.field.grid` (gap set once in the console CSS: label to control 12 px), `label.label`, `input.input` / `textarea.textarea` / `select.select`, hint `p.text-muted-foreground`, error `p.text-destructive`; ids, `for`, `aria-describedby` and `aria-invalid` as in kit. errorSummary: `div.alert[data-variant=destructive]` with the same id, `role="alert"`, `tabindex="-1"`, `autofocus` and `aria-labelledby`; icon, `<h2>` title, `<section><ul>` of links. errorState: the same alert with a `<strong>` label, `<section>` (text, `details` with the ref) and a `<footer>` holding the retry as a barecn destructive small button. removableTag: `span.badge` (tone mapped as `tag()`), the remove button keeps `tag-remove` and its visually-hidden label as the only name. pagination: the nav, range and steps stay; the two buttons are barecn ghost small, an end is a `span` with `aria-disabled`.
- **Not covered:** the table's search and chips, `state()`, `strip()`; the table's `paging` option follows `setUi()`'s default, not the table's `ui`.

## D-246: `pageHeader()` for a server-drawn page, and barecn mode for `strip()`'s action (no version bump; epic doz)

- **Context:** `PageHeader` (D-238) is a React block; a server-drawn console had no html helper and drew the box by hand (areas/ui PAGE-HEADER-SERVER.md). `strip()` (D-48) kept its own bordered action button in barecn consoles.
- **API:** `pageHeader({ title, lede?, back?, status?, primary?, secondary?, ui? })` in `@forspring/ui/html`: `<header class="page-header">` with the kit's `.back`, one h1 with an optional `tag()` status, the lede, and `.page-header-actions` (the primary first; the secondaries are ghost buttons unless a `variant` says otherwise). Buttons and tag follow `ui` / `setUi()`. `strip({ ui })`: unset, `setUi()`'s default.
- **Map:** the strip keeps its box, amber and ellipsis in both modes; only the action changes: kit `.strip-action`, barecn `.btn[data-variant=ghost][data-size=sm]` (a link, or the submit button inside the POST form, hidden fields kept); `.strip .btn` takes the strip's ink.
- **Layout:** title left and actions right from 561 px; at 560 px and under the actions stack, each full width. CSS in components.css, tokens only. Kit-mode `strip()` output is byte-identical (tested).
- **Not covered:** `state()` and the table's chips.

## D-247: `stacked-touch` part 2 skips two full-bleed bands of different fills (no version bump)

- **Context:** a website's bands (`main > section.section` followed by `section.section-soft`) each span the whole viewport width, differ in background and touch by design. D-240 part 2 flagged them as a box on a box.
- **Rule:** part (2) skips a pair when both boxes are full-bleed (left edge <= 1 px from the document's left edge, right edge <= 1 px from `document.documentElement.clientWidth`) and their computed background colours differ. Two full-bleed boxes of the same colour that touch stay a finding. Part (1), a control above a box, is unchanged.
- **Tests:** test/audit.test.ts `stacked-touch (D-240)`: `stacked-touch-bands-negatives.html` (two bands, different fills: none), `stacked-touch-bands-red.html` (same fill: one error); red, green and negatives unchanged.
- **Number:** D-246 may be taken on another open PR, so this is D-247.

## D-248: barecn mode for `state()` (no version bump; epic doz)

- **Context:** D-244 and D-245 left `state()`. Default stays `kit`; the default markup is byte-identical (tested against fixed strings).
- **API:** `ui?: 'kit' | 'barecn'` on `StateOptions`. Unset, `setUi()`'s default.
- **Map:** a FAILED state draws `div.alert[data-variant=destructive][role=alert]` with the error icon, the title as `<strong>`, the text and the ref in the `<section>`, the action in a `<footer>` (as `errorState()`, D-245). EMPTY and LOADING stay the kit's markup in both modes: barecn/Basecoat has no empty-state or skeleton component in the compiled console CSS yet; a later decision maps them when lead-ui's CSS has them.
- **Not covered:** the table's chips.

## D-249: `edge-align` and `row-align`: one block off its siblings' edge, one item off its row, are audit errors (no version bump; tick 1bv, rule F)

- **Fault (promise p-57ad37c9, SiteSpring's alignment check):** the alignment rules released since v0.109 (`alignment-shared-edge`, `-shared-baseline`) read only a stack that mostly shares one edge and one text line in a row with a 2 px spread. Two planted faults on a test page gave no finding: one paragraph indented 37 px among three, and one text 9 px below the top of its row.
- **Rules, always errors (`error: true`), basics rules in `basics-measures.ts` (`loneOffset`):** (1) `edge-align`: in a plain block container three or more stacked in-flow blocks (one column, each under the one before), all but one starting on one left edge (within 1 px), the odd one 4 px or more to the right or left. (2) `row-align`: in a flex row (`nowrap`, `align-items` not baseline) two or more items on one line where no alignment holds for all (tops, centres or bottoms within 1.5 px, nor the centres of their first lines within 2 px), and one item is the cause (taking it out makes one hold; with two items, the one set lower). Reported on the odd item, naming it, the offsets and what was expected.
- **Exempt, each with a case in the negatives page:** as the odd block of a stack: a list, definition list, menu, blockquote, pre, figure, details, dialog, aside, table, form control, media, iframe, nav, `[role=dialog|group|list|region]`, `[data-kit]`, a block that draws a border or a fill, and a block centred in its parent (equal room both sides). A container that is flex or grid is not a stack. A stack that is not one column (side by side, floated, absolute) is not read. In a row: `align-items: baseline`, a wrapping row, an item with its own `align-self`, an item out of flow or hidden. An icon or mark beside a paragraph counts as aligned when it sits on the paragraph's first line.
- **Calibration:** docs/calibration-yne.md, "edge-align and row-align (D-249)". First pass over every `dist/demo/**/*.html` (47 files, 188 page runs at 1280 and 380 px, light and dark): `edge-align` 0, `row-align` 134, all false alarms of one kind (an icon, mark or badge next to a multi-line text, a row that wraps): the first-line mode and the wrap exemption were added, one round. Second pass: 0 in 188. SiteSpring console harness (7 views, 28 page runs): 0. No exemption was widened to reach zero: both additions are a description of what the alignment is.
- **Honest limits:** `row-align` does not read a wrapping row, and a row where the odd item cannot be named (two or more disagree at once) is left alone. `edge-align` reads left edges (the start edge in a left-to-right page) of boxes, not the ink of the first line.
- **Tests:** test/audit.test.ts `edge-align and row-align (D-249)`: `lone-offset-red.html` (the 37 px paragraph, the 9 px item and an 8 px item of a three-item row: three errors), `lone-offset-green.html` (the same page with nothing off: none, light and dark, 1280 and 380), `lone-offset-negatives.html` (a list and a nested list, a quote, a pre, a centred block, a cards grid, baseline and centre rows, an item with its own align-self: none). test/rule-coverage.test.ts lists both rules.
- **Pins:** a product that pins the tag carrying these rules can see its `ui-audit` error count rise (two new error rules); the owner meets it on their next pin and fixes the margin or padding the finding names.
- **Number:** D-249 is the next free after D-246 (main), D-247 (twice: #288 merged, #289 open) and D-248 (reserved); the lead checks open PRs.


## D-250: a page with a table uses the window; a table's first column is never cut; a cell has one baseline; `table-scroll-needless` and `cell-baselines` are audit errors (no version bump)

- **Fault (Peter, FlowSpring's Flows page):** the kit's `table()` in a shell with a menu sat in a 760 px column (`.app > main`) inside a 1120 px frame (`.has-menu .wrap`) and scrolled sideways inside `.table-wrap` (first column cut at "ATCH", last at "Næste") while the window had hundreds of pixels free; and a cell holding `signal()` (dot and word) and a date link had the link a few px above the signal's baseline.
- **Cause 1:** the reading measure (760 and 1120) applied to a table page too. **Cause 2:** `.signal` is `inline-flex` with `align-items: flex-start` and the mark moved down by `translate`; the flex row's baseline came from its first item, the mark, not the word, so the cell's line sat the signal 4 px off the link beside it.
- **Fix (css/components.css):** `.has-menu:has(.table-wrap) .wrap` takes `max-width: 1600px`; `.app:has(> main .table-wrap) > main` takes `max-width: min(100%, 1600px)`. A page without a table keeps 1120 and 760 (the rules do not match it; a test compares computed widths). The first `th` and `td` of a `.table-wrap table` is `position: sticky; inset-inline-start: 0; z-index: 1`, on the card ground, `min-inline-size: 12rem` and `overflow-wrap: anywhere` (a selectable table's tick column is left alone), so it is readable while the rest scrolls. In `td` and `th` a `.signal` is `align-items: baseline` with no `translate` on its mark: the signal's baseline is its word's.
- **Rules, always errors, basics rules in `basics-measures.ts` (`tableScrollNeedless`, `cellBaselines`):** (1) `table-scroll-needless`: a `.table-wrap` (or an element that has a `table` as its child) with `overflow-x` auto or scroll whose scrollWidth is more than 1 px over its clientWidth, whose container (the nearest ancestor up to the body with a max-width) leaves 200 px or more of the window free to its right, and where the window could hold the table (scrollWidth within the room from its left edge to the window's right edge). (2) `cell-baselines`: in a `td` or `th` two or more inline, inline-block or inline-flex children with text on one line whose text baselines (range top plus the font's ascent) differ by more than 1.5 px; reported on the cell, naming the two furthest apart.
- **Exempt, each with a case in the negatives page:** a phone (nothing free beside the container), a table no window holds (3000 px), a `pre` that scrolls, a bigger link on the same baseline, a tag, an icon-only inline box, and a child on a line of its own.
- **Calibration:** docs/calibration-yne.md, "table-scroll-needless and cell-baselines (D-250)": 188 page runs of `dist/demo`, 0 and 0, no tuning round.
- **Measured (Flows fixture, 6 columns, 9 rows, shell with menu):** table width 758 px before and 1134 px after at a 1440 px window (frame 760 to 1136), 758 and 1294 at 1920; no sideways scroll at 1440 or 1920 after. At 390 px the table still scrolls inside its frame (no page scroll), the first column 192 px wide stays at the start while the rest scrolls. Cell baseline delta, signal against link: 4 px before, 0 px after.
- **Honest limits:** `cell-baselines` reads the first line of each inline child and children of the cell, not nested spans of its own; the ascent is the font's, read in a canvas. The sticky first column covers the cells that scroll under it, so a `td` with a ground of its own in the first column (`tr:target`, a selected row) keeps that ground (the sticky rule has zero specificity).
- **Tests:** test/audit.test.ts `table-scroll-needless and cell-baselines (D-250)`: `table-wide-red.html` (table in a 760 container at 1440: one scroll error and one baseline error with the numbers), `table-wide-green.html` (same markup, container 1600: none, light and dark, 1440 and 1920), `table-wide-negatives.html`, and `table-shell-menu.html` against `table-shell-menu-none.html` (computed widths: 1600 and over 1200 with a table, 1120 and 760 without). test/rule-coverage.test.ts lists both rules. The demo gains the section "Tabel i fuld bredde", last, with its visual baselines.
- **Pins:** a product with its own frame capped narrower than the window around a table sees `table-scroll-needless` on its next pin.
- **Number:** D-250 is the next free after D-249 (main); no open PR held a D number above D-249 when taken (`gh pr list` was empty).

## D-251: `forspring-ui-lint`: a console's local styles for tables, tags, buttons, headers and forms fail CI, existing ones held to waivers that expire (no version bump)

- **Rule (Peter, via cos):** no hand-made markup or local CSS for anything the kit already has. The kit now ships the check, so each console repo runs it in its own CI: `forspring-ui-lint` (bin; `node node_modules/@forspring/ui/dist/lint/cli.js`), source in `src/lint/`, built into `dist/lint/` by the audit compile, like `dist/check/`.
- **What it reads:** `forspring-ui-lint.json` (`css`, `sources`, `ignore`, `waivers`). Its own small CSS reader (no postcss: the package has one runtime dependency and a git install runs no build) that handles comments, strings, `url(...;...)`, selector lists, `@media`/`@layer`/`@supports`/`@container`/`@scope` and CSS nesting, and skips `@keyframes`/`@font-face`. A hit is a rule whose selector's last compound is a table, tag, button, header or form name and that declares a non-custom property. Inline `<style>` blocks and `style=""` on such elements count the same.
- **Waivers:** `id`, `file` glob, `selector` (substring), `category`, `reason`, `owner`, `tick`, `expires`. Exit 1 for an unwaived hit, an expired waiver (its hits are unwaived again) or a waiver that matches nothing, so the list only shrinks. Exit 2 for a config error. `--init-waivers` writes the baseline. The clock is `FORSPRING_UI_LINT_TODAY` (tests) or the system date. The report ends with `local-css-lines: N` (non-blank, non-comment lines of the `css` globs) for the inventory.
- **Honest limits:** the last compound only (no cascade, no "this class is used on a table"), so `.cell-x` on a `td` is not seen; inline styles are matched on the element's own tag/class/type/role; JSX `style={{}}` objects are not read; a name outside the list (`.btn`-like `.cta`) is not a hit. The list is the spec's, widened only by `-suffix` names.
- **Tests:** test/lint.test.ts over test/fixtures/lint/ (clean, red with all five categories, waived, expired, stale, custom-property-only, vendored, inline, media/list/nesting), plus the bin's exit codes; test/build.test.ts now also checks `dist/lint/`.
- **Number:** D-251 is the next free after D-249 (main) with D-250 taken by the open table-width work; checked against `gh pr list` (none open) and origin/main.

## D-252: the kit DataTable scrolls in its frame and hides its label; the tokens' color-scheme follows the nearest theme through a token scope (no version bump; DataSpring t5h, epic doz)

- **Fault (DataSpring's production pictures, kit 0.121.0):** (1) the bar stayed white on a dark page; (2) the DataTable at 390 px cut every column past the third inside its frame with no scroll cue; (3) its label was drawn as a centred caption on the table's top border at 1440 px and as a clipped fragment ('Pi') at 390.
- **Cause 2 and 3:** the block carried its frame, its sideways scroll and its hidden caption as Tailwind utility classes (`overflow-x-auto`, `min-w-max`, `text-start`, `visually-hidden`), and a product's Tailwind does not scan `node_modules`, so those utilities were never generated: no frame scroll, no table width, a caption in the browser's default (centred) style. The server `.table-wrap` has real CSS and was fine.
- **Fix 2 and 3 (css/shadcn.css, on the block's `data-slot`s, so a rich app that loads only the preset gets it too):** `[data-slot=table-container]` is the server frame (border, card radius, `overflow-x: auto`, the same four-gradient edge shadows as `.table-wrap`); the table is `min-width: max-content`; the first column is `position: sticky` at the start edge, painted in its row's surface; the caption (`[data-slot=table-caption]`) is visually hidden unless the block has a `caption` (then `data-visible`, start aligned, as `.table-wrap caption`). components.css: the row header `th scope=row` of a DataTable body is a cell (card surface, body type), not the bare `th` header style. The markup keeps `tabindex=0`, `role=region` and `aria-label`.
- **Cause 1:** the tokens' `:root` block set `color-scheme: light dark`, and `[data-theme=dark]` set `color-scheme: dark` only on the element that carries the attribute. On the kit's own pages the bar already followed the nearest theme (scope element, html, system: tested, they were right before this change). A product that scopes the kit's token file under its own class (a rewrite of `:root`) re-declared `light dark` on that class and shadowed the theme html had chosen.
- **Fix 1 (src/emit.ts):** `[data-theme]` also sets `--_scheme`, and the `:root` block reads `color-scheme: var(--_scheme, light dark)`: a custom property inherits, so a token scope below an explicit theme keeps it, and the nearest theme still wins.
- **Not fixed here (DataSpring's side, said in the report):** DataSpring's `suiteScope.ts` rewrites `[data-theme=...]` to `.fs-ui[data-theme=...]` and `:where(.fs-ui) [data-theme=...]`, so a theme on `html` never reaches the scope; the scope's own `data-theme` (`consoleTheme()`, read once at render) is what the bar follows. If that attribute is `light` while the page is dark, the bar is white by the rule, not by a kit fault.
- **Tests:** test/dataspring-faults-browser.test.ts (Chromium; in `test:browser`): the bar's background for scope dark, html dark, system light and dark, a token scope under html dark, light nested in dark; the DataTable at 390 px (overflow, scrollable, page does not overflow, two edge shadows, region, tabindex, name, first column stays at the start edge when scrolled to the end); the label hidden at 390 and 1440 px; a visible caption left aligned. test/build.test.ts: the tokens' new lines. Written red first (5 of 13 failed on the old dist), green after.
- **Number:** D-251 is on open PR #292 and D-250 on the tablewide PR; D-252 is the next free.

## D-253: a switch input is not a text field: the kit's field rules leave `input[role="switch"]` alone (no version bump)

- **Fault (Infinitary, account admin):** a Basecoat/barecn switch, `<input type="checkbox" role="switch" class="input">`, took the kit's field rules: the 3 px `--radius-control` (square corners on a pill track) and the 18 px checkbox box (width and height) over the switch's own 2rem x 1.15rem. The kit sits in the last layer, so it beat the barecn layer.
- **Fix:** `:where(:not([role="switch"]))` in two selectors of css/components.css: the `input, select, textarea` type/radius/width block, the checkbox/radio 18 px rule. Inside `:where()`, so specificity is unchanged. Every other input is byte-identical in behaviour. The kit's own `button[role=switch]` is a button and was never matched.
- **Test:** test/switch-field-browser.test.ts with test/fixtures/switch-field.html (a barecn-style switch stand-in in an earlier layer plus a text input): switch radius is a pill and its size 32 x 18.4 px; the text input keeps 3 px and 44 px; 1280 and 390 px, light and dark. Red before the fix (radius 3).
- **Number:** D-253, next free after open PRs D-250 to D-252.

## D-254: a page with a table uses the window up to 2560 px (D-250 capped it at 1600) (no version bump; tick q96)

- **Fault (Peter, window about 2758 px wide):** D-250's 1600 px cap left a table 1294 px wide at a 2560 px window (menu 220 + gap + table), about 500 px empty to its right: the page was 50 % blank at a wide window.
- **Fix (css/components.css):** the cap for a page with a `.table-wrap` is 2560 px: `.has-menu:has(.table-wrap) .wrap { max-width: 2560px }` and `.app:has(> main .table-wrap) > main { max-width: min(100%, 2560px) }`. The frame's own side padding stays as the gutter, so the table never touches the window edge. A page without a table keeps 1120 and 760. D-250's other rules (sticky first column, baselines, the two audit rules) are unchanged; where D-250 says 1600, 2560 now holds. The audit's `table-scroll-needless` reads the container, not the number, so it needs no change.
- **Tests:** test/audit.test.ts, the computed-width case: with a table the frame is 1920 at a 1920 window, 2560 at 2560 (main = window minus menu, gap, gutters) and 2560 at 2758; without a table 1120 and 760. At 1280 and 380 nothing changes (cap not reached), so the demo's baselines hold.
- **Number:** D-254, next free after D-253 (origin/main) and the open PRs.

## D-255: the design book is built from brand/book/*.md into dist/book/ (no version bump)

- **What:** `scripts/book.ts` (`pnpm run book`, and the last step of `pnpm run build`) reads the 13 pages in `brand/book/` and writes `dist/book/<page>.html` and `dist/book/index.html`, beside `dist/demo/`, so one URL carries both. The pages link the kit's own `../tokens.css`, `../fonts.css` and `../components.css` and use the kit shell with the book's pages as its menu; light and dark follow the system.
- **One source of values:** a page holds no token value. Every `{{placeholder}}` is resolved from `tokens/` through `model()` in `src/emit.ts`, the reader that builds `dist/tokens.css`; the tables (`{{table:roles}}` and the five others) are made from the same model, a live sample (`:::sample name`) is drawn by the helpers of `src/html.ts` that the demo uses, and `:::logo product` shows `dist/brand/<product>/logo.svg`. The contrast of paper on a product's colour is computed with `src/color.ts` and floored to one decimal.
- **Fails with file:line:** an unknown placeholder, sample, logo or table; a placeholder that resolves to nothing; a page missing from the numbering; a link to a page or heading that does not exist or to anything but https or a page; a form outside headings, paragraphs, lists, tables, bold, code and links; and a hex colour, a px value or a seconds/ms value typed in the text (front matter and code spans included, fenced code blocks left out as examples) that is not in `brand/book/allowed-numbers.json`.
- **Names:** customer and person names are covered by the D-57 guard (`scripts/name-guard.ts`, list in the secret `UI_NAME_GUARD` on ui-ci; no list or hash lives in the repo), which scans `brand/book/` with every other tracked file; `test/book.test.ts` runs it when `UI_NAME_GUARD` is set and skips with a message otherwise, and fails e-mail addresses and URLs outside forspring.ai and github.com/forspringai. The first name removed from the book's first commit is a partner's name that already stands in other tracked files, so it is NOT added to the secret (lead-brand, 17 Dec); `brand/book/` itself holds no first names.
- **dist/book is committed** like the rest of `dist/` (D-2); the test fails when it is not what a fresh render gives.
- **Tests:** test/book.test.ts (placeholders, every rule above as a red case, samples, built pages, links, names).
- **Number:** D-255, next free after D-254 (origin/main) and the open PRs.

## D-256: eight brand text rules ported from the brand checker into the audit: `em-dash`, `exclamation-mark`, `emoji`, `heading-number`, `heading-comma`, `many-commas`, `alt-text`, and `product-name` extended (no version bump)

- **Source:** the brand checker of the Forspring Visual Identity V1 (`tjek.py`, read first as code, never run): its text checks, each ported as a real DOM rule with a red and a green fixture. Not ported here (separate work): the colour, border-bar and small-text rules, which are rebuilt on computed styles, and the four manual checks, which stay in the design book as checklist items. Messages are English; the Danish rule name (`tankestreg`, `udraabstegn`, `emoji`, `overskrift-nummer`, `overskrift-komma`, `mange-kommaer`, `alt-tekst`, `produktnavn`) is in each finding's note.
- **One measure, `textRules` (src/audit/basics-measures.ts), reads the real page:** the visible text nodes by `checkVisibility`, never the source; skips code, kbd, samp, pre, script, style, template, noscript, math, textarea, option, head, `[data-user-content]` and `[data-third-party-words]` (the existing marks for a customer's or another's words, as chrome-tone), and hidden elements. At most 20 findings per rule.
  - `em-dash` (error): an em dash anywhere, or an en dash with a space on both sides; an unspaced range passes.
  - `exclamation-mark` (error): `!` or the full-width one in text, and in a visible element's placeholder, alt, title or aria-label, and in the meta description. chrome-tone (D-173) still reads product chrome, so a button "Gem!" gives both.
  - `emoji` (error): `\p{Extended_Pictographic}` and the regional indicators (flags), minus the text symbols the kit uses (copyright, registered, trade mark, information sign, arrows U+2194 to U+21AA, play and square marks), which are an emoji only with U+FE0F after them. The kit's own marks (`↗ ↘` in the audit source, `★ ✓ ✗ → ←` which are not pictographs) pass; the demo has 0.
  - `heading-number` (error): h1 to h6 or `role="heading"`, the heading's own visible text starts with 1 to 3 digits and a full stop or bracket, or `1.1`. "3 ting du skal vide", "24 timer" and "24. december" pass.
  - `heading-comma` (review): a comma in a heading, a decimal comma excepted. `many-commas` (review): four commas in one sentence of a block's whole text (inline tags joined), outside parentheses, beside numbers and after kr., fx., bl.a., f.eks., m.fl., e.g., i.e., etc.
  - `alt-text` (error): an img with no alt (not role presentation or none, not aria-hidden), a `role="img"` with no aria-label, aria-labelledby or svg title, an `input type=image` with no alt; a vague alt on an image input or a vague aria-label on a `role="img"` is review. An img's own vague alt stays `alt-says-nothing` (D-178, error): one rule per fault, not a second copy.
  - `product-name` (D-173, extended, error): the Danish genitive (`forsprings` is a finding naming `Forsprings`), and alt, title, aria-label, placeholder and the meta description are read, with the same skips. A name before a full stop was already read (D-173 strips trailing punctuation); `text-product-name-red.html` holds it as a case. BrainSpring follows D-173 (a name in the list).
- **The one mark: `data-example-wrong`.** An element with it (and everything in it) is skipped by every text rule, product-name included, for the design book's do-not examples. The audit prints one `text-opt-out` review line per page with the count of outermost marked elements. There is no `data-tjek` and no other escape hatch: any use of `data-tjek` is a `text-opt-out` error. A test holds that the measure's only data attributes are those four (the mark, the two customer-words marks and the data-tjek error).
- **`--comma-advice` (CI follow-up, PR 300):** `heading-comma` and `many-commas` are reported only with `--comma-advice` (`AuditOptions.commaAdvice`). The browser tests demand no finding at all on the demo page and the help panel, review included, and our own Danish demo and help copy has real comma headings ("Tak, vi vender tilbage" in the help panel's sent state, 5 in the demo), so a default review line would fail them. The advice is for a writer or the design book, not for CI; the other six rules and product-name are always on.
- **Calibration (docs/calibration-yne.md, "text rules (D-256)"):** 0 errors on the 47 demo files at 1280 and 380 px, light and dark; one tuning round on `many-commas` (parentheses and numbers) removed 60 of 72 first-pass false alarms; `heading-comma` has 30 real hits (120 over the four runs) in our own headings, so it ships as review, with the comma rules the design book's plan calls advice. The design book build (PR 299, read only) has one unmarked do-not example with an exclamation mark.
- **Tests:** 18 fixtures `test/fixtures/text-<rule>-red.html` and `-green.html` (eight pairs plus `text-product-name`), ten browser tests "text rules (D-256)" in test/audit.test.ts (one per rule, the product-name extension, and the demo with 0 errors), the export and the no-other-escape-hatch test in test/basics-measures.test.ts, a RULE_FIXTURES row each in test/rule-coverage.test.ts.
- **Number:** D-256, next free after D-255 (open PR 299).

## D-257: the last column's control is never cut by a table's scroll area; a fold in a cell draws its own marker; `table-last-control-visible` is an audit error (no version bump)

- **Fault (Peter, FlowSpring's run page at 390 px):** the Steps table (Trin / Tilstand / Output) showed "Output" tight against the card's right edge and no triangle.
- **Cause:** the table is as wide as the frame at 390 px, so nothing scrolls and the last cell ends flush with the frame's edge with only the cell padding (12 px) after it. The toggle is `<details><summary>`; the product gives `td > details > summary` `display: inline-flex` (a touch target at 560 px and under). A summary is only a list item while its display is `list-item`; as a flex box the browser's triangle (`::marker`, an outside list marker) is not drawn at all. So the word sat at the edge and the triangle did not exist, rather than being clipped (measured: the summary is 323.9 to 368.9 in a frame ending at 389; 0 px clipped). The kit had no rule for a fold in a cell and no room at the end of the scroll.
- **Fix (css/components.css `.table-wrap`, css/shadcn.css `[data-slot=table-container]`, both):** `scroll-padding-inline-end: var(--space-5)`; the last cell (not also the first) has `padding-inline-end` of space-4 plus space-1 (20 px); a `details > summary` in a `td` or `th` sets `list-style: none`, hides the webkit marker and draws a 6 px chevron (`::before`, the colour of the text, turned when open) inside the summary's box, at zero specificity and with no `display`, so a product's own display keeps the marker. No cell gets `overflow: hidden`. Pages without a table are byte-identical.
- **Rule, always an error, `tableLastControlVisible` in `basics-measures.ts`:** `table-last-control-visible`: every `.table-wrap` and `[data-slot="table-container"]` is scrolled to its far right end; each visible `a[href]`, `button`, `summary`, `input`, `select`, `textarea`, `[role=button]` in the last cell of a row must lie inside the container's padding box and inside every clipping ancestor's (0.5 px tolerance); the scroll area itself is read at the end it is scrolled to only (the start side is one scroll back; calibration tuning round). Reported with the element, the container, the clipping box and the px. The scroll position is put back. A table that does not scroll is read at 0, the same state.
- **Measured:** the red fixture (`table-last-control-red.html`, a box with `overflow: hidden` round the toggle in the last cell): 12 px clipped. The green fixture (same table with FlowSpring's summary rule, and a DataTable-frame block with a button and a link, 390 to 1920 light and dark): 0. FlowSpring's case at 390: before, list style type `disclosure-closed` with display `inline-flex` (no marker drawn), summary 323.9 to 368.9 in a frame to 389; after, the chevron is drawn, the last cell's padding is 20 px, and the table scrolls (63 px summary in a cell of 98 px, 290.7 to 389, scrolled to its end with 20 px after the control).
- **Calibration:** docs/calibration-yne.md, "table-last-control-visible (D-257)".
- **Tests:** test/audit.test.ts `table-last-control-visible (D-257)` (red, green, computed marker and room); test/rule-coverage.test.ts lists the rule.
- **Number:** D-257 is the next free after D-256 (main); no open PR held a higher D number.

## D-258: the first header cell of a shadcn-style table has the surface of the cells beside it (no version bump)

- **Fault (DataSpring, the Runs table):** in a table whose header is `[data-slot="table-header"]`, the first header cell was a different colour from the other header cells: dark #1e1f28 against #16171e, light #ebebe6 against #f1f1ec.
- **Cause:** css/shadcn.css painted `[data-slot="table-header"] :is(th, td):first-child` with `var(--muted)`. The other header cells draw no background, so the card shows through them. The first cell is sticky (D-250) and must be opaque, but its colour was the wrong one.
- **Fix (css/shadcn.css):** the first header cell gets `var(--card)`, the surface the other cells show. The rule is inside `:where()`, so its specificity is zero and a product's own header class on every cell (for example `bg-muted`) still wins, and then gives one surface across the row. The cell stays opaque and sticky.
- **Test:** test/dataspring-faults-browser.test.ts, light and dark: the first header cell's colour is not transparent and equals the effective surface of the second cell; with a product class on every header cell the first and second cell have the same colour. The first test is red on the old CSS (light 233, 231, 224 against 255, 255, 255).
- **Visual baselines:** tables with a shadcn-style header change in the first header cell only. Not regenerated in this change.
- **Number:** D-258, next free after D-257.

## D-259: `empty-width` (rows use a wide window) and `page-overflow-x` (a page never scrolls sideways at a phone width) are audit errors; `ui-audit --widths`; `.visually-hidden` takes an inline start (no version bump; ticks nal and 58a, epic doz)

- **Fault (the account console walk, 17 Dec):** a page of 44 rule rows sat in a 760 px column in a 2560 px window with the rest blank (nal); at 390 px a table with no frame of its own and a long address in a heading made the page wider than the window (58a). The audit had no rule for either.
- **Rules, always errors, basics rules in `basics-measures.ts` (`emptyWidth`, `pageOverflowX`), page only like `one-h1`:** (1) `empty-width`: read only in a window of 1920 px or wider. In `main`, each block that is not reading text is measured: a table with 3 or more body rows (its `.table-wrap` or `[data-slot=table-container]` frame), a list of rows (a `ul` or `ol` of 3 or more items, most of them rows: a block, list item, flex or grid box spanning the list and holding more than text; an inline chip or a flowing legend entry is not a row), 3 or more cards in one box, a form of 4 or more fields of which 3 or more span it. One narrower than 50 percent of the window with nothing else beside it (four points to its right are looked at) is named with its width in px and percent and the blank to its right; blocks in one column are one finding that counts the others; blocks that share a row (a board's columns) are read as the row they make. Paragraphs, headings, a list of plain sentences and anything in a card on a narrow page (`.card.std-page`, `main.narrow`), a combobox, a menu, a dialog, nav, aside, header or footer are not read (a paragraph's measure of about 65ch is for reading). (2) `page-overflow-x`: read in a window of 560 px or narrower (the default 380 runs it); `document.scrollingElement.scrollWidth` more than 1 px over the window's client width. It names the outermost element that ends furthest right, a text line included. What sits inside a box that scrolls or clips by itself (`overflow-x` auto, scroll, hidden or clip) is not read, except an absolutely positioned box whose containing block lies outside that box (it is not clipped by it and widens the page); fixed boxes are not read.
- **`ui-audit --widths 1920,2560`:** a list of up to six different widths from 200 to 5000 px; the default stays 1280 and 380, so the default run is no slower (the two rules cost one `innerWidth` read and one `scrollWidth` read at the default widths). `empty-width` runs only with a wide `--widths`; `page-overflow-x` runs at the default 380.
- **Calibration:** docs/calibration-yne.md, "empty-width and page-overflow-x (D-259)". Two tuning rounds for `empty-width` (chips, legends and cards on narrow pages are not rows; a board is one row), one for `page-overflow-x` (the first walk skipped everything inside a scroll frame and named a visually hidden label at 543 px while the page was 848 px wide).
- **Kit fault found and fixed (one line, `css/components.css`):** `.visually-hidden` is `position: absolute` with no offset, so its static position in a far cell of a wide table sat past the window, outside the scroll frame that did not establish a containing block, and made the page scroll sideways (blocks/data-table.html 848 px, blocks/typed-value.html 883 px, buttons.html 570 px, at 380 and 390). `inset-inline-start: 0` puts it at its containing block's start. The kit's demo gate stays at 0 at the default widths for these three.
- **Faults left for the next PR (not fixed here):** at 1920 and 2560 `empty-width` names every demo page in the 920 px frame (blocks/*.html: card stacks in `main#main`, the Tailwind blocks' tables at 880 px, the board and the calendar, the supplier form; pages/approval.*.html: the task list at 880 px); brand/one-page.html is an A4 sheet of 794 px by design and `page-overflow-x` names it at 380 (a waiver case, proposed in the report, none added).
- **Tests:** test/audit.test.ts `empty-width and page-overflow-x (D-259)`: `empty-width-red.html` (a table and a list in a column under 760 px: one finding at 1920 and at 2560, naming the table and its width), `empty-width-row-red.html` (three columns in 900 px, one finding on the row), `empty-width-green.html` (full-width rows, reading text at 65ch, a column with a box beside it, a short form: none at 1920 and 2560, light and dark), the same red page at 1280 and 380 (not read), `--widths` parsing; `page-overflow-x-red.html` (table with no frame, long address: one finding, 390), `page-overflow-x-label-red.html` (a visually hidden label escaping an unpositioned frame), `page-overflow-x-green.html` (boxes that scroll or clip, a heading that wraps: none at 390 and 380, light and dark; and the red page at 1280 is not read). test/rule-coverage.test.ts lists both rules.
- **Number:** D-259 is the next free after D-258 (open PR 305); if another open PR takes it, this one renumbers.

## D-260: `cell-two-facts` is an audit error: a table cell or list row holds one fact per text block; `.std-people` names are blocks over the address (no version bump; tick kpj)

- **Fault (the account console walk, 17 Dec):** a cell read `Acme Ltd anna@acme.example` or `anna@acme.example, 12 Dec 2026, Europe/Copenhagen` on one line. A reader scans a cell for one thing, and a long address pushes the second fact into an arbitrary wrap.
- **Rule, always an error, basics rule in `basics-measures.ts` (`cellTwoFacts`):** in each `td`, `th` and `li`, the text is read in runs. A run is the inline content of one block (text and elements whose computed display is inline); a block child, a `br`, an inline-block, a flex or grid item or a control starts a run of its own, so a name over a muted address in two blocks is two runs, one fact each. A run is named when it holds (1) an e-mail address together with other words or numbers (a name before it, a date after it; punctuation, a label that ends in a colon such as `E-mail:`, a sentence that gives the address as an example and a run of five words or more besides the address do not count), or (2) a link whose text names something, followed in the same run, outside the link, by a date or an amount. A single address, a single date with its time or zone, two addresses in a row, a count (`Acme Ltd (3)`) and a link alone are not read. A nested `li`, `td` or `th` is read as a cell of its own. Reported on the cell or row, quoting both facts.
- **Kit side:** the kit already had the two-line pattern (`<div>name</div><div class="muted">address</div>`, the `.muted` class). Added one rule, `:is(td, th, li) > .muted { overflow-wrap: anywhere }`, so a long address on a muted second line wraps. One kit fault found by the rule and fixed in one line: `.std-people .name { display: block }` (the name over the address in `people()`, used by noOrg, refusedPage and the org pages), no markup change.
- **Calibration:** docs/calibration-yne.md, "cell-two-facts (D-260)": 0 findings on the 47 demo pages at 1280 and 380 after the one-line fix; first run 20, all real or prose (tuned).
- **Tests:** test/audit.test.ts `cell-two-facts (D-260)`: `cell-two-facts-red.html` (name then address, address then date and zone, link then date, link then amount, a span then an address, a list row: six findings at 1280 and at 380), `cell-two-facts-green.html` (two blocks, a `br`, a flex column, a single address, date, link, mailto link, label, two addresses, a count: none, light and dark). test/rule-coverage.test.ts lists the rule.
- **Left undone:** the larger key/value list for a booking card (a definition list for label and value pairs) is not part of this change.
- **Visual baselines:** test/visual.test.ts shows approval, bar and lead pages only, none of which holds `.std-people`, so no baseline should change; the no-org and refused pages have no baseline.
- **Number:** D-260 is the next free after D-259 (this PR is stacked on PR 312); if another open PR takes it, this one renumbers.

## D-261: the header's first cell of a shadcn-style table takes the product's header class from Tailwind's utilities layer, and stays over the header cells that scroll under it (no version bump; tick gwb, reopens D-258)

- **Fault (DataSpring's Runs table on 0.124.0):** the first header cell still had another surface than the cells beside it, now the other way round: light 255, 255, 255 against 241, 241, 236, dark 21, 22, 29 against 22, 23, 30. DataSpring (Tailwind v4, the vendored shadcn `TableHead`) puts the same classes on every header cell: a soft surface of its own, `sticky top-0 z-10`.
- **Cause 1 (surface):** D-258 painted the first header cell with `var(--card)` inside `:where()`, to let a product's header class win. Specificity does not decide here, layers do: the kit's `forspring-shadcn` layer comes after Tailwind's `utilities` (the layer order of 0.118.0), so any colour the kit set on that cell beat the product's class there, and only there. D-258's test put the product class in unlayered CSS, which outranks every layer, so it passed while DataSpring failed. The D-250 rule (`[data-slot=table] :is(th, td):first-child`, the card) also matched the header cell.
- **Cause 2 (stack, found while proving 1):** the first column takes `z-index: 1` in the same layer, so the product's `z-10` held on every header cell but the first. Scrolled sideways (390 px), the other header cells passed over the sticky first one: "Schedule" and "Next fire" were hit-tested over it.
- **Designs weighed:** (a) `background-color: inherit` follows the `tr`, which draws nothing, so the cell is transparent: rejected. (c) a `--table-header-bg` property read with a card fallback needs every product to set it: a contract, where (b) needs none. (b), taken: in `forspring-shadcn` the header's first cell is `background-color: revert-layer`, so the kit's layer gives up the colour and the cascade falls back to the layers below; the card is set in the `base` layer, at zero specificity. A product's header class (utilities layer, or its own components layer) wins on every header cell alike; with none, the header is the card and the cell stays opaque. The data rows keep D-250 (sticky, the card, `var(--muted)` on hover; the hover rule no longer tints the header's first cell alone).
- **Fix 2:** in `forspring-shadcn`, the header's cells take `z-index: 2` (over the body's first column, 1) and its first cell `3`. A header cell that is not positioned ignores both, so a header that does not stick is unchanged.
- **Kit DataTable:** its header colour (`bg-muted`) moved from `thead` to each `th`, the rule products are given. Where a product's Tailwind generates `bg-muted`, the whole row is muted; where it does not, the card. The kit's demo pages (components.css's `th` is muted) look the same.
- **Honest limits:** a colour on `thead` or its `tr` only shows behind the other cells; the first cell paints the card. A translucent class on the `th` (`bg-muted/50`) is translucent on the sticky cell too, so what scrolls under it shows faintly. The kit's header stack (2 and 3) replaces a product's own z-index on header cells inside the table; a positioned element in a body cell with a z-index over 2 would pass over a header that sticks at the top.
- **Tests:** test/dataspring-faults-browser.test.ts (Chromium), DataSpring's shape: Tailwind's four layers declared before the kit's files, `bg-soft sticky top-0 z-10 px-2` from `@layer utilities` on every `th`. (1) the first and second header cell have the same computed colour, the product's, light and dark: red on main (255, 255, 255 against 241, 241, 236; 42, 41, 39 against 22, 23, 30), green after. (2) at 390 px scrolled 120 px, nothing but the first header cell is hit across its box: red on main and with fix 1 alone (`Schedule`, `Next fire`), green after. The two D-258 tests stay green; the rich-app audit test on test/fixtures/shadcn.html (the same shape with `bg-muted`), D-257 and D-260 stay green.
- **Visual baselines:** none should change: no page of test/visual.test.ts loads `shadcn.css`, and the DataTable demo pages are not in it. Not regenerated.
- **Number:** D-261 is the next free after D-260 (main); no open PR or pushed branch holds D-261.

## D-262: a table of three columns or fewer whose columns fit a phone's frame does not scroll: its first column's minimum is `min(12rem, 33vw)`; `table-scroll-needless` also names a table that scrolls only because of a cell minimum (no version bump; tick zx6, epic 5gc)

- **Fault (FlowSpring's run page on kit 0.124.0 at 390 px, walk 17 Dec):** the Steps table (Trin / Tilstand / Output) of three short values scrolled sideways in its 356 px frame and the last header read "Outpu". D-257 made the control whole at the scroll's end; the scroll itself was needless.
- **Cause:** D-250's first column keeps `min-inline-size: 12rem` (192 px) at every width. Measured on the run-page fixture at 390 px: columns 192 + 88 + 95 px, content 375 px in a 356 px frame; with every column at its full width and no cell minimum the table needs 254 px. The 12rem minimum exists because the first column has `overflow-wrap: anywhere`, whose min-content is one character: without a floor a wide table would squeeze its first column to a letter.
- **Options weighed:** (1) a smaller phone padding: the kit already sets 8 / 12 px cells under 560 px, so this case has no padding left to take, and it would move every phone table. (2) A minimum in percent of the table: a percentage `min-width` on a table cell is not resolved reliably across engines. (3) A minimum in container units (`cqi`) of the frame: needs `container-type: inline-size` on `.table-wrap`, which collapses a frame that sits in a shrink-to-fit box (a flex row, a grid auto column). (4) The first column shrinks to its content when the sum fits: `calc-size()` is Chromium only, and the iPhone is the phone that matters. (5) Cap the minimum at a third of the window, `min(12rem, 33vw)`, on every table: the first version of this decision. **The squeeze it caused (lead-ui, the regenerated 380 baselines `tables-forspring-380-light` and `table-wide-forspring-380-light`):** the first column of the 5-column people table and the 7-column invoices table went to about 120 px, names wrapped to two lines, e-mail addresses broke mid-word ("mette@eksempe / l.dk") and the section grew 19 percent in height at 380 (751 to 891 px). Those tables scroll on a phone whatever the first column does, so they gained nothing. (6) **Chosen:** (5) only where fitting is possible, a table of three columns or fewer.
- **Fix (css/components.css):** D-250's rule keeps `min-inline-size: 12rem` for every table. A second rule, after it, `.table-wrap table:where(:not(:has(tr > :nth-child(4)))) :where(tr > :is(th, td):first-child:not(.select)) { min-inline-size: min(12rem, 33vw) }`: a table no row of which has a fourth cell. The condition sits in `:where`, so the rule has D-250's specificity (0,1,1) and wins by order only; a product's own minimum on the cell still wins over both. `:has()` is in Safari since 15.4, Chrome 105 and Firefox 121; a browser without it drops nothing (`:where` is forgiving: the rule matches no table) and keeps 12rem. Under 582 px of window the cap is below 12rem: 128.7 px at 390, 118.8 px at 360; from 582 px up both rules give 12rem, so desktop and tablet tables are as before. css/shadcn.css has no first-column minimum and is unchanged.
- **Why four columns keep 12rem:** with the kit's phone cells a column takes at least about 80 to 100 px with a short header; three of them beside a 192 px first column are about 470 px, past any phone frame (326 to 398 px from 360 to 430 px windows), so a table of four or more columns scrolls on a phone with or without the cap, and the cap would only squeeze its names. Three columns are where 192 px decides between fitting and scrolling. A four-column table of very short values that would fit at its full width still scrolls; the rule below names it, and a product can cap its own first column.
- **Measured (fixture `table-phone-fit-green.html`):** the run page's table at 390 px: before columns 192 / 88 / 95, content 375 in 356 (scrolls); after 149.7 / 100.4 / 105.9, content 356 in 356 (no scroll, the extra width shared out); at 360 px after 128.3 / 95 / 102.6, 326 in 326. A 5-column people table at 390: first column `min-inline-size` 192px, its name on one line, it scrolls. The 6-column Flows table at 390: first column 192px, it scrolls; scrolled 200 px, the first cell stays at the frame's start and the second passes under it. At 1440 all three take 192px.
- **Rule (always an error, `tableScrollNeedless` in `basics-measures.ts`, same id):** a second case, read at any width, a phone's included: a scroller (`.table-wrap` or a box with a table as its child) that scrolls sideways (scrollWidth more than 1 px over clientWidth, overflow-x auto or scroll) although its table, with `width: max-content` and every cell's `min-width` / `min-inline-size` set to 0, fits the frame's content box (1 px tolerance). The table's own min width stays, so a table made wide on purpose is still read as wide. The probe sets the values through the CSSOM (a page's CSP allows it), reads one width and puts the styles and the scroll position back; a style attribute the element did not have is removed after a read, since Blink writes CSSOM changes back to the attribute lazily (found by the test: without the read the table kept `style=""`). A table of more than 4000 cells is not probed. Reported on the scroller with the content, the frame and the width the columns need. D-250's case (a frame capped under the window) is unchanged and read only when the content does not fit.
- **Calibration:** docs/calibration-yne.md, "table-scroll-needless on a phone (D-262)".
- **Tests:** test/audit.test.ts `table-scroll-needless on a phone (D-262)`: `table-phone-fit-red.html` (the run page's table with the 12rem floor as a product rule: one error on `div#steps` at 390 with the numbers), `table-phone-fit-green.html` (the same table on the kit, a 5-column people table and a 6-column Flows table: none at 360, 390 and 1440, light and dark), the probe leaves the markup, scroll position and width as they were, and computed widths: at 390 the three-column table fits with a 33vw minimum, the five-column table keeps 192px with its name on one line and scrolls, the six-column one keeps 192px and scrolls under a sticky first column; at 1440 all three are 192px. The green fixture was red before the CSS change (content 369 in 356). test/rule-coverage.test.ts lists the new fixtures.
- **Honest limits:** a table of three columns or fewer whose content just misses the frame still scrolls, with the smaller floor, and its first column's long words break earlier. The column count is read from the cells of each row (`:nth-child(4)`), so a row of colspans counts its cells, not the grid's columns. The rule reads max-content, so a table that would fit only by wrapping a cell is not named.
- **Visual baselines (not regenerated here):** the demo at 380 px, measured per table: only "Agentgodkendelse" (`approval-*-380-*`, forspring and sitespring, light and dark) has a table of three columns or fewer whose first column held 192 px: 125 px now, and it no longer scrolls (392 in 346 before, 346 after). "Tabeller" (people and invoices), "Tabel med mange rækker" and "Tabel i fuld bredde" keep 192 px and their scroll (443, 743, 398 and 627 px in 346), so `tables-*`, `table-at-scale-*` and `table-wide-*` do not change; `micro-*` neither (a tick column, 48 px). Every 1280 shot is unchanged.
- **Number:** D-262 is the next free after D-261 (PR 320, merged to main while this one was open).
- **Amended by D-264:** a column hidden on a phone with `.phone-hide` does not count: the condition is `:nth-child(4 of :not(.phone-hide))`.

## D-263: one recipe for an app on its own origin: pin a tag, bundle the kit's CSS, fonts and blocks, theme the accent and logo, pass the audit; `docs/recipe-app.md` and a fixture app that proves it (no version bump; tick 7jj, epic 4bf)

- **Decision (cos and Peter, 18 Dec 2026):** bundling at build is the supported route for an app on its own origin. The app pins `@forspring/ui` to a tag and imports the kit's CSS, fonts and blocks as ordinary bundle files. There is no hosted path for apps: `ui.appspring.app/dist` has no version and is not for apps.
- **The recipe** (`docs/recipe-app.md`, one path, for a fresh agent and a skill): install at a tag with pnpm 12, Vite with `@vitejs/plugin-react` and `@tailwindcss/vite`, `src/app.css` (Tailwind, then `theme.css`, `fonts.css`, `components.css`, `shadcn-theme.css`, and `@source` on `dist/blocks`), a theme file through `customerTheme()` into a `<style>` inside `[data-customer-theme]`, a page of `AppShell`, `PageHeader`, `DataTable`, `FormBlock`/`FormField` and `Button`, the audit (`--product appspring --rich-app --widths 390,1440 --budget-js 120kb`), `forspring-ui-lint` in CI, and the pin and bump rule.
- **The proof:** every file the recipe shows is the same file in `test/fixtures/recipe-app/` (test/recipe-app.test.ts compares them byte for byte, checks the theme with `validateTheme` and each refusal the recipe names, and holds the tag the recipe installs equal to `v` + package.json's version, so a release bump updates the recipe too). The page, drawn by the blocks of `dist/` through the package's own export map, is `test/fixtures/recipe-app.html`; test/audit.test.ts `the app recipe (7jj)` audits it at 1280 and 380, light and dark, with `--rich-app` and basics as errors. The fixture has no Tailwind build (the demo's stand-ins give the utilities), so the same files were also installed from GitHub at v0.124.2 into an empty directory, built with Vite 8.4 and Tailwind 4.3.5, and audited at 390 and 1440: the same findings.
- **Three things the brief's first sketch lacked, found by the build:** (1) pnpm 11 and 12 refuse a git dependency with a script (the kit's `prepare`, which only sets the kit's own hooks) unless `allowBuilds` names it; pnpm 12 takes the name with `false`, pnpm 11 only the exact `codeload` key of one commit, so the recipe says pnpm 12. (2) `theme.css` is needed, not only `tokens.css`: without it Tailwind writes no `rounded-card` or `text-content-small`, which the blocks use. (3) Vite's CSS minifier (Lightning CSS, target `baseline-widely-available`) rewrites `light-dark()` into `--lightningcss-light/dark` variables that only a literal `color-scheme` switches; the kit's `color-scheme: var(--_scheme, light dark)` is not literal, so dark mode broke (the audit read the text of the h1, the table cells, the labels and the fields as #ffffff). The recipe sets `build.cssTarget` to browsers with `light-dark()` (Chrome and Edge 123, Firefox 120, Safari 17.5); with it the built CSS keeps `light-dark()` and dark mode is right.
- **Kit faults the fixture shows (recorded in the test, not hidden; the test fails when the kit fixes one):** `primitive` (error): PageHeader's Button is 14 px, not 15 px, at every width and theme, because its `data-forspring-ui` island lets the kit's base `button` rule (layer `forspring.base`) reach it, and in the layer order the kit declares (`theme, base, components, utilities, forspring-shadcn, forspring.base, forspring.components`, which a Tailwind build keeps) `forspring.base` wins over `forspring-shadcn`. The same rule paints PageHeader's outline and ghost secondaries as primary buttons in the Vite build (seen). The blocks' demo pages declare `forspring-shadcn` last, which hides both. `palette` (warning): ui-audit takes no customer theme, so the theme's accent on the two primary buttons is not a token colour to it. `kit-class` (review): the blocks' own `.wrap`, `.skip`, `.visually-hidden`, `.icon` and `.spinner` outside an island. Seen in the pictures and not found by the audit: in a `[data-kit]` app, AppShell's `main` has no top padding and no space between blocks, so PageHeader touches the bar and the table touches the form.
- **Not changed:** no CSS, block or token; no rule added (no rule-coverage row). `tsconfig.json` gets `"jsx": "react-jsx"` so tsc checks the recipe's page through its test, and excludes the fixture app's Vite files.
- **Number:** D-263, the next free after D-262 on origin/main; no open PR or branch holds it.
- **Amended by D-264:** the kit faults above are fixed and the recipe's page has no finding; the recipe has no `pnpm-workspace.yaml`, no `<base>`, Vite `base: '/'`, a logo at `/assets/acme-orders.svg` and the gate's `--theme src/theme.json`.

## D-264: the kit faults of the app recipe fixed: a shadcn part in an island is shadcn's, AppShell spaces its main in a kit, `ui-audit --theme`, kit-class leaves the blocks' own parts alone, a root logo path, no `prepare`; a `.phone-hide` column does not count for D-262 (no version bump; tick rww, epic 4bf)

- **Why:** D-263 recorded the kit's faults on the recipe's page instead of hiding them (`RECIPE_KIT_FAULTS`: 4 primitive errors, 8 palette warnings, 20 kit-class reviews at 1280 and 380, light and dark), plus two seen in the Vite build: PageHeader touching the bar and the blocks touching each other, and outline and ghost secondaries drawn filled. Epic 4bf's bar is that a fresh agent builds an app from docs/recipe-app.md that audits clean and looks Forspring. Fixed in the kit, no waiver: `RECIPE_KIT_FAULTS` is gone and the recipe's test asserts no finding at all (errors, warnings and review).
- **1. A shadcn part in an island is shadcn's (css/components.css).** The cause: an island (`data-forspring-ui`, D-112) brings back the kit's base rules, and in the layer order components.css declares, which a Tailwind build keeps (`theme, base, components, utilities, forspring-shadcn, forspring.base, forspring.components`), `forspring.base` comes after the utilities and after shadcn.css, so the bare `button` rule (600, 14 px, primary fill) beat a block's shadcn Button (15 px from shadcn.css, its variant's utilities). Options: (a) reorder the layers so forspring-shadcn and the utilities come after forspring.base: changes every product's cascade, the kit's own classes included; (b) the base `a` and `button` rules skip a `[data-slot]` part inside an island: chosen, the smallest change at the cause. The four rules (`a`, `a:hover`, `button`, `button:hover`) gain `:where(:not([data-forspring-ui] [data-slot]))` before the guard: zero specificity, the guard unchanged (test/data-kit.test.ts), and outside an island nothing changes (a non-kit page's shadcn buttons keep the kit's base as before). An asChild link drawn as a Button is covered by the `a` rules. Not taken over from the base rule: `cursor: pointer` (shadcn v4's own default is the arrow).
- **2. AppShell's main in a `[data-kit]` app (css/components.css).** The guard keeps the base `main` rule (padding-block `--page-top-gap` / `--space-16`, `--space-12` on a phone) and the flow step between main's blocks (`--rhythm-flow`) off a kit's elements, and AppShell's `<main id="main" class="wrap">` is outside an island, so in a kit the page touched the bar and the blocks touched each other. Two rules in `forspring.components`, `[data-kit] main.wrap` (the same padding) and `[data-kit] main.wrap > ... ~ ...` (the same flow margin, skipping hidden inputs, scripts, styles, templates, dialogs and popovers, as the base rule does): the kit's own tokens, the same values as a non-kit page. Not Tailwind utilities on AppShell: outside a kit the base rule's margins and a utility gap would add up (48 px), and the blocks demo pages that are not a kit would move. Not a flex gap: a block such as a lone Button would stretch to the main's width.
- **3. `ui-audit --theme FILE`.** The app's customer theme JSON, read from where the run starts and held to `validateTheme()` (with `--product`'s key); a refused file, a missing file or one that is not JSON stops the run (exit 2, `invalid_theme`). Its CSS (`customerTheme().css`) is applied in the palette probe under `[data-customer-theme]`, so every role it sets (the accent and its label, the ring, tint, charts and states) and every shade the kit derives from them counts, light and dark, for the product's palette and the suite's. The recipe's gate passes `--theme src/theme.json`. tsconfig.audit.json takes `rewriteRelativeImportExtensions` so the audit build compiles src/theme.ts's `.ts` imports as the HTML build does (dist/theme.js is byte for byte the same).
- **4. kit-class leaves the blocks' own parts alone.** A closed list in `kitLeak` (`BLOCK_PARTS`, selectors): `a.skip`, `main#main.wrap` (AppShell), `caption.visually-hidden`, `span.visually-hidden`, `svg.icon`, `span.spinner`, and RefusedState's kit notice (`[data-slot=refused-state].notice.warning`, its `span.icon`, `.notice-body`, `.notice-title`). An element that wears ui's class and matches one is not reported; anything else still is (an app's own `.icon` on a `span`, a `.card`). The list has ten parts, not the five D-263 named: the test found RefusedState's four (it is the kit's `.notice` outside an island on purpose, D-242).
- **5. No `prepare` script.** It only ran `git config core.hooksPath .githooks`; dist/ is committed (D-2), so nothing is built at install. pnpm 11 and 12 refuse a git dependency with a lifecycle script unless `allowBuilds` names it (D-263), so the recipe needed a `pnpm-workspace.yaml` and pnpm 12. Nothing depends on `prepare` but the hook install: package.json (the script), .githooks/pre-push (a comment), AGENTS.md (a sentence), and infra/ci-worker/build.sh does not name it. The CI builds and the land flow never read `core.hooksPath`; it lives in each clone's git config, so an existing clone keeps the hook, and a fresh clone runs the one line (AGENTS.md "Commands"). The recipe drops the `pnpm-workspace.yaml` and the pnpm 12 paragraph, and the fixture its file. **Until a tag without `prepare` exists the recipe's install of v0.124.2 still meets the old script**: the next release tag is the first that installs with no `allowBuilds`. Proof without a tag: `pnpm pack` of this branch, installed into an empty app with pnpm 12.29 as `file:` (no `allowBuilds`, no refusal), and `npm pkg get scripts` on the packed package.json lists no install, prepare or pack script; test/recipe-app.test.ts holds package.json to none.
- **6. A logo path from the root; no `<base>` (src/logo.ts, docs/recipe-app.md).** The host serves an app with the CSP `base-uri 'none'`, so the recipe's `<base href="/">` was void, and on a nested route (`/tickets/42`) the relative logo path `brand/acme-orders.svg` asked for `/tickets/brand/acme-orders.svg`, which a single-page fallback answers with the page (200, text/html: a broken image no 404 shows). `safeLogo()` (theme and bar) now also takes ONE leading slash (`/assets/logo.svg`); it still refuses `//host`, `///host`, a `..` segment, a doubled slash, a backslash, a space and any scheme but `https:` and `data:image/` (test/theme.test.ts, each case). The recipe drops `<base>` and its paragraph, sets Vite `base: '/'` (the default, written so the reason is on the page), and the theme's logo is `/assets/acme-orders.svg` in `public/assets/`. The fixture follows, and recipe-app.html has no `<base>` either (the test server serves the app's paths at the root).
- **7. A `.phone-hide` column does not count for D-262 (coordinator, FlowSpring's run page).** D-262 counted DOM columns, so the Steps table (Trin, Tilstand, Forsøg og svar `.phone-hide`, Output) was four, kept the 12rem first column at 390 px, scrolled and cut its Output cell. The condition is now `:not(:has(tr > :nth-child(4 of :not(.phone-hide))))`: the fourth cell that is not `.phone-hide`. Same specificity (inside `:where`). `:nth-child(An+B of S)` is in Chrome 111, Safari 9 and Firefox 113; where it is not, the selector is invalid, the rule is dropped and 12rem stays (D-262's safe side). Vite's Lightning CSS keeps it as written. From 561 px the hidden column shows, and the cap is 33vw, 185 px or more, so desktop tables keep 192 px.
- **Tests (red before, green after; the red runs used origin/main's dist/components.css on the same tree):** test/audit.test.ts `the app recipe (7jj)`, served as the host serves an app (CSP `base-uri 'none'`, a single-page fallback, the bundle's files at the root): no finding at 1280 and 380, light and dark, `--rich-app`, basics as errors, `--theme` (red: 4 primitive errors, 8 palette, 20 kit-class); without `--theme` exactly the four accent palette warnings at 1280 (the red case of 3); in the real layer order PageHeader's Button is 15 px weight 500, main's top padding 24 px and PageHeader to table and table to form 24 px at 1280 and 380 (red: 14 px, 0); on every blocks demo page every `[data-slot="button"]` button or link in an island has the same font, colours, border, radius and underline in the real layer order as in the demo's (red: 115 differences, ghost and outline filled with the primary, 14 px, 600); the nested route `/tickets/42`: no response 4xx or 5xx, no sub-resource answered with the page, components.css, a woff2 and `/assets/acme-orders.svg` loaded, the logo shown with a size; and the red case, the old recipe's page under the same CSP: the logo asked for `/old/tickets/assets/acme-orders.svg`, got the page and did not show. `table-scroll-needless on a phone (D-262)`: a four-column table with the third `.phone-hide` fits at 390 (three columns shown, a 33vw minimum, the last cell whole), keeps all four and 192 px at 1440, and a four-column table without `.phone-hide` keeps 192 px and scrolls at 390 (fixture `table-phone-fit-green.html`; red on main: 192 px, and the green audit finds the needless scroll). The probe test now waits for the web fonts before its first read (a font swapping in between moved the width from 369 to 375). test/palette-theme.test.ts: `--theme` parsed relative to the run, its CSS, none by default, and each refusal. test/kit-class-blocks.test.ts: the list is exactly what the blocks draw outside an island (every blocks demo page read as a kit, the recipe's page, RefusedState with an icon): every such element matches a part and every part is drawn. test/theme.test.ts: the logo cases. test/recipe-app.test.ts: no lifecycle script, no `allowBuilds`, the gate's `--theme`, the root logo and no `<base>`.
- **Real build (run once, by hand, not in CI: the repo has no Vite):** this branch's `pnpm pack`, installed with pnpm 12.29 into an empty app made of the fixture's files (Vite 8.4.4, @vitejs/plugin-react 6.3.1, Tailwind 4.3.5), `vite build`, served with the single-page fallback and the CSP, `ui-audit http://127.0.0.1:8732/ --product appspring --theme src/theme.json --rich-app --widths 390,1440 --budget-js 120kb --wait-for main#main`: 0 findings at 390 and 1440, light and dark (errors 0, warnings 0, for review 0); the same command without `--theme`: errors 0, warnings 8 (the accent on PageHeader's and the form's primary button, light and dark, both widths), for review 0. D-263's run of the same build had the 4 primitive errors, the palette warnings and the 20 kit-class reviews above. The nested route `/tickets/42` of the build: 6 responses (the document by the fallback, the CSS, the script, `/assets/acme-orders.svg` as image/svg+xml and two woff2 fonts), none 4xx or 5xx and no sub-resource answered with the page; the logo loaded and drawn at 28 x 28 px; the audit of `/tickets/42` with `--theme`: 0 findings.
- **Visual baselines (not regenerated here; the lead regenerates and looks at each):** items 1 to 6 change no demo shot (each section, the bar and the lead page compared pixel for pixel at 1280 and 380, light and dark, forspring and sitespring, with and without the change: 0 of 208 differ). Item 7 changes "Tabel med mange rækker" at 380: its table has four columns with one `.phone-hide`, so on a phone it now fits with a 33vw first column instead of scrolling with its third column cut ("Oppetid 30 d" whole, names on two lines, 637 to 683 px tall). Every section below it moves by a fraction of a pixel, so at 380 these differ over the 0.1 % threshold, forspring and sitespring, light and dark (76 PNGs): `table-at-scale`, `form`, `states`, `dialog`, `toast`, `approval`, `connect`, `standard-pages`, `sign-in`, `micro`, `product-marks`, `multi-combobox`, `menu-tabs`, `react-dialog`, `select-listbox`, `error-state`, `bar-phone`, `table-wide` and `explain-open`. No 1280 shot changes.
- **Not changed:** no token, no version bump, no new dependency. The blocks demo pages draw as before in their own layer order. AppSpring's own copy of the logo rule (`safeLogoUrl`) is not this repo's: it refuses `/assets/...` until it takes the same change.
- **Number:** D-264, the next free after D-263 on origin/main; no open PR or branch holds it.

## D-265: a field's border is 3:1 against what it sits on: role `input` takes the new palette step `line-input`; `field-border` is an audit error (no version bump; tick kho, acceptance from t49)

- **Fault:** the `input` role was `line-strong`: light 1.87:1 on the card and 1.66:1 on the page, dark 2.77:1 on the card. A field's border is the only thing that says "type here", and WCAG 2.2 1.4.11 asks 3:1 for it. The same role draws the ghost button, the select trigger, the segmented control, chips and tags.
- **Tokens:** a new palette step `line-input` (light #8a8780, dark #85837f); `role.input` points at it in both themes. `line-strong` stays as it was. Measured: light 3.58:1 on the card and 3.18:1 on the page (2.90:1 on the soft grey `muted`, not a ground a field sits on); dark 3.84:1 on the card, 4.40:1 on the page, 4.73:1 on `muted`.
- **Test:** test/contrast.test.ts, "the field border (role input)": 3:1 on the card and on the page, light and dark. Red on the old tokens (light card 1.87, light page 1.66, dark card 2.77; three of four), green on the new.
- **Audit rule `field-border` (error, WCAG 1.4.11):** the edge of every input, select, textarea, `button.select-trigger` and the shadcn slots (`data-slot` input, select-trigger, textarea) is its border colour, or its fill when it draws no border, composited on what the field sits on; under 3:1 is a finding naming the ratio and both colours. A disabled field and a field over a background image are not read. `fieldBorders()` in src/audit/audit.ts; observation `fieldEdges` in src/audit/page.ts. Tests: test/audit-field-border.test.ts (the old `line-strong` edge on a white card red with its exact text, a fill-only field red, 3:1 and an unmeasurable ground green, the kit's own `input` role on card and page green in both themes).
- **Other uses of `--input`, checked in pictures:** the crumbs' "/" separator and the sort link's underline get the darker colour (still quiet, a thin glyph); the off switch's track is now 3.6:1 under its white thumb (it was 1.9:1, so the off state could not be told from the page), the same fault the rule names.
- **Button states (checked on demo/buttons.html and the delete-site page, 390 and 1440, light and dark):** ghost (secondary) takes the darker edge (3.6:1) and reads as a button; the live destructive button keeps its own `--danger` edge (light rgb 155,16,32; dark rgb 255,132,151), so beside "Keep site" it is not weaker than the safe one (measured on the pixels: grey 138,135,128 against red 155,16,32 in light); the destructive button while the name is not typed keeps the light `--border` edge and muted words: a disabled destructive button with a lighter edge is right. Primary, success, warning and critical are filled and unchanged. No CSS change was needed.
- **Visual baselines:** 148 PNGs change (every page with a field or a ghost button: approval, buttons, dialog, dialog-open, explain-open, form, lead, lead-open, lists, menu-tabs, micro, multi-combobox, react-dialog, select-listbox, sign-in, states, table-at-scale, tables, toast, toolbar); no bar, product-mark or brand shot changes. Rendered on the box (Chromium of the pinned Playwright); an untouched shot did not move there, so the box matches the runner for this set.
- **Number:** D-265, the next free after D-264 on origin/main.

## D-266: ui-ci checks the dependencies: a NEW critical or high advisory fails the build against a committed baseline, a failed check fails closed, and every build writes a CycloneDX SBOM (no version bump; tick dtn, cos 12102 decision 5)

- **Rule:** `scripts/dep-audit.ts` (`pnpm dep-audit`) runs `pnpm audit --json` and compares with `security/audit-baseline.json` (advisory id + package + severity + a reason). A critical or high advisory not in the baseline exits 1; a new moderate or low one, and every baselined one, only print. The log line is `audit: N new critical/high, baseline M`. A baselined id that returns at a higher severity is new. A baseline entry that is no longer found is printed as stale: delete it when the package is fixed. Adding an entry needs a reason a reviewer accepts.
- **Fails closed:** no registry, a rate limit, output that is not an audit result or an unknown severity exits 2 with `audit: TOOL ERROR, failing closed`; the exit code of `pnpm audit` itself is ignored (it is 1 whenever anything is found), the JSON decides.
- **SBOM:** `scripts/sbom.ts` (`pnpm sbom`) writes `dist/sbom.cdx.json` (CycloneDX 1.5, one component per package the lock resolves, with purl and the lock's integrity hash; not committed, `.gitignore`) and prints `sbom: dist/sbom.cdx.json, M components`. It reads `pnpm-lock.yaml` itself, offline, instead of `@cyclonedx/cyclonedx-npm`, which reads node_modules through `npm ls` (pnpm's layout does not satisfy it) and would add a dependency to a package that ships none.
- **Wiring:** `infra/ci-worker/build.sh` stages `dep-audit` and `sbom` right after name-guard.
- **Baseline at the start (21 Dec 2026):** 1 entry, GHSA-p4f5-76q4-ffq7, vite 8.3.4 through vitest (dev only), critical.
- **Tests:** test/dep-audit.test.ts: a made-up critical or high not in the baseline fails (red), the baselined set passes (green), five tool-error shapes and the script itself exit 2, and the SBOM names every package of the lock (checked against the lock's `snapshots:` keys).
- **Number:** D-266, the next free after D-265 on origin/main.

## D-267: the audit baseline expires: an entry past its `expires` date is NEW again; vitest 5.1.2 / vite 8.4.5 clears the one baselined critical, the baseline is empty (no version bump; tick klc)

- **Rule:** every entry of `security/audit-baseline.json` carries `expires` (YYYY-MM-DD, valid through that day). `compare(found, baseline, today)` takes today as an argument (no clock inside; the script passes the UTC date). A finding whose entry has expired is NEW and blocking whatever its severity, and prints `NEW (baseline entry EXPIRED, fix it or renew with a reason)`. A baseline entry without a valid `expires` is a tool error (exit 2). Renewing needs a new date and a reason a reviewer accepts.
- **The bump:** vitest 5.0.3 to 5.1.2 (devDependency, same major) and the vite it resolves, 8.3.4 to 8.4.5 (GHSA-p4f5-76q4-ffq7 is fixed from 8.3.7). vite is only a peer of vitest, so pnpm kept the old one in the lock: its two lock entries were removed and `pnpm install --fix-lockfile` resolved the newest. `pnpm audit --json` shows no advisory at all after it. The D-266 baseline entry is deleted: the baseline is empty (`baseline 0`).
- **Tests:** test/dep-audit.test.ts uses a synthetic entry and an injected `2027-01-01`: green on the last valid day, red one day later (critical and moderate), expired-and-gone is only stale, a missing or malformed `expires` is refused.
- **Number:** D-267, the next free after D-266.

## D-268: fit mode, a page that fills the window and does not scroll (`data-fit`, `.fit-fill`, `.fit-scroll`), and a compact page header (`pageHeader({ compact })`, `PageHeader compact`) (no version bump; ticks 4yy and gww, epic doz)

- **Why (t49's reads of SiteSpring #632 and #642):** SiteSpring's review page fits the window and must not scroll, so that a script in the framed preview cannot move the console under the reader's pointer; and its header is one line, so the stage gets the height. Both were hand-made in the console's CSS against the kit's classes, held by four waivers that expire 15 Jan 2027: `html:has(#review-workspace:not([hidden])) body > .wrap` (restyle, gwy), `#review-workspace > .page-header` (restyle, ny8), `#review-workspace > .page-header > .back` and `#review-workspace > .page-header > .page-header-row` (reach-in, ny8). Every workspace-style page needs the same frame (SiteSpring's review; AppSpring's board, calendar, chat and record view), so it is a kit state.
- **Fit mode (css/components.css, every rule under `main.wrap[data-fit]`):** `data-fit` on the page frame `<main class="wrap">`. html and body are `100dvh` (min 0, max 100dvh); body and any box between body and main (a React app's root) are a column; that box, main and each `.fit-fill` are `flex: 1 1 0`, `min-block-size: 0`, `min-inline-size: 0`; main and each `.fit-fill` are a column with the stack step as a gap (their children's block margins are 0: in a column margins would not collapse, a header's 24 px and the next block's 24 px made 48). Main's padding is `--page-top-gap` on top and `--space-4` below; main, the bar's and the footer's frames take the window's width (`max-width: none`, as a table page's frame, D-250), so the brand stays over the page's edge. ONE region scrolls: `.fit-scroll` (`flex: 1 1 0`, `overflow-y: auto`, `overscroll-behavior: contain`), drawn on the card with a shadow at its foot while more is below (`background-attachment: local`, as `.sheet-body`; the audit's `clip` rule wants that cue), its children solid, its focus ring inside it (`outline-offset: -2px`: its column clips at its edge).
- **The contain chain:** html, body, every box between body and main, main and each `.fit-fill` are `contain: paint`, NOT `overflow: hidden` or `clip`. `contain: paint` clips to the box but makes no scroll container, so nothing has a scroll range to move: not the wheel, not `window.scrollTo`, not a framed page's `scrollIntoView()` or `focus()` (which scroll every scrollable ancestor of the frame, an `overflow: hidden` one included). Why the page must not scroll is SiteSpring's security design; the kit gives the chain only.
- **line-clip:** the rule reads boxes whose `overflow-y` is hidden or clip, or that have a line clamp. `contain: paint` is neither, so the chain is not read, by design (the doc comment of `lineClip` says so); nothing in the chain holds cut text, since what is long scrolls in the region. Tested both ways: a `contain: paint` box with a line across its edge has no finding, the same box with `overflow: clip` has one.
- **Without `data-fit` the same markup is an ordinary page:** `.fit-fill` and `.fit-scroll` do nothing outside it. A page that needs a least size (SiteSpring's stage under 46rem tall or 40rem wide, a 200 % zoom) drops the attribute under it with `matchMedia`, and the page flows and scrolls like any other; no kit breakpoint, since the size is the page's. Not with `shell({ menu })`: the frame is `main.wrap`, a child of body or of an app's root; a menu frame (`.wrap.app`) is not a fit page.
- **Compact header:** `pageHeader({ compact: true })` writes `data-compact` on `<header class="page-header">`, nothing else changes (kit and barecn; unset is byte-identical). CSS: the header is a wrapping flex line on one baseline, `.page-header-row` is `display: contents`, so the back link (`flex: none`, no margin), the title (`flex: 1 1 12rem`, it takes the rest and pushes the actions to the end) and the actions are one line; at 390 px the back link and the title keep the line and the actions go under as a row (never stacked full width, as the plain header does at 560 px and under). The h1 takes `--text-content-h1-min` (30 px, a card's and a dialog page's h1), still one h1; the actions keep 44 px. `PageHeader` takes `compact` too: the same layout in utilities (`flex flex-wrap items-baseline gap-x-4 gap-y-2`, the row `contents`, the title `min-w-0 flex-[1_1_12rem]`, no phone stacking); its back link's margin and its h1 (an island, so the kit's base h1 reaches it) are set by `[data-slot="page-header"][data-compact]` in components.css, since in a Tailwind build's layer order the kit's layers come after the utilities. The first try (the row as a flex item beside the back link) put the back link beside a three-line block at 390 px and the audit found the back link and the h1 4.3 px off one baseline at 1440; both are gone.
- **Fixtures (test/fixtures/fit-page.page.ts writes them from ui's helpers; test/fit-page.test.ts holds them equal):** the shape of SiteSpring's review page (invented: Acme Energi; a header with a back link, a status and two actions, a framed preview beside a card of 30 comments). `fit-page-red.html` the page today (no `data-fit`, the plain header); `fit-page-green.html` with `data-fit` and the compact header; `fit-page-barecn.html` the same in barecn mode (with a stand-in for Basecoat's button colours, which the kit does not ship); `fit-page-block.html` AppShell in an app's root with `PageHeader compact`, in the layer order components.css declares.
- **Tests:** test/fit-page-browser.test.ts (Chromium, in `test:browser`): red: the page scrolls (1823 px at 1440 x 900) and the frame's `scrollIntoView` moves it; green, barecn and block at 390 x 844, 1440 x 900, 1920 x 1080 and 2560 x 1440: no page scroll range, the wheel and `scrollTo` leave it at 0, every ancestor of the region and of the frame is `contain: paint` and none is an overflow box, the region scrolls; the frame's `scrollIntoView` (start, center, end) and `focus()` move nothing; the back link and the h1 share a line, one h1, every action 44 px or more, at 1440 and up the actions on the title's line and the header lower than the plain one (44 px against 78 px); the design audit has no error at the four widths, light and dark (`--product sitespring`; the block `appspring`, `--rich-app`). On origin/main's components.css 8 of these 13 fail (the two red cases pass). test/fit-page.test.ts (node): the fixtures, the chain is `contain: paint` and the only overflow is the region's, every fit rule is under `main.wrap[data-fit]`. test/page-header.test.ts and test/blocks.test.ts: the compact markup in kit and barecn, unset unchanged; the block's classes. test/blocks.test.ts's stand-in check covers the compact classes (demo/blocks.ts UTILITIES gains `contents`, `flex-[1_1_12rem]`, `items-baseline`, `gap-x-4`, `gap-y-2`).
- **Demo:** a new last section "Kompakt sidehoved" (the compact header in a `data-ui-audit-specimen`, so its h1 is not the page's), with its 8 new visual baselines; no other baseline changes.
- **SiteSpring can drop** the four waivers above (and their CSS) after the next tag: `data-fit` on its `<main id="main" class="wrap">` while the workspace shows (and not under its 46rem / 40rem fallback), `.fit-fill` on `#review-workspace`, `.ws-layout`, `.ws-main` and `.ws-side`, `.fit-scroll` on `.ws-scroll`, and `pageHeader({ compact: true })`. Its own grid, frame and fallback rules stay its own.
- **Number:** D-268, the next free after D-267 (#335).

## D-269: `pnpm build` starts no browser: the brand PNGs are read from dist/brand/ unless `BRAND_PNG=1` (no version bump; t49 order 21 Dec 2026, tick 65f)

- **Rule:** `scripts/build.ts` rendered the brand PNGs (hub D-101) through `renderPngs()` in Chromium on every build, so a plain `pnpm build` on ralph or any agent box started a browser (guard BR1: no browser on ralph). Now the PNGs are rendered only with `BRAND_PNG=1`; otherwise the five per product are read from the committed `dist/brand/<product>/`, so `dist/` stays byte-identical and `test/build.test.ts` stays green. A missing committed PNG fails the build with `dist/<file> is missing ... Run BRAND_PNG=1 pnpm build on worker-trial-3`.
- **CI:** `infra/ci-worker/build.sh` runs no build (it typechecks and tests; `test/build.test.ts` builds in memory without PNGs), so it needs no variable and is unchanged. A changed logo, wordmark or token colour needs `BRAND_PNG=1 pnpm build` on a box that may run a browser (worker-trial-3), and the new PNGs committed.
- **Tests:** test/build-no-browser.test.ts (browser-free, in test:ci): the build runs in a copy of the repo under a loader hook that replaces `playwright` with a spy; a plain build records zero launches and leaves `icon-512.png` byte-identical; with one PNG deleted it fails naming `BRAND_PNG=1`. Red on the old build.ts (the spy records the launch). The `BRAND_PNG=1` path is proved on worker-trial-3 by a build whose `git diff --stat` is empty.
- **Docs:** AGENTS.md (the Node line), the header of build.ts and of brand-png.ts.
- **Number:** D-269, the next free after D-268 (#338).

## D-270: the design audit runs over every built book page against a committed baseline that may only shrink (no version bump; tick 3gp, lead-ui and lead-brand 17 Dec)

- **Rule:** `scripts/book-audit.ts` (`pnpm book-audit`) serves the repo on a loopback port, audits every page of `dist/book/` at 390, 800, 1280 and 1440 px, light and dark, counts errors and warnings per page, rule, theme and width (an element at a time; a review note is not counted), and compares with `brand/book/audit-baseline.json`. A new rule or a higher count fails. A LOWER count fails too ("shrink the baseline"), so the file always says what the book measures.
- **Fails closed:** the pages are the `brand/book/NN-*.md` files, the contents page and whatever else is in `dist/book/`; one that is not built or does not load, a missing run, no browser or a broken baseline is red (exit 2 for a tool error, 1 for a difference). A missing page never reads as clean.
- **No waiver for the chrome:** the book's own chrome is held to the rules it teaches. A specimen mark is only for slides and logos shown as pictures: `data-ui-audit-specimen` on the hero and slide samples as before, and `data-lockup-sample` (D-175) on the logos the book shows.
- **`--marketing`** is used for three pages, named in the baseline file with the reason: 04 (the hero and the marketing type steps), 06 (steps, prices and quote) and 09 (slides). Pages 04, 09 and 12 say that such a page is checked that way.
- **Measured before, 21 Dec 2026** (14 pages, 112 runs, no `--marketing`): 3972 findings, 2618 errors and 1354 warnings. **After: 18**, all recorded: `axe` 8 (page 10 shows text too faint to read as its wrong example) and `alignment-shared-edge` 10 (page 07, `chartSvg()`'s right-aligned axis labels: a kit change, not made here).
- **What changed in the book:** the page title is the kit's own h1 (page 04 says the 72 px h1 stands only in a hero and on a title slide); small text is `content-small`; each h2 and what follows it is a class-less `<section>`, so the kit's rhythm spaces the page; one corner for the book's frames; running examples in Archivo; the contents cards are a heading in a link and a paragraph; a colour shown in both themes is an SVG; a long title has a short `menu:` name (README of `brand/book/`); the type steps are a list with the name before the sample.
- **Where it runs:** `test/book-audit-browser.test.ts`, in `pnpm test:browser`, the `browser` job of `.github/workflows/browser.yml`. ui-ci has no browser; it runs the compare's cases (`test/book-audit.test.ts`), which also hold the baseline at 18 findings or fewer.
- **Number:** D-270, the next free after D-269 (#339).

## D-271: the slides template: every deck starts from brand/templates/slides/, with eight named layouts and a render check that exits 1 (no version bump; tick 80k, cos 12273)

- **Order (Peter):** a standard slides template is part of the design library, and every agent deck starts from it. Until now deck.css, the fonts and the lockups were copied by hand from deck to deck.
- **Where:** `brand/templates/slides/`: `deck.css`, `deck.json` and one example slide per layout in `slides/`. The classes, one on the `<section>`: `deck-cover`, `deck-section`, `deck-steps`, `deck-flow`, `deck-diagram`, `deck-table`, `deck-roadmap`, `deck-quote`. It is in the repo, not in the installed package, like the other templates. The format is the Slides artifact's own (`project/deck.json`, `project/deck.css`, `project/slides/<id>.html`), so a checked folder can be published at the same paths; publishing one was not tried here.
- **`pnpm slides new <folder>`** writes a deck that needs nothing else. deck.css in the repo holds no value: the command puts the token values above it (light roles, `.dark`, `.product-<key>`), copies the three fonts from `fonts/` and makes each lockup from `brand/<product>/logo.svg` in fixed light and dark colours. Fixed, because logo.svg changes colour with the viewer's system theme and a slide does not, and because an SVG uploaded to Slides loses its `<style>`. No second copy of a font or a logo is in the repo.
- **`pnpm slides check <folder>`** draws every slide at 1920 x 1080 in Chromium, writes a PNG each and report.json, and exits 1 on: text out of its box, past the margin, off the slide or on top of other text; a missing file or any request outside the deck; a family in use that no loaded face has; a table head whose alignment or inset is not its column's; a missing footer or the wrong lockup for the ground or the product. No server and no port: the page's requests are answered from the folder.
- **Table heads:** a deck went out with centred heads over left-aligned text, the browser's default for `th`. Heads and cells now take one rule for alignment and padding, a test holds them to one rule, and the check measures it.
- **Type steps:** a slide is a fixed 1920 px canvas read across a room, so it has its own steps, `--deck-*` at the top of deck.css (24, 26, 28, 30, 32, 36, 52, 64, 96 and 128 px), not the marketing ladder. They are not in `tokens/`: no product uses them. 52 is for the quote; the rest are the steps our decks already used.
- **Brand rules it now keeps:** labels (card tags, step numbers, zone names, the footer) are Archivo 600 or regular, and Space Mono is the eyebrow only (README section 5); field-strength borders are the `input` role of D-265; no card has a one-sided coloured edge.
- **Words:** at most 30 words of body on a slide, 50 on the table and roadmap layouts; the heading, eyebrow, footer and small labels are not counted. The eight examples keep it (a test). The roadmap's columns share the width, for two to four periods.
- **Scope:** decks from Forspring. A customer's own internal deck does not carry our logo and does not start here.
- **Speaker notes:** one `<aside>`, last in the section, a line per thing, each starting `Sig:`, `Spørgsmål:` … `Svar:`, `Kilde:` or `Tid:`.
- **Book page 09** names the template, the layouts and the check, and says when to use which: SLIDE_CSS for slides on a web page, the template for a deck on a screen. `deck.html`, the earlier one-file sheet, stays for now and is no longer where a deck starts.
- **Tests:** test/slides.test.ts (each layout class named on page 09, in the built page and in the templates' README exists in deck.css and the other way round; no hex, no size outside the steps; what `new` writes; the lockup colours). test/slides-browser.test.ts, in `test:browser`: the eight examples are clean; red cases, each exit 1: too much text in a card and in a diagram box, a label over a box, a missing picture, a font from another origin, a font that is not in the deck, a centred head, the ink lockup on a dark slide, a slide that is not there.
- **Proof on a real 1920x1080 deck:** its slides on this deck.css, drawn by the same check before and after: the overflow findings are on the same two slides in both. Every element's box was compared: outside the footer and the tables none moves by more than 1 px, except under one label that now fits on one line, a zone name whose face changed, and lockup files, which carry their own clear space.
- **Number:** D-271, the next free after D-270 (#343).

## D-272: SpringChatPanel on shadcn's chat parts (Message, Bubble, Marker), and `springChat()`, its server twin with the `.spring-chat-*` classes (no version bump; tick cp9)

- **Why:** shadcn shipped components for chat interfaces in June 2026 (MessageScroller, Message, Bubble, Attachment, Marker; ui.shadcn.com/docs/changelog/2026-06-chat-components). An AppSpring app on shadcn/ui should get Spring's panel made of the same parts it would use for a chat of its own, and a server-drawn console (SiteSpring's editor and review chat) the same chat without React.
- **Vendored (src/blocks/ui/, new-york-v4, MIT, the D-238 way):** `message.ts` (MessageGroup, Message, MessageAvatar, MessageContent, MessageHeader, MessageFooter), `bubble.ts` (BubbleGroup, Bubble, BubbleContent), `marker.ts` (Marker, MarkerIcon, MarkerContent), from the registry items `message`, `bubble` and `marker`. `class-variance-authority`, `cn` and Radix Slot are a lookup, a join and the kit's `slot()`: no new dependency. Left out because the theme owns them: `text-sm`, `text-xs`, `leading-relaxed` and the svg sizing; `rounded-xl` is `--radius-card`; the off-grid `gap-2.5` is `gap-2`. Not vendored: Bubble's `tinted` variant (a colour computed with `oklch(from ...)`, which no role names), `BubbleReactions` (no block draws reactions) and `Attachment` (the panel shows no files). One kit addition: `MessageHeader` takes `asChild`. All twelve are exported from `@forspring/ui/blocks`.
- **MessageScroller is not vendored:** it is a styled wrapper over `@shadcn/react/message-scroller` (0.3.1, MIT, no dependencies of its own, peer react 19 or later), a runtime dependency the kit does not take (the kit declares react 18 or later), and its primitive draws divs: a `role="region"` viewport, a `role="log"` content div and div items, with no element choice on the item. The panel's log must stay an `ol` of `li` with `role="log"`, the name and the tab stop on the one scroll element (test/blocks-4b.test.ts holds that, unchanged). So the log is the kit's own (scroll to newest, the scroll cue) and carries MessageScroller's slot names: `message-scroller`, `message-scroller-viewport` (was `chat-log`), `message-scroller-content` (the `ol`) and `message-scroller-item` (each `li`). Lead-ui decided this on 21 Dec 2026 (cp9).
- **SpringChatPanel:** public props unchanged. Each `li` holds the header (a `<p>`, `MessageHeader asChild`) and a `Message` (`align` end for yours, start for Spring's) whose `MessageContent` holds a `Bubble` (yours `muted`, Spring's `ghost` across the row), the note as `MessageFooter`, `extra` and the ApprovalCard. The `li` is a `group/message` too, so the header loses its inset beside a ghost bubble by shadcn's own rule. The working line is a `Marker`: the kit's spinner in `MarkerIcon`, the words in `MarkerContent` with `.spring-chat-shimmer`. Kept: ApprovalCard inline, the error alert with Try again, `role="log"` with `aria-live="polite"`, Enter sends, Shift+Enter a new line, input-method composition ignored, nothing sent while pending. The words are one table, `src/spring-chat-words.ts`, read by both chats (Spanish added for the server helper, whose `Lang` has it).
- **The shimmer (`.spring-chat-shimmer`, components.css):** shadcn's `shimmer` utility lives in `shadcn/tailwind.css`, which a kit app need not have. The kit's sweeps a lighter band through a `mask-image`, so the text colour (and the contrast the audit reads) stays `--muted-foreground`; the duration is `--motion-duration-pulse`; under reduced motion the animation is off and the mask rests on its solid part.
- **`springChat()` and `springChatScript()` / `SPRING_CHAT_SCRIPT` (`@forspring/ui/html`):** the same chat as server markup: section and heading, the log (`role="log"`, aria-live polite, named, `tabindex="0"`, an `ol`), yours and Spring's bubbles, `note`, `extra`, `approval()` inline, the working line, the composer as a POST form (`send.action`, `send.fields`, the text in `message`) and the error with Try again as a POST form (`retry`, left out when trying again is not safe). Pending makes the form `aria-busy` and Send shows `button({ progress })` working. `ui: 'barecn'` (or `setUi`) draws the textarea, the buttons and the alert in barecn's markup (`.textarea`, `.btn`, `.alert[data-variant=destructive]`); the chat's own parts are the `.spring-chat-*` classes in both modes and carry the same data-slot names as the React panel. `approval()` has no barecn mode yet: its buttons follow `setUi()`'s default. The script (src/scripts/spring-chat.ts, compiled like BUTTON_SCRIPT) makes Enter send through the form's own `requestSubmit()`, leaves Shift+Enter and composition alone, sends nothing empty or while `aria-busy`, and opens each log at its newest message; without it Send still posts.
- **CSS:** the `.spring-chat-*` family at the end of components.css (the card, `-title`, `-scroller`, `-log`, `-list`, `-item`, `-header`, `-sender`, `-message`, `-content`, `-bubble`, `-bubble-content`, `-footer`, `-marker`, `-marker-icon`, `-shimmer`, `-empty`, `-composer`, `-field`, `-hint`, `-actions`, `-error`), roles and tokens only. Nothing changes in SiteSpring's barecn-console files: a console loads components.css already and gets the family from there.
- **Demo:** dist/demo/blocks/spring-chat.html keeps the React panel's sections and adds three `springChat()` sections in barecn's markup (a conversation with an approval, working and an error, empty and Danish), with `springChatScript()`. The page puts a small stand-in for the barecn console's alert colours (`BARECN_STANDIN`, demo/blocks-4b.ts) in a layer before the kit's, as a console orders them; `UTILITIES_4B` gains the stand-ins for the parts' Tailwind variants (group, data and child variants). On this page only, the layer statement names the kit's `forspring.base` before `forspring.components` (as SiteSpring's layers.css does): left out, the base layer was appended last and its element rules beat the kit's classes that server markup draws with (a `.ghost` button was painted primary, a class-less section in barecn's alert took the 48 px section rhythm). The React half changes in one place with it: its two error notices are 16 px shorter (the kit's `.notice` padding now wins). The server sections sit in a `data-forspring-ui` island, as a console page is outside any `[data-kit]` app. The chat's own CSS also resets, in the base layer, the section rhythm on an `approval()` in a message and on the body of barecn's alert, so either layer order draws them right.
- **Tests:** test/spring-chat.test.ts (the parts' slots and attributes, `asChild`, no raw colour in a variant; the panel's MessageScroller-named log, bubbles, footer, the Marker with the shimmer, the approval in the stream, the error after the composer, no send while pending or composing; `springChat()`'s log, composer, pending, the error with Try again in barecn and kit, approval, empty, barecn against kit classes, da, en and es, escaping; the script's Enter, Shift+Enter, empty, composition, busy, and a textarea outside a chat). test/blocks-4b.test.ts unchanged and green; the recorded export list in test/blocks.test.ts gains the twelve parts.
- **Number:** D-272, the next free after D-271 (#342).

## D-273: `table-header-cells` is an audit error: every column of a table has a heading; `table()` and `DataTable` never stop a page over one (no version bump; tick yyk)

- **Fault (FlowSpring run page walk, 17 Dec):** a steps table had 3 header cells over 4 cells per row, so one column had no name for a person or a screen reader. No rule read the header row.
- **Rule, always an error, basics rule in `basics-measures.ts` (`tableHeaderCells`):** the header row is the `thead` rows, or else the first row made only of `th`. Its width (sum of colspan, rowspan carried down) must equal the width of every other row, and each header cell needs a name: text, visually hidden text, an `aria-label`, an `aria-labelledby`, a `title` or an image alt. One finding per table, quoting the two widths and the count of unnamed cells. A `role="presentation"` or `role="none"` table, a table with no `th` and a table with no header row are not read.
- **Kit side: the helpers draw, the audit tells.** `table()` (src/html.ts) and `DataTable` (src/blocks/data-table.ts) never throw on a gap: the first version did, and a live product page would then fail for a person because of one missing heading. A row with fewer cells than columns is filled with empty cells, each with its column's class; a row with more keeps every cell, so no fact is lost; an empty label or `header` is drawn as it was. Nothing is written to the console. The rule names the last two where they belong, in the product's own audit run, and stays an error. No kit demo page is flagged by it.
- **Tests:** test/audit.test.ts `table-header-cells (D-273)`: `table-header-cells-red.html` (3 headings over 4 cells, an empty header cell: one finding per table at 1280 and 380), `table-header-cells-green.html` (colspan and rowspan headers, visually hidden header text, an aria-label, a presentation table, a table with no `th`: none, light and dark); test/table.test.ts and test/blocks-2.test.ts: the short row filled, the long row whole, the empty heading drawn, no console output. test/rule-coverage.test.ts lists the rule.
- **Number:** D-273, the next free after D-272 in kit train 2.

## D-274: a date or a time in a cell or list row never breaks: a `<time>` there is nowrap; `short-value-wraps` is an audit error (no version bump; tick u2j)

- **Fault (the account console walk, 17 Dec):** on the activity page a date broke over four lines at 390 px, and at 1440 px and wider a narrow date column made tall rows. Reproduced on origin/main before any change: `<time>12 December 2026, 09:30</time>` in a table cell was drawn on 4 lines at 1280 and at 380 px.
- **Kit side:** every `<time>` takes `tabular-nums`; `white-space: nowrap` holds only for one in a `td`, a `th`, a `ul.list` row or a `.std-people` row (guarded like the other bare elements). In running text a `<time>` is words like the others: a long one ("Saturday 12 December 2026 at 09:30 Central European Standard Time") must wrap in a narrow card, or it pushes a phone's page sideways. One kit page the rule flagged: the demo's invoice table wrote its dates as plain text ("1. okt. 2026" over 2 lines at 380 px); they are `<time>` now (demo/index.ts), no component change. A table whose columns then do not fit a phone scrolls inside its frame (D-250, D-262 stay as they were).
- **Rule, always an error, basics rule in `basics-measures.ts` (`shortValueWraps`):** a `<time>` element in a cell or a list row (a kit row, an `li` drawn as a flex or grid row, or one that holds nothing else), or a `td`, `th` or `li` with no `<time>` in it whose whole text is a date, a time or a number with a unit (`12 Dec 2026`, `09:30`, `2026-12-12`, `1,200 DKK`, `45 %`), drawn on two lines or more (its client rects sit at two tops or more). Prose, names, e-mail addresses and codes are not read: a long address may wrap (D-260). Reported on the element, with the number of lines.
- **Tests:** test/audit.test.ts `short-value-wraps (D-274)`: `short-value-wraps-red.html` (a `<time>` in a 5rem box, a date in a 5rem block in a cell, a list row of 6rem: three findings at 380), `short-value-wraps-green.html` (a nowrap `<time>`, long prose, a long address, a code, a short date in `<time>`, a long `<time>` in a paragraph and in a bullet of prose: none, 1280 and 380, light and dark; at 380 the long one is on two lines or more and the page is no wider than the window). test/rule-coverage.test.ts lists the rule.
- **Number:** D-274, the next free after D-273 in kit train 2.

## D-275: `row-overlap` is an audit error: in a row the drawn text of one child does not cover a sibling; the kit row's text breaks a long address (no version bump; tick kw361, card doz)

- **Fault (the account agents page at 390 px, 17 Dec):** in a row of a text and a button the e-mail address lay over the button beside it and a URL ran under it. Reproduced on main: the kit row (`ul.list li` with a `.grow` text and a button) with an unbroken URL drawn 76 x 37.3 px over its button at 380 px, because `.grow` has a least width and no `overflow-wrap`.
- **Rule, always an error, basics rule in `basics-measures.ts` (`rowOverlap`):** in a flex or grid container, a `li`, `td` or `th`, the drawn text of a child (the union of its text nodes' Range rects, so text that runs out of its box is measured where it is drawn) is compared with each sibling: the sibling's border box when it is a control (button, link, field, select, summary), else its own drawn text. More than 1 px in both directions, and the text leaving its own box, is a finding on the container. Left out: absolutely or fixed placed children (a badge on an avatar), boxes of 1 px or less (visually hidden text), dialogs, menus, listboxes, tooltips, popovers and what is inside them.
- **Kit side:** one row pattern, the existing `ul.list li > .grow`: `.grow` takes `overflow-wrap: anywhere`, so the address or URL breaks inside its box and the button stays beside it, pressable. No second pattern, no new class.
- **Tests:** test/audit.test.ts `row-overlap (D-275)`: `row-overlap-red.html` (a flex row and a grid row with a fixed text box and a long address or URL: two findings at 1280 and at 380), `row-overlap-green.html` (the kit row with the same address and a URL, a badge on an avatar, an open menu: none at 1280 and 380, light and dark; the URL row was red at 380 before the CSS change). test/rule-coverage.test.ts lists the rule.
- **Number:** D-275, the next free after D-274 in kit train 2.

## D-276: `card-padding-even` is an audit error: the text of a card sits evenly between its top and bottom edge; the last child of a card adds no bottom margin (no version bump; tick f12)

- **Fault (walk 17 Dec, FlowSpring waiting page, PulseSpring alerts page):** an empty-state card with a heading and one paragraph had the text about 35 px from the top and 55 px from the bottom. Cause: the kit's `p` has `margin: 0 0 var(--rhythm-stack)`, and the last child's margin sat inside the card's padding. Reproduced on origin/main with a server-drawn `.card` (h2, p): 30 px above, 48.3 px below at 1280; 26 and 44.3 at 380.
- **Rule, always an error, basics rule in `basics-measures.ts` (`cardPaddingEven`):** in a `.card`, `.panel` or `[data-slot="card"]` whose height comes from its content, the space from the card's top edge to the first drawn thing and from the last drawn thing to the bottom edge differ by more than 8 px; a thing is a line of text, an image or svg, a field or button, or a box with a background or a border (a product mark, a notice), so a card that opens with a mark and closes with text is read from the mark. Content height is read by setting `height: max-content` and `min-height: 0` for a moment and restoring them: a card that changes (a minimum height, a grid or flex item stretched to its neighbour) is skipped. Also skipped: a card with an image, video, svg, canvas, iframe or a child with its own background touching its top or bottom edge (media at an edge, a footer band), a card with no text, and a card whose first or last child chain (down the first or last element child) has padding or a border at that edge (a list of padded rows, as the organisation picker's: the rows space themselves).
- **Kit CSS:** `:is(.card, [data-slot="card"]) > :is(p, ul, ol, blockquote, h1, h2, h3, h4):last-child { margin-block-end: 0 }` (with the data-kit guard, as the base layer's data-kit test asks of a bare element), in the forspring.base layer right after the paragraph's rule: on the bare block pages the layers are ordered with forspring.base last, and a rule in forspring.components lost to the paragraph's margin there (found by the Stop hook's audit of dist/demo/blocks/bare.html). The blocks' cards (`data-slot="card"`) are in the selector too, and an ApprovalCard's outcome line (`data-slot="approval-outcome"`, a paragraph in a live region at the card's end) has its own: on dist/demo/blocks/actions.html a decided card had 26 px above its text and 44.3 px below.
- **Tests:** test/audit.test.ts `card-padding-even (D-276)`: `card-padding-even-red.html` (a last paragraph with a bottom margin: one finding, at 1280 and 380, light and dark), `card-padding-even-green.html` (the kit's own empty-state card, an even card, a grid with a stretched card, a minimum height, an image on top, a footer band: none). test/rule-coverage.test.ts lists the rule.
- **Number:** D-276, the next free after D-275 in kit train 2.

## D-277: `one-current` is an audit error: one item of a menu is marked as the page; the kit gives `aria-current="false"` no current look (no version bump; tick 5mk)

- **Fault (walk 17 Dec, FlowSpring waiting page):** the side menu showed two items with the same highlighted background. The kit's `.menu-group a[aria-current]` and `.bar-nav a[aria-current]` matched any value of the attribute, so an item with `aria-current="false"` (the usual output of a framework's "is this the active link" prop) took the current background, ink and weight. Reproduced on origin/main with `test/fixtures/one-current-green.html`: the `aria-current="false"` item had the same background as the marked item, at 1280 and 380, light and dark.
- **Rule, always an error, basics rule in `basics-measures.ts` (`oneCurrent`):** the unit is the nearest `.switcher`, `.user-lang`, `[data-lang-switch]` or `[data-product-switcher]` (the language switch and the product switcher are groups of their own), else the `nav` or `role=navigation`, else the `.menu-group`. (1) More than one item with `aria-current` `page` or `true` on the same level is named; a parent and its open child are two levels (counted by the `ul`, `ol` and `role=group` between item and unit) and may both be marked. (2) An item without that mark whose computed background equals a marked item's non-clear one, while another item of the unit differs, is named unless the pointer or focus is on it (`:hover`, `:focus`, `:focus-within`, `:active`).
- **Kit CSS:** `.menu-group a[aria-current]:not([aria-current="false"])` and the same on `.bar-nav a`. `details.menu-context a[aria-current="true"]` and the chip already match the exact value.
- **Tests:** test/audit.test.ts `one-current (D-277)`: `one-current-red.html` (two `aria-current=page` in one nav, one unmarked item that has the current look: one finding each, at 1280 and 380, light and dark), `one-current-green.html` (one marked item, `aria-current="false"`, parent and child, language switch, product switcher: none), and a hovered item in Chromium. test/rule-coverage.test.ts lists the rule.
- **Number:** D-277, the next free after D-276 in kit train 2.

## D-278: `stacked-touch` also reads the first box of main against the bar above it; a standard page in a kit frame takes the flow step under the bar (no version bump; tick uz1)

- **Fault:** an app's 404 or refusal card touched the top bar (8 of 8 pictures, shell matrix of 17 Dec). The bar (in `header`) and the card (in `main`) have different parents, so D-240's pair of siblings never saw them; in an app's own kit frame (`[data-kit]`) the guard keeps the base `main` top gap off, so nothing spaced the card. Reproduced: bar, then `<main>` with a `.card.std-page`, in a `data-kit` page: 0 px at 390 and at 1440.
- **Rule (third fault of `stackedTouch`, same name, always an error):** the first drawn box in `main` (a card, notice, table frame, drawn box or control) whose top is 0 to 3 px under the bottom of the bar is a finding. A full-bleed band with no border (D-247) is allowed; a page whose body or root does not scroll (`overflow-y: hidden`, fit mode) is not read.
- **Kit CSS:** `[data-kit] main > .card.std-page:first-child` takes `margin-top: var(--rhythm-flow)` (24 px), which is `--page-top-gap`, the most `bar-gap` allows; both rules pass on the same page. The kit's own pages (`main.narrow`, 72 px) are unchanged.
- **Tests:** test/audit.test.ts `stacked-touch under the bar (D-278)`: `stacked-touch-bar-red.html` (a card at 0 px: one error at 1280 and at 380), `stacked-touch-bar-green.html` (the standard page in a kit frame: 24 px, no `stacked-touch` and no `bar-gap`) and `stacked-touch-bar-band.html` (a full-bleed band), light and dark. test/rule-coverage.test.ts lists them.
- **Number:** D-278, the next free after D-277 in kit train 2.

## D-279: on a phone a brand word is shown whole or not at all, a tab strip shows that it has more tabs, and `bar-word-cut` is an audit error (no version bump; tick bnc, cos 14214, card doz)

- **Why:** the shell matrix of 17 Dec showed the one-row bar at 390 px with the brand cut to "Forsp..." and a tab strip cut at the right with nothing to say more tabs were there. Measured on main with a long app name ("Acme Fakturering og Betalinger") in `.bar-one-row`: the word drawn 151 px of 227 px at 390 and 141 px at 380; a `.tab-list` of 6 tabs holding 551 px in 352 px (348 at 380), no fade. D-142's rule (the brand gives way last with an ellipsis) made the half word.
- **1. Brand.** In the phone block (560 px and under) the one-row bar's `.brand` wraps (`flex-wrap`), is one control tall (`max-height: var(--space-11)`, `overflow: clip` with a `--space-1` clip margin so the focus ring stays), and its row gap is the bar's height: a word that does not fit beside the mark drops to a second line below the box and is clipped, so only the mark shows. An empty `::before` as tall as the box makes the first line that tall, so the mark and the word stand on the bar's middle (without it the brand sat 8 px over the other items, seen in the train's pictures). `.word` and `.sub` are `flex: none` and `nowrap`: never shrunk, never an ellipsis. The link's `aria-label` (the helper always sets it, D-106) is the full name in both looks. Pure CSS: no script, no container query, so it follows the content's width, not the window's. D-236 stands: with an org switcher the brand is `flex: none` and never shrinks, so its word is whole. A brand with no mark (`.brand` with only words in it, as a product may write) has nothing to stand for its name: its word is never dropped, it wraps to a second line inside the bar's height. Only where its longest word has no room either (the fullest bar, five controls at 320 px, leaves the brand 28 px) is it cut at the brand's edge, and `bar-word-cut` names it: such a bar needs a mark.
- **2. Tabs.** `.tab-list` takes the chip row's edge fade (`mask-image` over `--chip-fade-start` and `--chip-fade-end`, driven by the scroll position where scroll-driven animations exist). The fades are 0 at rest: a row whose tabs all fit is drawn as before (its scroll timeline is inactive); the end's fade has its own keyframes (`tab-fade-end`, from `--space-6`) for that reason. **Open:** a reader who asked for less motion gets no fade, since the kit's reduced-motion rule turns every animation off; an exception for these two (they follow the reader's own scrolling and move nothing) works, but `reduced-motion` (D-211) names any animation that runs there, so it needs a decision on that rule first. Where the browser has no scroll-driven animation the strip is still a scroller with no fade, as before; the audit reads the mask, not the animation.
- **3. The rule.** `bar-word-cut` (error, always, src/audit/basics-measures.ts `barWordCut`): (a) `.brand .word`, `.brand .sub`, `.bar-nav a`, a direct `a` of `.bar-inner` and `.tab`, visible, in a box that clips (overflow not visible) with scrollWidth over clientWidth by more than 1 px; (b) a brand word that runs past the brand's right edge while part of it is inside; (c) a `.tab-list` with scrollWidth over clientWidth and no `mask-image` or gradient background on it or the two boxes above. A brand word moved wholly out of the brand's box is the mark-only look and is not read. The org switcher's summary is not read: D-236 cuts a name past the row's width on purpose.
- **The `clip` rule (D-42)** leaves a word of a `.bar-one-row .brand` that sits wholly below the brand's box alone (src/audit/page.ts): it is not drawn, the mark-only look; it flagged "Spring" cut by 47 px on bar-tasks. D-142's test that the word is cut with an ellipsis at 360 is now `D-279`: no cut, `text-overflow` clip.
- **Tests:** test/audit.test.ts `bar-word-cut (D-279)`: `bar-word-cut-red.html` (a product's own ellipsis on the word, its own `mask-image: none` on the tabs): one error on the word and one on the strip at 1280, 390 and 380, light and dark; `bar-word-cut-green.html` (the same long name on the kit's bar, six tabs in a 22rem frame): no finding at the same widths and themes (red on main's CSS: the word and the strip at 390 and 380, the strip at 1280); the brand link's accessible name is the same at 1280 (word shown) and 320 (mark only). test/rule-coverage.test.ts lists the rule. test/bar-one-row-phone-browser.test.ts: at 390 px the brand's focus ring is drawn on all four sides, pixel for pixel the ring of an unclipped brand, with the word shown and with the mark only; the brand's mark and word stand within 1 px of the bar's middle, at the brand's own start edge; a brand with no mark shows its whole word at 390 and 320 px, short and long. The bar-one-look, bar-overlap and one-lockup rules stay green on every kit bar.
- **Number:** D-279, the next free after D-278 in kit train 2.

## D-280: in barecn mode a button that names a variant wears it: the kit's primary fill leaves it out, a ghost gets the kit's ghost look, and `ghost-filled` is an audit error (no version bump; tick cqa)

- **Fault (FlowSpring's approval page on v0.124.3, 22 Dec):** with `setUi('barecn')` a ghost button was filled with the primary colour at rest, so the second action looked as strong as the first.
- **Cause, measured on a page with the console's own markup and file order (tokens, fonts, components, the console's button rules, shadcn-theme):** the kit's base layer fills every bare `<button>` with the primary role, and `forspring.base` comes after the layers barecn's rules and shadcn-theme.css sit in, so it won over ALL variants: ghost, destructive, success, warning, outline and secondary were primary buttons, light and dark. In a console that states its own layer order first (a layers.css with the kit's layers before the rest) only the ghost was filled, because barecn has no resting rule for it. A ghost link (`<a class="btn">`) had no fill in either, and no edge.
- **Fix, one place per cause:** (1) css/components.css: the fill, the label colour and the hover of a bare button are a rule of their own that leaves out `.btn[data-variant]` (not `data-variant="primary"`); type, cursor and radius stay for every button, and the link colour leaves such a link out in the same way. (2) css/shadcn-theme.css: `.btn[data-variant="ghost"]` is the kit's `.ghost`: no fill, the text colour, a 1 px `--input` edge that turns `--foreground` on hover, the same on a `<button>`, an `<a>` and a pagination step. The bare icon, a row's menu, a bar item and the bar's help trigger keep the look they have in kit mode, a strip's action the strip's ink, a toast's x no edge. (3) The same file resets a button with a variant in the layer `base` (no fill, text colour, a clear edge), what Basecoat takes from Tailwind's preflight, so an outline or a secondary outside the console's own rules is not the browser's grey. A page in barecn mode loads shadcn-theme.css, as before.
- **Kit mode is untouched:** no markup changes, and the selectors only leave out `.btn[data-variant]`, which kit mode never writes.
- **Rule, always an error, basics rule in `basics-measures.ts` (`ghostFilled`):** a button or a link drawn as one with `data-variant="ghost"` or the class `ghost` whose computed background is the primary role as that element resolves it. `one-cta` (D-203) counts filled actions on a marketing page and cannot know that one was meant to be quiet. A hovered or pressed button is not read.
- **What a console sees when it re-pins:** every destructive, success, warning, outline and secondary button in the kit's layer order gets its own colours for the first time, not only the ghosts.
- **Tests:** test/barecn-ghost-browser.test.ts on `test/fixtures/barecn-ghost.html`, both layer orders, 1280 and 380 px, light and dark: exactly one filled button, each ghost clear with an edge and 4.5:1 text, the other variants in their own colours, the hover, the focus ring (red on the CSS before). test/shadcn-theme.test.ts (node): the fixture's buttons are the helpers' own output, the two fills leave the variants out. test/audit.test.ts `ghost-filled (D-280)`: `ghost-filled-red.html` (a product's base rule over a kit ghost, a ghost link and a barecn ghost: three errors), the console page: none.
- **Not changed:** an icon-only `.btn` with a kept class (`bare`, `row-menu`) is still wider than its height, since the kit's box list gives it a bare button's padding.
- **Number:** D-280, the next free after D-279 in kit train 2.

## D-281: a notice's icon stands beside its text at every width (no version bump; kit train 2)

- **Fault:** `.notice-body` had a flex basis of 12rem, so in a box of 255 px or narrower (a side panel, a narrow card) the text did not fit beside the icon and wrapped under it: an icon alone on a line above a gap.
- **Fix (css/components.css):** the basis is 12rem or, when that is less, what the box leaves beside the icon and the gap. The text always keeps the icon's line; the action, which does not shrink, still goes to a line of its own when it has no room. From 256 px up nothing moves.
- **Tests:** test/notice-flow-browser.test.ts: four notices (info, warning with a title and an action, error with an action, a signal) in boxes of 200, 216, 240, 255, 256, 320 and 480 px: the text is beside the icon, the action never on top of it, nothing wider than the box.
- **Number:** D-281, the next free after D-280 in kit train 2.

## D-282: the design book says each rule once, and the figure stands alone in three places only (no version bump; book fix 4)

- **Why:** a reader with nothing but the pictures of the book found rules that disagreed with each other. Where two texts disagreed, the token, the CSS or the audit rule decided, and the texts were corrected.
- **The figure alone** (lead-ui; lead-brand may still change it): beside the name in text (the bar), as the favicon and app icon, and as a repeated pattern on backs and packaging. A poster and a cover have the whole logo. brand/README.md section 2 and page 01 say it; the poster on page 03 shows it.
- **One name per page:** `menu:` in a page's front matter is gone. The title is the h1, the menu entry, the contents card and the pager link (amends D-270). "Markedsside" is the one word for a marketing page.
- **The build line** is `Kit v<version>`, the version page 12 tells a reader to install, and on the published site the short sha after it. Before, it named a branch.
- **A code frame has one font.** `pre` had the browser's own monospace and `code` Space Mono; both set the line's height, and a layout after the first made every line up to 1 px taller. Page 12 grew 231 px at 390 after it had loaded, which is why full-page pictures of 06, 09 and 12 ended before the footer.
- **Long code** (over 40 lines) stands under its text at the page's width, not beside an empty column.
- **The type samples** are drawn at the size they name at every width; the `-min` steps are the ones a phone uses.
- **The clear-space drawing on page 01 shows the true rule.** The dotted line is the logo's ink and the dashed line a quarter of the figure's height (92 of 368 units) outside it, both computed from the paths (scripts/ink-bounds.ts). The logo files are unchanged: `src/brand.ts` counts the figure without its jaw, so their margin is about 78 units at the top and the sides and 54 at the bottom. The texts now say to add space. (D-284 corrects the files.)
- **Number:** D-282; D-273 to D-281 are kept for kit train 2, which stacks on the same branch.

## D-283: three kit faults that kept AppSpring from the new kit: a colour scheme a build can read, a frame that does not clip cuts nothing, and the dash rule reads our words, not a person's data (no version bump; ticks jep, hxr)

- **Lost colours:** since D-252 `tokens.css` said only `color-scheme: var(--_scheme, light dark)`. A build that lowers `light-dark()` for older browsers (Vite's default target `baseline-widely-available`, through Lightning CSS) reads a literal `color-scheme` to define the switches its lowered colours use. It cannot read a `var()`, so every role was invalid. **Fix (src/emit.ts):** the plain line `color-scheme: light dark;` stands before the `var()` line. A browser and a build that lowers nothing use the second line, as before. In a lowered build the roles follow the system and an explicit theme on `html`; a theme nested below `html` needs `light-dark()` itself (a build target that keeps it), as before D-252.
- **`table-last-control-visible` (D-257):** its text said that only a container that clips counts, but the table's own frame was always read. A `.table-wrap` with `overflow: visible` (a table drawn as cards on a phone) cuts nothing and is not read now.
- **`em-dash` (D-256):** in a data cell (`td`, `th scope=row`) the words are a person's data ("Autumn dinner", a dash, "Globex"), so there only a cell that holds nothing but a dash is an error: the placeholder for a blank value. A range of two dates or times with a spaced en dash passes everywhere, as Intl writes it ("26 Oct", dash, "1 Nov"); "3 kunder", dash, "2 svar" does not. A person's own title outside a cell (a page heading, a card title, a breadcrumb) carries `data-user-content`, which switches off the text rules there and no other rule.
- **Tests:** test/tokens-lowered.test.ts (a plain Vite build of dist/tokens.css, with its red case); the fixtures table-last-control-green, text-em-dash-red and text-em-dash-green.
- **Number:** D-273 to D-282 are held by the open kit train 2 and book fix 4.

## D-284: the logo files carry the whole clear space, and the tab icon has its jaw (no version bump; tick b21)

- **Why:** the rule is a quarter of the figure's height free on every side. `src/brand.ts` held the figure's box as four typed numbers that ended at the coil (y 153.5), not at the jaw (y 208). So logo.svg had 78.4 units free at the top and the left, 77.5 at the right and 54.2 at the bottom, where the rule asks for 92. The favicon's typed box ended 46 units above the jaw's end and cut it off, for every product. The test compared the margin with the same typed numbers, so it could not see it. The rule stays; the files are corrected (lead-brand).
- **Measured, not typed:** the figure's box, the clear space, the lockup's box and the favicon's box come from the drawn paths: `inkBounds()`, curves, arcs, strokes and transforms included, moved from scripts/ to src/ink-bounds.ts. The wordmark's ink counts, not its advance width.
- **logo.svg:** 92 units free on all four sides, for all seven products. Its own size is 132 px high (was 120), so it draws the figure 88 px tall as before where a page sets no height.
- **favicon.svg:** a square about the middle of the figure, with a 64th of its height (5.8 units, half a pixel in a 32 px icon) free above and below. The figure is taller than it is wide, so the sides have 29.7. `favicon-16.png` and `favicon-32.png` are drawn again from it.
- **Unchanged, byte for byte:** `mark.svg`, `apple-touch-icon-180.png`, `icon-512.png`, the manifest and the bar.
- **The same height now draws a smaller figure:** the file is 552 units high where it was 500.6, so the figure is 9 % smaller at the same CSS height. Multiply a height set for `logo.svg` or `logo-1200x300.png` by 1.1 to keep the figure's size. In this repo: the book and `SLIDE_CSS` 40 to 44 px, the wrong and right examples 48 to 53, the poster 64 to 70, the one-page guide 9 to 9.9 mm, the slides template's footer 48 to 53, deck.html 64 to 70, email.html 240 x 60 to 264 x 66.
- **shareImage() and the two social templates:** a product's lockup is 132 px high from (61, 443) (the square: 893), where it was 120 px from (64, 446): the figure and the name's baseline stay where they were. A customer's logo keeps its 120 px box.
- **`logo-1200x300.png` has the lockup at its left edge**, in the middle of its height, its free space with it (it stood in the middle of the width; lead-brand). An e-mail puts the picture where its text starts. In the middle, the empty side grew with this change and was wider the shorter the name, so each product's logo started at another place. Now all seven start 11 px in at 264 x 66. Where the logo is centred, use `logo.svg`. The logo on Stripe stays the file that is there now (brand/README.md section 2).
- **`pnpm slides check`** lets a sixth of a lockup file's height hang out of its box: the file is the figure and a quarter above and below it.
- **Texts:** page 01, brand/README.md section 2 and brand/marketing.md section 4 no longer say to add space (amends D-282); page 01's drawing is the file's own edge and the ink inside it.
- **Tests:** test/brand.test.ts measures the four margins of each logo.svg and each favicon.svg from their paths, finds the first ink in each logo PNG, and pins the mark's box and paths; test/share-image.test.ts the figure's place and size; test/templates.test.ts the box and place of the pasted lockups. Red on the old files.
- **Number:** D-284.

## D-285: the before-done check never calls an old build clean: `built`, and the outcome `stale-build` (no version bump; tick forspring/9ff)

- **Fault (found by lead-brand's Opus reviewer, 22 Dec):** with a `start` command the check served whatever the last build had left. This repo's command serves `dist/demo` and builds nothing, so an agent that edited CSS or `src/html.ts` and finished without `pnpm build` had the OLD pages audited, and a clean result counted as a pass and emptied the pending list. The age of `dist/` was read only in the path without `start`, and there it was a note beside the pass.
- **Rule:** a page from an old build is not audited. `built` in `.forspring-ui-check.json` names the folder the build writes; a changed file newer than everything in it, or a missing folder, ends the run with `stale-build`: exit 2 in block mode, the pending list kept, the server not started. `dist/` without `start` follows the same rule.
- **Not chosen:** a build inside the hook. It takes the time budget of the audit, hides a broken build behind a design check, and a hook that writes files changes the tree the agent has just finished.
- **Limit, said in the output:** with `start` and no `built` the check cannot know that a build is served; it runs and says so. A file changed outside the edit tools is not in the pending list, as before.
- **Number:** D-273 to D-284 are held by open pull requests (#345, #346, #347) and the logo files.

## D-286: a state has one tone on a page, taken from its tag (no version bump; lead-ui and lead-brand 22 Dec)

- **Why:** the same state could be drawn in one colour in its tag and in another beside it, for example in a row of steps. A reader then sees two states.
- **The rule:** a state has the tone of its tag everywhere on the page. Green is a good end, yellow is something a person must look at, red is something that went wrong. A state that is none of these has a grey tag.
- **The mark tells the kind of end:** in a row of steps a tick is a good end and a cross a bad one.
- **The word is always there,** also for a screen reader. Neither the colour nor the mark stands alone.
- **Where:** page 03 of the book, under Status. Text only: no new sample and no change in the kit.
- **First use:** AppSpring's stepper (tick hm8).
- **Number:** D-286.

## D-287: the browser check runs in parallel parts, and the check keeps its name (no version bump)

- **Why:** the job `browser` took 32 to 43 minutes, and test/audit.test.ts alone took almost all of it, one test after another. Every merge waited for it, and each new audit rule made it longer.
- **The split:** test/audit.test.ts is now sixteen files, test/audit-*-browser.test.ts, one per family of rules. The tests moved as they were, with the same names and the same time limits. The server and the browser they share are in test/helpers/audit-pages.ts. Older texts and the fixtures that name test/audit.test.ts mean these files.
- **The parts:** test/browser-parts.json is the one list. `pnpm test:browser` runs all of it, `--part <n>` one part, and the workflow makes one job per part from it. The parts are balanced by the times measured on 22 Dec; the whole check took 8 minutes in its first run in parts.
- **No file can fall out:** a browser test file in no part, or in two, stops the check before a test runs, and test/browser-parts.test.ts fails on it in `test:ci`, as it does when the exclude list of `test:ci` misses one.
- **The required check** is a last job named `browser`. It runs always and is green only when the result of the list and of the parts is `success`: a red, cancelled, skipped or missing part makes it red. Without `always()` it would be skipped, and GitHub counts a skipped required check as passed.
- **The visual tests** stay together in one part, on the same runner image, because their baselines are drawn there. The job that rewrites the baselines is unchanged.
- **Not chosen:** `vitest --shard`. It divides files by count and not by time, and a file moves to another part when one is added. More workers on a larger runner: that costs money, and the one long file would still run alone.
- **Number:** D-287 was handed out for this change by lead-ui.

## D-288: `pnpm publish:demo` leaves out the design book and the old brand guide (no version bump; lead-ui and lead-brand 22 Dec)

- **Why:** the script copies all of dist/ to the public demo host, and dist/book/ is in it. The next run would have made the design book public before its yes. It also published the old brand guide on its own host again, which the book replaces.
- **The book:** the copy that goes out has no dist/book/. The script says so in one line. When the book is public, that line and the test go in the same change.
- **The guide on its own host:** only with `PUBLISH_BRAND_GUIDE=1`. Without it the script says that the guide was left out and why. Nothing on that host is removed or changed.
- **Test:** test/publish-demo.test.ts runs the script whole in a temporary folder with stand-ins for `wrangler`, `node`, `curl` and `python3`, and reads which files each deploy got. No network, no token, no browser. Red on the script before.
- **Number:** D-288.

## D-289: the design book is ready for its own address: a page for a wrong address, and a description and a share image per page (0.127.0; lead-ui 22 Dec)

- **Why:** the book's Worker asks for a 404 page and there was none, so a wrong address gave an empty answer. The pages had no description and no share image, which page 11 asks of every public page.
- **The page for a wrong address:** `dist/book/404.html`, drawn by scripts/book.ts in the book's frame: one sentence and a link to the contents. The assets server answers with it at any depth, so all its paths start at the site's root, where a page of the book has relative ones. It is in no menu and not in the order. `pnpm book-audit` audits it like a page; its server and `pnpm demo` answer the root's CSS from dist/.
- **The head of every page:** `description`, `canonical`, `og:title`, `og:description`, `og:url`, `og:type`, `og:image` and `twitter:card`. The description is the page's lede, whole. A lede over 160 characters fails the build, so nothing is ever cut.
- **The address in `canonical` has no `.html`:** the assets server answers `/03-farver` with 200 and sends `/03-farver.html` there. The links between the pages keep `.html`, so the book also reads from a folder.
- **The share images:** `shareImage()` with the page's h1, 1200 x 630, committed in `brand/book/share/` and copied to `/share/` by infra/design-worker/build.sh. They are not in dist/, which every product installs. Only `BRAND_PNG=1` draws them (D-269). `made-from.json` holds the hash of the SVG behind each file, so a new title with an old image fails without a browser.
- **The brand files in one zip:** page 01 links `forspring-brand.zip`. infra/design-worker/build.sh makes it from the commit it builds (scripts/brand-zip.ts): the brand files of every product, the fonts with their licences, the tokens as JSON, and `css/tokens.css` and `css/fonts.css`, which finds its fonts in `fonts/` beside it. The same files give the same bytes. The old guide's PDF is not in it. A page that links a file the site does not have stops the build.
- **The off switch:** `OFF` in infra/design-worker/worker.ts. When it is true, every request on every host is a 404 with one sentence and `cache-control: no-store`, and no file is served; http still goes to https. It is for the case that the address must be taken back and nobody can detach it: one line, merged to main.
- **What the reads of the book found** (two fresh readers with the pictures, four agents with the book alone), corrected in the texts: page 12's card shows what `ui-audit` really prints, and every command in the book measures at 390 and 1440 px, the widths it promises 0 errors for; the install line says the newest tag; a file of this repo that the install does not have is a link; a slide's small label is its topic, never the type's name; the questions on the marketing page to copy are at most 860 px wide, as page 11 and brand/marketing.md say; long code stands right after the words that lead to it.
- **The slides page's classes:** `slide-type` is `slide-topic` and `slide-figure` is `slide-number`: "figur" is our figure and nothing else. They are the copied page's own CSS, not the kit's. A page made from the old block keeps working.
- **shareImage() and the two social templates:** the lockup's figure starts at the headline's x (64), for every product and both sizes; the clear space stands outside the column. It started 19 px in. A customer's own logo keeps its box (amends D-284).
- **The title slide's logo** starts where the title starts, and so do the logos on pages 01 and 02 and in deck.html: `transform` moves the file's free space on the left out, a sixth of its height (D-284).
- **Tests:** test/book.test.ts (the heads, the 404 page), test/book-share.test.ts (the images), test/design-worker-site.test.ts (runs build.sh and finds every address of the heads and the 404 page in the site), test/build-no-browser.test.ts, test/design-worker.test.ts (the switch, both ways), test/brand-zip.test.ts, test/book-command.test.ts and test/book-command-browser.test.ts (the card on page 12 and the real program).
- **Number:** D-289.

## D-290: every address of the old brand guide leads to the design book (no version bump, after 0.127.0; lead-ui and lead-brand 22 Dec)

- **Why:** one guide. brand.forspring.ai still showed the old one, with files older than the kit's. A host that holds no file can never show an old one.
- **brand.forspring.ai** (scripts/brand-worker.ts): a 301 for every address. A file goes to the same path on design.forspring.ai: `/brand/<product>/<file>`, `/forspring-brand.zip`, `/tokens.css`, `/fonts.css`, `/components.css` and `/fonts/*.woff2`. So an old address of a logo gives the new file, and a page that links a stylesheet does not get HTML. The guide's pages, its PDF and anything else go to the book's front page. http still goes to https first; HSTS stays.
- **A redirect lives a day:** `cache-control: public, max-age=86400`. Without a lifetime a browser may keep a 301 for good, also when the book must be taken away.
- **The PDF goes:** it says things that are no longer true. `scripts/brand-pdf.ts`, which printed it, and its test are removed.
- **The demo host:** nothing of the old guide is copied there. `/brand` and the addresses the guide, its zip and its PDF had under `/dist/demo/brand/` lead to the book (302, as that host's other redirects, which a browser does not keep). The stylesheets and fonts the guide used there are the demo's own and stay.
- **Its own script:** `pnpm publish:brand-redirect` (scripts/publish-brand-redirect.sh) deploys the Worker `forspring-brand` and nothing else, with no browser and no build. `pnpm publish:demo` with `PUBLISH_BRAND_GUIDE=1` calls it, so there is one copy; its refusal comes before the demo goes out.
- **Never to nothing:** `scripts/brand-old-addresses.txt` is every address the host answered on 22 Dec, 77 of them. The script asks each one's target for a 200 before the deploy. After it, it asks each address on the host itself: a 301, the right place, a day's lifetime, and a 200 there. An address that differs is asked again for at most 90 seconds, the time a new version needs to reach every server, and is then named with exit 1.
- **The way back:** before the deploy the script prints the version that is live and the one command that brings it back. When it cannot read that version it deploys nothing.
- **The demo without the book:** a release must not wait for the book, so the demo goes out, but without its redirects when the book or its zip does not answer, and the script says so.
- **Still built:** the guide's pages stay in dist/demo/brand/: the audit's tests read both, and the kit's component test covers their classes.
- **Tests:** test/brand-worker.test.ts, test/design-worker-site.test.ts (each old address that is a file leads to that very file in the site build.sh makes, each page and the PDF to the front page), test/publish-demo.test.ts and test/publish-brand-redirect.test.ts (what each deploy gets, every refusal and the check after, with stand-ins for `wrangler` and `curl`).
- **Number:** D-290.

## D-291: the design book's Worker attaches its own address (no version bump, after 0.127.0; lead-ui and lead-brand 22 Dec)

- **What:** `infra/design-worker/wrangler.jsonc` names one address, design.forspring.ai, as a custom domain. The Worker's build on main attaches it; Cloudflare makes the DNS record and the certificate. This replaces "NO route, attached once by hand", the way of the brand guide's Worker (D-123).
- **Why:** nobody needs a key made for this one call. The build already deploys with its own managed key, and forspringai/account attaches account.forspring.ai on the same zone with the same key and the same line.
- **What a deploy can touch:** the addresses in this list and no others. wrangler would also take over a DNS record of the same name in a run without a terminal; there was none for design.forspring.ai.
- **The way back:** taking the line out does not detach the address, wrangler then leaves the domain alone. The off switch in worker.ts (D-289) makes every request a 404.
- **Test:** test/design-worker.test.ts holds the whole list: one address, no other route, no workers.dev and no preview address.
- **Number:** D-291.

## D-292: links and buttons on a filled surface are read, a wide table shows that it scrolls, no rule through a chart's number, and a page that scrolls sideways is always a finding (no version bump, after 0.127.0; ticks n7n, 1pa, 7zu, vmw, y0b; lead-ui 22 Dec)

- **Links and buttons on a notice, a strip and barecn's alert.** `--_link` is mixed once from the accent, also for the filled amber, and each button variant had the page's colours. Measured on main in seven products, light and dark, at rest, under the pointer and focused: links 1.01:1 on the amber in dark and 1.12 under the pointer in light; links on the other tones down to 2.83 under the pointer in light; quiet, red and bare buttons on the amber 1.27 to 1.58 in dark; the notice's own action 3.79 and the strip's 3.92 under the pointer in light.
  - **One mechanism:** the surface sets the colour ROLES of the links, buttons and strong words inside it (css/components.css, after the notice). They are set on the control, not on the surface: a console's own rule that names a role (`#main a.btn[data-variant=ghost] { color: var(--foreground) }`, which won over `.strip .btn` at FlowSpring) then gets the surface's colour too, and a box with a ground of its own inside the surface (a dialog, a popover, a card, a table, a list) keeps the page's.
  - **On the amber** all take `--strip-warn-foreground`: words, edge and focus ring. The warning button and the red outline are outlines there; the primary, success and critical fills carry their own label and stay.
  - **The pointer:** a link takes the text's ink and a 2 px underline. A button with no fill stands on the card, on the amber on a wash 20 % towards the card (`--_strip-wash`): the old washes went towards the ink and took the words under 4.5:1. The primary moves away from its label (`--_hover-ink`); in light it moved towards it, 3.96:1 at DataSpring. That is so on these surfaces only: **the primary's hover on the page is unchanged and still 3.96 to 4.44:1 in light in four products**, a question of its own.
  - **A quiet button's edge** on a tint is `--muted-foreground`: 2.6 to 2.9:1 became 5.5:1 or more in light.
  - **The `<footer>` of barecn's alert** took the page footer's rules: a line above it, and grey words on the action's own fill, 1.04:1. The rules leave it out.
- **The secondary button in dark** (`.btn[data-variant=secondary]`) has the field's edge, `--input`: 4.4:1 on the page and 3.8:1 on a card; its fill alone was 1.08 and 1.23. Light is unchanged.
- **Two roles for a table:** `--table-head` and `--table-hover`, the muted value as default, in both table layers and in `DataTable`, whose Tailwind classes for them are gone (a product's build does not see them, D-252). A customer theme's tint sets both, as it sets `--muted`.
- **The scroll cue in dark** was mixed from the page's ground, 1.04:1 on the card. `--_shadow` is now the ink at 25 % in both themes, one value for the table frames, the bottom sheet and the fit region: 2.07:1 in dark, a soft light edge, and 1.66:1 in light as before. A darker shadow was not chosen: the card is nearly black already. Nothing is drawn at the end of the scroll or when the table fits. The elevation shadows (`--shadow-*`) are unchanged. The chat's log and the board already used the ink.
- **No audit rule for the sticky head cell:** with `--muted` as a text tone `contrast` already reports that cell, 1.00:1, in both themes. A second rule would say the same.
- **signal() in running text** stood 4 px lower than its neighbours: an inline flex row takes its baseline from the first item, the mark. The mark now stands out of the baseline (`align-self: flex-start`) and the words give it. In a cell nothing changes. A line that holds a signal is 2 to 4 px less tall.
- **chartSvg():** a rule that crosses a value stops on both sides of it. A ground behind the number was not chosen: it would cover the line or the bar the number stands on. The rules are written in the same place in the SVG, so the drawing order is the same.
- **Right-aligned axis labels are no fault.** `alignment-shared-edge` leaves out a right-aligned HTML text; in an SVG the same is `text-anchor`, which it did not read. An SVG text that starts at its x is still measured (test/fixtures/alignment.html has one of each). The four findings of page 07 are out of brand/book/audit-baseline.json.
- **`page-overflow-x`** names the `::before` or `::after` the page ends at, and the page itself when nothing explains the width. It is read at every width, not at 560 px and under only. It no longer names a `pre` that scrolls for its own long line. Over the 62 demo and book pages at 390, 800, 1280 and 1440 px: one finding, brand/one-page.html at 390 (a sheet for print, 794 px), as before.
- **What a product sees when it pins this:** the changes above, and a shadcn outline button in a warning notice (`RefusedState`'s) is an outline in the amber's ink and no longer a box in the page's colour. A console with its own `#main` copy of the kit's older button rules (`barecn-console-buttons.css`) keeps two faults on the amber until the copy goes: a red button is 4.17:1 under the pointer in light, and a warning button has no visible edge.
- **Tests:** test/filled-surfaces-browser.test.ts (every variant in every tone, both layer orders, the links in seven products, the boxes inside a surface, the audit's `contrast` and axe), test/table-surfaces-browser.test.ts (the pixels of the cue at the cut edge, at 390 and 1440 px, also for a table in a card with no frame), test/signal-line-browser.test.ts, test/chart-svg.test.ts (`D-292`), test/audit-layout-browser.test.ts (`page-overflow-x`, the alignment fixture). All red on 0.127.0.
- **Number:** D-292.

## D-293: a portal for people from outside: four pages for signing in by mail, and the bar's small form (no version bump; ticks j83, abr, lead-ui and lead-appspring 22 Dec)

- **Why:** a customer's partner has no Forspring account. On a phone they must see who asks for their address, get in with a link or a code, see the portal's name on every page and be able to sign out. The kit had pages only for people with an account.
- **The pages** (`@forspring/ui/pages`): `mailSignInPage`, `mailSentPage`, `mailLinkPage`, `mailRefusedPage`, in Danish, English and Spanish. The portal's name is the h1 and the organisation stands under it; the step is the h2 and the tab's title. So the page needs no bar, and `bar: false` tells shell() to draw none.
- **No page tells whether an address exists.** The answer to an address is "if Acme A/S knows it, a mail is on its way": true for both, where "we have sent a mail" would be false for one. There is no option for a reason; the refusal is one page with one status (403). What the caller must hold itself (time, headers, limits, cookies) is a table in docs/usage.md.
- **The mail limit stands on page 2 always, or never.** A caller that sends only so many mails an hour to one address answers "too many" with the same page 2, so nobody learns that another person asks for the address. The person who asked once too often would wait for a mail that never comes, so `mailsPerHour` ends the "no mail?" text with "Du kan højst få 5 mails i timen", from the first visit on. It is the rule for everybody and depends on nothing about this person. A value that is not a whole number from 1 is left out.
- **After a sign-out and after a session that is over** page 1 comes with one line more (`after`): "Du er logget ud." or "Log ind igen for at fortsætte." The second is one line for every reason, so a removed person reads the same as one whose 14 days are over. A page of its own would have had one button that leads here. (lead-appspring and lead-ui, 23 Dec.)
- **The code is one field,** `one-time-code` and `numeric`, with no `pattern` and no `maxlength`: both stop or cut a code that is pasted with a space. A code that does not work is said at the field in one sentence that also names the link; the focus goes there and the field is empty, so the next paste is the whole code. `field()` got `inputmode` and `autofocus` for this. The first visit sets no focus: a phone's keyboard would cover who asks.
- **The contact** is one mail address or one phone number. `contactHref()` makes the link and is the caller's check; a URL, markup, two addresses or a `?bcc=` give none, and the page then says "ask your contact at Acme A/S". The line ends without a full stop: after a long address the stop stood alone on a line.
- **The bar** is `bar({ portal })`, a form of the one bar and not a second: the same header, brand link, page row and fold. It takes only the portal's own options over, so nothing of the platform can be drawn by mistake. shell() writes no Forspring name in the tab and no Forspring icon.
- **The name never gives way.** D-279 lets a brand word go for its mark; a portal has no mark. The name wraps (two lines for 45 letters at 320 px), and only a word longer than the window is broken. It is set in the sans face, 18 px and 16 px on a phone, not as a wordmark: the display face is for a few words read first, and `face-by-role` (D-160) reads 40 letters or two lines in it as running text.
- **The person** is a name in words and a button "Log ud", never an avatar with a menu: it would hide the only two things in it. On a phone the button keeps the small box, 32 px, with a 44 px hit area (D-138), where D-142's icon controls are drawn 44 px: `button-shape` has no word button of that height.
- **New classes,** each where no old one fits: `bar-portal` (the name wraps), `bar-person` (the name and the button go to the next line together), `mail-sign-in` (one gap in the card; `std-page` has 8, 16 and 24), `sign-in-who` (the two names stand close), `sign-in-contact` (a link in a line of text that takes a finger). The rest is the kit's: card, field, button, actions, lede, fine, who.
- **Not done:** the account's own sign-in has the same steps and could use the pages, but it needs a place for Google's button and for its terms, and it has no organisation to name; add those as options when it moves. No React wrappers: the pages are drawn by a server.
- **Tests:** test/mail-sign-in.test.ts (the words, the fields, the same bytes for a known and an unknown address, a customer's text as text), test/portal-bar.test.ts, test/portal-browser.test.ts (names of 13, 45 and one word of 30 letters at 320, 390 and 1440 px, the keyboard's order, the ring on four sides, 44 px, ui-audit with 0 findings). The demo's pages are demo/portal.ts; `dist/demo/pages/portal.da.html` leads to all of them. They are not on the components page, so no baseline moves.
- **Number:** D-293 was handed out for this change by lead-ui.

## D-294: everything in a page column ends at one edge, and the column ends where the bar ends; `width-mismatch` is an audit error (no version bump, after 0.127.0; ticks lys, ghi, tbo of program 5gc; lead-ui 22 Dec)

**The standard**
1. The bar, the page and the footer share one frame: they start and end at the same two lines, at every width.
2. The page column is all that the menu leaves of the frame. It has no cap of its own.
3. A block that draws its edge (card, list, table, notice, divider, code, a card that is a form) takes the column's whole width.
4. Running text keeps the measure, 448 px (D-134), and starts at the column's edge. Its ragged end is no edge.
5. A button is as wide as its words, and a form's fields end at 30rem, in a card too. They do not make their card narrower.
6. The cards of a group have one width and fill the row together: a card alone takes all of it. A last row that is not full keeps the width of the cards above it.
7. A narrow page (one card: sign-in, a refusal) is centred under the bar and is no column.

- **Where it comes from:** the frame is D-41's and D-13's, 3 is D-233 (a notice is a box, so it takes its container's width) said for every box, 4 is D-134, 6 is D-119's grid.
- **Two sources disagreed, twice.** D-13 gave `main` beside a menu a reading measure of 760 px; D-134 later gave the measure to the paragraph, and D-250 took the 760 away on a page with a table. The paragraph's measure stays and the cap of `main` is gone: a line of text is as short as before, and the page has one edge. The book says that content is about 1200 px wide, and its own frame leaves 1296; its tables, samples and pager stopped at 1200 beside code blocks at 1296. They now end with the frame.
- **Measured on main (0.127.0), at 1280, 1440, 1920 and 2560 px** (at 390 px every block is as wide as the column): a page with a menu ended 56 px before the bar, and 320 px with its pages in the bar; a card that is a form was 480 px in a column of 760, 880 or, with a table, 2256; a card alone in `.cards` was 368 of 760, and two or six cards in a wide window left empty columns to their right.
- **Already right on main, nothing changed:** an `hr`, a notice, a list, a table and a form with no class take the whole column; a page with a table and a menu ends with the bar (D-250, D-254); a page with no menu ends with the bar; a tag beside a name stays on its line.
- **Fix, one place per cause (css/components.css):** `.app > main` has no max-width (`none`, so a narrow page beside a menu fills the column as before); `.cards` is `auto-fit` where it was `auto-fill`; `.card.form` is as wide as a card, with its one column at most 30rem. The rule `.app:has(> main .table-wrap) > main` is gone with the cap it lifted. In the demo the old brand guide's two card grids are `auto-fit` too, and the book's 75rem caps are out (scripts/book.ts).
- **Rule, always an error (`widthMismatch`, basics-measures.ts), the page only, like `empty-width`:** it reads `main` down through wrappers that draw nothing. A drawn block that starts at the column's edge and ends 4 px or more before another one is named, with the px and how many more end there; a row of cards is read as one block. Three or more cards of different widths in one wrapping flex row are named. At 1280 px and wider, under the kit's bar, so is a column that does not end where the bar's content ends.
- **Not read, each with a case in the negatives page:** running text and `.prose`, tags and buttons (a box no taller than a control, 44 px), an open form, a figure, two columns side by side, a centred card, an inset answer, lanes that scroll, a band to the window's sides, a narrow page.
- **Not extended from `edge-align`:** that one reads where undrawn blocks start and leaves drawn boxes out; this one reads where drawn boxes end and leaves text out. They share no case.
- **Calibration:** docs/calibration-yne.md, "width-mismatch (D-294)": 62 pages, 5 widths. The list of what is not read was written first and did not grow; the code for two of its entries (tags and buttons, bands) was corrected. On main 9 faults, all right; after the fix 0, with no waiver and no baseline entry. On 11 pages made by others: one box, right by the standard and open to doubt.
- **What a product sees when it pins this:** with a menu, a page without a table is 816 px wide where it was 760, or 1080 where it was 760 with the pages in the bar; a card that is a form fills the column and its fields are 480 px where they were 422; a card alone in `.cards` fills the row. A paragraph with a line above it is named: the line ends at the measure. The kit cannot tell that paragraph from text, so the product puts the line on a box or uses `hr`.
- **Honest limits:** a wrapper with a cap of its own is a column of its own, so a card in it is not held against the cards outside. The rule reads the kit's bar only. Cards of different widths in a grid are taken as meant.
- **Tests:** test/audit-layout-browser.test.ts `width-mismatch (D-294)`: `width-mismatch-red.html` (five errors with their px), `width-mismatch-green.html` (the kit's own menu page at 380, 1280, 1920 and 2560, and its edges measured: nine ends at one x), `width-mismatch-negatives.html`, `width-mismatch-narrow.html` and `width-mismatch-bands.html` (none). test/audit-tables-browser.test.ts holds the new 816. The two sample pages of the before-done check had a bare `main` and a 24rem card under the kit's bar; they are in the bar's frame now, since they stand for a clean page. The green page is red on 0.127.0.
- **Number:** D-294 (D-292 and D-293 are held by open PRs).

## D-295: a marketing page and slides on a page have their classes in the kit, in a file of their own (`marketing.css`; no version bump, after 0.127.0; lead-ui 22 Dec)

- **Why:** the design book said that the kit has no classes for a marketing page and for slides, and gave two blocks of CSS to copy. A page made from a copied block never gets a correction from the kit.
- **The file:** `css/marketing.css`, built to `dist/marketing.css`, exported as `@forspring/ui/marketing.css`. It is loaded last, after `components.css`, in the same cascade layer (`forspring.components`) and with the same layer statement at its top.
- **Not in components.css:** `.price`, `.quote`, `.hero` and `.slide` are words a product uses for its own things, and every console would carry rules it never uses. No other stylesheet of the kit names one of the classes; test/marketing-css.test.ts holds that.
- **The classes:** `.bands`, `.band`, `.alt`, `.hero`, `.three-cards`, `.price`, `.quote`, `.faq`, and `.slides`, `.slide`, `.slide-topic`, `.slide-number`, `.slide-source`, `.slide-cols`, `.slide-logo`. They are an API from here on.
- **One new name:** `three` is `three-cards`: "three" says nothing to a person who has not seen the kit. A page made from the old block has its CSS in the page and keeps working.
- **The look is the same.** Main's pages were drawn with the block taken out and the file linked instead: the two pages to copy and pages 04, 06 and 09 at 390, 800, 1280 and 1440 px, every other page of the book at 390 and 1440, light and dark. 88 page views, no pixel and no computed value of any element differs.
- **Then three things were made better,** after a reader with nothing but the book had built two pages with it (0 findings, no CSS of their own):
  - three cards share their rows (`subgrid`), so a price or a title on two lines moves the text in all three. It broke in one card and the text under it stood lower than the others'. A card without such a line looks the same as before;
  - a last band with `.alt` goes down to the footer's line. There was a strip of the page's colour between them;
  - the page to copy ends with a band that has the hero's button again.
- **In one of the three cards a tag, a button and a link keep the size of their words** (tick is6, found when the five changes of 23 Dec were joined). The shared rows make a card a grid, and a grid stretches its items: a button stood 316 px wide where it is 83 in any card, and 70 px tall beside a longer text, 62 in `.actions`. Text, lists, a line and `.actions` still take the whole card.
- **The footer line** (`body > footer`, a section step under `main`) is in marketing.css, so the pages to copy have no CSS of their own. It is not in components.css: there it moves the footer of 9 of the kit's 31 pages with a footer at 390 px, and of 7 at 1440, 48 px down, and with them every product's long pages. So the smallest page for an app (page 12) keeps the line in its `<style>`. The book's own footer stays where it was, with one line in scripts/book.ts.
- **The book:** pages 04, 06, 09 and 12 say which file to load, and 06 and 09 have a table of the classes. No block of CSS to copy is left. The reader's questions are answered where they came up: the coloured button may come again with the same words and address, as `one-cta` allows; a page for another company has none of our files and gets its colour from `customerTheme()`; which cards need the inner `div`; what counts in the 30 words. The brand zip has no component CSS, so it does not change; infra/design-worker/build.sh copies the new file beside the pages.
- **The checks:** ui-audit's `kit-class` reads the kit's classes from the page's stylesheets, so it knows these where the file is loaded. `forspring-ui-check overrides` counts them as the kit's only in a product whose files load `marketing.css`; elsewhere a `.quote` is the product's own.
- **Open:** with `--profile site` a band breaks `section-rhythm` at 390 px, as it did when the CSS was a block to copy. The rule and brand/marketing.md ask for 24 px at a section's sides on a phone, and `.wrap` gives 16. Not changed here, because it changes the look: with 24 px on `.band > .wrap` the finding is gone, and the text stands 8 px further in than the bar's name.
- **A rule that misread it:** `card-padding-even` leaves a card alone that its neighbours stretch, but it could not see that in a subgrid. It now measures such a card on rows of its own for the moment it reads it. A card that gives the row its height is read as before (the red fixture has one).
- **Order of release:** the book follows main and the package follows a tag. Until a tag has the file, a reader who installs the newest tag links a stylesheet that is not there.
- **Tests:** test/marketing-css.test.ts (the classes, the layer, no other sheet has them, the book's tables, no CSS in a code block), test/components.test.ts (colours, sizes, spacing and breakpoints over this file too), test/overrides.test.ts, test/book-skeleton.test.ts, test/audit-pages-browser.test.ts (both pages 0 errors with `--marketing`, `kit-class` with and without the file, the site profile).
- **Number:** D-295.

## D-296: a primary button and a link are read under the pointer on every page, the parts of a barecn component take no rule of the page, and an `<hr>` is the kit's line (no version bump, after 0.127.0; ticks 555, tvu; lead-ui 22 Dec)

- **The primary under the pointer.** `--_hover` moved the accent towards the page in light, so towards its white label: 3.96:1 at DataSpring, 4.02 at SiteSpring, 4.44 at Forspring and Spring. It now moves towards the ink in both themes, away from the label, as it did in dark and as D-292 did on a notice. So there is one shade again: `--_hover-ink` is gone before it was released. A customer's theme gets it too (`customerTheme()`), and a barecn primary, whose console lets the page through the fill.
- **A link under the pointer** has the same shade and was under 4.5:1 too, 3.93:1 at Forspring in light. Its change of colour is smaller now, so its underline is 2 px under the pointer on every page, as on a notice.
- **A link drawn as barecn's primary** (`<a class="btn">`) is filled by the kit too, at rest and under the pointer. The kit filled a `<button>` only, and gave the link the link's colour.
- **The parts of a barecn component** are plain elements: `<section>`, `<footer>`, `<h2>`. The page's rules took them: an alert's body stood 48 px under its label, a failed submit's heading was a page heading, and the last paragraph added 16 px under the text. The page's section and footer rules leave out what stands in `.alert`, `.card`, `.dialog` and `.toast`; an alert's label is the notice's title in type and size, and what stands first and last in its body adds no margin. The two exceptions the chat's error had are gone with that. No page rule takes a `<header>`; a `<p>` keeps the measure and the space to the next one.
- **`<hr>`** had no style, so it was the browser's inset line, bright in dark, and nothing at all in a flex column. It is one line in `--border`, the flow step on both sides, as wide as its column. Only an `hr` with no class: a product's own, `role="separator"` in a menu, a shadcn part and an app in `[data-kit]` draw themselves. In a flex or grid parent its margins add to the gap.
- **What changes on our pages:** of 69,068 elements on 62 demo and book pages, at rest, only the chat's error alert: 16 px less under its text. No page of ours has an `hr`.
- **Tests:** test/contrast.test.ts (the label on the hover shade, every product), test/theme.test.ts (the customer themes), test/filled-surfaces-browser.test.ts (`D-296`: buttons and links in seven products, seven alerts in three places, the `hr`). All red before.
- **Number:** D-296, handed out by lead-ui.
