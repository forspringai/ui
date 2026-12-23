# Usage: when to use which, and how forms and errors behave

The README shows how to call each helper; this file says when to call it, when not, and how a screen
built from them behaves when a person fills in a form or something goes wrong. It is the guidance the
brand review asked for (hub tick tdg: "Nothing says when to use which, or how forms and errors
behave"). The rules come from hub `docs/ui-standard.md` (§1 surfaces, §3 rules), this repo's decisions
(D-n) and [brand/voice.md](../brand/voice.md). Where this file and a decision disagree, the decision
wins; fix this file.

Apps built on AppSpring follow this file too, through AppSpring's renderer:
[brand/appspring-apps.md](../brand/appspring-apps.md) says which Spring UI element draws like which
helper here, and how a customer's theme changes the screen.

A single-page app that draws its own components and cannot call the helpers uses the kit's CSS classes
directly: [spa-classes.md](spa-classes.md) lists, per control, the markup, classes, states, sizes, tokens
and audit rules.
Building an app on the kit: [docs/recipe-app.md](recipe-app.md).
Before you call a page done, run the audit as [section 9](#9-before-you-call-a-page-done) says.
The voice is also in the published design book (Danish), [Sådan skriver vi](https://design.forspring.ai/08-sprog).

`test/usage.test.ts` fails when a helper a product calls is not named here, so a new helper comes
with its guidance.

## 1. How to choose

Start with the smallest thing that does the job (ui-standard §3). First plain HTML and CSS through
this package's helpers: a page the Worker draws, links, `details`, `dialog`, `popover` and forms that
POST and answer 303. Every helper here works with no script. Second, a few lines of script under the
page's CSP nonce, and only as progressive enhancement: `dialogScript()`, `toastScript()` and
`connectScript()` are that kind, and the page still works without them. Third, htmx 4 for a partial
update (a row that refreshes, a filter that redraws one table), within about 20 KB of script. React
only in a rich app where the work is the UI (AppSpring, DataSpring's boards), and there through
`@forspring/ui/react`, whose wrappers draw the helpers' own markup, so every rule below holds there too.
A thin console page (sign-in, settings, keys, members, approvals, status) is never a React app.

## 2. Per helper

### Page frame

- **`shell()`** is every server-rendered page: the bar, the menu, `main`, the skip link and the
  favicons. Give a console with more than one section a `menu` (a sidebar, folded on a phone; D-13,
  hub D-95), never rows of links above the h1. A small app whose pages fit one row and have no groups
  may put them in the bar instead with `nav` (D-46): the pages follow the wordmark, the switchers move
  to the end with the person, and a phone folds the same pages under "Menu". One page needs no nav.
  `narrow: true` is for one card alone: sign-in, a refusal, a confirm page.
- **`BODY_CLASS`** / **`BODY_CLASSES`** are the state classes `shell()` puts on `<body>` (`has-menu` with a
  `menu`, `nav-in-bar` with `nav`). Use them when a product's own selector depends on the page's state, instead
  of writing the class names; `forspring-ui-check overrides` does not count them as reaching into a component (D-85).
- **Forspring is the default, not a tenant** (hub D-98): with no `product`, `shell()` draws the suite's
  own chrome: Forspring's favicon and " · Forspring" after the title. That is right for the account and
  the suite's own pages, and wrong for anything a customer's people see as theirs. A product's page
  passes its `product`; a customer's surface (an AppSpring app, a SiteSpring site's console page) passes
  its `app` or theme (`customerTheme()`), so it never shows Forspring's brand by omission.
- **`app`** (on `bar()` and `shell()`) is an app frame's own brand, for AppSpring's apps: the app's
  name as the wordmark and its logo, if any, where the doll would be (D-47); without a logo, its
  catalog `icon` (a ui icon name the app's author chose) in ink (D-49). An app's bar never shows
  the product's doll or Forspring's mark; the platform's things go in the bar's end.
- **A bar item** (D-142): every control in the bar has one look, borderless, a wash on hover, 44 px square on a phone. In `controls` use `button({ bar: true, icon: "menu", label: "", ariaLabel: "Menu" })` (or `.bar-item` on your own element); a ghost, icon-only or bare button in the bar gets the same look. Draw no box, no org chip with a border and no divider of your own. In a one-row bar the app name is cut with an ellipsis and never sits under an item; `ui-audit` fails `bar-overlap` and `bar-one-look` (always errors). A page header's "..." is `button({ pageMenu: true, icon: "more-horizontal", label: "", ariaLabel })`, borderless at every width.
- **`portal`** (on `bar()`, `shell()` and the React `Bar`; D-293) is the bar's small form, for a portal that people from outside the
  organisation sign in to: `portal: { person, signOut, pages }` with `productLabel` as the portal's name. The name has no mark and is
  always drawn whole, on two lines on a phone if it must; then the pages (a phone folds them under "Menu", as `nav`'s), the person's name
  and "Log ud", a POST button. Everything for people with an account (the switchers, help, tasks, the user menu, `controls`) is left out, also when it is given.
  `shell()` then writes no Forspring name or icon; an app that draws its own frame folds the pages with `menuFrame()`.
- **`tasks`** (on `bar()`, `shell()` and the React `Bar`; D-143) is "Mine opgaver": `tasks: { count, href }` draws the checklist icon right before the help button with the count on it (to 99, "99+" above, nothing at 0), named "Mine opgaver, 6". `count` is what waits on this person, the number the list page shows as "Alle"; `href` is that page (`current: true` on it). Turn it on in every product that has the list; draw no icon or count of your own.
- **`oneRow`** (on `bar()` and `shell()`) keeps the bar on one row on a phone (560 px and under; D-132). It is the default since D-141 (unless `controls` is given; `oneRow: false` opts out), and the product switcher and the help are their icon alone there, the word their accessible name. The
  brand and the person's avatar keep their width, and the org switcher gives way, its name cut short with an
  ellipsis (the whole name is in its menu). Use it for a bar of the brand, the org switcher and the person, such
  as the account's; without it the bar wraps its items onto a second row. Anything else in the bar (the product
  switcher, `controls`) keeps its width and must still fit, so leave those out of a one-row bar. Never write the
  bar's flex rules in your own CSS: `forspring-ui-check overrides` counts that as reaching into the bar.
- **With an org switcher, the one-row bar is two rows on a phone** (D-236): the org switcher takes its own full-width row under the brand, the product switcher, the help and the person, and shows the whole name (cut only past the row's width); the brand never shrinks. A bar without an org switcher stays one row, and wide windows are unchanged.
- **`bar()`** is the bar alone, for a rich app that draws its own frame. Don't build a bar of your own
  or reword its menus: the org switcher, the product switcher and "Log ud af Forspring" are the same in
  every product (D-17). It uses `orgPath()` to keep the person's place when they switch org and
  `initials()` for the avatar; call them yourself only for your own links or avatars.
- **`strip()`** is the platform's loud line above the bar while something unusual is true, such as
  viewing as another role (D-48): a bold lead, the line, and one way out ("Stop viewing as"). It is
  the amber at full strength with ink text, never an app's colour. Not for news or errors: those are
  notices.
- **`menuFrame()`** is the menu and `main` without the rest of the page, for a product that draws its
  own document around `bar()` (D-38). **`menuBody()`** is the menu's contents alone, for a frame of your
  own. Use these, never a copy of the markup: the fold's nav landmark, the one-landmark-per-layout rule
  and the sidebar's width (`--layout-menu`) come with them.
- **`crumbs()`** names a detail page's parents, quiet, just before its h1. The page itself is the h1,
  never the last crumb. A top-level page has no crumbs.
- **Fit mode: `data-fit` on the page frame** (D-268) is for a workspace page that needs the whole window: a preview beside
  its comments, a board, a calendar, a chat. Put `data-fit` on `<main class="wrap">` (shell()'s and AppShell's main; set or
  drop it by script when the workspace shows or hides): the page is the window's height (100dvh), as wide as the window (the
  bar's frame too), and does not scroll. Mark each box between main and the long part `.fit-fill` (a column that takes what
  is left; your own grid on it is kept), and the ONE part that scrolls `.fit-scroll` with `tabindex="0"`, `role="region"`
  and a name (`aria-label` or `aria-labelledby`); it is drawn on the card, with a shadow at its foot while more is below.
  Use the compact header (`pageHeader({ compact: true })`) on it. html, body, any box between body and main, main and each
  `.fit-fill` are `contain: paint`, not `overflow: hidden`: nothing can scroll them, not even a script in a framed page
  (scrollIntoView, focus), so a hostile preview cannot move the page under the reader's pointer. That reason is the
  product's design; the kit gives the chain. `line-clip` reads only boxes that clip by overflow or a line clamp, so the
  chain never reports there. Without `data-fit` the same markup is an ordinary page that scrolls: a page that needs a
  least size (a short window, 200 % zoom) drops the attribute under it (`matchMedia`). Not with `menu`: the frame is
  `main.wrap`, a child of body or of an app's root. Never write the chain in your own CSS.
- **`ACCESS_LEVELS`** and **`ACCESS_LEVEL_NAMES`** are the account's four access levels and their words
  ("ejer", "administrator", "medlem", "læser"; D-50). Write a level with `ACCESS_LEVEL_NAMES`, never your
  own word for it, and never call it a role: a role is a job in AppSpring (brand/voice.md §6, Words).
  The old names `Role`, `ROLES` and `ROLE_NAMES` are gone since 0.37.0 (D-51).
- **`PRODUCT_NAMES`** is how each product's name is written ("SiteSpring", never "Sitespring" or
  "site spring"). Use it wherever you name a product in copy.
- **The standard pages:** `chooseOrgPage()` when a person with several orgs arrives with none in the
  URL, `noOrgPage()` when they are in none that has the product, `refusedPage()` for any refusal, and
  `accountUnavailablePage()` when the account does not answer. Spread the result into `shell()` and
  answer with its `status`. Never draw your own version of these screens (hub D-99).
- **Choosing an organisation at sign-in:** `orgPicker()` (or `orgPickerPage()` for a page of its own,
  `OrgPicker` in React) is the suite's one org picker (hub plan 2026-11-26): the account draws it after
  sign-in when a product asks for `scope=openid org`. At the top, what is being connected by its real
  name (`connecting`: kind, name, optional icon URL); then one row per org: its logo or first letter,
  its name, your access level, a chevron. The whole row is the submit button of its own POST form (the
  caller's `action` and hidden `fields`, then `name`, default `org`, = the org's `value`), so it needs no
  script and works with Tab, Enter and Space. It draws exactly the orgs it is given: the caller filters by
  role and product (the account by `org_min_role`; Spring's install lists only owner and admin orgs). `value` is opaque (the account seals a token in it): it is
  sent unchanged and the picker builds no URL from it. One language per render: `lang` is required and comes only from the
  caller (the picker reads no browser language, header or cookie), never two stacked. An optional `subtitle` goes under the heading and a `note` under the list (default: the
  choice cannot be changed here later; `false` for none). One org is no page: skip the step and use
  that org. Given one anyway it draws that single row; given none it says so, never an empty list.
  **The link mode** (`links` instead of `orgs`, `action`, `name`, `fields`): each row is a link to the
  `href` the caller gives (`current` marks the org the page is in, `tag` and `meta` add words), for
  navigation rather than a choice the server must trust. The picker builds no URL from an org either way.
- **A consent page is never framed and never stored (D-75, D-77):** any page where one click on a row
  gives consent or picks the org to sign in with (the choice mode: `orgPicker()`, `chooseOrgPage()`, an
  `orgList({ orgs, action })` on a product's own consent) answers with `consentHeaders()` from
  `@forspring/ui/html` (or `@forspring/ui/headers`) spread over its own headers:

  ```ts
  return new Response(html, { headers: consentHeaders({ "content-type": "text/html; charset=utf-8", ...pageSecurityHeaders() }) });
  ```

  It keeps your CSP's other directives and sets `frame-ancestors 'none'` (a page in another's frame
  could put its own button over a row), `X-Frame-Options: DENY` for older browsers, and
  `Cache-Control: no-store` (the page carries a CSRF token and the person's orgs). The headers are each
  product's, on its consent routes; ui cannot send them. The rows themselves take no click for their
  first second, so a double-click trap on the page before cannot land on one (D-75). ui-audit's
  `consent-headers` rule fails a page whose choice rows post somewhere without `frame-ancestors 'none'`
  and `no-store`. A sample whose rows post to `#` gives nothing and is not held. A product's own test can
  hold a response to the same answer: `consentHeaderGaps((name) => res.headers.get(name))` is `[]` when it
  is safe, else what is missing in words; `NO_FRAMES` is the directive itself.
- **Tell an agent how to connect over MCP (D-86):** a product's `llms.txt` has a `## Connect over MCP` section with the MCP
  URL, the line `claude mcp add --transport http --scope user <name> <url>` and the sentence "Sign in with your Forspring
  account; your access follows your role in the org.", and its OAuth protected-resource metadata
  (`/.well-known/oauth-protected-resource`, RFC 9728) names that `llms.txt` in `resource_documentation`. The check is live,
  run after a deploy or against a local server, with no browser:
  `forspring-ui-check mcp-discovery --url https://acme.example --name acme [--mcp-path /mcp] [--json]` (exit 0 ok, 1 a
  finding or a network error, 64 usage). It reads the metadata, follows `resource_documentation` to the file, and reports
  every failing rule (`metadata`, `resource-documentation`, `llms-fetch`, `section`, `url`, `add-line`, `sign-in`, `suite`: the last `## ` heading of `llms.txt` must be "The Forspring suite", D-181). The URL
  in the section is the metadata's `resource`, or the same with its org written `<org>`, with or without one trailing slash;
  nothing looser. `--llms <file> --resource <url> --name <name>` is the offline form of the file rules. There is no allowlist.
- **One org list, suite wide (D-59):** every list of organisations to choose from is `orgList()` (the
  rows, with `orgMark()` for an org's logo or first letter): `orgPicker()`, `chooseOrgPage()`,
  `refusedPage()`'s "your organisations" and the bar's org switcher all draw it, so they look the same
  and carry the `data-forspring-org-list` marker. An in-app switcher draws `orgList({ lang, links })`
  (`menu: true` inside a menu panel). Never draw your own org list: `forspring-ui-check org-lists` fails a
  product's CI on one, and ui-audit's `own-org-list` rule finds one on a rendered page.
  Run it from your repo's root in CI: `forspring-ui-check org-lists src` (your source paths). Exceptions
  live in YOUR repo, in `.forspring-ui-allow.json` beside the run: `[{ "file", "rule", "reason", "tick" }]`.
  An entry may also carry `owner` and `expiry` (YYYY-MM-DD), and a named waiver (D-157, D-194) must: `{ rule, page or file,
  selector, reason, owner, tick, expiry }`. An audit waiver with no `expiry` still applies, with the warning line `waiver
  without expiry: <rule> <page> <selector>: add one (D-194)`; one whose `expiry` is before today is not applied (its finding
  counts again) and prints `expired waiver ...: fix the cause or ask lead-brand to renew it`. `forspring-ui-check waivers
  [--json] [--review] [<dir>...]` (D-195) is read-only: it lists each entry as a named audit waiver, a named check entry or
  legacy, with the gaps (no owner, no tick, no expiry, no page, no selector, a short or refused reason, an unknown rule)
  and a proposal with `"<fill>"` where a person decides; an entry with no `file` and no `page` gets both shapes. Exit 0
  when every entry is complete, 1 otherwise, 64 on a usage error. `--review` prints the weekly review as markdown (counts,
  expired and within-7-days expiries, refused phrases, audit waivers on a basics rule, the entries added in the last 7 days
  with their commit author) and always exits 0.
  `file` is the path exactly as the finding prints it (relative to where the check runs, with `/`).
  `rule` is a rule NAME, one of `words` (a picker's heading or label written by hand), `control` (a map
  over orgs that makes a choice control, a control carrying an org field, a select of orgs) or `class`
  (the package's org-list classes or marker written by hand); not a line number or the matched text.
  One entry covers every finding of that rule in that file. An entry without a tick fails the run, and
  an unused one is reported. ui ships no allowlist. Example:

  ```json
  [{ "file": "src/admin/switch.tsx", "rule": "control",
     "reason": "operator-only switcher; moves to orgList() links", "tick": "abc" }]
  ```

### Actions

- **`button()`** has three variants. **Primary** (the default) once per view, for the action the view
  exists for. **Danger** only where something is lost (delete, revoke, remove), never for "Afvis" or
  "Annuller", which lose nothing (D-24). **Ghost** for the rest: cancel, secondary actions, actions in
  a list row. `small: true` in rows, toolbars and tables. Give `href` for navigation (it draws a link
  that looks like a button) and leave it out for a form's submit.
- Easy to get wrong: a button's label is a verb that says what happens ("Gem ændringer", "Send
  invitation"), never "OK", "Submit" or "Klik her" (voice §6). An icon-only button needs `ariaLabel`.
  Don't pass `disabled`: it stays only so the account's markup keeps working (D-5); section 4 has
  what to do instead.
- **`setUi('barecn')`** (D-239; `getUi()` reads the mode) makes the buttons draw barecn/Basecoat markup, `<button class="btn" data-variant data-size>`, instead of the kit's classes: call it once at module start, or pass `ui: 'barecn'` to one `button()`, `dialogTrigger()`, `ActionButton` or `LinkButton`. Default is `'kit'`. Buttons only here; the table, tag and notice are in the next line; fields stay in the kit.
- **`ui: 'barecn'` on `state()`** (D-248; same default as `setUi`): a failed state draws `div.alert[data-variant=destructive]` (icon, `<strong>` title, `<section>` text and ref, `<footer>` action); empty and loading stay the kit's markup in both modes.
- **`ui: 'barecn'` on `field()`, `errorSummary()`, `errorState()`, `removableTag()` and `pagination()`** (D-245; same default as `setUi`): `field` draws `div.field.grid` with `label.label` and `input.input` / `textarea.textarea` / `select.select`, the hint `text-muted-foreground`, the error `text-destructive`; `errorSummary` and `errorState` draw `div.alert[data-variant=destructive]` (the summary keeps id, `role="alert"`, `tabindex="-1"`, `autofocus`); `removableTag` draws `span.badge` with the `tag-remove` button inside; `pagination` draws barecn ghost small buttons.
- **`pageHeader({ title, lede, back, status, primary, secondary, ui, compact })` and `strip({ ui })`** (D-246, D-268): `pageHeader` is the server twin of the `PageHeader` block: `<header class="page-header">` with one h1, an optional status tag, the lede, the `.back` link and the action buttons (primary first; actions stack full width at 560 px and under). `compact: true` (D-268) puts the back link, the title and the actions on one line on one baseline (`data-compact`; on a phone the actions go under as a row, never full width), the h1 at its small step; still one h1, the actions 44 px. Use it on a fit page (`data-fit`) and wherever the header must not take the height a workspace needs; kit and barecn alike. `strip({ ui: 'barecn' })` draws its one action as a barecn ghost small button (a link, or the submit button of the POST form with its hidden fields); the strip itself is unchanged. Both follow `setUi()` unless `ui` says otherwise.
- **`ui: 'barecn'` on `table()`, `tag()` and `notice()`** (D-244; same default as `setUi`): `table({ ui })` puts `class="table"` on the `<table>` inside the `.table-wrap`; `tag(text, tone, { ui })` draws `<span class="badge" data-variant>` (plain tag = outline, primary = no variant, danger = destructive); `notice({ ui })` draws `<div class="alert" data-variant role>` with the icon, the label as `<strong>`, a `<section>` body and the action in a `<footer>`. `errorSummary`, `errorState`, `removableTag`, `field` and `pagination` take the same option in the line below.
- **`springChat({ lang, id, messages, send, pending, error, retry, title, level, maxLength, ui })`** (D-272): Spring's chat on a server-drawn page, the twin of the React `SpringChatPanel` with no React. A section with its heading, the log (`role="log"`, aria-live polite, a named scroll region reached by keyboard, an `ol` of messages: yours a muted bubble at the end, Spring's across the row, a `note` under it, `extra` and an `approval()` inline under the message that asks), a working line while `pending` (the form is `aria-busy` and Send shows its progress), the composer (a POST form to `send.action` with `send.fields`, the text in the field `message`, a hidden label and the hint) and the error as an alert with Try again (a POST form to `retry.action`; leave `retry` out when trying again is not safe). Put **`springChatScript()`** (**`SPRING_CHAT_SCRIPT`**) on the page once: Enter sends (the form's own submit), Shift+Enter is a new line, text being composed is never sent, and each log opens at its newest message; without it the form still sends with Send. The look is the kit's `.spring-chat-*` class family in components.css (the card, `-log`, `-item`, `-header`, `-message`, `-bubble`, `-footer`, `-marker`, `-shimmer`, `-composer`); `ui: 'barecn'` draws the field, the buttons and the alert in barecn's markup (`.textarea`, `.btn`, `.alert`) for a console on barecn. The parts carry shadcn's `data-slot` names, as the React panel's do.
- **Every button is one of the inventory's sizes** (ui.appspring.app/buttons, D-69): default, small,
  icon-only small, or a tag's x. On a phone a small one keeps its 32 px box and takes a 44 px hit area (D-138); a row's folded "..." is `button({ icon: "more-horizontal", label: "", ariaLabel: "More", variant: "ghost", small: true, rowMenu: true })`, borderless on a phone. The bar's nav button, or any icon that is the whole control, is `button({ icon: "menu", label: "", ariaLabel: "Menu", bare: true })` (no border, a 44 px tap area on a phone; D-139); an org's mark that does nothing is `orgBadge(name, logo?)`, never a bordered chip. A filter on a phone is a sheet: `sheet({ id, title, body, close, footer })` opened by `dialogTrigger()`, its body `.filter-groups` of `.filter-group` (a label above its chips, always), the active filters on the page as one `.chip-row`, the trigger a small button with a `.badge` count (D-139).
  ui-audit's `button-shape` (D-78, a warning for now) measures every button that draws a box against those
  sizes, in the page's own tokens, and names what is off: a height, padding or type size of your own is
  drift. Draw buttons with `button()` or ui's classes (`.small`, `.icon-only`), never with sizes of yours.
- **`actions()`** is the row under a form or a card: `primary` (one, first), then `secondary` (ghost
  actions, Annuller as a link back), and `destructive` (a danger button or a `dialogTrigger()` to a
  confirm) apart at the far end (D-41). It keeps one height and the `--rhythm-actions` gap, and on a
  phone turns into a column of full-width buttons. Use it wherever two or more buttons sit together,
  never a row of your own; a dialog's footer is `dialog()`'s own, safe action first (D-23). Two buttons
  with no row around them still keep the gap, but they never get the order or the phone column.
- **`dialogTrigger()`** opens a `dialog()` with script and is a link to the same confirm as a page
  without it. Use it only to open a dialog; a plain action is a `button()`.
- **`switchButton()`** turns one thing on or off at once, a POST the server answers by redrawing the
  page ("SiteSpring for Mette"). Not inside a larger form whose changes wait for a Save; there, use a
  checkbox in a `fieldset`.

### Inputs

- **`field()`** is every labelled input, select and textarea: the label, the control, the `hint` and
  the `error`, wired for a screen reader, and "påkrævet" or "valgfri" in the label from `required` or
  `optional` (pass the page's `lang`). Never write a bare `<input>` in a form. Section 4 has the rules.
- **`errorSummary()`** is the summary at the top of a form that failed: a heading and one link per
  error to its field, taking focus. Only on the page that answers a failed submit; section 4.
- **`tooltip()`** is a short explanation for the curious, beside a label or a value (`field()`'s
  `help`). It never holds the only copy of something a person needs to act: what a field needs is its
  `hint`, always shown; what a button does is its label; what went wrong is a notice (D-26). If you
  find yourself writing an instruction into a tooltip, it belongs in the hint.
- **`orDivider()`** separates two ways in ("eller") on the account's sign-in page.
- **`googleButton()`** is Google's sign-in button, for the account's sign-in page only. Products never
  draw a sign-in screen; they send the person to the account (hub D-89).

### Feedback

| Helper | Says | Stays | Use for |
|---|---|---|---|
| `notice()` | Something about this page | While it is true | A trial running out, "2 tjek er nede", a platform error with its `ref` |
| `toast()` | What the last request did | Until dismissed (success, info: 8 s with script) | "Ændringerne er gemt." after a POST and its 303 |
| `refusedPage()` | Why the whole request was refused | It is the page | Not signed in, not a member, role too low, product off |
| `state()` | What a block holds: nothing, loading, or failed | In place of the data | An empty list, a read that failed |

- **`notice()`** (D-44) is one style: a tinted fill in the tone, the tone's icon on the left, the label
  word in small caps in the tone colour ("Udført", "Done"; `label` changes it), and an optional
  `action` button in the tone (filled for success and warning, an outline for error, ghost for info).
  `icon` swaps in a content icon (`clock`, `file-text`); the label still carries the meaning. Info is
  neutral grey, never an accent tint. There is no coloured edge on any notice, card or toast, and no coloured edge at the side of a chosen
  menu item, switcher item or row (D-46): the muted surface and weight mark it.
  Tones are `info`, `success`, `warning` and `error`. Warnings and errors are alerts,
  read out at once, so use them for what needs attention, not for decoration. A notice is never the
  report of a save; that is a toast, and a form's errors are `errorSummary()`, the error notice made
  for them. A platform error passes its `ref` (section 5).
- **`errorRef()`** is the ref line alone ("Fejlkode: 4bf92f35", and to quote it to support), for an
  error drawn without `notice()`, `state()` or `refusedPage()`, which take `ref` and draw it themselves.
- **`errorState()`** (D-232) is the one error component: `text` says what happened in a plain sentence, `trace` is the failed
  request's trace id, folded under "Detaljer" / "Details", and `retry: { href, safe }` draws "Prøv igen" only when `safe` is
  true (a read, or a write with an idempotency key; never a payment or a send). Use it in place of a hand-built error notice.
- **`toast()`** reports the result of the request the page is answering, drawn at the start of `main`.
  Its tones are `success`, `warning`, `danger` and `info` (not notice's `error`): a form's errors are
  never a toast. Several at once go in **`toastRegion()`**. Add **`toastScript()`** (or serve
  **`TOAST_SCRIPT`** as a file under a strict CSP) for instant dismiss and the 8 second hide; without it
  Dismiss is a link and still works. A warning or danger toast never hides itself.
- **`state()`** with `kind: "empty"` says there is nothing and offers the action that fills it; by a
  filter, it says so and offers to clear it. `"loading"` is a skeleton (section 6). `"failed"` says the
  read failed and never claims there is nothing.
- **`signal()`** is a monitored thing's state: a check, a site, a job, up, late, down or not judged
  (D-13, hub D-95). Not for an outcome or a category, and never `--danger` or the accent for "down".
  `notice({ signal })` is the page-level summary ("2 tjek er nede"): the neutral fill with the signal's
  mark as its icon.
- **`tag()`** is a short label on a row: a category, "Ny", "Denne enhed", or a status word with a
  status tone ("Aktiv", "Spærret"). Not for a monitored state (that is `signal()`) and not clickable.
  `"primary"` only for "new" or "current", never for a status.
- **`removableTag()`** is a tag a person may take away right there: a role on a person, a filter
  term. Its x is a submit (no script), a 24 px target that grows to the touch floor on a phone (D-52).
  `remove.label` is its only name, verb first and naming both sides: "Remove Chef from Carla Ferreira" /
  "Fjern Kok fra Carla Ferreira", never "Remove" alone. Put it in the form that removes, or name that
  form with `remove.form`. A tag that only shows something stays `tag()`.
- Status text, plain words in a sentence or a meta line, is the default; reach for a tag or a signal
  only when the eye must find it in a list. Every tone and signal carries its word; colour alone says
  nothing (brand §9).
- **`REFUSALS`**, **`REFUSAL_REASONS`** and **`isRefusal()`** are the refusal words with no markup, for
  an API, a CLI or an MCP server: answer with `REFUSALS[reason].status` (or `exit`) and its words, and
  check a reason from another service with `isRefusal()` before you trust it. `fix` is the person's
  words and never names a command; where an agent has its own way out (`auth login`, `--org`), it is
  in `agent`, and **`agentFix()`** joins the two for an API, CLI or MCP answer. A page shows `fix` alone.
- **Signing in by mail, for people from outside (D-293):** a partner of a customer has no Forspring account and signs in to one
  portal with a link or a code from a mail. Four pages, spread into `shell({ lang, productLabel: name, head, ...page })`, which
  then draws no bar and no Forspring name or icon. All four take `lang`, `name` (the portal's) and `organisation` (whose it is).
  - **`mailSignInPage()`** asks for the address. `invalid: true` with the typed `email` draws it again for something that is not
    an address by its form. `after: 'sign-out'` and `after: 'session-end'` put one line above the text: "Du er logget ud." and
    "Log ind igen for at fortsætte."
  - **`mailSentPage()`** is the answer to every address, known or not: the code field, what to do when no mail comes, and
    `askHref` to ask again. `wrongCode: true` draws it again for a code that does not work, for whatever reason.
  - **`mailLinkPage()`** is what the link in the mail opens: "k***@globex.example" and one button. Opening it must use nothing.
  - **`mailRefusedPage()`** is the one page for every refusal. It takes no reason, on purpose.
  - `contact` is one mail address or one phone number, as text. **`contactHref()`** is the check: call it where the contact is
    declared and refuse what gives `undefined`. A page only leaves a wrong one out and says "ask your contact at <organisation>".

  | The caller gives | The caller makes sure of itself |
  |---|---|
  | `name`, `organisation`, `contact` | They are plain text with a length limit; the kit escapes them and wraps a long one |
  | `action` and `fields` of each form | The addresses, and the CSRF or request value in the hidden fields; the page posts to its own origin |
  | reads `email` from page 1, `code` from page 2 | The address is checked by its form only, before any lookup. All spaces are taken out of the code; one that is not six digits is answered as a wrong code and costs no try |
  | `email` on page 2: what was typed, or nothing | Never an address that was looked up: a corrected spelling would tell that it exists |
  | `status` of the page, on every answer | The same page, status, headers, cookies and time for a known and an unknown address. A limit counts before the lookup, and tries are counted for an address without a mail too |
  | the script that reads the secret after `#` | It puts the secret in a hidden field of page 3's form, or posts it and gets page 3 back. The kit has no script on these pages |
  | `after` on page 1 | `session-end` for every session that is over, whatever ended it (too old, the person removed, the portal closed), with the same status, headers and cookies. A removed person who asks for a mail gets page 2, like everybody |
  | `consentHeaders()` on every answer | Nothing is stored and no other page can frame these |
  | `mailsPerHour` on page 2, always or never | The number is the limit for every address, and it stands on every page 2 from the first, never only after many tries: that would tell that somebody asked for this address. "Too many" is answered with page 2, the same as every other answer |
  | the 10 minutes and the one use in the words | The link and the code live that long and work once; the words change here if that changes |
- **A sign-in link that knows you are signed in (D-114):** `signInButton({ product, lang, signInHref, sessionUrl })` (from `@forspring/ui/suite`) is a static
  "Log ind" / "Sign in" link carrying `data-session` and its signed-in label; `signInAware(nonce?)` writes the one script that, on a clear
  `signed_in: true` with a same-origin https `href` from the session address, turns it into "Gå til <Product>". Any doubt leaves "Log ind".
  A strict CSP serves `SIGN_IN_AWARE_SCRIPT` as a file.
- **A sign-in that failed** (D-80): suite-signin's callback (or its start) refuses with a reason and draws
  nothing. Answer it with **`signInFailedPage({ lang, reason, retryHref, detail, ref })`**, spread into
  `shell()`, never with words of your own.
  - Every product then says the same thing for each reason, Danish first, never a command. For
    `binding_mismatch`, for example, it says to open the page in the browser you want and finish there.
  - `retryHref` is your own sign-in start, with the page to come back to. It is "Sign in again", or
    "Try again" after `rate_limited` or `token_exchange_failed`.
  - `detail` is `product_refused`'s words from your `onSignIn` hook.
  - The reason comes from a URL, so any string is safe: one this version does not know gets the general
    words and `data-reason="unknown"`.

  For an API, CLI or MCP: **`signInRefusal(reason, lang)`** gives `{ title, text, fix, status, reason }`.
  **`SIGN_IN_REFUSALS`**, **`SIGN_IN_REFUSAL_REASONS`**, **`SIGN_IN_REFUSAL_FALLBACK`** and
  **`isSignInRefusal()`** are the table and its checks.

### Data

- **`table()`** for rows a person compares across columns: numbers (`num: true`, right-aligned),
  dates, states. Past about one screen of rows, or when a person looks for one row, give it `controls`
  (search, filter chips, the stated order, paging; D-25). Sorting is the server's, never the browser's
  on one page of many. **A page with a table uses the window** (D-250): the frame and `main` grow to
  2560 px (D-254; 1600 in D-250) when the page holds a `.table-wrap` (a page without one keeps its frame, 920 or 1120 with a menu), so a table
  scrolls sideways only when the window cannot hold it; the first column, the row's name, stays at the
  start while the rest scrolls and wraps instead of being cut. Its minimum is 12rem, and `min(12rem, 33vw)` in a table of three columns or
  fewer (D-262): on a phone such a table of short values fits its frame and does not scroll; a table of four or more scrolls anyway and keeps 12rem. A column hidden on a phone with `.phone-hide` (`Column.phoneHide`) does not count (D-264): four columns with one of them `.phone-hide` are three on a phone. **One fact per column:** put the status
  (`signal()`) and the time or date in separate columns, or on one aligned line; the kit puts a signal's
  mark and word on the baseline of the text and links beside it in a cell, and `cell-baselines` (error)
  names a cell whose items sit on two baselines. `table-scroll-needless` (error) names a table that
  scrolls in a frame of your own capped narrower than a window with 200 px or more to spare, and, at any width (a phone's
  included, D-262), a table that scrolls although its columns at their full width, no cell wrapped, fit the frame: a cell's
  `min-width` or `min-inline-size` of your own forces the scroll; cap it as the kit does.
  **The last column's control is never cut (D-257):** the scroll area ends with room (`scroll-padding-inline-end`, and the last cell has a little more inline-end padding), and a `<details><summary>` in a cell draws the kit's own chevron inside the summary, so a `display` of your own on the summary (a flex box for a touch target) no longer takes the marker away. `table-last-control-visible` (error) scrolls every `.table-wrap` and `[data-slot="table-container"]` to its far right end and names a control in the last column that the frame or a clipping ancestor (overflow other than visible on a cell or a box in it) cuts, with the px.
  **Rows use the window, and a page never scrolls sideways (D-259):** `empty-width` (error) is read only in a window of 1920 px or wider, so it runs with `ui-audit --widths 1920,2560`. In `main` it measures each block that is not reading text: a table with 3 or more rows, a list of rows (3 or more items that are flex or grid items or hold a control, tag or signal), 3 or more cards in one box, a form of 4 or more fields. One narrower than half the window, with nothing else beside it, is named with its width in px and percent. A paragraph keeps its reading measure of about 65ch and is never read. `page-overflow-x` (error) is read at every width (D-292; at 560 px or narrower before): when the page is wider than the window it names the element that ends furthest right, a long address in a heading included, or the `::before` or `::after` the page ends at; when neither explains the width the page itself is the finding. What scrolls or clips by itself (`.table-wrap`, any box with `overflow-x` auto, scroll, hidden or clip) is not read inside.
  **A card under the bar (D-278):** `stacked-touch` (error) also names the first drawn box in `main` (a card, notice, table frame or control) that sits 0 to 3 px under the bar; a full-bleed band under the bar is allowed and a page in fit mode is not read. A `.card.std-page` first in `main` in a `[data-kit]` frame gets `--rhythm-flow` above it from the kit.
  **One fact per text block in a cell (D-260):** `cell-two-facts` (error) reads each `td`, `th` and `li` in runs of inline text; a block, a `br`, an inline-block or a flex item starts a new run. A run that packs an e-mail address with a name or a date (`Acme Ltd anna@acme.example`, `anna@acme.example, 12 Dec 2026`), or a link followed in the same run by a date or an amount, is named. Put the second fact in a block of its own, the two-line cell: `<div>name</div><div class="muted">anna@acme.example</div>` (a `.muted` line in a cell or list row wraps a long address). A single address, date, link or count is not read.
  **A heading over every column (D-273):** `table-header-cells` (error) counts the columns of a table's header row (colspan summed, rowspan carried down) against each body row, and reads each header cell for a name; 3 headings over 4 cells, or an empty `th` with no text, visually hidden text (`.visually-hidden`) or `aria-label`, is named once for the table. A `role="presentation"` table and one with no `th` are skipped. `table()` and `DataTable` never throw on a gap: a short row is filled with empty cells, a row that is too long keeps its cells and an empty label or `header` is drawn as it is, for this rule to name.
  **A date or a number with a unit stays on one line (D-274):** `short-value-wraps` (error) names a `<time>` in a cell or a list row, or a cell or list row whose whole text is a date, a time or a number with a unit (`12 Dec 2026`, `09:30`, `1,200 DKK`), drawn on two lines or more. The kit sets `white-space: nowrap` on a `<time>` in a table cell, a `ul.list` row and a `.std-people` row (in running text a long one wraps), so write dates as `<time datetime="2026-12-12">12 Dec 2026</time>`; a column that then does not fit scrolls in its `.table-wrap`. Prose, names, addresses and codes are not read.

  **A row's text stays in its box (D-275):** `row-overlap` (error) reads each flex or grid container, `li`, `td` and `th`: the drawn text of a child must not cover a sibling control or text by more than 1 px in both directions. Absolutely placed badges, visually hidden text, dialogs, menus and popovers are left out. Use the kit row, `ul.list li` with a `.grow` text and the action beside it: the text breaks a long address or URL (`overflow-wrap: anywhere`) and never takes a fixed width.
  **A card's text sits evenly (D-276):** `card-padding-even` (error) reads each `.card`, `.panel` and `[data-slot="card"]` whose height comes from its content: the space above its first line of text and below its last differ by more than 8 px. The last child of a `.card` or a `[data-slot="card"]` has no bottom margin, so a heading and one paragraph sit even; a card with a fixed or minimum height, one stretched in a grid or through shared rows (a subgrid, as `.three-cards`), one with an image or a footer band at an edge is not read.
  **One current item per menu (D-277):** `one-current` (error) reads each `nav`, `role=navigation` or `.menu-group`: at most one item per level has `aria-current` `page` or `true` (a parent and its open child are two levels), and no unmarked item has the current item's background while others differ, unless the pointer or focus is on it. The language switch and the switchers are groups of their own. `aria-current="false"` is not current and gets no current look.
  **A name in the bar is whole or not there, and a tab strip shows there is more (D-279):** `bar-word-cut` (error) names the text of a brand, a bar link or a tab that is drawn narrower than its content (an ellipsis: "Forsp...") and a `.tab-list` wider than its box with no fade. On a phone the one-row bar shows the brand's word whole, or the mark alone with the link's `aria-label` holding the full name; do not give `.brand .word` an ellipsis of your own. A `.tab-list` already fades at the edge that has more tabs (a `mask-image`); a strip you draw yourself needs a fade or a gradient too. A brand with no mark wraps its word to a second line instead of dropping it.
  **A ghost button is not filled (D-280):** `ghost-filled` (error) names a button or a link drawn as one that says ghost (`data-variant="ghost"`, or the kit's `ghost` class) and has the primary colour as its background at rest. In barecn mode load `shadcn-theme.css`: it gives a ghost the kit's look, and the kit's own fill for a bare button leaves out a `.btn` that names a variant. The usual cause is a product rule for `button` in a later layer, or in none.
  **One edge for a page column (D-294):** the bar, the page and the footer share one frame, and in the column every block that draws its edge (a card, a list, a table, a notice, an `hr`, a card that is a form) ends at the same place. Text keeps its measure and fields their 30rem inside such a block, so put a limit on what is inside and never on the box: `card form` is a full card whose fields stop at 30rem. A line between two things is an `hr` or the edge of a box, never the border of a paragraph, which ends at the measure. `width-mismatch` (error) names a drawn block that ends 4 px or more before another in its column, cards of different widths in one wrapping row, and, at 1280 px and wider, a column that does not end where the bar ends. Text, buttons, tags, open forms, media, two columns side by side, a centred card and a narrow page are not read.
- **`pagination()`** and **`pageOf()`**: `pageOf()` is the arithmetic both your query and your links
  use; `pagination()` draws "1–25 af 248" with Previous and Next, under a table or under a `list()`.
  No numbered page links: a person looking for one row searches.
- **`list()`** for a few things, each with a name, a meta line and one action at the end: your orgs,
  your devices, the products. Not for comparing values across rows; that is a table.
  `list(items, { stack: true })` (D-132) puts each row's action on a line of its own under the text on a phone
  (560 px and under), at the row's start; give it to rows whose text is the point and runs long, such as the
  things that need the person (accept the terms, a card that expires). Without it the action stays beside a
  narrowed text. A `tag()` as a row's name wraps inside the row's text on a phone, never under the action.
- **`card()`** for one self-contained thing: a form, a summary, a narrow page's content. A grid of cards
  only for a handful of things that each lead somewhere (a product picker); for many things of one
  kind, a list or a table. Cards have no shadow (brand §6).
  `.cards` lays out a handful of cards that each lead somewhere (a product picker): equal columns of at least 18rem that fill the row (a card alone takes it all), one column on a phone.
  **`productMark()`** puts a product's doll on a tile of its colour above the product's name in such a card; `small` for a row, `off` for a product the org has not switched on (D-123).
- **Charts** are not in the package yet; draw them by [brand/charts.md](../brand/charts.md): the
  chart by the question, slots in order, a table or summary beside every chart.

### Tasks (D-143)

- **`taskRow()`** is one task as a `list(rows, { stack: true })` row: title, kind and source tags, the due text (`state: "today"` is bold with a clock, `"overdue"` bold and red with a triangle), who asked with "Se detaljer", and for an approval Godkend and Afvis as POST forms (only the person's own click decides; check the session, never offer a one-click approve to an agent). Give each row a unique `id`. Order: approvals first under "Skal godkendes", then the rest by due date.
- **`chipFilter()`** is a labelled row of filter chips with counts ("Type", "Kilde"). On a phone keep the first group as one `.chip-row` and put the others in `sheet()` (the phone filter, D-139).

### Agent patterns

- **`approval()`** when an agent wants to do something a person must allow: who asks, for whom, why,
  what changes, what it does, when it lapses, and the decision as POST forms (D-24). Not a plain form
  with "Godkend": a person deciding for an agent needs the facts, and every copy must show the
  `outcome` once someone has decided. Reject is ghost; it loses nothing.
- **`diff()`** shows exactly what changes, field before and after or lines added and removed, as the
  server computed it. Pass only what differs.
- **`explain()`** is "Hvorfor Spring gjorde det", folded: under anything an agent did on its own, and
  inside an approval.
- **An approval page** (D-148, the partner review's eight points): a plain `title` and one `summary` sentence, the ids under
  `details: { items: [{ label, value }] }` ("Tekniske detaljer", closed); what changes as `changes: { groups: [{ label, items: [{ line,
  name? }], total?, moreHref? }] }` ("Nyt 3", "Ændret 3"): one item per change, `line` the whole sentence that already names the thing
  ("Nyt felt på Aftale: Forventet lukket (dato).", never a raw id or code), drawn alone; `name` is only your sort key, never drawn; the
  count is the items' (or `total`), never read from a sentence. The flat
  `changes: { items }` stays the simple case for a list of like things (14 reminders). Once approved, `outcome: { status: "approved",
  label: "Live nu", undo: { action, fields, until? } }` draws the green line with "Fortryd" as a POST form and `until`, the window in
  your words ("Fortryd kan bruges i op til 7 dage"), under it; the server keeps and checks the window. Draw the decided copy on every page that showed the request.
- **`segmented()`** is one choice among two to four, as real radios drawn as a segmented control ("Hvem godkender", a filter's "Alle /
  Mine"). Put it in a form with a submit (POST with the CSRF token for a setting, GET for a filter): it posts `name=value` with no
  script. Five or more choices, or long ones, are a `field({ control: "select" })`; a filter that is a link per choice is
  `chipFilter()`.
- **`multiCombobox()`** is several choices from a list a person searches (D-154): people on a task, customers for a report, tags. They type
  to filter, pick with Enter or a tap, and see each pick as a chip in the field with its own remove button; Backspace in the empty field
  takes the last one off. Options are `{ value, label, hint?, disabled? }`; `selected` the chosen values; `max` caps them (the others are
  drawn disabled with the reason). The form gets one hidden input `name=value` per chosen value, in order of choice: read it as a list
  and replace the stored set with it. A blank label is drawn as the value and marked `mc-option-unnamed`: fix the data, never hide it.
  `error` (D-184) is what is wrong, in your words, like `field()`'s: a `p.field-error` after the help, the input `aria-invalid` and
  described by it, the box in the danger colour. The script never clears it; the server redraws.
  Put **`multiComboboxScript()`** (**`MULTI_COMBOBOX_SCRIPT`**) on the page once; without it the field shows and submits what was
  drawn chosen. One choice among a few is `segmented()`, one among many a `field({ control: "select" })`.
  In a React app that keeps the chosen values in state, use **`ControlledMultiCombobox`** (`@forspring/ui/react`, src/react-multi-combobox.ts):
  `<ControlledMultiCombobox label name options value onValueChange max? hint? placeholder? required? disabled? lang? id? />`, with
  `options` as above, `value` the chosen values and `onValueChange(next)` asked for each pick or removal (it draws only what `value` says).
  It draws the same markup and classes as `multiCombobox()` (`hint` is `help`) and drives the same model as the page script, so it needs no
  `multiComboboxScript()`; the form still gets one hidden input per chosen value. The static `MultiCombobox` stays for server-drawn markup. `multiComboboxText()` (the control's words) and `idPart()` (an option's id) are what the
  two share; you never call them.
  drawn chosen. Each change of the chosen set (a pick, a chip's remove button, Backspace; never a refused pick or typing) dispatches a
  bubbling **`ui:multi-combobox-change`** on the control, `detail: { name, values }`, the whole set in order (replace, not patch; no
  duplicates, never above `max`); a page can listen on `document`. The React **`MultiCombobox`** takes `onValuesChange(values: string[])`
  for the same arrays (add-only, it stays uncontrolled: no `value` prop). One choice among a few is `segmented()`, one among many a `field({ control: "select" })`.
  **Refs fields (D-187).** A platform field holding several record ids is drawn with `options` = the refs mapped
  `{ value: id, label: title ?? "" }` and `selected` = the stored ids. Four rules: (1) the form posts one hidden input per chosen id
  in order of choice, the whole set: replace the stored set, never patch it; (2) a null or blank title is drawn as the id
  (`mc-option-unnamed` / `mc-chip-unnamed`) and the status says the id: fix the data; (3) a duplicate id keeps the first, a repeated
  selected id is dropped, and the set never goes above `max`; (4) a selected id that is **not in `options`** is dropped from what is
  drawn chosen, so submitting would delete it from the stored set: **always put every currently chosen ref in `options`**, also one
  the list would otherwise filter out (closed, archived, not the person's). Pinned by test/multi-combobox-refs-contract.test.ts.
- **`revisions()`** is a history of versions, newest first: the one in force tagged "I drift nu" (`currentLabel` for your word),
  every other one given a `restore` "Gå tilbage hertil" as a POST form. Who may go back is your page's call (pass `restore` or
  not); `revisions()` has no role logic. Generic: an app's proposals, a site's published pages, a data
  model's deploys. Check on the server that the person may go back and that the version still exists.
- **`connectPanel()`** is the one "Connect an agent" panel (D-19, hub D-102). Don't build your own or
  show a key in the default tabs; keys live in its folded section. **`connectScript()`** (or
  **`CONNECT_SCRIPT`** as a file) adds the copy buttons. **`CONNECT_CLIENTS`** lists the tabs, in order,
  for `open`. **`connectServerName()`** and **`cursorInstallUrl()`** are what the panel uses; call them
  only when you must print the same name or deeplink elsewhere (a CLI's help, say).

### Overlays

- **`dialog()`** for a short question or a small form that belongs to the page behind it and must be
  answered before going on. Not for a task with its own steps, a long form or anything a person may
  want to link to: that is a page. Every dialog has a page fallback (`page`), since opening one needs
  script. A dialog with fields takes `min(720px, 92vw)`, is at most 90% of the window tall with the
  title and the actions fixed and the body scrolling inside, and on a phone (560px and under) is full
  width on the bottom edge (D-235). A text area in it starts at 3 lines and grows to 6. Lay two or
  three short fields side by side with `<div class="field-row">` around their `.field`s (one column
  on a phone). A confirm with no field, or an `alertdialog`, keeps the narrow 32rem.
- **`confirmDestructive()`** before anything that cannot be undone: it says what is lost with counts,
  can ask for the thing's name, and puts the safe action first and in focus (D-23). A plain confirm
  ("Er du sikker?" with OK) is never enough. Ask for the name when much is lost or the thing is easy
  to mistake for another; for something cheap that can be undone, skip the confirm and offer "Fortryd"
  in the toast instead. The server checks the name and the CSRF token again.
- **`dialogScript()`** (or **`DIALOG_SCRIPT`** as a file) once per page with a dialog: it turns the
  trigger's click into `showModal()`. Without it the trigger's link leads to the confirm page.
- **`help()`** is the suite's help button and its panel (D-136): "Hjælp" beside the person, the same in every product.
  Give it to the bar as `bar({ help })` (or `shell()`), which puts it right before the avatar; call `help()` alone only for a
  frame of your own. Its options: `lang` ("da", "en" or "es"), `product` (the name as
  the person knows it), `org`, `appVersion`, `id` (default "forspring-help"), `href` (a support page or `mailto:` the
  trigger links to when there is no script) and `before`, an empty slot above the text field kept for "ask Spring first,
  then file" (an answer or a suggestion drawn there), and `signInHref`, where the person signs in again (an https URL or
  a path on your site; anything else is left out). The time row shows the moment the panel opened in the person's words
  ("7. dec. 2026 16.14", its ISO instant as the title); it is not sent, the server stamps its own. Never reword it, add fields or draw your own help button: the panel
  is one text field on purpose, and the context rows are what support needs.
- **`helpScript()`** (or **`HELP_SCRIPT`** as a file) once per page with a help button. It defines
  `window.forspringHelp`; the product gives it what to do from its own script, after the ui script with
  `forspringHelp.configure({ submit, list, capture })`, or before it with
  `(window.forspringHelp = window.forspringHelp || []).push({ submit, list, capture })` (the script takes the queue).
  Each call sets the callbacks it names and keeps the others; `id` limits it to one panel. The shapes are the helpdesk
  intake's (`@forspring/helpdesk-intake`, server only; the product's backend holds its key), so the product passes them
  through. Types: `HelpBody`, `HelpResult`, `HelpCase`, `HelpCaseStatus`, `HelpCallbacks`, `HelpConfig`, `HelpKind`.
  - `submit(body, extra)`: POST `body` as it is to your own backend (`POST /api/help`, which calls the intake's
    `submit(identityFromSession(req), body)`) and return its result. `body` is the intake's HelpBody:
    `{ kind: "help", submission_id, text, language, page_url?, app_version?, browser? }`. `submission_id` is a UUID the
    panel makes once per report and sends again on every retry of it, so a retry never opens a second case. `text` is
    trimmed, 1 to 4000 characters. `page_url` is the page's https address without query or fragment, left out on any
    other page. `browser` is a short label ("Chrome 131, macOS", at most 80 characters; never the User-Agent, which the
    intake refuses). `language` is the panel's ("da", "en", "es"). Org, product, name and email are never in it: the
    server takes them from the person's session, and the panel only shows product and org. `kind` is open for "error"
    with a `trace_id`, for the error component that files a failure by itself (a later release). `extra.screenshot` is
    capture()'s picture when the person ticked the box; it is not in the intake's body, so you decide where it goes.
    Return `{ ok: true, case_id, created }` and the panel says "Tak, vi vender tilbage" and clears the text (a repeat
    with `created: false` is the same case). Return `{ ok: false, status, reason, note, retry_after_s? }` and it shows
    "Vi kunne ikke sende din besked", the server's `note`, what to do (for 429 with `retry_after_s`, "Prøv igen om 25
    min."; for 401, "Log ind igen, og send den så."), and keeps the text. The panel reads `status`, never `reason`: 429 is limited and 401 is signed out, so answer with that HTTP status (a 400 with a rate-limit reason shows as an ordinary failure with your `note`). `reason` stays a field of the result for your own logs; no machine word reaches the page. The foot follows the status: a
    429 has no retry button (the words say when; opening the panel again brings it back), a 401 puts "Log ind" (your
    `signInHref`) where Send was, or keeps "Prøv igen" when you gave none, and anything else says "Prøv igen". A throw is
    shown the same way without a note. A plain resolve with no value is a success too, for a simple product
    that only throws on failure.
  - `list()`: the person's cases as the intake's `listMine` gives them (map `GET /api/help/cases`):
    `[{ id, title, status, first_seen?, last_seen?, answer?, href? }]` (`href`, your page for the case, makes the title a
    link), `status` one of **`HELP_CASE_STATUSES`** (received,
    in_progress, answered, waiting_for_you, resolved, closed). Each case reads title, status, answer: the status in the
    person's words on ui's outline tag under the title (waiting for you the warning outline, resolved the success outline,
    the rest plain, no dot; one the panel does not know reads as received), and support's `answer` under it once it was
    sent, in a subtle box (muted fill, no border) labelled "Vores svar". A `waiting_for_you` case carries support's question to the person in `answer` (the intake's
    customer_answer: it sets the status only once the question was sent): the panel labels it "Vores spørgsmål" / "Our
    question" / "Nuestra pregunta", so the row says what the person is asked to do. Only as a fallback, a waiting case
    with an empty `answer` shows a fixed line, "Vi har stillet dig et spørgsmål: åbn sagen" ("åbn sagen" a link to the
    case's `href` when it has one); pass the question, never rely on the line. Without `list` the panel has no "Mine sager". Empty is the empty state; a
    rejection is the same error notice as a failed send, words only, with "Prøv igen" as the foot's primary (where a failed
    send's retry is), never "none".
  - `capture({ panel })`: a screenshot of the page, a Blob or a `data:` URL, handed to `submit` as `extra.screenshot`.
    Without it there is no screenshot box at all. It is called only when the person ticked the box (off by default, with
    the note that it can show data on the page), while the panel is open: leave `panel` (the dialog) out of the picture.
    ui never draws the page and ships no screenshot library; the product chooses its own, or none.
  `forspringHelp.browserLabel(userAgent, userAgentData)` is the label function the panel uses, for a product that sends
  the same label elsewhere. The React **`Help`** takes `help()`'s options and the three callbacks as props, and the React
  `Bar`'s `help` takes the same; the page still needs the script once. It hands configure() only the callbacks it is
  given (`helpConfigOf()`), so a Help with only `list` keeps a `submit` your own script set. It configures again only when
  a callback is a new function: memoise them (`useCallback`), or an inline arrow configures on every render. ui posts nothing itself: where a report goes is the
  product's.
- A tooltip is an overlay too (above, under Inputs); a menu is the bar's or the shell's, never a
  dialog.
- **`Menu`** (`@forspring/ui/react`, D-165) is a button's list of actions in a React app: a row's "...", a toolbar's
  "Eksporter", a user menu of the app's own. `<Menu open onOpenChange onSelect>` holds one **`MenuTrigger`** (a real
  button, `ghost` unless given `className`; a row's "..." is `className="ghost small icon-only row-menu"` with an
  `aria-label`), then **`MenuItem`**s (`value`, `href` for one that goes somewhere, `destructive`, `disabled`) and
  **`MenuSeparator`**s, all direct children. It is controlled: keep `open` in state and set it from `onOpenChange`;
  `onSelect(value)` is called when an item is chosen, and the menu then closes. It does the menu button pattern for you:
  aria-haspopup, aria-expanded and aria-controls on the trigger, the arrows, Home, End and a letter to move, Escape and a
  choice put focus back on the trigger, Tab and a press outside close it. The panel is a popover in the top layer, so a
  table's frame never cuts it, placed under the trigger and flipped above when there is no room. Put the destructive item
  last, after a separator; prefer leaving an item out to showing it `disabled`, and if you show it, say why in its words.
  The classes (`.menu-panel`, `.menu-item`, `.menu-item-danger`, `.menu-separator`) are the kit's: an app that draws its
  own menu uses them, not a look of its own.
- **A Select whose list the app draws** (D-197), for a single-page app (a shadcn Select): classes only, no helper and no script,
  because a server-rendered page keeps the native `<select>` (`field({ control: "select" })`). **`button.select-trigger`** is a real
  button with the native select's look (the field's box, the chevron, 44 px; `.small` is 32 px). The app sets `role="combobox"`,
  `aria-haspopup="listbox"`, `aria-expanded` and `aria-controls`; the kit draws `aria-invalid="true"` as the danger border,
  `disabled` muted, and `data-placeholder` (nothing chosen) in the muted words. **`.select-listbox`** (`role="listbox"`) is the
  menu panel's surface (`--popover`, `--radius-card`, the overlay shadow), eight rows at most and then it scrolls; the app places
  it. **`.select-option`** (`role="option"`) is a row with the menu row's height, corner and inset: `aria-selected="true"` shows a
  check mark and a heavier weight (never colour alone), `aria-disabled="true"` the muted words, and the row the app marks
  `data-active` (the arrows, `aria-activedescendant`) the menu's wash and a ring. No search and no typing in the trigger.
- **`Tabs`** (`@forspring/ui/react`, D-165) switch between views of one thing on one page (a customer's overview,
  contacts, invoices), never between pages (that is the nav) and never a setting (that is `segmented()`).
  `<Tabs value onValueChange>` holds a **`TabList`** (`aria-label` or `aria-labelledby`) of **`Tab`**s (`value`) and a
  **`TabPanel`** per tab with the same `value`. The arrows move and choose at once, Home and End go to the ends, only the
  chosen tab is in the Tab order; every panel is drawn (hidden but the chosen), so a half-filled form keeps its text. The
  chosen tab is ink with the accent's 2 px rule under it, never colour alone. The row does not wrap: on a phone it scrolls
  sideways and each tab is the touch floor tall. Classes: `.tabs`, `.tab-list`, `.tab`, `.tab-panel`.

### Micro-interactions (D-53)

Seven small signs that something is happening. Each works with no script; the script, where there
is one, only makes it live. Put the scripts on the page once (`buttonScript()` and the others write
the tag with the CSP nonce, or serve the `*_SCRIPT` text as a file); they listen on the document, so
markup React draws later works too.

- **`button({ progress })`** is a submit that says it is working and then that it is done. The server
  can draw `state: "working"` or `"done"`; with **`buttonScript()`** (**`BUTTON_SCRIPT`**) a submit sets
  "working" itself, and the product sends a bubbling `ui:button-done` (or `ui:button-working`,
  `ui:button-reset`) on the button or its form when the work ends. The button stays focusable, a
  second press is ignored, and the change is announced once through its status region. Use it for a
  save or a publish that takes more than a moment, not on every button.
- **`ActionButton`** and **`LinkButton`** (`@forspring/ui/react`, D-169) are the button for a React app: real components with
  `onClick`, `children`, `ref` (a prop in React 19), `className` after the kit's classes, and `data-*` and `aria-*` passed to
  the element, drawing button()'s own classes. `<ActionButton variant="primary" | "ghost" | "secondary" | "danger" | "success" | "warning" | "critical" size="default" | "small" type="button" | "submit" | "reset" busy disabled iconOnly aria-label>`:
  `type` is "button" unless given, `busy` sets `aria-busy`, draws the spinner and ignores a press with no script (the button
  stays focusable), and `iconOnly` needs an `aria-label`. `secondary` is the kit's ghost (the only quiet bordered look it has).
  `<LinkButton href>` is the same for navigation, an `<a class="button">`. The old `Button` (button()'s markup, no handlers) stays.
  **`asChild`** (both): the one child element is the button, with no element of ours around it (Radix Slot's way):
  `<LinkButton asChild variant="ghost"><Link to="/sites">Åbn</Link></LinkButton>` draws the router's own `<a>` with
  `class="button ghost"` and keeps its href and navigation. The child takes the kit's classes, then `className`, then its
  own; its own props win; an `on*` handler runs the child's first, then ours unless the child prevented the default; both
  refs get the element. A `<button>` child keeps button()'s markup (no `button` class, `type="button"` unless given);
  anything else takes `class="button ..."`, and `disabled` on it is `aria-disabled="true"` with the press stopped (the
  link does not navigate). `busy` puts the spinner inside the child, before its words (D-169).
- **`ActionDialog`** (`@forspring/ui/react`, D-170) is the dialog for a React app: dialog()'s markup and rules as a
  controlled component, with no page script. `<ActionDialog open onOpenChange title description lang onConfirm
  confirmLabel cancelLabel destructive busy>{body}</ActionDialog>`: `open` opens it as a modal (`showModal()`, so the
  page behind is inert, focus is trapped and the backdrop dims), the safe action first and focused, the confirm after it.
  Escape and the safe action call `onOpenChange(false)`; the parent sets `open`. `onConfirm` is called on the confirm
  and the dialog stays as `open` says: close it there, after the work (`busy` meanwhile) or at once. A press on the
  backdrop does not close it. On close focus goes back to the element that opened it and the forms inside are reset.
  `confirmLabel` is required with `onConfirm` and says what it does ("Slet tabellen"); the safe action is "Behold" /
  "Keep" when `destructive`, else "Luk" / "Close", unless `cancelLabel` says better. `destructive` makes the confirm the
  danger button and the dialog an alertdialog described by its body; `description` is a sentence under the title and the
  dialog's description. A plain-text body is a paragraph. Other props (`id`, `className`, `data-*`) go on the `<dialog>`.
  **`dialogWords(lang)`** (`@forspring/ui/html`) returns those two default words.
- **`changedValue()`** wraps a value (a table cell's text, a stat) that has just changed, so it is
  tinted and the tint fades. **`changedScript()`** (**`CHANGED_SCRIPT`**) tints any node a product
  marks by sending `ui:changed` on it. A value that changes under the person's eyes (a live count),
  not one that was always there.
- **`toast({ undo })`** says what happened and offers Undo as a POST form (**`toastScript()`** adds
  the time left, pause on hover and focus, and Escape). Use undo for what is reversible and cheap
  (archive, move, hide). A destructive or outward action (delete, send, publish, spend) keeps its
  confirm (`confirmDestructive()`); this helper never decides which actions may skip one.
- **`table({ selectable })`** adds a checkbox column and a form around the table and its actions.
  **`tableSelectScript()`** (**`TABLE_SELECT_SCRIPT`**) adds drag-select, Shift+click, Shift+Arrow and
  Shift+Space, and the count in a live region.
- **`holdToConfirm()`** is the confirm's trigger that, on a coarse pointer, can also be held for a
  second to act without the dialog. A tap, the keyboard, a screen reader and a mouse all go to the
  confirm. Put **`holdScript()`** (**`HOLD_SCRIPT`**) on the page; the server still checks the CSRF
  token and what the confirm checks. Only for a danger action that already has a confirm.
- **`cutoff()`** is a deadline chip ("Cut-off in 1 h 20 min", warning under `warnWithin` minutes,
  "Cut-off passed" after). **`countdownScript()`** (**`COUNTDOWN_SCRIPT`**) updates it each minute from
  the browser's clock. **`sortByCutoff()`** puts the rows nearest their cut-off first, and
  **`timeLeft()`** is the words alone.
- **`progress()`** is a bar that tells the truth: 0 of 10 is an empty track and only `value === max`
  is full. Give it the product's words ("0 of 10 locked").

### Icons

- **`icon()`** draws one of **`ICON_NAMES`** (Lucide's, vendored). Beside words it is decoration and
  takes no label; standing alone (a toolbar button) it needs words, through the button's `ariaLabel`
  or `icon(name, { label })`. An icon never carries meaning the words beside it lack, and a new icon is
  Lucide's own drawing added to `src/icons/`, not one drawn here.
- **`@forspring/ui/icons`** is for a client bundle that draws a few fixed icons (D-40): import the
  ones you draw (`iconChevronLeft`, `iconCalendar`, … one per name, prefixed `icon`) and draw them with
  `iconSvg(paths, { label? })`, which writes the same bytes as `icon()`. A bundler leaves the rest
  out. A name known only at run time (an app's nav) needs `icon(name)` and the whole table: draw that
  where the HTML is made, not in the client. Keep the Lucide notice: let the bundler move legal
  comments to a file of their own if they weigh too much inline.
- **In a menu,** an icon sits before the item's words and never replaces them; the menu works with
  every icon removed. An app's pages take the kernel's default for their kind (file-text, kanban,
  chart-gantt, calendar-days, calendar-range, square-pen, file-diff, paperclip, chart-column, list,
  layout-dashboard). An author who picks one picks from the pinned set (building-2, users-round,
  calendar-heart, wine, shirt, truck, package, receipt, house, store, briefcase, wallet,
  shopping-cart, map-pin, inbox, clipboard-list), one per item and no two items alike. A name
  outside the set is a request to add it here (D-39), not a reason to draw one.
- **Icons are all or none per menu group.** A group draws icons only when every item in it has one
  (authored, or a default whose page kind is the only one of its kind in the group) and no two
  match; otherwise the whole group is words only. A column where some items have a glyph and some
  don't reads as a mistake. An authored icon draws as written; a duplicate turns its group to words
  only, and the screens check flags it so the author sees why.
- **`MenuItem.icon`** draws that rule for you (D-40): give each item an `icon` and `menuBody()` /
  `shell()` apply all or none per group. Resolve a kernel default to a name before you pass it.

### Brand

- **`mark()`** is the doll inline. The bar draws it already, so a product rarely needs it; when it
  does (a sign-in card, an email), it is never recoloured or redrawn: its colour is `--mark`. It
  carries `width` and `height` of 28 px (`--space-7`), so a page whose stylesheet failed to load shows
  a small doll, not one the size of the window; size it with CSS.
- **`fontFaces()`** builds the `@font-face` rules when you serve the package's `fonts/` from your own
  path and inline your CSS; with a bundler, import `fonts.css` instead.
- **`faviconFor()`** and **`faviconLinks()`** write a product's favicon and manifest links when you
  don't use `shell()` (a React app's `index.html`). **`DEFAULT_BRAND_BASE`** is where `shell()` expects
  the brand files, under the package's version.

### Marketing pages and slides on a page (`marketing.css`, D-295)

A public page, never a console: load `@forspring/ui/marketing.css` last, after `components.css`. The page needs no CSS of its own.
A console does not load it, because `.price`, `.quote` and `.hero` are words a product uses for its own things. The design book shows
each class working and has a whole page to start from: [the marketing page](https://design.forspring.ai/12-agenter#markedssiden)
and [the slides page](https://design.forspring.ai/09-slides). Audit both with `--marketing` (section 9).

- **The page:** `.bands` on `main`, and one `section` with `.band` per part, its content in a `.wrap`. Every second band takes
  `.alt` as well, the muted surface. The page's footer stands a section step under `main` with no class, and right under a last
  band that has `.alt`.
- **The top:** `.hero` on the first band: the page's h1 on the marketing ladder, a `.lede` and the one coloured button. The same
  button may stand again in the last band, with the same words and address (`one-cta`).
- **Cards:** `.three-cards` on an `ol` (steps), a `ul` (a list with no order) or a `div` (prices) with three `.card`s, one column on a
  phone. The cards share their rows, so a price on two lines moves the text in all three. A price is a `p` with `.price`:
  Archivo, never the condensed face.
- **A quote:** `.quote` on a `figure` with a `blockquote` and its source in a `figcaption`.
- **Questions:** `.faq` on a `div` of `details.explain`, at most 860 px wide.
- **Slides on a page:** `.slides` on a `ul`, `.slide` on each `li`, 16:9 or taller. Inside: `.slide-topic` (the topic, never the type's
  name), `.slide-number` on a `strong` with `.slide-source` under it, `.slide-cols` for two columns and `.slide-logo` on the title
  slide's logo. A deck for a screen is something else: `pnpm slides new` (D-271).

`forspring-ui-check overrides` counts these classes as the kit's only in a product whose files load `marketing.css`.

### React components (D-206)

The names `@forspring/ui/react` exports are a recorded list (`REACT_EXPORTS` in test/react-exports.test.ts): add, never
rename, so an import by name survives a kit bump. One line each: the name, what it draws, its decision.

| Name | What it draws | Decision |
| --- | --- | --- |
| `Bar` | the bar: wordmark, switchers, help, user menu | D-136, D-143 |
| `Help` | the help button and its panel alone | D-136 |
| `ChooseOrg` | choose an organisation page | D-5 |
| `OrgPicker` | the sign-in org list, one POST form per org | D-5 |
| `NoOrg` | no organisation yet | D-5 |
| `Refused` | a refusal by its reason | D-5 |
| `AccountUnavailable` | the account not answering | D-5 |
| `ConnectAgent` | connect an agent panel | D-19 |
| `Actions` | an action row: primary first, destructive apart | D-41 |
| `Dialog` | a native dialog, closed, opened by the page script | D-23 |
| `ActionDialog` | the controlled dialog with `open`, `onOpenChange`, `onConfirm` | D-170 |
| `ConfirmDestructive` | the destructive-action confirm | D-23 |
| `Approval` | an agent's request for approval | D-24 |
| `Diff` | a change to fields or text | D-24 |
| `Explain` | "why Spring did this", in a details element | D-24 |
| `Segmented` | one choice among a few, real radios | D-148 |
| `MultiCombobox` | several choices from a searchable list | D-154 |
| `ControlledMultiCombobox` | the same list with the chosen values in the app's state (`value`, `onValueChange`) | D-220 |
| `Revisions` | a history of versions | D-148 |
| `Table` | a table in its frame, with search, filters, paging | D-25 |
| `Pagination` | "1–6 af 248" with Previous and Next | D-25 |
| `Toast` | the message after a POST | D-26 |
| `ToastRegion` | several toasts stacked at the bottom | D-26 |
| `Tooltip` | a button and a native popover | D-26 |
| `Icon` | one of the package's icons, inline SVG | D-26 |
| `ErrorSummary` | a failed submit's summary, focused on mount | D-30 |
| `Button` | button()'s markup, no handlers | D-53 |
| `ActionButton` | the button for an app: `onClick`, `busy`, `asChild` | D-169 |
| `LinkButton` | a link that looks like a button, `asChild` | D-169 |
| `ChangedValue` | a value that just changed, tinted | D-53 |
| `HoldToConfirm` | a danger action held for a second on a phone | D-53 |
| `Cutoff` | a cut-off chip | D-53 |
| `Progress` | an honest progress bar | D-53 |
| `Menu`, `MenuTrigger`, `MenuItem`, `MenuSeparator` | a button's list of actions | D-165 |
| `Tabs`, `TabList`, `Tab`, `TabPanel` | tabs over views of one thing | D-165 |
| `fromHtml` | any helper's Html (one outer element) as a React element | D-17 |
| `helpConfigOf` | the `configure()` argument for a Help's callbacks | D-136 |

### AppSpring blocks (`@forspring/ui/blocks`, D-238)

Page-level blocks for a React app on shadcn/ui and `@forspring/ui/shadcn-theme.css`, built from shadcn's new-york-v4 parts (vendored as source in `src/blocks/ui/`, no `@radix-ui`, `class-variance-authority` or `clsx`). The classes are Tailwind v4 strings: let your Tailwind scan `node_modules/@forspring/ui/dist/blocks`, and load `tokens.css`, `fonts.css`, `components.css` (the bar is the kit's) and `shadcn-theme.css`. Put `data-kit` on the app's root if it has one: both blocks draw their own `data-forspring-ui` island.

| Export | Use | Decision |
|---|---|---|
| `AppShell` | the app bar and `<main id="main" class="wrap">`: `product`, `orgs` (name, `role` AccessLevel, `href`, `current`), `user` (`UserMenu`), `lang` (`da` or `en`), `products`, `help` (`{ href }` or the help panel's options), `peopleHref`, `path`, children. It is `Bar` of `@forspring/ui/react` (details menus, the phone's two rows, D-236): no script, no Radix. In a `[data-kit]` app its main starts `--page-top-gap` (24 px) under the bar and its blocks stand `--rhythm-flow` (24 px) apart, as the kit's own main | D-238, D-264 |
| `PageHeader` | the page's one h1: `title`, `lede`, `back` (the kit's `.back`), `primary` and `secondary` actions (shadcn `Button`; `href` draws a link), `status` (a `Badge` with its word). Actions stack at 560 px and under, each full width and 44 px. `compact` (D-268): back link, title and actions on one line, as `pageHeader({ compact })` | D-238, D-268 |
| `Button`, `Badge`, `buttonVariants` | shadcn's `data-slot="button"` and `"badge"` parts with `data-variant` and `data-size` as `shadcn-theme.css` reads them; `asChild` as `LinkButton`'s | D-238 |
| `barOptionsOf` | the `bar()` options an `AppShell`'s props draw, for a test | D-238 |
| `DataTable` | typed `columns` (`key`, `header`, `cell`, `align` start or end, `sortable`, `rowHeader`) over `rows` with a `rowKey`; a controlled `sort` and `onSortChange` (asc, desc, none); `rowActions` (one small button, from two the kit's row menu); `empty`, `loading` and `filters` slots; `paging` (`page`, `pageSize`, `total`, `onPageChange`, shown as "Showing 1–6 of 48"). A labelled, focusable scroll region, `th scope`, numbers at the end in tabular figures | D-241 |
| `FormBlock`, `FormField` | a form with an optional fieldset and legend, an error summary at the top (role alert, a link to each field, focus on a new list), and the save bar at its end (Save, Cancel; not sticky). `FormField` wires label, hint, error (`aria-describedby`, `aria-invalid`) for one `Input`, `Textarea`, `Select` or `Checkbox`. `pending` disables the buttons and shows a spinner in Save without changing its width. 16 / 8 / 4 px rhythm | D-241 |
| `ActionButton` | the button of an AppSpring action: `offer` `legal` (dry run `onDry`, preview, Commit or Cancel, `onCommit`, pending and error with Retry), `refused` (aria-disabled, focusable, the `reason` on a line under it) or `hidden` (nothing) | D-241 |
| `TypedValue` | one value by `kind`: `money`, `date`, `datetime`, `number`, `file`, `text`, `boolean`, `withheld` (a word and a lock, never the value); `lang` `da` or `en`; empty is an en dash with "no value" for a screen reader | D-241 |
| `Input`, `Textarea`, `Select`, `Checkbox`, `Label` | shadcn's field parts (`data-slot`), vendored in `src/blocks/ui/field.ts`; `Select` is the native select | D-241 |
| `NavTabs`, `NavBar`, `SideNav` | one family of in-app navigation: `label` (the nav's accessible name) and `items` of `{ label, href, current?, count?, disabled?, icon? }`; real `<a href>` links, the current one `aria-current="page"`; `SideNav` also takes `groups` and `menuLabel` and folds into a `details` disclosure at 560 px and under | D-242 |
| `RefusedState` | what an app shows when something is refused: `reason` (a code of `src/refusals.ts`), `lang`, optional `title`, `text`, `fix`, `action`; the kit's warning notice with the kit's own words; `assertive` makes it `role="alert"` | D-242 |
| `EmptyState` | `title`, `text`, `icon`, `primary`, `secondary` (link buttons), `compact` for inside a table or panel | D-242 |
| `StatStrip` | 2 to 6 `stats` of `{ label, value, hint?, delta?, status? }` in a `dl`; the value is the caller's string; a delta carries its direction as a glyph and a hidden word | D-242 |
| `ApprovalCard` | a pending change waiting for yes or no: `title`, `requestedBy`, `facts`, `status` (a word), `approve` and `decline` (a `form method=post` with no handlers, buttons with `onApprove` and `onDecline`) | D-242 |
| `ConfirmDestructive`, `HoldToConfirm` | an alertdialog with Cancel focused first and an optional `typeToConfirm`; a button that fires only after a hold (pointer, Space or Enter, 800 to 5000 ms) | D-242 |
| `FilterBar` | a `form method=get role=search`: a search field, up to four native selects, applied-filter chips with "Remove filter X", a polite count, Clear | D-242 |
| `ToastRegion` | a fixed live region (polite and assertive) for toasts the caller owns; an `action` makes the undo pattern, held at least 8 s, paused on hover and focus | D-242 |
| `RecordView` | one record: `facts` (TypedValue kinds; a withheld fact never carries its value), `sections`, `tabs` (links or controlled), `offers` (ActionButtons: legal, refused, hidden), `lang` | D-243 |
| `CalendarGrid` | a month or week as a `role="grid"`: `view`, `date`, `today` (passed in), `events`, `maxPerDay`, `onDate`, `onEvent`, `lang`; Monday first, arrow-key navigation, the selected day listed in full below | D-243 |
| `SpringChatPanel` | Spring's chat panel: `messages` (an `approval` draws an ApprovalCard), `onSend`, `pending`, `error`, `onRetry`, `lang`; `role="log"`, Enter sends, Shift+Enter a new line. Built on shadcn's chat parts: each message is a `Message` with a `Bubble` (yours muted at the end, Spring's ghost across the row), the working line a `Marker` with the kit's `.spring-chat-shimmer`; the log is the kit's own with MessageScroller's `data-slot` names (no `@shadcn/react`). A server page draws the same chat with `springChat()` | D-243, D-272 |
| `Message`, `MessageGroup`, `MessageAvatar`, `MessageContent`, `MessageHeader`, `MessageFooter` | shadcn's conversation row (June 2026 chat parts), vendored in `src/blocks/ui/message.ts`: `align` `start` or `end`; `MessageHeader` takes `asChild` (a kit addition). For a chat of your own; `SpringChatPanel` already uses them | D-272 |
| `Bubble`, `BubbleContent`, `BubbleGroup` | shadcn's message surface: `variant` default, secondary, muted, outline, ghost or destructive (no `tinted`: its colour is computed, no role names it), `align`; `BubbleContent` takes `asChild`. No reactions part | D-272 |
| `Marker`, `MarkerIcon`, `MarkerContent` | shadcn's status line in a conversation: `variant` default, separator (a labelled break) or border; `MarkerIcon` is hidden from a screen reader, the content says it. Put `spring-chat-shimmer` on the content of a live status | D-272 |
| `BoardLanes` | lanes of cards: `lanes`, `onMove`, `label`, `lang`; every card has a "Move to..." select (no drag needed), lanes scroll inside themselves | D-243 |

The names it exports are a recorded list (`BLOCK_EXPORTS` in test/blocks.test.ts): add, never rename.

## 3. Spacing and surfaces

The defaults carry the rhythm, so markup with no class comes out right (D-41). Don't add margins of
your own between blocks; if a screen needs a different gap, it is a token and a decision first.

- **The page's top gap (D-121):** `--page-top-gap` (24 px) is the empty band between the app bar and an app page's first line, at every width. ui's `main` reads it; a product that draws its own shell under the bar (AppSpring's `.sp`, a console) reads `var(--page-top-gap, var(--space-6))` and adds no flow margin on top of it. A narrow card page (`main.narrow`) keeps its own top.
- **The measure (D-134):** running text sets at most `--layout-measure` (448 px, about 65 characters of body text; `layout.measure` in `@forspring/ui`). A paragraph takes it with no class, so a wide `main` keeps its tables and forms at full width while its paragraphs stop at the measure; text wraps with `text-wrap: pretty` (no lone last word). Put a block of running text that is more than paragraphs (a rendered document, a list or a quote between paragraphs, a description list) in **`.prose`**, which holds the whole block to the measure. A centred block of text centres its paragraphs itself (`margin-inline: auto`). Never widen a paragraph past the measure with a `max-width` of your own; `ui-audit`'s `measure` reports a block over 80 characters a line.
- **The rhythm tokens:** `--rhythm-field` (a label to its control), `--rhythm-help` (a control to its
  hint or error), `--rhythm-stack` (between fields, and the parts of a form), `--rhythm-flow` (between
  blocks in `main`, a section, a card or a dialog body), `--rhythm-section` (between a page's
  sections) and `--rhythm-actions` (inside a button row, and the least gap two controls may have).
  In code they are `rhythm` in `@forspring/ui`.
- **What they space with no class:** the children of `main`, a plain `section`, `.card` and a dialog's
  body sit `flow` apart; the parts of a bare `form` sit `stack` apart; `field()` puts `field` under
  its label and `help` over its hint. Paragraph to paragraph keeps the paragraph's own margin, and a
  heading binds to what follows. A class of your own on the container takes it out of the defaults.
- **Surfaces:** the page is the paper; panes (the bar, the sidebar, cards, lists, tables, dialogs,
  popovers) are the card surface on it, a visible step lighter in light and darker in dark. Soft
  (`--muted`) is an inset on a pane: a table head, a hover row, a disabled field. Put a block that
  reads as a unit in a `card()`, never a bare `section` with a background of its own.
- **A shadcn table's header (D-258, D-261):** `shadcn.css` keeps a table's first column sticky and opaque. Colour a header on its
  cells, the `th` (the class on `TableHead`: `bg-muted` or a surface of your own), not only on `thead` or its `tr`. A class on
  every `th` reaches the sticky first cell too, from Tailwind's utilities layer, so the row is one surface; with no class the header
  is the card. A colour on `thead` or `tr` shows behind the other cells only, and the first cell paints the card. A header that
  sticks at the top (`sticky top-0 z-10`) takes the kit's stack in the table: its cells over the body (2), its first cell over them (3).
- **A divider is `<hr>`, with no class (D-296):** one line in the border role, the flow step on both sides, as wide as its column.
- **A table's own surfaces (D-292):** the header cells stand on `--table-head`, the row under the pointer and the row a link pointed at on
  `--table-hover`. Both are the soft surface (`--muted`) unless you set them. A product that uses `--muted` as a text tone sets these two.
- **Links and buttons on a filled surface (D-292):** inside `.notice`, `.strip` and barecn's `.alert` a link and every button variant take
  their colours from the surface, so its text can hold them with no CSS of yours. On the amber (a warning) they take its one ink. A card, a
  table or a dialog inside the surface keeps the page's colours. Take your own stand-in rules for this out when you pin this version.
- **Colours** are the tokens of the theme the page is in (D-99): `ui-audit`'s `palette` rule holds every background, border and text colour to that theme's token colours (a light-only colour on a dark page is a finding); `palettes()` in `@forspring/ui/audit` returns them per theme. Use the roles (`var(--primary)`, `light-dark()` of two tokens), never a hex.
- **Menus and popovers** open next to their trigger, below it or above when there is no room, inside
  the window, with no script: use the bar's menus and `tooltip()`, never a panel positioned by hand. A
  React app uses `Menu` (D-165), which places its panel that way itself.
- **Labels** sit in the middle of their control by their ink, cap top to baseline, which ui's font
  faces (`fonts.css`, `fontFaces()`) make true at every size (D-42). Never nudge one with padding.
- **Nothing is cut**: a label wraps, or its box says the cut is meant (an ellipsis, a line clamp, a
  scroller); nothing runs out of its box or past the window.
- **A menu's rows share one inset**: its rows, toggles and buttons take the panel's padding and add none
  of their own, so their hover surfaces and edges line up (D-76).
- `ui-audit` checks all of it: `control-text-centre`, `off-scale`, `clip` and `menu-row-inset` are errors
  (D-42, D-76); `control-gap`, `stack-rhythm`, `popover-anchor` and `surface-distinct` warn (D-41); `form-rhythm` is an error (D-87).

## 4. Forms

A form is server-rendered, posts, and the server decides. The browser's checks are a courtesy.

`ui-audit`'s `field-shape` (warning, D-94) holds every input, select and textarea to ui's field sizes (height, corner, border, type, inline padding): draw one with `field()` or `.field`, not by hand.

`ui-audit`'s `field-border` (error, D-265, WCAG 1.4.11) holds the edge of every input, select, textarea and select trigger (its border, or its fill when it has no border) to 3:1 against what it sits on. The kit's field is that (`--input`, the palette step `line-input`); a field you restyle with a paler border is a finding.

`ui-audit`'s `customer-words` (warning, D-95) reports Executor, connector and Danish forbindelse in what a customer reads: say Integration (brand/voice.md section 6; the design book's [Sådan skriver vi](https://design.forspring.ai/08-sprog)). Mark another product's own label (claude.ai's "Add custom connector") `data-third-party-words`.

`ui-audit`'s `grid-orphan` (review, D-97) points at a grid of three or more columns whose last row holds one item: fill the row, change the column count at that width, or let the last item span the row.

`ui-audit`'s `ai-slop` (warning, D-100) points at phrases that read as machine-written copy, in English and Danish (brand/voice.md section 3; the design book's [Sådan skriver vi](https://design.forspring.ai/08-sprog)). The Danish list includes the stock phrases of D-133 (`dette-kunne`, `styrke-position`, `paalidelig-partner`, `effektiv-fyld`, `chatbot-anbefaling`). Rewrite them; mark a quote or a deliberate line `data-slop-ok`. It reads each paragraph, list item, heading, `td`/`th`, caption, label and button, and an element with `role` cell, gridcell, rowheader or columnheader (D-128); text sitting directly in any other element (a div, a span) counts as a block too, with a `strong`, `em` or `a` inside it read as part of it (D-129). `collectSlopBlocks` (in `@forspring/ui/slop`, for tools that parse HTML without a browser) uses the element tree and attributes only: hidden is `[hidden]`, `aria-hidden`, inline `display:none` (plus `checkVisibility` when the DOM has layout and the config sets `layoutHidden: true`, as ui-audit does).

`ui-audit`'s UI basics (D-108, D-110): `check-shape`, `row-action-centre`, `control-padding`, `line-clip`, `viewport-spacing` (a margin or padding in vh, vw or another viewport unit: use a `--space` token, D-125), `radius-consistency` (a card, panel or menu takes a `--radius-*` token, never a literal radius, and surfaces side by side share one radius; an inner box nested in a surface may be smaller, D-130), `measure` (a paragraph, list item, description or quote of two lines or more sets over 80 characters on a line: put it in `.prose` or hold it to `var(--layout-measure)`, D-134), `row-action-size` (a table or list row's action: use the small button in rows, centred on the row's first text line or the middle of its text; a row's height comes from its content, D-135), `orphan-glyph` (keep a link and its arrow or chevron on one line: `white-space: nowrap` on the link cell, D-135), `button-gap` (a row's action buttons the actions gap, 8 px, apart: one `.actions` group, D-135), `hit-area` (an error on a platform-drawn part, D-144; at 560 px and under or on a coarse pointer every control takes a 44 x 44 px tap: ui's small, ghost and icon-only buttons and chips do through an invisible `::after`; your own classed button needs `min-height` and `min-width` of `var(--control-touch)` or a `::after` of that size, D-138; a bare checkbox or radio is not read yet), `looks-like-control` (an error on a platform-drawn part, D-144; a box that is no control must not have a border and the button's radius: use `orgBadge()` for an org's mark, `.tag` or `.chip` for a label, D-139), warnings on an author's own element (a raw class of your own in `main`) and errors on a platform-drawn part (inside the kit's bar, sheet, dialog, help panel or notice, under a `data-platform-*` mark, or with only the kit's classes: D-144); `one-sided-border` (no accent bar: a box with a border on one side only, 2 px or wider or coloured, is an error on a platform part and a warning on your own element; a 1 px neutral divider and a tab or nav underline are fine, but a 1 px neutral quote line beside padded text is not, D-144), `face-by-role` (Archivo Condensed only on headings at 700 to 900, never on running text, a label or a button; Space Mono only in `code`, `kbd`, `samp`, `pre`, `[data-mono]` and the upper case 13 px marketing eyebrow, D-160; `[data-specimen]` skips this rule for a type specimen (a brand or type guide), never for running product text), `bar-overlap` (no bar item overlaps another, its text runs under none, none runs past the window) and `bar-one-look` (the bar's buttons are all bordered or all borderless: `button({ bar: true })`, D-142), always errors; `control-radius` and `control-height` (D-155, always errors: the controls of one container, the nearest `.card`, `.panel`, `dialog` or `main`, else the form, share one corner, `var(--radius-control)`, and the kit's controls share one height, `var(--control-height)`, apart from the small variant, class `small` or `var(--control-height-small)`; read-only tags and badges stay pills, a pressable `.chip` takes the control radius; a control drawn as a pill, a corner of half its height or 999px, is a finding even alone or when all its neighbours are pills, D-217); `--basics-error` makes them errors in CI once your pages are clean (D-110). A page that is not ui-audit's (a frame, a region) runs the same checks with `@forspring/ui/basics-measures`. `bar-gap` (D-121) reports more than `--page-top-gap` (24 px) plus 1 px of empty page between the app bar and the first content (page and frames); a product that runs the basics in its own frame imports `barProbe` and `barGapFindings` from `@forspring/ui/basics-measures` (probe the page and each direct frame, then combine). Every basics finding is an error by default, on your own element as on the kit's (D-157; `kit-class` is for review); `--basics-error` changes nothing and no option drops a basics rule. A false alarm gets a waiver in your repo's `.forspring-ui-allow.json`: `{ rule, page, selector, reason, owner, tick }`, a reason of 20 characters or more that says what the rule misreads ("kit noise", "false alarm" and "by design" are refused), an owner and a tick. Each run lists the waivers it applied with their reasons and any stale one, and ends with "errors E, warnings W, for review R, waived V". A page that is not ui-audit's (a frame, a region) runs the same checks with `@forspring/ui/basics-measures`. `bar-gap` (D-121) reports more than `--page-top-gap` (24 px) plus 1 px of empty page between the app bar and the first content (page and frames); a product that runs the basics in its own frame imports `barProbe` and `barGapFindings` from `@forspring/ui/basics-measures` (probe the page and each direct frame, then combine).

The text rules (D-256, brand copy rules from the Forspring Visual Identity V1, Danish rule name in the finding's note): run on the visible text of the real page, not its source; each skips `code`, `kbd`, `samp`, `pre`, `script`, `style`, `textarea`, `option`, hidden elements, `[data-user-content]` and `[data-third-party-words]`. `em-dash` (an em dash anywhere, or an en dash with a space on both sides; an unspaced range such as 10–16 is fine, "tankestreg"), `exclamation-mark` (an exclamation mark in text, a placeholder, alt, title, aria-label or the meta description, "udraabstegn"), `emoji` (anything with the Unicode Extended_Pictographic property, and flags; the copyright, registered and trade mark signs, the information sign, arrows, the small play and square marks and ★ ✓ ✗ draw as text and pass unless U+FE0F follows, "emoji"), `heading-number` (an h1 to h6 or `role="heading"` that starts with "1.", "2)" or "1.1"; "3 ting du skal vide", "24 timer" and "24. december" pass, "overskrift-nummer"), `alt-text` (an `img` with no alt attribute, a `role="img"` with no aria-label, aria-labelledby or svg title, and an `input type="image"` with no alt are errors; a vague alt on an image input or a vague aria-label on a `role="img"` is review; an `img`'s own vague alt is `alt-says-nothing`, "alt-tekst"), `product-name` (also the Danish genitive Forsprings, and alt, title, aria-label, placeholder and the meta description, "produktnavn") and the advice rules `heading-comma` (a comma in a heading, a decimal comma such as "2,5 mio. kr." excepted, "overskrift-komma") and `many-commas` (a sentence with four commas or more outside decimals, parentheses, numbers and the abbreviations kr., fx., bl.a., f.eks., m.fl.; a sentence broken by an inline tag counts as one, "mange-kommaer"); these two are review, and off unless the run has `--comma-advice` (our own Danish headings and long sentences would fill every page's report). The one mark is `data-example-wrong` on an element that shows a wrong example on purpose (the design book's do-not examples): the rules skip it and the run adds one `text-opt-out` review line with the count. `data-tjek` is not a mark: any use is a `text-opt-out` error. There is no other way out; fix the text, or report a false alarm.
`ui-audit`'s UI basics (D-108, D-110): `check-shape`, `row-action-centre`, `control-padding`, `line-clip`, `viewport-spacing` (a margin or padding in vh, vw or another viewport unit: use a `--space` token, D-125), `radius-consistency` (a card, panel or menu takes a `--radius-*` token, never a literal radius, and surfaces side by side share one radius; an inner box nested in a surface may be smaller, D-130), `measure` (a paragraph, list item, description or quote of two lines or more sets over 80 characters on a line: put it in `.prose` or hold it to `var(--layout-measure)`, D-134), `row-action-size` (a table or list row's action: use the small button in rows, centred on the row's first text line or the middle of its text; a row's height comes from its content, D-135), `orphan-glyph` (keep a link and its arrow or chevron on one line: `white-space: nowrap` on the link cell, D-135), `button-gap` (a row's action buttons the actions gap, 8 px, apart: one `.actions` group, D-135), `hit-area` (an error on a platform-drawn part, D-144; at 560 px and under or on a coarse pointer every control takes a 44 x 44 px tap: ui's small, ghost and icon-only buttons and chips do through an invisible `::after`; your own classed button needs `min-height` and `min-width` of `var(--control-touch)` or a `::after` of that size, D-138; a bare checkbox or radio is not read yet), `looks-like-control` (an error on a platform-drawn part, D-144; a box that is no control must not have a border and the button's radius: use `orgBadge()` for an org's mark, `.tag` or `.chip` for a label, D-139), warnings on an author's own element (a raw class of your own in `main`) and errors on a platform-drawn part (inside the kit's bar, sheet, dialog, help panel or notice, under a `data-platform-*` mark, or with only the kit's classes: D-144); `one-sided-border` (no accent bar: a box with a border on one side only, 2 px or wider or coloured, is an error on a platform part and a warning on your own element; a 1 px neutral divider and a tab or nav underline are fine, but a 1 px neutral quote line beside padded text is not, D-144), `card-flat` (a card in flow is a 1 px `--border`, no drop shadow, no gradient fill; shadow is for what floats, `--shadow-overlay`; a focus ring on the focused element, the switch's thumb and the table wrap's scroll cue are not read, an inset 1 px edge is, D-158), `stretched-image` (a raster `img` (an svg file is not read), or an inline content `svg` (role img or a title, not aria-hidden) with `preserveAspectRatio="none"`, drawn at a box ratio more than 2 percent off its natural one is an error naming both ratios: set one side and `height: auto`, or `object-fit: cover`, `contain` or `scale-down`, D-179), `alt-says-nothing` (an `img` alt that is a file name, a short or numbered src file name, or one generic word such as "Screenshot", "Image", "Logo" or "Billede" is an error: say what the image shows, or `alt=""` when it is decoration, D-178), `focus-ring` (ui-audit only, not in `basicsMeasures()`, since it moves focus on the page; each focusable control, focused by keyboard, shows an outline or box-shadow ring of 2 px or more in `--ring` or at 3:1 on its surface; `outline: none` with nothing in its place is an error: `outline: 2px solid var(--ring)`, D-172), `accent-heading` (a heading wholly in `--primary` or an `--accent-*` colour: use one accent word in a span, never a whole heading; a notice, tag or link heading is not read, D-172), `face-by-role` (Archivo Condensed only on headings at 700 to 900, never on running text, a label or a button; Space Mono only in `code`, `kbd`, `samp`, `pre`, `[data-mono]` and the upper case 13 px marketing eyebrow, D-160; `[data-specimen]` skips this rule for a type specimen (a brand or type guide), never for running product text), `bar-overlap` (no bar item overlaps another, its text runs under none, none runs past the window) and `bar-one-look` (the bar's buttons are all bordered or all borderless: `button({ bar: true })`, D-142), always errors; `--basics-error` makes them errors in CI once your pages are clean (D-110). A page that is not ui-audit's (a frame, a region) runs the same checks with `@forspring/ui/basics-measures`. `bar-gap` (D-121) reports more than `--page-top-gap` (24 px) plus 1 px of empty page between the app bar and the first content (page and frames); a product that runs the basics in its own frame imports `barProbe` and `barGapFindings` from `@forspring/ui/basics-measures` (probe the page and each direct frame, then combine).
`ui-audit`'s UI basics (D-108, D-110): `check-shape`, `row-action-centre`, `control-padding`, `line-clip`, `viewport-spacing` (a margin or padding in vh, vw or another viewport unit: use a `--space` token, D-125), `radius-consistency` (a card, panel or menu takes a `--radius-*` token, never a literal radius, and surfaces side by side share one radius; an inner box nested in a surface may be smaller, D-130), `measure` (a paragraph, list item, description or quote of two lines or more sets over 80 characters on a line: put it in `.prose` or hold it to `var(--layout-measure)`, D-134), `row-action-size` (a table or list row's action: use the small button in rows, centred on the row's first text line or the middle of its text; a row's height comes from its content, D-135), `orphan-glyph` (keep a link and its arrow or chevron on one line: `white-space: nowrap` on the link cell, D-135), `button-gap` (a row's action buttons the actions gap, 8 px, apart: one `.actions` group, D-135), `hit-area` (an error on a platform-drawn part, D-144; at 560 px and under or on a coarse pointer every control takes a 44 x 44 px tap: ui's small, ghost and icon-only buttons and chips do through an invisible `::after`; your own classed button needs `min-height` and `min-width` of `var(--control-touch)` or a `::after` of that size, D-138; a bare checkbox or radio is not read yet), `looks-like-control` (an error on a platform-drawn part, D-144; a box that is no control must not have a border and the button's radius: use `orgBadge()` for an org's mark, `.tag` or `.chip` for a label, D-139), warnings on an author's own element (a raw class of your own in `main`) and errors on a platform-drawn part (inside the kit's bar, sheet, dialog, help panel or notice, under a `data-platform-*` mark, or with only the kit's classes: D-144); `one-sided-border` (no accent bar: a box with a border on one side only, 2 px or wider or coloured, is an error on a platform part and a warning on your own element; a 1 px neutral divider and a tab or nav underline are fine, but a 1 px neutral quote line beside padded text is not, D-144), `face-by-role` (Archivo Condensed only on headings at 700 to 900, never on running text, a label or a button; Space Mono only in `code`, `kbd`, `samp`, `pre`, `[data-mono]` and the upper case 13 px marketing eyebrow, D-160; `[data-specimen]` skips this rule for a type specimen (a brand or type guide), never for running product text), `bar-overlap` (no bar item overlaps another, its text runs under none, none runs past the window) and `bar-one-look` (the bar's buttons are all bordered or all borderless: `button({ bar: true })`, D-142), always errors; `control-radius` and `control-height` (D-155, always errors: the controls of one container, the nearest `.card`, `.panel`, `dialog` or `main`, else the form, share one corner, `var(--radius-control)`, and the kit's controls share one height, `var(--control-height)`, apart from the small variant, class `small` or `var(--control-height-small)`; read-only tags and badges stay pills, a pressable `.chip` takes the control radius; a control drawn as a pill, a corner of half its height or 999px, is a finding even alone or when all its neighbours are pills, D-217); `kit-leak` (inside an app's own kit frame, marked `data-kit`, ui's element rules reach no element outside a `data-forspring-ui` island: put ui's own markup in an island; one finding per leaking rule, D-113, D-117; `kit-class` is the review advice when a kit uses ui's class names outside an island; the parts ui's own blocks draw with ui's class outside an island on purpose are not read: AppShell's `a.skip` and `main#main.wrap`, the hidden words (`.visually-hidden`), the icons (`svg.icon`), the spinner and RefusedState's `.notice`, D-264), `control-wrap` (a button's label stays on one or two lines and a primary action's on one: shorten the label or give the button room, D-115), `text-wrap` (D-162, always an error: a heading's computed `text-wrap` is `balance` and running text's, in p, li, dd, figcaption and blockquote, is `pretty` or `balance`; the kit sets both, so only your own CSS that says `text-wrap: wrap` or a page without the kit trips it; code, pre, one-word and under-12-character text are left out); `product-name` (D-173, always an error: the suite's names are written Forspring, Spring, SiteSpring, DataSpring, AppSpring, PulseSpring, FlowSpring and BrainSpring, so "Sitespring", "SITESPRING" or "Data Spring" in visible text is a finding; "for spring", "Spring" alone, an address, a command, a flag, a link to the lower-case form, code and `data-slop-ok` are not read); `chrome-tone` (D-173, voice: [Sådan skriver vi](https://design.forspring.ai/08-sprog); always an error: no exclamation mark and no emoji in a button, link, tab, table head, label, notice, toast, dialog title or empty state; a customer's own words in `data-user-content`, `data-slop-ok` and the slop lint's other skips are not read); `skip-link` (D-200, always an error, the page only: a page with a header, nav or bar outside `main` starts its tab order with an `a` whose `href` is `#` plus the id of an element on the page, and that link is inside the window and at least 24 px wide and tall once focused; `page()` draws the kit's `.skip`, and a page with no header or nav, such as a sign-in card, is not read; in `@forspring/ui/basics-measures` it is `skipLink`, its own export and not part of `basicsMeasures()`: it reads the top document and moves focus, so call it on a page, never in a frame or region), `--basics-error` makes them errors in CI once your pages are clean (D-110). `ladder-role` (D-208, review severity, not an error: a `.tag`, a `.hint`, the page footer's text, an `h1`, an `h2` and an `h3` each sit on their one type step, read from the tokens; under `--marketing` or `--profile site` only the `h1`, against the marketing step). `edge-align` and `row-align` (D-249, always errors): one block off its siblings' edge, one item off its row. `edge-align`: in a plain block container three or more stacked blocks, all but one starting on one left edge, the odd one 4 px or more off it (a list, quote, pre, figure, details, table, form control, media, a drawn box or a block centred in its parent is indented on purpose and not read). `row-align`: in a flex row on one line (not wrapping, `align-items` not baseline, an item with its own `align-self` left out) no alignment of tops, centres, bottoms or first-line centres holds for all, and one item is the cause. Fix the margin or padding that moves it. `table-scroll-needless` and `cell-baselines` (D-250, always errors): `table-scroll-needless`: a `.table-wrap` (or a scroller holding a table) that scrolls sideways in a container capped narrower than the window, with 200 px or more of the window free to its right, and a window that could hold the table; the kit lifts the cap itself for `.app > main` and `.has-menu .wrap`, so a finding is a frame of your own (a phone, where nothing is free, and a table no window holds are not read); and at any width, a phone's included, a table that scrolls although its columns at their full width, no cell wrapped and no cell minimum, fit the frame (D-262: a cell minimum forces the scroll; the kit's first column takes `min(12rem, 33vw)` in a table of three columns or fewer, a `.phone-hide` column not counted, D-264). `cell-baselines`: in a `td` or `th` two or more inline items with text on one line whose text baselines differ by more than 1.5 px, a signal's dot and word against a link or a tag with a vertical-align or margin of your own; one fact per column, or one aligned line. `stacked-touch` (D-240, always an error): two stacked sibling blocks of one container that touch. A control or an actions row (a button, a link-button, or a block with no box of its own whose last visible child is one) with less than `--rhythm-stack` (16 px) above a card, panel, table, fieldset or other drawn box is a finding, and so is a bordered or filled box with 1 px or less above another one; each names both blocks, the measured gap and the tokens (16, 24, 48). Not read: a pair side by side, absolute, fixed or sticky, the rows inside a card or any bordered or filled parent, a table, list, `.segmented`, `details`, tab list, toolbar, menu, bar, nav or dialog, and a form control (an input above an input is the field stack, not a box). `stackedTouch` in `@forspring/ui/basics-measures` runs it in a frame. `notice-touch` (D-233, always an error): a visible `.notice` or `.toast` whose top edge is within 1 px of the bottom edge of the box above it in the same container, or that is more than 1 px narrower or wider than a bordered or filled block above it (a card, panel or table wrapper), is a finding naming both; the kit's `.notice` keeps the flow step (`--rhythm-flow`) from what precedes it and takes its container's whole width, so a page needs no margin or width of its own, and an empty `role="status"` notice draws nothing. A notice beside its card in a row and an empty one are not read. A page that is not ui-audit's (a frame, a region) runs the same checks with `@forspring/ui/basics-measures`. `one-language` (D-212, for review, never an error): on a page whose `<html lang>` is `da` or `en`, a block of 6 words or more that reads as the other language is flagged; translate it, or give it its own `lang`, which is never read; a customer's `data-user-content`, `data-slop-ok` and `data-third-party-words` are not read either; only da and en, no `aria-label`, `title` or option text. `bar-gap` (D-121) reports more than `--page-top-gap` (24 px) plus 1 px of empty page between the app bar and the first content (page and frames); a product that runs the basics in its own frame imports `barProbe` and `barGapFindings` from `@forspring/ui/basics-measures` (probe the page and each direct frame, then combine). Every basics finding is an error by default, on your own element as on the kit's (D-157; `kit-class` is for review); `--basics-error` changes nothing and no option drops a basics rule. A false alarm gets a waiver in your repo's `.forspring-ui-allow.json`: `{ rule, page, selector, reason, owner, tick }`, a reason of 20 characters or more that says what the rule misreads ("kit noise", "false alarm" and "by design" are refused), an owner and a tick. Each run lists the waivers it applied with their reasons and any stale one, and ends with "errors E, warnings W, for review R, waived V". A page that is not ui-audit's (a frame, a region) runs the same checks with `@forspring/ui/basics-measures`. `bar-gap` (D-121) reports more than `--page-top-gap` (24 px) plus 1 px of empty page between the app bar and the first content (page and frames); a product that runs the basics in its own frame imports `barProbe` and `barGapFindings` from `@forspring/ui/basics-measures` (probe the page and each direct frame, then combine).

`vague-link-text` (D-174, always an error): a link or button whose accessible name is "Læs mere", "Klik her", "Read more", "Click here", "Mere", "Details" and the like (the list is in decisions.md) says nothing out of context: name where it goes ("Læs om priserne"), or keep the words and add a visually hidden suffix, an `aria-label` or `aria-labelledby` that does. A card whose `aria-labelledby` points at its heading, `[data-slop-ok]`, the kit's `.row-menu` kebab and any `aria-haspopup` menu button are left alone. Text and motion rules (D-163, always errors, no `--basics-error` needed; the rule catalogue of Impeccable inspired them, see NOTICE): `oversized-h1` (the page's h1 is above the marketing ladder's 72 px, or its box is taller than 45% of the window, or it has over 90 characters at 40 px or more: shorten it or set it on `--text-marketing-h1`), `gradient-text` (text clipped to a gradient with a transparent fill: use a solid colour, `--foreground` or a role), `bounce-easing` (an animation or transition on an easing that overshoots, a `cubic-bezier` with y1 or y2 outside 0 to 1 or a `linear()` stop outside 0 to 1: use `--motion-ease-out`; a rotate-only infinite spinner is left alone), `tight-leading` (running text of two lines or more under 1.3 times its size: use `--leading-content-body`, 1.55; headings, one-line chrome and `line-height: normal` are left alone) and `skipped-heading` (a heading level jumps by more than one, or the first heading is below h2; headings under `[role=presentation]`, hidden ones and those in a closed `details` do not count). They run in the page and in each frame, and in `@forspring/ui/basics-measures`.

`status-needs-word` (D-176, always an error): a status is never colour alone. A mark of 16 px or less, round or square, filled with a status colour (`--success`, `--warning`, `--danger`, `--destructive`, `--signal-ok`, `--signal-warn`, `--signal-down`, `--signal-off`, `--strip-warn`; 4 px is the smallest mark) that has no text, no `aria-label`, `title` or labelled icon, and no word of 2 characters or more (or an `aria-label` on an ancestor) in the nearest ancestor within two levels (a table row, list or `main` does not count) is a finding: put the word beside it, or give an icon a label. A `.tag`, `.pill`, `.badge`, `.signal` or `.notice` that shows no text is a finding too (not an `[aria-live]`, `[role=status]` or `[aria-busy=true]` slot). Left out: a clipped shape (the kit's triangle and diamond marks), a swatch (`[data-swatch]`, `.swatch`), a legend, `[data-slop-ok]`. `statusNeedsWord` in `@forspring/ui/basics-measures`.
Brand rules (D-175, always errors, every profile): `doll-min-size` (a rendered doll or product mark under 16 px tall, 0.5 px tolerance: `svg.mark`, a `.product-mark` tile, `[data-forspring-mark]`, an image of the kit's brand files; a favicon `<link>` and an app's own logo are not read: draw it at 16 px or more) and `one-lockup` (more than one lockup in the page body, a lockup being `[data-forspring-lockup]`, a `.brand` link holding a doll or app icon, the inline logo svg, or the kit's `logo` image; a bare `.brand` or `.word` is not one; the bar's, the footer's and a `[data-lockup-sample]` figure do not count: say the rest in words). They run in the page and in each frame, and in `@forspring/ui/basics-measures` (`dollMinSize`, `oneLockup`).

The site profile (D-164, `ui-audit --profile site`; the default is `app`, the kit's own screens): for a marketing site on SiteSpring, never for a product screen. It adds five always-error rules: `suite-row` (D-201: the footer holds the row `suiteRow()` draws, Forspring first, then each product in the suite's order, linked to its site in the page's language, the page's own product plain text with `aria-current="page"`; `--product` names the own product; `suiteRowCheck` in `@forspring/ui/basics-measures`), `icon-tile-stack` (an icon tile of 24 to 64 px, rounded square, directly above the heading in three or more sibling cards: put the icon beside the heading or drop it; the kit's `.product-mark` is left out) and `kicker-above-heading` (a small tracked or upper-case label in its own block directly above an h1 to h3 in two sections or more: let the heading carry it; kit notices and one hero `eyebrow` are left out) and `one-cta` (D-203: the page's primary-filled links and buttons, whose background is the element's own `--primary`, are one call to action: one wording and one destination. The same one in the hero, the middle and the footer is fine; two or more distinct wording-and-destination pairs are one error on the first, naming each. Left out: the kit's `a.sign-in`, a submit button inside a form, `[role=tab]`, `[aria-pressed]`, `[aria-current]`, `.lang-switch` and the kit's own `[data-kit]` markup outside a `[data-forspring-ui]` island. 'The same way on every page' needs a run over several pages and is not checked; nor are email and deck) and `content-width` (D-168: at a window of 1280 px or wider a direct child block of `main` has at most about 1200 px of content plus its own side padding, the brand guideline's content width for marketing pages; a band, painted or not, is fine when what is inside it stops at 1200 px; a product screen with a full-width `main` is not read). One more, `heading-colour` (D-207, a review finding, not an error), says a heading takes `--foreground` resolved on itself: a grey or tinted h1 to h6 is reported with the role it matches (links, buttons, `--primary` headings and the kit's own are left out). In `@forspring/ui/basics-measures` they are `suiteRowCheck`, `iconTileStack`, `kickerAboveHeading`, `headingColour`, `oneCta` and `contentWidth`, not part of `basicsMeasures()`. Do not run the kit's own brand guide under `--profile site`: it shows many primary buttons on purpose. It also adds `head-unique` (D-204): no two pages of the run share a meta description or an `og:image` (two pages with the same canonical count as one); it needs several URLs or `--crawl`, and a missing tag is page-head's, not this rule's. With `--signin-url` (either profile) the page must also link the product's sign-in from its header and its footer (`signin-link`, D-202, always an error; silent without the flag). `ui-audit --help` lists every site-profile rule from one list (`SITE_PROFILE_RULES` in `src/audit/policy.ts`); a test fails when it differs from the measures audit.ts gates (`SITE_MEASURES`, `SITE_MARKETING_MEASURES`): add a new site-profile rule to both.

`one-h1` (D-168, always an error, the page only, never a frame): exactly one visible h1; a hidden one or one inside a `[data-ui-audit-specimen]` wrapper does not count (`role="presentation"` does not hide an h1 from a screen reader, so it is no exemption). The finding names the count and the first two, or says there is none; "none" is reported only for a document with a `main` landmark. `basicsMeasures` leaves it out, since a region has no h1 of its own, and a product that checks a whole page calls `oneH1`.

`dialog-fit` (D-235, always an error, the page only): an open `dialog` is no taller than the window, its `.dialog-actions` lie fully inside the window and inside the dialog's own box, and a dialog with more than two fields is at least 560 px wide when the window is 1000 px or wider. The kit's `.dialog` does all three (720 px, 90dvh, the body scrolling inside), so the finding is an app's own CSS undoing it: a fixed narrow width, `max-height: none`, a footer inside the scrolling body. Exported as `dialogFit`, not part of `basicsMeasures()`.

`ui-audit`'s `block-gap` (D-159): the drawn gap between two consecutive blocks of a `main`, `section`, `article`, `aside`, `form`, `.card` or `.panel` is a rhythm token, 16, 24 or 48 px (`--rhythm-stack`, `--rhythm-flow`, `--rhythm-section`; 4 and 8 px inside a field), within 1 px, and one container keeps one gap ("16 here, 24 there" is a finding). Two blocks are compared with the token set, not with each other. Not read: the gap after a heading, either side of an `hr`, blocks side by side or wrapped, a table or list, a bar, nav, menu, popover or dialog. Under `--marketing`, a `section` directly in `main` or `body` also has 64 px of padding above and below on a wide window and 40 px on a phone. The one basics rule that is a warning, not an error (D-159), until the lead flips it; `blockGap` and `blockGapMarketing` in `@forspring/ui/basics-measures` run it in a frame.

`ui-audit`'s `row-control-baseline` (D-161): controls in one row (buttons, inputs, selects, comboboxes, `.button`, a link drawn as a button, a pressable chip, whose boxes overlap vertically and are at most 24 px apart) share one label baseline: the ink centres of their labels (an icon-only control: its icon) are within 1 px. Give the row one control height and padding (`--control-height`), or align it on its centre; a provider's 40 px button beside a 44 px one, tops aligned, is the finding. Not read: a segmented control or button group drawn as one box, a `.small` control beside a normal one (a height matter), a wrapped row (controls on two lines are not one row), a column of fields, a textarea. `rowControlBaseline(root)` in `@forspring/ui/basics-measures`; run in the page and in each frame.
The site profile also adds `page-head` (D-177, always an error, one finding per missing or wrong tag): `meta[name=description]` of 1 to 160 characters; `link[rel=canonical]` on the page's origin with no `.html` or `index` in its path; `og:url` absolute and equal to the canonical; `og:image` present, absolute, not an SVG, and (loaded from the page's origin or one named with `--allow-origin`; the audit fetches no other) at least 1200 px wide at a ratio of 1.91:1 (1200 x 630, or 2400 x 1260 for a 2x card). Run in the page only (async: it loads the image), as `pageHead` in `@forspring/ui/basics-measures`; "unique across pages" is not read.
The site profile also adds `asset-format` (D-180, always an error, `assetFormat` in `@forspring/ui/basics-measures`, not part of `basicsMeasures()`): every loaded `@font-face` has `font-display: swap` or `optional`, every drawn `img` is svg, webp or avif (a png, jpeg or gif is named by its file) and a raster one is at most twice as wide as it is drawn; the finding names the file and both sizes. No Lighthouse run.

With `--profile site` and `--marketing` together, `marketing-motion` (D-209) reads the page's CSS animations (recorded as they start, plus the ones still running a second after load): an animation that is not chrome lasts 400 to 1200 ms and eases out (`var(--motion-ease-out)`), else an error; an infinite animation more than two screens down the page is a review finding (stop it off screen or run it once). Chrome (a `forspring-` animation, anything in a button, link, menu, tab, field, nav, dialog, toast, spinner or skeleton) and transitions are left out. In `@forspring/ui/basics-measures` it is `marketingMotion`.

With the same two flags, `canvas-motion` (D-210, always an error, one finding per canvas and kind) reads every `<canvas>`: it takes `aria-hidden="true"` on itself or an ancestor, asks for no `webgl`, `webgl2` or `webgpu` context (brand/README.md section 10), and is not redrawn at its size (a `width` or `height` write) in a 3 s idle window with no resize: set the size on resize only. `reduced-motion` (D-211, always an error) emulates `prefers-reduced-motion: reduce`, waits 100 ms and reads the running animations: any that is not chrome (the D-209 list), not `steps()` and not zero-duration is a finding, so give it a `none` or an instant duration under `@media (prefers-reduced-motion: reduce)` (D-27). They are `canvasMotion` and `reducedMotion` in `@forspring/ui/basics-measures`. **Cost:** the idle window waits 3 s on every view (page, width and theme) under both flags, on top of D-209's 1 s; a run without `--profile site --marketing` adds no time.

With `--marketing` the audit also runs `marketing-type` (D-218, always an error): an `.eyebrow` or `[data-eyebrow]` is in the mono face and `--muted-foreground` (its size and case are `face-by-role`'s, D-160); an h1, h2 or h3 set on the marketing ladder (h1 from `--text-marketing-h1-min`, h2 from `--text-marketing-h2-min` to `--text-marketing-h2`, h3 from `--text-marketing-h3`) is the display face (`--font-display`, Archivo Condensed) at weight 900, 800 and 700 or more; the kit's own content-ladder headings are left alone. `[data-specimen]` is skipped. It is `marketingType` in `@forspring/ui/basics-measures`, not part of `basicsMeasures()`.

The profile also holds three marketing-page rules on the direct `section` children of `main` (D-167, always errors): `section-rhythm` (64 px of padding above and below, 40 px at 560 px and under, 24 px at each side on a phone, read from `--space-16`, `--space-10` and `--space-6`; the first section, `data-section-tight` and a short band with no background are left out), `section-grounds` (two `muted` sections in a row: alternate `background` and `muted`) and `one-dark-surface` (on a light page, more than one section with a dark ground). They are `sectionRhythm`, `sectionGrounds` and `oneDarkSurface` in `@forspring/ui/basics-measures`.

`ui-audit`'s `label-in-name` (warning, D-106, WCAG 2.5.3) checks that a control's accessible name holds the words it shows, and starts with them: an `aria-label` that replaces a visible label must begin with that label ("Gem, send formularen" for a button that shows "Gem"). A control that shows only an icon is not checked.

A form with a class gets ui's form rhythm only as `.form` or `.stack` (D-87): `ui-audit`'s `form-rhythm` (error) measures the gaps between stacked fields (not between two fields in different lines of one wrapping flex row, D-215), to the actions, and from a label to its control; a grid of label-beside-control rows needs equal gaps between its rows.

`ui-audit`'s `contrast` reports text over a background image or gradient "for review", as it cannot measure it; background images that are an edge cue (every layer `no-repeat` and a px width narrower than the box, such as `.table-wrap`'s scroll shadows) are measured on the background colour instead, and a full-box or repeating image stays for review (D-214).
Run every `ui-audit`, and every `--crawl`, through your host's heavy-job wrapper: each page opens Chromium pages at two widths and two themes. A crawl visits two pages at a time (`--crawl-parallel <n>`, 1 to 4).
`ui-audit --crawl <depth>` also audits the same-host pages a page links to; it never opens a path whose last segment matches `ACTION_SEGMENT` (sign-out, delete, approve, export, ...), exported from `@forspring/ui/audit`, or a link with an `action` parameter.

`ui-audit --signin-url <url>` (D-202) names the product's sign-in, an absolute http(s) URL or a path starting with `/` (`javascript:`, `ftp:` and anything else is refused with `invalid_signin_url`). The `signin-link` rule then requires an `a[href]` to it in the page's header (the first `header`, `[role=banner]` or kit `.bar` outside main, article, section and aside) and in its footer (the last `footer` or `[role=contentinfo]`): same origin and same path, a trailing slash, the query and the hash ignored, so `/login?next=/` counts for `/login`. The kit's `signInButton()` from `@forspring/ui/suite` draws the header's link. A link inside `[hidden]`, `[aria-hidden=true]` or `[inert]` does not count; one folded into a closed phone menu does. `signInLinks` is exported from `@forspring/ui/basics-measures`, not part of `basicsMeasures()`.

- **Every field has a visible label,** from `field()`. A placeholder is an example of the format at
  most ("fx 12345678"), never the label: it disappears when a person types and is too faint to read.
  The one exception is the table's search box, where the placeholder says what the hidden label says
  (D-25).
- **Help text goes under the field,** as `hint`, always shown: the format, the limit, what happens
  with the value. A `tooltip()` beside the label is only for background (section 2).
- **Required or optional is said in words,** in the label, by `field()`: `required: true` writes
  "Navn (påkrævet)" / "Name (required)" and sets the attribute; `optional: true` writes "Besked
  (valgfri)" / "Message (optional)". Pass the page's `lang`. Mark whichever is rarer in the form, and
  only that: where most fields are required, mark the optional ones and give the required ones
  `required: true, requiredWord: false`, so the browser and a screen reader still know. Never an
  asterisk alone. When every field is required, say it once above the form ("Alle felter skal
  udfyldes") and mark nothing (`requiredWord: false`).
- **Validate on submit,** not on every keystroke and not on leaving a field: a person half-way
  through an address is not wrong yet. The browser's own checks (`required`, `type="email"`,
  `pattern`) may stop a submit; the server checks everything again, every time.
- **When a submit fails,** answer the same page with a 4xx status (422 is usual) and the form drawn
  again:
  - each field's error beside it, through `field({ error })`, which sets `aria-invalid` and reads
    the error with the field;
  - a summary at the top of the form, `errorSummary({ lang, errors })`, with one error per field as
    `{ field: <the field's id>, message }` ("Mail: skriv en hel mailadresse"). It links each to its
    field, and has `tabindex="-1"` and `autofocus`, so focus moves to it and a screen reader reads it
    first (in React, `ErrorSummary` focuses it when it mounts);
  - the page's title starting "Fejl: " / "Error: ", so the tab and a screen reader say it too.
- **Keep what the person typed.** Pass every `value` back, and `selected` on a select's option. Never
  send back a password, a key or a card number; ask for those again and say so in the error.
- **On success, POST then 303** to the page that shows the result, which draws a `toast()` ("Ændringerne
  er gemt."), from a flash parameter or a one-time cookie. Never answer a POST with a page directly: a
  reload would post again.
- **One primary action,** after the fields, first in the row; a ghost "Annuller" after it, as a link
  back: `actions()` draws that order. A form with two primary buttons has two jobs; split it. (In a destructive confirm the safe
  action comes first instead, D-23.)
- **No disabled buttons.** A disabled button cannot be focused, says nothing about why, and would need
  script to enable again (D-23). `button()` still takes `disabled`, for the account's old markup (D-5);
  don't pass it. Keep the button live and let the submit explain what is missing, as the destructive
  confirm does; or, when the person may not do it at all, leave the button out and say why in words
  ("Kun administratorer kan invitere folk.").
- **Words from the catalogs:** labels, hints and errors come from the product's typed catalog in Danish
  and English; an error says what to do, without blame ("Skriv en hel mailadresse, fx navn@firma.dk.",
  not "Ugyldig mail" or "Du har skrevet forkert").

## 5. Errors and refusals

Every error has three parts, as the refusals do: a **title** (what happened, in a few words), **what it
means** (a sentence or two), and **what to do** (the fix, with the one action that does it). "Du er ikke
logget ind" / "Siden kræver, at du er logget ind med din Forspring-konto." / "Log ind, så kommer du
tilbage hertil." (voice §6).

| What went wrong | Draw | Status |
|---|---|---|
| The whole request is refused (sign-in, org, role, product off, suspended) | `refusedPage()` with its reason | The reason's |
| The account does not answer | `accountUnavailablePage()` | 503 |
| A field or the form is wrong | `field({ error })` and `errorSummary()` (section 4) | 4xx |
| Something on this page needs attention while it lasts | `notice()` | 200 |
| The last action failed elsewhere (a send, a sync) | `toast({ tone: "danger" })` after the 303 | 200 |
| One block's data could not be read | `state({ kind: "failed" })`, the rest of the page as usual | 200 |
| The product's own server failed | a page with `notice({ tone: "error", ref })` | 500 |

- **Never blame the person.** Say what is needed, not what they did wrong. A refusal names who can fix
  it (the admins, the owners) and how.
- **A platform error shows its `ref`.** Hub D-88: an error classified `platform` or `upstream` carries
  the short `ref`, the first characters of the request's `traceparent`. Pass it as `ref` to
  `notice()`, `state({ kind: "failed" })` or `refusedPage()` (`accountUnavailablePage()` too: the
  account not answering is upstream); they draw "Fejlkode: 4bf92f35" / "Reference: 4bf92f35" in
  monospace, selected whole by one click, and ask the person to quote it if they write to us. Elsewhere,
  `errorRef()`. Your own text still says what to do ("Noget gik galt hos os. Prøv igen om lidt."). A
  refusal needs none; its reason (the card's `data-reason`) is the stable code, never shown as words.
- **Never an error with no way forward.** Every one ends in an action: try again (a link to the same
  page), fix the field, sign in, ask the named person, or the exact command for an agent
  (`refusedPage({ command })`).
- **Use the package's words** for refusals and the standard pages; don't reword them (D-17). A product
  adds only what is specific: the org, the people, the command.
- **Don't guess.** When the account or a backend does not answer, say that it did not answer ("Intet er
  gået tabt; prøv igen om et minut"), never that there is nothing or that the person lacks access.

## 6. States

- **Empty:** `state({ kind: "empty" })` in place of the list, with the action that fills it
  ("Opret kunde"). Empty by a search or filter says so and offers to clear it ("Ingen kunder matcher
  “Østerbro”", "Ryd søgningen"); a table with `controls` takes it as `empty`.
- **Loading:** a server-rendered page has no loading state; the server waits and draws the page. In
  htmx or React, show nothing for quick work (under about a second) and `state({ kind: "loading" })`,
  the skeleton, only when it lasts. No spinners: the package has none, and a skeleton keeps the page
  from jumping.
- **Failed:** `state({ kind: "failed" })` with "Prøv igen" as a link to the page, and `ref` when it
  is a platform error. Never an empty state for a read that failed.
- **Long lists:** a table with `controls` (search, filters, the stated order, `pagination()`) once the
  rows pass about one screen; the server slices with `pageOf()`.
- **Offline or unavailable:** the account not answering is `accountUnavailablePage()` (503). A product's
  own dependency down is a `notice({ signal: "down" })` or a failed `state()` where its data would be,
  saying what still works.

## 7. Language

- **One language per page,** set by `shell({ lang })` and passed to every helper that takes `lang`.
  Customer screens are Danish first with English available (hub D-7); the user menu's `languages`
  links to this page in the other language. Internal and operator screens may be English only.
  `Lang` is `"da" | "en" | "es"` (D-234): `es` is Mexican Spanish, always tú, with the locale es-MX. No org gets it by
  default; draw `es` only where the person or the org chose it. `languages` takes the ones the page has.
- **Strings come from typed catalogs,** one record per language, as the package's own (`Record<Lang,
  …>`), so a missing translation fails the typecheck. No string literal in a template.
- **The package's words are the package's:** the bar, the standard pages, the refusals, the confirm,
  the table's controls, the toast's and the approval's labels. A product never rewords them.
- **Product names stay as written** (`PRODUCT_NAMES`), in Danish too, joined with a hyphen in a
  compound: "Din Forspring-konto".
- **Danish forms of address (hub D-118):** product screens say **du** to the person ("Du er ikke logget
  ind") and "hos jer" where they mean the company; marketing and sales say **I/jer** to the company.
  Never "De".
- **Numbers and dates** in the page's language and Copenhagen's time: 1.248 and "4. nov. 2026, 10.41" in
  Danish, 1,248 and "4 Nov 2026, 10:41" in English (`Intl`, as the helpers do).
- **Chrome copy:** plain words, no em dashes, no exclamation marks, no emoji (voice §6).

## 8. Before a screen ships

- [ ] It uses the smallest surface that works (section 1), and works with script off.
- [ ] One primary button per view; danger only where something is lost; no `disabled` buttons.
- [ ] Every field has a visible label, its help as `hint`, required or optional said in words by
      `field()`, whichever is rarer.
- [ ] A failed submit keeps the values, shows each error beside its field and a linked summary that
      takes focus; a successful one is POST, 303 and a toast.
- [ ] Every error says what happened, what it means and what to do, blames nobody, and shows the `ref`
      when it is a platform error.
- [ ] Refusals and the account being down use the standard pages with their status.
- [ ] Every list has its empty state with an action; long ones have table controls and paging.
- [ ] Anything that cannot be undone goes through `confirmDestructive()`; anything an agent asks to do
      goes through `approval()`.
- [ ] Nothing a person needs lives only in a tooltip; every icon, tag and signal has its word.
- [ ] One language on the page, every string from the catalog, product names as written, "du" to the
      person.
- [ ] Buttons together are an `actions()` row; no margins of your own between blocks; a pane is a card.
- [ ] Section 9 passes (`ui-audit` exits 0 at 1280 and 380 px, light and dark, with axe finding nothing,
      brand §9): no `control-text-centre`, `off-scale`, `clip` (D-42) or `menu-row-inset` (D-76), and no `control-gap`, `stack-rhythm`,
      `popover-anchor` or `surface-distinct` warnings.

## Local styles: `forspring-ui-lint` in a console's CI (D-251)

A product writes no markup or CSS of its own for what the kit already has: tables, tags, buttons, page headers and forms.
`forspring-ui-lint` is a bin of this package that fails CI when it finds one, and holds the ones a product already has to
named waivers that expire. Wire it in with one script and run it in the console's CI:

```json
{ "scripts": { "lint:ui": "forspring-ui-lint" } }
```

(or `node node_modules/@forspring/ui/dist/lint/cli.js`). It reads `forspring-ui-lint.json` in the repo root (or `--config <file>`):

```json
{
  "css": ["src/**/*.css"],
  "sources": ["src/**/*.{ts,tsx,html}"],
  "ignore": ["**/components.css", "**/shadcn-theme.css", "**/barecn-console-*.css", "**/@forspring/ui/**"],
  "waivers": [
    { "id": "tag-1", "file": "src/app.css", "selector": ".chip", "category": "tag",
      "reason": "the status chip, moves to tag()", "owner": "lead-xyz", "tick": "abc", "expires": "2027-02-01" }
  ]
}
```

- `css`: globs of CSS the product owns; every rule is read. `sources`: globs of template files whose `<style>` blocks and
  `style="..."` attributes are read. `ignore`: vendored kit files (also skipped for `sources`). `node_modules` and `.git` are never read.
- A rule is a hit when the last compound of a selector is one of: **table** (`table`, `thead`..`td`, `.table`, `.table-wrap`,
  `.data-table`, `[role=table|grid|row|cell|columnheader]`), **tag** (`.tag`, `.badge`, `.chip`, `.pill`, `.status`, `.signal`,
  `.label-tag`, `span[data-variant]`), **button** (`button`, `.btn`, `.button`, `[type=submit|button|reset]`, `[role=button]`),
  **header** (`header`, `.page-header*`, `.page-title`, `.header`, `.topbar`, `.pagehead`, an `h1` under a header) or **form**
  (`form`, `input`, `select`, `textarea`, `label`, `fieldset`, `legend`, `.field`, `.form-*`, `.input`, `.select`, `.textarea`,
  `.alert`, `.notice`, `.error-summary`); `-suffix` names count (`.btn-primary`); `:hover` and friends are ignored. And it
  declares at least one property that is not a custom property: a rule that only sets `--tokens` is fine. A selector list is
  read one selector at a time, through `@media`, `@layer`, `@supports` and CSS nesting. Inline `style=""` on such an element counts too.
- A waiver matches a hit by `file` glob, `category` and `selector` (the hit's selector contains the waiver's). Exit 1 on an
  unwaived hit, on a waiver past `expires` (its hits count as unwaived again) and on a waiver that matches nothing (remove it).
  Exit 2 on a config error. `--json` prints the report; the last line of the text report is `local-css-lines: N`.
- `--root <dir>` reads another directory than the config's. First baseline: `forspring-ui-lint --init-waivers --owner lead-xyz --tick abc --days 45` writes every current hit as a waiver.
- Limits: it reads the last compound only, not the cascade; an element's family comes from its own tag, class, `type` and `role`
  in the same tag, not from a class defined elsewhere; `style={{...}}` objects in JSX are not read.

## The design book: build it and add a page (D-255)

- `pnpm run book` (also the last step of `pnpm run build`) writes `dist/book/`. The source is `brand/book/NN-name.md`, one page per file, numbered with no gap, with `title:` and `lede:` front matter. The rules and the placeholder table are in `brand/book/README.md`.
- `pnpm run book-audit` (D-270; needs Chromium) audits every page of `dist/book/` at 390, 800, 1280 and 1440 px, light and dark, and compares with `brand/book/audit-baseline.json`: exit 0 equal, 1 not equal, 2 a tool error. A finding above the baseline is fixed in the page, never written into the file; one below it says "shrink the baseline". `--base <origin>` reads the pages from a server that already serves the repo, `--json <file>` writes what was measured. The `browser` check runs it.
- To add a page: add the file (the next number), write only headings (`##`), paragraphs, lists, tables, bold, code and links, and use a placeholder for every value (`{{color:primary:light}}`, `{{space:4}}`, `{{table:roles}}`, `:::sample button` and `:::`). Link another page as `[text](03-farver.md#roles)`. Run `pnpm run book`: a rule broken in a page fails with `file:line`.
- A rule value that is not a token (a width, a minimum size) goes in `brand/book/allowed-numbers.json`. A new sample is a name in `SAMPLES` in `scripts/book.ts`, built from the helpers of `src/html.ts`.
- Commit the rebuilt `dist/book/`; `test/book.test.ts` fails when it is stale.
- A page's lede is also its description in a search result and a shared link: at most 160 characters. Its share image is `brand/book/share/<page>.png`, drawn from the title by `BRAND_PNG=1 node scripts/book.ts` in Chromium. A new page or a new title needs that run; `test/book-share.test.ts` says so (D-289).

## Before done: the design check in an agent's Stop hook (D-190)

`forspring-ui-before-done` is a bin of this package. An agent that edits a product's UI gets the audit at the moment it says
it is done, without anyone remembering to ask. Paste what `pnpm exec forspring-ui-before-done settings` prints into the
product's `.claude/settings.json` (merge the `hooks` and `permissions` keys if it has them):

```json
{
  "permissions": {
    "deny": [
      "Edit(**/.forspring-ui-allow.json)",
      "Write(**/.forspring-ui-allow.json)"
    ]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "pnpm exec forspring-ui-before-done note"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "pnpm exec forspring-ui-before-done run",
            "timeout": 120
          }
        ]
      }
    ]
  }
}
```

- `note` (after every Edit, Write or MultiEdit) adds the edited file to `.forspring-ui-check.pending` in the repo root when it
  is a UI file (a stylesheet, template or component; not tests, docs, `node_modules`, `dist`), once per path. It opens no
  browser, takes a few milliseconds, never blocks, and tells the agent on stdout that the file was noted. Add
  `.forspring-ui-check.pending` to `.gitignore`.
- `run` (Stop) audits the pages for the noted files with this package's own `ui-audit` and reports what it finds. It exits 2,
  never 1 (exit 1 does not block in Claude Code), for a host refusal, an unreadable pending file or a failure of the hook
  itself; in block mode (below) also for an unwaived error or an audit that could not run. An audit that could not run prints
  `audit could not run (...). This is not a pass.`; in observe mode it exits 0.
- `run` in observe mode (tick bd-observe, cos decision 2: observe for one week, then block): it audits at most 5 pages, one
  `ui-audit` per page (`--format json` plus the page list file's `profile`, `cookieEnv`, `allowOrigins`, `waitFor`, `budgetJs`,
  `product`, `marketing`, `richApp`, `allowStatus`), 60 s for a page and 90 s for the run. It prints at most 20 lines on stderr
  (errors first and never cut for the waiver lists, which fold into one count line when they do not fit, at most 5 warnings, the waivers applied, stale waivers, and for the first error a paste-ready waiver entry
  with owner, tick and expiry as `<fill>`), always exits 0 for an audit outcome, and empties `.forspring-ui-check.pending` after a
  clean run only. In observe mode a Stop hook that exits 0 shows its stderr in the user's transcript, not to the agent: only
  the log and the transcript carry the report. Over budget: `before-done: skipped, over 90 s (audited 2 of 4 pages: /, /priser). Not a pass.`
- **Block mode (tick bd-block, D-231):** `observeUntil` in the page list file (YYYY-MM-DD, at most 14 days ahead) is the only mode
  switch. On or before that local date `run` is in observe mode: the report goes to stderr, the exit is 0, and the last line says
  `before-done: observe mode until <date>; from <date+1> this blocks`. After it, or with no `observeUntil`, `run` blocks: exit 2
  with the report on stderr for an unwaived error, `could not run`, `no page to audit`, a refused waiver or other invalid input.
  Warnings and review findings exit 0. An over-budget skip exits 0 only when no unwaived error was found. The second block in a
  session adds `second block: fix or waive, do not retry unchanged`; the third `could not run` adds `ask a person` (counts in
  `forspring-ui-check.state` in the git common dir, per `session_id`, reset by `stop_hook_active` false or a clean run).
- The log: one JSON line per run in `forspring-ui-check.log` in `git rev-parse --git-common-dir` (shared by every worktree,
  never committed; `UI_CHECK_LOG` overrides): time, repo, host, session, mode, pages, audited, counts, rules, ms, outcome
  (`clean`, `findings`, `skip-budget`, `could-not-run`, `stale-build`, `no-page`, `refused-host`, `invalid-input`), blocked, retry,
  waiversApplied. A cookie value never reaches the log or the report.
- **An old build is never a pass (D-285):** `built` in the page list file names the folder that a build writes and `start` serves (this
  repo: `dist/demo`). When a changed file is newer than everything in it, or the folder is missing, `run` ends with `stale-build` and says
  `<folder>/ is older than your change (<file>): build, then finish again. This is not a pass.` No page is opened. Without `start` the
  check serves `dist/` and holds it to the same rule. With `start` and no `built` it runs and says that it cannot see an old build.
- `run` refuses on a host whose short name is in `UI_CHECK_REFUSE_HOSTS` (comma list, default `ralph`): `before-done: not on
  <host>; run this agent on a worker box` (the host that matched). The audit is heavy, so it runs on the worker box, not through a wrapper.
- The pages and how to get a server for them are in `.forspring-ui-check.json` in the repo root: base, start, ready, pages,
  profile, cookieEnv, allowOrigins, waitFor, globs, budgetJs, product, marketing, richApp, allowStatus, observeUntil. The
  shape is `schema/forspring-ui-check.schema.json` (D-191). No key drops, demotes or loosens a rule (D-157).
- **Waivers (D-192):** the hook never writes, appends, formats or deletes `.forspring-ui-allow.json`, and the settings above
  put Edit and Write on that file under `permissions.deny` (`deny` holds in every permission mode; `ask` does not in
  bypassPermissions). This guards against an agent's slip, not against intent: a shell write such as `echo ... >
  .forspring-ui-allow.json` is not covered. The real check is the weekly review of waivers added in the last 7 days. An agent
  never adds a waiver: it pastes the printed entry into its report, and lead-brand or cos adds it.
## 9. Before you call a page done

This is the before-done check; a hook or a CI step can point here. Audit each page with its own
product and the flags its kind needs, after a build, on the page as served:

- `ui-audit <url> --product <key>`: every page with its own product key. One product for all pages
  gives false palette warnings.
- `ui-audit <url> --product <key> --marketing`: a marketing or brand page (the marketing type ladder).
- `ui-audit <url> --product <key> --profile site --marketing`: a SiteSpring site; the two combine (D-164).
- `ui-audit <url> --product <key> --budget-js <n>kb`: a tool page that ships script, with its script
  budget (the audit test gives `buttons.html` 20 kb).
- `ui-audit <url> --product <key> --theme <file>`: an app with a customer theme (D-264). The palette rule also accepts the
  colours the theme gives the roles (its accent and the accent's label, light and dark, and the shades the kit derives from
  them), so a themed primary button is no palette warning. The file must pass `validateTheme()`; one it refuses, or a file
  that is not JSON, stops the run (exit 2, `invalid_theme`). docs/recipe-app.md's gate uses `--theme src/theme.json`.

Read the headline: `errors E, warnings W, for review R, waived V`. The page is done when E is 0 at 1280
and 380 px, light and dark, with axe clean (section 8), and every warning is fixed or understood; R and V are looked at, not ignored. Every basics finding is an
error by default (D-157) and no flag turns one into a warning or drops a rule.

A false alarm takes a named waiver in `.forspring-ui-allow.json`: `{ rule, page, selector, reason, owner,
tick }`. The reason is 20 characters or more and says what the rule misreads; "kit noise", "false
alarm" and "by design" are refused. An audit entry (one with `page`) that lacks a selector, a reason, an
owner or a tick is refused and the run prints why; an entry with `file` instead of `page` belongs to
forspring-ui-check and the audit leaves it alone. A waiver that matches nothing is stale: delete it.
