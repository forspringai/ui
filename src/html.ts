// Small typed helpers that return the component layer's markup as HTML, so a product on Workers can
// draw its pages with no framework (hub ui-standard §1: thin console pages, server-rendered, no
// script). No dependencies, so it runs anywhere a string does.
//
// Everything interpolated is escaped. A helper returns Html, which passes through other helpers and
// the html`` tag unescaped; a plain string is always text. raw() is the one way to vouch for a
// string as markup, for a stylesheet or markup the caller built and escaped itself. String(h) or
// `${h}` gives the HTML.

import { BODY_CLASS } from './body-classes.ts'
import { ICON_NAMES, ICON_PATHS, type IconName } from './icons/lucide.ts'
import { iconSvg } from './icons.ts'
import { safeLogo } from './logo.ts'
import { BUTTON_SCRIPT, MULTI_COMBOBOX_SCRIPT, SPRING_CHAT_SCRIPT } from './page-scripts.ts'
import { SPRING_CHAT, SPRING_NAME } from './spring-chat-words.ts'
import { type BtnSpec, barecnButton, getUi, setUi, type UiMode } from './ui-mode.ts'

export { BODY_CLASS, BODY_CLASSES } from './body-classes.ts'
// A consent page's headers (D-77): never framed, never stored.
export { consentHeaderGaps, consentHeaders, NO_FRAMES } from './headers.ts'
export { ICON_NAMES, type IconName }

// A registered symbol rather than instanceof, so Html from a second copy of this module (src/ and
// dist/, or two installed versions) still passes through instead of being escaped twice.
const BRAND = Symbol.for('@forspring/ui/html')

export class Html {
  readonly value: string
  readonly [BRAND] = true
  constructor(value: string) {
    this.value = value
  }
  toString(): string {
    return this.value
  }
}

/** Text, markup from these helpers, lists of either, or nothing (null, undefined, false). */
export type Content = string | number | Html | null | undefined | false | readonly Content[]

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** Escapes text for an element's content or a quoted attribute. */
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ENTITIES[c]!)

/** Vouches for a string as HTML. Never pass it anything a person or another system wrote. */
export const raw = (s: string): Html => new Html(s)

function render(c: Content): string {
  if (c === null || c === undefined || c === false) return ''
  if (typeof c === 'object' && !Array.isArray(c) && (c as Html)[BRAND] === true)
    return (c as Html).value
  if (Array.isArray(c)) return c.map(render).join('')
  return esc(String(c))
}

/** A template whose interpolations are escaped unless they are Html. */
export function html(strings: TemplateStringsArray, ...values: Content[]): Html {
  let out = strings[0]!
  values.forEach((v, i) => (out += render(v) + strings[i + 1]!))
  return new Html(out)
}

// Attributes from an object: false, null and undefined leave the attribute out, true writes it bare.
type AttrValue = string | number | boolean | null | undefined
function attrs(a: Record<string, AttrValue>): string {
  let out = ''
  for (const [k, v] of Object.entries(a)) {
    if (v === false || v === null || v === undefined) continue
    out += v === true ? ` ${k}` : ` ${k}="${esc(String(v))}"`
  }
  return out
}

// Hrefs come from the product's code, but a javascript: or data: URL would still run when escaped,
// so anything but a relative URL, http(s) or mailto becomes "#".
export function safeHref(href: string): string {
  // Browsers drop tabs, newlines and leading controls before reading the scheme ("java\nscript:").
  const bare = href.replace(/[\u0000-\u0020\u007f]/g, '')
  return !/^[a-z][a-z0-9+.-]*:/i.test(bare) || /^(https?|mailto):/i.test(bare) ? href : '#'
}

const cls = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(' ') || undefined

export { getUi, setUi, type UiMode }

/** btnAttrs() as markup for a template: ` class="..." data-variant=".."` (nothing for a bare kit button). The helpers' own
 *  buttons have no per-call option, so they follow setUi()'s default. */
const bt = (spec: BtnSpec, kitClass?: string, ui?: UiMode): Html =>
  raw(attrs(btnAttrs(ui, spec, kitClass)))

/** Button attributes (D-239): `kitClass` verbatim in kit mode (each site keeps its own class order), or barecn's class +
 *  data-variant + data-size from `spec` in barecn mode. `ui` is the per-call override of setUi(). */
function btnAttrs(
  ui: UiMode | undefined,
  spec: BtnSpec,
  kitClass: string | undefined,
): Record<string, AttrValue> {
  return (ui ?? getUi()) === 'barecn' ? barecnButton(spec) : { class: kitClass }
}

export type Lang = 'da' | 'en' | 'es'
/** The suite's products (hub D-90, D-101); the same list as tokens.js's products, checked by a test. */
export type Product =
  | 'forspring'
  | 'spring'
  | 'sitespring'
  | 'dataspring'
  | 'appspring'
  | 'pulsespring'
  | 'flowspring'

/** Each product's name as its wordmark writes it (hub D-101): never lowercase, never split. */
export const PRODUCT_NAMES: Record<Product, string> = {
  forspring: 'Forspring',
  spring: 'Spring',
  sitespring: 'SiteSpring',
  dataspring: 'DataSpring',
  appspring: 'AppSpring',
  pulsespring: 'PulseSpring',
  flowspring: 'FlowSpring',
}

/** This package's version, the same as package.json's (a test checks), for the default brand path. */
export const VERSION = '0.127.0'
export type Theme = 'light' | 'dark'

// --- Fonts ------------------------------------------------------------------------------------------

// The files' own coverage: Google Fonts' "latin" subset (Basic Latin, Latin-1 and the common
// punctuation), as forspring.ai and the account ship them. Roboto is Latin-1 only.
const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+2000-206F, U+20AC, U+2122, U+2190-2193, U+2212, U+2215, U+2248, U+FEFF, U+FFFD'

// Archivo's own metrics (ascent 87.8%, descent 21%) put its cap band in the middle of the line, but
// the browser rounds ascent and descent to whole pixels apart and floors half a pixel of leading, so
// a label sat up to 1.5 px high in its control (D-42). These overrides keep their sum (108.8%: a
// line-height: normal is unchanged) and move the split, so cap-top to baseline sits within 0.5 px of
// the line's middle at every size from 11 to 24 px on every line from 1 to 1.7 (test/audit.test.ts).
const ARCHIVO_METRICS =
  'ascent-override: 90.5%;\n  descent-override: 18.3%;\n  line-gap-override: 0%;'

const FACES: { family: string; file: string; weight: string; range: string; metrics?: string }[] = [
  {
    family: 'Archivo',
    file: 'archivo.woff2',
    weight: '100 900',
    range: LATIN,
    metrics: ARCHIVO_METRICS,
  },
  { family: 'Archivo Condensed', file: 'archivo-condensed.woff2', weight: '700 900', range: LATIN },
  { family: 'Space Mono', file: 'space-mono.woff2', weight: '400', range: LATIN },
]
const GOOGLE_FACE = {
  family: 'Roboto GSI',
  file: 'roboto-medium.woff2',
  weight: '500',
  range: 'U+0000-00FF',
}

/**
 * The @font-face rules, with the font files under `base` ("/assets/fonts/" when a product serves the
 * package's fonts/ there, "../fonts/" for dist/fonts.css). `google: true` adds Roboto Medium for the
 * Google button.
 */
const face = (f: (typeof FACES)[number], base: string): string =>
  `@font-face {\n  font-family: "${f.family}";\n  src: url("${base}${f.file}") format("woff2");\n  font-weight: ${f.weight};\n  font-style: normal;\n  font-display: swap;\n${f.metrics ? `  ${f.metrics}\n` : ''}  unicode-range: ${f.range};\n}\n`

/**
 * The @font-face rules, with the font files under `base` ("/assets/fonts/" when a product serves the
 * package's fonts/ there, "../fonts/" for dist/fonts.css). `google: true` adds Roboto Medium for the
 * Google button.
 */
export function fontFaces(base: string, opts: { google?: boolean } = {}): string {
  return [...FACES, ...(opts.google ? [GOOGLE_FACE] : [])].map((f) => face(f, base)).join('\n')
}

/** Roboto Medium alone, for the Google button (google-button.css carries it). */
export const googleFontFace = (base: string): string => face(GOOGLE_FACE, base)

// --- The mark ---------------------------------------------------------------------------------------

// The doll (hub D-101): one mark for every product, only its colour changes. Inline it takes the
// page's --mark: the product's accent, ink on Forspring's own pages. The brand files (src/brand.ts)
// draw the same paths with the token colours written in.
export const MARK_VIEWBOX = '-184 -160 368 368'
const MARK_SVG = `<svg class="mark" viewBox="${MARK_VIEWBOX}" width="28" height="28" aria-hidden="true" focusable="false"><g class="fill" fill-rule="evenodd"><path d="M -146.98 63.23 A 160 160 0 1 1 146.98 63.23 A 346 346 0 0 1 -146.98 63.23 Z M -89 -44 a 28 28 0 1 0 56 0 a 28 28 0 1 0 -56 0 M 33 -44 a 28 28 0 1 0 56 0 a 28 28 0 1 0 -56 0"/><path d="M -146.98 63.23 A 346 346 0 0 0 146.98 63.23 A 160 160 0 0 1 -146.98 63.23 Z" transform="translate(0 48)"/></g><path class="coil" d="M 0.0 89.0 C 5.3 89.0 21.3 89.5 32.0 89.1 C 42.7 88.6 58.7 86.4 64.0 86.1 C 69.3 85.9 69.3 86.4 64.0 87.7 C 58.7 88.9 42.7 92.2 32.0 93.7 C 21.3 95.2 10.7 96.2 0.0 96.8 C -10.7 97.3 -21.3 97.3 -32.0 96.8 C -42.7 96.3 -58.7 94.1 -64.0 93.9 C -69.3 93.6 -69.3 94.2 -64.0 95.4 C -58.7 96.7 -42.7 100.0 -32.0 101.5 C -21.3 103.0 -10.7 104.0 -0.0 104.5 C 10.7 105.0 21.3 105.0 32.0 104.6 C 42.7 104.1 58.7 101.9 64.0 101.6 C 69.3 101.4 69.3 101.9 64.0 103.2 C 58.7 104.4 42.7 107.7 32.0 109.2 C 21.3 110.7 10.7 111.7 0.0 112.2 C -10.7 112.8 -21.3 112.8 -32.0 112.3 C -42.7 111.8 -58.7 109.6 -64.0 109.4 C -69.3 109.1 -69.3 109.7 -64.0 110.9 C -58.7 112.2 -42.7 115.5 -32.0 117.0 C -21.3 118.5 -10.7 119.5 -0.0 120.0 C 10.7 120.5 21.3 120.5 32.0 120.1 C 42.7 119.6 58.7 117.4 64.0 117.1 C 69.3 116.9 69.3 117.4 64.0 118.7 C 58.7 119.9 42.7 123.2 32.0 124.7 C 21.3 126.2 10.7 127.2 0.0 127.8 C -10.7 128.3 -21.3 128.3 -32.0 127.8 C -42.7 127.3 -58.7 125.1 -64.0 124.9 C -69.3 124.6 -69.3 125.2 -64.0 126.4 C -58.7 127.7 -42.7 131.0 -32.0 132.5 C -21.3 134.0 -10.7 135.0 -0.0 135.5 C 10.7 136.0 21.3 136.0 32.0 135.6 C 42.7 135.1 58.7 132.9 64.0 132.6 C 69.3 132.4 69.3 132.9 64.0 134.2 C 58.7 135.4 42.7 138.7 32.0 140.2 C 21.3 141.7 10.7 142.7 -0.0 143.2 C -10.7 143.8 -21.3 143.8 -32.0 143.3 C -42.7 142.8 -58.7 140.6 -64.0 140.4 C -69.3 140.1 -69.3 140.7 -64.0 141.9 C -58.7 143.2 -42.7 146.5 -32.0 148.0 C -21.3 149.5 -5.3 150.5 -0.0 151.0" fill="none" stroke-width="5" stroke-linecap="round"/></svg>`

export const mark = (): Html => raw(MARK_SVG)

/**
 * A product's mark on a tile (D-123): the doll in the product's colour on a soft tint of it, for a card or a row that names a
 * product (the account's Overblik, the suite's product cards). 40 px with a 20 px doll; `small` is the 24 px inline size; `off`
 * greys it, for a product the org has not switched on. It is decoration beside the product's name (aria-hidden); with `label`
 * it stands alone as an image with that name.
 */
export function productMark(
  product: Product,
  o: { small?: boolean; off?: boolean; label?: string } = {},
): Html {
  if (!Object.hasOwn(PRODUCT_NAMES, product))
    throw new Error(`productMark: no product named ${JSON.stringify(product)}`)
  const cls = ['product-mark', o.small ? 'small' : '', o.off ? 'off' : ''].filter(Boolean).join(' ')
  const a11y = o.label ? html` role="img" aria-label="${o.label}"` : raw(` aria-hidden="true"`)
  return html`<span class="${cls}" data-product="${product}"${a11y}>${mark()}</span>`
}

/** The doll's paths alone, classes fill and coil, for the brand files. */
export const MARK_PATHS = MARK_SVG.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')

// --- Icons (D-26) -----------------------------------------------------------------------------------

/**
 * One of the package's icons (ICON_NAMES, a subset of Lucide, ISC) as inline SVG: a 24 by 24 grid,
 * one stroke weight, in currentColor, so it takes the colour of the text around it and 1em of its
 * size (.icon). Nothing is fetched: the paths are in the markup.
 *
 * Without a label it is decoration, aria-hidden, and the words beside it carry the meaning. With
 * one it is an image with that name (role="img"), for an icon that stands alone.
 */
export function icon(name: IconName, o: { label?: string } = {}): Html {
  if (!Object.hasOwn(ICON_PATHS, name))
    throw new Error(`icon: no icon named ${JSON.stringify(name)}`)
  return raw(iconSvg(ICON_PATHS[name], o))
}

// --- Favicons ---------------------------------------------------------------------------------------

/** The page's icons, each a URL, and the web manifest (D-28). shell() writes them from `brandBase` unless `favicon` names them. */
export type Favicon = {
  svg: string
  png32?: string
  png16?: string
  appleTouch?: string
  manifest?: string
}

/** Where shell() expects the package's dist/brand/ by default: /assets/ui/<version>/brand/, the path
 *  products copy the package's files to (account D-20), versioned so a year-long cache stays right. */
export const DEFAULT_BRAND_BASE = `/assets/ui/${VERSION}/brand/`

/** A product's favicon files under `base`, the URL where dist/brand/ is served (ending in /). */
export function faviconFor(product: Product, base: string = DEFAULT_BRAND_BASE): Favicon {
  const dir = `${base}${product}/`
  return {
    svg: `${dir}favicon.svg`,
    png32: `${dir}favicon-32.png`,
    png16: `${dir}favicon-16.png`,
    appleTouch: `${dir}apple-touch-icon-180.png`,
    manifest: `${dir}site.webmanifest`,
  }
}

/**
 * The <link> tags for a favicon and the web manifest. The PNGs carry sizes and come first, so a
 * browser that reads SVG icons takes the SVG (it has the dark-mode doll) and the rest take a PNG.
 */
export function faviconLinks(f: Favicon): Html {
  return html`${f.png32 ? html`<link rel="icon" type="image/png" sizes="32x32" href="${safeHref(f.png32)}">` : ''}${f.png16 ? html`<link rel="icon" type="image/png" sizes="16x16" href="${safeHref(f.png16)}">` : ''}<link rel="icon" type="image/svg+xml" href="${safeHref(f.svg)}">${f.appleTouch ? html`<link rel="apple-touch-icon" sizes="180x180" href="${safeHref(f.appleTouch)}">` : ''}${f.manifest ? html`<link rel="manifest" href="${safeHref(f.manifest)}">` : ''}`
}

// --- Shell ------------------------------------------------------------------------------------------

export type Link = { label: string; href: string; lang?: Lang }

/** The suite's four access levels (hub D-96; Peter's access model, 2026-11-19, D-50): how much of the
 *  platform a person may run, set in the Forspring account. A ladder, one per person per org. Not a
 *  role: a role is a job in AppSpring (Chef, Bookkeeper), and the two never share a list. */
export type AccessLevel = 'owner' | 'admin' | 'member' | 'viewer'
export const ACCESS_LEVELS: readonly AccessLevel[] = ['owner', 'admin', 'member', 'viewer']

/** The levels as words inside a sentence or beside a name, as the account writes them: lowercase in
 *  running text, capitalised as a label (Ejer, Administrator, Medlem, Læser). The word for the ladder
 *  itself is "adgangsniveau" / "access level", never "rolle" / "role". */
export const ACCESS_LEVEL_NAMES: Record<Lang, Record<AccessLevel, string>> = {
  da: { owner: 'ejer', admin: 'administrator', member: 'medlem', viewer: 'læser' },
  en: { owner: 'owner', admin: 'admin', member: 'member', viewer: 'viewer' },
  es: { owner: 'propietario', admin: 'administrador', member: 'miembro', viewer: 'lector' },
}

/** An organisation as the bar and the pages show it: the customer's name and your access level there
 *  (the field keeps its old name, `role`). */
export type Org = { slug: string; name: string; role: AccessLevel }

/** The bar's org switcher (D-17). */
export type BarOrg = {
  /** The organisation this page is in. Your access level there shows in the user menu's head. */
  current: Org
  /** Every organisation the person has this product in, the current one too. The switcher shows only
   *  when there is more than one; `href` overrides the link that keeps the person's place. */
  orgs?: (Org & { href?: string })[]
  /** This page's path, so switching keeps the person's place: /o/acme/runs becomes /o/globex/runs. */
  path?: string
  /** "Manage people in <org>": the account's people page, for owners and admins. */
  peopleHref?: string
}

/** The bar's product switcher: the other products this organisation has, each opening the same org. */
export type BarProducts = {
  items: { name: string; href: string; current?: boolean }[]
  /** "All of <org> at Forspring": the account's page for the organisation. */
  accountHref: string
}

/** The user menu: an avatar button with the person, their access level here, the account, language, sign out. */
export type UserMenu = {
  name: string
  email: string
  /** "Your Forspring account". */
  accountHref: string
  /** "Agents and keys in <org>": the account's agents page, filtered to this product. */
  agentsHref?: string
  /** This page in each language it has; the page's own language is marked. */
  languages?: Partial<Record<Lang, string>>
  /** The product's sign-out: a POST to `action` with `fields` as hidden inputs (its CSRF token). It ends
   *  the product's session and sends the browser to the account's end-session (hub D-99). */
  signOut: { action: string; fields?: Record<string, string> }
}

/** A small app's pages for the bar (D-46). */
export type BarNav = {
  /** The nav's accessible name: "Sider", "Pages". */
  label: string
  /** The phone's fold, as Menu's `toggle`: "Menu". */
  toggle: string
  /** `badge` is the menu item's count ("5"), the same look as in the sidebar and the fold (D-49). */
  items: (Link & { current?: boolean | undefined; badge?: MenuItem['badge'] })[]
}

/** The small bar's person and pages: a portal for people from outside the organisation (D-293). */
export type PortalBar = {
  /** The signed-in person's name, in words in the bar: there is no menu behind it. */
  person: string
  /** The portal's own sign-out: a POST to `action` with `fields` as hidden inputs (its CSRF token). */
  signOut: { action: string; fields?: Record<string, string> }
  /** The portal's pages, as `nav`'s items (D-46): a row in the bar, folded under "Menu" by shell() at 800px and under. The
   *  words around them are the package's. */
  pages?: BarNav['items']
}

/** The bar alone: for shell(), and for a rich app's own frame (the React Bar renders the same). */
export type BarOptions = {
  lang: Lang
  /** Sets the brand: the product's doll and name, or Forspring's ink doll and name (D-18). Unset means Forspring. */
  product?: Product
  /** The product's name. A product's pages show its doll in its accent and this name as the wordmark
   *  ("SiteSpring"), with no Forspring mark or name (hub D-98, D-101: a product is its own brand,
   *  like Word with an Office account). Forspring's own pages (product unset or "forspring") show the
   *  ink doll, "Forspring" and this label ("konto"). */
  productLabel: string
  /** Where the wordmark leads, and its accessible name. Defaults to the org's home, /o/<org>/, with an org. The name starts with the words the link shows: a `homeLabel` that does not ("Til forsiden") follows them ("SiteSpring, Til forsiden"). */
  home?: string
  homeLabel?: string
  /** An app's own brand, for an app frame (AppSpring): the app's name as the wordmark and its logo, if
   *  any, in place of the product's doll; no doll and no Forspring mark (hub D-98; lead-brand's app-zone
   *  rule). `logo` is an https: URL, a data:image/ URL or a path in the app's bundle (the theme file's
   *  rule); any other value draws no logo. The logo is decoration beside the name (alt ""). `icon` is the
   *  app's own catalog icon, a ui icon name its author chose, drawn in ink when there is no logo; an
   *  unknown name draws nothing (D-49). `productLabel` still names the product in the page title. */
  app?: { name: string; logo?: string | undefined; icon?: string | undefined }
  /** A small app's pages in the bar, after the wordmark (D-46): one row, the shown page marked with the
   *  muted surface and the accent along its foot. With it, the org and product switchers move to the
   *  bar's end with the person (the app's zone, then the platform's). Fewer than two items draw nothing.
   *  Hidden at 800px and under; shell() folds the same pages under `toggle`. For pages in groups, or more
   *  than fit one row, use shell's `menu` (the sidebar) instead. */
  nav?: BarNav
  /** The org switcher (D-17). */
  org?: BarOrg
  /** The product switcher (D-17). */
  products?: BarProducts
  /** The user menu (D-17). */
  userMenu?: UserMenu
  /** @deprecated Use `products`. A details menu of links after the wordmark. */
  switcher?: { label: string; items: (Link & { current?: boolean })[] }
  /** Controls in the bar after the switchers, such as a search. They take the small size, 32px (D-14). */
  controls?: Content
  /** @deprecated Use `userMenu`. The person's address and markup for signing out, in the bar itself. */
  user?: { email: string; signOut?: Content }
  /** At phone width (560px and under) the bar stays on one row instead of wrapping (D-132, default since D-141 unless
   *  `controls` is given; `false` opts out): the product switcher and the help button are their icon alone there (D-141); the brand
   *  keeps its width, the person's avatar stays, and the org switcher gives way, its name cut short with
   *  an ellipsis. For a bar of the brand, the org switcher and the person; anything else in it (the
   *  product switcher, `controls`) keeps its own width and must fit beside them. Adds `bar-one-row`. */
  oneRow?: boolean
  /** The suite's help button, "Hjælp", right before the person's avatar, and its panel (D-136; help()). The
   *  product wires what it does with forspringHelp.configure() from its own script (helpScript() on the page). */
  help?: HelpOptions
  /** "Mine opgaver" / "My tasks" (D-143): a checklist icon right before the help button, with a count badge on it. `count` is what
   *  waits on the person (the list's "Alle"): the badge shows it up to 99, "99+" above, nothing at 0. `href` is the list page.
   *  `label` is the accessible name when it is not the bar's language (Spanish: "Mis tareas"); the count follows it, "Mine opgaver, 6".
   *  `current` marks the list page itself. The icon alone at every width, a bar item (D-142): one look, 44px on a phone. */
  tasks?: { count: number; href: string; label?: string; current?: boolean }
  /** The small form of the bar, for a portal that people from outside the organisation sign in to (D-293). `productLabel` is the
   *  portal's name: it stands alone, with no mark, and is always drawn whole, on as many lines as it needs. Beside it the bar
   *  holds the pages, the person's name and "Log ud", and nothing else: what is only for people with an account (`org`,
   *  `products`, `userMenu`, `tasks`, `help`, `nav`, `controls`, `app`) is not drawn, also when it is given. In shell() the page
   *  carries no Forspring name or icon either; give `favicon` for one of the portal's own. */
  portal?: PortalBar
}

export type ShellOptions = BarOptions & {
  /** The page's own title; " · <product name>" is added (" · Forspring" on Forspring's own pages). */
  title: string
  /** An explicit theme; unset follows the system. */
  theme?: Theme
  /** The URL where the package's dist/brand/ is served, ending in "/"; shell() links the product's
   *  favicon from there (hub D-101). Default DEFAULT_BRAND_BASE, /assets/ui/<version>/brand/. */
  brandBase?: string
  /** The favicon's files, when they are not the package's under brandBase; false leaves the links out. */
  favicon?: Favicon | false
  /** Stylesheets and anything else for <head>: raw(`<style>…</style>`) or <link> tags. */
  head?: Content
  /** The product's own menu: a sidebar on a wide screen, folded under "Menu" on a phone (D-13). It
   *  wins over `nav`: a product with both gets the sidebar and no pages in the bar. */
  menu?: Menu
  /** A single card in a narrow column: sign-in and refusals. */
  narrow?: boolean
  /** false: no bar, for a page that says in its own card whose it is (the four pages for signing in by mail return it, D-293).
   *  Like a `portal`'s pages, it then carries no Forspring name or icon. */
  bar?: false
  bodyClass?: string
  footer?: Link[]
  body: Content
}

// The bar's words are the suite's, not a product's: every product's bar says the same (D-17).
const BAR = {
  da: {
    orgs: 'Dine organisationer',
    tasks: 'Mine opgaver',
    switchOrg: 'skift organisation',
    people: (o: string) => `Administrer brugere i ${o}`,
    products: 'Produkter',
    has: (o: string) => `${o} har`,
    here: 'her',
    allOf: (o: string) => `Alt for ${o} hos Forspring`,
    menu: 'din konto',
    account: 'Din Forspring-konto',
    agents: (o?: string) => (o ? `Agenter og nøgler i ${o}` : 'Agenter og nøgler'),
    roleIn: (r: string, o: string) => `${r} i ${o}`,
    language: 'Sprog',
    signOut: 'Log ud af Forspring',
    portalSignOut: 'Log ud',
    signedInAs: 'Logget ind som',
    pages: 'Sider',
    pagesFold: 'Menu',
  },
  en: {
    orgs: 'Your organisations',
    tasks: 'My tasks',
    switchOrg: 'switch organisation',
    people: (o: string) => `Manage people in ${o}`,
    products: 'Products',
    has: (o: string) => `${o} has`,
    here: 'here',
    allOf: (o: string) => `All of ${o} at Forspring`,
    menu: 'your account',
    account: 'Your Forspring account',
    agents: (o?: string) => (o ? `Agents and keys in ${o}` : 'Agents and keys'),
    roleIn: (r: string, o: string) => `${r} in ${o}`,
    language: 'Language',
    signOut: 'Sign out of Forspring',
    portalSignOut: 'Sign out',
    signedInAs: 'Signed in as',
    pages: 'Pages',
    pagesFold: 'Menu',
  },
  es: {
    orgs: 'Tus organizaciones',
    tasks: 'Mis tareas',
    switchOrg: 'cambiar de organización',
    people: (o: string) => `Administrar personas en ${o}`,
    products: 'Productos',
    has: (o: string) => `${o} tiene`,
    here: 'aquí',
    allOf: (o: string) => `Todo de ${o} en Forspring`,
    menu: 'tu cuenta',
    account: 'Tu cuenta de Forspring',
    agents: (o?: string) => (o ? `Agentes y claves en ${o}` : 'Agentes y claves'),
    roleIn: (r: string, o: string) => `${r} en ${o}`,
    language: 'Idioma',
    signOut: 'Cerrar sesión en Forspring',
    portalSignOut: 'Cerrar sesión',
    signedInAs: 'Con la sesión de',
    pages: 'Páginas',
    pagesFold: 'Menú',
  },
}

const LANG_NAMES: Record<Lang, string> = { da: 'Dansk', en: 'English', es: 'Español' }

/**
 * The same page in another organisation: /o/acme/runs?x=1 becomes /o/globex/runs?x=1, and a path
 * outside /o/ becomes the org's home. A page that does not exist there is the product's to send home.
 */
