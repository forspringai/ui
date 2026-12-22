// The demo page: every component, drawn with src/html.ts, in Danish. pnpm build writes it to
// dist/demo/index.html and pnpm demo serves it. The product and theme switches at the top are the
// only script, and only here: products set data-product and data-theme on the server. The standard
// pages around signing in (D-17) are pages of their own, in DataSpring, in Danish and English:
// dist/demo/pages/<name>.<lang>.html, from standardPages().

import { createElement, createElement as h, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { type ConnectPanelOptions, connectPanel, connectScript } from '../src/connect.ts'
import {
  actions,
  approval,
  type BarOptions,
  BUTTON_SCRIPT,
  bar,
  button,
  CHANGED_SCRIPT,
  COUNTDOWN_SCRIPT,
  type ConfirmDestructiveOptions,
  card,
  changedValue,
  confirmDestructive,
  crumbs,
  cutoff,
  dialog,
  dialogScript,
  dialogTrigger,
  diff,
  errorState,
  errorSummary,
  explain,
  field,
  googleButton,
  HOLD_SCRIPT,
  holdToConfirm,
  html,
  ICON_NAMES,
  icon,
  type Lang,
  list,
  multiCombobox,
  multiComboboxScript,
  notice,
  type Org,
  orDivider,
  pageHeader,
  pageOf,
  productMark,
  progress,
  raw,
  removableTag,
  shell,
  signal,
  sortByCutoff,
  state,
  switchButton,
  TABLE_SELECT_SCRIPT,
  TOAST_SCRIPT,
  table,
  tag,
  toast,
  toastRegion,
  tooltip,
} from '../src/html.ts'
import {
  chooseOrgPage,
  noOrgPage,
  orgPickerPage,
  refusedPage,
  type StandardPage,
} from '../src/pages.ts'
import {
  ActionButton,
  ActionDialog,
  fromHtml,
  LinkButton,
  Menu,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '../src/react.ts'
import { REFUSAL_REASONS, type Refusal } from '../src/refusals.ts'
import { approvalPageBody } from './approval-page.ts'
import { brandGuidePage } from './brand-guide.ts'
import { brandOnePage } from './brand-onepage.ts'
import { buttonsPage } from './buttons.ts'
import { PORTAL_STEPS, portalPage } from './portal.ts'
import { themePreviewPage } from './theme-preview.ts'

const PRODUCTS = [
  ['forspring', 'Forspring'],
  ['spring', 'Spring'],
  ['sitespring', 'SiteSpring'],
  ['dataspring', 'DataSpring'],
  ['appspring', 'AppSpring'],
  ['pulsespring', 'PulseSpring'],
  ['flowspring', 'FlowSpring'],
] as const

const radios = (name: string, items: readonly (readonly [string, string])[], checked: string) =>
  items.map(
    ([value, label]) =>
      html`<label><input type="radio" name="${name}" value="${value}"${raw(value === checked ? ' checked' : '')}> ${label}</label>`,
  )

const controls = html`<form class="demo-controls card" aria-label="Demovalg">
<fieldset><legend>Produkt</legend>${radios('product', PRODUCTS, 'forspring')}</fieldset>
<fieldset><legend>Tema</legend>${radios(
  'theme',
  [
    ['system', 'Som systemet'],
    ['light', 'Lyst'],
    ['dark', 'Mørkt'],
  ],
  'system',
)}</fieldset>
</form>`

// Reads ?product=, ?theme= and ?open= too, so a screenshot can ask for a state by URL.
const SCRIPT = `<script>
(() => {
  const root = document.documentElement, form = document.querySelector(".demo-controls"), q = new URLSearchParams(location.search);
  const apply = () => {
    const p = form.product.value, t = form.theme.value;
    root.dataset.product = p;
    if (t === "system") delete root.dataset.theme; else root.dataset.theme = t;
    const name = form.querySelector('input[name=product]:checked').parentElement.textContent.trim();
    // Every bar has the doll and a wordmark (D-18): a product's doll in its accent and its name alone,
    // Forspring's ink doll, "Forspring" and "konto". The doll's colour follows data-product (--mark).
    document.querySelectorAll(".brand").forEach((e) => {
      e.dataset.own ??= e.innerHTML;
      e.innerHTML = e.dataset.own;
      if (p !== "forspring") e.replaceChildren(e.querySelector(".mark"), Object.assign(document.createElement("span"), { className: "word", textContent: name }));
      // The label starts with the visible words, as WCAG 2.5.3 asks (D-8).
      e.setAttribute("aria-label", (p === "forspring" ? "Forspring konto" : name) + ", forside");
    });
    // The tab's icon is the product's doll too (D-18).
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((l) => {
      const parts = l.getAttribute("href").split("/");
      parts[parts.length - 2] = p;
      l.href = parts.join("/");
    });
  };
  if (q.get("product")) form.product.value = q.get("product");
  if (q.get("theme")) form.theme.value = q.get("theme");
  // ?open=org-switcher (or product-switcher, user-menu) opens a bar menu, so the audit measures its panel.
  if (q.get("open")) document.querySelector("details." + CSS.escape(q.get("open")))?.setAttribute("open", "");
  // ?open=delete-site opens that dialog as a modal (D-23), for a screenshot or the audit.
  if (q.get("open")) { const d = document.getElementById(q.get("open")); if (d instanceof HTMLDialogElement) d.showModal(); }
  // ?open=cvr-tip opens that tooltip from its button (D-26), so it is anchored as a press anchors it.
  if (q.get("open")) document.querySelector('[popovertarget="' + CSS.escape(q.get("open")) + '"]')?.click();
  // ?tab=claude-ai (or other, cli) picks a tab in the connect panel (D-19).
  if (q.get("tab")) { const r = document.getElementById("connect-" + q.get("tab")); if (r) r.checked = true; }
  form.addEventListener("change", apply);
  apply();
})();
</script>`

// ?live loads the package's own scripts and the few lines that stand in for a product's server.
const LIVE = `<script>
(() => {
  if (!new URLSearchParams(location.search).has("live")) return;
  const add = (text) => { const s = document.createElement("script"); s.textContent = text; document.head.append(s); };
  for (const text of ${JSON.stringify([BUTTON_SCRIPT, CHANGED_SCRIPT, TOAST_SCRIPT, TABLE_SELECT_SCRIPT, HOLD_SCRIPT, COUNTDOWN_SCRIPT]).replace(/</g, '\\u003c')}) add(text);
  // A product's server would answer; here a timer does.
  for (const f of document.querySelectorAll("#micro form")) f.addEventListener("submit", (e) => e.preventDefault());
  document.addEventListener("ui:undo", (e) => e.preventDefault());
  document.addEventListener("submit", (e) => {
    const b = e.submitter;
    if (b && b.hasAttribute("data-working")) setTimeout(() => b.dispatchEvent(new CustomEvent("ui:button-done", { bubbles: true })), 1500);
  });
  document.querySelector('[name="micro-refresh"]').addEventListener("click", () => {
    const v = document.querySelector("#micro-visits .changed-value");
    v.textContent = (1249 + Math.floor(Math.random() * 40)).toLocaleString("da-DK");
    v.dispatchEvent(new CustomEvent("ui:changed", { bubbles: true }));
  });
})();
</script>`

const head =
  raw(`<link rel="stylesheet" href="../tokens.css"><link rel="stylesheet" href="../fonts.css"><link rel="stylesheet" href="../components.css"><link rel="stylesheet" href="../google-button.css">
<style>
.demo-controls { display: flex; flex-wrap: wrap; gap: var(--space-4) var(--space-8); padding: var(--space-4) var(--space-5); margin-bottom: var(--rhythm-flow); }
.demo-controls > * { margin: 0; }
.demo-phone { display: block; inline-size: 100%; max-inline-size: 24.375rem; block-size: 8.5rem; border: 1px solid var(--border); border-radius: var(--radius-card); }
.demo-row { display: flex; flex-wrap: wrap; gap: var(--space-4) var(--space-3); align-items: center; margin-bottom: var(--space-4); }
.demo-grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }
.demo-grid > * { margin: 0; }
.demo-grid.demo-two { grid-template-columns: repeat(auto-fit, minmax(max(16rem, 40%), 1fr)); }
.demo-toasts > .toast-region { position: static; inline-size: auto; max-inline-size: 30rem; margin-bottom: var(--space-6); }
.demo-icons { list-style: none; margin: var(--space-4) 0 0; padding: 0; display: grid; gap: var(--space-2); grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); }
.demo-icons li { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.demo-icons .icon { font-size: var(--text-content-h2); color: var(--foreground); }
/* One rhythm for the gallery (ui-audit block-gap, D-159): the page head and the blocks of a section are one flow gap (24) apart,
   the sections one section gap (48). A gap of the kit's own components stays theirs. */
/* not a dialog: its auto margins centre it */
main#main > :where(:not(dialog)) { margin-block: 0; }
main#main > :where(:not(dialog)) + :where(:not(dialog)) { margin-block-start: var(--space-6); }
main#main > section { margin-block-start: var(--space-12); }
main#main > section > :where(:not(dialog)) { margin-block: 0; }
main#main > section > :where(:not(dialog)) + :where(:not(dialog)) { margin-block-start: var(--space-6); }
/* The page head is one block of the page; its own parts sit a stack gap apart. */
.demo-head { display: grid; gap: var(--space-4); }
.demo-head > * { margin: 0; }
/* Components that draw their own blocks, set on one gap in the gallery: an approval 16, a table's selection bar 16, the sign-in card 24. */
main#main .approval > * { margin-block: 0; }
main#main .approval > * + * { margin-block-start: var(--space-4); }
main#main .table-select { gap: var(--space-4); }
main#main > p.fine { margin-block-start: var(--space-12); }
main#main [data-ui-audit-specimen] .card > * { margin-block: 0; }
main#main [data-ui-audit-specimen] .card > * + * { margin-block-start: var(--space-6); }
</style>`)

// The standard pages (D-17), each a page of its own in DataSpring, as a product shows them.
const PAGES: [string, string][] = [
  ['choose-org', 'Vælg en organisation'],
  ['no-org', 'Ingen organisation endnu'],
  ...REFUSAL_REASONS.map((r): [string, string] => [`refused-${r}`, `Afvist: ${r}`]),
]

const ORGS: Org[] = [
  { slug: 'bager-holmen', name: 'Bager Holmen ApS', role: 'admin' },
  { slug: 'olstue-globex', name: 'Ølstue Globex', role: 'owner' },
  { slug: 'aeble-example', name: 'Æble & Co Example', role: 'viewer' },
]

// The person's user menu; `da` and `en` are this page in each language.
const METTE = (_lang: Lang, da: string, en: string) => ({
  name: 'Mette Kexample',
  email: 'mette@eksempel.dk',
  accountHref: '#',
  agentsHref: '#',
  languages: { da, en },
  signOut: { action: '#', fields: { csrf: 'demo' } },
})

// Connect an agent (D-19, hub D-102): SiteSpring for Bager Holmen, a person with several orgs, before
// tez: the bare MCP URL, the product's own key form and keys page.
const CONNECT = (lang: Lang): ConnectPanelOptions => ({
  lang,
  product: 'sitespring',
  org: { slug: ORGS[0]!.slug, name: ORGS[0]!.name },
  mcpUrl: 'https://mcp.sitespring.app/mcp',
  multiOrg: true,
  keysHref: '#',
  createKey: { action: '#', fields: { csrf: 'demo' } },
})

// The destructive confirm (D-23), SiteSpring's case from the brand review: deleting a site. The
// fallback page, for a browser with no script, is dist/demo/pages/delete-site.<lang>.html.
const DELETE_SITE = (lang: Lang): ConfirmDestructiveOptions & { title: string } =>
  lang === 'da'
    ? {
        lang,
        id: 'delete-site',
        title: 'Slet bakery.example?',
        losses: ['181 sider', '4 formularer', '62 omdirigeringer'],
        text: 'Domænet holder op med at svare med det samme.',
        irreversible: true,
        confirmName: 'bakery.example',
        action: '#',
        fields: { csrf: 'demo' },
        keepLabel: 'Behold hjemmesiden',
        confirmLabel: 'Slet hjemmesiden',
      }
    : {
        lang,
        id: 'delete-site',
        title: 'Delete bakery.example?',
        losses: ['181 pages', '4 forms', '62 redirects'],
        text: 'The domain stops answering at once.',
        irreversible: true,
        confirmName: 'bakery.example',
        action: '#',
        fields: { csrf: 'demo' },
        keepLabel: 'Keep site',
        confirmLabel: 'Delete site',
      }

// Agent approval (D-24), the brand review's case: Spring asks before it sends payment reminders for
// Maria in finance, with the trail behind it folded in. A second request, already approved, shows the
// outcome in place of the buttons, as every copy shows it once someone decides.
const REMINDERS = approval({
  lang: 'da',
  id: 'approve-reminders',
  headingLevel: 3,
  agent: 'Spring',
  onBehalfOf: 'Maria (Økonomi)',
  title: 'Spring vil sende 14 betalingspåmindelser',
  summary: 'Spring har gjort påmindelser klar til de forfaldne fakturaer og venter på godkendelse.',
  expires: new Date(Date.UTC(2026, 10, 12, 13, 0)),
  why: {
    text: 'Fakturaerne er mindst 14 dage forfaldne.',
    links: [{ label: 'skillen Rykker for forfaldne fakturaer, trin 3', href: '#' }],
  },
  changes: {
    items: [
      ['Acme Nord ApS #2041', '33 dage', '12.400 kr.'],
      ['Bager Holmen ApS #2038', '21 dage', '3.150 kr.'],
      ['Ølstue Globex #2044', '16 dage', '8.720 kr.'],
    ],
    total: 14,
    moreHref: '#',
  },
  effects: [
    { text: 'Sender 14 mails fra finance@' },
    { text: 'Kan ikke fortrydes', tone: 'warning' },
    { text: 'Der bliver ikke trukket penge' },
  ],
  explain: explain({
    lang: 'da',
    agent: 'Spring',
    steps: [
      {
        text: 'Fandt 14 fakturaer, der er mere end 14 dage forfaldne',
        used: { label: 'e-conomic: åbne fakturaer', href: '#' },
        at: new Date(Date.UTC(2026, 10, 11, 8, 2)),
      },
      {
        text: 'Tjekkede, at ingen af kunderne har aftalt en senere betaling',
        used: { label: 'kundernes noter' },
        at: new Date(Date.UTC(2026, 10, 11, 8, 3)),
      },
      {
        text: 'Skrev en påmindelse til hver kunde',
        used: { label: 'skabelonen Venlig påmindelse', href: '#' },
        at: new Date(Date.UTC(2026, 10, 11, 8, 5)),
      },
    ],
    follows: [{ label: 'skillen Rykker for forfaldne fakturaer, trin 3', href: '#' }],
  }),
  approve: { label: 'Godkend og send', action: '#', fields: { csrf: 'demo', request: 'r-2041' } },
  edit: { href: '#' },
  reject: { action: '#', fields: { csrf: 'demo', request: 'r-2041' } },
  draftHref: '#',
})

const REMINDERS_DONE = approval({
  lang: 'da',
  id: 'approved-reminders',
  headingLevel: 3,
  agent: 'Spring',
  onBehalfOf: 'Maria (Økonomi)',
  title: 'Spring vil sende 3 betalingspåmindelser',
  changes: {
    items: [
      ['Æble & Co Example #2011', '18 dage', '980 kr.'],
      ['Acme Nord ApS #2016', '15 dage', '4.300 kr.'],
      ['Bager Holmen ApS #2019', '14 dage', '1.250 kr.'],
    ],
  },
  effects: [
    { text: 'Sender 3 mails fra finance@' },
    { text: 'Kan ikke fortrydes', tone: 'warning' },
  ],
  approve: { label: 'Godkend og send', action: '#' },
  outcome: {
    status: 'approved',
    by: 'Mette Kexample',
    at: new Date(Date.UTC(2026, 10, 4, 9, 41)),
    note: 'Påmindelserne er sendt.',
  },
})

// A change to a channel's setup, as Spring's channel card shows one: only what differs.
const BRIEF_DIFF = diff({
  lang: 'da',
  label: 'Kanalen #økonomi',
  fields: [
    { label: 'Ejere', before: 'Maria Hexample', after: 'Maria Hexample, Jonas Hexample' },
    { label: 'Procedurer', before: '', after: 'Rykker for forfaldne fakturaer' },
  ],
  lines: [
    { kind: 'same', text: 'Svar på dansk, kort og venligt.' },
    { kind: 'removed', text: 'Send aldrig noget til kunder.' },
    {
      kind: 'added',
      text: 'Påmindelser til kunder sendes kun efter godkendelse fra Maria eller Jonas.',
    },
    { kind: 'same', text: 'Spørg, hvis en faktura mangler et nummer.' },
  ],
})

const people = [
  ['Mette Kexample', 'mette@eksempel.dk', 'Administrator', true, false, 1240],
  ['Jonas Hexample', 'jonas@eksempel.dk', 'Medlem', true, true, 87],
  ['Aisha Rexample', 'aisha@eksempel.dk', 'Medlem', false, true, 3],
] as const

// Små bevægelser (D-53): the seven micro-interactions, drawn as the server draws them. The scripts that
// make them move are loaded only with ?live (the review pages and a hand test), so the visual baselines
// show the same fixed picture every run: no clock, no timer.
const MICRO_NOW = new Date('2026-11-22T08:00:00Z')
const MICRO_SITES: [string, string, string][] = [
  ['Bager Holmen', 'bager-holmen', '2026-11-22T09:20:00Z'],
  ['Example Frisør', 'example-frisor', '2026-11-22T08:40:00Z'],
  ['Example Cykler', 'example-cykler', '2026-11-22T07:30:00Z'],
  ['Café Example', 'cafe-example', '2026-11-25T12:00:00Z'],
]
const MICRO_ROWS = sortByCutoff(MICRO_SITES, (r) => r[2], MICRO_NOW)
const microTable = table({
  label: 'Hjemmesider med frist',
  columns: [{ label: 'Hjemmeside' }, { label: 'Frist' }],
  rows: MICRO_ROWS.map(([name, , at]) => [name, cutoff({ lang: 'da', at, now: MICRO_NOW })]),
  selectable: {
    lang: 'da',
    name: 'site',
    ids: MICRO_ROWS.map((r) => r[1]),
    labels: MICRO_ROWS.map((r) => r[0]),
    form: { action: '#', fields: { csrf: 'demo' } },
    actions: button({ label: 'Udgiv de valgte', variant: 'ghost', small: true }),
  },
})
// The multi-select combobox's options (D-154): invented people and 60 invented customers.
const MC_PEOPLE = [
  { value: 'ines', label: 'Ines Holm', hint: 'Salg' },
  { value: 'mette', label: 'Mette Kexample', hint: 'Bogholderi' },
  { value: 'ole', label: 'Ole Holm' },
  { value: 'anna', label: 'Anna Ærø', hint: 'Lager' },
  { value: 'jens', label: 'Jens Strandlyst' },
  { value: 'karin', label: 'Karin Mosebo', disabled: true, hint: 'Fratrådt' },
]
const MC_CUSTOMERS = Array.from({ length: 60 }, (_, i) => {
  const first = [
    'Acme',
    'Globex',
    'Holm',
    'Hedevang',
    'Kvistrup',
    'Engholt',
    'Skovly',
    'Mosebo',
    'Strandlyst',
    'Granlund',
  ][i % 10]!
  const second = ['Energi', 'Snedkeri', 'Byg', 'Data', 'Rejser', 'Foods'][Math.floor(i / 10)]!
  return { value: `kunde-${1001 + i}`, label: `${first} ${second}` }
})

const MICRO = html`<section id="micro"><h2>Små bevægelser</h2>
<p>Små tegn på, at noget sker. Hver virker uden script: serveren tegner tilstanden, og scriptet gør den levende. Med <code>?live</code> i adressen kører scripts på siden.</p>

<h3>Arbejder, så et flueben</h3>
<form class="demo-row" method="post" action="#">${button({ label: 'Udgiv', progress: { lang: 'da' } })}${button({ label: 'Udgiv', progress: { lang: 'da', state: 'working' } })}${button({ label: 'Udgiv', progress: { lang: 'da', state: 'done' } })}</form>

<h3>Værdi, der lige er ændret</h3>
<div class="demo-row"><p>Besøg i dag: <strong id="micro-visits">${changedValue('1.248', { changed: true })}</strong></p>${button({ label: 'Hent nye tal', variant: 'ghost', small: true, type: 'button', name: 'micro-refresh' })}</div>

<h3>Fortryd i en toast</h3>
<div class="demo-toasts">${toastRegion({ lang: 'da', toasts: toast({ lang: 'da', id: 'toast-undo', tone: 'success', text: 'Siden “Åbningstider” er arkiveret.', dismissHref: '#micro', undo: { action: '#', fields: { csrf: 'demo' }, seconds: 10 } }) })}</div>

<h3>Markér rækker</h3>
<p>Træk over felterne i den første kolonne, eller hold Shift nede. Tallet står under tabellen.</p>
${microTable}

<h3>Hold for at bekræfte</h3>
<p>På en telefon skal knappen holdes nede i et sekund. Et tryk, tastaturet og en skærmlæser får den samme bekræftelse som før.</p>
${holdToConfirm({ lang: 'da', id: 'micro-hold', label: 'Slet hjemmesiden', holdLabel: 'Hold for at slette hjemmesiden', dialog: 'delete-site', href: 'pages/delete-site.da.html', action: '#', fields: { csrf: 'demo' } })}

<h3>Frist</h3>
<div class="demo-row">${cutoff({ lang: 'da', at: '2026-11-25T12:00:00Z', now: MICRO_NOW })}${cutoff({ lang: 'da', at: '2026-11-22T08:40:00Z', now: MICRO_NOW })}${cutoff({ lang: 'da', at: '2026-11-22T07:30:00Z', now: MICRO_NOW })}</div>

<h3>Fremdrift, der ikke lyver</h3>
<div class="demo-grid">${progress({ id: 'micro-p0', value: 0, max: 10, label: '0 af 10 låst' })}${progress({ id: 'micro-p4', value: 4, max: 10, label: '4 af 10 låst' })}${progress({ id: 'micro-p10', value: 10, max: 10, label: '10 af 10 låst' })}</div>
</section>`

const TABLE_WIDE = table({
  label: 'Flows, rul vandret hvis vinduet er for smalt',
  caption: 'Flows',
  columns: [
    { label: 'Flow' },
    { label: 'Udløsere' },
    { label: 'Tilstand' },
    { label: 'Seneste kørsel' },
    { label: 'Ejer' },
    { label: 'Næste' },
  ],
  rows: [
    [
      html`<a href="#">Bestilling: godkend ordren, send bekræftelsen og opdater lageret hos grossisten</a>`,
      'Ny ordre, tidsplan hver time',
      tag('Aktiv', 'success'),
      html`${signal('Kørt', 'ok')} <a href="#">20. dec 08:10</a>`,
      'Mette',
      'I morgen 06:00',
    ],
    [
      html`<a href="#">Faktura-rykker efter 14 dage</a>`,
      'Tidsplan',
      tag('Pause', 'warning'),
      html`${signal('Fejlet', 'down')} <a href="#">19. dec 17:42</a>`,
      'Jonas',
      'Ikke planlagt',
    ],
    [
      html`<a href="#">Retur og kreditnota</a>`,
      'Webhook',
      tag('Aktiv', 'success'),
      html`${signal('Kørt', 'ok')} <a href="#">20. dec 06:00</a>`,
      'Sofie',
      'I morgen 06:00',
    ],
  ],
})

const peopleTable = table({
  label: 'Brugere og produkter',
  columns: [
    { label: 'Person' },
    { label: 'Rolle', phoneHide: true },
    { label: 'SiteSpring' },
    { label: 'DataSpring' },
    { label: 'Sider', num: true },
  ],
  rows: people.map(([name, email, role, site, data, pages]) => [
    html`<span class="name">${name}</span><br><span class="email">${email}</span><span class="phone-only email"><br>${role}</span>`,
    role,
    html`<form class="inline" method="post" action="#">${switchButton({ checked: site, label: `SiteSpring for ${name}` })}</form>`,
    html`<form class="inline" method="post" action="#">${switchButton({ checked: data, label: `DataSpring for ${name}` })}</form>`,
    pages.toLocaleString('da-DK'),
  ]),
})

// A date in a cell is a <time>: the kit never breaks it over lines (short-value-wraps, D-274).
const day = (iso: string, label: string) => raw(`<time datetime="${iso}">${label}</time>`)

const wideTable = table({
  label: 'Fakturaer, rul vandret for at se alle kolonner',
  caption: 'Fakturaer',
  columns: [
    { label: 'Nummer' },
    { label: 'Kunde' },
    { label: 'Udstedt' },
    { label: 'Forfalder' },
    { label: 'Status' },
    { label: 'Beløb (kr.)', num: true },
    { label: 'Moms (kr.)', num: true },
  ],
  rows: [
    [
      '2026-0412',
      'Bager Holmen ApS',
      day('2026-10-01', '1. okt. 2026'),
      day('2026-10-15', '15. okt. 2026'),
      tag('Betalt', 'success'),
      '12.500,00',
      '3.125,00',
    ],
    [
      '2026-0413',
      'Ølstue Globex',
      day('2026-10-03', '3. okt. 2026'),
      day('2026-10-17', '17. okt. 2026'),
      tag('Forfalder snart', 'warning'),
      '4.180,00',
      '1.045,00',
    ],
    [
      '2026-0414',
      'Æble & Co Example',
      day('2026-10-05', '5. okt. 2026'),
      day('2026-10-05', '5. okt. 2026'),
      tag('Overskredet', 'danger'),
      '980,50',
      '245,13',
    ],
  ],
})

// A table at scale (D-25), the brand review's PulseSpring "Checks": 248 checks, page 1 of six rows,
// worst first. Every control is a link or the GET form, so the demo's hrefs stand in for the
// product's URLs with the state in the query string.
const CHECKS = [
  ['Natlig backup', 'down', 'Nede', '97,21 %', 'Intet svar'],
  ['Månedlig fakturakørsel', 'warn', 'Forsinket', '99,40 %', '4,8 s'],
  ['Webshop: forside', 'ok', 'Oppe', '100,00 %', '212 ms'],
  ['Betalings-API', 'ok', 'Oppe', '99,98 %', '148 ms'],
  ['Lagersynk med e-conomic', 'ok', 'Oppe', '99,95 %', '1,2 s'],
  ['Nyhedsbrev, udsendelse', 'ok', 'Oppe', '99,90 %', '640 ms'],
] as const
const checksPage = pageOf(248, 1, 6)

const checksTable = table({
  id: 'checks',
  label: 'Tjek',
  columns: [
    { label: 'Tjek' },
    { label: 'Tilstand', sort: { href: '#tjek', dir: 'desc' } },
    { label: 'Oppetid 30 d', num: true, sort: { href: '#tjek' } },
    { label: 'Svartid', num: true, phoneHide: true, sort: { href: '#tjek' } },
  ],
  rows: CHECKS.map(([name, s, word, uptime, response]) => [
    html`<a href="#tjek">${name}</a>`,
    signal(word, s),
    uptime,
    response,
  ]),
  controls: {
    lang: 'da',
    search: { placeholder: 'Søg i 248 tjek' },
    filters: [
      { label: 'Kræver opmærksomhed', count: 2, href: '#tjek' },
      { label: 'Alle', count: 248, href: '#tjek', current: true },
    ],
    sort: { label: 'værst først' },
    keep: { sort: 'worst' },
    paging: { ...checksPage, nextHref: checksPage.next ? '#tjek' : undefined },
  },
})

// The React button with asChild and the React dialog (D-169, D-170), drawn by the components on the server. This page has
// no React: the dialog's trigger opens it through the page's dialogScript (data-dialog-open), and REACT_DIALOG_SCRIPT closes
// it from its two buttons, as onOpenChange and onConfirm do in an app. test/react-dialog.test.ts and
// test/react-dialog-browser.test.ts hold the components' own behaviour; ?open=react-dialog opens it for the audit.
const reactSsr = (el: ReactElement) =>
  raw(renderToStaticMarkup(el, { identifierPrefix: 'react-dialog-' }))
const REACT_OPENER = { variant: 'danger', 'data-dialog-open': 'react-dialog' } as const
const REACT_DEMO = actions({
  primary: reactSsr(
    createElement(
      ActionButton,
      { asChild: true },
      createElement('a', { href: '#react' }, 'Ny tabel'),
    ),
  ),
  secondary: reactSsr(
    createElement(
      LinkButton,
      { asChild: true, variant: 'ghost' },
      createElement('a', { href: '#react' }, 'Åbn ordrer'),
    ),
  ),
  destructive: reactSsr(createElement(ActionButton, REACT_OPENER, 'Slet tabellen')),
})
const REACT_DIALOG = reactSsr(
  createElement(
    ActionDialog,
    {
      id: 'react-dialog',
      lang: 'da',
      open: false,
      onOpenChange: () => {},
      destructive: true,
      title: 'Slet tabellen ordrer?',
      onConfirm: () => {},
      confirmLabel: 'Slet tabellen',
    },
    'Det fjerner 1.204 rækker og de 3 diagrammer, der bygger på dem. Det kan ikke fortrydes.',
  ),
)
const REACT_DIALOG_SCRIPT = `<script>
document.querySelectorAll("#react-dialog .dialog-actions > button").forEach((b) => b.addEventListener("click", () => document.getElementById("react-dialog").close()));
</script>`

// On a 422 page the summary takes focus on load. Here, in the middle of the gallery, that would scroll
// every visit down to the form, so the demo drops only the autofocus; the rest is the helper's markup.
const FORM_ERRORS = raw(
  String(
    errorSummary({
      lang: 'da',
      errors: [
        { field: 'email', message: 'Mail: skriv en hel mailadresse, fx navn@firma.dk.' },
        { field: 'role', message: 'Rolle: vælg, hvad Mette skal kunne.' },
      ],
    }),
  ).replace(' autofocus=""', ''),
)

// The React Menu and Tabs (D-165), drawn by the components themselves (renderToStaticMarkup), each render with its own id
// prefix so two never share an id. This page has no React: PARTS_SCRIPT below does what the components do in an app
// (open, place, the keys, close), so a person and the audit can use them here; test/react-menu.test.ts and
// test/react-tabs.test.ts hold the components' own behaviour.
const ssr = (prefix: string, el: ReactElement) =>
  raw(renderToStaticMarkup(el, { identifierPrefix: `${prefix}-` }))
const noop = () => {}

const ROW_MENU = ssr(
  'menu-row',
  h(
    Menu,
    { open: false, onOpenChange: noop },
    h(
      MenuTrigger,
      { className: 'ghost small icon-only row-menu', 'aria-label': 'Mere om Holm Snedkeri' },
      fromHtml(icon('more-horizontal')),
    ),
    h(MenuItem, { value: 'open', href: '#menu-tabs' }, 'Åbn kunden'),
    h(MenuItem, { value: 'rename' }, 'Omdøb'),
    h(MenuItem, { value: 'copy' }, 'Kopiér link'),
    h(MenuItem, { value: 'remind', disabled: true }, 'Send påmindelse (mangler mail)'),
    h(MenuSeparator),
    h(MenuItem, { value: 'delete', destructive: true }, 'Slet kunden'),
  ),
)

const EXPORT_MENU = ssr(
  'menu-export',
  h(
    Menu,
    { open: false, onOpenChange: noop },
    h(MenuTrigger, { className: 'ghost small' }, 'Eksporter'),
    h(MenuItem, { value: 'csv' }, 'Som CSV'),
    h(MenuItem, { value: 'xlsx' }, 'Som Excel-ark'),
    h(MenuItem, { value: 'pdf' }, 'Som PDF'),
  ),
)

const TAB_NAMES: [string, string, string][] = [
  ['overblik', 'Overblik', 'Kundens tal for den seneste måned: besøg, ordrer og omsætning.'],
  ['kontakter', 'Kontakter', 'De personer hos kunden, der får mails og fakturaer.'],
  ['fakturaer', 'Fakturaer', 'Alle fakturaer til kunden, de nyeste først.'],
  [
    'integrationer',
    'Integrationer',
    'De systemer, kunden henter data fra, og hvornår de sidst svarede.',
  ],
  ['indstillinger', 'Indstillinger', 'Navn, adresse, CVR-nummer og sprog på fakturaen.'],
  ['historik', 'Historik', 'Hvem der har ændret hvad, og hvornår.'],
]

const TABS = ssr(
  'tabs',
  h(
    Tabs,
    { value: 'overblik', onValueChange: noop },
    h(
      TabList,
      { 'aria-label': 'Kunden Holm Snedkeri' },
      TAB_NAMES.map(([value, label]) => h(Tab, { key: value, value }, label)),
    ),
    TAB_NAMES.map(([value, , text]) => h(TabPanel, { key: value, value }, h('p', null, text))),
  ),
)

const PARTS = html`<section id="menu-tabs"><h2>Menu og faner</h2>
<p>En menu samler handlinger bag én knap: pilene flytter mellem punkterne, Escape lukker og giver fokus tilbage til knappen. Det, der sletter noget, står sidst og i rødt.</p>
${list([{ name: 'Holm Snedkeri', meta: 'Kunde siden marts 2024', action: ROW_MENU }])}
<div class="demo-row">${EXPORT_MENU}</div>
<p>Faner skifter mellem visninger af det samme. Pilene vælger fanen med det samme. På en telefon ruller rækken til siden i stedet for at bryde om.</p>
${TABS}
</section>`

// What the React Menu and Tabs do, for this page only (see PARTS above).
const PARTS_SCRIPT = `<script>
(() => {
  const items = (m) => [...m.querySelectorAll('[role="menuitem"]')];
  const place = (t, m) => {
    const g = t.getBoundingClientRect(), p = m.getBoundingClientRect(), w = document.documentElement.clientWidth, h = innerHeight;
    const below = g.bottom + 4 + p.height <= h - 8 || h - g.bottom >= g.top;
    m.style.top = (below ? g.bottom + 4 : g.top - 4 - p.height) + "px";
    m.style.left = Math.max(8, g.left + p.width <= w - 8 ? g.left : g.right - p.width) + "px";
  };
  for (const t of document.querySelectorAll('#menu-tabs [aria-haspopup="menu"]')) {
    const m = document.getElementById(t.getAttribute("aria-controls"));
    const isOpen = () => t.getAttribute("aria-expanded") === "true";
    const open = (last) => {
      m.hidden = false; m.showPopover(); t.setAttribute("aria-expanded", "true"); place(t, m);
      const list = items(m); (list[last ? list.length - 1 : 0] || m).focus();
    };
    const close = (back) => {
      if (m.matches(":popover-open")) m.hidePopover();
      m.hidden = true; t.setAttribute("aria-expanded", "false"); if (back) t.focus();
    };
    t.addEventListener("click", () => (isOpen() ? close(true) : open(false)));
    t.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(e.key === "ArrowUp"); }
    });
    m.addEventListener("keydown", (e) => {
      const list = items(m), n = list.length, i = list.indexOf(document.activeElement);
      const to = { ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (e.key === "Escape") { e.preventDefault(); close(true); }
      else if (e.key === "Tab") { t.focus(); close(false); }
      else if (to !== undefined) { e.preventDefault(); list[to].focus(); }
    });
    m.addEventListener("click", (e) => {
      const it = e.target.closest('[role="menuitem"]');
      if (!it) return;
      e.preventDefault();
      if (it.getAttribute("aria-disabled") !== "true") close(true);
    });
    document.addEventListener("pointerdown", (e) => { if (isOpen() && !m.contains(e.target) && !t.contains(e.target)) close(false); }, true);
  }
  for (const list of document.querySelectorAll('#menu-tabs [role="tablist"]')) {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const pick = (tab) => {
      for (const x of tabs) {
        const on = x === tab;
        x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
      }
      tab.focus();
    };
    list.addEventListener("click", (e) => { const tab = e.target.closest('[role="tab"]'); if (tab) pick(tab); });
    list.addEventListener("keydown", (e) => {
      const n = tabs.length, i = tabs.indexOf(document.activeElement);
      const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (i >= 0 && to !== undefined) { e.preventDefault(); pick(tabs[to]); }
    });
  }
})();
</script>`

// D-236: the one-row bar on a phone, in a 390 px frame so its phone rules apply at any window width: a long org name on its own row,
// and the same bar without an org switcher on one row. Invented names.
const barPhoneDoc = (withOrg: boolean): string => {
  const longName = 'Holm Snedkeri og Tømrerforretning ApS'
  const b = bar({
    lang: 'da',
    product: 'sitespring',
    productLabel: 'SiteSpring',
    home: '#',
    ...(withOrg
      ? {
          org: {
            current: { slug: 'holm', name: longName, role: 'owner' },
            orgs: [
              { slug: 'holm', name: longName, role: 'owner', href: '#' },
              { slug: 'globex', name: 'Globex', role: 'admin', href: '#' },
            ],
          },
          products: {
            items: [
              { name: 'SiteSpring', href: '#', current: true },
              { name: 'DataSpring', href: '#' },
            ],
            accountHref: '#',
          },
        }
      : {}),
    userMenu: {
      name: 'Karen Holm',
      email: 'karen@example.com',
      accountHref: '#',
      signOut: { action: '#' },
    },
    help: { lang: 'da', product: 'SiteSpring', href: '#' },
  })
  return `<!doctype html><html lang="da" data-product="sitespring"><head><meta charset="utf-8"><title>Topbjælke</title><link rel="stylesheet" href="../tokens.css"><link rel="stylesheet" href="../fonts.css"><link rel="stylesheet" href="../components.css"></head><body>${String(b)}</body></html>`
}

const BAR_PHONE_DEMO = html`<div class="demo-grid"><iframe class="demo-phone" title="Topbjælken med en lang organisation, 390 px" srcdoc="${barPhoneDoc(true)}"></iframe><iframe class="demo-phone" title="Topbjælken uden organisationsvælger, 390 px" srcdoc="${barPhoneDoc(false)}"></iframe></div>`

const body = html`<div class="demo-head">${controls}
${crumbs('Placering', [
  { label: 'Forside', href: '#' },
  { label: 'Komponenter', href: '#' },
])}
<h1>Din konto</h1>
<p class="lede">Logget ind som <b>mette@eksempel.dk</b>. Alt på siden er tegnet af @forspring/ui uden script.</p></div>

<section><h2>Beskeder</h2>
${notice({ text: 'Vi sender en mail, når eksporten er klar.' })}
${notice({ label: 'Værkstedsnote', icon: 'clock', text: 'Værkstedet har lukket tidligere fredag.' })}
${notice({ tone: 'success', text: 'Du har taget imod invitationen.', action: { label: 'Åbn siderne', href: '#' } })}
${notice({ tone: 'warning', title: 'Din prøveperiode udløber om 3 dage', text: 'Vælg en plan for at beholde dine sider.', action: { label: 'Vælg plan', href: '#' } })}
${notice({ tone: 'error', text: 'Det lykkedes ikke. Hent siden igen og prøv en gang til.', action: { label: 'Prøv igen', href: '#' } })}
${notice({ tone: 'error', title: 'Noget gik galt hos os', text: 'Intet er gået tabt. Prøv igen om lidt.', ref: '4bf92f35', lang: 'da' })}
${notice({ label: 'Opbevaring', icon: 'file-text', text: 'Din eksport gemmes i 30 dage.', action: { label: 'Hent den', href: '#' } })}
</section>

<section><h2>Signaler</h2>
<p>Tilstanden for noget, der overvåges: et mærke i form og farve, altid med ordet.</p>
<div class="demo-row">${signal('Oppe', 'ok')}${signal('Forsinket', 'warn')}${signal('Nede', 'down')}${signal('Sat på pause', 'off')}</div>
${notice({ signal: 'down', title: '2 tjek er nede', text: html`<a href="#">Månedlig fakturakørsel</a>, <a href="#">Natlig backup</a>` })}
${notice({ signal: 'ok', title: 'Alt kører', text: 'Alle 14 tjek har meldt sig til tiden.' })}
</section>

<section><h2>Knapper og mærker</h2>
<div class="demo-row">${button({ label: 'Gem' })}${button({ label: 'Annuller', variant: 'ghost', type: 'button' })}${dialogTrigger({ dialog: 'delete-site', href: 'pages/delete-site.da.html', label: 'Slet hjemmesiden', variant: 'danger' })}${button({ label: 'Åbn SiteSpring', href: '#' })}</div>
<p class="fine">Ingen knap er slået fra. Må man ikke gøre noget, står knappen der ikke, og siden siger hvorfor: “Kun administratorer kan invitere folk.”</p>
<div class="demo-row">${button({ label: 'Tag imod', small: true })}${button({ label: 'Afslå', variant: 'ghost', small: true })}${button({ label: 'Fjern', variant: 'danger', small: true })}</div>
<div class="demo-row">${tag('platform')}${tag('Denne enhed')}${tag('Ny', 'primary')}${tag('Aktiv', 'success')}${tag('Afventer', 'warning')}${tag('Spærret', 'danger')}</div>
<div class="demo-row">${removableTag({ text: 'Kok', remove: { label: 'Fjern Kok fra Carla Ferreira', name: 'role', value: 'kok' } })}${removableTag({ text: 'Bogholder', remove: { label: 'Fjern Bogholder fra Carla Ferreira', name: 'role', value: 'bogholder' } })}</div>
</section>

<section><h2>Værktøjslinje</h2>
<p>Felter, valg og knapper har samme højde i hver størrelse og står på én linje, når der er plads. Ellers giver feltet plads først.</p>
<form class="toolbar demo-row" method="get" action="#" role="search" aria-label="Søg i kunder"><input type="search" name="q" aria-label="Søg i kunder" placeholder="Søg i kunder"><select name="status" aria-label="Status"><option>Alle</option><option>Aktive</option><option>Spærrede</option></select>${button({ label: 'Søg' })}${button({ label: 'Ryd', variant: 'ghost', type: 'reset' })}</form>
<div class="toolbar demo-row"><input class="small" type="search" aria-label="Filtrer fakturaer" placeholder="Filtrer"><select class="small" aria-label="Periode"><option>Denne måned</option><option>Sidste måned</option></select>${button({ label: 'Eksporter', variant: 'ghost', small: true, type: 'button' })}<select class="small" aria-label="Valuta" disabled><option>DKK</option></select></div>
</section>

<section><h2>Lister</h2>
${list([
  { name: 'SiteSpring', action: html`<a class="go" href="#">Åbn SiteSpring</a>` },
  { name: 'DataSpring', action: html`<a class="go" href="#">Åbn DataSpring</a>` },
  {
    name: 'Chrome på macOS',
    meta: 'Logget ind 9. okt. 2026 14.02, sidst brugt 10. okt. 2026 08.15',
    action: tag('Denne enhed'),
  },
  {
    name: 'Safari på iOS',
    meta: 'Logget ind 2. okt. 2026 19.40, sidst brugt 8. okt. 2026 22.03',
    action: button({
      label: 'Log ud her',
      variant: 'ghost',
      small: true,
      ariaLabel: 'Log ud her, Safari på iOS',
    }),
  },
])}
</section>

<section><h2>Tabeller</h2>
${peopleTable}
<p class="fine">På en telefon flytter rollen ind under navnet, og ordene Til og Fra forsvinder.</p>
<div style="margin-top: var(--space-6)">${wideTable}</div>
</section>

<section id="tjek"><h2>Tabel med mange rækker</h2>
<p>En lang liste får søgning, filtre, en rækkefølge, der står skrevet, og sider. Det hele er links og en GET-formular, så det virker uden script, og adressen husker, hvor man er.</p>
${checksTable}
</section>

<section><h2>Formular</h2>
<p>Sådan ser formularen ud, når den er sendt med fejl: en oversigt øverst, der får fokus og linker til hvert felt, og fejlen ved feltet. De påkrævede felter står med ord, fordi de er færrest her.</p>
${card(html`${FORM_ERRORS}<form class="form" method="post" action="#">
${field({ label: 'Navn', name: 'name', value: 'Mette Kexample', autocomplete: 'name' })}
${field({ label: 'Mail', name: 'email', type: 'email', value: 'mette@eksempel', required: true, error: 'Skriv en hel mailadresse, fx navn@firma.dk.', autocomplete: 'email' })}
${field({
  label: 'Rolle',
  name: 'role',
  control: 'select',
  required: true,
  hint: 'Administratorer kan slå produkter til og fra for andre.',
  error: 'Vælg, hvad Mette skal kunne.',
  options: [
    { value: '', label: 'Vælg en rolle', selected: true },
    { value: 'member', label: 'Medlem' },
    { value: 'admin', label: 'Administrator' },
  ],
})}
${field({ label: 'Besked til Mette', name: 'note', control: 'textarea' })}
<fieldset><legend>Produkter at slå til</legend><label><input type="checkbox" name="p" value="site" checked> SiteSpring</label><label><input type="checkbox" name="p" value="data"> DataSpring</label></fieldset>
${actions({ primary: button({ label: 'Send invitation' }), secondary: button({ label: 'Annuller', variant: 'ghost', href: '#' }) })}
</form>`)}
</section>

<section><h2>Tomt, henter og fejl</h2>
<div class="demo-grid demo-two">
${state({ kind: 'empty', title: 'Ingen kunder endnu', text: 'Når du opretter en kunde, står den her.', action: button({ label: 'Opret kunde', small: true }) })}
${state({ kind: 'empty', title: 'Ingen kunder matcher “Østerbro”', text: 'Der er 14 kunder i alt.', action: button({ label: 'Ryd søgningen', variant: 'ghost', small: true, type: 'button' }) })}
${state({ kind: 'loading', title: 'Henter kunder' })}
${state({ kind: 'failed', title: 'Kunderne kunne ikke hentes', text: 'Vi ved ikke, om der er nogen. Prøv igen om lidt.', action: button({ label: 'Prøv igen', variant: 'ghost', small: true, type: 'button' }) })}
</div>
</section>

<section><h2>Dialog og bekræftelse før sletning</h2>
<p>Noget, der ikke kan fortrydes, sker aldrig med ét klik. Dialogen siger, hvad der går tabt, beder om navnet og har det sikre valg først. Uden script fører knappen til <a href="pages/delete-site.da.html">en side med det samme spørgsmål</a>.</p>
${actions({ primary: button({ label: 'Udgiv ændringer', type: 'button' }), secondary: button({ label: 'Se ændringerne', variant: 'ghost', href: '#' }), destructive: dialogTrigger({ dialog: 'delete-site', href: 'pages/delete-site.da.html', label: 'Slet hjemmesiden', variant: 'danger' }) })}
${confirmDestructive(DELETE_SITE('da'))}
</section>

<section id="toast"><h2>Toast, værktøjstip og ikoner</h2>
<p>En toast siger, hvad den sidste handling gjorde, efter at siden er sendt og hentet igen. På en side ligger den nederst i vinduet; her står de fire i rækkefølge. Luk er et link til siden uden beskeden, så det virker uden script.</p>
<div class="demo-toasts">${toastRegion({
  lang: 'da',
  toasts: [
    toast({
      lang: 'da',
      id: 'toast-success',
      tone: 'success',
      text: 'Ændringerne er gemt.',
      dismissHref: '#toast',
    }),
    toast({
      lang: 'da',
      id: 'toast-info',
      text: 'Eksporten er gået i gang. Vi sender en mail, når den er klar.',
      dismissHref: '#toast',
    }),
    toast({
      lang: 'da',
      id: 'toast-warning',
      tone: 'warning',
      text: 'Siden er udgivet, men 2 billeder mangler en alternativ tekst.',
      action: { label: 'Se billederne', href: '#toast' },
      dismissHref: '#toast',
    }),
    toast({
      lang: 'da',
      id: 'toast-danger',
      tone: 'danger',
      text: 'Mailen kunne ikke sendes. Prøv igen om lidt.',
      action: { label: 'Prøv igen', href: '#toast' },
      dismissHref: '#toast',
    }),
  ],
})}</div>
<p>Et værktøjstip forklarer noget, man kan klare sig uden. Det åbner, når man trykker på knappen, og lukker med Escape eller et tryk ved siden af. Det, man skal vide for at udfylde feltet, står i hjælpeteksten.</p>
${card(
  html`<form class="form" method="post" action="#">${field({ label: 'Firmanavn', name: 'company', required: true, requiredWord: false, autocomplete: 'organization' })}${field(
    {
      label: 'CVR-nummer',
      name: 'cvr',
      optional: true,
      hint: 'Otte cifre, fx 12345678.',
      autocomplete: 'off',
      help: tooltip({
        id: 'cvr-tip',
        label: 'Mere om CVR-nummer',
        trigger: icon('help-circle'),
        text: 'Vi slår firmaets navn og adresse op i CVR-registret, så du ikke skal skrive dem.',
      }),
    },
  )}</form>`,
)}
<div class="demo-row" style="margin-top: var(--space-6)">${button({ label: 'Ny kunde', icon: 'plus', type: 'button' })}${button({ label: 'Hent CSV', icon: 'download', variant: 'ghost', type: 'button' })}${button({ label: 'Åbn i SiteSpring', icon: 'external-link', variant: 'ghost', href: '#' })}${button({ label: '', icon: 'trash', variant: 'danger', small: true, type: 'button', ariaLabel: 'Slet kunden' })}</div>
<ul class="demo-icons" aria-label="Alle ikoner">${ICON_NAMES.map((n) => html`<li>${icon(n)}<code>${n}</code></li>`)}</ul>
</section>

<section><h2>Agentgodkendelse</h2>
<p>En agent spørger, før den gør noget, der rækker ud over den selv: hvem der spørger, hvorfor, hvad der ændres, og hvad det gør. Siden siger det samme som kortet i Slack, og når nogen har besluttet, viser hver kopi beslutningen.</p>
${REMINDERS}
${REMINDERS_DONE}
<h3>Før og efter</h3>
${BRIEF_DIFF}
</section>

${connectPanel(CONNECT('da'))}
<p class="fine">Panelet som side for sig i SiteSpring: <a href="pages/connect.da.html">dansk</a>, <a href="pages/connect.en.html" lang="en" hreflang="en">English</a>.</p>

<section><h2>Sider omkring log ind</h2>
<p>Standardsiderne, som hvert produkt viser med de samme ord (her i DataSpring). Hver er en side for sig.</p>
${list(PAGES.map(([name, title]) => ({ name: title, meta: html`<span lang="en">${name}</span>`, action: html`<span class="actions"><a class="go" href="${`pages/${name}.da.html`}">Dansk</a> <a class="go" href="${`pages/${name}.en.html`}" lang="en" hreflang="en">English</a></span>` })))}
</section>

<section><h2>Log ind</h2>
<div style="max-width: 480px" data-ui-audit-specimen>${card(html`<h1>Log ind på Forspring</h1><p class="lede">Én konto til SiteSpring, DataSpring og Spring.</p>
<form method="post" action="#">${googleButton('Fortsæt med Google')}</form>
${orDivider('eller')}
<form class="form" method="post" action="#">${field({ label: 'Mail', name: 'signin-email', type: 'email', autocomplete: 'email' })}${button({ label: 'Send mig et link', wide: true })}</form>
<p class="fine">Ved at logge ind accepterer du <a href="#">vilkårene</a>.</p>`)}</div>
</section>

${MICRO}
<section><h2>Produktmærker</h2>
<div class="cards">
${(
  [
    ['sitespring', 'SiteSpring', 'Hjemmesider, der bliver fundet'],
    ['dataspring', 'DataSpring', 'Tal fra alle jeres systemer ét sted'],
    ['appspring', 'AppSpring', 'Jeres egne apps'],
    ['spring', 'Spring', 'AI-kollegaen i Slack og Teams'],
    ['pulsespring', 'PulseSpring', 'Overvågning af sites og integrationer'],
    ['flowspring', 'FlowSpring', 'Faste processer, der kører af sig selv'],
  ] as const
).map(([p, name, line]) =>
  card(
    html`${productMark(p)}<h2>${name}</h2><p>${line}</p><p><a class="go" href="#">Åbn ${name}</a></p>`,
  ),
)}
</div>
<h3>Tilføj et produkt</h3>
${list([
  {
    name: html`${productMark('pulsespring', { small: true, off: true })} PulseSpring`,
    meta: 'Ikke slået til',
    action: html`<a class="go" href="#">Tilføj PulseSpring</a>`,
  },
  {
    name: html`${productMark('flowspring', { small: true, off: true })} FlowSpring`,
    meta: 'Ikke slået til',
    action: html`<a class="go" href="#">Tilføj FlowSpring</a>`,
  },
])}
</section>
<section id="multi-combobox"><h2>Flervalg med søgning</h2>
<p>Skriv for at finde, vælg flere, og se valgene som mærker i feltet. Hvert mærke har sit eget kryds, og Backspace i det tomme felt fjerner det sidste. Valgene sendes som skjulte felter, så formularen virker uden script for det, der allerede er valgt.</p>
${card(html`<form class="form" method="get" action="#multi-combobox">
${multiCombobox({ name: 'mc-empty', label: 'Ansvarlige', options: MC_PEOPLE, placeholder: 'Skriv et navn', help: 'Vælg dem, der skal godkende.' })}
${multiCombobox({ name: 'mc-three', label: 'Deltagere', options: MC_PEOPLE, selected: ['ines', 'mette', 'ole'] })}
${multiCombobox({ name: 'mc-many', label: 'Kunder', options: MC_CUSTOMERS, help: '60 kunder: skriv for at finde den rigtige.' })}
${multiCombobox({ name: 'mc-max', label: 'Kontaktpersoner', options: MC_PEOPLE, selected: ['anna', 'jens', 'ines'], max: 3, help: 'Højst 3.' })}
${multiCombobox({ name: 'mc-off', label: 'Godkendere', options: MC_PEOPLE, selected: ['mette'], disabled: true })}
${multiCombobox({ name: 'mc-unnamed', label: 'Kunder uden navn', options: [{ value: 'kunde-4711', label: '' }, ...MC_CUSTOMERS.slice(0, 4)], selected: ['kunde-4711'], help: 'En kunde uden navn vises med sit id, så fejlen i data kan ses.' })}
</form>`)}
</section>
${PARTS}
<section id="react"><h2>React-knap og dialog</h2>
<p>En app i React får kittets knap og dialog som komponenter. Med asChild bliver appens eget link til knappen uden noget omkring det, og dialogen åbner og lukker efter appens tilstand.</p>
${REACT_DEMO}
${REACT_DIALOG}${raw(REACT_DIALOG_SCRIPT)}
</section>
<section id="select-listbox"><h2>Valg fra liste</h2>
<p>Til en app, der selv tegner listen: en knap, der ser ud som det almindelige valgfelt, og en liste med rækker, der har samme højde og kant som menuens. Det valgte har et flueben og fed skrift, aldrig kun farve. Appen sætter rollerne og tasterne; siden her er kun klasserne.</p>
${card(html`<form class="form" method="get" action="#select-listbox">
<div class="field"><label for="sel-closed">Rolle</label><button type="button" class="select-trigger" id="sel-closed" role="combobox" aria-haspopup="listbox" aria-expanded="false">Redaktør</button></div>
<div class="field"><label id="sel-open-label" for="sel-open">Rolle, listen åben</label><button type="button" class="select-trigger" id="sel-open" role="combobox" aria-haspopup="listbox" aria-expanded="true" aria-controls="sel-open-list" aria-activedescendant="sel-open-admin">Redaktør</button><div class="select-listbox" id="sel-open-list" role="listbox" aria-labelledby="sel-open-label"><div class="select-option" id="sel-open-viewer" role="option" aria-selected="false">Læser</div><div class="select-option" id="sel-open-editor" role="option" aria-selected="true">Redaktør</div><div class="select-option" id="sel-open-admin" role="option" aria-selected="false" data-active>Administrator</div><div class="select-option" id="sel-open-owner" role="option" aria-selected="false" aria-disabled="true">Ejer (kun kontoens ejer)</div></div></div>
<div class="field"><label for="sel-empty">Rolle, ikke valgt endnu</label><button type="button" class="select-trigger" id="sel-empty" role="combobox" aria-haspopup="listbox" aria-expanded="false" data-placeholder>Vælg en rolle</button></div>
<div class="field"><label for="sel-invalid">Rolle, mangler</label><button type="button" class="select-trigger" id="sel-invalid" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-invalid="true" aria-describedby="sel-invalid-error" data-placeholder>Vælg en rolle</button><p class="field-error" id="sel-invalid-error">Vælg, hvad Mette skal kunne.</p></div>
<div class="field"><label for="sel-off">Rolle, låst</label><button type="button" class="select-trigger" id="sel-off" role="combobox" aria-haspopup="listbox" aria-expanded="false" disabled>Ejer</button></div>
<div class="field"><label for="sel-small">Rolle, lille</label><button type="button" class="select-trigger small" id="sel-small" role="combobox" aria-haspopup="listbox" aria-expanded="false">Læser</button></div>
</form>`)}
</section>
<section><h2>Fejl med detaljer</h2>
<p>Den ene fejlkomponent: en almindelig sætning om, hvad der skete, sporings-id'et under Detaljer, og Prøv igen kun når handlingen er sikker at gentage. Produktet afgør det med <code>retry.safe</code>.</p>
${errorState({ lang: 'da', text: 'Vi kunne ikke hente dine kontakter.', trace: '4bf92f3577b34da6a3ce929d0e0e4736', retry: { href: '#', safe: true } })}
${errorState({ lang: 'da', text: 'Betalingen gik ikke igennem. Tjek kortet, før du prøver igen.', trace: '00f067aa0ba902b7a3ce929d0e0e4736', retry: { href: '#', safe: false } })}
<div lang="en">
${errorState({ lang: 'en', text: 'We could not load your contacts.', trace: '4bf92f3577b34da6a3ce929d0e0e4736', retry: { href: '#', safe: true } })}
${errorState({ lang: 'en', text: 'The payment did not go through. Check the card before you try again.', trace: '00f067aa0ba902b7a3ce929d0e0e4736' })}
</div>
</section>
<section id="bar-phone"><h2>Topbjælke på telefon</h2>
<p>På en telefon får organisationsvælgeren sin egen række under mærket, så et langt navn står helt, og mærket aldrig bliver skåret. Uden organisationsvælger bliver bjælken på én række. Rammen her er 390 px bred, som en telefon.</p>
${BAR_PHONE_DEMO}
</section>
<section id="table-wide"><h2>Tabel i fuld bredde</h2>
<p>En side med en tabel bruger vinduets bredde: rammen og siden vokser til 2560 px, og tabellen ruller kun sidelæns, når vinduet ikke kan rumme den. Den første kolonne, rækkens navn, står fast i starten og skæres aldrig. I en celle står signalets prik og ord, teksten og linket på én grundlinje. Ét faktum pr. kolonne: tilstanden og tidspunktet har hver sin kolonne, eller står på én linje.</p>
${TABLE_WIDE}
</section>

<section id="page-header-compact"><h2>Kompakt sidehoved</h2>
<p>En side, der skal bruge sin højde, står i vinduet og ruller ikke (<code>data-fit</code> på sidens ramme); kun ét område i den ruller. Dens sidehoved er kompakt: tilbagelinket, titlen og handlingerne står på én linje, på telefonen kommer handlingerne på linjen under. Stadig én h1, og knapperne beholder deres 44 px.</p>
<div data-ui-audit-specimen>${pageHeader({
  title: 'Gennemsyn: Acme Energi',
  back: { label: 'Acme Energi', href: '#' },
  status: { label: 'Kladde', tone: 'warning' },
  primary: { label: 'Inviter en læser', type: 'button' },
  secondary: [{ label: 'Udgiv', type: 'button' }],
  compact: true,
})}</div>
</section>
${connectScript()}
${dialogScript()}
${multiComboboxScript()}
${raw(SCRIPT)}${raw(LIVE)}${raw(PARTS_SCRIPT)}`

export function demoPage(): string {
  return String(
    shell({
      lang: 'da',
      title: 'Komponenter',
      productLabel: 'konto',
      homeLabel: 'Forspring konto, forside',
      brandBase: '../brand/',
      head,
      org: { current: ORGS[0]!, orgs: ORGS, path: '/o/bager-holmen/komponenter', peopleHref: '#' },
      products: {
        items: PRODUCTS.filter(([key]) => key !== 'forspring').map(([key, name]) => ({
          name,
          href: `?product=${key}`,
        })),
        accountHref: '#',
      },
      userMenu: METTE('da', 'index.html', 'index.html'),
      menu: {
        label: 'Hovedmenu',
        toggle: 'Menu',
        groups: [
          {
            items: [
              { label: 'Komponenter', href: '#', current: true },
              { label: 'Overblik', href: '#', badge: { text: '2', signal: 'down', label: 'nede' } },
              { label: 'Advarsler', href: '#' },
            ],
          },
          {
            label: 'Projekter',
            items: [
              { label: 'Webshop', href: '#', badge: { text: '2', signal: 'down', label: 'nede' } },
              { label: 'Bogføring', href: '#' },
            ],
          },
        ],
      },
      footer: [
        { label: 'English', href: '#', lang: 'en' },
        { label: 'Privatlivspolitik', href: 'https://forspring.ai/privatlivspolitik' },
        { label: 'Vilkår', href: 'https://forspring.ai/vilkaar' },
        { label: 'forspring.ai', href: 'https://forspring.ai' },
      ],
      body,
    }),
  )
}

const ADMINS = [
  { name: 'Jonas Hexample', email: 'jonas@eksempel.dk' },
  { name: 'Aisha Rexample', email: 'aisha@eksempel.dk' },
]

function standard(name: string, lang: Lang): StandardPage {
  const orgs = ORGS.map((o) => ({ ...o, href: `/o/${o.slug}/` }))
  if (name === 'choose-org')
    return chooseOrgPage({
      lang,
      product: 'DataSpring',
      lastHere: 'olstue-globex',
      orgs: orgs.map((o, i) => ({
        ...o,
        lastUsed: new Date(Date.UTC(2026, 9, 12 - i * 3, 9, 30)),
      })),
    })
  if (name === 'no-org')
    return noOrgPage({
      lang,
      product: 'DataSpring',
      email: 'mette@eksempel.dk',
      ask: ADMINS,
      accountHref: '#',
    })
  const reason = name.slice('refused-'.length) as Refusal
  return refusedPage({
    lang,
    reason,
    org: ORGS[0]!.name,
    orgs,
    people:
      reason === 'org_suspended'
        ? [{ name: 'Mette Kexample', email: 'mette@eksempel.dk' }]
        : reason === 'not_signed_in' ||
            reason === 'org_required' ||
            reason === 'org_mismatch' ||
            reason === 'account_unavailable'
          ? undefined
          : ADMINS,
    signInHref: '#',
    billingHref: '#',
    roleNeeded: 'admin',
    credentialOrg: ORGS[1]!.name,
    command:
      reason === 'not_signed_in'
        ? 'dataspring auth login'
        : reason === 'org_required'
          ? 'dataspring datacore status --org bager-holmen'
          : undefined,
    // The account not answering is an upstream error, so it carries the request's ref (hub D-88).
    ref: reason === 'account_unavailable' ? '4bf92f35' : undefined,
  })
}

/** The standard pages' blocks on one gap each (ui-audit block-gap, D-159): the kit's helpers draw 8, 16 and 24 in one card, and
 *  these pages (the demo's own, built from the helpers) set one flow gap in a card, a section and the page. */
const PAGE_GAP_STYLE = `
main#main > :where(:not(dialog)) { margin-block: 0; }
main#main > :where(:not(dialog)) + :where(:not(dialog)) { margin-block-start: var(--space-6); }
main#main .std-page > *, main#main section.connect > *, main#main .approval > * { margin-block: 0; }
main#main .std-page > * + *, main#main section.connect > * + *, main#main .approval > * + * { margin-block-start: var(--space-6); }
`

/** dist/demo/pages/org-picker.<lang>.html: the sign-in org picker as the account shows it (no bar: the person has signed
 *  in but no org is chosen yet). Kept out of the standard pages' list on the index, so the index's look stays as it is. */
function orgPickerPages(out: Record<string, string>): void {
  for (const lang of ['da', 'en'] as const) {
    const name = 'org-picker'
    out[`pages/${name}.${lang}.html`] =
      String(
        shell({
          lang,
          product: 'spring',
          productLabel: 'Spring',
          homeLabel: lang === 'da' ? 'Spring, forside' : 'Spring, home',
          brandBase: '../../brand/',
          head: raw(
            `<link rel="stylesheet" href="../../tokens.css"><link rel="stylesheet" href="../../fonts.css"><link rel="stylesheet" href="../../components.css"><style>${PAGE_GAP_STYLE}</style>`,
          ),
          userMenu: METTE(lang, `${name}.da.html`, `${name}.en.html`),
          footer: [
            lang === 'da'
              ? { label: 'English', href: `${name}.en.html`, lang: 'en' }
              : { label: 'Dansk', href: `${name}.da.html`, lang: 'da' },
            { label: lang === 'da' ? 'Alle komponenter' : 'All components', href: '../index.html' },
          ],
          ...orgPickerPage({
            lang,
            action: '#',
            fields: { csrf: 'demo' },
            connecting: {
              kind: lang === 'da' ? 'Slack-workspace' : 'Slack workspace',
              name: 'Acme',
            },
            subtitle:
              lang === 'da'
                ? 'Hvilken organisation skal Slack-workspacet Acme forbindes med?'
                : 'Which organisation should the Slack workspace Acme connect to?',
            note:
              lang === 'da'
                ? 'Du kan kun ændre det senere ved at fjerne Spring fra workspacet og installere den igen.'
                : 'You can change this later only by removing Spring from the workspace and installing it again.',
            // A demo of the role words: a real caller lists only the roles it allows (Spring's install: owner and admin),
            // so the viewer row here only shows how each access level reads.
            orgs: ORGS.map((o) => ({ value: `sealed.${o.slug}`, name: o.name, role: o.role })),
          }),
        }),
      ) + '\n'
  }
}

/** dist/demo/pages/connect.<lang>.html: the connect panel on a page of its own, in SiteSpring's bar. */
function connectPages(out: Record<string, string>) {
  for (const lang of ['da', 'en'] as const) {
    const da = lang === 'da'
    out[`pages/connect.${lang}.html`] =
      String(
        shell({
          lang,
          product: 'sitespring',
          productLabel: 'SiteSpring',
          homeLabel: da ? 'SiteSpring, forside' : 'SiteSpring, home',
          title: da ? 'Forbind en agent' : 'Connect an agent',
          brandBase: '../../brand/',
          head: raw(
            `<link rel="stylesheet" href="../../tokens.css"><link rel="stylesheet" href="../../fonts.css"><link rel="stylesheet" href="../../components.css"><style>${PAGE_GAP_STYLE}</style>`,
          ),
          org: { current: ORGS[0]!, orgs: ORGS, path: '/o/bager-holmen/agents', peopleHref: '#' },
          products: {
            items: [
              { name: 'SiteSpring', href: '/o/bager-holmen/', current: true },
              { name: 'DataSpring', href: '#' },
              { name: 'PulseSpring', href: '#' },
            ],
            accountHref: '#',
          },
          userMenu: METTE(lang, 'connect.da.html', 'connect.en.html'),
          footer: [
            da
              ? { label: 'English', href: 'connect.en.html', lang: 'en' }
              : { label: 'Dansk', href: 'connect.da.html', lang: 'da' },
            { label: da ? 'Alle komponenter' : 'All components', href: '../index.html' },
          ],
          body: html`${connectPanel({ ...CONNECT(lang), headingLevel: 1 })}${connectScript()}`,
        }),
      ) + '\n'
  }
}

/** dist/demo/pages/delete-site.<lang>.html: the confirm as the page a trigger's link leads to with
 *  no script (D-23), in SiteSpring's bar. Keep leads back to the components page. */
function confirmPages(out: Record<string, string>) {
  for (const lang of ['da', 'en'] as const) {
    const da = lang === 'da'
    const o = DELETE_SITE(lang)
    out[`pages/delete-site.${lang}.html`] =
      String(
        shell({
          lang,
          product: 'sitespring',
          productLabel: 'SiteSpring',
          homeLabel: da ? 'SiteSpring, forside' : 'SiteSpring, home',
          title: o.title,
          narrow: true,
          brandBase: '../../brand/',
          head: raw(
            `<link rel="stylesheet" href="../../tokens.css"><link rel="stylesheet" href="../../fonts.css"><link rel="stylesheet" href="../../components.css"><style>${PAGE_GAP_STYLE}</style>`,
          ),
          org: {
            current: ORGS[0]!,
            orgs: ORGS,
            path: '/o/bager-holmen/sites/bakery.example/delete',
            peopleHref: '#',
          },
          products: {
            items: [
              { name: 'SiteSpring', href: '/o/bager-holmen/', current: true },
              { name: 'DataSpring', href: '#' },
              { name: 'PulseSpring', href: '#' },
            ],
            accountHref: '#',
          },
          userMenu: METTE(lang, 'delete-site.da.html', 'delete-site.en.html'),
          footer: [
            da
              ? { label: 'English', href: 'delete-site.en.html', lang: 'en' }
              : { label: 'Dansk', href: 'delete-site.da.html', lang: 'da' },
            { label: da ? 'Alle komponenter' : 'All components', href: '../index.html' },
          ],
          body: confirmDestructive({ ...o, page: { keepHref: '../index.html' } }),
        }),
      ) + '\n'
  }
}

/** dist/demo/pages/approval.<lang>.html: the approval page from the kit's parts (D-148), in AppSpring's bar. Kept off the
 *  components page, so its look and the visual baselines stay as they are. */
function approvalPages(out: Record<string, string>) {
  for (const lang of ['da', 'en'] as const) {
    const da = lang === 'da'
    out[`pages/approval.${lang}.html`] =
      String(
        shell({
          lang,
          product: 'appspring',
          productLabel: 'AppSpring',
          homeLabel: da ? 'AppSpring, forside' : 'AppSpring, home',
          title: da ? 'Godkendelser' : 'Approvals',
          brandBase: '../../brand/',
          head: raw(
            `<link rel="stylesheet" href="../../tokens.css"><link rel="stylesheet" href="../../fonts.css"><link rel="stylesheet" href="../../components.css"><style>${PAGE_GAP_STYLE}</style>`,
          ),
          org: {
            current: ORGS[0]!,
            orgs: ORGS,
            path: '/o/bager-holmen/approvals',
            peopleHref: '#',
          },
          products: {
            items: [
              { name: 'AppSpring', href: '/o/bager-holmen/', current: true },
              { name: 'DataSpring', href: '#' },
              { name: 'SiteSpring', href: '#' },
            ],
            accountHref: '#',
          },
          userMenu: METTE(lang, 'approval.da.html', 'approval.en.html'),
          footer: [
            da
              ? { label: 'English', href: 'approval.en.html', lang: 'en' }
              : { label: 'Dansk', href: 'approval.da.html', lang: 'da' },
            { label: da ? 'Alle komponenter' : 'All components', href: '../index.html' },
          ],
          body: approvalPageBody(lang),
        }),
      ) + '\n'
  }
}

// The founder's case (D-41): the page from the ui-sdk-trial (trial/pages.ts, "ours") as he saw it, on
// 0.26.0: bar()'s product switcher in a page's own nav, two field() selects and a Save in a bare form,
// and a dialogTrigger() in a paragraph, all with no class of their own. Then the same lead drawn with
// actions(). dist/demo/pages/lead.en.html; the visual test and the four layout checks run on it.
const LEAD_PRODUCTS = [
  { name: 'AppSpring', href: '#', current: true },
  { name: 'SiteSpring', href: '#' },
  { name: 'DataSpring', href: '#' },
]
const STAGES = [
  { value: 'open', label: 'Open' },
  { value: 'won', label: 'Won', selected: true },
  { value: 'lost', label: 'Lost' },
]

function leadPage(): string {
  const switcher = html`<nav aria-label="Products"><details class="switcher bar-menu product-switcher"><summary>Products</summary><div class="bar-panel"><p class="bar-panel-label">Acme has</p><ul>${LEAD_PRODUCTS.map(
    (p) =>
      html`<li><a href="${p.href}"${raw(p.current ? ' aria-current="true"' : '')}><span class="bar-item-name">${p.name}</span></a></li>`,
  )}</ul></div></details></nav>`
  // One rule for a form's actions (D-69, Peter's review of 0.47.1): one row, the primary first, the
  // destructive one at the end, wrapping only when there is no room. The record has one form, made with
  // actions(), where it used to show a bare form beside the actions() one.
  const ours = html`${switcher}
<form>${field({ name: 'stage', label: 'Stage', control: 'select', options: STAGES, lang: 'en', hint: 'Where the lead stands.' })}
${field({ name: 'owner', label: 'Owner', control: 'select', options: [{ value: 'a', label: 'Anna', selected: true }], lang: 'en' })}
${actions({ primary: button({ label: 'Save' }), secondary: button({ label: 'Cancel', variant: 'ghost', href: '#' }), destructive: dialogTrigger({ dialog: 'remove', href: '#remove', label: 'Remove lead', variant: 'danger' }) })}</form>
${dialog({ id: 'remove', title: 'Remove the lead?', body: 'This removes the lead and its notes.', close: 'Keep', alert: true, actions: html`<button type="submit" class="danger">Remove</button>`, form: { action: '#' } })}`
  const css = raw(
    `<link rel="stylesheet" href="../../tokens.css"><link rel="stylesheet" href="../../fonts.css"><link rel="stylesheet" href="../../components.css">`,
  )
  return (
    String(
      html`<!doctype html><html lang="en" data-product="appspring"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Lead</title>${css}</head><body><main id="main" class="wrap"><h1>Lead</h1>${ours}</main>${dialogScript()}
<script>if (new URLSearchParams(location.search).get("open") === "products") document.querySelector("details.product-switcher").open = true;</script></body></html>`,
    ) + '\n'
  )
}

/** dist/demo/pages/portal*.<lang>.html: a portal for people from outside (D-293), from the first page to signed in. portal.<lang>.html
 *  is the page inside and links the others. Kept off the components page, so its look and the visual baselines stay as they are. */
function portalPages(out: Record<string, string>) {
  for (const lang of ['da', 'en'] as const)
    for (const page of ['portal', ...PORTAL_STEPS] as const)
      out[`pages/${page}.${lang}.html`] = portalPage(page, lang)
}

/** dist/demo/pages/<name>.<lang>.html: every standard page, in DataSpring's bar. */
export function standardPages(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name] of PAGES)
    for (const lang of ['da', 'en'] as const) {
      const p = standard(name, lang)
      // The bar as it is on that page: an org once one is known; none on choose-org, no-org and not_signed_in.
      const known = ![
        'choose-org',
        'no-org',
        'refused-not_signed_in',
        'refused-org_required',
        'refused-not_a_member',
        'refused-account_unavailable',
      ].includes(name)
      const signedIn = name !== 'refused-not_signed_in' && name !== 'refused-account_unavailable'
      out[`pages/${name}.${lang}.html`] =
        String(
          shell({
            lang,
            product: 'dataspring',
            productLabel: 'DataSpring',
            homeLabel: lang === 'da' ? 'DataSpring, forside' : 'DataSpring, home',
            brandBase: '../../brand/',
            head: raw(
              `<link rel="stylesheet" href="../../tokens.css"><link rel="stylesheet" href="../../fonts.css"><link rel="stylesheet" href="../../components.css"><style>${PAGE_GAP_STYLE}</style>`,
            ),
            org: known
              ? {
                  current: ORGS[0]!,
                  orgs: ORGS,
                  path: '/o/bager-holmen/datacore/runs',
                  peopleHref: '#',
                }
              : undefined,
            products: known
              ? {
                  items: [
                    { name: 'DataSpring', href: '/o/bager-holmen/', current: true },
                    { name: 'SiteSpring', href: '#' },
                    { name: 'PulseSpring', href: '#' },
                  ],
                  accountHref: '#',
                }
              : undefined,
            userMenu: signedIn ? METTE(lang, `${name}.da.html`, `${name}.en.html`) : undefined,
            footer: [
              lang === 'da'
                ? { label: 'English', href: `${name}.en.html`, lang: 'en' }
                : { label: 'Dansk', href: `${name}.da.html`, lang: 'da' },
              {
                label: lang === 'da' ? 'Alle komponenter' : 'All components',
                href: '../index.html',
              },
            ],
            ...p,
          }),
        ) + '\n'
    }
  connectPages(out)
  confirmPages(out)
  orgPickerPages(out)
  approvalPages(out)
  portalPages(out)
  out['pages/lead.en.html'] = leadPage()
  out['theme-preview.html'] = themePreviewPage()
  out['buttons.html'] = buttonsPage()
  out['brand/index.html'] = brandGuidePage()
  out['brand/one-page.html'] = brandOnePage()
  return out
}
