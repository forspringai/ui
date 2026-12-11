// The Forspring suite on every product site (ui brand/marketing.md section 10, D-73; hub tick q2v): the
// list once, and the two places every site shows it, so a new product's site is one edit here, not five.
// Also the language switcher every product site uses (D-88).
// Self-contained (no import) and strings out, so a SiteSpring site can vendor this one file beside the
// tokens and a server-rendered product can import it from @forspring/ui/suite.

export type SuiteLang = 'da' | 'en'

export type SuiteProduct = {
  key: 'dataspring' | 'sitespring' | 'appspring' | 'pulsespring' | 'flowspring'
  name: string
  /** The site's address in each language. */
  url: Readonly<Record<SuiteLang, string>>
  /** The product's one line, from the hub's docs/brand/vision.md suite table, word for word. */
  line: string
}

/** Forspring, which every row and llms.txt names first. */
export const FORSPRING = { name: 'Forspring', url: 'https://forspring.ai' } as const

/**
 * The products with a site, in vision.md's order. Spring and BrainSpring have no site yet, so they are not
 * listed; add each one here when its site exists, and every site picks it up at its next build.
 */
export const SUITE: readonly SuiteProduct[] = [
  {
    key: 'dataspring',
    name: 'DataSpring',
    url: { da: 'https://dataspring.app', en: 'https://dataspring.app/en' },
    line: 'One true set of numbers, from the systems you already run.',
  },
  {
    key: 'sitespring',
    name: 'SiteSpring',
    url: { da: 'https://sitespring.app', en: 'https://sitespring.app/en' },
    line: 'A fast website that agents build and keep up to date.',
  },
  {
    key: 'appspring',
    name: 'AppSpring',
    url: { da: 'https://appspring.app', en: 'https://appspring.app/en/' },
    line: 'The building blocks for your own internal tools.',
  },
  {
    key: 'pulsespring',
    name: 'PulseSpring',
    url: { da: 'https://pulsespring.app', en: 'https://pulsespring.app/en/' },
    line: "It checks that everything we run for you is alive, and opens a case when it isn't.",
  },
  {
    key: 'flowspring',
    name: 'FlowSpring',
    url: { da: 'https://www.flowspring.app', en: 'https://www.flowspring.app/en/' },
    line: 'The processes a company repeats, run on their own, step by step.',
  },
]

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/**
 * The footer's suite row as HTML: "Part of Forspring: DataSpring · SiteSpring · ...", each product linked to
 * its site in the page's language, the page's own product plain text with aria-current="page". Styled by
 * components.css .suite-row (muted, the content's small step, a line of its own).
 */
export function suiteRow(o: { lang: SuiteLang; current?: SuiteProduct['key'] }): string {
  const items = SUITE.map((p) =>
    p.key === o.current
      ? `<span aria-current="page">${esc(p.name)}</span>`
      : `<a href="${esc(p.url[o.lang])}" hreflang="${o.lang}">${esc(p.name)}</a>`,
  )
  return `<p class="suite-row">${o.lang === 'en' ? 'Part of' : 'En del af'} <a href="${FORSPRING.url}">${FORSPRING.name}</a>: ${items.join(' · ')}</p>`
}

/**
 * llms.txt's closing section, "## The Forspring suite", in English as every llms.txt is: the site's own
 * product first in the sentence, then every product's one line and address (the page's own unlinked).
 */
export function suiteLlms(o: { current?: SuiteProduct['key'] }): string {
  const own = SUITE.find((p) => p.key === o.current)?.name ?? 'This site'
  const lines = SUITE.map((p) =>
    p.key === o.current
      ? `- ${p.name}: ${p.line}`
      : `- [${p.name}](${p.url.en.replace(/\/en\/?$/, '')}): ${p.line}`,
  )
  return `## The Forspring suite\n\n${own} is part of ${FORSPRING.name} (${FORSPRING.url}), a Danish company that delivers results, not licences.\n\n${lines.join('\n')}\n`
}

/** Each language's name in itself: a reader looks for their own language's word. */
export const LANG_NAMES: Readonly<Record<SuiteLang, string>> = { da: 'Dansk', en: 'English' }
const LANG_WORD: Readonly<Record<SuiteLang, string>> = { da: 'Sprog', en: 'Language' }