export function orgPath(path: string, slug: string): string {
  const m = /^\/o\/[^/?#]+(.*)$/.exec(path)
  const rest = m ? m[1]! : ''
  return `/o/${encodeURIComponent(slug)}${rest === '' || /^[?#]/.test(rest) ? `/${rest}` : rest}`
}

/** Up to two letters for the avatar: the first and last names' initials, else the address's first. */
export function initials(name: string, email = ''): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = (w: string | undefined) => (w ? Array.from(w)[0]! : '')
  const letters =
    words.length > 1
      ? first(words[0]) + first(words[words.length - 1])
      : first(words[0]) || first(email)
  return letters.toLocaleUpperCase() || '?'
}

const current = (on: boolean | undefined, value = 'true') =>
  raw(on ? ` aria-current="${value}"` : '')

// --- The suite's one org list (D-59) ------------------------------------------------------------------
// Every list of organisations to choose from is drawn here, so the suite has one org picker: orgPicker() at
// sign-in, chooseOrgPage(), refusedPage()'s "your organisations" and the bar's org switcher. Two modes, one
// row look (the org's mark, its name, your access level there):
//   choices (`orgs`)  each row is the submit button of its own POST form, carrying the caller's opaque value;
//   links (`links`)   each row is a link to the caller's href; the list builds no URL from an org.
// The list carries data-forspring-org-list, which ui-audit's own-org-list rule looks for.

/** An organisation to choose: its name, your access level there, and the value the form sends back. */
export type PickerOrg = {
  name: string
  role: AccessLevel
  /** Sent back unchanged as the chosen button's value: opaque to the list (the account seals a token in it).
   *  Nothing is built from it. */
  value: string
  /** The org's logo, an image URL; without one the row shows the name's first letter. */
  logo?: string
}

/** An organisation to go to: its name, your access level there, and where its row leads. */
export type OrgLink = {
  name: string
  role: AccessLevel
  /** The row's link, as the caller gives it. */
  href: string
  logo?: string
  /** The org this page is in (aria-current). */
  current?: boolean
  /** A tag after the name, e.g. "Last used here". */
  tag?: string
  /** Words after the access level, e.g. "last used 12 Oct 2026". */
  meta?: string
}

export type OrgListOptions = {
  lang: Lang
  /** Inside a menu panel (the bar's switcher): no box of its own, a smaller mark, no chevron. */
  menu?: boolean
} & (
  | { links: OrgLink[] }
  | {
      orgs: PickerOrg[]
      /** Where each choice is posted. */
      action: string
      /** The field the chosen org's value is sent in (default `org`). */
      name?: string
      /** Hidden fields every form carries: the CSRF token, the handle of the request it answers. */
      fields?: Record<string, string>
    }
)

/** A square mark: the image when there is one (decoration: the name beside it says who), else the first letter. */
export function orgMark(name: string, src?: string): Html {
  const inner = src
    ? html`<img src="${safeHref(src)}" alt="">`
    : (Array.from(name.trim())[0] ?? '?').toLocaleUpperCase()
  return html`<span class="org-picker-mark" aria-hidden="true">${inner}</span>`
}

/**
 * An org's mark that is not a control (D-138): its initials, or its logo, in a muted circle with no border and no button radius, so
 * it never reads as a button (a bordered chip beside the org switcher did). The name is its accessible name; make it clickable
 * by putting it inside a button or a link, never by styling it.
 */
export function orgBadge(name: string, src?: string): Html {
  const inner = src ? html`<img src="${safeHref(src)}" alt="">` : initials(name)
  return html`<span class="org-mark" role="img" aria-label="${name}">${inner}</span>`
}

