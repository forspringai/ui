# @forspring/ui

The Forspring suite's UI package: forspring.ai's family look with one accent per product. Design
tokens built from W3C DTCG 2025.10 JSON into CSS custom properties, a Tailwind v4 theme and
TypeScript; self-hosted fonts; every product's mark, logo and favicons (`brand/`); and a small
server-rendered component layer with typed HTML helpers.

The brand guideline (mark, colour, type, voice and the rest) is [brand/README.md](brand/README.md).
What Forspring and each product is, in words, lives in the hub's
[docs/brand/vision.md](https://github.com/forspringai/forspring/blob/main/docs/brand/vision.md).
When to use which helper, and how forms and errors behave, is [docs/usage.md](docs/usage.md).
Building an app on the kit, on the app's own origin, is [docs/recipe-app.md](docs/recipe-app.md).

## Install

By git tag; each product pins a version and upgrades on purpose (D-2):

```
pnpm add github:forspringai/ui#v0.127.0
```

Install with pnpm, or npm 11 or later (Node 24). npm 10 crashes while preparing a git dependency
("Cannot read properties of null (reading 'edgesOut')"), with this package and others; PulseSpring hit
it in CI and moved to Node 24.

## Using it in a product

An agent working on a product's UI runs the design check when it stops: `pnpm exec forspring-ui-before-done settings` prints the hooks to paste into `.claude/settings.json` (docs/usage.md, "Before done", D-190).


## Server-rendered pages (plain CSS, no script)

Load three stylesheets, in this order, and set the product on `<html>`:

```html
<html lang="da" data-product="sitespring">   <!-- unset is Forspring -->
<link rel="stylesheet" href="…/tokens.css">
<link rel="stylesheet" href="…/fonts.css">
<link rel="stylesheet" href="…/components.css">
<link rel="stylesheet" href="…/google-button.css">  <!-- only on a page with Google's button -->
<link rel="stylesheet" href="…/marketing.css">      <!-- only on a marketing page or a page with slides, never in a console -->
<link rel="stylesheet" href="…/lang-switch.css">    <!-- only on a site that does not load components.css -->
```

- With a bundler (Vite, Astro): `@import "@forspring/ui/tokens.css"; @import "@forspring/ui/fonts.css";
  @import "@forspring/ui/components.css";`. `fonts.css` points at `../fonts/*.woff2` in the package,
  which the bundler resolves and emits.
- On Workers with an inline `<style>` (the account): copy the package's `fonts/` into your static
  assets (the account serves them from `public/assets/fonts/`), and build the font faces for that
  path with `fontFaces("/assets/fonts/")` from `@forspring/ui/html`. Inline `tokens.css` and
  `components.css` as they are. Add `font-src 'self'` to the CSP. Nothing loads from a third party.
- Dark mode follows the system; `data-theme="light"` or `"dark"` on any element wins.
- `marketing.css` (`@forspring/ui/marketing.css`, D-295) has the classes of a marketing page (`.band`, `.hero`, `.three-cards`,
  `.price`, `.quote`, `.faq`) and of slides on a page (`.slides`, `.slide` and its parts). docs/usage.md says when to use each.

The helpers draw the markup, escaping everything they are given:

```ts
import { shell, list, button, notice, raw } from "@forspring/ui/html";

const page = shell({
  lang: "da", title: "Nøgler", product: "dataspring", productLabel: "DataSpring",
  head: raw(`<style>${css}</style>`),
  user: { email, signOut: raw(signOutForm) },
  body: [notice({ tone: "success", text: "Nøglen er gemt." }), list(keys.map((k) => ({ name: k.name, action: button({ label: "Slet", variant: "danger", small: true }) })))],
});
return new Response(String(page), { headers: { "content-type": "text/html; charset=utf-8" } });
```

`pnpm demo` serves the demo page with every component (http://127.0.0.1:4319/dist/demo/), with
switches for the product and the theme.

`pnpm test:browser` checks it in Chromium: the design audit, and visual regression tests that
compare each demo section, the bar, the open dialog and the open explain fold with PNG baselines in
`test/visual/` (1280 and 380 px, light and dark, Forspring and SiteSpring; D-32). A change to the
look that is meant needs new baselines: `pnpm test:visual:update`, run on the dev host, is a
deliberate step, and the PNGs it changes are looked at in the diff before they are committed. A
failing run names each shot and writes the actual image and a diff to `test/visual/__diff__/`.

**Heavy jobs on a shared host.** Chromium runs are heavy: the browser suite, `ui-audit`, and above all
`ui-audit --crawl` (up to 50 pages a run). On a host where several agents share the CPUs, run each of them
through the host's heavy-job wrapper, one at a time. The pre-push hook does this itself: when
`$HOME/workspace/coordinator/bin/heavy` exists (or `FORSPRING_HEAVY` names another wrapper), its typecheck and
browser suite wait for a slot there; elsewhere they run as before. A repo whose own hooks start Chromium should
do the same. Push with a plain `git push`, never `heavy git push`: the wrapper has no nesting
check, so a push that holds a slot while its hook waits for another can deadlock the host's slots.

### Controls: one height, one line (0.5.0, D-14)

Inputs, selects and buttons share a height per size, so a row of them lines up on one baseline:
`--control-height` (44px) by default, `--control-height-small` (32px) with `class="small"` and for
every control in the bar, and `--control-touch` (44px) for all of them under 560px. Tailwind gets
the same as `h-control`, `h-control-small` and `min-h-control-touch`; code gets `control`.

The select draws its own chevron (`appearance: none` and two CSS gradients, no image, so a strict
`img-src 'self'` CSP is enough), in `--muted-foreground`, with room reserved for it at the end.
Keyboard, the phone's picker and the option list stay native.

```ts
shell({ ..., controls: html`<select aria-label="Organisation">…</select>`, body });   // a select in the bar
html`<form class="toolbar"><input type="search" aria-label="Søg">${button({ label: "Søg" })}</form>`;
```

**Upgrading from 0.4.x.** Every spacing in the component layer is now on the 4px scale, so drop
`--allow-spacing` from your `ui-audit` command; a value it still finds is your own CSS. Remove
overrides that resized controls to line them up (a `padding-block` on a select in the bar, say):
the package does it now, and a smaller padding than the package's moves the text off centre.
`.menu` rules now match `nav.menu` only, so a product's own `details.menu` is no longer a grid.
Expect small shifts: inputs are 44px (were 46), the switch's track 40 by 24 (was 38 by 22), list
rows 16/20 padding (were 14/18), paragraphs 16px apart (were 14) and h1 and h2 12px above what
follows (were 10 and 14).

### Rhythm, action rows, anchored menus and panes (0.27.0, D-41)

The defaults space a page with no class: blocks in `main`, a plain `section`, a `.card` and a dialog
body sit `--rhythm-flow` (24px) apart, the parts of a bare `form` `--rhythm-stack` (16px), a field's
label `--rhythm-field` (8px) over its control and its hint `--rhythm-help` (4px) under it, and a
page's sections `--rhythm-section` (48px). Code gets `rhythm`. Buttons together go in `actions()`:

```ts
actions({
  primary: button({ label: "Gem" }),
  secondary: button({ label: "Annuller", variant: "ghost", href: "/o/acme/leads" }),
  destructive: dialogTrigger({ dialog: "remove", href: "/o/acme/leads/7/remove", label: "Fjern", variant: "danger" }),
});
```

One height and the 8px gap, the primary first, the destructive one at the far end, and a column of
full-width buttons on a phone. Every button-like control (buttons, `.button` links, the bar's menus)
is Archivo 600, its words in the middle of its box. The bar's menus open against their trigger at
every width, flip up when there is no room below and stay 16px inside the window, with no script.
The page is a step under the card, so the bar, the sidebar, cards and dialogs read as panes.

**Upgrading from 0.26.x.** Remove margins of your own between blocks: the defaults now give them, and
a class on the container takes it out of the defaults. Expect the bar and sidebar on the card
surface, h2 8px over its content (was 12), sections 48px apart (were 40) and button text at 14px
(was 15). `ui-audit` adds `control-gap`, `control-text-centre`, `stack-rhythm`, `form-rhythm`, `popover-anchor` and
`surface-distinct`, warnings for now: fix what they find before they block.

### Labels in the middle, nothing cut (D-42)

A control's words now sit in its middle by their ink, cap top to baseline: as much room above them as
below, to 1px, at every size. That comes from ui's font faces: `fonts.css` and `fontFaces()` give
Archivo ascent and descent overrides that the browser rounds to a centred cap band. A product that
writes its own `@font-face` for Archivo takes the three override lines from `fontFaces()`.

`ui-audit` gains three basics, as **errors**:
- `control-text-centre` now measures the ink, not the line box (which passed labels 2px high).
- `off-scale`: the room between two siblings is a step of the space scale (within 1px), or none.
- `clip`: words cut by their box with no ellipsis, line clamp or scroller; words out of the painted
  box they are written in; anything past the window's sides; a scroller with more below and nothing
  that shows it (a shadow that scrolls with it, as `.table-wrap`'s; a scrollbar is no cue).

**Upgrading from 0.27.x.** Serve ui's `fonts.css` (or `fontFaces()`), then run `ui-audit`: what the
three rules find now fails the build. Text everywhere moves down by up to a pixel inside its line.

### A console's menu, crumbs and signals (D-13)

```ts
shell({
  ...,
  menu: {
    label: "Main menu",
    toggle: "Menu",
    context: { label: "Organisation", name: org.name, items: orgs.map((o) => ({ label: o.name, href: `/o/${o.slug}/`, current: o.slug === org.slug })) },
    groups: [
      { items: [{ label: "Overview", href: "/o/ops/", current: true, badge: { text: "2", signal: "down", label: "down" } }] },
      { label: "Projects", items: [{ label: "Hub", href: "/o/ops/projects/hub", current: "parent" }] },
    ],
  },
  body: [crumbs("Breadcrumb", [{ label: "Overview", href: "/o/ops/" }]), html`<h1>Nightly backup</h1>`, signal("Down", "down")],
});
```

A sidebar on a wide screen, folded under "Menu" on a phone, no script. `signal(word, "ok" | "warn" |
"down" | "off")` is a monitored state as a traffic light: a shaped mark in `--signal-*` and the word.
`notice({ signal: "down", title, text })` is the neutral fill with that signal's mark as its icon.
`notice({ tone, text, action })` is the one notice style (D-44): a tinted fill, the tone's icon, the label
in small caps and an action button in the tone; info is neutral, and nothing has a coloured edge.

### The bar, the standard pages and refusals (0.8.0, D-17, hub D-99)

Every product's bar is the package's: the product's name, the org switcher, the product switcher and
the user menu, all `details` menus with no script.

```ts
import { shell, type BarOptions } from "@forspring/ui/html";
import { refusedPage, chooseOrgPage } from "@forspring/ui/pages";

const bar: BarOptions = {
  lang: "da", product: "dataspring", productLabel: "DataSpring",            // the wordmark leads to /o/<org>/
  org: {
    current: { slug: "acme", name: "Acme", role: "admin" },
    orgs: myOrgs,                         // [{ slug, name, role }]; the switcher shows with two or more
    path: url.pathname,                   // switching keeps the place: /o/acme/runs -> /o/globex/runs
    peopleHref: "https://account.forspring.ai/o/acme/people",
  },
  products: { items: [{ name: "DataSpring", href: "/o/acme/", current: true }, { name: "SiteSpring", href: "https://…/o/acme/" }], accountHref: "https://account.forspring.ai/o/acme/" },
  userMenu: {
    name: "Petra Example", email: "petra@example.com",
    accountHref: "https://account.forspring.ai/",
    agentsHref: "https://account.forspring.ai/o/acme/agents?product=dataspring",
    languages: { da: "?lang=da", en: "?lang=en" },
    signOut: { action: "/signout", fields: { csrf } },   // "Log ud af Forspring": ends every session
  },
};

return new Response(String(shell({ ...bar, title: "Kørsler", body })), { headers });

const page = refusedPage({ lang: "da", reason: "product_off", org: "Acme", people: admins });
return new Response(String(shell({ ...bar, ...page })), { status: page.status, headers });
```

Roles are the account's four, `owner`, `admin`, `member`, `viewer`, written as "ejer",
"administrator", "medlem", "læser" (`ROLE_NAMES`). With the org switcher in the bar, drop your menu's
`context`. `switcher` and `user` still work and are deprecated.

The pages (`@forspring/ui/pages`) each return `{ status, title, narrow, body }`:

| Helper | When | Status |
|---|---|---|
| `chooseOrgPage({ lang, orgs, product, lastHere })` | Signed in, several orgs, none in the URL | 200 |
| `noOrgPage({ lang, product, email, ask, accountHref })` | Signed in, in no org with this product | 200 |
| `refusedPage({ lang, reason, ... })` | Any refusal, with what fixes it | per reason |
| `accountUnavailablePage({ lang })` | The account did not answer | 503 |
| `mailSignInPage`, `mailSentPage`, `mailLinkPage`, `mailRefusedPage` (`{ lang, name, organisation, ... }`) | A person from outside signs in to a portal by mail (D-293; docs/usage.md says what the caller must give) | 200, 422 after an error, 403 refused |

The refusal vocabulary (`@forspring/ui/refusals`, no markup, for CLIs and MCP servers too):

```ts
import { REFUSALS, REFUSAL_REASONS, type Refusal } from "@forspring/ui/refusals";
REFUSALS.product_off;   // { status: 403, exit: 4, da: { title, text, fix }, en: { title, text, fix } }
agentFix("not_signed_in"); // fix plus the agent's words, for an API, CLI or MCP answer; pages show fix alone
```

| Reason | HTTP | Exit | Details `refusedPage` shows |
|---|---|---|---|
| `not_signed_in` | 401 | 4 | `signInHref`, `command` |
| `org_required` | 400 | 2 | `orgs` |
| `not_a_member` | 404 | 3 | `orgs`, `people` (never the org's name) |
| `product_off` | 403 | 4 | `org`, `people` (up to three admins) |
| `org_suspended` | 403 | 4 | `org`, `people` (owners), `billingHref` |
| `role_too_low` | 403 | 4 | `org`, `roleNeeded`, `people` |
| `org_mismatch` | 403 | 4 | `org`, `credentialOrg` |
| `account_unavailable` | 503 | 1 | `retryHref`, `ref` (D-30) |

**React** (rich apps; `react` is an optional peer dependency, nothing else is added):

```tsx
import { Bar, Refused } from "@forspring/ui/react";
<Bar {...bar} />
<Refused lang="da" reason="role_too_low" roleNeeded="admin" />
```

`Bar`, `ChooseOrg`, `NoOrg`, `Refused` and `AccountUnavailable` render exactly the helpers' markup,
so they need `components.css` like any page (or `theme.css` plus `components.css`). Set the refusal's
HTTP status on your server.

The demo shows the bar (`?open=org-switcher`, `product-switcher` or `user-menu` opens a menu) and every
standard page in DataSpring under `dist/demo/pages/<name>.<da|en>.html`.

### Marks, wordmarks and favicons (0.9.0, D-18, hub D-101)

Every bar shows the doll and a wordmark. A product's: its doll in its accent and its name in ink
("SiteSpring"), no Forspring mark or word. Forspring's own pages (`product` unset or `"forspring"`):
the ink doll (paper on dark), "Forspring" and the small label ("konto"). Nothing to do in the markup;
the doll's colour is the new `--mark` role, set by `data-product`. `spring` is a product key now
(Forspring's blue, `#2244FF` / `#6B83FF`). The rules and the files are in [brand/README.md](brand/README.md).

`pnpm build` generates, for each of `forspring`, `spring`, `sitespring`, `dataspring`, `appspring`,
`pulsespring` and `flowspring`, into `dist/brand/<product>/` (and `brand/<product>/`): `mark.svg`, `favicon.svg` (both
with their dark variant inside), `favicon-32.png`, `favicon-16.png`, `apple-touch-icon-180.png`,
`icon-512.png`, `logo.svg` (wordmark outlined, no font needed) and `logo-1200x300.png`.
And `site.webmanifest` (D-28): the name and the two app icons, linked by `shell()` and `faviconLinks()`; serve it as `application/manifest+json`.

**Wiring the favicon in a product:**

1. Upgrade to `v0.9.0`.
2. Serve your product's folder of the package's `dist/brand/` at `/assets/ui/<version>/brand/`, beside
   the CSS and fonts you already copy there (account D-20), for example in the build step:
   `mkdir -p public/assets/ui/0.9.0/brand && cp -r node_modules/@forspring/ui/dist/brand/sitespring public/assets/ui/0.9.0/brand/`.
   Cache it like the rest of that path (a year, immutable): the version in the path changes with
   every release.
3. With `shell()` there is nothing else: it links `<link rel="icon" type="image/svg+xml">`, the two
   PNG sizes and `apple-touch-icon` for `product` from `/assets/ui/<version>/brand/` (the exported
   `DEFAULT_BRAND_BASE`). Served elsewhere: `shell({ …, brandBase: "/static/brand/" })` (the URL of the
   folder holding `<product>/`, ending in `/`). Your own files: `favicon: { svg, png32, png16, appleTouch }`.
   None: `favicon: false`.
4. Without `shell()` (your own layout, a React app's `index.html`): put
   `faviconLinks(faviconFor("sitespring", "/assets/ui/0.9.0/brand/"))` in `<head>`, or write the four
   tags by hand. A bundler can take the files from `@forspring/ui/brand/<product>/<file>`.
5. Optional: answer `/favicon.ico` with `favicon-32.png`, for clients that ask for it before reading
   the page. The CSP needs only `img-src 'self'` and `manifest-src 'self'`.

### Connect an agent (0.10.0, D-19, hub D-102)

The one "Connect an agent" panel for every product's console (and later the account's Agents page):
Claude Code, Claude.ai, other MCP clients and the CLI as tabs, each signing in interactively, and keys
only in a folded "Automatisering og CI" section. The words are the hub's (`docs/agent-connect-plan.md`
section 2), Danish and English, in the package.

```ts
import { connectPanel, connectScript } from "@forspring/ui/connect";

const panel = connectPanel({
  lang: "da",
  product: "sitespring",                       // the name comes from PRODUCT_NAMES; productName overrides
  org: { slug: org.slug, name: org.name },     // slug for --org, name for the words
  mcpUrl: "https://mcp.sitespring.app/mcp",    // bare /mcp now, /mcp/o/<org> once served; never ?org=
  multiOrg: myOrgs.length > 1,                 // the server's name becomes sitespring-<org>
  keysHref: `/o/${org.slug}/keys`,             // after tez: the account's /o/<org>/agents?product=sitespring
  createKey: { action: `/o/${org.slug}/keys`, fields: { csrf } },   // optional: your own form, field "name"
});
const page = shell({ ...bar, title: "Agenter", body: [panel, connectScript(nonce)] });
```

| Option | |
|---|---|
| `lang`, `product`, `org`, `mcpUrl` | required |
| `cliName` | the CLI's command and the stem of `<CLI>_ORG` and `<CLI>_API_KEY`; default the product key |
| `multiOrg` | the MCP server's name is `<cli>-<org slug>` rather than `<cli>` |
| `installUrl` | default `https://<cli>.app/install.sh` |
| `keysHref`, `createKey` | the folded "Automation and CI" section; with neither it is left out |
| `open` | the tab open at first: `claude-code` (default), `claude-ai`, `other`, `cli` |
| `headingLevel` | `1` when the panel is the page (title h1, clients h2); default `2` |
| `id` | prefix for ids and the radio group, when a page has two panels; default `connect` |

- **No script needed.** The tabs are radio buttons (arrow keys move between them) and CSS shows the
  chosen panel with `:has()`; a browser without `:has()` shows every panel under its heading.
  Commands are wrapped, selectable text (one click selects a whole command).
- **Copy buttons are progressive enhancement.** They stay hidden until `CONNECT_SCRIPT` has run (in a
  secure context with the async clipboard). `connectScript(nonce)` writes it as an inline
  `<script nonce>`; a page whose CSP allows no inline script can serve `CONNECT_SCRIPT` as a file of its
  own, or leave it out. It listens on the document, so once per page is enough, panels drawn later too.
- **The default tabs never show a key**, a key placeholder, `--header` or `?org=`; a test holds it.
- "Tilføj til Cursor" is Cursor's install deeplink, built from the server's name and URL
  (`cursorInstallUrl()`). There is no "Add to Claude" button until a URL scheme is confirmed (hub D-100).

React: `import { ConnectAgent } from "@forspring/ui/react"; <ConnectAgent {...sameOptions} />` renders
the same markup. Add `connectScript()`'s script to your `index.html` (or bundle `CONNECT_SCRIPT`) for
copy buttons. The demo shows it on the components page (`?tab=cli`, `&open=connect-ci`) and on its own
in SiteSpring under `dist/demo/pages/connect.<da|en>.html`.

### Dialog and the destructive-action confirm (D-23)

`dialog()` is a native `<dialog>`: a title (h2, `aria-labelledby`), a body, and a footer with the
close button first. `confirmDestructive()` is built on it for anything that cannot be undone: it
says what is lost, can ask for the thing's name, and puts the safe action first and in focus.

```ts
import { button, confirmDestructive, dialogScript, dialogTrigger } from "@forspring/ui/html";

const confirm = confirmDestructive({
  lang: "da",
  id: "delete-site",
  title: `Slet ${site.domain}?`,
  losses: ["181 sider", "4 formularer", "62 omdirigeringer"],   // up to four are one sentence, more a list
  text: "Domænet holder op med at svare med det samme.",
  irreversible: true,                                          // "Det kan ikke fortrydes."
  confirmName: site.domain,                                    // the field's pattern and required
  action: `/o/${org.slug}/sites/${site.id}/delete`,
  fields: { csrf },                                            // hidden inputs, as createKey's
  keepLabel: "Behold hjemmesiden",
  confirmLabel: "Slet hjemmesiden",
});
const body = [
  button({ label: "Udgiv ændringer" }),
  dialogTrigger({ dialog: "delete-site", href: `/o/${org.slug}/sites/${site.id}/delete`, label: "Slet hjemmesiden", variant: "danger" }),
  confirm,
  dialogScript(nonce),
];
```

- **With script,** `dialogScript(nonce)` (or `DIALOG_SCRIPT` as a file) turns a click on
  `[data-dialog-open="<id>"]` into `showModal()`. The browser makes the page inert, focuses the Keep
  button, and closes on Escape; Keep closes it through a `form method="dialog"`. The script puts focus
  back on the trigger and clears the typed name. A click on the backdrop does not close it.
- **Without script** the trigger is a link to `href`: answer it with the same confirm as a page,
  `confirmDestructive({ ...same, page: { keepHref } })`, in `shell({ narrow: true })`. Keep is then a
  link back, and the form posts the same way.
- **The name check needs no script:** the input is `required` with `pattern` set to the exact name
  (escaped for the browser's regular expressions with `regexEscape()`), so the browser holds the
  submit until it matches, and the destructive button looks unavailable until then. **The server must
  check the name again**, and the CSRF token, before it deletes anything.
- The words ("Behold", "Det fjerner …", "Skriv <navn> for at bekræfte") are the package's, in Danish
  and English; `keepLabel`, `confirmLabel` and `nameLabel` are the product's.
- `dialog({ id, title, body, close, actions, form, alert, page })` is the general one: `form` wraps the
  body and the actions in one POST form, `alert` makes it an alertdialog described by its body.

React: `<ConfirmDestructive {...sameOptions} />` and `<Dialog ... />` from `@forspring/ui/react`
draw the same markup; the trigger is a plain `<a className="button danger" data-dialog-open="…">`.
The demo shows SiteSpring's case beside "Udgiv ændringer" (`?open=delete-site` opens it), and the
fallback page under `dist/demo/pages/delete-site.<da|en>.html`.

### Agent approval, diff and "why it did that" (D-24)

When an agent wants to do something a person must allow, `approval()` draws the request: who asks and
for whom, what it wants to do, why and the rule it follows, what changes, what approving does, when it
lapses, and the decision as POST forms. Its words are Spring's Slack card's ("Asked by Maria via
Spring", "Why", "Expires", "What it does", "Approved by"), so a page and a channel say the same thing.

```ts
import { approval, diff, explain } from "@forspring/ui/html";

approval({
  lang: "da",
  id: `request-${r.id}`,
  agent: "Spring",
  onBehalfOf: "Maria (Økonomi)",                         // "Anmodet af: Maria (Økonomi) via Spring"
  title: "Spring vil sende 14 betalingspåmindelser",     // the section's heading (headingLevel: 2 or 3)
  summary: "Spring har gjort påmindelser klar til de forfaldne fakturaer og venter på godkendelse.",
  expires: r.expiresAt,                                  // a Date, in Copenhagen's time; or words
  why: { text: "Fakturaerne er mindst 14 dage forfaldne.", links: [{ label: "skillen Rykker for forfaldne fakturaer, trin 3", href }] },
  changes: { items: r.items.map((i) => [`${i.customer} #${i.number}`, `${i.days} dage`, i.amount]), total: r.count, moreHref },
  effects: [{ text: "Sender 14 mails fra finance@" }, { text: "Kan ikke fortrydes", tone: "warning" }],
  approve: { label: "Godkend og send", action: `/requests/${r.id}/approve`, fields: { csrf } },
  edit: { href: `/requests/${r.id}/edit` },              // "Ret først"
  reject: { action: `/requests/${r.id}/reject`, fields: { csrf } },
  draftHref: `/requests/${r.id}/draft`,                  // "Se udkastet"
  explain: explain({ lang: "da", agent: "Spring", steps, follows }),
  outcome: r.decided ? { status: "approved", by: r.decidedBy, at: r.decidedAt, note: "Påmindelserne er sendt." } : undefined,
});
```

- **Changes:** an item is one value or an array of parts written with " · " between them. The first
  `show` (3) are drawn, then "+11 flere" (the `total` less those drawn), linked to `moreHref`, so pass
  only the first few of a long list. No items: "Intet ændres."
- **Effects:** short facts; `tone: "warning"` or `"danger"` adds a triangle or diamond and bold words.
- **The decision is the server's.** Approve and reject are plain POST forms with your hidden fields.
  Check the CSRF token, that the person may decide, and that nobody decided first. Then draw every
  copy of the request with `outcome` ("Godkendt af Mette Kexample · 4. nov. 2026, 10.41", "Afvist",
  "Udløbet"), which replaces the buttons and the expiry, so nobody approves something already rejected.
- **`diff({ lang, label, fields, lines })`** shows a change the caller computed: `fields` as a table of
  field, "Før" and "Efter" (a missing value is "Ingen"); `lines` with `kind: "same" | "added" |
  "removed"`, each added or removed line with a + or − and the hidden words "Tilføjet:" / "Fjernet:".
  Pass only what differs.
- **`explain({ lang, agent, steps, follows })`** is "Hvorfor Spring gjorde det" / "Why Spring did
  this": a closed `details` with the steps as an ordered list, each `{ text, used?: { label, href? },
  at? }` ("Ud fra e-conomic: åbne fakturaer · 09.02"), and the rule or skill it followed.

- **The approval page's parts (D-148).** `details: { label?, items: [{ label, value }] }` folds the technical ids under
  "Tekniske detaljer" / "Technical details", closed, after the facts. `changes: { groups: [{ label, items: [{ line, name? }],
  total?, moreHref? }] }` draws one ruled box per group with its count ("Nyt 3", "Ændret 3"), one change a row, `line` alone (the
  whole sentence, which names the thing: "Nyt felt på Aftale: Forventet lukket (dato)."); `name` is only a sort key and is never
  drawn; an empty group is left out. `outcome: { status: "approved", label: "Live nu", undo: { label?, action, fields?, until? } }`
  puts "Fortryd" / "Undo" (a ghost small kit button in a POST form, described by the title) after the green line, and `until`, the
  undo window in the page's words, under it.

```ts
import { approval, revisions, segmented } from "@forspring/ui/html";

segmented({ name: "approver", legend: "Hvem må godkende", value: "admins",
  options: [{ value: "me", label: "Kun mig" }, { value: "admins", label: "Ejere og administratorer" }] });  // in your form, with a submit
revisions({ lang: "da", id: "versions", items: [
  { title: "Version 12", meta: "Mette Kexample · 10. dec. kl. 14.02", current: true },                  // "I drift nu"
  { title: "Version 11", meta: "…", restore: { action: "/v/11/restore", fields: { csrf } } },           // "Gå tilbage hertil"
] });
```

- **`segmented({ name, legend, options: [{ value, label }], value?, id?, hideLegend?, form? })`**: real radios in a fieldset, each
  label a 44 px segment (the hit area is the drawn box), the chosen one filled with the ink, the kit's focus ring; no script and no
  button of its own. A phone fills the row and wraps a long label inside its segment.
- **`revisions({ lang, id, items: [{ title, meta?, current?, restore?: { label?, action, fields? } }], label?, currentLabel? })`**: a
  `list()` with `stack`, the current row tagged (success tag), the others given `restore` a ghost small restore button in a POST form (who may use it is the page's call: no role logic).
  `button({ describedBy })` is new for that: `aria-describedby`, so many equal buttons are told apart by their row.

React: `<Approval />`, `<Diff />`, `<Explain />`, `<Segmented />` and `<Revisions />` from `@forspring/ui/react` draw the same markup.
The approval page from these parts is `dist/demo/pages/approval.{da,en}.html`.
The demo's "Agentgodkendelse" section shows a waiting request with its trail, one already approved,
and a channel's setup before and after.

### A table at scale: search, filters, the order and paging (D-25)

`table()` takes an optional `controls` part that makes it a long list a person can work with: a
search box and filter chips above, the order the rows are in and Previous and Next below. The search
is a GET form and everything else is a link, so it works with no script and the URL is the state: the
server reads the query string, searches, filters, sorts and slices, and draws that page. Without
`controls`, `table()` draws exactly what it always did.

```ts
import { pageOf, signal, state, table } from "@forspring/ui/html";

const q = url.searchParams;
const page = pageOf(total, Number(q.get("side") ?? 1), 25);      // { page, from, to, total, pages, prev?, next? }
const link = (p: Record<string, string>) => `?${new URLSearchParams({ filter, sort, ...p })}`;

table({
  id: "checks",
  label: "Tjek",
  columns: [
    { label: "Tjek" },
    { label: "Tilstand", sort: { href: link({ sort: "state" }), dir: sort === "state" ? "desc" : undefined } },  // aria-sort and an arrow
    { label: "Oppetid 30 d", num: true, sort: { href: link({ sort: "uptime" }) } },
    { label: "Svartid", num: true },
  ],
  rows: rows.map((c) => [c.name, signal(c.word, c.signal), c.uptime, c.response]),
  controls: {
    lang: "da",
    search: { placeholder: `Søg i ${total} tjek`, value: q.get("q") ?? "" },  // name "q"; the label is hidden when the placeholder says it
    filters: [
      { label: "Kræver opmærksomhed", count: attention, href: link({ filter: "attention" }), current: filter === "attention" },
      { label: "Alle", count: all, href: link({ filter: "all" }), current: filter === "all" },
    ],
    sort: { label: "værst først" },                    // said in the footer: "1–25 af 248, værst først"
    keep: { filter, sort },                            // hidden inputs, so a search keeps them (and starts on page 1)
    paging: { ...page, prevHref: page.prev ? link({ side: String(page.prev) }) : undefined, nextHref: page.next ? link({ side: String(page.next) }) : undefined },
    empty: state({ kind: "empty", title: `Ingen tjek matcher “${q.get("q")}”`, text: `Der er ${all} tjek i alt.` }),
  },
});
```

- **`pagination({ lang, from, to, total, prevHref, nextHref, label, order })`** stands alone too:
  "1–6 af 248" / "1–6 of 248" in a `nav`, numbers in the page's language (1.248 in Danish, 1,248 in
  English), Previous and Next ("Forrige", "Næste") as links with `rel`. At an end the word stays as a
  span with `aria-disabled`. Pass its result as `paging` to put it under a table.
- **`pageOf(total, page, size)`** is the arithmetic, so the query and the links agree: page 0 is the
  first, a page past the end the last, and no rows one empty page (`0 af 0`).
- **Sorting is the server's.** A sortable header is a link to the page in that order; give the one in
  force `dir: "asc" | "desc"` and it carries `aria-sort` and an arrow. With no `sort.label`, the
  footer says "sorteret efter Tilstand, faldende".
- The controls take the small box (D-14), 44px on a phone, where the search takes its own row.

React: `<Table {...sameOptions} />` and `<Pagination />` from `@forspring/ui/react` draw the same
markup. The demo's "Tabel med mange rækker" section is the brand review's PulseSpring checks.

### A chart as an SVG string (D-58)

```ts
import { chartSvg } from "@forspring/ui/chart-svg";
const svg = chartSvg(chart, { theme: "light", width: 800, height: 400, lang: "da" });
```

`chart` is the rich answers `Chart` (line or bar, 1 to 4 series, up to 400 rows). The output is plain SVG for a rasteriser such as
resvg: no script, no CSS variables, no fonts loaded. Load Archivo (TTF or OTF; resvg does not read woff2) into the rasteriser and set
its default font family to `Archivo`. Danish formats by default (`12.345,6`, `17. nov 2026`); `lang: "en"` gives `12,345.6`, `17 Nov 2026`.

### The suite on a product site (D-73)

```ts
import { suiteRow, suiteLlms } from "@forspring/ui/suite";
footer += suiteRow({ lang: "da", current: "dataspring" }); // "En del af Forspring: DataSpring · ..."
llmsTxt += "\n" + suiteLlms({ current: "dataspring" });    // "## The Forspring suite" and each product's line
```

`SUITE` is the list once (brand/marketing.md section 10): the products with a site, in vision.md's order,
each with its address per language and its one line. `suiteRow()` is the footer's row (`.suite-row`, the page's
own product plain text with `aria-current`); `suiteLlms()` is llms.txt's closing section. The module imports
nothing, so a SiteSpring site vendors `dist/suite.js` beside the tokens. A new product's site is one edit here.

### The language switcher (D-88)

```ts
import { langSwitch } from "@forspring/ui/suite";
header += langSwitch({ lang: "da", href: { da: "/", en: "/en/" } }); // "DA" with a globe, opening to Dansk ✓ / English
```

It shows the language the page is in, as state, never the other one as a command; its name is "DA, Sprog: Dansk" /
"EN, Language: English", and it opens (a details element, no script) to every language by its own name, the current one
marked. Its structure is `lang-switch.css` (`@forspring/ui/lang-switch.css`, also inside `components.css`); every look
comes from the site's own `--lang-switch-*` properties (the list is at the file's top), so a customer's site styles
it from its theme with no Forspring colour or font. It is the default, not a requirement: a site may draw its own,
and ui-audit's `lang-switch` rule checks the rule on the rendered page, whatever drew it.

### The sign-in link that knows (D-114)

```ts
import { signInButton, signInAware } from "@forspring/ui/suite";
header += signInButton({ product: "sitespring", lang: "da", signInHref: "https://app.sitespring.app/sign-in", sessionUrl: "https://app.sitespring.app/.well-known/forspring-session" });
footer += signInAware(nonce); // once per page; or serve SIGN_IN_AWARE_SCRIPT as a file of your own
```

The link is static, cacheable HTML: "Log ind" / "Sign in". After load, `signInAware()` asks the product app's session address
(`fetch`, `credentials: "include"`, a 2 second timeout) and, only when the answer is `{"signed_in": true, "href": "https://..."}` with an
https `href` of the same origin as that address, sets the link to "Gå til SiteSpring" / "Go to SiteSpring" (forspring.ai: "Din konto" /
"Your account") and to that `href`. Anything else leaves "Log ind". It reads nothing else of the answer. A strict CSP that allows no
inline script serves `SIGN_IN_AWARE_SCRIPT` as a file, as `CONNECT_SCRIPT`.

### A share image from a page's h1 (D-70)

```ts
import { shareImage } from "@forspring/ui/share-image";
const svg = shareImage({ headline: "Agenter i trin, du kan se", domain: "flowspring.ai", product: "flowspring" });
```

The family's 1200 × 630 share image (`og:image`) as an SVG string, pure (no file, no network): the h1 wrapped
by words onto at most three lines, balanced, never inside a date, price or time ("9. november", "120 kr.", never ending on "&", "og" or "and",
"kl. 19"), and stepped down from 72 to 48 px to fit, the product's lockup and the domain,
light theme only. `size: "1080x1080"` for a square post; `logo: { href, aspect, alt }` (https: or data:image/)
or `name` for a customer's site. The text is drawn with the fonts the renderer has: pass `fontBase` (where the
package's `fonts/` is served) to load them with `@font-face` when rendering in a browser. Render it to PNG at
build time (SiteSpring does, per page). A renderer that reads TrueType but not WOFF2 (resvg) loads
`fonts/archivo-condensed-800.ttf` (static, Archivo Condensed ExtraBold, the advances shareImage() measures) and
`fonts/space-mono.ttf` (D-71).

### Toast, tooltip and icons (D-26)

**A toast** is the message after a POST and its 303: "Ændringerne er gemt." It floats at the bottom of
the window with the tone's icon (a tick, a triangle, an octagon, an i) and, for a screen reader, the
tone's word ("Udført:", "Advarsel:", "Fejl:", "Bemærk:"). A danger toast is `role="alert"`; the rest
are `role="status"` with `aria-live="polite"`.

```ts
import { toast, toastRegion, toastScript } from "@forspring/ui/html";

// POST /o/acme/sites/42 saves, then 303 to /o/acme/sites/42?gemt=1, which draws:
const body = [
  toast({
    lang: "da",
    tone: "success",                                  // "success" | "warning" | "danger" | "info" (default)
    text: "Ændringerne er gemt.",
    dismissHref: "/o/acme/sites/42",                  // this page without the flash parameter
    action: { label: "Fortryd", href: "/o/acme/sites/42/undo" },  // optional, one link
  }),
  page,
  toastScript(nonce),                                 // optional
];
```

- **Dismiss works with no script:** it is a link to `dismissHref`, the page without the flash
  parameter (or the same URL when the flash was a one-time cookie). With `toastScript(nonce)` (or
  `TOAST_SCRIPT` as a file) Dismiss removes the toast at once and puts that URL in the address bar,
  so a reload does not bring it back.
- **Auto-hide is the script's, and narrow:** a success or info toast with no action hides after 8
  seconds, waiting while the pointer or focus is on it. A warning or danger toast never hides itself,
  whatever its markup, and under `prefers-reduced-motion` nothing does.
- **Not a notice.** A notice is part of the page and stays while what it says is true (a form's
  errors, a trial running out). A toast reports what the last request did, and goes. A form's errors
  are never a toast.
- Draw it at the start of `main`: a live region on a page that has just loaded is read in order, not
  announced, so it should come first. Several at once go in `toastRegion({ lang, toasts })`, a region
  named "Beskeder" / "Messages", each toast with its own `id`.

**A tooltip** is a short explanation beside something, for the curious. It is a button and a native
popover: pressing or tapping the button shows it, a press elsewhere or Escape hides it, with no
script. In Chromium, pointing at or focusing the button shows it too (`interestfor`). The button is
described by the text (`aria-describedby`), which is in the DOM throughout, not a `title`.

```ts
import { field, icon, tooltip } from "@forspring/ui/html";

field({
  label: "CVR-nummer",
  name: "cvr",
  hint: "Otte cifre, fx 12345678.",                  // what a person needs: always shown
  help: tooltip({ id: "cvr-tip", label: "Mere om CVR-nummer", trigger: icon("help-circle"), text: "Vi slår firmaets navn og adresse op i CVR-registret." }),
});
```

- **A tooltip never holds the only copy of something a person needs to act.** What a field needs is
  its hint, what a button does is its label, and what went wrong is a notice. Someone who never opens
  the tooltip must still be able to do the task.
- `help` on `field()` puts it beside the label, outside it, so the label names only the field.
- With anchor positioning (Baseline 2026) it opens above its button, or below when there is no room;
  an older browser shows it where it centres a popover.

**Icons:** `icon(name, { label? })` draws one of 59 icons, a subset of [Lucide](https://lucide.dev)
(ISC; its Feather-derived icons MIT) vendored into `src/icons/` with the licence beside it
(`dist/icons/LICENSE`). Inline SVG on a 24 grid, one stroke weight, `currentColor`, 1em of the text it
sits in (`.icon`). Without a label it is `aria-hidden` decoration, and the words beside it carry the
meaning; with one it is `role="img"` with that `aria-label`. Nothing is fetched. A client that draws a few
fixed icons imports them from `@forspring/ui/icons` (`iconChevronLeft`, …) and draws them with
`iconSvg()`, so its bundle carries only those.

```ts
import { button, html, icon, ICON_NAMES, type IconName } from "@forspring/ui/html";

button({ label: "Hent CSV", icon: "download", variant: "ghost" });            // the icon before the label
button({ label: "", icon: "trash", variant: "danger", small: true, ariaLabel: "Slet kunden" });
html`<p>${icon("clock")} Kører hver time</p>`;
```

The names (`IconName`, and `ICON_NAMES` at run time): check, x, alert-triangle, alert-octagon, info,
help-circle, chevron-left, chevron-right, chevron-up, chevron-down, arrow-up, arrow-down, search,
filter, plus, minus, edit, trash, external-link, copy, download, upload, settings, user, users,
log-out, eye, eye-off, clock, calendar, mail, more-horizontal. An unknown name throws. A new icon is
Lucide's own drawing added to `src/icons/lucide.ts` (its header says how), not one drawn here.

React: `<Toast />`, `<ToastRegion />`, `<Tooltip />` and `<Icon name="…" />` from
`@forspring/ui/react` draw the same markup. The demo's "Toast, værktøjstip og ikoner" section shows
one toast per tone, a tooltip beside a field's label (`?open=cvr-tip` opens it), buttons with icons
and every icon with its name.

### Forms and errors: required words, the error summary, the ref (D-30)

When and why are in [docs/usage.md](docs/usage.md) sections 3 and 4; this is the call.

```ts
import { errorSummary, field, notice } from "@forspring/ui/html";

// A submit that failed answers 422 with the form drawn again, the summary first:
errorSummary({ lang: "da", errors: [{ field: "email", message: "Mail: skriv en hel mailadresse." }] }),
field({ lang: "da", label: "Mail", name: "email", type: "email", required: true, value, error: "Skriv en hel mailadresse." }),
field({ lang: "da", label: "Besked", name: "note", control: "textarea", optional: true }),  // or mark the optional ones

// The product's own server failed: the request's short ref (hub D-88) for support.
notice({ lang: "da", tone: "error", title: "Noget gik galt hos os", text: "Prøv igen om lidt.", ref }),
```

- `errorSummary()` is the error notice with a heading ("Ret disse felter" / "Fix these fields", or
  `title`), `role="alert"`, `tabindex="-1"` and `autofocus`, and one link per error to `#<field id>`.
  Nothing when `errors` is empty. React: `<ErrorSummary />`, which focuses itself when it mounts.
- `field()` writes "(påkrævet)" / "(required)" in the label for `required: true` (quiet, but in the
  accessible name) and "(valgfri)" / "(optional)" for `optional: true`; `requiredWord: false` keeps the
  attribute and drops the word, for a form that marks its optional fields instead. `lang` defaults to
  Danish.
- `ref` on `notice()`, `state()`, `refusedPage()` and `accountUnavailablePage()` draws `errorRef()`:
  "Fejlkode: <code>4bf92f35</code>" / "Reference: …" and the hint to quote it, escaped.
- `button({ disabled })` stays for the account's markup (D-5); don't pass it (D-23).

## Tailwind v4 and shadcn

```css
@import "tailwindcss";
@import "@forspring/ui/theme.css";    /* bg-background, text-primary, rounded-card */
@import "@forspring/ui/fonts.css";
@import "@forspring/ui/shadcn.css";   /* a shadcn app: the family's geometry on its components */
```

`theme.css` gives Tailwind the roles (`bg-primary`, `text-muted-foreground`, `border-input`, under
shadcn's own names), the radii, the control heights, the type ladders with their leading, the
fonts and a `dark:` that follows the system and `data-theme`. Set `data-product="<key>"` on `<html>`
for the accent. Don't map the roles again in the app's CSS, and don't keep a palette of its own.

**A shadcn app (D-33)** adds `shadcn.css`. shadcn copies each component's source into the app, so
the geometry used to be whatever the copy said (`h-9`, `rounded-md`, `text-sm`) and drifted per
app. The preset sets it on shadcn's `data-slot` attributes instead, in a layer above Tailwind's
utilities, so the copies stay as shadcn wrote them and still look like the family:

| Slot | Radius | Height | Type |
|---|---|---|---|
| `button` | 3 (`--radius-control`, D-155) | 44, 32 at `data-size="sm"`/`icon-sm`; 44 under 560 px | content body 15 (small 13) |
| `input`, `select-trigger` | 3 (`--radius-control`, D-155) | 44, select's `sm` 32; 44 under 560 px | content body 15 (small 13) |
| `textarea` | 3 (`--radius-control`, D-155) | the app's | content body 15 |
| `card` / `card-title`, `card-description` | 6 | | chrome title 13 / content small 13 |
| `dialog-content`, `alert-dialog-content` / their title, description | 10 | | content h2 21, Archivo Condensed 800 / content small 13 |
| `popover-content`, `dropdown-menu-content`, `select-content`, `tooltip-content` | 6 (tooltip 3) | | chrome body 14 |
| menu and select items | 3 | | chrome body 14 |
| `table`, `table-cell` / `table-head` | | | chrome body 14 / chrome meta 12, Archivo 600 |
| `badge` | pill | 20 | chrome label 11, Archivo 600 |
| `label` | | | chrome body 14 |

Focus is the family's 2px outline in `--ring`. Line heights are the step's leading, and a control's
line box is what its height leaves (D-14). Icon buttons are square at the control's height.

Setting up an app:

- `components.json`: `"cssVariables": true` (the components then read `--primary` and the rest,
  which theme.css provides). `baseColor` does not matter: delete the colour block shadcn's init
  writes into the CSS file, since theme.css defines every role.
- Import order as above. The file declares its layer after Tailwind's four, wherever it is imported.
- In the copied components, **don't edit radii, heights or text sizes**: no `rounded-*`, `h-*` /
  `min-h-*` or `text-*` changed or added on these slots, and no `!` versions. The stock classes can
  stay; the preset wins over them. Colours (by role), spacing on the 4px scale, layout, variants and
  composition are the app's own.
- When a part truly must differ, it is a token or a decision here first, not a class in the app.
- `ui-audit --rich-app` checks it: on every element with one of these slots, its radius,
  min-height and font-size against the table, naming the element (below).

## Code

`@forspring/ui` for the token values, `@forspring/ui/theme` for a customer's theme (below).

```ts
import { themeFor, chart } from "@forspring/ui";
themeFor("dataspring", "dark").primary; // "#2ba7ad"
themeFor("forspring", "light").mark;    // "#14151a", the doll's colour (marks has every product's)
```

## Do not style ui's components from outside (0.58, D-85)

A product's own CSS that styles the inside of a ui component (`.bar-panel ul a { padding }`) or restyles one
(`.corner-menu .bar-panel { padding: 0 }`) moves with the package, not with the product: the next release changes the
component and the product breaks without a line of it changing. `forspring-ui-check overrides` reads the product's
`.css` files and finds them. No browser; ui's class list is read from the package's own `components.css`, and from
`marketing.css` when one of the files read loads it (D-295).

```
pnpm exec forspring-ui-check overrides --report src/            # counts per rule and per file; exit 0
pnpm exec forspring-ui-check overrides [--allow <file>] [--json] src/    # exit 1 on a finding not allowed
```

- `reach-in`: a ui class in a selector's non-last compound (`.bar-panel ul a`, `.toast-dismiss > span`): the rule styles
  something inside a component, whatever it sets.
- `restyle`: the selector's subject carries a ui class and the rule sets more than placement. A product's own class
  composed onto a ui component counts. Placement is margin, inset, `top/right/bottom/left`, `position`, `z-index`,
  `order`, `grid-area`/`grid-row`/`grid-column`, `align-self`/`justify-self`/`place-self`, `flex` and its longhands,
  sizes (with `min-`/`max-`) and `display: none`; a custom property, padding, colour, border, font, `gap` or any other
  `display` is a restyle.
- `important`: any `!important`, one finding per declaration.

Each selector in a list is judged alone; `:is()` and `:where()` count as the compound they sit in, `:not()` and
`:has()` do not; the body's state classes (`has-menu`, `nav-in-bar`) are not components; one finding per selector (a reach-in
that also restyles is a reach-in); CSS nesting is resolved; a `<style>` block in a `.ts`/`.tsx`/`.js`/`.html` file is read. Run it only on
code that loads ui's CSS. For both checks a path that does not exist, or a run that scans no file, exits 64 (it never passes); absolute paths work;
the output ends with `scanned N files`. Fix a finding by asking for a ui option, or moving the rule into ui. An
exception goes in the same `.forspring-ui-allow.json` as org-lists (`{ file, rule, reason, tick }`; the rule is
`reach-in`, `restyle` or `important`; each check ignores the other's entries); an entry without a tick fails the run.
An entry may add `"selector"`: the selector text as a finding prints it (whitespace collapsed). It then covers that
selector in that file and rule only, so a new finding in the same file is still a finding; without it the entry covers
the whole file and rule. A selector entry that matches nothing is reported as unused. org-lists rejects a `selector` on
its own entries. `--report` adds an `allowed` column: how many of each file's findings the allowlist covers (the raw
counts stay).

## Read the tokens, write no colour (0.66, D-96)

A product's CSS that reads a `var(--name)` nothing defines renders nothing (or its fallback), and a colour written by hand stops
following the theme and dark mode. `forspring-ui-check tokens` reads the product's `.css` files and the `<style>` blocks in its
`.ts`/`.tsx`/`.js`/`.html` files and finds both. No browser; ui's own vars are read from the package's CSS.

```
pnpm exec forspring-ui-check tokens --report src/        # counts per rule and per file; exit 0
pnpm exec forspring-ui-check tokens [--allow <file>] [--json] src/    # exit 1 on a finding not allowed
```

- `unknown-var`: a `var(--name)` defined neither in ui's CSS (tokens, theme, components and its parts) nor in any scanned file
  (`--name:` on the left, `@property`, or set from script in a `.ts`/`.js` file: `setProperty("--name")`, `{ "--name": v }`). A
  fallback does not excuse it: `var(--x, 4px)` with no `--x` is a typo the fallback hides, and the finding says it has one.
  One finding per file and name.
- `raw-colour`: a hex, `rgb()`/`hsl()`/`hwb()`/`oklch()`/`oklab()`/`lab()`/`lch()` with a number in it, `color()`, or (on a
  colour property) a named colour, on an ordinary property. Not a finding: a custom property's value (that is the theme), the
  keywords (`transparent`, `currentColor`, `inherit`, ...), anything inside `url()`, and colours built from `var()`s only
  (`rgb(var(--x) / 50%)`, `color-mix(in srgb, var(--a) 20%, var(--b))`). One finding per file, selector and property.

Scan the product's own sources only, never a folder holding a build-time copy of ui's CSS, and name its UI folders: a test server or fixture page under `src/` is scanned too (AppSpring's `renderer/test/html-app-server.ts` was one finding). `@keyframes`, `@font-face`, inline
`style=""` and CSS-in-JS objects are not read. Exceptions go in the same `.forspring-ui-allow.json` as org-lists and overrides
(`{ file, rule, reason, tick }`, rule `unknown-var` or `raw-colour`; the optional `selector` is the var name for `unknown-var`
and the rule's selector for `raw-colour`; each check ignores the other's entries); an entry without a tick fails the run.

## A customer's theme

AppSpring's customers wear their own brand on their own surfaces: hosted apps, forms, the e-sign
portal and emails (hub D-103 item 4). Forspring's chrome, the bar and the console, never changes. A
theme is a checked file in the app's bundle (hub D-117): an agent may draft it from the customer's
site or brand guide, `validateTheme()` checks it at compile time, and promoting it in AppSpring is
the person's approval. Values only, never geometry (D-34).

```json
{
  "$schema": "node_modules/@forspring/ui/schema/customer-theme.schema.json",
  "level": "brand",
  "brand": {
    "accent": { "light": "#0f5132" },
    "tint": { "light": "#e7efe9" },
    "logo": { "light": "https://acme.example/logo.svg", "alt": "Acme" }
  }
}
```

- **level**: `default` (Forspring's look, no brand block), `brand` (any of accent, tint, charts,
  states, plus a logo) or
  `guideline` (Brand plus an approved font and a radius and a density preset; accepted by the schema,
  refused by `validateTheme()` until it ships, hub D-117).
- **accent**: buttons, links, the focus ring and the doll. **tint**: the soft surface (table heads,
  hover rows, quiet sections); the page is the same hue a step lighter in light and darker in dark,
  the family's own step from soft to page. **logo**: an `https:` URL, a `data:image/` URL or a
  path in the bundle (relative, or from its root: `/assets/logo.svg`), and its `alt`. A colour is `#rrggbb` or a DTCG `srgb` colour value.
- **charts** (D-45): `chart-1` onward, up to eight, each a colour or `{ light, dark }`; `chart-N-tint`
  is derived (the slot at 0.2 on the card, D-37). **states** (D-45): the app's own state keys (an enum
  or lifecycle value, `^[a-z][a-z0-9_]{0,39}$`, up to 24) to a colour, for chips, bars and calendar
  blocks. `customerTheme()` writes `--state-<key>`, `--state-<key>-foreground` (the label that passed)
  and `--state-<key>-soft` (the hue at the notice shares on the card) per theme, and returns them in
  `t.states`. An app palette needs no accent: what it does not set stays Forspring's look.
- **dark** is optional for every colour: without it, a dark value is derived (the nearest
  to the light one that passes in dark), checked, and reported as a warning carrying the value, so
  the file can pin it.
- The JSON Schema is `@forspring/ui/schema/customer-theme.schema.json`; it checks the shape only.
- **Preview a theme** at https://ui.appspring.app/theme-preview (D-62, D-64): load or paste the file, and the
  page runs `validateTheme()` (every error and warning, with the suggested value) and puts it on the
  family's own screens with `customerTheme()`, light and dark, in the browser; nothing is sent. The
  address carries the file (`#theme=<base64url JSON>`), so an agent can hand a person a preview. The
  same page is `dist/demo/theme-preview.html` under `pnpm demo`.

```ts
import { customerTheme, validateTheme } from "@forspring/ui/theme";

const v = validateTheme(file, { product: "appspring" }); // { ok, errors, warnings }
// errors: [{ path: "brand.accent.light", code: "theme.accent.contrast", message, fix: "#636363" }]

const t = customerTheme(file, { selector: '[data-theme-org="acme"]' }); // throws ThemeRefused when invalid
t.roles.light.primary; // every role per theme, the family's values with the customer's in place
t.css;                 // custom properties under the selector; "" at the Default level
t.logo;                // { light, dark, alt } or null
t.states;              // { <key>: { light: { hue, foreground, soft }, dark: {…} } }
```

`t.css` for the file above:

```css
/* A customer's theme (@forspring/ui customerTheme, ui D-34): values on the roles, never geometry. */
[data-theme-org="acme"] {
  --primary: light-dark(#0f5132, #5f9c78);
  --primary-foreground: light-dark(#ffffff, #111215);
  --ring: light-dark(#0f5132, #5f9c78);
  --mark: light-dark(#0f5132, #5f9c78);
  --background: light-dark(#f1f9f3, #0e1410);
  --muted: light-dark(#e7efe9, #1e2420);
  --table-head: light-dark(#e7efe9, #1e2420);
  --table-hover: light-dark(#e7efe9, #1e2420);
  --secondary: light-dark(#e7efe9, #1e2420);
  --accent: light-dark(#e7efe9, #1e2420);
  --_link: color-mix(in srgb, var(--primary) 70%, var(--foreground));
  --_hover: color-mix(in srgb, var(--primary) 80%, var(--foreground));
  --_strip-wash: color-mix(in srgb, var(--card) 20%, var(--strip-warn));
  --_shadow: color-mix(in srgb, var(--foreground) 25%, transparent);
}
```

Put it after `tokens.css`, on the element that holds the customer's surface, not on the one with
`data-product`. The last four lines are the component layer's own shades, declared again because
a custom property resolves its `var()`s where it is declared.

Refusals are accessibility and safety; taste only warns (D-45: the platform owns what must be true,
the author owns what is seen). Every code is stable; a colour refusal's `fix` is the nearest value at
the same hue that passes every rule there (lightness and chroma stepped, as D-20 did for DataSpring's
teal).

| Code | When | fix |
|---|---|---|
| `theme.schema` | Not JSON, an unknown key, a missing key, a wrong type or enum | |
| `theme.color.format` | A colour that is not `#rrggbb` or an opaque DTCG `srgb` value | |
| `theme.level.mismatch` | Default with a brand block, Brand or Guideline without one, a guideline block below Guideline | the level |
| `theme.accent.contrast` | The accent under 4.5:1 on background, card or muted (tinted), in either theme | a colour |
| `theme.accent.label_contrast` | Neither the family's label nor the ink reaches 4.5:1 on the filled accent | a colour |
| `theme.tint.text_contrast` | A text role (foreground, body, muted, status) under 4.5:1 on the tinted page or soft surface | a colour |
| `theme.tint.mark_contrast` | A signal mark under 3:1 on the tinted page or soft surface | a colour |
| `theme.tint.page_delineation` | The page the tint makes sits less than 0.025 (light) or 0.035 (dark) OKLab L under the card, so panes stop reading as panes (D-54, D-147) | a colour |
| `theme.logo.alt_missing` | A logo with no `alt`, or a blank one | |
| `theme.logo.unsafe_url` | A logo that is not `https:`, `data:image/` or a bundle path (no `..`, no `//`) | |
| `theme.guideline.unavailable` | The Guideline level, or a guideline block: not available yet (hub D-117) | `brand` |
| `theme.state.mark_contrast` | A state colour under 3:1 on background, card or muted (tinted), in either theme | a colour |
| `theme.state.label_contrast` | Neither label reaches 4.5:1 on the filled state colour | a colour |
| `theme.chart.mark_contrast` | A chart slot under 3:1 on the page or the card | a colour |

Warnings never refuse:

- `theme.accent.dark_derived`, `theme.tint.dark_derived`, `theme.state.dark_derived` and
  `theme.chart.dark_derived`: a derived dark value, carried in `fix`.
- `theme.accent.product_close`: with `product`, an accent within 10 of that product's own, so the
  customer's views could read as the product's chrome.
- `theme.accent.status_clash`: the accent within 10 (OKLab x100) of success, warning, danger or a
  signal colour, with a colour in `fix`. It was a refusal until D-45.
- `theme.state.status_clash`: a state within 10 of success, warning or danger; fine when it means
  that.
- `theme.state.close` and `theme.chart.close`: two states, or two neighbouring chart slots, that may
  read as one, in normal vision or under simulated colour-vision deficiency.
- `theme.accent.tint_fix`, `theme.state.tint_fix` and `theme.chart.tint_fix`: a colour with no problem on the
  file's tint that the tint's suggested fix would move under its floor (no tint at that hue keeps it), with a
  colour in `fix` that passes on both, so taking every suggested fix gives an accepted theme.

A state's soft fill has no check: at the notice shares the ink keeps 4.5:1 on it for every hue.

## Run the audit in CI

**Run every `ui-audit`, and every `--crawl`, through your host's heavy-job wrapper (a slot that keeps the machine from being overloaded).** Each page opens Chromium pages at two widths and two themes, and a crawl opens many. `--crawl` visits two pages at a time (`--crawl-parallel <n>`, 1 to 4); with `--cookie-env` it visits one.

`ui-audit` opens each page in Chromium at 1280 and 380 px wide, in light and dark, and checks it
against the tokens: contrast, type sizes and families, radii, spacing on the 4 px grid, colours,
touch targets, axe-core, third-party requests and the script budget (rules and severities: D-8).
Three basics (D-42) are errors: `control-text-centre` (a control's words, cap top to baseline, more
than 1px further from one edge than the other), `off-scale` (the room between two siblings no step of
the space scale) and `clip` (words cut by their box, out of the box they are written in, anything
past the window's sides, or a scroller with more below and no cue). Four layout rules (D-41) warn: `control-gap` (two controls under 8px apart,
in any containers), `stack-rhythm` (a stack's
gaps neither equal nor rhythm tokens), `popover-anchor` (the audit opens every menu and popover and
finds one away from its trigger or past the window) and `surface-distinct` (a pane that does not read
apart from the ground behind it). With every menu open, `menu-row-inset` (D-76) is an error: a row or control
across a menu (half its width or more) off the inset the menu's other rows share, by more than 1px.
A probe of your own can call `probePopovers(page, layoutScale(rhythm))`

**New in 0.127.0 (D-284, D-286 to D-289):** corrected logo files, and the design book is ready for readers outside the company. No new audit rule. **One thing to do when you bump:** `logo.svg` and `logo-1200x300.png` now carry the whole clear space, a quarter of the figure's height on every side, so the same CSS height draws a figure that is 9 % smaller. Multiply a height you set for either file by 1.1 to keep its size (40 px becomes 44; an e-mail's 240 x 60 becomes 264 x 66), and take away any space you added around the logo yourself. Where you set no height for `logo.svg`, nothing changes. `favicon.svg`, `favicon-16.png` and `favicon-32.png` show the whole figure: the jaw was cut off for every product. If you keep your own copy of a tab icon, copy it again. `logo-1200x300.png` has the logo at its left edge, so it starts where an e-mail's text starts; where the logo is centred, use `logo.svg`. Unchanged, byte for byte: `mark.svg`, `apple-touch-icon-180.png`, `icon-512.png`, the manifest and the bar. A state has one tone on a page, taken from its tag, and its word always stands there (page 03 of the book). The design book has a page for a wrong address, a description and a share image for each page, and one zip with every logo, font and token of its own commit. Share images: the logo starts under the headline. `pnpm publish:demo` leaves out the design book and the old brand guide. In this repo the browser check runs in parallel parts and keeps its name.

**New in 0.126.0 (D-267 to D-283, D-285):** seven new audit rules, all errors, so a product may see new findings when it bumps. `table-header-cells`: every column of a table has a heading. `short-value-wraps`: a date, a time or a number with its unit stays on one line in a cell or a list row. `row-overlap`: in a row, one text does not lie on another. `card-padding-even`: the text in a card has the same space above and below. `one-current`: one item of a menu is marked as the page. `bar-word-cut`: a word in the bar or in a tab strip is not cut. `ghost-filled`: a ghost button is not filled. `stacked-touch` now also reads the first box of `main` against the bar above it. What a product sees without doing anything: in barecn mode only the main button is filled, and a button that names a variant wears it; a notice's icon stands beside its text at every width; on a phone the brand word is shown whole or only the mark is; dates in cells and lists do not break; the last child of a card adds no bottom margin. New to use: fit mode for a page that fills the window (`data-fit`, `.fit-fill`, `.fit-scroll`), a compact page header (`pageHeader({ compact })`), and `springChat()`, the chat panel as server markup. Fixed: a build that lowers `light-dark()` for older browsers lost every colour. `forspring-ui-before-done` no longer counts an old build as a pass. The logo files and favicons are unchanged here; corrected ones come in the next version.

**New in 0.117.0 (epic doz, D-238):** `@forspring/ui/blocks`: the first two AppSpring blocks, `AppShell` and `PageHeader`, on shadcn parts and the kit theme (React; `dist/blocks/`).

**New in 0.118.0 (tick fvm, t5r):** the cascade layers are declared in one statement, in `shadcn.css`, `components.css` and `google-button.css`, with the kit's layers last, so a page that loads the theme after `components.css` no longer lets shadcn's base `text-wrap` on `p` outrank the kit's own; and `shadcn-theme.css` gives Basecoat's `.alert` the `data-variant="success"` and `"warning"` tones of the kit notice.

**New in 0.116.0 (tick fvm, epic doz):** `css/shadcn-theme.css` gives Basecoat/barecn `.btn` the two tones the kit button has (`data-variant="success"` and `"warning"`, filled, label in the primary-foreground role), an 8 px gap at every size (was 6 px), and `data-variant="destructive"` in the kit danger colours (the old tint named no token). CSS only.

**New in the next release (D-217; the version is set at release):** `control-radius` also reports a control drawn as a pill (a corner of half its height or more, and above the 3 px token, or 999px), alone or with others: use `var(--radius-control)` (3 px); a pill is for `.tag`, `.badge` and avatars. A button-drawn switch or radio (`role="switch"`, `role="radio"`) is round by design and is not reported. A product with pill buttons may see new errors on bumping.
**New in 0.113.0 (D-236):** with an org switcher the one-row bar becomes two rows on a phone, so the brand and the org name are no longer clipped at 390 px (the bar is 113 px tall there, was 65). Products that carry their own override for this (SiteSpring's `.bar-one-row`) can drop it when they bump. The kit's visual baselines for the phone bar and the open dialog at 380 moved with it.

**New in 0.115.0 (epic doz):** `css/shadcn-theme.css` (also `dist/shadcn-theme.css`): one theme for shadcn/ui and Basecoat/barecn. CSS only.

**New in 0.114.0 (D-237):** footer links and `.back` get a 44 px touch area on a phone (a hit area, the look is unchanged). CSS only.

**New in 0.112.0 (D-233, D-235):** a notice keeps the gap to what is above it and takes its container's width, and the audit rule `notice-touch` (always an error) finds a notice that touches the block above it. The form dialog is `min(45rem, 92vw)` wide and at most 90 % of the viewport tall, with a scrolling body and sticky actions; on a phone it is full width at the bottom edge. A dialog's text area keeps the kit minimum and grows to six lines, then scrolls, and `.field-row` puts fields side by side. The audit rule `dialog-fit` (always an error) checks that a dialog fits its viewport. The kit's visual baselines for notices, signals, the error state and the open dialog moved with these changes.

**New in 0.111.0 (D-167, D-210, D-211, D-232, D-234):** Mexican Spanish (es-MX) joins the kit's phrase tables: a product that passes the language `es` gets the same texts in Spanish with "tú", and no organisation gets Spanish by default. `errorState()` is the one error component: what happened, a "Detaljer" fold with the trace id, and a retry only when it is safe to retry. Three site-profile audit rules, `section-rhythm`, `section-grounds` and `one-dark-surface`, and two marketing rules, `canvas-motion` and `reduced-motion` (both only with `--profile site --marketing`), join the rules that `--profile help` lists. `face-by-role` no longer flags a measure quoted in a table cell. The brand guide's grids and the one-page sheet's chip are fixed, and the ui repo runs its own before-done check in observe mode until 2026-12-21. For product leads: the waiver hand-off docs, one per repo, are in `docs/handoff/`; the calibration of the audit on our own pages is in `docs/calibration-yne.md`.

**New in 0.110.0 (D-158, D-162, D-163, D-164, D-166, D-171, D-173; kit parts D-154, D-165, D-169, D-170, D-183):** `ui-audit` finds more, and every basics rule below is an error by default (D-157), so a product that bumps may see new errors. What each finds and what the product does: `card-flat` (D-158): remove `box-shadow` and gradient fills from cards in flow; shadow only on what floats, `--shadow-overlay`. `text-wrap` (D-162): headings take `text-wrap: balance`, running text `pretty` or `balance`; the kit sets both, so only your own CSS that says `wrap`, or a page without the kit, trips it. `oversized-h1` (D-163): an h1 over 72 px, over 45% of the window height, or over 90 characters at 40 px or more; make it smaller or shorter. `gradient-text` (D-163): no `background-clip: text` over a gradient; use one plain colour. `bounce-easing` (D-163): no cubic-bezier or `linear()` easing that overshoots 0 to 1 on an animation or transition; use an ease. `tight-leading` (D-163): body text of two lines or more takes a line height of at least 1.3 times its size. `skipped-heading` (D-163): no jump of more than one heading level and no first heading below h2. With `--profile site` (D-164, for a SiteSpring site; combine with `--marketing`): `icon-tile-stack` (no rounded icon tile above the heading in three or more cards) and `kicker-above-heading` (no small tracked label above the heading in two sections or more; one hero eyebrow is fine). `product-name` (D-173): write Forspring, Spring, SiteSpring, DataSpring, AppSpring, PulseSpring, FlowSpring and BrainSpring exactly so, never "Sitespring" or "Data Spring" in visible text. `chrome-tone` (D-173): no exclamation mark and no emoji in a button, link, tab, table head, label, notice, toast, dialog title or empty state; a customer's own words take `data-user-content`. Two relaxations: the org list's choice rows (`.org-picker-row`) are not controls for `control-height` or `control-gap` (D-166), and a radio group like the segmented control is no longer read by `looks-like-control` (D-171). A false alarm takes a named waiver `{ rule, page, selector, reason, owner, tick }` with a reason of 20 characters or more that says what the rule misreads; an audit entry (one with `page`) that lacks a selector, a reason, an owner or a tick is refused and the run prints why; an entry with `file` instead of `page` belongs to forspring-ui-check and the audit leaves it alone. SiteSpring: remove the five control-height waivers for the org picker rows (fixed by D-166). Kit parts: `multiCombobox()` (D-154), React `Menu` and `Tabs` with their classes (D-165), `ActionButton`, `LinkButton` and `asChild` (D-169), `ActionDialog` (D-170), and the dialog and sheet backdrop proven to cover the viewport, with the dark dim now visible (D-183). Run it on each page with its own `--product`; see "Before you call a page done" in docs/usage.md.
**New in 0.110.0 (D-154 to D-231):** the audit grows and a product's `audit:ui` may turn red on the first bump, because the new rules are stricter and the basics are errors. New always-error basics: `card-flat`, `text-wrap` (headings balance, running text pretty), `focus-ring`, `accent-heading`, `vague-link-text`, `status-needs-word`, `doll-min-size`, `one-lockup`, `alt-says-nothing`, `stretched-image`, `skip-link`, `content-width`, `one-h1`, `product-name`, `chrome-tone`, `ladder-role`, plus `block-gap`, `face-by-role`, `row-control-baseline`; a control drawn as a pill is a `control-radius` finding. The site profile (`ui-audit --profile site`, `--marketing`) adds `page-head`, `asset-format`, `one-cta`, `head-unique`, `suite-row`, `signin-link`, `heading-colour`, `marketing-motion`, `marketing-type` and `one-language`; `--profile help` lists them all. A false alarm gets a named waiver with an expiry (`.forspring-ui-allow.json`, `forspring-ui-check waivers`). New for apps: `multiCombobox()` and `ControlledMultiCombobox`, React `Menu`, `Tabs`, `ActionButton`, `LinkButton`, `ActionDialog`, a single-choice `Select` listbox, and the bin `forspring-ui-before-done` (note, run, settings; observe mode first, then block mode from observeUntil, D-190, D-231). The migration note for product leads is in the release message; the React export names are a recorded list (D-206).

**New in 0.109.0 (D-155, D-156, D-157):** one control radius and one control height. `--radius-control` is 3 px and every control takes it: buttons, fields, selects, textareas, the segmented control, pressable chips and Google's button, which is now 44 px tall like the controls beside it; `--radius-input` drops from 8 to 3 px (`--radius-button` and `--radius-input` are deprecated aliases for one release), and the product tile keeps 8 px as `--radius-tile`. `ui-audit` gets `control-radius` and `control-height`, and its basics findings are now errors by default: no flag turns them into warnings or drops a rule; a false alarm gets a waiver (a named entry in `.forspring-ui-allow.json` with a real reason, owner and tick), every run prints the waivers it applied and one headline `errors E, warnings W, for review R, waived V`, and the red-line report lists every finding, not only alignment. A product that bumps may see new errors: fix them or waive them with a reason.
**New in 0.108.3 (D-153):** the ai-slop lint (`ui-audit`, `findSlop`) also finds a sentence that ends on a contrast after a comma in the forms ", ikke som ..." and ", not as ..." with a longer tail, and a block that ends without a full stop (a slide line). The rules are the same two ids, `x-ikke-y` and `x-not-y`. A page that was clean may now get a warning there; nothing else changes.
**New in 0.108.2 (D-151):** no change in what a page looks like or does. The button script (`BUTTON_SCRIPT`) is now written as typed TypeScript in `src/scripts/button.ts` and compiled to the same code (same syntax tree; the text differs only in layout and a leading `"use strict"`). Nothing to change in a product that upgrades.
**New in 0.108.1:** no change in what a page looks like or does; the code is now formatted and linted (biome) and checked for dead code (knip) in ui-ci (D-150), and unused exports and types that no one imported are no longer exported. Nothing to change in a product that upgrades.
from `@forspring/ui/audit` after it opens a state.
**New in 0.108.0 (D-148):** the approval page's kit parts (partner review, eight points). `approval()` takes `details` (the technical ids in a closed "Tekniske detaljer" fold), `changes: { groups: [{ label, items: [{ line, name? }] }] }` ("Nyt 3", "Ændret 3", one sentence per change drawn alone, `name` only a sort key; the flat `items` stays the simple case) and `outcome.label` plus `outcome.undo` ("Live nu" with "Fortryd" as a POST form, `until` the window in the page's words). `segmented()` is a radio group drawn as a segmented control, no script, 44 px segments. `revisions()` is a generic history: the version in production tagged "I drift nu", the others with "Gå tilbage hertil" as a POST form. `button({ describedBy })` sets `aria-describedby`. React: `<Segmented />`, `<Revisions />`. The demo page: `pages/approval.{da,en}.html`. docs/usage.md, Agent patterns.
**New in 0.107.6 (D-147):** `validateTheme` holds the card a visible step off the page in dark too. `theme.tint.page_delineation` was light only; a dark tint whose page closed on the card (a near-grey `#1d1d1d`, or any hue at lightness 0.22 and over) passed. It now needs at least 0.025 (light) and 0.035 (dark) OKLab L of card over page, and the refusal names the nearest tint that passes. A tint that passed before in dark may be refused now; check stored themes with `validateTheme`.
**New in 0.107.5 (D-144):** the look rules block on what the platform draws and advise on what an author chose. `ui-audit`'s `hit-area` and `looks-like-control` are errors, with or without `--basics-error`, on a platform-drawn element: one inside the kit's own bar, sheet, dialog, help panel or notice (`header.bar`, `.bar-inner`, `.sheet`, `.dialog`, `.help-panel`, `.notice`), under any `data-platform-*` attribute, or carrying only the kit's own classes (a `.ghost.small` button with a style override); `bar-overlap` and `bar-one-look` stay always errors. An author's own element (a raw class of its own, in `main`) stays a warning, an error with `--basics-error`. Findings on a platform part carry `platform: true` in the JSON; `BasicsFinding.platform` in `@forspring/ui/basics-measures`. Read from computed boxes, styles and the kit's class names only. New basic `one-sided-border` (`oneSidedBorder`): no accent bar. A box with a border on one side only, 2 px or wider in any colour or coloured at any width, is an error on a platform-drawn part and a warning on an author's element (an error with `--basics-error`); a 1 px neutral line, a tab or nav underline, table rules and `hr` are fine.
**New in 0.107.4 (D-143):** "Mine opgaver" in the bar and the pieces of its list page. `bar({ tasks: { count, href, label?, current? } })` (and `shell()`, the React `Bar`) draws the checklist icon (`clipboard-list`, already in the set) right before the help button, a bar item with the one look (D-142), the icon alone at every width, 44 px on a phone. A `.badge` on its corner shows the count to 99, "99+" above, nothing at 0; the link's name is "Mine opgaver, 6" / "My tasks, 6" (`label` for Spanish or another word). `taskRow({ lang, id, title, source, kind?, due?, high?, flags?, by?, detailHref?, approve?, reject?, menu? })` is one task as a `list()` row: tags for kind and source, the due text (`state: "today"` bold with a clock, `"overdue"` bold in the danger colour with a triangle), who asked with "Se detaljer", and for an approval Godkend and Afvis as POST forms (the person's own click; the product checks the session). `chipFilter({ lang, label, items })` is a labelled row of filter chips with counts. The warning notice is filled amber now (the strip's amber with its ink: 4.7:1 light, 8.2:1 dark). No new icon. docs/usage.md, Tasks.
**New in 0.107.3 (D-142):** one look for every bar item. In `.bar-inner` the switchers, the person, the help button and any ghost, icon-only or bare button (or anything with `.bar-item`) have no border and no fill at rest, a muted wash on hover, a 32 px box (44 px square on a phone); the avatar keeps its disc. `button({ bar: true, icon, label: "", ariaLabel })` is the bar item for `controls` (class `bar-item`); `button({ pageMenu: true, ... })` is a page header's "..." (the row menu's borderless look, class `page-menu`). In a one-row bar the app name gives way last, cut with an ellipsis, and every other item keeps its width. Two new `ui-audit` basics that are always errors: `bar-overlap` (a bar item's box overlaps another's, its text runs under another item, or it runs past the window) and `bar-one-look` (the bar's buttons mix bordered and borderless), read from computed boxes and styles only. ui draws no divider in the bar.
**New in 0.107.2 (D-141):** the bar is one row on a phone by default (560 px and under; opt out with `oneRow: false`, and a bar with `controls` keeps wrapping): the product switcher and the help button are their icon alone there, 44 px squares, the word their accessible name. An app's bar with wordmark, products, help and person fits 320 px in English and Danish.

**New in 0.107.1 (D-140):** `@forspring/ui/slop` flags the Danish misspellings "gældet" and "galdt" (`gaeldet-stavefejl`; write "har gjaldt").

**New in 0.107 (D-139):** the kit parts of a phone header. `button({ icon, label: "", ariaLabel, bare: true })` is a bare icon control (class `bare`): no border and no fill at rest, a wash on hover and pressed, the focus ring, a 32 px square with a 44 px tap area on a phone, the glyph at the h3 size; the new `menu` icon is its usual glyph. `orgBadge(name, logo?)` is an org's mark that is not a control (class `org-mark`): a muted circle, no border, no button radius. A new `ui-audit` basic, `looks-like-control` (`looksLikeControl` in `@forspring/ui/basics-measures`): a box that is no control but has a hairline on all four sides and the button's radius, 48 px tall and 12 em wide at most; warning, error with `--basics-error`. ui draws no divider between a bar and its corner: that hairline is the shell's own. The phone filter's pieces: `sheet()` and `.sheet` (a bottom sheet on a phone, a centred dialog above), `.filter-groups`, `.filter-group`, `.filter-group-label` (label above chips), `.chip-row` (one scrolling row), `.badge` (a count pill). `.row-menu` has no border at any width.
**New in 0.106 (D-138):** the touch floor is met by the hit area, not the drawn box. At 560 px and under (and on a coarse pointer) the small, ghost and icon-only buttons, the chip, `.switch`, `.tooltip-trigger` and Google's button keep the box they are drawn with (32 px for the small ones) and take the tap through an invisible `::after` of at least 44 x 44 px, as `.tag-remove` already did; default-size buttons, fields and the bar's controls still grow to 44 px. `button({ icon: "more-horizontal", label: "", ariaLabel, variant: "ghost", small: true, rowMenu: true })` is a row's folded-actions "..." (class `row-menu`): no border on a phone. A new `ui-audit` basic, `hit-area` (`hitArea` in `@forspring/ui/basics-measures`): at 560 px and under or on a coarse pointer a control's hit area, found with `elementFromPoint` 18 px from its centre, is at least 44 x 44 px; warning, error with `--basics-error`.
**New in 0.104 (D-136):** the suite's help button. `bar({ help })` (and `shell()`, the React `Bar`) draws "Hjælp" / "Help" / "Ayuda" right before the person's avatar; `help(o)` draws it alone. It opens a modal panel, "Hvad skete der?": one required text field, the context it sends as read-only rows (product, page, org, time, browser, app version), a screenshot box only when the product passes `capture()` (off by default, with a note that it can show data on the page), Send, the confirmation, an inline error with the server's note that keeps the text and offers a retry, and "Mine sager" (loading, the list with each case's status in words and support's answer once sent, empty, failed) fed by `list()`. `helpScript(nonce)` (or `HELP_SCRIPT`) wires it; the product calls `forspringHelp.configure({ submit, list, capture })` from its own script, before or after it (the React `Help` and `Bar` take them as props). The shapes are the helpdesk intake's: `submit(body)` gets its HelpBody (`kind`, a `submission_id` reused on a retry, `text`, `language`, `page_url`, `app_version`, a short `browser` label, never the User-Agent; no org or person: the server takes them from the session) and returns its result; `list()` returns its cases (`HELP_CASE_STATUSES`). ui posts nothing and draws no screenshot itself. Its words are Danish, English and Spanish (`HelpLang`); in a one-row bar at phone width the button is its icon alone, a 44 px square. docs/usage.md, Overlays.
**New in 0.103 (D-135):** three `ui-audit` basics on a row's actions (a table row or a list row), from a task table whose rows were all as tall as their full-size buttons: `row-action-size` (a control beside the row's text is at most the text's height plus what ui's small button, 32 px, adds to one line, 44 px at 560 px and under; and its centre sits on the row's first text line or the middle of its text, never stuck to the cell's top: use the small button in rows), `orphan-glyph` (a link's arrow or chevron, a glyph element or an `::after` like `a.go`'s, beside words that wrap or dropped onto a line of its own: keep link and glyph on one line), `button-gap` (the controls of one row's action group are the actions gap, 8 px, apart). Warnings, errors with `--basics-error`; in the page and its frames; `rowActionSize`, `orphanGlyph` and `buttonGap` in `@forspring/ui/basics-measures`. In a table cell `.actions` stays on one line and a button's label does not wrap (the table scrolls in its frame).
**New in 0.102 (D-134):** running text has a measure. A token, `--layout-measure` (448 px, `layout.measure` in `tokens.js`): about 65 characters of 15 px body text. A paragraph sets at most that wide with no class (a 760 px `main` set about 110 characters a line), and wraps with `text-wrap: pretty`, so no lone word ends it; `.prose` holds a block of running text (lists, quotes, a description list, a rendered document) to the same measure. `ui-audit`'s `measure`: a paragraph, list item, description or quote of two lines or more that sets over 80 characters on a line, read from the rendered lines (not controls, labels, code, table cells or a nav); one finding per block with its longest line's count. Warning, error with `--basics-error`; in the page and its frames; `measure(root)` in `@forspring/ui/basics-measures`.
**New in 0.101 (D-133):** `@forspring/ui/slop` takes five Danish stock phrases from SiteSpring's website check: `dette-kunne` (a sentence that opens "Dette kunne", not "Dette kunne vi/jeg/de/ikke ..."), `styrke-position` ("styrke sin/deres position"), `paalidelig-partner`, `effektiv-fyld` ("øge sin effektivitet", "effektive løsninger/processer", "præcise og effektive"; a figure or a task keeps "effektiv" quiet) and `chatbot-anbefaling` ("gennem/via/implementere en chatbot"; a fact about a chatbot stays quiet). `collectSlopBlocks` now leaves out the text of a statically hidden descendant (`[hidden]`, `aria-hidden="true"`, inline `display:none`) in loose and listed blocks alike.
**New in 0.100 (D-132):** two phone-width options, so a product drops its own reach-ins (the account's, tick rsz): `bar({ oneRow: true })` (and `shell()`) keeps the bar on one row at 560 px and under: the brand and the avatar keep their width, the org switcher gives way and cuts its name with an ellipsis (class `bar-one-row` on the header); `list(items, { stack: true })` puts each row's action on a line of its own under the text at 560 px and under (class `list-stack`). The defaults are unchanged. A tag in a list row's name now wraps inside the row's text instead of running on under the action at 380 px (tick olx; its corners are 10 px, so one line is still the pill); a tag anywhere else stays one line.
**New in 0.99 (D-131):** the brand guide has a one-page summary: the mark, the colours, the type and the voice on one A4 sheet, drawn from the same sources as the guide (`dist/demo/brand/one-page.html`, built by `demo/brand-onepage.ts`). `pnpm publish:demo` prints it with the package's fonts to `forspring-brand.pdf` (`scripts/brand-pdf.ts`), beside the guide on both hosts and in the brand pack; the guide's Downloads link it. A browser test prints it and holds it to exactly one page with nothing past the sheet.
**New in 0.98 (D-130):** `ui-audit`'s `radius-consistency`, on box surfaces (cards, panes, panels, menus, notices, list and table wrappers: a fill of their own, a border or a shadow; not controls, tags, chips, avatars or images): a radius declared as a literal (`12px`, `0.5rem`, even `6px`) rather than a `--radius-*` token, read from the declaration in force in the style sheets and style attributes; and two surfaces side by side (siblings, or neighbours in one row or column within 48 px) whose radii differ, reported once per pair with the token both should use. A surface nested in another is not compared with it. Warning, error with `--basics-error`; in the page and its frames; `radiusConsistency(root)` in `@forspring/ui/basics-measures`.
**New in 0.97 (D-129):** `ui-audit`'s `ai-slop` also reads loose text: an element that is not a text tag (a div, a span, a section) but has its own visible text is a block (`<div>Intro <p>Para</p></div>` gives "Intro" and "Para"; a `strong`, `em`, `a` and the like are transparent and belong to their parent, a `span` is not). `@forspring/ui/slop` exports the one definition so SiteSpring keeps no copy: `collectSlopBlocks(config)` (self-contained, runs in a browser or any DOM), `SLOP_BLOCK_CONFIG` (`{ block, skip, transparent }`), `SLOP_TRANSPARENT_SELECTOR`, and the type `SlopBlock`; `collectSlopBlocks` uses the element tree and attributes only (hidden is `[hidden]`, `aria-hidden`, inline `display:none`; plus `checkVisibility` when the DOM has layout and `layoutHidden: true` is set, as ui-audit does), so a DOM without layout such as linkedom gives the same blocks as a browser; `SLOP_SKIP_SELECTOR` now also skips svg, math, select, option, textarea, head and `data-slop-ok`.
**New in 0.96 (D-128):** `ui-audit`'s `ai-slop` reads copy that sits directly in an element with a table role: `[role=cell]`, `[role=gridcell]`, `[role=rowheader]`, `[role=columnheader]` count as blocks like `td` and `th` (a comparison row built of spans was never read). `@forspring/ui/slop` exports the two selectors the audit reads with, `SLOP_BLOCK_SELECTOR` and `SLOP_SKIP_SELECTOR`, so SiteSpring imports them instead of copying them.
**New in 0.95.3 (D-127):** `isnt-just` and `not-x-but-y` read a contrast across a full stop only when the second sentence opens "It's" or "This is" and is not "It's worth/important" or another "not" sentence: "This is not just another dashboard. That's the power of automation." is one `isnt-just` hit, no longer a `not-x-but-y` one. "It's not just a tool. It's a platform." is still `not-x-but-y`; comma, dash, colon and semicolon hinges are unchanged.
**New in 0.95.2 (D-122):** `validateTheme`'s suggested fixes converge also when no tint at the hue both passes and keeps another colour passing: a colour with no problem on the file's tint that the tint's fix moves under its floor now gets a warning with a fix that passes on both (`theme.accent.tint_fix`, `theme.state.tint_fix`, `theme.chart.tint_fix`, new warning codes). Refusals and accepted themes are unchanged.
**New in 0.95.1 (D-121):** `ui-audit`'s `bar-gap` takes the first content as the topmost ink-bearing element anywhere on the page (and in its frames), not the first ink in five sampled columns: a short breadcrumb line or a short left heading at 24 px under the bar in a centred 920 px `main` is no longer passed over for the h1 or list below it (a false report). The message, the limit and the narrow-page exemption are unchanged; `BarProbe`'s `cols` is now `first`.
**New in 0.95 (D-126):** `alignment-shared-baseline` no longer lists `list()` rows (a name over its meta line beside the action): the re-measure leaves out a child of more than one line, measures each flex line of a wrapping row on its own, and now runs on review findings too. Two single-line texts of two sizes 2 px or more off one baseline still fail.
**New in 0.94 (D-127):** `@forspring/ui/slop` takes the patterns cos checked by hand: Danish `det-handler-om` (a sentence that opens "Det handler om"), `kort-sagt`, `nemt-og-enkelt`, `loefte` ("løfte jeres forretning", never the physical sense), `skræddersy*` in all forms; English `isnt-just`, `unlock` (unlock growth, value, insights), `empower` (not "empowered to/by").
**New in 0.93 (D-125):** `ui-audit`'s `viewport-spacing`: a margin or padding (any side) in vh, vw, vmin, vmax or their s, l, d forms, also inside calc(), clamp(), min() or max() or through a custom property, on an in-flow block, read from the style sheets and style attributes, in the page and in its frames: spacing that changes with the window (a CRM kit's greeting, `margin: 7vh 0 18px`). Names the element, the property, its px and the declared unit; the fix is a `--space` token (`var(--space-4)`, `var(--space-6)` ...). Warning, error with `--basics-error`; `viewportSpacing(root)` in `@forspring/ui/basics-measures`. A hero sized with `height`/`min-height` in vh is not reported. ui's `main.narrow` top is now a fixed 72 px, `calc(var(--space-16) + var(--space-2))` (was `max(var(--space-11), 8vh)`: 48 px at a 600 px tall window, 72 at 900, 86 at 1080). `ai-slop`'s `not-x-but-y` gives two contrast sentences in a row a hit each (it gave one spanning both).
**New in 0.92.2 (D-122):** `validateTheme`'s suggested fixes converge also when a tint fix would push a passing colour under its floor: a refused tint's fix now keeps every accent, state and chart colour that passes on the file's own tint above its contrast floor on the new page and soft surface. Accepted themes and refusals are unchanged; only the suggested tint value can differ.
**New in 0.92.1 (D-124):** the brand guide shows no price model and no price: the retired "hiring levels" example is gone from brand/voice.md, and a test fails on a price anywhere on the page.
**New in 0.92 (D-121):** one token, `--page-top-gap` (24 px, `space-6`; `page.top-gap` in `tokens.js`): every app page under the app bar starts 24 px below it at every width (ui's `main` was 44, 32 on a phone; a narrow card page, `main.narrow`, keeps its own top; the first section in a `main` no longer adds its 48 px margin). `ui-audit`'s `bar-gap` (warning, error with `--basics-error`): more than `--page-top-gap` plus 1 px of empty page between the app bar and the first content, read in the page and in its frames (AppSpring's 24 px shell padding + 24 px flow margin = 48 px before the region frame's first ink). Names the element that ends the band and the margins and paddings that make it. `barProbe()` and `barGapFindings()` are exported from `@forspring/ui/basics-measures`. `row-action-centre` counts a bare text node beside a button; `kit-class` sees a ui class in any compound of a selector.
**New in 0.91 (D-124):** the brand guide, redesigned: a side menu, a hero with the doll on Graphite and the brand's one line, the mark on Paper and Graphite with a drawn clear space and rendered do's and don'ts, colour as ramps, light and dark role cards with contrast badges and a real chart, type at its real sizes, one screen of components in both themes, the voice as traits with what we say and don't, and download cards. ui-audit's palette check lets a box in a nested `data-theme` wear either theme's colours. New slop rule `machine-text`: raw JSON, record ids, id fields, hashes or command lines in text a person reads (Peter: never lead with JSON for humans); the rule is in brand/voice.md too.
**New in 0.90 (D-122):** `findSlop` (ai-slop) reads a word boundary in any script (a listed word inside a longer word next to æ, ø, å or any non-ASCII letter is no longer flagged), accepts both ' and ’ in its apostrophe rules, reads any run of whitespace (a no-break space, a tab, a line break) as one space, and `x-not-y`/`x-ikke-y` ignore case. `validateTheme`'s suggested fixes for a refused theme can differ from 0.89 when the tint is refused too: they now converge (the tint is fixed first, and writing every fix of one call gives an accepted theme); accepted themes and refusals are unchanged. Oracle files (`@tanstack/oracles`) hold ai-slop and the customer theme: `test/*.oracle.test.ts`, `vitest.oracle.config.ts`.
**New in 0.89 (D-123):** `productMark(product, { small, off, label })`: a product's doll on a tile of its own colour (40 px, the doll 20 px; `small` 24 px inline; `off` grey, for a product the org has not switched on), for product cards such as the account's Overblik. The brand guide drops the team's references (decision numbers, file names, people) from its public text, and its host keeps to https: http goes to https, and brand.forspring.ai sends HSTS. `/brand/` on ui.appspring.app redirects like `/brand`.
**New in 0.88 (D-120):** the Forspring brand guide, generated by the build from this package (tokens, brand files, components, `brand/README.md` and `brand/voice.md`) at `dist/demo/brand/`, published at https://brand.forspring.ai/ and https://ui.appspring.app/brand with a download pack.
**New in 0.87 (D-118):** palette v2 (Peter, 3 Dec 2026): ten ramps (Paper, Stone, Slate, Graphite, Indigo, Sky, Coral, Amber, Sage, Crimson) in `tokens/palette.json`; the roles drawn from them (Paper canvas, white cards, Graphite ink, Slate muted text, Indigo primary for Forspring and Spring); a new `--info` role; SiteSpring, DataSpring and AppSpring accents, the dark danger and the chart slots moved by the least that keeps every contrast and colour-blind rule. A customer theme overrides as before.
**New in 0.86 (D-119):** `.actions` centres a plain link or words beside a button (they were top-aligned, stretched to the button's height), `.cards` lays out a handful of cards that each lead somewhere (auto-fill columns of at least 18rem, one column on a phone), and `row-action-centre` also reports a flex row whose control and link or words have text centres more than 1 px apart.
**New in 0.85 (D-117):** the data-kit guard closes its gap: inside a `[data-kit]` frame ui's element rules now stop at every element, classed or not, except ui's own markup in a `data-forspring-ui` island (`:where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)`, was `[class]`). A kit's own `th.r`, `p.rc-empty`, `h2.x` take no ui base. `kit-leak` checks every kit element outside `[data-forspring-ui]` against ui's element rules; the advisory `kit-class` (review, always) names a kit element that wears a ui class outside an island. The region helpers and CALENDAR markup must add `data-forspring-ui` on their roots (canonify, in the same PR as its ui bump).
**New in 0.84 (D-116):** `control-wrap` counts how far a label wraps (the most lines one run of text takes), so a row built of parts, such as ui's org picker row, is not reported.
**New in 0.83 (D-115):** `ui-audit`'s `control-wrap`: a button's label on more than two lines, or a primary action's on more than one; warning, error with `--basics-error`; `controlWrap()` in `@forspring/ui/basics-measures`.
**New in 0.82 (D-114):** `signInButton()` and `signInAware()` in `@forspring/ui/suite`: a static "Log ind" / "Sign in" link that, after load, asks its product app's session address and, only on a clear `signed_in: true` with a same-origin https `href`, becomes "Gå til <Product>" / "Go to <Product>". Any doubt leaves "Log ind".
**New in 0.81 (D-113):** `ui-audit`'s `kit-leak`: a ui element rule reaching a class-less element inside an app's own kit (`[data-kit]`, D-112); warning, an error with `--basics-error`; also `kitLeak()` in `@forspring/ui/basics-measures`.
**New in 0.80 (D-112):** the data-kit guard. A region frame (AppSpring) marks its root `data-kit`; every element-level rule in `forspring.base` now ends in `:where(:not([data-kit] *), [class])`, so a class-less element inside a kit (an `h1`, `p`, `input`, `button`, `table`...) takes none of ui's base styles, while an element with a class, ui's own included, keeps them. No `data-kit`, no change (the `:where()` adds no specificity; `dist/demo` is byte-identical). The body's type and colour still flow in; ui's classes in the components layer are untouched, and its bare-element rules (`code`, `footer`, `main`, `th`/`td`, `input[type=file]`, the phone's touch floor...) carry the guard too. An author's own classed element in a kit still gets base's look (its box is scoped by D-109 and D-111); only class-less elements are stripped. `test/data-kit.test.ts` fails when a new base rule on a bare element lacks the guard.
**New in 0.79 (D-111):** the same scoping as 0.77's buttons, for the rest of what `components.css` styled on bare elements and a product's own classed ones met: a field's box (`min-height`, padding, border, and the phone's 44px floor) is for a class-less `input`, `select`, `textarea` and ui's `.small`; a section's rhythm margin is for a class-less `section` and ui's `approval`, `card`, `connect`, `dialog`, `dialog-page`, `toast-region`; `.go` (the "See all ›" link) is `a.go` only. A product's own classed section, field or `.go` button keeps the box its CSS gives it. Class-less headings and fields inside a product's own classed container still take ui's type and box (see D-111).
**New in 0.78 (D-110):** `ui-audit --basics-error` makes the UI basics findings errors (turn it on once clean, never with findings suppressed); `line-clip` (a clipped text box shows whole lines only) joins them; `@forspring/ui/basics-measures` exports the four checks as plain DOM functions for a product's own frame.
**New in 0.77 (D-109):** a product's own classed `<button>` keeps the box its CSS gives it. `components.css` gave every button `min-height: 44px`, padding and a border, so a CRM kit's 16px tick box, 26px segment and 30px header button were 44px tall inside a frame that loads ui's sheet. The box (height, padding, border, and the phone's 44px floor) is now for a class-less button and for the classes ui puts on its own buttons; typography, cursor, radius, look and the focus ring stay for every button. A product's own classed button that relied on the 44px now sets its own height.
**New in 0.76 (D-108):** `ui-audit`'s UI basics (warnings): `check-shape` (a checkbox or checkbox-like box is square), `row-action-centre` (an action is centred in its header or toolbar band, at least 8 px each side), `control-padding` (a button's or segment's padding is balanced).
**New in 0.75 (D-107):** Danish "Brugere", not "Folk": the bar says "Administrer brugere i <org>", and `customer-words` warns on Danish "folk" as a label (brand/voice.md section 6).
**New in 0.74 (D-106):** `ui-audit`'s `label-in-name` (warning, WCAG 2.5.3 Label in Name): the visible words of a button, link, summary or widget role (the rendered text without `aria-hidden` and screen-reader-only parts) must be in its accessible name, as Chromium computes it, and the name should start with them ("DA, Sprog: Dansk", not "Sprog: Dansk (DA)"). Two findings, one per control. A `select`, a text field, a combobox button and an icon-only control are not checked. `bar()`'s brand link name starts with the words it shows, also with a `homeLabel` ("SiteSpring, Til forsiden").
**New in 0.73 (D-105):** `ai-slop` and `customer-words` also read text in a closed `<details>` (an FAQ answer).
**New in 0.72 (D-104):** `ai-slop`'s fix is in the block's language (the dash rules had an English fix on Danish pages).
**New in 0.71 (D-103):** `@forspring/ui/slop`: the ai-slop rule on its own (`findSlop`, `SLOP_RULES`), for a check that reads text without a browser (a Worker).
**New in 0.70 (D-102):** `forspring-ui-check tokens` no longer reads a CSS function word (`tan(...)`, or any word inside `calc()` and the other maths functions) as a named colour, and counts a `--var:` as defined only where it is a CSS declaration (a `.css` file, a `<style>` block, a style attribute), `@property`, a quoted key or `setProperty`, not in a help string.
**New in 0.69 (D-100):** `ui-audit`'s `ai-slop` (warning): phrases that read as machine-written copy, in English and Danish by the block's `lang` ("X, not Y", "ikke X, men Y", em dashes, "selve", "In today's … world", a short word list); brand/voice.md section 3 has the list. Mark a quote or a deliberate line `data-slop-ok`.
**New in 0.68 (D-99):** `ui-audit`'s `palette` is per theme: a colour passes only if it is a token colour of the page's own theme (a light-only colour on a dark page is a finding), and `--palette-error` makes the findings errors.
**New in 0.67 (D-97):** `ui-audit`'s `grid-orphan` (review): a grid of three or more columns whose last row holds one item (not one that spans the row). `chartSvg` (D-98): a small dip under zero keeps 0 as the lowest tick; with several series only the first carries its last value.
**New in 0.66 (D-96):** `forspring-ui-check tokens`, below: the vars a product reads that nothing defines, and the colours it writes by hand.
**New in 0.65 (D-95):** `ui-audit`'s `customer-words` (warning): Executor, connector and Danish forbindelse (any form) in what a customer reads (text, names, hints, title) are internal words; the customer word is Integration (brand/voice.md section 6). Code and an element marked `data-third-party-words` (another product's own labels) are not read.
**New in 0.64 (D-94):** `ui-audit`'s `field-shape` (warning): every input, select and textarea that draws a box is one of ui's field sizes: height (a textarea's min-height), corner, border, type and inline padding, against the tokens. Use `field()`, `.field` or the shadcn slot, not a hand-built field.
**New in 0.63 (D-93):** `ui-audit --crawl` visits two pages at a time (`--crawl-parallel <n>`, 1 to 4; one with `--cookie-env`). Run every ui-audit, and every `--crawl`, through your host's heavy-job wrapper.
**New in 0.62 (D-92):** an `overrides` allow entry may name one `selector`; `--report` shows an `allowed` column per file.
**New in 0.60 (D-87):** `ui-audit`'s `form-rhythm` (error): in each visible form, stacked fields one `--rhythm-stack` apart, the actions one `--rhythm-stack` under the last field, a label one `--rhythm-field` above its own control and nearer it than the field above, and a column of controls across rows on one left edge. A form with a class gets ui's form rhythm only as `.form` or `.stack`. `ui-audit --crawl <depth>` also audits the same-host pages linked from the given ones (GET only, 50 at most, never an action path).
**New in 0.58 (D-85):** `forspring-ui-check overrides`, below: a product's CSS that reaches into or restyles a ui component.
**New in 0.57 (D-80):** `signInFailedPage()` and `signInRefusal()`: the sign-in failed words, once, for every suite-signin refusal, in Danish and English. `control-text-centre` allows 0.75 px (D-81), so the bar passes on macOS as on Linux.
**New in 0.56 (D-79):** `.go` links are a 24 px target at every width; `--redlines` also saves each page as audited.
**New in 0.55 (D-78):** `ui-audit`'s `button-shape` (warning): every button is one of the inventory's sizes; a page that leaves by script after load is a `page-load` error for that page, not a crashed run.
**New in 0.54 (D-77):** `consentHeaders()` (`@forspring/ui/html`) for a consent page: `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `no-store`; `ui-audit`'s `consent-headers` fails a choice page without them.
**New in 0.53 (D-76):** `ui-audit`'s `menu-row-inset` fails a run on a menu row or control off the menu's one inset.
**New in 0.50 (D-73):** `SUITE`, `suiteRow()` and `suiteLlms()` from `@forspring/ui/suite`, below.

**New in 0.49 (D-70):** `shareImage()` from `@forspring/ui/share-image`, below.

**Upgrading to 0.48 (D-69):** a form's action row stays one row on a phone (it was a column of full-width
buttons); focus is one 2 px ring, 2 px out, on every control, fields included (no accent border); an icon-only
`button({ icon, label: "" })` is a square (`.icon-only`); a leading icon or signal mark sits on its words'
first line, and `ui-audit` fails one 1.5 px off (`alignment-symbol-line`). Every button, measured:
https://ui.appspring.app/buttons.

Alignment red-lines (D-66): the audit also runs the alignment skill's `measure.js` (vendored from
raphaelsalaja/skill at aa9f452, MIT) and fails on two of its rules, from 2 px: `alignment-shared-edge`
(text a few px off the start edge the other text in its surface shares) and `alignment-shared-baseline`
(plain text of two sizes in one row, on one line, on different baselines; a control's label is not
measured against a wordmark). `alignment-ink-centre` (vertical), `alignment-padding-over-gap` and
`alignment-even-gaps` are for review, in the red-line report only: `--redlines <dir>` writes it there: `index.html` and
a 2x crop of each finding outlined in red. The demo's is at https://ui.appspring.app/alignment/.
**Upgrading to 0.46:** a page with such a fault now fails the audit; the bar's own "ui"-style label is
fixed in components.css.
It prints JSON (`--format text` for people) and exits 0 when there are no errors, 1 when there
are, 2 on an invalid value, 5 when Playwright or its browser is missing, 64 on a usage error.

Basics findings are errors, and waivers (D-156): every UI basics finding (`check-shape` ... `one-sided-border`; `kit-class`
stays for review) is an error by default, on your own elements as on the kit's. `--basics-error` is accepted and changes
nothing; no option makes a basics finding a warning or drops a basics rule (`--skip hit-area` is refused). A finding
that is a false alarm gets a waiver in your repo's `.forspring-ui-allow.json` (the file forspring-ui-check reads;
`--allow <file>` for another): `{ "rule": "hit-area", "page": "/settings", "selector": "main > button.dot", "reason":
"...", "owner": "...", "tick": "..." }`. The run refuses a reason under 20 characters or one saying "kit noise", "false
alarm" or "by design", and an entry with no owner or no tick (exit 2). A waived finding is listed with its reason and
does not fail the run; a waiver that matches nothing is printed as stale. Every run ends with one headline, `errors E,
warnings W, for review R, waived V` (`headline` and `counts` in the JSON; `0 findings` only when all four are 0), and
the `--redlines` report lists every finding of the run, not only the alignment ones, waived ones greyed.

Waivers carry an `expiry` (D-194): `YYYY-MM-DD`, with `owner` and `tick`. A waiver without one still applies and prints
`waiver without expiry: <rule> <page> <selector>: add one (D-194)`; one past its expiry is not applied, its finding counts
again and the run says `expired waiver ...: fix the cause or ask lead-brand to renew it` (`waivers.expired` in the JSON).
`forspring-ui-check waivers [--json] [--review] [<dir>...]` (D-195) reads each `<dir>/.forspring-ui-allow.json`, sorts its
entries into named audit waivers, named check entries and legacy ones, and prints the gaps and a proposal with `"<fill>"`
where a person decides. It never writes the file. `--review` is the weekly review as markdown.

Playwright is a peer dependency: the product installs it and the browser. axe-core comes with
this package and is injected from `node_modules`, never a CDN.

```
pnpm add -D playwright
pnpm exec playwright install chromium        # in CI: --with-deps chromium
pnpm exec ui-audit http://127.0.0.1:8787/ http://127.0.0.1:8787/settings \
  --product sitespring --format text
```

The `palette` rule (D-99) holds each colour a page draws (background, border and text, any alpha, within 2 per channel) to the token colours of the theme it is audited in: the theme's tokens, the product's accent for that theme, and the shades components.css derives from the roles in that theme. It is a warning by default; `--palette-error` makes it an error, per product, once that product's pages are clean.
Options: `--budget-js 20kb` for a page with htmx (the default is 0: no script files), `--product
<key>` to accept only that product's accent, `--allow-spacing 6,10` while a page's own CSS still
carries off-grid values (the component layer has none since 0.5.0, D-14; don't pass it otherwise),
`--allow-status 403,503` to audit refusal pages (any other status of 400 or over is an error),
`--marketing` for a marketing page, which accepts the marketing type ladder as well (eyebrow 13, lede
20, h3 24, h2 anywhere from 30 to 36, h1 from 48 to 72, D-29; never pass it for a console),
`--rich-app` for a React app on shadcn, which also checks each known `data-slot`'s radius,
min-height and font-size against what `shadcn.css` sets (a `primitive` error names the element, the
value and the token it should be; D-33), and
`--cookie-env <NAME>` for signed-in pages (below). The audit
never fetches an off-origin request: it records it as a finding and answers it empty, so a run is
offline apart from the pages themselves. The one way past that is a redirect from the audited
origin to an IP address, which Chromium follows on its own; it is reported as a third-party error.
A page that itself redirects is a `page-load` error: give the URL it leads to (D-12).

A Worker, locally with wrangler:

```
pnpm exec wrangler dev --port 8787 &
until curl -sf http://127.0.0.1:8787/ >/dev/null; do sleep 1; done
pnpm exec ui-audit http://127.0.0.1:8787/ http://127.0.0.1:8787/keys --product dataspring --format text
kill %1
```

GitHub Actions (the repo is public, so the install needs no token, D-11):

```yaml
name: design audit
on: [pull_request]
jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec playwright install --with-deps chromium
      - name: audit the pages
        run: |
          pnpm exec wrangler dev --port 8787 &
          timeout 60 sh -c 'until curl -sf http://127.0.0.1:8787/ >/dev/null; do sleep 1; done'
          pnpm exec ui-audit http://127.0.0.1:8787/ http://127.0.0.1:8787/keys --product dataspring --format text
```

`wrangler dev` runs the Worker locally (local bindings, no deploy).

**Signed-in pages.** `--cookie-env <NAME>` sends the Cookie header value held in environment
variable `NAME` with every request to the audited origins, and nowhere else (every off-origin
request is answered by the audit and never leaves the browser). The cookie is never taken from the
command line, which other users on a host can read, and is redacted from everything the audit
prints. Seed a local session into the local database (the account signs one with its local
`.dev.vars` secret), then:

```
AUDIT_COOKIE="__Host-forspring.session_token=$token" \
  pnpm exec ui-audit http://127.0.0.1:8787/ --cookie-env AUDIT_COOKIE --format text
```

Use a local, throwaway session only; never a production one.

**Single-page apps.** The audit measures each page once it has settled: after the load event, no
request open and no network or DOM change for 300 ms, for at most 10 s (a page still changing then
is measured anyway, with a `page-load` review note). A static page costs 300 ms; a React app with
lazy routes is measured after it has drawn. Three flags help an app that needs more (D-16):

- `--wait-for <selector>`: wait until that element is visible before measuring. If it is not
  visible within `--wait-timeout <ms>` (default 30000), the page is a `page-load` error naming the
  selector and the page.
- `--settle <ms>`: wait that much longer after the page has settled (default 0), for a page that
  draws on a timer with nothing in flight.
- `--allow-origin <origin>`, repeatable: an origin the page may call, such as its API on another
  port. Its requests go through and are not `third-party` findings, its scripts count towards
  `--budget-js`, and `--cookie-env`'s cookie is sent to it as well as to the page's own origin.

```
AUDIT_COOKIE="session=$token" pnpm exec ui-audit http://127.0.0.1:5173/keys \
  --allow-origin http://127.0.0.1:8787 --cookie-env AUDIT_COOKIE --wait-for "main h1" \
  --budget-js 300kb --product dataspring --format text
```

The API must answer the page's cross-origin calls itself (CORS), as it does in the browser.
From code: `import { audit } from "@forspring/ui/audit"` with a Playwright `Browser` of your own. The
same options are `AuditOptions` fields: `cookie`, `allowOrigins`, `waitFor`, `waitTimeout`, `settle`
(and `budgetJs`, `product`, `allowSpacing`, `allowStatus`, `widths`, `themes`). Launch the browser
with `--host-resolver-rules` resolving only the audited and allowed hosts, as `cli.ts` does.

Products: `forspring`, `spring`, `sitespring`, `dataspring`, `appspring`, `pulsespring`, `flowspring` (BrainSpring uses `spring`, hub D-116).
See [AGENTS.md](AGENTS.md) for the rules and [docs/decisions.md](docs/decisions.md) for why.