// Lucide's globe and check (ISC; the notice is in @forspring/ui/icons' LICENSE), inline so this file stays
// self-contained; the same markup as the package's iconSvg().
const svg = (paths: string) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`
const GLOBE =
  '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'
const CHECK = '<path d="M20 6 9 17l-5-5"/>'

/**
 * The language switcher (D-88): it shows the language the page IS in, as state ("DA" with a globe), and opens
 * to list every language by its own name, the current one marked (aria-current and a check). Never the other
 * language as a command: a Danish reader who sees "EN" reads it as the page's language. A details element, so it
 * opens with no script; its accessible name is "DA, Sprog: Dansk" / "EN, Language: English": it starts with the code
 * it shows, so a voice user who says "DA" reaches it (WCAG 2.5.3; axe wants the visible words first, D-88). `href` is this page in
 * each language. Styled by lang-switch.css (any site: every look from its own --lang-switch-* properties), which
 * components.css carries in the Forspring look. A site may draw its own switcher instead: the rule is what counts.
 */
export function langSwitch(o: {
  lang: SuiteLang
  href: Readonly<Record<SuiteLang, string>>
}): string {
  const items = (Object.keys(LANG_NAMES) as SuiteLang[]).map((l) =>
    l === o.lang
      ? `<li><a href="${esc(o.href[l])}" hreflang="${l}" lang="${l}" aria-current="true">${LANG_NAMES[l]}${svg(CHECK)}</a></li>`
      : `<li><a href="${esc(o.href[l])}" hreflang="${l}" lang="${l}">${LANG_NAMES[l]}</a></li>`,
  )
  return `<details class="lang-switch"><summary aria-label="${o.lang.toUpperCase()}, ${LANG_WORD[o.lang]}: ${LANG_NAMES[o.lang]}">${svg(GLOBE)}<span aria-hidden="true">${o.lang.toUpperCase()}</span></summary><ul>${items.join('')}</ul></details>`
}

/** The name in the signed-in label: a product's own; forspring.ai (no entry) says "Din konto" / "Your account". */
const PRODUCT_NAMES: Readonly<Record<string, string>> = Object.fromEntries(
  SUITE.map((p) => [p.key, p.name]),
)

/**
 * The sign-in link a promo site shows (cos-approved, Peter 2 Dec): the same static, cacheable `<a>` as ever, "Log ind" /
 * "Sign in", linking to the product's sign-in. `data-session` is the product app's session address
 * (`/.well-known/forspring-session`); `data-signed-in-label` is what the link says when signInAware() has been told, by that
 * address, that this browser is signed in: "Gå til <Product>" / "Go to <Product>", or for forspring.ai "Din konto" / "Your
 * account" (lead-brand words it). With no script, or on any doubt, the link stays "Log ind". Every value is escaped.
 */
export function signInButton(o: {
  product: SuiteProduct['key'] | 'forspring'
  lang: SuiteLang
  signInHref: string
  sessionUrl: string
}): string {
  const name = PRODUCT_NAMES[o.product]
  const label =
    name === undefined
      ? o.lang === 'en'
        ? 'Your account'
        : 'Din konto'
      : `${o.lang === 'en' ? 'Go to' : 'Gå til'} ${name}`
  return `<a class="sign-in" href="${esc(o.signInHref)}" data-session="${esc(o.sessionUrl)}" data-signed-in-label="${esc(label)}">${o.lang === 'en' ? 'Sign in' : 'Log ind'}</a>`
}

/**
 * signInAware()'s script, as text: serve it as a file of the site's own (a strict CSP allows no inline script), or bundle it.
 * For each `a[data-session]` it asks that address with `fetch(url, { credentials: "include" })` and a 2 second timeout. Only
 * when the answer is ok JSON with `signed_in === true` and an `href` that is https and of the same origin as the address does
 * it set the link's text (textContent) to its `data-signed-in-label` and its href to that `href`. Anything else, an error, a
 * timeout, a block, bad JSON, another origin, an http or relative href, leaves "Log ind" as it was. It reads nothing else of the
 * answer. Same-origin is what keeps a customer site on a sibling subdomain from steering the link.
 */
export const SIGN_IN_AWARE_SCRIPT = `(() => {
  document.querySelectorAll("a[data-session]").forEach((a) => {
    let session;
    try {
      session = new URL(a.getAttribute("data-session"));
    } catch (e) {
      return;
    }
    if (session.protocol !== "https:") return;
    const label = a.getAttribute("data-signed-in-label");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2000);
    fetch(session.href, { credentials: "include", signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || d.signed_in !== true || typeof d.href !== "string" || !label) return;
        const to = new URL(d.href);
        if (to.protocol !== "https:" || to.origin !== session.origin) return;
        a.textContent = label;
        a.setAttribute("href", to.href);
      })
      .catch(() => {})
      .then(() => clearTimeout(timer));
  });
})();`

/** SIGN_IN_AWARE_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. Put it once on the page. */
export function signInAware(nonce?: string): string {
  return `<script${nonce ? ` nonce="${nonce.replace(/[^A-Za-z0-9+/=_-]/g, '')}"` : ''}>${SIGN_IN_AWARE_SCRIPT}</script>`
}