/** The rows of the suite's one org list; nothing when there are none (the caller says why). */
export function orgList(o: OrgListOptions): Html {
  const chevron = o.menu ? '' : icon('chevron-right')
  const inner = (g: {
    name: string
    role: AccessLevel
    logo?: string
    tag?: string
    meta?: string
  }) =>
    html`${orgMark(g.name, g.logo)}<span class="org-picker-text"><span class="name">${g.name}${g.tag ? html` ${tag(g.tag, 'primary')}` : ''}</span><span class="meta">${ACCESS_LEVEL_NAMES[o.lang][g.role]}${g.meta ? ` · ${g.meta}` : ''}</span></span>${chevron}`
  let rows: Html[]
  if ('links' in o) {
    rows = o.links.map(
      (g) =>
        html`<li><a class="org-picker-row" href="${safeHref(g.href)}"${current(g.current)}>${inner(g)}</a></li>`,
    )
  } else {
    const field = o.name ?? 'org'
    const hidden = Object.entries(o.fields ?? {}).map(
      ([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`,
    )
    rows = o.orgs.map(
      (g) =>
        html`<li><form method="post" action="${safeHref(o.action)}">${hidden}<button class="org-picker-row" type="submit" name="${field}" value="${g.value}">${inner(g)}</button></form></li>`,
    )
  }
  if (rows.length === 0) return html``
  // A choice list takes no click for its first second (D-75): components.css's .org-picker-choices.
  const kind = `${o.menu ? ' org-picker-menu' : ''}${'links' in o ? '' : ' org-picker-choices'}`
  return html`<ul class="org-picker-list${kind}" data-forspring-org-list>${rows}</ul>`
}

function orgSwitcher(o: BarOrg, t: (typeof BAR)[Lang], lang: Lang): Html {
  const orgs = o.orgs ?? []
  if (orgs.length < 2) return html``
  const items = orgList({
    lang,
    menu: true,
    links: orgs.map((g) => ({
      name: g.name,
      role: g.role,
      href: g.href ?? orgPath(o.path ?? '/', g.slug),
      current: g.slug === o.current.slug,
    })),
  })
  const foot = o.peopleHref
    ? html`<p class="bar-panel-foot"><a href="${safeHref(o.peopleHref)}">${t.people(o.current.name)}</a></p>`
    : ''
  return html`<details class="switcher bar-menu org-switcher"><summary><span class="bar-menu-name">${o.current.name}</span><span class="visually-hidden">, ${t.switchOrg}</span></summary><div class="bar-panel"><p class="bar-panel-label">${t.orgs}</p>${items}${foot}</div></details>`
}

function productSwitcher(p: BarProducts, t: (typeof BAR)[Lang], org: Org | undefined): Html {
  const items = p.items.map(
    (i) =>
      html`<li><a href="${safeHref(i.href)}"${current(i.current)}><span class="bar-item-name">${i.name}</span>${i.current ? html`<span class="bar-item-meta">${t.here}</span>` : ''}</a></li>`,
  )
  return html`<details class="switcher bar-menu product-switcher"><summary><span class="bar-menu-icon">${icon('layout-dashboard')}</span><span class="bar-menu-word">${t.products}</span></summary><div class="bar-panel"><p class="bar-panel-label">${org ? t.has(org.name) : t.products}</p><ul>${items}</ul><p class="bar-panel-foot"><a href="${safeHref(p.accountHref)}">${org ? t.allOf(org.name) : t.account}</a></p></div></details>`
}

function userMenu(u: UserMenu, t: (typeof BAR)[Lang], lang: Lang, org: Org | undefined): Html {
  const role = org
    ? html`<span class="user-role">${t.roleIn(ACCESS_LEVEL_NAMES[lang][org.role], org.name)}</span>`
    : ''
  const agents = u.agentsHref
    ? html`<li><a href="${safeHref(u.agentsHref)}">${t.agents(org?.name)}</a></li>`
    : ''
  const langs = u.languages
    ? html`<p class="user-lang"><span class="visually-hidden">${t.language}: </span>${(
        ['da', 'en', 'es'] as const
      )
        .filter((l) => u.languages![l] !== undefined)
        .map(
          (l) =>
            html`<a href="${safeHref(u.languages![l]!)}" lang="${l}" hreflang="${l}"${current(l === lang)}>${LANG_NAMES[l]}</a>`,
        )}</p>`
    : ''
  return html`<details class="switcher bar-menu user-menu"><summary><span class="avatar">${initials(u.name, u.email)}</span><span class="visually-hidden">: ${u.name}, ${t.menu}</span></summary><div class="bar-panel"><p class="user-head"><span class="user-name">${u.name}</span><span class="user-email">${u.email}</span>${role}</p><ul><li><a href="${safeHref(u.accountHref)}">${t.account}</a></li>${agents}</ul>${langs}<form class="user-signout" method="post" action="${safeHref(u.signOut.action)}">${hiddenFields(u.signOut.fields)}${button({ label: t.signOut, variant: 'ghost', small: true, wide: true })}</form></div></details>`
}

const hiddenFields = (fields: Record<string, string> = {}): Content =>
  Object.entries(fields).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}">`,
  )

/** The person in a portal's small bar (D-293): their name in words, then the sign-out as a button of the bar (D-142). */
function portalPerson(p: PortalBar, t: (typeof BAR)[Lang]): Html {
  const signOut = button({ label: t.portalSignOut, variant: 'ghost', small: true })
  return html`<div class="bar-person"><span class="who"><span class="visually-hidden">${t.signedInAs} </span>${p.person}</span><form method="post" action="${safeHref(p.signOut.action)}">${hiddenFields(p.signOut.fields)}${signOut}</form></div>`
}

/** The pages of a bar: a portal's own, with the package's words around them, or `nav`. */
const navOf = (o: BarOptions): BarNav | undefined => {
  if (!o.portal) return o.nav
  const t = BAR[o.lang]
  return { label: t.pages, toggle: t.pagesFold, items: o.portal.pages ?? [] }
}

/** The bar: wordmark, org switcher, product switcher, controls, user menu. The menus are details
 *  elements, so they open with no script. */
export function bar(o: BarOptions): Html {
  const t = BAR[o.lang]
  // The small form (D-293): only what a portal has is left of the options, so the rest of this function cannot draw more.
  if (o.portal) {
    const { lang, productLabel, home, homeLabel, portal } = o
    const small: BarOptions = { lang, productLabel, app: { name: productLabel }, nav: navOf(o)! }
    if (home !== undefined) small.home = home
    if (homeLabel !== undefined) small.homeLabel = homeLabel
    return barFrame(small, 'bar bar-portal', portalPerson(portal, t))
  }
  // One row is the default on a phone (D-141); a bar with `controls` (anything of the product's own) keeps wrapping unless it asks.
  return barFrame(
    o,
    cls('bar', (o.oneRow ?? o.controls === undefined) && 'bar-one-row')!,
    o.userMenu ? userMenu(o.userMenu, t, o.lang, o.org?.current) : '',
  )
}

/** The bar's own markup: the header with `header` as its classes, and `person` last in it. */
function barFrame(o: BarOptions, header: string, person: Content): Html {
  const t = BAR[o.lang]
  // Every bar carries a doll and a wordmark (hub D-101). Forspring's own pages (the account,
  // forspring.ai): the ink doll, "Forspring" and the label; a product's: its own doll in its accent
  // (the CSS's --mark) and its name, no Forspring mark or word (D-98).
  const own = o.product === undefined || o.product === 'forspring'
  const org = o.org?.current
  const legacy = o.switcher
    ? html`<details class="switcher"><summary>${o.switcher.label}</summary><ul>${o.switcher.items.map(
        (i) =>
          html`<li><a href="${safeHref(i.href)}"${current(i.current, 'page')}>${i.label}</a></li>`,
      )}</ul></details>`
    : ''
  const user = o.user ? html`<span class="who">${o.user.email}</span>${o.user.signOut}` : ''
  const home = o.home ?? (org ? `/o/${encodeURIComponent(org.slug)}/` : '/')
  // The link's name holds, and starts with, the words it shows (WCAG 2.5.3, D-106): a homeLabel that does not start with them
  // ("Til forsiden") follows them ("SiteSpring, Til forsiden"); one that does ("Forspring konto, forside") is used as it is.
  const shown = o.app ? o.app.name : own ? `Forspring ${o.productLabel}` : o.productLabel
  const brandName = !o.homeLabel
    ? shown
    : o.homeLabel.trim().toLowerCase().startsWith(shown.trim().toLowerCase())
      ? o.homeLabel
      : `${shown}, ${o.homeLabel}`
  const brand = o.app
    ? html`<a class="brand" href="${safeHref(home)}" aria-label="${brandName}">${appMark(o.app)}<span class="word">${o.app.name}</span></a>`
    : html`<a class="brand" href="${safeHref(home)}" aria-label="${brandName}">${mark()}${own ? html`<span class="word">Forspring</span> <span class="sub">${o.productLabel}</span>` : html`<span class="word">${o.productLabel}</span>`}</a>`
  const switchers = html`${o.org ? orgSwitcher(o.org, t, o.lang) : ''}${o.products ? productSwitcher(o.products, t, org) : ''}${legacy}`
  const nav = barNav(o.nav)
  // With the app's pages in the bar, the switchers join the person at the end: the app's zone, then the platform's.
  // The help button sits right before the person (D-136): the last thing in the bar but the avatar.
  const helpButton = html`${o.tasks ? tasksItem(o.tasks, t.tasks) : ''}${o.help ? help(o.help) : ''}`
  return nav
    ? html`<header class="${header}"><div class="wrap bar-inner">${brand}${nav}${o.controls}<span class="spacer"></span>${switchers}${user}${helpButton}${person}</div></header>`
    : html`<header class="${header}"><div class="wrap bar-inner">${brand}${switchers}${o.controls}<span class="spacer"></span>${user}${helpButton}${person}</div></header>`
}

/** The tasks item (D-143): a bar item link with the checklist icon and, from 1, a count on its corner. The count is read in the name
 *  ("Mine opgaver, 6"), so the badge is hidden from a screen reader; above 99 it says 99+. A count that is not a whole number from 0 is 0. */
function tasksItem(k: NonNullable<BarOptions['tasks']>, word: string): Html {
  const n = Number.isFinite(k.count) ? Math.max(0, Math.floor(k.count)) : 0
  const shown = n > 99 ? '99+' : String(n)
  const label = k.label ?? word
  const a = {
    ...btnAttrs(
      undefined,
      { variant: 'ghost', small: true, iconOnly: true, keep: ['bare', 'bar-item', 'bar-tasks'] },
      'button ghost small icon-only bare bar-item bar-tasks',
    ),
    href: safeHref(k.href),
    'aria-label': n > 0 ? `${label}, ${shown}` : label,
    'aria-current': k.current ? 'page' : undefined,
  }
  return html`<a${raw(attrs(a))}>${icon('clipboard-list')}${n > 0 ? html`<span class="badge" aria-hidden="true">${shown}</span>` : ''}</a>`
}

/** The app's logo when it is safe, else its catalog icon when ui has one by that name, else nothing (D-47, D-49). */
function appMark(a: NonNullable<BarOptions['app']>): Html | '' {
  if (a.logo !== undefined && safeLogo(a.logo))
    return html`<img class="app-logo" src="${a.logo}" alt="" referrerpolicy="no-referrer">`
  if (a.icon !== undefined && Object.hasOwn(ICON_PATHS, a.icon))
    return html`<span class="app-icon">${icon(a.icon as IconName)}</span>`
  return ''
}

/** The pages to draw in the bar: two or more (one page needs no nav). */
const navItems = (n: BarNav | undefined) => (n && n.items.length >= 2 ? n.items : undefined)

function barNav(n: BarNav | undefined): Html | undefined {
  const items = navItems(n)
  if (!n || !items) return undefined
  return html`<nav class="bar-nav" aria-label="${n.label}"><ul>${items.map(
    (i) =>
      html`<li><a href="${safeHref(i.href)}"${current(i.current, 'page')}>${i.label}${i.badge ? menuBadge(i.badge) : ''}</a></li>`,
  )}</ul></nav>`
}

/** A monitored thing's state, as a traffic light: up, late, down, or not being judged (D-13). */
export type Signal = 'ok' | 'warn' | 'down' | 'off'

export type MenuItem = Link & {
  /** true: this page. "parent": the page is under this item (a check under its project). */
  current?: boolean | 'parent' | undefined
  /** A short badge after the label ("2"), with a signal mark before it and words for a screen reader. */
  badge?: { text: string; signal?: Signal | undefined; label?: string | undefined } | undefined
  /** An icon before the label, decoration only (D-40). A group draws icons only when every item has one
   *  and no two match; otherwise the whole group is words only (D-39 point 6). */
  icon?: IconName | undefined
}

/** All or none per group (D-39 point 6): icons only when every item has one and no two match. */
const groupIcons = (items: MenuItem[]): boolean =>
  items.length > 0 &&
  items.every((i) => i.icon !== undefined) &&
  new Set(items.map((i) => i.icon)).size === items.length

export type MenuGroup = { label?: string; items: MenuItem[] }

export type Menu = {
  /** The menu's accessible name: "Hovedmenu", "Main menu". */
  label: string
  /** The phone's fold: "Menu". */
  toggle: string
  /** What the menu is for (an organisation) and where else the person can go; a switcher when more than one. */
  context?: { label: string; name: string; items?: (Link & { current?: boolean })[] }
  groups: MenuGroup[]
}

const signalMark = (s: Signal): Html =>
  html`<span class="${`signal-mark ${s}`}" aria-hidden="true"></span>`

/** A menu or bar-nav item's count: a signal mark when given, the text, and words for a screen reader. */
const menuBadge = (b: NonNullable<MenuItem['badge']>): Html =>
  html`<span class="menu-badge">${b.signal ? signalMark(b.signal) : ''}${b.text}${b.label ? html`<span class="visually-hidden"> ${b.label}</span>` : ''}</span>`

/** The menu's contents: the context (and its switcher) and the groups, for a product that draws its own frame. */
export function menuBody(m: Menu): Html {
  const ctx = m.context
  const others = ctx?.items ?? []
  const context = !ctx
    ? ''
    : others.length > 1
      ? html`<details class="menu-context"><summary><span class="menu-label">${ctx.label}</span><span class="menu-context-name">${ctx.name}</span></summary><ul data-forspring-org-list>${others.map(
          (i) =>
            html`<li><a href="${safeHref(i.href)}"${raw(i.current ? ' aria-current="true"' : '')}>${i.label}</a></li>`,
        )}</ul></details>`
      : html`<div class="menu-context"><span class="menu-label">${ctx.label}</span><span class="menu-context-name">${ctx.name}</span></div>`
  const groups = m.groups.map((g) => {
    const icons = groupIcons(g.items)
    return html`<div class="menu-group">${g.label ? html`<p class="menu-label">${g.label}</p>` : ''}<ul>${g.items.map(
      (i) => {
        const badge = i.badge ? menuBadge(i.badge) : ''
        return html`<li><a href="${safeHref(i.href)}"${raw(i.current === 'parent' ? ' aria-current="true"' : i.current ? ' aria-current="page"' : '')}>${icons ? icon(i.icon!) : ''}<span class="menu-text">${i.label}</span>${badge}</a></li>`
      },
    )}</ul></div>`
  })
  return html`${context}${groups}`
}

/** The current item's label, for the phone's fold. */
const currentLabel = (m: Menu): string | undefined => {
  const items = m.groups.flatMap((g) => g.items)
  return (items.find((i) => i.current === true) ?? items.find((i) => i.current === 'parent'))?.label
}

/**
 * The menu beside main: the sidebar on a wide screen, the fold under "Menu" on a narrow one, and main.
 * The fold sits inside its own nav (D-38), so a screen reader's landmark list has the menu while the
 * fold is closed; CSS shows one of the two navs at a time.
 */
export function menuFrame(m: Menu, body: Content, narrow?: boolean): Html {
  const current = currentLabel(m)
  return html`<div class="wrap app"><nav class="menu-fold-nav" aria-label="${m.label}"><details class="menu-fold"><summary><span>${m.toggle}</span>${current ? html`<span class="menu-fold-current">${current}</span>` : ''}</summary><div class="menu">${menuBody(m)}</div></details></nav><nav class="menu menu-side" aria-label="${m.label}">${menuBody(m)}</nav><main id="main"${raw(attrs({ class: cls(narrow && 'narrow') }))}>${body}</main></div>`
}

const SKIP: Record<Lang, string> = {
  da: 'Spring til indhold',
  en: 'Skip to content',
  es: 'Saltar al contenido',
}

/** A whole page: doctype, head, skip link, bar, the menu when there is one, main and footer. */
export function shell(o: ShellOptions): Html {
  // A page of a customer's own (D-293): neither the tab nor its icon says Forspring.
  const theirs = o.portal !== undefined || o.bar === false
  const own = !theirs && (o.product === undefined || o.product === 'forspring')
  const footer = o.footer?.length
    ? html`<footer><div class="wrap foot">${o.footer.map((l) => html`<a href="${safeHref(l.href)}"${raw(l.lang ? attrs({ lang: l.lang, hreflang: l.lang }) : '')}>${l.label}</a>`)}</div></footer>`
    : ''
  const htmlAttrs = raw(attrs({ lang: o.lang, 'data-product': o.product, 'data-theme': o.theme }))
  const icons =
    o.favicon === false || (o.favicon === undefined && theirs)
      ? ''
      : faviconLinks(o.favicon ?? faviconFor(o.product ?? 'forspring', o.brandBase))
  // Pages in the bar (no menu): the same pages fold under the toggle on a narrow screen, and no sidebar.
  const nav = navOf(o)
  const navPages = o.menu ? undefined : navItems(nav)
  const barOpts: BarOptions = o.menu
    ? { ...o, nav: undefined, ...(o.portal ? { portal: { ...o.portal, pages: [] } } : {}) }
    : o
  const menu: Menu | undefined =
    o.menu ??
    (navPages && nav
      ? { label: nav.label, toggle: nav.toggle, groups: [{ items: navPages }] }
      : undefined)
  return html`<!doctype html><html${htmlAttrs}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${o.title} · ${own ? 'Forspring' : o.productLabel}</title>${icons}${o.head}</head>
<body${raw(attrs({ class: cls(menu && BODY_CLASS.menu, navPages && BODY_CLASS.navInBar, o.bodyClass) }))}><a class="skip" href="#main">${SKIP[o.lang]}</a>
${o.bar === false ? '' : bar(barOpts)}
${menu ? menuFrame(menu, o.body, o.narrow) : html`<main id="main" class="${cls('wrap', o.narrow && 'narrow')!}">${o.body}</main>`}
${footer}</body></html>`
}

// --- Blocks -----------------------------------------------------------------------------------------

export type ButtonOptions = {
  label: Content
  variant?: 'primary' | 'ghost' | 'danger' | 'success' | 'warning' | 'critical'
  small?: boolean
  wide?: boolean
  /** A row's folded-actions trigger, the "..." of a table or list row (D-138): with `icon: "more-horizontal"`, an empty `label` and
   *  `ariaLabel`, a ghost small button that has no border on a phone or a touch screen. Its hit area is still 44px. */
  rowMenu?: boolean
  /** A bare icon control (D-138): the bar's nav button, a row's menu. Needs `icon`, an empty `label` and `ariaLabel`; draws a ghost
   *  small icon-only button with no border and no fill at rest (`.bare`), 44px to tap on a phone. */
  bare?: boolean
  /** A page header's "..." menu (D-142): the row menu's look (`row-menu`: no border at any width, a wash on hover, the dots on the
   *  page's gutter) with the intent named (`page-menu`). Needs `icon: "more-horizontal"`, an empty `label` and `ariaLabel`. */
  pageMenu?: boolean
  /** A bar item (D-142): a bare icon control for `bar({ controls })`, with the bar's one look: no border, no fill, the small box (32px)
   *  and 44px square on a phone, a wash on hover. Adds `bar-item` to `bare`'s classes; the bar gives every ghost, icon-only and bare
   *  button in it the same look, so this only names the intent. */
  bar?: boolean
  /** A link styled as a button; otherwise a <button>. */
  href?: string
  type?: 'submit' | 'button' | 'reset'
  name?: string
  value?: string
  /** The accessible name, when the visible label alone is ambiguous ("Log ud" on which device). */
  ariaLabel?: string
  /** The id of what the button acts on, as `aria-describedby` (D-148): three "Gå tilbage hertil" in a list are told apart by
   *  their row's title, and the visible label stays the name. */
  describedBy?: string
  /** Kept for the account's markup (D-5), but don't use it: a disabled button cannot be focused, says
   *  nothing about why, and needs script to come back (D-23). Keep the button live and let the submit
   *  say what is missing, or leave it out and say why in words (docs/usage.md section 4). */
  disabled?: boolean
  /** An icon before the label (D-26), hidden from a screen reader: the label says it. For a button
   *  that is only an icon, give the words as `ariaLabel` and leave `label` empty. */
  icon?: IconName
  /** Working, then a tick (D-53). Draws the button inside a `.button-progress` span with a status
   *  region, and the words the script needs. `state` is what the server draws now: "working" (a
   *  spinner and the word, aria-busy, a second press ignored) or "done" (a tick and the word); unset
   *  is the idle button. With buttonScript() on the page, a submit sets "working" and the product
   *  sends `ui:button-done` when it is finished. Not for links. */
  progress?: { lang: Lang; state?: 'working' | 'done'; working?: string; done?: string }
  /** The markup system for this call (D-239): 'barecn' draws `class="btn" data-variant data-size`; unset, setUi()'s default ('kit'). */
  ui?: UiMode
}

const BUTTON: Record<Lang, { working: string; done: string }> = {
  da: { working: 'Arbejder…', done: 'Færdig' },
  en: { working: 'Working…', done: 'Done' },
  es: { working: 'Trabajando…', done: 'Listo' },
}

function buttonProgress(o: ButtonOptions, variant: string | null): Html {
  const p = o.progress!
  const w = p.working ?? BUTTON[p.lang].working
  const d = p.done ?? BUTTON[p.lang].done
  const content: Content =
    p.state === 'working'
      ? html`<span class="spinner" aria-hidden="true"></span>${w}`
      : p.state === 'done'
        ? html`${icon('check')}${d}`
        : o.icon
          ? html`${icon(o.icon)}${o.label}`
          : o.label
  const a = {
    ...btnAttrs(
      o.ui,
      { variant, small: o.small, wide: o.wide },
      cls(variant, o.small && 'small', o.wide && 'wide'),
    ),
    type: o.type ?? 'submit',
    name: o.name,
    value: o.value,
    'aria-label': o.ariaLabel,
    'data-working': w,
    'data-done': d,
    'data-state': p.state,
    'aria-busy': p.state === 'working' ? 'true' : undefined,
  }
  // The status region starts empty: on a fresh page the button's own words are read in order, and the
  // script writes the one announcement when the state changes, so the change is heard once.
  return html`<span class="button-progress"><button${raw(attrs(a))}>${content}</button><template data-done-icon>${icon('check')}</template><span class="visually-hidden" role="status"></span></span>`
}

export function button(o: ButtonOptions): Html {
  if (o.pageMenu) o = { ...o, variant: 'ghost', small: true, rowMenu: true }
  if (o.bare || o.bar) o = { ...o, variant: 'ghost', small: true, bare: true }
  const label = o.icon ? html`${icon(o.icon)}${o.label}` : o.label
  const variant = o.variant && o.variant !== 'primary' ? o.variant : null
  // An icon with no words is a square of the control's height (D-69): .icon-only.
  const only = o.icon && !String(o.label).trim() ? 'icon-only' : null
  const keep = [
    o.rowMenu && 'row-menu',
    o.bare && 'bare',
    o.bar && 'bar-item',
    o.pageMenu && 'page-menu',
  ]
  const spec: BtnSpec = { variant, small: o.small, wide: o.wide, iconOnly: Boolean(only), keep }
  if (o.progress && o.href === undefined) return buttonProgress(o, variant)
  if (o.href !== undefined) {
    return html`<a${raw(attrs({ ...btnAttrs(o.ui, spec, cls('button', variant, o.small && 'small', o.wide && 'wide', only, ...keep)), href: safeHref(o.href), 'aria-label': o.ariaLabel, 'aria-describedby': o.describedBy }))}>${label}</a>`
  }
  const a = {
    ...btnAttrs(o.ui, spec, cls(variant, o.small && 'small', o.wide && 'wide', only, ...keep)),
    type: o.type ?? 'submit',
    name: o.name,
    value: o.value,
    'aria-label': o.ariaLabel,
    'aria-describedby': o.describedBy,
    disabled: o.disabled,
  }
  return html`<button${raw(attrs(a))}>${label}</button>`
}

export type ActionsOptions = {
  /** The one primary action, first in the row: a button(), usually the form's submit. */
  primary?: Content
  /** Ghost actions after it: Annuller as a link back, a secondary step. */
  secondary?: Content
  /** What loses something (a danger button(), a dialogTrigger() to a confirm), apart at the far end. */
  destructive?: Content
}

/**
 * A row of actions (D-41): one height and the actions gap, the primary first, then the secondary
 * ones, and the destructive one apart at the far end, wrapping only when there is no room (D-69;
 * it was a column of full-width buttons on a phone). The order is the helper's, so a page cannot get it wrong. (A
 * destructive confirm puts the safe action first instead: that is dialog()'s own row, D-23.)
 */
export function actions(o: ActionsOptions): Html {
  const end = o.destructive ? html`<div class="actions-end">${o.destructive}</div>` : ''
  return html`<div class="actions">${o.primary ?? ''}${o.secondary ?? ''}${end}</div>`
}

export type FieldOptions = {
  label: Content
  name: string
  /** Defaults to the name. Hint and error ids derive from it. */
  id?: string
  type?: string
  value?: string
  hint?: Content
  error?: Content
  /** Sets `required` and says "påkrævet" / "required" in the label, quiet but in its accessible name
   *  (D-30). Mark whichever is rarer in a form, the required fields or the optional ones, never both. */
  required?: boolean
  /** Says "valgfri" / "optional" in the label, in a form that marks its optional fields (D-30). */
  optional?: boolean
  /** false: `required` sets the attribute and writes no word, in a form that marks its optional fields
   *  instead or says once above it that every field is required. */
  requiredWord?: boolean
  /** The page's language, for the required or optional word; Danish by default. */
  lang?: Lang
  autocomplete?: string
  /** An input's keyboard on a phone: "numeric" for a code of digits, which is still text (D-293). */
  inputmode?: 'numeric' | 'decimal' | 'tel' | 'email' | 'url' | 'search' | 'text'
  /** The focus goes here when the page opens: the field whose error the page was drawn again to say. Not on a first visit,
   *  where a phone's keyboard would cover what the page says. */
  autofocus?: boolean
  placeholder?: string
  /** input (default), textarea, or select with options. */
  control?: 'input' | 'textarea' | 'select'
  options?: { value: string; label: string; selected?: boolean }[]
  /** An input's pattern, a regular expression the whole value must match; the browser blocks the
   *  form's submit until it does. The browser reads it with the v flag, so escape it (regexEscape). */
  pattern?: string
  /** The words a browser adds to its own message when the pattern does not match. */
  title?: string
  /** "off" for a value that must be typed exactly (a name to confirm), so a phone neither
   *  capitalizes nor corrects it. */
  autocapitalize?: 'off' | 'none' | 'sentences' | 'words' | 'characters'
  autocorrect?: 'on' | 'off'
  spellcheck?: boolean
  /** Beside the label, outside it: a tooltip() with more about the field (D-26). Not for what a
   *  person needs to fill it in; that is the hint, which is always shown. */
  help?: Content
  /** The markup system for this call (D-245): 'barecn' draws label.label, input/textarea/select with barecn's classes; unset, setUi()'s default. */
  ui?: UiMode
}

/** A label, its control, a hint and an error, wired with aria-describedby and aria-invalid. */
export function field(o: FieldOptions): Html {
  const bc = (o.ui ?? getUi()) === 'barecn'
  const id = o.id ?? o.name
  const hintId = o.hint ? `${id}-hint` : undefined
  const errorId = o.error ? `${id}-error` : undefined
  const described = [hintId, errorId].filter(Boolean).join(' ') || undefined
  const common = {
    id,
    name: o.name,
    required: o.required,
    autocomplete: o.autocomplete,
    autocapitalize: o.autocapitalize,
    autocorrect: o.autocorrect,
    spellcheck: o.spellcheck === undefined ? undefined : String(o.spellcheck),
    autofocus: o.autofocus ? '' : undefined,
    'aria-invalid': o.error ? 'true' : undefined,
    'aria-describedby': described,
  }
  const control =
    o.control === 'textarea'
      ? html`<textarea${raw(attrs({ class: bc ? 'textarea' : undefined, ...common, placeholder: o.placeholder }))}>${o.value ?? ''}</textarea>`
      : o.control === 'select'
        ? html`<select${raw(attrs({ class: bc ? 'select' : undefined, ...common }))}>${(o.options ?? []).map((op) => html`<option${raw(attrs({ value: op.value, selected: op.selected }))}>${op.label}</option>`)}</select>`
        : html`<input${raw(attrs({ class: bc ? 'input' : undefined, ...common, type: o.type ?? 'text', inputmode: o.inputmode, value: o.value, placeholder: o.placeholder, pattern: o.pattern, title: o.title }))}>`
  const word = o.required
    ? o.requiredWord === false
      ? undefined
      : FORM[o.lang ?? 'da'].required
    : o.optional
      ? FORM[o.lang ?? 'da'].optional
      : undefined
  const label = html`<label${raw(attrs({ class: bc ? 'label' : undefined, for: id }))}>${o.label}${word ? html` <span class="field-mark">(${word})</span>` : ''}</label>`
  if (bc)
    return html`<div class="field grid">${o.help ? html`<div class="field-head">${label}${o.help}</div>` : label}${control}${o.hint ? html`<p class="text-muted-foreground" id="${hintId!}">${o.hint}</p>` : ''}${o.error ? html`<p class="text-destructive" id="${errorId!}">${o.error}</p>` : ''}</div>`
  return html`<div class="field">${o.help ? html`<div class="field-head">${label}${o.help}</div>` : label}${control}${o.hint ? html`<p class="hint" id="${hintId!}">${o.hint}</p>` : ''}${o.error ? html`<p class="field-error" id="${errorId!}">${o.error}</p>` : ''}</div>`
}

export type Tone = 'info' | 'success' | 'warning' | 'error'

/** The words the form and error helpers add (D-30), Danish and English, the package's like the bar's. */
const FORM: Record<
  Lang,
  { required: string; optional: string; summary: string; ref: string; refHint: string }
> = {
  da: {
    required: 'påkrævet',
    optional: 'valgfri',
    summary: 'Ret disse felter',
    ref: 'Fejlkode',
    refHint: 'Nævn den, hvis du skriver til os.',
  },
  en: {
    required: 'required',
    optional: 'optional',
    summary: 'Fix these fields',
    ref: 'Reference',
    refHint: 'Quote it if you contact us.',
  },
  es: {
    required: 'obligatorio',
    optional: 'opcional',
    summary: 'Corrige estos campos',
    ref: 'Referencia',
    refHint: 'Menciónala si nos escribes.',
  },
}

/**
 * A platform error's short `ref` (hub D-88: the first characters of the request's traceparent), in
 * monospace and selected whole by one click, with the hint to quote it to support (D-30). notice(),
 * state() and refusedPage() draw it from their `ref`; call it alone for an error drawn without them.
 */
export function errorRef(o: { lang: Lang; ref: string }): Html {
  const t = FORM[o.lang]
  return html`<p class="error-ref">${t.ref}: <code>${o.ref}</code><br>${t.refHint}</p>`
}

// strip()'s action (D-246): the kit's bordered `.strip-action`, or barecn's ghost small button (`.strip .btn` takes the strip's ink).
const stripBtn = (ui?: UiMode): Html => bt({ variant: 'ghost', small: true }, 'strip-action', ui)

export type StripOptions = {
  /** The bold lead: "Viewing as Sales." */
  title?: Content
  /** The rest of the line: "You are Inês Costa, Owner." It is cut with an ellipsis on a phone. */
  text?: Content
  /** The one way out: a link, or a POST form (a CSRF token in `fields`). */
  action?:
    | { label: Content; href: string }
    | { label: Content; post: string; fields?: Record<string, string> }
  /** The markup system for this call (D-246): 'barecn' draws the action as a barecn ghost small button; unset, setUi()'s default. */
  ui?: UiMode
}

/** The platform's loud line for an unusual truth, above the bar (D-48): viewing as another role. The
 *  amber at full strength with ink text in both themes; never an app's colour. Place it before bar().
 *  role="status": assistive tech hears it when it appears without a reload. */
export function strip(o: StripOptions): Html {
  const a = o.action
  const action = !a
    ? ''
    : 'href' in a
      ? html`<a${stripBtn(o.ui)} href="${safeHref(a.href)}">${a.label}</a>`
      : html`<form method="post" action="${safeHref(a.post)}">${Object.entries(a.fields ?? {}).map(([name, value]) => html`<input type="hidden" name="${name}" value="${value}">`)}<button${stripBtn(o.ui)} type="submit">${a.label}</button></form>`
  return html`<div class="strip warning" role="status"><p>${o.title ? html`<strong>${o.title}</strong> ` : ''}${o.text ?? ''}</p>${action}</div>`
}

export type PageHeaderOptions = {
  /** The page's one h1. */
  title: Content
  lede?: Content
  /** The way up: the kit's `.back` link. */
  back?: { label: Content; href: string }
  /** A status in words beside the title, drawn with tag(). */
  status?: { label: Content; tone?: 'primary' | 'success' | 'warning' | 'danger' }
  /** The one main action, drawn first. */
  primary?: ButtonOptions
  /** The other actions, ghost buttons unless a `variant` says otherwise. */
  secondary?: ButtonOptions[]
  /** The markup system for this call (D-246): the buttons and the status tag follow it; unset, setUi()'s default. */
  ui?: UiMode
  /** One line (D-268): the back link, the title and the actions side by side, the h1 at its small step, the actions a row on a
   *  phone too. For a page that needs its height, such as a fit page (`data-fit`). */
  compact?: boolean
}

/**
 * The top of a page the server draws (D-246; the HTML twin of the PageHeader block): one h1 with an optional status tag and
 * lede, the `.back` link above, the actions on the right from 561 px and stacked full width at 560 px and under. The primary
 * action comes first. Place it first in main. `compact` puts it on one line (D-268).
 */
export function pageHeader(o: PageHeaderOptions): Html {
  const ui = o.ui
  const actions = [
    ...(o.primary ? [o.primary] : []),
    ...(o.secondary ?? []).map((a): ButtonOptions => ({ variant: 'ghost', ...a })),
  ]
  const status = o.status ? tag(o.status.label, o.status.tone, { ui }) : ''
  return html`<header class="page-header"${o.compact ? raw(' data-compact') : ''}>${o.back ? html`<a class="back" href="${safeHref(o.back.href)}">${o.back.label}</a>` : ''}<div class="page-header-row"><div class="page-header-title"><div class="page-header-heading"><h1>${o.title}</h1>${status}</div>${o.lede ? html`<p class="lede">${o.lede}</p>` : ''}</div>${actions.length ? html`<div class="page-header-actions">${actions.map((a) => button({ ...a, ui: a.ui ?? ui }))}</div>` : ''}</div></header>`
}

export type NoticeOptions = {
  tone?: Tone
  signal?: Signal
  /** The label word in small caps: the tone's word by default ("Udført", "Done"); none for a signal. */
  label?: string
  /** A content icon (clock, file-text) in place of the tone's own. The label still carries the meaning. */
  icon?: IconName
  title?: Content
  text: Content
  /** One action, a link button in the tone: filled for success and warning, an outline for an error, ghost for info. */
  action?: { label: Content; href: string }
  /** A platform error's short ref (hub D-88), shown under the text with errorRef(). */
  ref?: string
  /** The page's language, for the label and the ref's words; Danish by default. */
  lang?: Lang
  /** The markup system for this call (D-244): 'barecn' draws `div.alert[data-variant]` with a `<section>`; unset, setUi()'s default. */
  ui?: UiMode
}

// The kind of message in words, so the tone is never told by colour or icon alone (hub D-120).
const NOTICE_LABEL: Record<Lang, Record<Tone, string>> = {
  da: { info: 'Bemærk', success: 'Udført', warning: 'Advarsel', error: 'Fejl' },
  en: { info: 'Note', success: 'Done', warning: 'Warning', error: 'Error' },
  es: { info: 'Nota', success: 'Listo', warning: 'Advertencia', error: 'Error' },
}

// One default icon per tone: an i, a tick, a triangle and an octagon.
const NOTICE_ICON: Record<Tone, IconName> = {
  info: 'info',
  success: 'check',
  warning: 'alert-triangle',
  error: 'alert-octagon',
}

const NOTICE_BUTTON: Record<Tone, string> = {
  info: 'ghost',
  success: 'success',
  warning: 'warning',
  error: 'critical',
}

/**
 * What is true about this page, in words: errors and warnings are alerts, the rest polite status
 * messages (D-44). One style: a tinted fill in the tone (the warning is filled with the amber itself, D-143), the tone's icon, the label in small caps,
 * and an optional action in the tone. Info is neutral. `signal` instead of `tone` reports a
 * monitored state (D-13): the neutral fill with the signal's mark as its icon.
 */
export function notice(o: NoticeOptions): Html {
  if ((o.ui ?? getUi()) === 'barecn') return barecnNotice(o)
  const lang = o.lang ?? 'da'
  const ref = o.ref ? errorRef({ lang, ref: o.ref }) : ''
  const title = o.title ? html`<strong class="notice-title">${o.title}</strong>` : ''
  const act = (btn: string) =>
    o.action
      ? html`<a${bt({ variant: btn, small: true }, `button small ${btn}`)} href="${safeHref(o.action.href)}">${o.action.label}</a>`
      : ''
  if (o.signal) {
    const role = o.signal === 'down' || o.signal === 'warn' ? 'alert' : 'status'
    const label = o.label ? html`<span class="notice-label">${o.label}</span>` : ''
    return html`<div class="${`notice signal-${o.signal}`}" role="${role}">${o.icon ? icon(o.icon) : signalMark(o.signal)}<div class="notice-body">${label}${title}${o.text}${ref}</div>${act('ghost')}</div>`
  }
  const tone = o.tone ?? 'info'
  const role = tone === 'error' || tone === 'warning' ? 'alert' : 'status'
  const label = html`<span class="notice-label">${o.label ?? NOTICE_LABEL[lang][tone]}</span>`
  return html`<div class="${cls('notice', tone !== 'info' && tone)!}" role="${role}">${icon(o.icon ?? NOTICE_ICON[tone])}<div class="notice-body">${label}${title}${o.text}${ref}</div>${act(NOTICE_BUTTON[tone])}</div>`
}

// barecn's alert (D-244): svg, a <strong> title, a <section> body, an optional <footer> action. The label word stays visible
// as the title, so the tone is still told in words (D-120); a notice title leads the body. Info has no data-variant.
const ALERT_VARIANT: Record<Tone, string | undefined> = {
  info: undefined,
  success: 'success',
  warning: 'warning',
  error: 'destructive',
}

function barecnNotice(o: NoticeOptions): Html {
  const lang = o.lang ?? 'da'
  const ref = o.ref ? errorRef({ lang, ref: o.ref }) : ''
  const title = o.title ? html`<p><strong>${o.title}</strong></p>` : ''
  const tone = o.tone ?? 'info'
  const act = (btn: string) =>
    o.action
      ? html`<footer><a${bt({ variant: btn, small: true }, undefined, o.ui)} href="${safeHref(o.action.href)}">${o.action.label}</a></footer>`
      : ''
  const head = (
    variant: string | undefined,
    role: string,
    mark: Html,
    label: Content,
    btn: string,
  ) =>
    html`<div${raw(attrs({ class: 'alert', 'data-variant': variant, role }))}>${mark}${label ? html`<strong>${label}</strong>` : ''}<section>${title}${o.text}${ref}</section>${act(btn)}</div>`
  if (o.signal) {
    const role = o.signal === 'down' || o.signal === 'warn' ? 'alert' : 'status'
    return head(
      undefined,
      role,
      o.icon ? icon(o.icon) : signalMark(o.signal),
      o.label ?? '',
      'ghost',
    )
  }
  const role = tone === 'error' || tone === 'warning' ? 'alert' : 'status'
  return head(
    ALERT_VARIANT[tone],
    role,
    icon(o.icon ?? NOTICE_ICON[tone]),
    o.label ?? NOTICE_LABEL[lang][tone],
    NOTICE_BUTTON[tone],
  )
}

/** One error in a form, for errorSummary(): the field's id (its link target) and what to do. */
export type FormError = { field: string; message: Content }

export type ErrorSummaryOptions = {
  lang: Lang
  errors: FormError[]
  /** The heading; "Ret disse felter" / "Fix these fields" by default. */
  title?: Content
  /** The summary's own id, for a page that moves focus to it; "error-summary" by default. */
  id?: string
  /** The markup system for this call (D-245): 'barecn' draws `div.alert[data-variant=destructive]`; unset, setUi()'s default. */
  ui?: UiMode
}

/**
 * A failed submit's summary, at the top of the form (D-30, docs/usage.md section 4): the error
 * notice with a heading and one link per error to its field. It takes focus (tabindex="-1" and
 * autofocus, so a full page load lands on it) and is an alert, so a screen reader reads it first.
 * Nothing when there are no errors.
 */
export function errorSummary(o: ErrorSummaryOptions): Html {
  if (!o.errors.length) return html``
  const id = o.id ?? 'error-summary'
  if ((o.ui ?? getUi()) === 'barecn')
    return html`<div${raw(attrs({ class: 'alert', 'data-variant': 'destructive', id, role: 'alert', tabindex: '-1', autofocus: '', 'aria-labelledby': `${id}-title` }))}>${icon(NOTICE_ICON.error)}<h2 id="${`${id}-title`}">${o.title ?? FORM[o.lang].summary}</h2><section><ul>${o.errors.map((e) => html`<li><a href="${`#${e.field}`}">${e.message}</a></li>`)}</ul></section></div>`
  return html`<div${raw(attrs({ class: 'notice error error-summary', id, role: 'alert', tabindex: '-1', autofocus: '', 'aria-labelledby': `${id}-title` }))}>${icon(NOTICE_ICON.error)}<div class="notice-body"><span class="notice-label">${NOTICE_LABEL[o.lang].error}</span><h2 class="notice-title" id="${`${id}-title`}">${o.title ?? FORM[o.lang].summary}</h2><ul class="error-summary-list">${o.errors.map((e) => html`<li><a href="${`#${e.field}`}">${e.message}</a></li>`)}</ul></div></div>`
}

export type ErrorStateOptions = {
  lang: Lang
  /** What happened, in one plain sentence ("Vi kunne ikke gemme dine ændringer."). Never a stack trace or a status code. */
  text: Content
  /** The failed request's trace id (32 hex, or the platform's short ref): folded under "Detaljer" / "Details". */
  trace: string
  /** "Prøv igen" / "Try again", a link to repeat the action. Drawn only when `safe` is true: the caller says that
   *  repeating it cannot do harm (a read, or a write with an idempotency key). Never retry a payment or a send by default. */
  retry?: { href: string; safe: boolean }
  /** The markup system for this call (D-245): 'barecn' draws `div.alert[data-variant=destructive]`; unset, setUi()'s default. */
  ui?: UiMode
}

const ERROR_STATE: Record<Lang, { details: string; retry: string }> = {
  da: { details: 'Detaljer', retry: 'Prøv igen' },
  en: { details: 'Details', retry: 'Try again' },
  es: { details: 'Detalles', retry: 'Intentar de nuevo' },
}

/**
 * The one error component (D-232): the error notice with a plain line on what happened, a closed fold with the trace id
 * (the same id the auto-filed support case carries, HelpBody kind "error"), and a retry only for an action the caller
 * says is safe. An alert, so a screen reader reads it at once.
 */
export function errorState(o: ErrorStateOptions): Html {
  const t = ERROR_STATE[o.lang]
  const bc = (o.ui ?? getUi()) === 'barecn'
  const retry = o.retry?.safe
    ? html`<a${bt({ variant: 'critical', small: true }, 'button small critical', o.ui)} href="${safeHref(o.retry.href)}">${t.retry}</a>`
    : ''
  if (bc)
    return html`<div class="alert" data-variant="destructive" role="alert">${icon(NOTICE_ICON.error)}<strong>${NOTICE_LABEL[o.lang].error}</strong><section>${o.text}<details class="error-details"><summary>${t.details}</summary>${errorRef({ lang: o.lang, ref: o.trace })}</details></section>${retry ? html`<footer>${retry}</footer>` : ''}</div>`
  return html`<div class="notice error error-state" role="alert">${icon(NOTICE_ICON.error)}<div class="notice-body"><span class="notice-label">${NOTICE_LABEL[o.lang].error}</span>${o.text}<details class="error-details"><summary>${t.details}</summary>${errorRef({ lang: o.lang, ref: o.trace })}</details></div>${retry}</div>`
}

/** A monitored thing's state: the signal's mark (a shape as well as a colour) and the word (D-13). */
export function signal(text: Content, s: Signal): Html {
  return html`<span class="${`signal ${s}`}">${signalMark(s)}${text}</span>`
}

/** Where the page sits: its parents as links, before the h1. The page itself is the h1, not a crumb. */
export function crumbs(label: string, items: Link[]): Html {
  return html`<nav class="crumbs" aria-label="${label}"><ol>${items.map((i) => html`<li><a href="${safeHref(i.href)}">${i.label}</a></li>`)}</ol></nav>`
}

// kit tone -> barecn badge variant (D-244): the plain tag is the outline pill, primary the filled default.
const BADGE_VARIANT = {
  primary: undefined,
  success: 'success',
  warning: 'warning',
  danger: 'destructive',
} as const

/** `o.ui` is the per-call markup system (D-244): 'barecn' draws `span.badge[data-variant]`; unset, setUi()'s default. */
export function tag(
  text: Content,
  tone?: 'primary' | 'success' | 'warning' | 'danger',
  o: { ui?: UiMode } = {},
): Html {
  if ((o.ui ?? getUi()) === 'barecn')
    return html`<span${raw(attrs({ class: 'badge', 'data-variant': tone ? BADGE_VARIANT[tone] : 'outline' }))}>${text}</span>`
  return html`<span class="${cls('tag', tone)!}">${text}</span>`
}

export type RemovableTagOptions = {
  text: Content
  tone?: 'primary' | 'success' | 'warning' | 'danger'
  /** The remove button: a submit, so it works with no script. Put the tag in the form that removes it,
   *  or name that form with `form`. */
  remove: {
    /** What the button does, verb first, naming the thing and whom it is taken from: "Remove Chef from
     *  Carla Ferreira" / "Fjern Kok fra Carla Ferreira". It is the button's only name (the x is hidden). */
    label: string
    name?: string
    value?: string
    /** The id of the form it submits, when the tag sits outside it. */
    form?: string
    /** Where it submits, when that is not the form's own action. */
    formAction?: string
  }
  /** The markup system for this call (D-245): 'barecn' draws `span.badge[data-variant]`; unset, setUi()'s default. */
  ui?: UiMode
}

/**
 * A tag with a remove button inside it (D-52): "Chef" with an x that takes the role away. The button
 * is a 24 px target (WCAG 2.5.8) with the focus ring, and grows to the touch floor on a phone like
 * every other button. Use it where a person may take the thing away right there; a tag that only
 * shows something stays tag().
 */
export function removableTag(o: RemovableTagOptions): Html {
  if (o.remove.label.trim() === '')
    throw new Error(
      "removableTag: remove.label is the button's only name; say what it removes and from whom",
    )
  const a = {
    class: 'tag-remove',
    type: 'submit',
    name: o.remove.name,
    value: o.remove.value,
    form: o.remove.form,
    formaction: o.remove.formAction === undefined ? undefined : safeHref(o.remove.formAction),
  }
  if ((o.ui ?? getUi()) === 'barecn')
    return html`<span${raw(attrs({ class: 'badge', 'data-variant': o.tone ? BADGE_VARIANT[o.tone] : 'outline' }))}>${o.text}<button${raw(attrs(a))}>${icon('x')}<span class="visually-hidden">${o.remove.label}</span></button></span>`
  return html`<span class="${cls('tag', o.tone, 'removable')!}">${o.text}<button${raw(attrs(a))}>${icon('x')}<span class="visually-hidden">${o.remove.label}</span></button></span>`
}

export function card(body: Content): Html {
  return html`<div class="card">${body}</div>`
}

export type ListItem = { name: Content; meta?: Content; action?: Content }

export type ListOptions = {
  /** At phone width (560px and under) each row's action goes on a line of its own under the name and
   *  meta line, at the row's start, instead of beside a narrowed text (D-132): for rows whose text is
   *  the point and runs long (things that need the person's attention). Adds `list-stack`. */
  stack?: boolean
}

/** The account's list: a name, an optional meta line under it, and an action at the end. */
export function list(items: ListItem[], o: ListOptions = {}): Html {
  return html`<ul class="${cls('list', o.stack && 'list-stack')!}">${items.map(
    (i) =>
      html`<li><span class="grow"><span class="name">${i.name}</span>${i.meta ? html`<br><span class="meta">${i.meta}</span>` : ''}</span>${i.action}</li>`,
  )}</ul>`
}

const TASK: Record<Lang, { details: string; high: string }> = {
  da: { details: 'Se detaljer', high: 'Høj' },
  en: { details: 'See details', high: 'High' },
  es: { details: 'Ver detalles', high: 'Alta' },
}

export type TaskRowOptions = {
  lang: Lang
  /** Unique on the page: the title's id. The buttons point at it, so three "Godkend" are told apart. */
  id: string
  title: Content
  /** Where it comes from: the product or app, drawn as a tag. */
  source: Content
  /** What kind: "Opgave", "Sag", "Påmindelse", drawn as a tag before the source. */
  kind?: Content
  /** When it is due, in words ("i dag", "fre. 11. dec."). "today" is drawn bold with a clock, "overdue" bold in the danger colour with a
   *  triangle: a shape and a word, never colour alone. */
  due?: { text: Content; state?: 'today' | 'overdue' }
  /** Priority "høj": a danger tag with the word. */
  high?: boolean
  /** More tags after the source: a warning that needs a look ("Ny modtager"). */
  flags?: Content
  /** Who asked and when, a line under the tags: "Foreslået af Maria Kjær i går kl. 16.40". */
  by?: Content
  /** "Se detaljer", after the `by` line. */
  detailHref?: string
  /** An approval: Godkend and Afvis as POST forms, as approval()'s. Only the person's own click decides; the product checks the session. */
  approve?: { label?: Content; action: string; fields?: Record<string, string> }
  reject?: { label?: Content; action: string; fields?: Record<string, string> }
  /** The row's action when it is no approval: a row menu button. */
  menu?: Content
}

/**
 * One task as a row of list() (D-143): the title, then a line of tags (kind, source, high) and the due text, and under it who asked
 * with "Se detaljer". An approval ends with Godkend and Afvis; any other row ends with `menu`. Use list(rows, { stack: true }) so the
 * approval's buttons sit on a line of their own on a phone.
 */
export function taskRow(o: TaskRowOptions): ListItem {
  const t = TASK[o.lang]
  const due = o.due
    ? html`<span class="${cls('task-due', o.due.state)!}">${o.due.state === 'today' ? icon('clock') : o.due.state === 'overdue' ? icon('alert-triangle') : ''}${o.due.text}</span>`
    : ''
  const by =
    o.by || o.detailHref
      ? html`<span class="task-by">${o.by}${o.by && o.detailHref ? ' · ' : ''}${o.detailHref ? html`<a href="${safeHref(o.detailHref)}">${t.details}</a>` : ''}</span>`
      : ''
  const meta = html`<span class="task-meta">${o.kind ? tag(o.kind) : ''}${tag(o.source)}${due}${o.high ? tag(t.high, 'danger') : ''}${o.flags}</span>${by}`
  const described = raw(` aria-describedby="${esc(o.id)}"`)
  const words = AGENT[o.lang]
  const action = o.approve
    ? html`<div class="actions"><form method="post" action="${safeHref(o.approve.action)}">${hidden(o.approve.fields)}<button type="submit"${bt({ small: true }, 'small')}${described}>${o.approve.label ?? words.approve}</button></form>${
        o.reject
          ? html`<form method="post" action="${safeHref(o.reject.action)}">${hidden(o.reject.fields)}<button type="submit"${bt({ variant: 'ghost', small: true }, 'small ghost')}${described}>${o.reject.label ?? words.reject}</button></form>`
          : ''
      }</div>`
    : o.menu
  return { name: html`<span id="${o.id}">${o.title}</span>`, meta, action }
}

// A history's words (D-148): generic, for an app's proposals, a site's published pages and a data model's deploys alike.
const REVISIONS: Record<Lang, { label: string; current: string; restore: string }> = {
  da: { label: 'Versioner', current: 'I drift nu', restore: 'Gå tilbage hertil' },
  en: { label: 'Versions', current: 'In production', restore: 'Restore this' },
  es: { label: 'Versiones', current: 'En producción', restore: 'Restaurar' },
}

export type RevisionItem = {
  /** The version's name: "Version 12", "Udgivet 10. dec.". */
  title: Content
  /** Who made it and when, a line under the title: "Mette Kexample · 10. dec. kl. 14.02". */
  meta?: Content
  /** The one in force: tagged "I drift nu" / "In production", and no restore (going back to where it is does nothing). */
  current?: boolean
  /** Go back to this one: a ghost small "Gå tilbage hertil" / "Restore this" in a POST form with your hidden fields. */
  restore?: { label?: Content; action: string; fields?: Record<string, string> }
}

export type RevisionsOptions = {
  lang: Lang
  /** Unique on the page: each row's title takes `${id}-${index}`, and its button points at it. */
  id: string
  /** Newest first. */
  items: RevisionItem[]
  /** The list's accessible name; "Versioner" / "Versions" by default. */
  label?: string
  /** The current one's tag in words of your own ("Udgivet", "Live"); "I drift nu" / "In production" by default. */
  currentLabel?: Content
}

/**
 * A history of versions (D-148): a list() of rows, newest first, each a title and a meta line; the one in force tagged "I drift
 * nu", every other one with "Gå tilbage hertil" as a POST form (the product checks the session and that the version still
 * exists). Generic: no approval words, for proposals, published pages and deploys alike. Rows stack on a phone (list's `stack`), so
 * the button gets a line of its own; each button is described by its row's title, so ten "Gå tilbage hertil" are told apart.
 */
export function revisions(o: RevisionsOptions): Html {
  const t = REVISIONS[o.lang]
  const row = (r: RevisionItem, i: number) => {
    const id = `${o.id}-${i}`
    const action = r.current
      ? tag(o.currentLabel ?? t.current, 'success')
      : r.restore
        ? html`<form method="post" action="${safeHref(r.restore.action)}">${hidden(r.restore.fields)}${button({ label: r.restore.label ?? t.restore, variant: 'ghost', small: true, describedBy: id })}</form>`
        : ''
    return html`<li><span class="grow"><span class="name" id="${id}">${r.title}</span>${r.meta ? html`<br><span class="meta">${r.meta}</span>` : ''}</span>${action}</li>`
  }
  return html`<ul class="list list-stack revisions" aria-label="${o.label ?? t.label}">${o.items.map(row)}</ul>`
}

export type ChipFilterOptions = {
  lang: Lang
  /** The group's name, shown above the chips and the nav's accessible name: "Type", "Kilde". */
  label: string
  items: { label: Content; href: string; count?: number; current?: boolean }[]
}

/** A labelled row of filter chips with their counts (D-143), for a page's filters: one nav per group, the one in force marked. On a
 *  phone put the same groups in sheet() and show the chip row of what is on (docs/usage.md, the phone filter). */
export function chipFilter(o: ChipFilterOptions): Html {
  return html`<nav class="chip-filter" aria-label="${o.label}"><span class="chip-filter-label" aria-hidden="true">${o.label}</span><ul>${o.items.map(
    (f) =>
      html`<li><a class="chip" href="${safeHref(f.href)}"${current(f.current)}>${f.label}${f.count === undefined ? '' : html` <span class="chip-count">${count(f.count, o.lang)}</span>`}</a></li>`,
  )}</ul></nav>`
}

export type SegmentedOptions = {
  /** The radios' name: what the form posts. */
  name: string
  /** The group's name, above it and the fieldset's accessible name: "Hvem godkender". */
  legend: Content
  /** A few short choices, in order. Two to four fit a phone's row; more is a select(). */
  options: { value: string; label: Content }[]
  /** The value in force, checked. None checked without it. */
  value?: string
  /** The ids' prefix: `${id}-${value}`. The name by default; set it when one name is on the page twice. */
  id?: string
  /** Keep the legend for a screen reader only, where the row's place already says it (a filter row under its heading). */
  hideLegend?: boolean
  /** The id of the form the radios belong to, when the control sits outside it. */
  form?: string
}

/**
 * One choice among a few, drawn as a segmented control (D-148): "Hvem godkender", a filter's "Alle / Mine / Venter". Real radios
 * in a fieldset with a legend, each with its label as the segment, so it works with no script: the arrow keys move the choice, a
 * screen reader hears a radio group, and the form around it posts `name=value`. It has no button of its own: put it in a form with
 * a submit (a GET form for a filter, a POST form with the CSRF token for a setting). Each segment is the control's full 44 px
 * height, so the hit area is the drawn box; the chosen one is filled with the ink, the focus ring is the kit's.
 */
export function segmented(o: SegmentedOptions): Html {
  if (!String(render(o.legend)).trim())
    throw new Error("segmented: legend is the group's only name; say what is chosen")
  if (!o.options.length) throw new Error('segmented: options is empty; give the choices')
  const prefix = o.id ?? o.name
  const option = (op: { value: string; label: Content }) => {
    const id = `${prefix}-${op.value}`
    return html`<input${raw(attrs({ class: 'segmented-input', type: 'radio', id, name: o.name, value: op.value, form: o.form, checked: o.value !== undefined && op.value === o.value }))}><label for="${id}">${op.label}</label>`
  }
  return html`<fieldset class="segmented"><legend class="${cls('segmented-legend', o.hideLegend && 'visually-hidden')!}">${o.legend}</legend><div class="segmented-options">${o.options.map(option)}</div></fieldset>`
}

export type MultiComboboxOption = {
  value: string
  label: string
  hint?: string
  disabled?: boolean
}

export type MultiComboboxOptions = {
  /** The form field's name: one hidden input `name=value` per chosen value, in order of choice, so a plain form POST or GET
   *  sends the whole chosen set (with no script too, for the values drawn chosen). */
  name: string
  /** The visible label, the combobox's name. Required: a blank one is refused. */
  label: string
  options: MultiComboboxOption[]
  /** The chosen values. Unknown ones and repeats are dropped, and at most `max` are kept. */
  selected?: string[]
  /** The ids' base: `${id}-input`, `${id}-list`, `${id}-help`. The name by default (characters an id cannot hold become "-"). */
  id?: string
  placeholder?: string
  /** A line under the field, the input's description. */
  help?: string
  /** What is wrong, in the caller's words (D-184), like field()'s: a `p.field-error` after the help line, `${id}-error`, in the
   *  input's aria-describedby (help, error, status); the input is aria-invalid and the box drawn in the danger colour. The script
   *  does not clear it: the server redraws. */
  error?: Content
  /** The control's words; Danish by default. */
  lang?: Lang
  disabled?: boolean
  /** At least one value: the input is `required` while none is chosen (the script keeps it so). */
  required?: boolean
  /** At most this many chosen: the others are drawn disabled, and the list says why. */
  max?: number
}

/** The multi-select combobox's words (D-154), the package's like the dialog's. {label}, {n} and {max} are filled in. */
const MULTI_COMBOBOX: Record<
  Lang,
  {
    noMatches: string
    remove: string
    count: string
    selected: string
    removed: string
    results: string
    result: string
    atMost: string
    more: string
    chips: string
  }
> = {
  da: {
    noMatches: 'Ingen match',
    remove: 'Fjern {label}',
    count: '{n} valgt',
    selected: '{label} valgt',
    removed: '{label} fjernet',
    results: '{n} resultater',
    result: '1 resultat',
    atMost: 'Højst {max}',
    more: '{n} flere: skriv for at afgrænse',
    chips: '{label}, valgte',
  },
  en: {
    noMatches: 'No matches',
    remove: 'Remove {label}',
    count: '{n} selected',
    selected: '{label} selected',
    removed: '{label} removed',
    results: '{n} results',
    result: '1 result',
    atMost: 'At most {max}',
    more: '{n} more: type to narrow',
    chips: '{label}, selected',
  },
  // count is one invariant form ("{n} en la selección"): the script says it after a comma for any n, 1 too.
  es: {
    noMatches: 'Sin coincidencias',
    remove: 'Quitar {label}',
    count: '{n} en la selección',
    selected: 'Se seleccionó {label}',
    removed: 'Se quitó {label}',
    results: '{n} resultados',
    result: '1 resultado',
    atMost: 'Como máximo {max}',
    more: '{n} más: escribe para filtrar',
    chips: '{label}, selección',
  },
}

/** At most this many options are shown before the person types (the script's SHOWN_MAX). */
const MC_SHOWN_MAX = 100

const fillWords = (t: string, vars: Record<string, string | number>): string =>
  t.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))

// An id from any value: letters, digits, "-" stay; every other character is "_" and its code, so two values never share an id.
export const idPart = (v: string): string =>
  v.replace(/[^A-Za-z0-9-]/g, (c) => `_${c.codePointAt(0)!.toString(16)}`)

/** The multi-select combobox's words for a language, and its "required" mark: what the React ControlledMultiCombobox
 *  (src/react-multi-combobox.ts) draws the same as multiCombobox() does. */
export const multiComboboxText = (lang: Lang) => ({
  ...MULTI_COMBOBOX[lang],
  requiredWord: FORM[lang].required,
})

/**
 * A multi-select combobox (D-154): a labelled field where a person types to filter a list, picks several, and sees each pick as a
 * chip inside the field with its own remove button. The chosen values are hidden inputs, so the form works with no script for
 * what was drawn chosen; multiComboboxScript() (MULTI_COMBOBOX_SCRIPT) makes it live (the APG editable combobox with list
 * autocomplete, multi-select). An option with a blank label is drawn with its value and marked `mc-option-unnamed`, never blank.
 * Duplicate values keep the first; labels are text.
 */
export function multiCombobox(o: MultiComboboxOptions): Html {
  if (o.label.trim() === '')
    throw new Error("multiCombobox: label is the control's only name; say what is chosen")
  const t = MULTI_COMBOBOX[o.lang ?? 'da']
  const seen = new Set<string>()
  const options = o.options.filter((op) => {
    if (seen.has(op.value)) return false
    seen.add(op.value)
    return true
  })
  const textOf = (op: MultiComboboxOption) => (op.label.trim() === '' ? op.value : op.label)
  const max =
    o.max !== undefined && Number.isFinite(o.max) && o.max >= 0 ? Math.floor(o.max) : undefined
  const chosen: MultiComboboxOption[] = []
  for (const v of o.selected ?? []) {
    if (max !== undefined && chosen.length >= max) break
    const op = options.find((x) => x.value === v)
    if (op && !chosen.includes(op)) chosen.push(op)
  }
  const full = max !== undefined && chosen.length >= max
  const fromName = o.name.replace(/[^A-Za-z0-9_-]/g, '-')
  const id = o.id ?? (/^[A-Za-z]/.test(fromName) ? fromName : `mc-${fromName}`)
  const helpId = o.help ? `${id}-help` : undefined
  const errorId = o.error ? `${id}-error` : undefined
  const statusId = `${id}-status`
  const required = o.required && chosen.length === 0
  const word = o.required ? FORM[o.lang ?? 'da'].required : undefined
  const words = JSON.stringify({
    noMatches: t.noMatches,
    remove: t.remove,
    count: t.count,
    selected: t.selected,
    removed: t.removed,
    results: t.results,
    result: t.result,
    atMost: t.atMost,
    more: t.more,
  })
  const remove = (op: MultiComboboxOption) =>
    html`<button${raw(attrs({ type: 'button', class: 'mc-chip-remove', 'aria-label': fillWords(t.remove, { label: textOf(op) }), disabled: o.disabled }))}>${icon('x')}</button>`
  const chip = (op: MultiComboboxOption) =>
    html`<li${raw(attrs({ class: cls('mc-chip', op.label.trim() === '' && 'mc-chip-unnamed'), 'data-value': op.value }))}><span${raw(attrs({ class: 'mc-chip-label', 'data-mono': op.label.trim() === '' }))}>${textOf(op)}</span>${remove(op)}</li>`
  const option = (op: MultiComboboxOption, i: number) => {
    const isChosen = chosen.includes(op)
    const off = op.disabled || (full && !isChosen)
    return html`<li${raw(attrs({ class: cls('mc-option', op.label.trim() === '' && 'mc-option-unnamed'), id: `${id}-opt-${idPart(op.value)}`, role: 'option', 'aria-selected': String(isChosen), 'aria-disabled': off ? 'true' : undefined, 'data-disabled': op.disabled, 'data-value': op.value, hidden: i >= MC_SHOWN_MAX }))}><span${raw(attrs({ class: 'mc-option-label', 'data-mono': op.label.trim() === '' }))}>${textOf(op)}</span>${op.hint ? html`<span class="mc-option-hint">${op.hint}</span>` : ''}</li>`
  }
  const more = Math.max(0, options.length - MC_SHOWN_MAX)
  const input = html`<input${raw(
    attrs({
      class: 'mc-input',
      id: `${id}-input`,
      type: 'text',
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': 'false',
      'aria-controls': `${id}-list`,
      'aria-haspopup': 'listbox',
      'aria-describedby': [helpId, errorId, statusId].filter(Boolean).join(' '),
      'aria-invalid': o.error ? 'true' : undefined,
      autocomplete: 'off',
      placeholder: o.placeholder,
      disabled: o.disabled,
      required,
    }),
  )}>`
  const root = attrs({
    class: 'multi-combobox',
    'data-multi-combobox': '',
    'data-name': o.name,
    'data-max': max,
    'data-required': o.required,
    'data-disabled': o.disabled,
    'data-words': words,
  })
  return html`<div${raw(root)}><label class="mc-label" for="${`${id}-input`}">${o.label}${word ? html` <span class="field-mark">(${word})</span>` : ''}</label><div class="mc-field" data-control-box${o.error ? raw(' data-invalid') : ''}><ul class="mc-chips" aria-label="${fillWords(t.chips, { label: o.label })}">${chosen.map(chip)}</ul>${input}</div><ul${raw(attrs({ class: 'mc-listbox', id: `${id}-list`, role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': o.label }))} hidden><li${raw(attrs({ class: 'mc-limit', role: 'presentation', hidden: !full }))}>${max === undefined ? '' : fillWords(t.atMost, { max })}</li>${options.map(option)}<li${raw(attrs({ class: 'mc-more', role: 'presentation', hidden: more === 0 }))}>${fillWords(t.more, { n: more })}</li><li${raw(attrs({ class: 'mc-empty', role: 'presentation', hidden: options.length > 0 }))}>${t.noMatches}</li></ul>${o.help ? html`<p class="mc-help" id="${helpId!}">${o.help}</p>` : ''}${o.error ? html`<p class="field-error" id="${errorId!}">${o.error}</p>` : ''}<p class="mc-status visually-hidden" id="${statusId}" role="status" aria-live="polite"></p><template>${chip({ value: '', label: '' })}</template>${chosen.map((op) => html`<input${raw(attrs({ type: 'hidden', name: o.name, value: op.value, disabled: o.disabled }))}>`)}</div>`
}

/** A header that sorts: a link to the page in that order, and the order it is in now, if any. */
export type ColumnSort = { href: string; dir?: 'asc' | 'desc' | undefined }

export type Column = {
  label: Content
  num?: boolean
  phoneHide?: boolean
  sort?: ColumnSort | undefined
}

// --- A table at scale: search, filters, the stated order and paging (D-25) ----------------------

// The package's words, as the bar's and the confirm's are (D-17, D-23), so every product's table
// says "1–6 af 248" and "Forrige" the same way.
type TableText = {
  search: string
  of: string
  prev: string
  next: string
  pages: (table?: string) => string
  filters: (table: string) => string
  sortedBy: (column: Content, dir: 'asc' | 'desc') => Html
}

const TABLE: Record<Lang, TableText> = {
  da: {
    search: 'Søg',
    of: 'af',
    prev: 'Forrige',
    next: 'Næste',
    pages: (t) => (t ? `Sider i ${t}` : 'Sider'),
    filters: (t) => `Filtre for ${t}`,
    sortedBy: (c, d) => html`sorteret efter ${c}, ${d === 'asc' ? 'stigende' : 'faldende'}`,
  },
  en: {
    search: 'Search',
    of: 'of',
    prev: 'Previous',
    next: 'Next',
    pages: (t) => (t ? `Pages of ${t}` : 'Pages'),
    filters: (t) => `Filters for ${t}`,
    sortedBy: (c, d) => html`sorted by ${c}, ${d === 'asc' ? 'ascending' : 'descending'}`,
  },
  es: {
    search: 'Buscar',
    of: 'de',
    prev: 'Anterior',
    next: 'Siguiente',
    pages: (t) => (t ? `Páginas de ${t}` : 'Páginas'),
    filters: (t) => `Filtros de ${t}`,
    sortedBy: (c, d) => html`ordenado por ${c}, ${d === 'asc' ? 'ascendente' : 'descendente'}`,
  },
}

/** A count in the page's language: Danish writes 1.248, English 1,248. */
const count = (n: number, lang: Lang) => new Intl.NumberFormat(LOCALE[lang]).format(n)

/** One page of a list: rows `from` to `to` (1-based, inclusive; 0 and 0 when there are none) of
 *  `total`, how many pages there are, and the pages before and after this one when they exist. It
 *  spreads into pagination()'s options. */
export type Page = {
  page: number
  from: number
  to: number
  total: number
  pages: number
  prev?: number
  next?: number
}

/**
 * The paging arithmetic, so a product's query and its links agree: page `page` (1-based) of `total`
 * rows, `size` to a page. A page before the first is the first and one past the end is the last, so
 * an old link or a hand-typed ?page=999 still shows rows; no rows is one empty page.
 */
export function pageOf(total: number, page: number, size: number): Page {
  const n = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0))
  const per = Math.max(1, Math.floor(Number.isFinite(size) ? size : 1))
  const pages = Math.max(1, Math.ceil(n / per))
  const p = Math.min(pages, Math.max(1, Math.floor(Number.isFinite(page) ? page : 1)))
  const out: Page = {
    page: p,
    from: n ? (p - 1) * per + 1 : 0,
    to: Math.min(n, p * per),
    total: n,
    pages,
  }
  if (p > 1) out.prev = p - 1
  if (p < pages) out.next = p + 1
  return out
}

export type PaginationOptions = {
  lang: Lang
  /** The rows shown, 1-based and inclusive, of `total` (pageOf() gives all three). The words are
   *  "1–6 af 248" with an en dash, the range sign in both languages. */
  from: number
  to: number
  total: number
  /** The previous and next pages. Unset at an end: the word stays, marked unavailable. */
  prevHref?: string | undefined
  nextHref?: string | undefined
  /** The nav's accessible name. Default "Sider" / "Pages"; name the list when a page has two. */
  label?: string | undefined
  /** The order the rows are in, after the range: "1–6 af 248, værst først". */
  order?: Content
  /** The markup system for this call (D-245): 'barecn' draws barecn's ghost small buttons; unset, setUi()'s default. */
  ui?: UiMode
}

/**
 * "1–6 af 248" and Previous and Next as links, in a labelled nav. At an end the word stays where it
 * was, as a span marked aria-disabled, so the row does not shift and a screen reader hears that there
 * is no next page rather than finding nothing. The links carry rel prev and next.
 */
export function pagination(o: PaginationOptions): Html {
  const t = TABLE[o.lang]
  const range =
    o.total > 0 && o.to >= o.from
      ? `${count(o.from, o.lang)}–${count(o.to, o.lang)} ${t.of} ${count(o.total, o.lang)}`
      : `0 ${t.of} 0`
  const step = (href: string | undefined, label: string, rel: string) =>
    href === undefined
      ? html`<span${bt({ variant: 'ghost', small: true }, 'button ghost small', o.ui)} aria-disabled="true">${label}</span>`
      : html`<a${bt({ variant: 'ghost', small: true }, 'button ghost small', o.ui)} href="${safeHref(href)}" rel="${rel}">${label}</a>`
  const order = o.order ? html`<span class="pagination-order">, ${o.order}</span>` : ''
  return html`<nav class="pagination" aria-label="${o.label ?? t.pages()}"><p class="pagination-range">${range}${order}</p><span class="pagination-steps">${step(o.prevHref, t.prev, 'prev')}${step(o.nextHref, t.next, 'next')}</span></nav>`
}

export type TableSearch = {
  /** The query parameter. Default "q". */
  name?: string
  /** What the person searched for, back in the box. */
  value?: string
  /** "Søg i 248 tjek". */
  placeholder?: string
  /** The field's label. Default the placeholder, else "Søg"; when it says what the placeholder says
   *  it is visually hidden, since the placeholder already shows it. */
  label?: string
  /** Where the form goes. Default this page (no action attribute), so the query string is the state. */
  action?: string
}

/** A filter: a link to the page with that filter, its count, and whether it is the one in force. */
export type TableFilter = { label: Content; count?: number; href: string; current?: boolean }

export type TableControls = {
  lang: Lang
  /** A GET form above the table. It replaces the query string, so `keep` carries the rest. */
  search?: TableSearch
  /** Links styled as chips beside the search; the current one is aria-current. */
  filters?: TableFilter[]
  /** The order the rows are in, said in the footer: "værst først". Without it, a column whose sort
   *  has a `dir` is said instead ("sorteret efter Oppetid, faldende"). */
  sort?: { label: Content }
  /** The footer's range and Previous and Next: options for pagination(), or its result. */
  paging?: Omit<PaginationOptions, 'lang' | 'order'> | Html
  /** The other query parameters in force (the filter, the sort), as hidden inputs in the search
   *  form, so a search keeps them. Leave the page out: a new search starts on page 1. */
  keep?: Record<string, string>
  /** Drawn in place of the table when there are no rows: a state() saying nothing matches, and which. */
  empty?: Content
}

export type TableOptions = {
  label: string
  caption?: Content
  columns: Column[]
  rows: Content[][]
  /** Prefix for the search field's id, unique on the page. Default "table". */
  id?: string
  /** Search, filters, the stated order and paging around the table (D-25). */
  controls?: TableControls
  /** Rows a person ticks, then does one thing to (D-53). */
  selectable?: TableSelectable
  /** The markup system for this call (D-244): 'barecn' puts `class="table"` on the `<table>` (the `.table-wrap` frame stays); unset, setUi()'s default. */
  ui?: UiMode
}

export type TableSelectable = {
  lang: Lang
  /** The checkbox's name and each row's value (the row's id), one per row, in row order. */
  name: string
  ids: string[]
  /** What each row is called, one per row, for the checkbox's name ("Select Bager Holmen"). */
  labels: string[]
  /** Where the selection goes: a form around the table and `actions`. GET or POST (default POST);
   *  `fields` are hidden inputs (the CSRF token). */
  form: { action: string; method?: 'get' | 'post'; fields?: Record<string, string> }
  /** The buttons that act on the selection, in the bar under the table: button() submits, each
   *  with its own formaction, name and value as the product needs. */
  actions: Content
  /** Ids already ticked, as the server draws them (a page that came back with a selection). */
  selected?: string[]
}

const SELECT: Record<
  Lang,
  { column: string; row: (label: string) => string; count: (n: number) => string; region: string }
> = {
  da: { column: 'Vælg', row: (l) => `Vælg ${l}`, count: (n) => `${n} valgt`, region: 'Markering' },
  en: {
    column: 'Select',
    row: (l) => `Select ${l}`,
    count: (n) => `${n} selected`,
    region: 'Selection',
  },
  // One invariant form for every n: the script fills the same template, so it cannot choose a singular.
  es: {
    column: 'Seleccionar',
    row: (l) => `Seleccionar ${l}`,
    count: (n) => `Seleccionados: ${n}`,
    region: 'Selección',
  },
}

const isHtml = (c: unknown): c is Html =>
  typeof c === 'object' && c !== null && (c as Html)[BRAND] === true

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

/**
 * A table in a scrolling frame. The frame is a labelled region a keyboard can reach (tabindex 0),
 * so a table wider than a phone is scrolled, never clipped.
 *
 * With `controls` (D-25) it is a list at scale: a search form and filter chips above, the order and
 * the paging below. All of it is a GET form and links, so it works with no script and the URL holds
 * the state; the server searches, filters, sorts and slices, and draws the page it was asked for.
 */
export function table(o: TableOptions): Html {
  const c = (col: Column | undefined) => cls(col?.num && 'num', col?.phoneHide && 'phone-hide')
  const head = (col: Column) => {
    if (!col.sort) return html`<th scope="col"${raw(attrs({ class: c(col) }))}>${col.label}</th>`
    const dir = col.sort.dir
    // The arrow says the order to the eye; aria-sort says it to a screen reader, so it is hidden.
    const arrow = dir
      ? html`<span class="sort-dir" aria-hidden="true">${dir === 'asc' ? '↑' : '↓'}</span>`
      : ''
    return html`<th scope="col"${raw(attrs({ class: c(col), 'aria-sort': dir ? ARIA_SORT[dir] : undefined }))}><a class="sort" href="${safeHref(col.sort.href)}">${col.label}${arrow}</a></th>`
  }
  // A row and the headings that do not match never stop the page (D-273): a person's page would fail for one missing heading. A short
  // row is filled with empty cells up to the columns; a row that is too long keeps its cells and an empty label is drawn as it is, and
  // ui-audit's table-header-cells names both.
  const full = (r: Content[]): Content[] =>
    r.length < o.columns.length
      ? [...r, ...Array<Content>(o.columns.length - r.length).fill('')]
      : r
  const sel = o.selectable
  if (sel && (sel.ids.length !== o.rows.length || sel.labels.length !== o.rows.length))
    throw new Error('table: a selectable table needs one id and one label for each row')
  const st = sel ? SELECT[sel.lang] : undefined
  const ticked = new Set(sel?.selected ?? [])
  const selectHead = sel
    ? html`<th scope="col" class="select"><span class="visually-hidden">${st!.column}</span></th>`
    : ''
  const selectCell = (i: number) =>
    sel
      ? html`<td class="select"><input type="checkbox" name="${sel.name}" value="${sel.ids[i]!}" aria-label="${st!.row(sel.labels[i]!)}"${raw(ticked.has(sel.ids[i]!) ? ' checked' : '')}></td>`
      : ''
  const frame0 = html`<div class="table-wrap" role="region" aria-label="${o.label}" tabindex="0"><table${raw(attrs({ class: (o.ui ?? getUi()) === 'barecn' ? 'table' : undefined }))}>${o.caption ? html`<caption>${o.caption}</caption>` : ''}<thead><tr>${selectHead}${o.columns.map(head)}</tr></thead><tbody>${o.rows.map(
    (r, n) =>
      html`<tr>${selectCell(n)}${full(r).map((cell, i) => html`<td${raw(attrs({ class: c(o.columns[i]) }))}>${cell}</td>`)}</tr>`,
  )}</tbody></table></div>`
  // One form around the table and its actions. The count is drawn twice: a visible one the script
  // updates as a pointer drags, and a status region it writes once when the selection settles.
  const frame = sel
    ? html`<form class="table-select" data-select-text="${st!.count(0).replace('0', '{n}')}" action="${safeHref(sel.form.action)}" method="${sel.form.method ?? 'post'}">${hidden(sel.form.fields)}${frame0}<div class="table-select-bar" role="group" aria-label="${st!.region}"><p class="table-select-count" aria-hidden="true">${st!.count(ticked.size)}</p><span class="visually-hidden" role="status" data-select-live></span><span class="table-select-actions">${sel.actions}</span></div></form>`
    : frame0
  const k = o.controls
  if (!k) return frame

  const t = TABLE[k.lang]
  let search: Html | '' = ''
  if (k.search) {
    const s = k.search
    const id = `${o.id ?? 'table'}-search`
    const label = s.label ?? s.placeholder ?? t.search
    const hide = s.placeholder !== undefined && label === s.placeholder
    search = html`<form class="table-search" method="get"${raw(attrs({ action: s.action === undefined ? undefined : safeHref(s.action) }))} role="search" aria-label="${label}">${hidden(k.keep)}<label${raw(attrs({ class: hide ? 'visually-hidden' : undefined }))} for="${id}">${label}</label><input${raw(
      attrs({
        class: 'small',
        type: 'search',
        id,
        name: s.name ?? 'q',
        value: s.value,
        placeholder: s.placeholder,
      }),
    )}>${button({ label: t.search, variant: 'ghost', small: true, ...(o.ui ? { ui: o.ui } : {}) })}</form>`
  }
  const filters = k.filters?.length
    ? html`<nav class="table-filters" aria-label="${t.filters(o.label)}"><ul>${k.filters.map(
        (f) =>
          html`<li><a class="chip" href="${safeHref(f.href)}"${current(f.current)}>${f.label}${f.count === undefined ? '' : html` <span class="chip-count">${count(f.count, k.lang)}</span>`}</a></li>`,
      )}</ul></nav>`
    : ''
  const top = search || filters ? html`<div class="table-controls">${search}${filters}</div>` : ''

  const sorted = o.columns.find((col) => col.sort?.dir)
  const order: Content =
    k.sort?.label ?? (sorted ? t.sortedBy(sorted.label, sorted.sort!.dir!) : undefined)
  let foot: Html | '' = ''
  if (k.paging && isHtml(k.paging))
    foot = html`<div class="table-foot">${order ? html`<p class="table-order">${order}</p>` : ''}${k.paging}</div>`
  else if (k.paging)
    foot = html`<div class="table-foot">${pagination({ ...k.paging, label: k.paging.label ?? t.pages(o.label), lang: k.lang, order })}</div>`
  else if (order) foot = html`<div class="table-foot"><p class="table-order">${order}</p></div>`

  const body = o.rows.length === 0 && k.empty ? k.empty : frame
  return html`<div class="data-table">${top}${body}${foot}</div>`
}

export type SwitchOptions = {
  checked: boolean
  /** The accessible name: what the switch turns on ("SiteSpring for Mette"). */
  label: string
  /** The visible state words. */
  on?: string
  off?: string
  name?: string
  value?: string
}

/** A submit button[role=switch]; the server flips it and redraws the page (no script). */
export function switchButton(o: SwitchOptions): Html {
  const word = o.checked ? (o.on ?? 'Til') : (o.off ?? 'Fra')
  return html`<button${raw(attrs({ type: 'submit', class: 'switch', role: 'switch', 'aria-checked': String(o.checked), 'aria-label': o.label, name: o.name, value: o.value }))}><span class="track" aria-hidden="true"></span><span class="state" aria-hidden="true">${word}</span></button>`
}

export type StateOptions = {
  kind: 'empty' | 'loading' | 'failed'
  title: Content
  text?: Content
  action?: Content
  /** failed: a platform error's short ref (hub D-88), shown with errorRef() before the action. */
  ref?: string
  /** The page's language, for the ref's words; Danish by default. */
  lang?: Lang
  /** The markup system for this call (D-248): 'barecn' draws a failed state as `div.alert[data-variant=destructive]`; empty and loading stay the kit's. Unset, setUi()'s default. */
  ui?: UiMode
}

/**
 * Empty (nothing there, or nothing matching a filter: say which), loading (the shape of what is
 * coming, announced politely) or failed (the read failed; never claims there is nothing).
 */
export function state(o: StateOptions): Html {
  if (o.kind === 'loading') {
    return html`<div class="data-state loading" role="status" aria-live="polite"><span class="visually-hidden">${o.title}</span><span class="skeleton"></span><span class="skeleton"></span><span class="skeleton"></span></div>`
  }
  if (o.kind === 'failed' && (o.ui ?? getUi()) === 'barecn') {
    const ref = o.ref ? errorRef({ lang: o.lang ?? 'da', ref: o.ref }) : ''
    return html`<div class="alert" data-variant="destructive" role="alert">${icon(NOTICE_ICON.error)}<strong>${o.title}</strong><section>${o.text ?? ''}${ref}</section>${o.action ? html`<footer>${o.action}</footer>` : ''}</div>`
  }
  const role = o.kind === 'failed' ? raw(' role="alert"') : ''
  return html`<div class="data-state ${o.kind}"${role}><p class="data-state-title">${o.title}</p>${o.text ? html`<p class="data-state-text">${o.text}</p>` : ''}${o.ref && o.kind === 'failed' ? errorRef({ lang: o.lang ?? 'da', ref: o.ref }) : ''}${o.action ? html`<div class="data-state-actions">${o.action}</div>` : ''}</div>`
}

// --- Dialog and the destructive-action confirm (D-23) ----------------------------------------------

/** Escapes a string for a RegExp, so it matches only itself. Browsers compile an input's pattern with
 *  the v flag, where escaping anything but these characters is a syntax error (and the browser then
 *  ignores the pattern), so this escapes exactly the syntax characters and "/". */
export const regexEscape = (s: string): string => s.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')

export type DialogOptions = {
  /** The dialog's id, unique on the page; the title's id and the close form's derive from it. */
  id: string
  title: Content
  body: Content
  /** The safe action's words ("Luk", "Behold"): first in the footer, a ghost button that closes the
   *  dialog through a form method="dialog", and the one focused when it opens. */
  close: Content
  /** The other actions, after the close button. */
  actions?: Content
  /** One POST form around the body and the actions, so a field in the body is sent with the
   *  action's button: `fields` are hidden inputs (the CSRF token). */
  form?: { action: string; fields?: Record<string, string> }
  /** A choice that needs an answer before anything else (a destructive confirm): role alertdialog,
   *  described by the body, so a screen reader reads what is lost with the title. */
  alert?: boolean
  /** Draw it as the no-script fallback page instead: a section in place, the title the page's h1,
   *  and the close button a link to `closeHref`. A trigger's href leads here when script is off. */
  page?: { closeHref: string }
}

/**
 * A native <dialog>, opened as a modal by dialogScript() from a dialogTrigger() (or by the product's
 * own showModal()). What the browser does and this package relies on: showModal() makes the rest of
 * the page inert, puts focus on the autofocus element (the close button, the safe action), Escape
 * closes it, and a form method="dialog" closes it with no request. The script returns focus to the
 * trigger on close, which browsers do too but Safari not after a mouse click on a link.
 */
export function dialog(o: DialogOptions): Html {
  const titleId = `${o.id}-title`
  const closeId = `${o.id}-close`
  const close = o.page
    ? // The fallback page sets no autofocus (D-69): a page load has no keyboard behind it, yet browsers
      // draw the focus ring on an autofocused control, which read as a second border (Peter's review).
      html`<a${bt({ variant: 'ghost' }, 'button ghost')} href="${safeHref(o.page.closeHref)}">${o.close}</a>`
    : html`<button type="submit"${bt({ variant: 'ghost' }, 'ghost')} form="${closeId}" value="close" autofocus>${o.close}</button>`
  const inner = html`<div class="dialog-body" id="${`${o.id}-body`}">${o.body}</div><div class="dialog-actions">${close}${o.actions}</div>`
  const fields = Object.entries(o.form?.fields ?? {}).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}">`,
  )
  const content = o.form
    ? html`<form class="dialog-form" method="post" action="${safeHref(o.form.action)}">${fields}${inner}</form>`
    : inner
  // On the fallback page it is the page's content, not a dialog over it, so it takes no dialog role.
  const alert = o.alert && !o.page
  const a = raw(
    attrs({
      id: o.id,
      role: alert ? 'alertdialog' : undefined,
      'aria-labelledby': titleId,
      'aria-describedby': alert ? `${o.id}-body` : undefined,
    }),
  )
  if (o.page)
    return html`<section class="dialog dialog-page"${a}><h1 class="dialog-title" id="${titleId}">${o.title}</h1>${content}</section>`
  // The close form sits outside the POST form (forms do not nest); the close button reaches it with
  // form="", so it closes the dialog without the name field's validation.
  return html`<dialog class="dialog"${a}><h2 class="dialog-title" id="${titleId}">${o.title}</h2>${content}<form method="dialog" id="${closeId}"></form></dialog>`
}

export type SheetOptions = {
  /** The sheet's id, unique on the page; the title's id and the close form's derive from it. */
  id: string
  title: Content
  body: Content
  /** The close button's accessible name ("Luk", "Close"): an x in the header, the one focused when it opens. */
  close: string
  /** The footer's actions (apply, clear): buttons, side by side. Left out, there is no footer. */
  footer?: Content
  /** One POST (or GET) form around the body and the footer, so the fields in the body go with the footer's submit. */
  form?: { action: string; method?: 'get' | 'post'; fields?: Record<string, string> }
}

/**
 * A native <dialog> that is a bottom sheet on a phone (D-139) and the centred dialog's look at wider screens: a header (the title and
 * the close x), a scrolling body and an optional footer (apply, clear) that stays in view. It opens like dialog() does, from a
 * dialogTrigger() and dialogScript(), and closes with Escape or the x (a form method="dialog"). Use it for a choice that is a task of its own on a
 * phone (a filter); dialog() stays for a confirm.
 */
export function sheet(o: SheetOptions): Html {
  const titleId = `${o.id}-title`
  const closeId = `${o.id}-close`
  const close = html`<button${raw(attrs({ ...btnAttrs(undefined, { variant: 'ghost', small: true, iconOnly: true, keep: ['bare'] }, 'ghost small icon-only bare'), type: 'submit', form: closeId, value: 'close', 'aria-label': o.close, autofocus: '' }))}>${icon('x')}</button>`
  const inner = html`<div class="sheet-header"><h2 class="sheet-title" id="${titleId}">${o.title}</h2>${close}</div><div class="sheet-body">${o.body}</div>${o.footer ? html`<div class="sheet-footer">${o.footer}</div>` : ''}`
  const fields = Object.entries(o.form?.fields ?? {}).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}">`,
  )
  const content = o.form
    ? html`<form class="sheet-form" method="${o.form.method ?? 'post'}" action="${safeHref(o.form.action)}">${fields}${inner}</form>`
    : inner
  return html`<dialog${raw(attrs({ class: 'sheet', id: o.id, 'aria-labelledby': titleId }))}>${content}<form method="dialog" id="${closeId}"></form></dialog>`
}

/** The button that opens a dialog: a link to the no-script confirm page (`href`), which
 *  dialogScript() turns into showModal() on the dialog with id `dialog`. */
export function dialogTrigger(o: {
  dialog: string
  href: string
  label: Content
  variant?: ButtonOptions['variant']
  small?: boolean
  /** The markup system for this call (D-239); unset, setUi()'s default. */
  ui?: UiMode
}): Html {
  const variant = o.variant && o.variant !== 'primary' ? o.variant : null
  return html`<a${raw(attrs({ ...btnAttrs(o.ui, { variant, small: o.small }, cls('button', variant, o.small && 'small')), href: safeHref(o.href), 'data-dialog-open': o.dialog }))}>${o.label}</a>`
}

/**
 * The triggers' script, as text: put it on the page once (dialogScript(nonce) writes the tag), or
 * bundle it. It listens on the document, so dialogs React draws later open too. Without it, or in a
 * browser with no <dialog>, the trigger is the link it is and the server's confirm page answers. A
 * modified click (a new tab) is left to the link. On close it puts focus back on the trigger and
 * resets the dialog's forms, so a half-typed name is gone when it opens again. A click on the
 * backdrop does not close it: a destructive choice is left by a button or Escape, never by a stray
 * click.
 */
export const DIALOG_SCRIPT = `(() => {
  if (typeof HTMLDialogElement !== "function") return;
  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-dialog-open]") : null;
    if (!t || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const d = document.getElementById(t.getAttribute("data-dialog-open"));
    if (!(d instanceof HTMLDialogElement) || d.open) return;
    e.preventDefault();
    d.addEventListener("close", () => {
      d.querySelectorAll("form").forEach((f) => f.reset());
      t.focus();
    }, { once: true });
    d.showModal();
  });
})();`

/** DIALOG_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export function dialogScript(nonce?: string): Html {
  return html`<script${raw(nonce ? ` nonce="${nonce.replace(/[^A-Za-z0-9+/=_-]/g, '')}"` : '')}>${raw(DIALOG_SCRIPT)}</script>`
}

/** The confirm's own words, Danish and English. Like the bar's (D-17), they are the package's, so
 *  every product asks the same way. */
type ConfirmText = {
  keep: string
  removes: (list: Html) => Html
  removesList: string
  and: string
  irreversible: string
  typeName: (name: string) => Html
  exactly: (name: string) => string
}

const CONFIRM: Record<Lang, ConfirmText> = {
  da: {
    keep: 'Behold',
    removes: (list) => html`Det fjerner ${list}.`,
    removesList: 'Det fjerner:',
    and: 'og',
    irreversible: 'Det kan ikke fortrydes.',
    typeName: (name) => html`Skriv <b>${name}</b> for at bekræfte`,
    exactly: (name) => `Skriv ${name} præcis, som det står.`,
  },
  en: {
    keep: 'Keep',
    removes: (list) => html`This removes ${list}.`,
    removesList: 'This removes:',
    and: 'and',
    irreversible: "It can't be undone.",
    typeName: (name) => html`Type <b>${name}</b> to confirm`,
    exactly: (name) => `Type ${name} exactly as it is written.`,
  },
  es: {
    keep: 'Conservar',
    removes: (list) => html`Esto elimina ${list}.`,
    removesList: 'Esto elimina:',
    and: 'y',
    irreversible: 'No se puede deshacer.',
    typeName: (name) => html`Escribe <b>${name}</b> para confirmar`,
    exactly: (name) => `Escribe ${name} exactamente como aparece.`,
  },
}

/** The React dialog's default safe-action words (ActionDialog, D-170), from the tables the kit already has: the
 *  confirm's "Behold" / "Keep" for a destructive choice, the help panel's "Luk" / "Close" for the rest. */
export function dialogWords(lang: Lang): { keep: string; close: string } {
  return { keep: CONFIRM[lang].keep, close: HELP[lang].close }
}

export type ConfirmDestructiveOptions = {
  lang: Lang
  /** The dialog's id, unique on the page; a dialogTrigger() names it. */
  id: string
  /** The question, naming the thing: "Slet bakery.example?". */
  title: Content
  /** What is lost, each with its count: ["181 pages", "4 forms", "62 redirects"]. Up to four are one
   *  sentence ("This removes 181 pages, 4 forms and 62 redirects."), more a list. */
  losses?: Content[]
  /** What else happens, after the losses: "The domain stops answering at once." */
  text?: Content
  /** Adds "It can't be undone." / "Det kan ikke fortrydes." */
  irreversible?: boolean
  /** The name the person must type before the browser lets the form submit. The server checks it
   *  again: the browser's check is a speed bump, not a guard. */
  confirmName?: string
  /** The typed name's input name. Default "confirm". */
  confirmField?: string
  /** Overrides the field's label, "Skriv <name> for at bekræfte". */
  nameLabel?: Content
  /** Where the destructive POST goes, and its hidden fields (the CSRF token), as connectPanel's createKey. */
  action: string
  fields?: Record<string, string>
  /** The safe action. Default "Behold" / "Keep"; better with the thing: "Behold hjemmesiden". */
  keepLabel?: Content
  /** The destructive action, verb first: "Slet hjemmesiden". */
  confirmLabel: Content
  /** The no-script fallback page, Keep a link back to `keepHref` (see dialog()). */
  page?: { keepHref: string }
}

/**
 * A destructive action's confirm, on dialog(): it says what is lost, whether it can be undone, can
 * ask for the thing's name, and puts the safe action first and in focus. With `confirmName`, the
 * input's pattern is that exact name and it is required, so the browser holds the submit until it
 * matches, with no script, and the destructive button looks unavailable until then (CSS :has()).
 *
 * The server must check the name again, and the CSRF token, before it deletes anything: a pattern
 * is the browser's, and a request can come from anywhere.
 */
export function confirmDestructive(o: ConfirmDestructiveOptions): Html {
  const t = CONFIRM[o.lang]
  const losses = o.losses ?? []
  const join = (items: Content[]) =>
    html`${items.slice(0, -1).map((l, i) => html`${i ? ', ' : ''}${l}`)}${items.length > 1 ? ` ${t.and} ` : ''}${items[items.length - 1]}`
  const after = [o.text, o.irreversible ? html`<strong>${t.irreversible}</strong>` : ''].filter(
    Boolean,
  )
  const afterText = after.map((a, i) => html`${i ? ' ' : ''}${a}`)
  let words: Html
  if (losses.length > 4) {
    words = html`<p>${t.removesList}</p><ul class="dialog-losses">${losses.map((l) => html`<li>${l}</li>`)}</ul>${after.length ? html`<p>${afterText}</p>` : ''}`
  } else {
    const sentence = losses.length ? t.removes(join(losses)) : ''
    words =
      sentence || after.length
        ? html`<p>${sentence}${sentence && after.length ? ' ' : ''}${afterText}</p>`
        : html``
  }
  const name = o.confirmName
  const input = name
    ? field({
        label: o.nameLabel ?? t.typeName(name),
        name: o.confirmField ?? 'confirm',
        id: `${o.id}-name`,
        // The label already says what to type; a "required" beside it would only repeat it.
        required: true,
        requiredWord: false,
        pattern: regexEscape(name),
        title: t.exactly(name),
        autocomplete: 'off',
        autocapitalize: 'off',
        autocorrect: 'off',
        spellcheck: false,
      })
    : ''
  return dialog({
    id: o.id,
    title: o.title,
    body: html`${words}${input}`,
    close: o.keepLabel ?? t.keep,
    actions: button({ label: o.confirmLabel, variant: 'danger' }),
    form: { action: o.action, fields: o.fields },
    alert: true,
    page: o.page ? { closeHref: o.page.keepHref } : undefined,
  })
}

// --- Help: "Hjælp" beside the person, "Hvad skete der?" and "Mine sager" (D-136) ---------------------

/** The help panel's languages: the kit's three (D-136, D-234). */
export type HelpLang = Lang

/** What a report is: a person's "Hvad skete der?" ("help"), or a failure the error component files by itself ("error",
 *  with a trace_id; not drawn by this release). */
export type HelpKind = 'help' | 'error'

/**
 * What submit() is given to post as it is (the helpdesk intake's HelpBody, @forspring/helpdesk-intake): the product's own
 * backend adds who and where from the person's session, so org, product, name and email are never in it. Optional keys are
 * left out when the page has no value, never "" or null.
 */
export type HelpBody = {
  kind: HelpKind
  /** A UUID the panel makes once per report and sends again on every retry of it, so a retry never opens a second case. */
  submission_id: string
  /** The person's words, trimmed (1 to 4000 characters). */
  text: string
  title?: string
  /** The page's https address without its query or fragment; left out on any other page (the intake takes https only). */
  page_url?: string
  app_version?: string
  /** A short label, "Chrome 131, macOS" (80 characters at most): never the full User-Agent. */
  browser?: string
  language: HelpLang
  /** A request's trace id, 32 hex: required for kind "error". */
  trace_id?: string
}

/** submit()'s answer, the intake's Result: ok with the case, or a failure with the server's note to show. */
export type HelpResult =
  | { ok: true; case_id: string; created: boolean; dropped?: true }
  | { ok: false; status: number; reason: string; note: string; retry_after_s?: number }

/** A case's status as the person sees it (the intake's customer_status). */
export type HelpCaseStatus =
  | 'received'
  | 'in_progress'
  | 'answered'
  | 'waiting_for_you'
  | 'resolved'
  | 'closed'

/** One of the person's cases, as list() returns it (the intake's MyCase). `answer` is there only once support sent it;
 *  `href`, when the product has a page for the case, makes the title a link there. */
export type HelpCase = {
  id: string
  title: string
  status: HelpCaseStatus
  first_seen?: string
  last_seen?: string
  answer?: string
  href?: string
}

/**
 * What the product does, given to forspringHelp.configure() (or the React Help's props). ui posts nothing itself.
 * - submit(body, extra): post `body` to the product's own backend (POST /api/help) and return its HelpResult. A failure shows
 *   the server's note with a retry and keeps the text; so does a throw. Resolving with no value is a success too, for a
 *   product that only throws on failure. `extra.screenshot` is capture()'s picture when the
 *   person ticked the box: it is not part of the intake's body, so the product decides where it goes.
 * - list: the person's cases (the product maps GET /api/help/cases). Without it the panel has no "Mine sager".
 * - capture: a screenshot of the page, a Blob or a data: URL. Without it the panel offers no screenshot. It is called only when
 *   the person ticked the box, while the panel is open: leave `panel` (the open dialog element) out of the picture.
 */
export type HelpCallbacks = {
  submit: (
    body: HelpBody,
    extra: { screenshot?: Blob | string },
  ) => HelpResult | void | Promise<HelpResult | void>
  list?: () => readonly HelpCase[] | Promise<readonly HelpCase[]>
  capture?: (o: { panel: unknown }) => Blob | string | Promise<Blob | string>
}

/** forspringHelp.configure()'s argument: the callbacks, for every help panel on the page or the one with `id`. Each call
 *  sets the callbacks it names and keeps the others. */
export type HelpConfig = Partial<HelpCallbacks> & { id?: string }

export type HelpOptions = {
  lang: HelpLang
  /** The product's name as the person knows it ("SiteSpring"). Shown; the server adds the product itself. */
  product: string
  /** The organisation's name. Shown; the server takes the org from the person's session. */
  org?: string
  /** The app's version or build (40 characters at most); shown and sent as app_version. */
  appVersion?: string
  /** The panel's id, unique on the page; every id inside derives from it. Default "forspring-help". */
  id?: string
  /** For a browser with no script: the trigger is a link here (a support page, a mailto:). Without it the trigger is a
   *  button that needs helpScript(). */
  href?: string
  /** A slot above the text field, empty by default: kept for "ask Spring first, then file" (an answer, a suggestion). */
  before?: Content
  /** Where the person signs in again: an https URL or a path on this site ("/log-ind"); anything else is left out. When a
   *  send fails with 401 (not signed in), the panel's primary action becomes a "Log ind" link here. */
  signInHref?: string
}

type HelpText = {
  trigger: string
  title: string
  field: string
  missing: string
  context: string
  product: string
  url: string
  org: string
  time: string
  browser: string
  version: string
  shot: string
  shotNote: string
  send: string
  sending: string
  retry: string
  errorLabel: string
  failed: string
  kept: string
  signIn: string
  signInButton: string
  waitMinutes: string
  close: string
  sent: string
  sentText: string
  cases: string
  newCase: string
  loading: string
  empty: string
  emptyText: string
  casesFailed: string
  casesFailedText: string
  answer: string
  question: string
  askedLead: string
  askedOpen: string
  status: Record<HelpCaseStatus, string>
}

// The help's words are the suite's, as the bar's are (D-17): every product's panel asks the same way. waitMinutes keeps
// "{n}" for the script to fill.
const HELP: Record<HelpLang, HelpText> = {
  da: {
    trigger: 'Hjælp',
    title: 'Hvad skete der?',
    field: 'Fortæl os, hvad der skete',
    missing: 'Skriv, hvad der skete.',
    context: 'Det sender vi med',
    product: 'Produkt',
    url: 'Side',
    org: 'Organisation',
    time: 'Tidspunkt',
    browser: 'Browser',
    version: 'Version',
    shot: 'Vedhæft et skærmbillede af siden',
    shotNote: 'Skærmbilledet kan vise data, der står på siden, fx navne og beløb.',
    send: 'Send',
    sending: 'Sender…',
    retry: 'Prøv igen',
    errorLabel: 'Fejl',
    failed: 'Vi kunne ikke sende din besked',
    kept: 'Din tekst er her stadig.',
    signIn: 'Log ind igen, og send den så.',
    signInButton: 'Log ind',
    waitMinutes: 'Prøv igen om {n} min.',
    close: 'Luk',
    sent: 'Tak, vi vender tilbage',
    sentText: 'Vi har fået din besked. Du kan følge sagen under Mine sager.',
    cases: 'Mine sager',
    newCase: 'Ny sag',
    loading: 'Henter dine sager…',
    empty: 'Du har ingen sager endnu',
    emptyText: 'Når du skriver til os, kan du følge sagen her.',
    casesFailed: 'Vi kunne ikke hente dine sager',
    casesFailedText: 'Dine sager er ikke væk. Prøv igen om lidt.',
    answer: 'Vores svar',
    question: 'Vores spørgsmål',
    askedLead: 'Vi har stillet dig et spørgsmål:',
    askedOpen: 'åbn sagen',
    status: {
      received: 'Modtaget',
      in_progress: 'Vi arbejder på den',
      answered: 'Besvaret',
      waiting_for_you: 'Venter på dig',
      resolved: 'Løst',
      closed: 'Lukket',
    },
  },
  en: {
    trigger: 'Help',
    title: 'What happened?',
    field: 'Tell us what happened',
    missing: 'Write what happened.',
    context: 'Sent with your message',
    product: 'Product',
    url: 'Page',
    org: 'Organisation',
    time: 'Time',
    browser: 'Browser',
    version: 'App version',
    shot: 'Attach a screenshot of the page',
    shotNote: 'The screenshot can show data on the page, such as names and amounts.',
    send: 'Send',
    sending: 'Sending…',
    retry: 'Try again',
    errorLabel: 'Error',
    failed: 'We could not send your message',
    kept: 'Your text is still here.',
    signIn: 'Sign in again, then send it.',
    signInButton: 'Sign in',
    waitMinutes: 'Try again in {n} min.',
    close: 'Close',
    sent: 'Thank you, we will get back to you',
    sentText: 'We have your message. You can follow the case under My cases.',
    cases: 'My cases',
    newCase: 'New case',
    loading: 'Loading your cases…',
    empty: 'You have no cases yet',
    emptyText: 'When you write to us, you can follow the case here.',
    casesFailed: 'We could not load your cases',
    casesFailedText: 'Your cases are not lost. Try again in a moment.',
    answer: 'Our answer',
    question: 'Our question',
    askedLead: 'We have asked you something:',
    askedOpen: 'open the case',
    status: {
      received: 'Received',
      in_progress: 'We are working on it',
      answered: 'Answered',
      waiting_for_you: 'Waiting for you',
      resolved: 'Resolved',
      closed: 'Closed',
    },
  },
  // Mexican Spanish (the brand's es voice is es-MX): tú, "pasó", "montos", "pudimos", "computadora", never vosotros.
  es: {
    trigger: 'Ayuda',
    title: '¿Qué pasó?',
    field: 'Cuéntanos qué pasó',
    missing: 'Escribe qué pasó.',
    context: 'Se envía con tu mensaje',
    product: 'Producto',
    url: 'Página',
    org: 'Organización',
    time: 'Hora',
    browser: 'Navegador',
    version: 'Versión',
    shot: 'Adjuntar una captura de pantalla de la página',
    shotNote: 'La captura puede mostrar datos de la página, como nombres y montos.',
    send: 'Enviar',
    sending: 'Enviando…',
    retry: 'Intentar de nuevo',
    errorLabel: 'Error',
    failed: 'No pudimos enviar tu mensaje',
    kept: 'Tu texto sigue aquí. Envíalo de nuevo con el botón de abajo.',
    signIn: 'Vuelve a iniciar sesión y envíalo.',
    signInButton: 'Iniciar sesión',
    waitMinutes: 'Intenta de nuevo en {n} min.',
    close: 'Cerrar',
    sent: 'Gracias, te vamos a responder',
    sentText: 'Recibimos tu mensaje. Puedes ver cómo va en Mis casos.',
    cases: 'Mis casos',
    newCase: 'Nuevo caso',
    loading: 'Cargando tus casos…',
    empty: 'Todavía no tienes casos',
    emptyText: 'Cuando nos escribas, podrás seguir el caso aquí.',
    casesFailed: 'No pudimos cargar tus casos',
    casesFailedText: 'Tus casos siguen ahí. Intenta de nuevo en un momento.',
    answer: 'Nuestra respuesta',
    question: 'Nuestra pregunta',
    askedLead: 'Te hicimos una pregunta:',
    askedOpen: 'abre el caso',
    status: {
      received: 'Recibido',
      in_progress: 'En proceso',
      answered: 'Respondido',
      waiting_for_you: 'Esperando tu respuesta',
      resolved: 'Resuelto',
      closed: 'Cerrado',
    },
  },
}

/** The six case statuses, in the order a case moves through them. */
export const HELP_CASE_STATUSES: readonly HelpCaseStatus[] = [
  'received',
  'in_progress',
  'answered',
  'waiting_for_you',
  'resolved',
  'closed',
]

// One tag for every status, ui's outline tag (no tone draws a dot): a status that needs the person is the warning outline, a
// resolved case the success outline, the rest plain. The word is always there (status colours mean status, never alone).
const HELP_STATUS_TONE: Partial<Record<HelpCaseStatus, 'success' | 'warning'>> = {
  waiting_for_you: 'warning',
  resolved: 'success',
}

// The locale the panel writes its time in: the person's language, Mexican Spanish for es.
const HELP_LOCALE: Record<HelpLang, string> = { da: 'da-DK', en: 'en-GB', es: 'es-MX' }

/**
 * The suite's help (D-136): a "Hjælp" button for the bar (bar({ help }) puts it right before the person) and the panel it
 * opens, a native modal dialog. The panel has three views: "Hvad skete der?" (one required text field, the context as
 * read-only rows, the screenshot box when the product can take one, Send), the confirmation, and "Mine sager" (loading, the
 * list with each case's status and the answer once sent, empty or failed). All of it is drawn here; helpScript() on the page
 * wires it, and the product gives it submit, list and capture with forspringHelp.configure(). ui posts nothing and draws no
 * screenshot itself.
 */
export function help(o: HelpOptions): Html {
  const t = HELP[o.lang]
  const id = o.id ?? 'forspring-help'
  const ids = {
    report: `${id}-report-title`,
    sent: `${id}-sent-title`,
    cases: `${id}-cases-title`,
    text: `${id}-text`,
    context: `${id}-context`,
    shot: `${id}-shot`,
  }
  const word = html`${icon('help-circle')}<span class="help-trigger-word">${t.trigger}</span>`
  const trigger =
    o.href !== undefined
      ? html`<a${bt({ variant: 'ghost', small: true, keep: ['help-trigger'] }, 'button ghost small help-trigger')} href="${safeHref(o.href)}" data-help-open="${id}" aria-haspopup="dialog">${word}</a>`
      : html`<button type="button"${bt({ variant: 'ghost', small: true, keep: ['help-trigger'] }, 'ghost small help-trigger')} data-help-open="${id}" aria-haspopup="dialog">${word}</button>`
  const row = (label: string, value: Content, fill?: string) =>
    html`<div><dt>${label}</dt><dd${raw(fill ? ` data-help-fill="${fill}"` : '')}>${value}</dd></div>`
  const context = html`<div class="help-context"><p class="help-context-label" id="${ids.context}">${t.context}</p><dl aria-labelledby="${ids.context}">${row(t.product, o.product)}${row(t.url, '', 'url')}${o.org ? row(t.org, o.org) : ''}${row(t.time, '', 'time')}${row(t.browser, '', 'browser')}${o.appVersion ? row(t.version, o.appVersion) : ''}</dl></div>`
  const field = html`<div class="field"><label for="${ids.text}">${t.field}</label><textarea id="${ids.text}" name="text" required maxlength="4000" autofocus></textarea><p class="field-error" id="${`${ids.text}-error`}" data-help-text-error hidden>${t.missing}</p></div>`
  const shot = html`<div class="help-shot" data-help-shot hidden></div><template data-help-shot-tpl><input type="checkbox" name="screenshot" id="${ids.shot}" aria-describedby="${`${ids.shot}-note`}"><label for="${ids.shot}">${t.shot}</label><p class="hint" id="${`${ids.shot}-note`}">${t.shotNote}</p></template>`
  // notice() takes the panel's language (D-234), so the error ref's words follow it too. The script writes
  // the failure's words into data-help-error-text: the server's note, what to do (sign in, wait), and that the text is kept.
  const failed = html`<div class="help-error" data-help-error data-kept="${t.kept}" data-sign-in="${t.signIn}" data-wait="${t.waitMinutes}" hidden>${notice({ tone: 'error', label: t.errorLabel, title: t.failed, text: html`<span data-help-error-text>${t.kept}</span>`, lang: o.lang })}</div>`
  const casesButton = html`<button type="button"${bt({ variant: 'ghost' }, 'ghost')} data-help-cases-open hidden>${t.cases}</button>`
  const close = html`<button type="button"${bt({ variant: 'ghost' }, 'ghost')} data-help-close>${t.close}</button>`
  const send = html`<button type="submit"${bt({})} data-help-send data-send="${t.send}" data-sending="${t.sending}" data-retry="${t.retry}">${t.send}</button>`
  // Only an https URL or a path on this site: a sign-in link must not lead off to anything else.
  const signInHref =
    o.signInHref !== undefined &&
    (/^https:\/\/[^\s]+$/i.test(o.signInHref) || /^\/(?![/\\])\S*$/.test(o.signInHref))
      ? o.signInHref
      : undefined
  const signIn = signInHref
    ? html`<a${bt({}, 'button')} href="${safeHref(signInHref)}" data-help-sign-in hidden>${t.signInButton}</a>`
    : ''
  const report = html`<section class="help-view" data-help-view="report"><h2 class="dialog-title" id="${ids.report}">${t.title}</h2><form class="help-form" novalidate data-help-form><div class="dialog-body">${o.before ? html`<div class="help-before">${o.before}</div>` : ''}${field}${context}${shot}</div><div class="help-foot">${failed}<div class="dialog-actions">${casesButton}${close}${send}${signIn}</div></div></form></section>`
  const sent = html`<section class="help-view" data-help-view="sent" hidden><h2 class="dialog-title" id="${ids.sent}" tabindex="-1">${t.sent}</h2><div class="dialog-body"><p>${t.sentText}</p></div><div class="help-foot"><div class="dialog-actions">${casesButton}${close}</div></div></section>`
  const cases = html`<section class="help-view" data-help-view="cases" hidden><h2 class="dialog-title" id="${ids.cases}" tabindex="-1">${t.cases}</h2><div class="dialog-body" data-help-cases></div><div class="help-foot"><div class="dialog-actions"><button type="button"${bt({ variant: 'ghost' }, 'ghost')} data-help-report-open>${t.newCase}</button>${close}<button type="button"${bt({})} data-help-cases-retry hidden>${t.retry}</button></div></div></section>`
  // The list that failed looks like the send that failed: the same error notice, words only; its retry is the foot's primary,
  // where a failed send's is.
  const casesFailed = notice({
    tone: 'error',
    label: t.errorLabel,
    title: t.casesFailed,
    text: t.casesFailedText,
    lang: o.lang,
  })
  const statuses = HELP_CASE_STATUSES.map((s) =>
    tag(html`<span data-status="${s}">${t.status[s]}</span>`, HELP_STATUS_TONE[s]),
  )
  const templates = html`<template data-help-tpl="loading">${state({ kind: 'loading', title: t.loading })}</template><template data-help-tpl="empty">${state({ kind: 'empty', title: t.empty, text: t.emptyText })}</template><template data-help-tpl="failed">${casesFailed}</template><template data-help-tpl="list"><ul class="list help-cases-list" aria-labelledby="${ids.cases}"></ul></template><template data-help-tpl="row"><li><span class="grow"><span class="name"></span><span class="help-case-status"></span><span class="help-case-answer" data-asked-lead="${t.askedLead}" data-asked-open="${t.askedOpen}" hidden><span class="help-case-answer-label" data-question="${t.question}">${t.answer}</span><span data-help-answer></span></span></span></li></template><template data-help-tpl="statuses">${statuses}</template>`
  const data = raw(
    attrs({
      'data-help': true,
      'data-help-lang': o.lang,
      'data-help-locale': HELP_LOCALE[o.lang],
      'data-help-product': o.product,
      'data-help-org': o.org ?? '',
      'data-help-version': o.appVersion ?? '',
    }),
  )
  return html`<div class="help">${trigger}<dialog class="dialog help-panel" id="${id}" aria-labelledby="${ids.report}"${data}>${report}${sent}${cases}${templates}</dialog></div>`
}

/**
 * The help panel's script, as text (helpScript(nonce) writes the tag). It defines window.forspringHelp: configure(config)
 * sets the product's callbacks (HelpConfig) for every panel, or the one named by config.id; push is the same function, so a
 * product's script that runs first can queue its config with (window.forspringHelp = window.forspringHelp || []).push(...)
 * and this script takes it. browserLabel(userAgent, userAgentData) is the short label the panel sends. It listens on the
 * document, so a panel drawn later (React) works too. A click on the trigger fills the page (its address without query or
 * fragment), the time and the browser label into the panel and opens it as a modal: the rest of the page is inert, Escape
 * closes it, and focus goes back to the trigger. Send checks the text (its own words, not the browser's), makes the report's
 * submission_id once (a retry sends the same one), calls capture() only when the box is ticked, then submit(body, extra). An
 * ok:true result or no value is a success; a failure (an ok:false result or a throw) shows the server's note, what to do, keeps the text, and the button says "Prøv
 * igen". "Mine sager" shows loading, then the list, empty or failed with a retry. Nothing is posted by ui.
 */
export const HELP_SCRIPT = `(() => {
  const w = window;
  if (w.forspringHelp && typeof w.forspringHelp.configure === "function") return;
  const queued = Array.isArray(w.forspringHelp) ? w.forspringHelp : [];
  const configs = new Map();
  const fn = (f) => (typeof f === "function" ? f : undefined);
  const cfg = (d) => Object.assign({}, configs.get("*"), configs.get(d.id));
  const panels = () => document.querySelectorAll("dialog[data-help]");
  // The browser as a short label, "Chrome 131, macOS": never the User-Agent itself (the intake refuses one).
  const browserLabel = (ua, data) => {
    ua = String(ua || "");
    let name = "", major = "", os = "";
    const brands = data && Array.isArray(data.brands) ? data.brands.filter((b) => b && b.brand && !/not.?a.?brand/i.test(b.brand)) : [];
    const brand = brands.find((b) => !/^chromium$/i.test(b.brand)) || brands[0];
    if (brand) {
      name = String(brand.brand).replace(/^Google /, "").replace(/^Microsoft /, "");
      major = String(brand.version || "").split(".")[0];
    } else {
      const tests = [[/Edg(?:e|A|iOS)?\\/(\\d+)/, "Edge"], [/(?:OPR|Opera)\\/(\\d+)/, "Opera"], [/SamsungBrowser\\/(\\d+)/, "Samsung Internet"], [/(?:Firefox|FxiOS)\\/(\\d+)/, "Firefox"], [/(?:HeadlessChrome|Chrome|CriOS)\\/(\\d+)/, "Chrome"], [/Version\\/(\\d+)[^ ]* (?:Mobile\\/\\S+ )?Safari\\//, "Safari"]];
      for (const [re, n] of tests) {
        const m = re.exec(ua);
        if (m) { name = n; major = m[1]; break; }
      }
    }
    const platform = data && typeof data.platform === "string" ? data.platform : "";
    if (platform) os = platform === "macOS" || platform === "Windows" || platform === "Linux" || platform === "Android" ? platform : platform.replace(/^Chrome OS$/, "ChromeOS");
    else if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
    else if (/Android/.test(ua)) os = "Android";
    else if (/CrOS/.test(ua)) os = "ChromeOS";
    else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
    else if (/Windows/.test(ua)) os = "Windows";
    else if (/Linux/.test(ua)) os = "Linux";
    const label = [name ? name + (major ? " " + major : "") : "", os].filter(Boolean).join(", ");
    return label.replace(/mozilla\\//gi, "").replace(/[\\u0000-\\u001f\\u007f]/g, "").slice(0, 80);
  };
  const sync = (d) => {
    const c = cfg(d);
    const slot = d.querySelector("[data-help-shot]");
    const tpl = d.querySelector("template[data-help-shot-tpl]");
    if (slot && tpl) {
      if (!fn(c.capture)) slot.replaceChildren();
      else if (!slot.firstElementChild) slot.append(tpl.content.cloneNode(true));
      slot.hidden = !fn(c.capture);
    }
    d.querySelectorAll("[data-help-cases-open]").forEach((b) => { b.hidden = !fn(c.list); });
  };
  const api = {
    configure(c) {
      if (!c || typeof c !== "object") return;
      const key = typeof c.id === "string" && c.id ? c.id : "*";
      const next = Object.assign({}, configs.get(key));
      for (const k of ["submit", "list", "capture"]) if (k in c) next[k] = fn(c[k]);
      configs.set(key, next);
      panels().forEach(sync);
    },
    browserLabel,
  };
  api.push = api.configure;
  w.forspringHelp = api;
  queued.forEach((c) => api.configure(c));
  const tpl = (d, name) => d.querySelector('template[data-help-tpl="' + name + '"]').content.cloneNode(true);
  const show = (d, name) => {
    d.querySelectorAll("[data-help-view]").forEach((v) => { v.hidden = v.getAttribute("data-help-view") !== name; });
    const h = d.querySelector('[data-help-view="' + name + '"] h2');
    if (h) d.setAttribute("aria-labelledby", h.id);
    return h;
  };
  const page = () => location.origin + location.pathname;
  const fill = (d) => {
    const set = (k, v) => { const e = d.querySelector('[data-help-fill="' + k + '"]'); if (e) e.textContent = v; };
    set("url", page());
    // The time in the person's words ("7. dec. 2026 16.14"); the ISO instant rides along as the row's title.
    const now = new Date();
    const time = d.querySelector('[data-help-fill="time"]');
    if (time) {
      let words = now.toISOString();
      try { words = new Intl.DateTimeFormat(d.getAttribute("data-help-locale") || undefined, { dateStyle: "medium", timeStyle: "short" }).format(now); } catch (x) {}
      time.textContent = words;
      time.setAttribute("title", now.toISOString());
      time.setAttribute("data-help-time", now.toISOString());
    }
    set("browser", browserLabel(navigator.userAgent, navigator.userAgentData));
  };
  const shown = (d, k) => ((d.querySelector('[data-help-fill="' + k + '"]') || {}).textContent || "").trim();
  const uuid = () => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  };
  const safe = (href) => {
    const bare = String(href).replace(/[\\u0000-\\u0020\\u007f]/g, "");
    return !/^[a-z][a-z0-9+.-]*:/i.test(bare) || /^(https?|mailto):/i.test(bare) ? href : "#";
  };
  const report = (d) => {
    show(d, "report");
    const ta = d.querySelector("textarea");
    if (ta) ta.focus();
  };
  const tickets = new WeakMap();
  const cases = async (d) => {
    const box = d.querySelector("[data-help-cases]");
    const h = show(d, "cases");
    if (h) h.focus();
    if (!box) return;
    const retry = d.querySelector('[data-help-view="cases"] [data-help-cases-retry]');
    if (retry) retry.hidden = true;
    const ticket = (tickets.get(d) || 0) + 1;
    tickets.set(d, ticket);
    box.replaceChildren(tpl(d, "loading"));
    box.setAttribute("aria-busy", "true");
    let rows;
    try {
      const list = cfg(d).list;
      if (!list) throw new Error("forspringHelp: no list callback");
      rows = await list();
    } catch (x) {
      rows = null;
    }
    if (tickets.get(d) !== ticket) return;
    box.removeAttribute("aria-busy");
    if (rows === null || (rows !== undefined && !Array.isArray(rows))) {
      box.replaceChildren(tpl(d, "failed"));
      // the retry is the foot's primary, as a failed send's is; it takes the focus
      if (retry) {
        retry.hidden = false;
        if (d.open) retry.focus();
      }
      return;
    }
    if (!rows || rows.length === 0) return void box.replaceChildren(tpl(d, "empty"));
    const ul = tpl(d, "list");
    const into = ul.querySelector("ul");
    const words = tpl(d, "statuses");
    for (const r of rows) {
      const li = tpl(d, "row");
      const name = li.querySelector(".name");
      const title = String((r && r.title) || "");
      if (r && typeof r.href === "string" && r.href) {
        const a = document.createElement("a");
        a.href = safe(r.href);
        a.textContent = title;
        name.append(a);
      } else name.textContent = title;
      const status = String((r && r.status) || "received");
      const word = [...words.querySelectorAll("[data-status]")].find((s) => s.getAttribute("data-status") === status) || words.querySelector('[data-status="received"]');
      li.querySelector(".help-case-status").append(word.parentElement.cloneNode(true));
      const a = li.querySelector(".help-case-answer");
      const label = a.querySelector(".help-case-answer-label");
      const answer = r && typeof r.answer === "string" ? r.answer.trim() : "";
      // waiting for you: what support sent is a question to the person, and says so
      if (status === "waiting_for_you" && label) label.textContent = label.getAttribute("data-question");
      if (answer) {
        a.querySelector("[data-help-answer]").textContent = r.answer;
        a.hidden = false;
      } else if (status === "waiting_for_you") {
        // The intake sets waiting_for_you only once the question was sent, so this is a fallback: a fixed line, "open the
        // case" a link when the case has a page.
        const into = a.querySelector("[data-help-answer]");
        into.textContent = a.getAttribute("data-asked-lead") + " ";
        const open = a.getAttribute("data-asked-open");
        if (r && typeof r.href === "string" && r.href) {
          const link = document.createElement("a");
          link.href = safe(r.href);
          link.textContent = open;
          into.append(link);
        } else into.append(open);
        a.hidden = false;
      }
      into.append(li);
    }
    box.replaceChildren(ul);
  };
  document.addEventListener("click", (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el) return;
    const opener = el.closest("[data-help-open]");
    if (opener) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const d = document.getElementById(opener.getAttribute("data-help-open"));
      if (!(d instanceof HTMLDialogElement) || d.open || typeof d.showModal !== "function") return;
      e.preventDefault();
      sync(d);
      fill(d);
      unblock(d);
      show(d, "report");
      d.addEventListener("close", () => opener.focus(), { once: true });
      d.showModal();
      report(d);
      return;
    }
    const d = el.closest("dialog[data-help]");
    if (!d) return;
    if (el.closest("[data-help-close]")) d.close();
    else if (el.closest("[data-help-cases-open], [data-help-cases-retry]")) cases(d);
    else if (el.closest("[data-help-report-open]")) report(d);
  });
  // One submission_id per report: made at its first Send, sent again on every retry, dropped once it is received.
  const pending = new WeakMap();
  // A 429 takes Send away (the words say when to try again) and a 401 puts "Log ind" in its place, if the page gave one;
  // opening the panel again brings Send back, as "Prøv igen" while the report is still pending.
  const unblock = (d) => {
    const send = d.querySelector("[data-help-send]");
    if (!send || !send.hidden) return;
    send.hidden = false;
    const link = d.querySelector("[data-help-sign-in]");
    if (link) link.hidden = true;
    const box = d.querySelector("[data-help-error]");
    if (box) box.hidden = true;
  };
  const failure = (f, r) => {
    const box = f.querySelector("[data-help-error]");
    if (!box) return;
    const ok = r && typeof r === "object";
    const note = ok && typeof r.note === "string" ? r.note.trim() : "";
    const s = ok ? Number(r.retry_after_s) : NaN;
    const hint = ok && r.status === 401 ? box.getAttribute("data-sign-in") : ok && r.status === 429 && s > 0 ? box.getAttribute("data-wait").replace("{n}", String(Math.max(1, Math.ceil(s / 60)))) : "";
    const text = box.querySelector("[data-help-error-text]");
    if (text) text.textContent = [note, hint, box.getAttribute("data-kept")].filter(Boolean).join(" ");
    const send = f.querySelector("[data-help-send]");
    const link = f.querySelector("[data-help-sign-in]");
    const limited = ok && r.status === 429;
    const signedOut = ok && r.status === 401;
    const had = send && document.activeElement === send;
    if (send) send.hidden = limited || (signedOut && !!link);
    if (link) link.hidden = !(signedOut && !limited);
    // Send had the focus and is gone: the focus goes to what replaced it, "Log ind", or else "Luk".
    if (had && send.hidden) {
      const next = link && !link.hidden ? link : f.querySelector("[data-help-close]");
      if (next) next.focus();
    }
    // Put the alert back in the tree, so a screen reader announces it again on a second failure.
    const n = box.firstElementChild;
    box.hidden = false;
    if (n) box.replaceChildren(n);
  };
  document.addEventListener("submit", async (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement) || !f.matches("form[data-help-form]")) return;
    e.preventDefault();
    const d = f.closest("dialog[data-help]");
    if (!d || f.getAttribute("aria-busy") === "true") return;
    const ta = f.querySelector("textarea");
    const missing = f.querySelector("[data-help-text-error]");
    const text = ta.value.trim().slice(0, 4000);
    if (!text) {
      ta.setAttribute("aria-invalid", "true");
      if (missing) { missing.hidden = false; ta.setAttribute("aria-describedby", missing.id); }
      ta.focus();
      return;
    }
    ta.removeAttribute("aria-invalid");
    ta.removeAttribute("aria-describedby");
    if (missing) missing.hidden = true;
    const c = cfg(d);
    const send = f.querySelector("[data-help-send]");
    if (!pending.get(f)) pending.set(f, uuid());
    const body = { kind: "help", submission_id: pending.get(f), text, language: d.getAttribute("data-help-lang") || "en" };
    if (location.protocol === "https:") body.page_url = page();
    const version = (d.getAttribute("data-help-version") || "").trim().slice(0, 40);
    if (version) body.app_version = version;
    const browser = shown(d, "browser");
    if (browser) body.browser = browser;
    f.setAttribute("aria-busy", "true");
    if (send) send.textContent = send.getAttribute("data-sending");
    let r;
    try {
      if (!c.submit) throw new Error("forspringHelp: no submit callback; call forspringHelp.configure({ submit })");
      const extra = {};
      const box = f.querySelector('input[name="screenshot"]');
      if (box && box.checked && c.capture) extra.screenshot = await c.capture({ panel: d });
      r = await c.submit(body, extra);
    } catch (x) {
      r = null;
    }
    f.removeAttribute("aria-busy");
    // A plain resolve (no value) is a success, for a product that only throws on failure; null is a throw.
    if (r === undefined || (r && r.ok === true)) {
      pending.delete(f);
      f.reset();
      const failed = f.querySelector("[data-help-error]");
      if (failed) failed.hidden = true;
      if (send) send.textContent = send.getAttribute("data-send");
      const h = show(d, "sent");
      if (h && d.open) h.focus();
    } else {
      if (send) send.textContent = send.getAttribute("data-retry");
      failure(f, r);
    }
  });
})();`

/** HELP_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export const helpScript = (nonce?: string): Html => scriptTag(HELP_SCRIPT, nonce)

// --- Toast and tooltip (D-26) ----------------------------------------------------------------------

/** What a toast reports: done, a warning, a failure, or a fact. Not notice()'s Tone: a toast says
 *  danger, as tag() does, because it reports something that went wrong elsewhere, not a form's error. */
export type ToastTone = 'success' | 'warning' | 'danger' | 'info'

// The package's words, as the bar's and the confirm's are (D-17, D-23). The tone's word is read
// before the text, so a screen reader hears what kind of message it is, as an eye sees from the icon.
const TOAST: Record<
  Lang,
  { dismiss: string; region: string; undo: string; tone: Record<ToastTone, string> }
> = {
  da: {
    dismiss: 'Luk',
    region: 'Beskeder',
    undo: 'Fortryd',
    tone: { success: 'Udført', warning: 'Advarsel', danger: 'Fejl', info: 'Bemærk' },
  },
  en: {
    dismiss: 'Dismiss',
    region: 'Messages',
    undo: 'Undo',
    tone: { success: 'Done', warning: 'Warning', danger: 'Error', info: 'Note' },
  },
  es: {
    dismiss: 'Cerrar',
    region: 'Mensajes',
    undo: 'Deshacer',
    tone: { success: 'Listo', warning: 'Advertencia', danger: 'Error', info: 'Nota' },
  },
}

// A shape per tone as well as a colour, so the tone is never told by colour alone: a tick, a
// triangle, an octagon and an i.
const TOAST_ICON: Record<ToastTone, IconName> = {
  success: 'check',
  warning: 'alert-triangle',
  danger: 'alert-octagon',
  info: 'info',
}

export type ToastOptions = {
  lang: Lang
  /** Default "info". A danger toast is an alert, read out at once; the rest are polite status. */
  tone?: ToastTone
  /** What happened, in a sentence: "Ændringerne er gemt." */
  text: Content
  /** This page without the toast: its URL with the flash parameter dropped (/o/acme/sites, not
   *  /o/acme/sites?gemt=1), or the same URL when the flash was a one-time cookie. Dismiss is a link
   *  here, so it works with no script; toastScript() makes it instant. */
  dismissHref: string
  /** One thing to do about it, a link: "Fortryd", "Se fakturaen". A toast with one never hides itself. */
  action?: { label: Content; href: string }
  /** An undo (D-53): the toast says what happened and offers Undo as a POST form to the product's
   *  undo URL (`fields` are its hidden inputs, the CSRF token). With toastScript() a bar and "8 s"
   *  show the time left, hover or focus pauses it, Escape dismisses, and when it runs out the toast
   *  goes. The script also sends a cancelable `ui:undo` event on the toast before the POST: a
   *  product that calls preventDefault() on it does the undo itself. Without script the toast stays
   *  until dismissed, and the product decides how long the undo URL is good. Instead of `action`. */
  undo?: { action: string; fields?: Record<string, string>; label?: Content; seconds?: number }
  /** Unique on the page. Default "toast"; give each one in a toastRegion() its own. */
  id?: string
}

/**
 * The message after a POST and its 303 (D-26): "Ændringerne er gemt." It floats at the bottom of the
 * window, with the tone's icon and, for a screen reader, its word, and a Dismiss link to this page
 * without it. Draw it early in the page (at the start of main), so a screen reader reaching the page
 * meets it first: a live region on a page that has just loaded is read in order, not announced.
 *
 * Not notice(): a notice is part of the page and stays as long as what it says is true (a form's
 * errors, a trial running out); a toast reports what the last request did and goes.
 */
export function toast(o: ToastOptions): Html {
  const t = TOAST[o.lang]
  const tone = o.tone ?? 'info'
  const id = o.id ?? 'toast'
  const textId = `${id}-text`
  if (o.undo && o.action) throw new Error('toast: give an undo or an action, not both')
  // Only a success or a fact with nothing to do may hide itself, and only through toastScript().
  const autohide = (tone === 'success' || tone === 'info') && !o.action && !o.undo
  const seconds = o.undo ? Math.max(1, Math.round(o.undo.seconds ?? 10)) : undefined
  const a = raw(
    attrs({
      class: `toast toast-${tone}`,
      id,
      role: tone === 'danger' ? 'alert' : 'status',
      'aria-live': tone === 'danger' ? undefined : 'polite',
      'data-toast-autohide': autohide ? 'true' : undefined,
      'data-toast-undo': seconds,
    }),
  )
  const undo = o.undo
    ? html`<form class="toast-undo-form" method="post" action="${safeHref(o.undo.action)}">${hidden(o.undo.fields)}<button type="submit"${bt({ variant: 'ghost', small: true }, 'ghost small')} aria-describedby="${textId}">${o.undo.label ?? t.undo}</button></form>`
    : ''
  const action = o.action
    ? html`<a${bt({ variant: 'ghost', small: true }, 'button ghost small')} href="${safeHref(o.action.href)}" aria-describedby="${textId}">${o.action.label}</a>`
    : undo
  return html`<div${a}>${icon(TOAST_ICON[tone])}<p class="toast-text" id="${textId}"><span class="visually-hidden">${t.tone[tone]}: </span>${o.text}</p><span class="toast-actions">${action}<a${bt({ variant: 'ghost', small: true, iconOnly: true, keep: ['toast-dismiss'] }, 'button ghost small icon-only toast-dismiss')} href="${safeHref(o.dismissHref)}" data-toast-dismiss="${id}" aria-describedby="${textId}">${icon('x')}<span class="visually-hidden">${t.dismiss}</span></a></span></div>`
}

/** Several toasts stacked at the bottom of the window, newest last, in a region named "Beskeder" /
 *  "Messages" that a screen reader can jump to. */
export function toastRegion(o: { lang: Lang; toasts: Content; label?: string }): Html {
  return html`<section class="toast-region" aria-label="${o.label ?? TOAST[o.lang].region}">${o.toasts}</section>`
}

/**
 * The toasts' optional script, as text (toastScript(nonce) writes the tag). Dismiss removes the toast
 * where it is and puts its link's URL in the address bar (history.replaceState), so a reload does
 * not bring it back; a modified click is left to the link. A success or info toast with no action
 * hides itself after 8 seconds, waiting while the pointer or focus is on it. A danger or warning
 * toast never does, whatever its markup says: a failure stays until a person has read it. Under
 * prefers-reduced-motion nothing hides by itself, and Dismiss still works.
 */
export const TOAST_SCRIPT = `(() => {
  const gone = (t, href) => {
    const region = t.parentElement;
    t.remove();
    if (region && region.classList.contains("toast-region") && !region.querySelector(".toast")) region.remove();
    if (href) try { history.replaceState(history.state, "", href); } catch {}
  };
  document.addEventListener("click", (e) => {
    const a = e.target instanceof Element ? e.target.closest("[data-toast-dismiss]") : null;
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const t = a.closest(".toast");
    if (!t) return;
    e.preventDefault();
    gone(t, a.getAttribute("href"));
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const undoable = () => [...document.querySelectorAll(".toast[data-toast-undo]")].filter((t) => t.getAttribute("data-toast-undo"));
  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (!(f instanceof Element) || !f.matches("form.toast-undo-form")) return;
    const t = f.closest(".toast");
    if (!t) return;
    if (!t.dispatchEvent(new CustomEvent("ui:undo", { bubbles: true, cancelable: true, detail: { form: f } }))) {
      e.preventDefault();
      gone(t, t.querySelector("[data-toast-dismiss]")?.getAttribute("href"));
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
    const all = undoable();
    const active = document.activeElement;
    const t = all.find((x) => x.contains(active)) || (!active || active === document.body ? all[all.length - 1] : null);
    if (t) gone(t, t.querySelector("[data-toast-dismiss]")?.getAttribute("href"));
  });
  for (const t of undoable()) {
    const total = Number(t.getAttribute("data-toast-undo")) * 1000;
    if (!(total > 0)) continue;
    const bar = document.createElement("progress");
    bar.className = "toast-time-bar";
    bar.max = total;
    const text = document.createElement("span");
    text.className = "toast-time-text";
    const box = document.createElement("span");
    box.className = "toast-time";
    box.setAttribute("aria-hidden", "true");
    box.append(bar, text);
    t.append(box);
    let left = total, last = Date.now();
    const paint = () => {
      bar.value = left;
      text.textContent = Math.ceil(left / 1000) + " s";
    };
    paint();
    const timer = setInterval(() => {
      const now = Date.now();
      const paused = t.matches(":hover, :focus-within");
      t.toggleAttribute("data-paused", paused);
      if (!paused) left -= now - last;
      last = now;
      if (!t.isConnected) return clearInterval(timer);
      if (left <= 0) {
        clearInterval(timer);
        return gone(t, t.querySelector("[data-toast-dismiss]")?.getAttribute("href"));
      }
      paint();
    }, reduce ? 1000 : 100);
  }
  if (reduce) return;
  for (const t of document.querySelectorAll(".toast[data-toast-autohide]")) {
    if (t.classList.contains("toast-danger") || t.classList.contains("toast-warning") || t.getAttribute("role") === "alert") continue;
    let timer = 0;
    const start = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (t.matches(":hover, :focus-within")) return;
        gone(t, t.querySelector("[data-toast-dismiss]")?.getAttribute("href"));
      }, 8000);
    };
    const wait = () => clearTimeout(timer);
    t.addEventListener("pointerenter", wait);
    t.addEventListener("focusin", wait);
    t.addEventListener("pointerleave", start);
    t.addEventListener("focusout", start);
    start();
  }
})();`

/** TOAST_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export function toastScript(nonce?: string): Html {
  return html`<script${raw(nonce ? ` nonce="${nonce.replace(/[^A-Za-z0-9+/=_-]/g, '')}"` : '')}>${raw(TOAST_SCRIPT)}</script>`
}

export type TooltipOptions = {
  /** The tooltip's id, unique on the page: the trigger opens it and is described by it. */
  id: string
  /** What the person presses, inside a button: icon("help-circle"), or a word. */
  trigger: Content
  /** The trigger's accessible name, when the trigger is an icon: "Mere om CVR-nummer". */
  label?: string
  /** A sentence or two, plain text and inline markup. */
  text: Content
}

/**
 * A short explanation beside something (D-26): a button and a native popover. Pressing the button,
 * or tapping it, shows the text (popovertarget, popovertargetaction="show"); a press elsewhere or
 * Escape hides it, all with no script. Where the browser has interest invokers (interestfor,
 * Chromium only), pointing at it or focusing it shows it too, and the browser lets Escape hide that.
 * The trigger is described by the text (aria-describedby), which is in the DOM throughout, so a
 * screen reader reads it with the button even closed.
 *
 * A tooltip never holds the only copy of something a person needs to act: what a field needs is its
 * hint, and what a button does is its label. A tooltip is for the curious, so it is fine to miss it.
 */
export function tooltip(o: TooltipOptions): Html {
  const trigger = raw(
    attrs({
      type: 'button',
      class: 'tooltip-trigger',
      popovertarget: o.id,
      popovertargetaction: 'show',
      interestfor: o.id,
      'aria-describedby': o.id,
      'aria-label': o.label,
    }),
  )
  return html`<span class="tooltip-wrap"><button${trigger}>${o.trigger}</button><span class="tooltip" id="${o.id}" popover="auto" role="tooltip">${o.text}</span></span>`
}

// --- Agent approval, diff and "why it did that" (D-24) ---------------------------------------------

// The same words as Spring's approval cards in Slack (apps/harness/src/approval-message.ts): "Asked by
// <person> via Spring", "Why", "Expires", "What it does", "Approved by", "Rejected by", "Nothing
// changes", so a request reads the same on a web page and in a channel. They are the package's, as the
// bar's and the confirm's are (D-17, D-23): every product asks for approval the same way.
type AgentText = {
  waiting: string
  askedBy: string
  via: (who: Html, agent: string) => Html
  expires: string
  why: string
  follows: string
  changes: string
  nothing: string
  more: (k: number) => string
  effects: string
  approve: string
  edit: string
  reject: string
  draft: string
  outcome: Record<ApprovalOutcome['status'], string>
  by: string
  field: string
  before: string
  after: string
  none: string
  added: string
  removed: string
  explain: (agent: string) => string
  basedOn: string
  details: string
  undo: string
}

const AGENT: Record<Lang, AgentText> = {
  da: {
    waiting: 'Venter på godkendelse',
    askedBy: 'Anmodet af',
    via: (who, agent) => html`${who} via ${agent}`,
    expires: 'Udløber',
    why: 'Hvorfor',
    follows: 'Følger',
    changes: 'Hvad ændres',
    nothing: 'Intet ændres.',
    more: (k) => `+${k} flere`,
    effects: 'Hvad det gør',
    approve: 'Godkend',
    edit: 'Ret først',
    reject: 'Afvis',
    draft: 'Se udkastet',
    outcome: { approved: 'Godkendt', rejected: 'Afvist', expired: 'Udløbet' },
    by: 'af',
    field: 'Felt',
    before: 'Før',
    after: 'Efter',
    none: 'Ingen',
    added: 'Tilføjet:',
    removed: 'Fjernet:',
    explain: (agent) => `Hvorfor ${agent} gjorde det`,
    basedOn: 'Ud fra',
    details: 'Tekniske detaljer',
    undo: 'Fortryd',
  },
  en: {
    waiting: 'Waiting for approval',
    askedBy: 'Asked by',
    via: (who, agent) => html`${who} via ${agent}`,
    expires: 'Expires',
    why: 'Why',
    follows: 'Follows',
    changes: 'What changes',
    nothing: 'Nothing changes.',
    more: (k) => `+${k} more`,
    effects: 'What it does',
    approve: 'Approve',
    edit: 'Edit first',
    reject: 'Reject',
    draft: 'See the draft',
    outcome: { approved: 'Approved', rejected: 'Rejected', expired: 'Expired' },
    by: 'by',
    field: 'Field',
    before: 'Before',
    after: 'After',
    none: 'None',
    added: 'Added:',
    removed: 'Removed:',
    explain: (agent) => `Why ${agent} did this`,
    basedOn: 'Based on',
    details: 'Technical details',
    undo: 'Undo',
  },
  es: {
    waiting: 'Esperando aprobación',
    askedBy: 'Solicitado por',
    via: (who, agent) => html`${who} vía ${agent}`,
    expires: 'Vence',
    why: 'Por qué',
    follows: 'Sigue',
    changes: 'Qué cambia',
    nothing: 'No cambia nada.',
    more: (k) => `+${k} más`,
    effects: 'Qué hace',
    approve: 'Aprobar',
    edit: 'Editar primero',
    reject: 'Rechazar',
    draft: 'Ver el borrador',
    outcome: { approved: 'Aprobado', rejected: 'Rechazado', expired: 'Vencido' },
    by: 'por',
    field: 'Campo',
    before: 'Antes',
    after: 'Después',
    none: 'Ninguno',
    added: 'Agregado:',
    removed: 'Eliminado:',
    explain: (agent) => `Por qué ${agent} hizo esto`,
    // The customer's reviewer chose "Basado en" over the sheet's "Con base en"; it starts the meta line, so capital B.
    basedOn: 'Basado en',
    details: 'Detalles técnicos',
    undo: 'Deshacer',
  },
}

const LOCALE: Record<Lang, string> = { da: 'da-DK', en: 'en-GB', es: 'es-MX' }

/** A moment: a Date, written in the page's language in Copenhagen's time (as the standard pages
 *  write one), a Date with the caller's own words for it ("om 2 timer"), or words alone. */
export type When = Date | string | { at: Date; label: Content }

function when(w: When, lang: Lang, time: 'full' | 'time' = 'full'): Html {
  if (typeof w === 'string') return html`${w}`
  const at = w instanceof Date ? w : w.at
  const label =
    w instanceof Date
      ? new Intl.DateTimeFormat(LOCALE[lang], {
          ...(time === 'full' ? { dateStyle: 'medium' } : {}),
          timeStyle: 'short',
          timeZone: 'Europe/Copenhagen',
        }).format(at)
      : w.label
  return html`<time datetime="${at.toISOString()}">${label}</time>`
}

const hidden = (fields: Record<string, string> = {}) =>
  Object.entries(fields).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}">`,
  )

/** "A, B og C", with the page's word for and. */
const joinAnd = (items: Content[], and: string) =>
  html`${items.map((l, i) => html`${i === 0 ? '' : i === items.length - 1 ? ` ${and} ` : ', '}${l}`)}`

const followsLinks = (links: Link[], t: AgentText, lang: Lang) =>
  links.length
    ? html`<span class="agent-follows">${t.follows} ${joinAnd(
        links.map((l) => html`<a href="${safeHref(l.href)}">${l.label}</a>`),
        CONFIRM[lang].and,
      )}</span>`
    : ''

/** A decision that has been made: it replaces the buttons on every copy of the request (Spring's
 *  D-52: one decision closes them all), so nobody approves something already rejected. */
export type ApprovalOutcome = {
  status: 'approved' | 'rejected' | 'expired'
  /** Who decided: "Petra Example". Not for an expired request. */
  by?: Content
  at?: When
  /** What follows from it, in Spring's words: "Påmindelserne er sendt." */
  note?: Content
  /** The line's words in place of the status word, for the state it put something in: "Live nu" (D-148). `by` and `at` follow. */
  label?: Content
  /** An approved request that can still be taken back: "Fortryd" / "Undo" after the line, a ghost small button in a POST form
   *  with your hidden fields (the CSRF token, the request), so it works with no script (D-148). The server checks that the undo
   *  window is still open. Drawn for `approved` only. `until` is that window in the page's words, drawn under the line ("Fortryd
   *  kan bruges i op til 7 dage"): the kit computes no window. */
  undo?: { label?: Content; action: string; fields?: Record<string, string>; until?: Content }
}

/** One short fact about what approving does. A warning ("Kan ikke fortrydes") takes a triangle and
 *  a danger a diamond, in the status colour, beside words that say it. */
export type ApprovalEffect = { text: Content; tone?: 'warning' | 'danger' }

/** One group of what an approval changes (D-148): "Nyt", "Ændret", one item per change. `line` is the whole sentence, and it
 *  already names the thing ("Nyt felt på Aftale: Forventet lukket (dato)."), so it is drawn alone; `name` ("Aftale") is only the
 *  caller's key for grouping and sorting and is never drawn. The group's count is its number of items, or `total` when only the
 *  first few are passed ("+k flere" links to `moreHref`); the kit never reads a count out of a sentence. */
export type ApprovalChangeGroup = {
  label: Content
  items: { name?: string; line: Content }[]
  total?: number
  moreHref?: string
}

/** What an approval changes: the simple case, one flat list (`items`), or the changes in groups with a count each (`groups`). */
export type ApprovalChanges =
  | { items: Content[]; total?: number; show?: number; moreHref?: string }
  | { groups: ApprovalChangeGroup[] }

export type ApprovalOptions = {
  lang: Lang
  /** The section's id, unique on the page; the title's id derives from it. */
  id: string
  /** The agent asking: "Spring". */
  agent: string
  /** The person it acts for: "Maria (Økonomi)", shown as "Maria (Økonomi) via Spring". */
  onBehalfOf?: Content
  /** What it wants to do, the section's heading: "Spring vil sende 14 betalingspåmindelser". */
  title: Content
  /** A sentence under the title: what it prepared and what it waits for. */
  summary?: Content
  /** The title's heading level: 2 by default, 3 inside a section that has its own h2. */
  headingLevel?: 2 | 3
  /** When the request lapses. Hidden once it is decided. */
  expires?: When
  /** The reason, and the rule or skill it follows, linked: "Følger skillen Rykker for forfaldne
   *  fakturaer, trin 3". */
  why?: { text: Content; links?: Link[] }
  /** What it changes, one item each: an item is one Content, or an array of parts written with " · "
   *  between them (["Acme Nord ApS #2041", "33 dage", "12.400 kr."]). The first `show` (3) are drawn,
   *  then "+k flere", where k is `total` (default: the items' count) less those drawn, linked to
   *  `moreHref`. So a caller can pass only the first few of a long list. That flat list is the simple case; `{ groups }` draws
   *  one box per kind of change with its count ("Nyt 3", "Ændret 2"), one line per change, and leaves an empty group out (D-148). */
  changes: ApprovalChanges
  /** What approving costs or touches: "Sender 14 mails fra finance@", "Kan ikke fortrydes". */
  effects?: ApprovalEffect[]
  /** POST forms, each with its hidden fields (the CSRF token and the request's id), as confirmDestructive's. */
  approve: { label?: Content; action: string; fields?: Record<string, string> }
  /** A link to change the request before deciding. */
  edit?: { label?: Content; href: string }
  reject?: { label?: Content; action: string; fields?: Record<string, string> }
  /** "Se udkastet": the thing itself (the mails, the page) as it would go out. */
  draftHref?: string
  /** An explain() trail, drawn after the facts. */
  explain?: Content
  /** The technical ids (the proposal's, the change set's), folded in a closed details under "Tekniske detaljer" / "Technical
   *  details" after the facts and the trail, so the heading and the summary say it in plain words and the ids are there for
   *  whoever asks (D-148). Each value is drawn as code. No items: nothing is drawn. */
  details?: { label?: Content; items: { label: Content; value: Content }[] }
  /** Decided already: the outcome line replaces the buttons and the expiry. */
  outcome?: ApprovalOutcome
}

const OUTCOME_SIGNAL: Record<ApprovalOutcome['status'], Signal> = {
  approved: 'ok',
  rejected: 'off',
  expired: 'warn',
}

/**
 * An agent's request for approval, as a section a person can decide on: who asks and for whom, what
 * it wants to do, why (and the rule it follows), what changes, what approving does, when it lapses,
 * and the decision as POST forms. The facts are a description list, one row per fact, in the order
 * and words of Spring's Slack card, so the web and the channel say the same thing.
 *
 * Approve and reject post to the product, which checks the CSRF token, that the person may decide,
 * and that nobody decided first, before it acts: a page can be old, and a request can come from
 * anywhere. Once decided, every copy draws `outcome` in place of the buttons.
 */
export function approval(o: ApprovalOptions): Html {
  const t = AGENT[o.lang]
  const titleId = `${o.id}-title`
  const h = o.headingLevel ?? 2
  const fact = (label: string, value: Content) =>
    html`<div><dt>${label}</dt><dd>${value}</dd></div>`

  const moreItem = (k: number, href?: string) =>
    k
      ? html`<li class="approval-more">${href ? html`<a href="${safeHref(href)}">${t.more(k)}</a>` : t.more(k)}</li>`
      : ''
  let changes: Html
  if ('groups' in o.changes) {
    const groups = o.changes.groups.filter((g) => g.items.length || (g.total ?? 0) > 0)
    const group = (g: ApprovalChangeGroup, i: number) => {
      const id = `${o.id}-changes-${i}`
      const total = Math.max(g.items.length, g.total ?? g.items.length)
      const rows = g.items.map((c) => html`<li>${c.line}</li>`)
      return html`<div class="approval-group"><p class="approval-group-label" id="${id}">${g.label} <span class="approval-group-count">${count(total, o.lang)}</span></p><ul class="approval-changes" aria-labelledby="${id}">${rows}${moreItem(total - g.items.length, g.moreHref)}</ul></div>`
    }
    changes = groups.length
      ? html`<div class="approval-groups">${groups.map(group)}</div>`
      : html`<p>${t.nothing}</p>`
  } else {
    const show = Math.max(0, o.changes.show ?? 3)
    const drawn = o.changes.items.slice(0, show)
    const more = Math.max(0, (o.changes.total ?? o.changes.items.length) - drawn.length)
    const item = (c: Content) =>
      Array.isArray(c)
        ? html`<span class="approval-item-name">${c[0]}</span>${c.slice(1).map((p) => html` · ${p}`)}`
        : c
    changes =
      drawn.length || more
        ? html`<ul class="approval-changes">${drawn.map((c) => html`<li>${item(c)}</li>`)}${moreItem(more, o.changes.moreHref)}</ul>`
        : html`<p>${t.nothing}</p>`
  }

  const effects = o.effects?.length
    ? html`<ul class="approval-effects">${o.effects.map((e) => html`<li${raw(attrs({ class: e.tone }))}>${e.tone ? html`<strong>${e.text}</strong>` : e.text}</li>`)}</ul>`
    : ''

  const facts = html`<dl class="approval-facts">${fact(t.askedBy, o.onBehalfOf ? t.via(html`${o.onBehalfOf}`, o.agent) : o.agent)}${o.expires && !o.outcome ? fact(t.expires, when(o.expires, o.lang)) : ''}${
    o.why
      ? fact(
          t.why,
          html`${o.why.text}${o.why.links?.length ? ' ' : ''}${followsLinks(o.why.links ?? [], t, o.lang)}`,
        )
      : ''
  }${fact(t.changes, changes)}${effects ? fact(t.effects, effects) : ''}</dl>`

  // The buttons name the request for a screen reader through the title, so three "Godkend" on one
  // page are told apart.
  const described = raw(` aria-describedby="${esc(titleId)}"`)
  const actions = o.outcome
    ? outcomeLine(o.outcome, t, o.lang, titleId)
    : html`<div class="approval-actions"><form method="post" action="${safeHref(o.approve.action)}">${hidden(o.approve.fields)}<button type="submit"${bt({})}${described}>${o.approve.label ?? t.approve}</button></form>${
        o.edit
          ? html`<a${bt({ variant: 'ghost' }, 'button ghost')} href="${safeHref(o.edit.href)}"${described}>${o.edit.label ?? t.edit}</a>`
          : ''
      }${o.reject ? html`<form method="post" action="${safeHref(o.reject.action)}">${hidden(o.reject.fields)}<button type="submit"${bt({ variant: 'ghost' }, 'ghost')}${described}>${o.reject.label ?? t.reject}</button></form>` : ''}${
        o.draftHref ? html`<a class="go" href="${safeHref(o.draftHref)}">${t.draft}</a>` : ''
      }</div>`

  const kicker = html`<p class="approval-kicker"><span class="approval-agent">${o.agent}</span>${o.outcome ? '' : html` · ${t.waiting}`}</p>`
  const title = raw(`<h${h} class="approval-title" id="${esc(titleId)}">${render(o.title)}</h${h}>`)
  const details = o.details?.items.length
    ? html`<details class="approval-details"><summary>${o.details.label ?? t.details}</summary><dl class="approval-details-list">${o.details.items.map((d) => html`<div><dt>${d.label}</dt><dd><code>${d.value}</code></dd></div>`)}</dl></details>`
    : ''
  return html`<section class="approval" id="${o.id}" aria-labelledby="${titleId}">${kicker}${title}${o.summary ? html`<p class="approval-summary">${o.summary}</p>` : ''}${facts}${o.explain}${details}${actions}</section>`
}

function outcomeLine(out: ApprovalOutcome, t: AgentText, lang: Lang, titleId: string): Html {
  const by = out.by && out.status !== 'expired' ? html` ${t.by} ${out.by}` : ''
  const at = out.at ? html`${by ? ' ·' : ''} ${when(out.at, lang)}` : ''
  // One span for the words: the signal is a flex row, and loose text and <time> would each be an
  // item with the row's gap between them.
  const line = html`<p>${signal(html`<span>${out.label ?? t.outcome[out.status]}${by}${at}</span>`, OUTCOME_SIGNAL[out.status])}</p>`
  const undo =
    out.undo && out.status === 'approved'
      ? html`<form method="post" action="${safeHref(out.undo.action)}">${hidden(out.undo.fields)}${button({ label: out.undo.label ?? t.undo, variant: 'ghost', small: true, describedBy: titleId })}</form>`
      : ''
  const until =
    undo && out.undo?.until ? html`<p class="approval-undo-until">${out.undo.until}</p>` : ''
  return html`<div class="approval-outcome">${undo ? html`<div class="approval-outcome-line">${line}${undo}</div>` : line}${until}${out.note ? html`<p>${out.note}</p>` : ''}</div>`
}

/** A field that changes: its name and its value before and after. A missing value is "Ingen". */
export type DiffField = { label: Content; before?: Content; after?: Content }
/** A line of text, as the caller split it: unchanged context, added or removed. */
export type DiffLine = { kind: 'same' | 'added' | 'removed'; text: Content }

export type DiffOptions = {
  lang: Lang
  /** What changes, a caption above it and the table's accessible name: "Kanalens brief". */
  label?: string
  /** Changed fields, drawn as a table of field, before and after. */
  fields?: DiffField[]
  /** Changed text, line by line. */
  lines?: DiffLine[]
}

/**
 * A change to fields or text, as the caller computed it: no diffing here, so the server decides what
 * changed and the page only shows it. Fields are a table with "Før" and "Efter" as its columns; lines
 * carry a sign (+, −) and, for a screen reader, the words "Tilføjet:" and "Fjernet:", so added and
 * removed are never told apart by colour alone. Pass only what differs, as Spring's channel card
 * does: a whole text twice makes the reader find the change by eye.
 */
export function diff(o: DiffOptions): Html {
  const t = AGENT[o.lang]
  const label = o.label ?? t.changes
  const value = (v: Content) =>
    v === undefined || v === null || v === false || v === ''
      ? html`<span class="diff-none">${t.none}</span>`
      : v
  const fields = o.fields?.length
    ? table({
        label,
        columns: [{ label: t.field }, { label: t.before }, { label: t.after }],
        rows: o.fields.map((f) => [
          html`<span class="diff-field">${f.label}</span>`,
          value(f.before),
          value(f.after),
        ]),
      })
    : ''
  const line = (l: DiffLine) => {
    if (l.kind === 'same')
      return html`<li class="diff-line"><span class="diff-sign" aria-hidden="true"></span><span class="diff-text">${l.text}</span></li>`
    const added = l.kind === 'added'
    const tagName = added ? 'ins' : 'del'
    return html`<li class="${`diff-line ${l.kind}`}"><span class="diff-sign" data-mono aria-hidden="true">${added ? '+' : '−'}</span>${raw(`<${tagName} class="diff-text">`)}<span class="visually-hidden">${added ? t.added : t.removed} </span>${l.text}${raw(`</${tagName}>`)}</li>`
  }
  const lines = o.lines?.length ? html`<ul class="diff-lines">${o.lines.map(line)}</ul>` : ''
  return html`<figure class="diff">${o.label ? html`<figcaption class="diff-label">${o.label}</figcaption>` : ''}${fields}${lines}</figure>`
}

/** One step the agent took: what it did, what it read or used (linked when it can be opened), and when. */
export type ExplainStep = { text: Content; used?: { label: Content; href?: string }; at?: When }

export type ExplainOptions = {
  lang: Lang
  /** The agent: "Spring", in the summary "Hvorfor Spring gjorde det". */
  agent: string
  steps: ExplainStep[]
  /** The rule or skill it followed, linked. */
  follows?: Link[]
}

/**
 * "Hvorfor Spring gjorde det": the trail of steps behind something an agent did or asks to do, as an
 * ordered list in a details element, closed so it costs the page one line until someone asks. A
 * Date on a step is written as a time of day: a trail is minutes long.
 */
export function explain(o: ExplainOptions): Html {
  const t = AGENT[o.lang]
  const step = (s: ExplainStep) => {
    const used = s.used
      ? html`${t.basedOn} ${s.used.href ? html`<a href="${safeHref(s.used.href)}">${s.used.label}</a>` : s.used.label}`
      : ''
    const at = s.at ? when(s.at, o.lang, 'time') : ''
    const meta =
      used || at
        ? html`<span class="explain-meta">${used}${used && at ? ' · ' : ''}${at}</span>`
        : ''
    return html`<li><span class="explain-text">${s.text}</span>${meta}</li>`
  }
  const follows = o.follows?.length
    ? html`<p class="explain-follows">${followsLinks(o.follows, t, o.lang)}</p>`
    : ''
  return html`<details class="explain"><summary>${t.explain(o.agent)}</summary><div class="explain-body"><ol class="explain-steps">${o.steps.map(step)}</ol>${follows}</div></details>`
}

/** The divider between two ways in: "eller". */
export const orDivider = (text: Content): Html => html`<p class="or"><span>${text}</span></p>`

const GOOGLE_G = `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`

/** Google's button (google-button.css), as a submit button for the caller's form. */
export function googleButton(label: Content): Html {
  return html`<button class="gsi" type="submit">${raw(GOOGLE_G)}<span>${label}</span></button>`
}

// --- Micro-interactions (D-53) ---------------------------------------------------------------------
// Seven small behaviours at component level, so every product gets them from the package. Each is
// markup that works with no script (a server-drawn state, a form, a link) plus, where it needs one,
// a script in the package's usual shape: a *_SCRIPT text and *Script(nonce) writing the tag. Every
// script listens on the document, so markup React draws later works too.

const scriptTag = (text: string, nonce?: string): Html =>
  html`<script${raw(nonce ? ` nonce="${nonce.replace(/[^A-Za-z0-9+/=_-]/g, '')}"` : '')}>${raw(text)}</script>`

/**
 * 1. Working, then a tick (button({ progress })). A submit button says it is working (a spinner and
 * the product's word, aria-busy, still focusable, a second press ignored) and then that it is done
 * (a tick and the word) for two seconds, then goes back to its label. The words are announced once,
 * through the button's own status region, never through the button. The script sets "working" on
 * submit; the product sends `ui:button-done` (or `ui:button-working`, `ui:button-reset`) as a
 * bubbling event on the button or its form when it knows. A page restored from the back-forward cache
 * resets every busy button. Without the script the server draws the state (`progress.state`).
 */
// Written in src/scripts/button.ts (typed against the DOM) and compiled by pnpm build (tick u7l).
export { BUTTON_SCRIPT }

/** BUTTON_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export const buttonScript = (nonce?: string): Html => scriptTag(BUTTON_SCRIPT, nonce)

// multiCombobox()'s script (D-154): written in src/scripts/multi-combobox.ts, compiled by pnpm build like BUTTON_SCRIPT.
export { MULTI_COMBOBOX_SCRIPT }

/** MULTI_COMBOBOX_SCRIPT in a <script> tag, with the page's CSP nonce when it has one: once per page with a multiCombobox(). */
export const multiComboboxScript = (nonce?: string): Html => scriptTag(MULTI_COMBOBOX_SCRIPT, nonce)

// --- Spring's chat for a server-drawn page (D-272) --------------------------------------------------

/** One message in springChat(): the same shape as the React SpringChatPanel's ChatMessage, with Content for nodes. */
export type SpringChatMessage = {
  /** Unique in the chat; the item's id is `<chat id>-m-<id>`. */
  id: string
  from: 'you' | 'spring'
  /** What was said; text is escaped as everywhere. */
  text: Content
  /** When, in the page's words ("3 h ago"), or a When. */
  at?: When
  /** One quiet line under the text ("Version 14 to 15"). */
  note?: Content
  /** Under the text: a card of changed files, a link. */
  extra?: Content
  /** The message asks for a yes or no: approval() drawn under it, in the log. */
  approval?: ApprovalOptions
}

export type SpringChatOptions = {
  lang: Lang
  /** The section's id, unique on the page; the title's, the log's and the composer's ids derive from it. */
  id: string
  /** The heading; the kit's words ("Write with Spring") when left out. */
  title?: Content
  /** The heading level of the title; 2 by default. */
  level?: 2 | 3 | 4
  messages: SpringChatMessage[]
  /** The composer is a POST form to here, the text in the field `message`, with your hidden fields (the CSRF token). */
  send: { action: string; fields?: Record<string, string> }
  /** Spring is working on the last message: a line in the log, Send is busy, Enter does not send. */
  pending?: boolean
  /** Something went wrong: the words, an alert under the composer. */
  error?: Content
  /** The error's Try again, a POST form with your hidden fields. Leave it out when trying again is not safe. */
  retry?: { action: string; fields?: Record<string, string> }
  maxLength?: number
  /** The markup system for this call: 'barecn' draws the field, Send and the alert with barecn's classes (`.textarea`, `.btn`,
   *  `.alert`); the chat's own parts are the `.spring-chat-*` classes in both. Unset, setUi()'s default. */
  ui?: UiMode
}

// The parts carry shadcn's data-slot names (message-scroller-*, message, bubble, marker), so a page reads as SpringChatPanel does.
function springChatItem(o: SpringChatOptions, m: SpringChatMessage): Html {
  const w = SPRING_CHAT[o.lang]
  const you = m.from === 'you'
  const align = you ? 'end' : 'start'
  const variant = you ? 'muted' : 'ghost'
  return html`<li class="spring-chat-item" data-slot="message-scroller-item" data-from="${m.from}" data-align="${align}" id="${`${o.id}-m-${m.id}`}"><p class="spring-chat-header" data-slot="message-header"><span class="spring-chat-sender">${you ? w.you : SPRING_NAME}</span>${m.at ? html`<span>${when(m.at, o.lang)}</span>` : ''}</p><div class="spring-chat-message" data-slot="message" data-align="${align}"><div class="spring-chat-content" data-slot="message-content"><div class="spring-chat-bubble" data-slot="bubble" data-variant="${variant}" data-align="${align}"><div class="spring-chat-bubble-content" data-slot="bubble-content">${m.text}</div></div>${m.note ? html`<p class="spring-chat-footer" data-slot="message-footer">${m.note}</p>` : ''}${m.extra ?? ''}${m.approval ? approval(m.approval) : ''}</div></div></li>`
}

/**
 * Spring's chat for a server-drawn page (D-272): the twin of the React SpringChatPanel with no React. A live log (`role="log"`,
 * aria-live polite, a named scroll region reached by keyboard, an ol of messages), yours in a muted bubble at the end and
 * Spring's across the row, a working line (a spinner and the words in a shimmer that stands still under reduced motion), an
 * approval() inline under the message that asks, the composer (a POST form: a labelled textarea, its hint and Send) and the
 * error with Try again. springChatScript() makes Enter send and Shift+Enter a new line and shows the newest message; without
 * it the form still sends with the button. The look is the kit's `.spring-chat-*` classes (components.css); `ui: 'barecn'`
 * draws the field, the buttons and the alert in barecn's markup, for a console on barecn.
 */
export function springChat(o: SpringChatOptions): Html {
  const w = SPRING_CHAT[o.lang]
  const bc = (o.ui ?? getUi()) === 'barecn'
  const h = o.level ?? 2
  const empty = o.messages.length === 0 && !o.pending
  const working = o.pending
    ? html`<li class="spring-chat-item" data-slot="chat-pending"><div class="spring-chat-marker" data-slot="marker" data-variant="default"><span class="spring-chat-marker-icon" data-slot="marker-icon" aria-hidden="true"><span class="spinner"></span></span><span class="spring-chat-shimmer" data-slot="marker-content">${w.working}</span></div></li>`
    : ''
  const body = empty
    ? html`<div class="spring-chat-empty">${raw(`<h${h + 1} class="spring-chat-empty-title">`)}${w.emptyTitle}${raw(`</h${h + 1}>`)}<p>${w.emptyText}</p></div>`
    : html`<ol class="spring-chat-list" data-slot="message-scroller-content">${o.messages.map((m) => springChatItem(o, m))}${working}</ol>`
  const log = html`<div class="spring-chat-scroller" data-slot="message-scroller"><div class="spring-chat-log" data-slot="message-scroller-viewport" id="${`${o.id}-log`}" role="log" aria-live="polite" aria-relevant="additions text" aria-label="${w.log}" tabindex="0">${body}</div></div>`
  const textId = `${o.id}-text`
  const hintId = `${o.id}-hint`
  const send = o.pending
    ? button({
        label: w.send,
        type: 'submit',
        ui: o.ui,
        progress: { lang: o.lang, state: 'working', working: w.sending },
      })
    : button({ label: w.send, type: 'submit', ui: o.ui })
  const composer = html`<form${raw(attrs({ class: 'spring-chat-composer', method: 'post', action: safeHref(o.send.action), 'aria-busy': o.pending ? 'true' : undefined }))}>${hidden(o.send.fields)}<div class="spring-chat-field"><label class="visually-hidden" for="${textId}">${w.label}</label><textarea${raw(attrs({ class: bc ? 'textarea' : undefined, id: textId, name: 'message', rows: 3, maxlength: o.maxLength ?? 4000, 'aria-describedby': hintId }))}></textarea><p class="spring-chat-hint" id="${hintId}">${w.hint}</p></div><div class="spring-chat-actions">${send}</div></form>`
  const retry = o.retry
    ? html`<form method="post" action="${safeHref(o.retry.action)}">${hidden(o.retry.fields)}${button({ label: w.retry, variant: 'critical', small: true, ui: o.ui })}</form>`
    : ''
  const error =
    o.error === undefined || o.error === null || o.error === ''
      ? ''
      : bc
        ? html`<div class="alert spring-chat-error" data-variant="destructive" role="alert">${icon('alert-octagon')}<strong>${w.errorTitle}</strong><section><p>${o.error}</p></section>${retry ? html`<footer>${retry}</footer>` : ''}</div>`
        : html`<div class="notice error spring-chat-error" role="alert">${icon('alert-octagon')}<div class="notice-body"><strong class="notice-title">${w.errorTitle}</strong><p>${o.error}</p></div>${retry}</div>`
  return html`<section class="spring-chat" id="${o.id}" aria-labelledby="${`${o.id}-title`}">${raw(`<h${h} class="spring-chat-title" id="${esc(`${o.id}-title`)}">`)}${o.title ?? w.title}${raw(`</h${h}>`)}${log}${composer}${error}</section>`
}

// springChat()'s script (D-272): written in src/scripts/spring-chat.ts, compiled by pnpm build like BUTTON_SCRIPT.
export { SPRING_CHAT_SCRIPT }

/** SPRING_CHAT_SCRIPT in a <script> tag, with the page's CSP nonce when it has one: once per page with a springChat(). */
export const springChatScript = (nonce?: string): Html => scriptTag(SPRING_CHAT_SCRIPT, nonce)

/**
 * 2. A value that just changed (changedValue()). A table cell or a stat gets a tint that fades out
 * over the pulse duration; under reduced motion the tint is static and clears after the same time
 * (the script removes `data-changed` after 1.6 seconds either way). Mark a node from script by
 * sending a bubbling `ui:changed` event on it. A page drawn with no script and reduced motion keeps
 * the tint until the next load, since nothing can take it away.
 */
export type ChangedValueOptions = { changed?: boolean }

export function changedValue(content: Content, o: ChangedValueOptions = {}): Html {
  return html`<span${raw(attrs({ class: 'changed-value', 'data-changed': o.changed ? 'true' : undefined }))}>${content}</span>`
}

export const CHANGED_SCRIPT = `(() => {
  const MS = 1600;
  const timers = new WeakMap();
  const clear = (el) => timers.set(el, setTimeout(() => el.removeAttribute("data-changed"), MS));
  document.addEventListener("ui:changed", (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    clearTimeout(timers.get(el));
    el.removeAttribute("data-changed");
    void el.offsetWidth;
    el.setAttribute("data-changed", "true");
    clear(el);
  });
  for (const el of document.querySelectorAll("[data-changed]")) clear(el);
})();`

/** CHANGED_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export const changedScript = (nonce?: string): Html => scriptTag(CHANGED_SCRIPT, nonce)

/**
 * 4. Selecting rows (table({ selectable })). The checkbox column is a form: tick and press an action,
 * with no script. The script adds a drag from one checkbox down or up over the rows (on a touch
 * screen only a drag that starts in the checkbox column, so the page still scrolls), Shift+click and
 * Shift+Space for a range from the last row touched, Arrow keys between the checkboxes and Shift+Arrow
 * to extend, and the count: "3 selected" on screen as a drag moves, and in the status region once
 * when the selection settles.
 */
export const TABLE_SELECT_SCRIPT = `(() => {
  const boxes = (f) => [...f.querySelectorAll("tbody td.select input[type=checkbox]")];
  const formOf = (el) => (el instanceof Element ? el.closest("form.table-select") : null);
  const say = (f, live) => {
    const n = boxes(f).filter((b) => b.checked).length;
    const text = (f.getAttribute("data-select-text") || "{n}").replace("{n}", n);
    const c = f.querySelector(".table-select-count");
    if (c) c.textContent = text;
    const l = f.querySelector("[data-select-live]");
    if (live && l) l.textContent = text;
  };
  // A session remembers which boxes were ticked when a range began, so moving back shrinks the range.
  const begin = (f, box, mode) => ({ f, box, mode, orig: boxes(f).map((b) => b.checked), moved: false });
  const apply = (s, to, notify) => {
    const list = boxes(s.f);
    const a = list.indexOf(s.box), b = list.indexOf(to);
    if (a < 0 || b < 0) return;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    list.forEach((x, i) => {
      const want = i >= lo && i <= hi ? s.mode : s.orig[i];
      if (x.checked === want) return;
      x.checked = want;
      if (notify) x.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  const anchors = new WeakMap();
  // A run of Shift+Arrow keeps one session, so going back up shrinks what going down grew.
  const runs = new WeakMap();
  let drag = null;
  let suppress = false;
  document.addEventListener("pointerdown", (e) => {
    const td = e.target instanceof Element ? e.target.closest("td.select") : null;
    const f = formOf(td);
    if (!td || !f || e.button !== 0 || e.shiftKey) return;
    const box = td.querySelector("input[type=checkbox]");
    if (!box) return;
    drag = { ...begin(f, box, !box.checked), id: e.pointerId, td, onInput: e.target === box };
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tr = document.elementFromPoint(e.clientX, e.clientY)?.closest("tr");
    const to = tr && drag.f.contains(tr) ? tr.querySelector("td.select input[type=checkbox]") : null;
    if (!to) return;
    if (to !== drag.box) {
      drag.moved = true;
      drag.f.setAttribute("data-dragging", "");
      getSelection()?.removeAllRanges();
    }
    if (drag.moved) {
      apply(drag, to, false);
      say(drag.f, false);
    }
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    d.f.removeAttribute("data-dragging");
    if (e.type === "pointercancel") {
      boxes(d.f).forEach((x, i) => (x.checked = d.orig[i]));
      return say(d.f, false);
    }
    if (d.moved) {
      suppress = true;
      setTimeout(() => (suppress = false), 0);
      const list = boxes(d.f);
      list.forEach((x, i) => x.checked !== d.orig[i] && x.dispatchEvent(new Event("change", { bubbles: true })));
      anchors.set(d.f, list.find((x, i) => x.checked !== d.orig[i]) || d.box);
      say(d.f, true);
    } else if (!d.onInput && e.target instanceof Element && d.td.contains(e.target)) {
      d.box.click();
    }
  };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
  document.addEventListener("click", (e) => {
    const box = e.target instanceof HTMLInputElement && e.target.closest("td.select") ? e.target : null;
    const f = formOf(box);
    if (!box || !f) return;
    if (suppress) {
      suppress = false;
      return e.preventDefault();
    }
    const from = anchors.get(f);
    runs.delete(f);
    if (e.shiftKey && from && from !== box) apply(begin(f, from, box.checked), box, true);
    anchors.set(f, box);
    say(f, true);
  });
  document.addEventListener("keydown", (e) => {
    const box = e.target instanceof HTMLInputElement && e.target.closest("td.select") ? e.target : null;
    const f = formOf(box);
    if (!box || !f || e.altKey || e.ctrlKey || e.metaKey) return;
    const list = boxes(f);
    const i = list.indexOf(box);
    if (e.key === " " && e.shiftKey) {
      e.preventDefault();
      runs.delete(f);
      const from = anchors.get(f);
      if (from && from !== box) {
        apply(begin(f, from, !box.checked), box, true);
      } else {
        box.checked = !box.checked;
        box.dispatchEvent(new Event("change", { bubbles: true }));
      }
      anchors.set(f, box);
      return say(f, true);
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const to = list[i + (e.key === "ArrowDown" ? 1 : -1)];
    e.preventDefault();
    if (!to) return;
    if (e.shiftKey) {
      if (!runs.has(f)) runs.set(f, begin(f, anchors.get(f) || box, true));
      const run = runs.get(f);
      anchors.set(f, run.box);
      apply(run, to, true);
      say(f, true);
    } else {
      runs.delete(f);
    }
    to.focus();
  });
})();`

/** TABLE_SELECT_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export const tableSelectScript = (nonce?: string): Html => scriptTag(TABLE_SELECT_SCRIPT, nonce)

/**
 * 5. Hold to confirm on a phone (holdToConfirm()). A danger action whose label, on a coarse pointer,
 * says "Hold to …" and must be held for a second: a fill shows the progress, letting go early cancels,
 * and holding to the end posts the action's form. It is the confirm's own trigger (dialogTrigger's
 * link to the dialog and the no-script confirm page), so a keyboard, a screen reader, a fine pointer
 * and a tap that is not a hold all get the existing confirm, and nothing ever acts on a plain click.
 * A hold ended early swallows the click after it, so cancelling a hold does not open the dialog.
 * Under reduced motion the fill steps by quarters; the hold still takes the full time.
 */
export type HoldToConfirmOptions = {
  lang: Lang
  /** The form's id, unique on the page. */
  id: string
  /** The action's words, verb first, as a dialogTrigger's: "Slet hjemmesiden". */
  label: Content
  /** What the coarse pointer sees instead: "Hold for at slette hjemmesiden". Default "Hold nede" / "Hold to confirm". */
  holdLabel?: string
  /** The confirm: the dialog's id and the no-script page, as dialogTrigger() takes them. */
  dialog: string
  href: string
  /** Where a completed hold posts, and its hidden fields (the CSRF token). The server must check
   *  what it checks for a confirm: a hold is only a gesture. */
  action: string
  fields?: Record<string, string>
}

const HOLD: Record<Lang, string> = {
  da: 'Hold nede',
  en: 'Hold to confirm',
  es: 'Mantén presionado',
}

export function holdToConfirm(o: HoldToConfirmOptions): Html {
  const hint = o.holdLabel ?? HOLD[o.lang]
  const a = raw(
    attrs({
      ...btnAttrs(
        undefined,
        { variant: 'danger', keep: ['hold-button'] },
        'button danger hold-button',
      ),
      href: safeHref(o.href),
      'data-dialog-open': o.dialog,
      'data-hold-form': o.id,
    }),
  )
  return html`<span class="hold"><a${a}><span class="hold-fill" aria-hidden="true"><span>${hint}</span></span><span class="hold-label">${o.label}</span><span class="hold-hint" aria-hidden="true">${hint}</span></a><form class="hold-form" id="${o.id}" method="post" action="${safeHref(o.action)}" hidden>${hidden(o.fields)}</form></span>`
}

export const HOLD_SCRIPT = `(() => {
  const HOLD_MS = 1000;
  const EARLY_MS = 200;
  let cur = null;
  let swallow = false;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const paint = (a, f) => a.style.setProperty("--_hold", String(f));
  const stop = () => {
    if (!cur) return;
    cancelAnimationFrame(cur.raf);
    clearTimeout(cur.timer);
    cur.a.removeAttribute("data-holding");
    paint(cur.a, 0);
    cur = null;
  };
  const step = () => {
    if (!cur) return;
    const t = performance.now() - cur.start;
    const f = Math.min(1, t / HOLD_MS);
    paint(cur.a, reduced() ? Math.floor(f * 4) / 4 : f);
    if (t >= HOLD_MS) {
      const form = document.getElementById(cur.a.getAttribute("data-hold-form"));
      paint(cur.a, 1);
      cur.done = true;
      swallow = true;
      cur.a.removeAttribute("data-holding");
      cur = null;
      if (form instanceof HTMLFormElement) form.requestSubmit();
      return;
    }
    if (reduced()) cur.timer = setTimeout(step, 250);
    else cur.raf = requestAnimationFrame(step);
  };
  document.addEventListener("pointerdown", (e) => {
    const a = e.target instanceof Element ? e.target.closest("[data-hold-form]") : null;
    if (!a || e.button !== 0 || e.pointerType === "mouse" || !matchMedia("(pointer: coarse)").matches) return;
    stop();
    swallow = false;
    cur = { a, id: e.pointerId, start: performance.now(), raf: 0, timer: 0, done: false };
    a.setAttribute("data-holding", "true");
    step();
  });
  const release = (e) => {
    if (!cur || e.pointerId !== cur.id) return;
    const early = performance.now() - cur.start;
    stop();
    // A hold let go after a moment was a try at holding: it must not open the dialog by its click.
    if (e.type === "pointerup" && early >= EARLY_MS) {
      swallow = true;
      setTimeout(() => (swallow = false), 400);
    }
  };
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("click", (e) => {
    if (!swallow || !(e.target instanceof Element) || !e.target.closest("[data-hold-form]")) return;
    swallow = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  document.addEventListener("contextmenu", (e) => {
    if (cur || (e.target instanceof Element && e.target.closest("[data-hold-form]") && matchMedia("(pointer: coarse)").matches)) e.preventDefault();
  });
})();`

/** HOLD_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export const holdScript = (nonce?: string): Html => scriptTag(HOLD_SCRIPT, nonce)

/**
 * 6. A cut-off countdown (cutoff(), sortByCutoff()). "Cut-off in 1 h 20 min" to the minute (rounded up) from `at`
 * and `now`, in the warning hue when under `warnWithin` minutes (default 60), and in danger with
 * "Cut-off passed" after. Each state has its own icon and words, so colour is never the only thing
 * that changes. The script rewrites every chip each minute from the browser's clock; without it the
 * chip shows the server's `now` and stays that way.
 */
export type CutoffOptions = {
  lang: Lang
  /** The deadline. */
  at: Date | string
  /** The server's now. */
  now: Date
  /** Minutes before the cut-off at which the chip turns to the warning hue. Default 60. */
  warnWithin?: number
  /** The product's words, when "Frist" / "Cut-off" is not the thing's name: `before` is followed by the time left. */
  words?: { before: string; passed: string }
}

const CUTOFF: Record<
  Lang,
  { before: string; passed: string; under: string; d: string; h: string; min: string }
> = {
  da: {
    before: 'Frist om',
    passed: 'Frist overskredet',
    under: 'under 1 min',
    d: 'd',
    h: 't',
    min: 'min',
  },
  en: {
    before: 'Cut-off in',
    passed: 'Cut-off passed',
    under: 'under 1 min',
    d: 'd',
    h: 'h',
    min: 'min',
  },
  es: {
    before: 'Vence en',
    passed: 'Plazo vencido',
    under: 'menos de 1 min',
    d: 'd',
    h: 'h',
    min: 'min',
  },
}

/** "1 h 20 min", "2 d 3 h", "20 min": the minutes left rounded up (a countdown says 20 min until it is 19), the
 *  units of the page's language. Nothing left is "under 1 min". */
export function timeLeft(ms: number, lang: Lang): string {
  const t = CUTOFF[lang]
  const minutes = Math.ceil(ms / 60000)
  if (minutes < 1) return t.under
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  const part = (n: number, u: string) => (n ? `${n} ${u}` : '')
  return (d ? [part(d, t.d), part(h, t.h)] : h ? [part(h, t.h), part(m, t.min)] : [part(m, t.min)])
    .filter(Boolean)
    .join(' ')
}

export function cutoff(o: CutoffOptions): Html {
  const at = o.at instanceof Date ? o.at : new Date(o.at)
  if (Number.isNaN(at.getTime())) throw new Error('cutoff: `at` is not a date')
  const t = CUTOFF[o.lang]
  const words = o.words ?? { before: t.before, passed: t.passed }
  const warn = Math.max(0, o.warnWithin ?? 60)
  const left = at.getTime() - o.now.getTime()
  const state = left <= 0 ? 'passed' : left <= warn * 60000 ? 'warning' : 'soon'
  const text = state === 'passed' ? words.passed : `${words.before} ${timeLeft(left, o.lang)}`
  const a = {
    class: cls('tag cutoff', state === 'warning' && 'warning', state === 'passed' && 'danger'),
    datetime: at.toISOString(),
    'data-cutoff': at.toISOString(),
    'data-warn': warn,
    'data-before': words.before,
    'data-passed': words.passed,
    'data-units': `${t.d},${t.h},${t.min},${t.under}`,
    'data-state': state,
  }
  return html`<time${raw(attrs(a))}><span class="cutoff-icon cutoff-icon-soon" aria-hidden="true">${icon('clock')}</span><span class="cutoff-icon cutoff-icon-warning" aria-hidden="true">${icon('alert-triangle')}</span><span class="cutoff-icon cutoff-icon-passed" aria-hidden="true">${icon('alert-octagon')}</span><span class="cutoff-text">${text}</span></time>`
}

/** The rows nearest their cut-off first: those still to come, soonest first, then the ones that have
 *  passed, most recent first, then the ones with no cut-off, in the order given. Stable, and the
 *  array is a copy. */
export function sortByCutoff<T>(
  rows: readonly T[],
  at: (row: T) => Date | string | null | undefined,
  now: Date,
): T[] {
  const time = (r: T) => {
    const v = at(r)
    const n =
      v === null || v === undefined ? Number.NaN : (v instanceof Date ? v : new Date(v)).getTime()
    return n
  }
  const rank = (n: number) => (Number.isNaN(n) ? 2 : n > now.getTime() ? 0 : 1)
  return rows
    .map((r, i) => ({ r, i, n: time(r) }))
    .sort(
      (a, b) =>
        rank(a.n) - rank(b.n) ||
        (rank(a.n) === 0 ? a.n - b.n : rank(a.n) === 1 ? b.n - a.n : 0) ||
        a.i - b.i,
    )
    .map((x) => x.r)
}

export const COUNTDOWN_SCRIPT = `(() => {
  const left = (ms, u) => {
    const minutes = Math.ceil(ms / 60000);
    if (minutes < 1) return u[3];
    const d = Math.floor(minutes / 1440), h = Math.floor((minutes % 1440) / 60), m = minutes % 60;
    const part = (n, w) => (n ? n + " " + w : "");
    return (d ? [part(d, u[0]), part(h, u[1])] : h ? [part(h, u[1]), part(m, u[2])] : [part(m, u[2])]).filter(Boolean).join(" ");
  };
  const run = () => {
    for (const c of document.querySelectorAll("time[data-cutoff]")) {
      const ms = Date.parse(c.getAttribute("data-cutoff")) - Date.now();
      const warn = Number(c.getAttribute("data-warn")) * 60000;
      const state = ms <= 0 ? "passed" : ms <= warn ? "warning" : "soon";
      const text = state === "passed" ? c.getAttribute("data-passed") : c.getAttribute("data-before") + " " + left(ms, c.getAttribute("data-units").split(","));
      const t = c.querySelector(".cutoff-text");
      if (t && t.textContent !== text) t.textContent = text;
      if (c.getAttribute("data-state") === state) continue;
      c.setAttribute("data-state", state);
      c.classList.toggle("warning", state === "warning");
      c.classList.toggle("danger", state === "passed");
    }
  };
  run();
  const next = () => setTimeout(() => { run(); next(); }, 60000 - (Date.now() % 60000) + 50);
  next();
})();`

/** COUNTDOWN_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. */
export const countdownScript = (nonce?: string): Html => scriptTag(COUNTDOWN_SCRIPT, nonce)

/**
 * 7. An honest progress bar (progress()). 0 of 10 is an empty track, with no minimum fill, and the
 * bar is full only when value equals max. A native <progress>, drawn by the CSS, so it needs no
 * inline style and a screen reader gets the value and the maximum. `label` is the product's words
 * for it ("0 af 10 låst"); it names the bar and is shown beside it.
 */
export type ProgressOptions = {
  value: number
  max: number
  /** "0 of 10 locked": shown, and the bar's accessible name. */
  label: string
  /** Unique on the page when there are two or more. Default "progress". */
  id?: string
}

export function progress(o: ProgressOptions): Html {
  if (!(o.max > 0) || !Number.isFinite(o.max)) throw new Error('progress: max must be above 0')
  const value = Number.isFinite(o.value) ? Math.min(o.max, Math.max(0, o.value)) : 0
  const id = o.id ?? 'progress'
  const a = {
    class: 'progress',
    role: 'progressbar',
    value,
    max: o.max,
    'aria-valuemin': 0,
    'aria-valuemax': o.max,
    'aria-valuenow': value,
    'aria-labelledby': `${id}-label`,
  }
  return html`<div class="progress-block"><progress${raw(attrs(a))}></progress><p class="progress-label" id="${id}-label">${o.label}</p></div>`
}

/** Every table keyed by Lang, for test/lang-es.test.ts (da, en and es side by side). Not for products. */
export const LANG_TABLES_FOR_TEST = {
  ACCESS_LEVEL_NAMES,
  BAR,
  LANG_NAMES,
  SKIP,
  BUTTON,
  FORM,
  NOTICE_LABEL,
  ERROR_STATE,
  TASK,
  REVISIONS,
  MULTI_COMBOBOX,
  TABLE,
  SELECT,
  CONFIRM,
  HELP,
  HELP_LOCALE,
  TOAST,
  AGENT,
  LOCALE,
  HOLD,
  CUTOFF,
  SPRING_CHAT,
} as const
