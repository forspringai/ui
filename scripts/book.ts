// pnpm book (and the last step of pnpm build): brand/book/*.md -> dist/book/<slug>.html and dist/book/index.html.
// Every value on a page is a placeholder resolved here from the tokens (src/emit.ts model(), the one reader
// the build of dist/tokens.css uses); a live sample is drawn by the kit's own helpers (src/html.ts), as the
// demo does. The spec for authors is brand/book/README.md. A page that breaks a rule fails the build with
// file:line: an unknown placeholder or sample, a placeholder that resolves to nothing, a value typed in the
// prose, a broken link, a page missing from the order.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { brandSvgs, CLEAR, lockup, readWordmarks } from '../src/brand.ts'
import { chartSvg } from '../src/chart-svg.ts'
import { contrast } from '../src/color.ts'
import { type Model, model } from '../src/emit.ts'
import {
  actions,
  bar,
  button,
  type Content,
  card,
  field,
  type Html,
  html,
  icon,
  MARK_PATHS,
  MARK_VIEWBOX,
  mark,
  notice,
  PRODUCT_NAMES,
  type Product,
  raw,
  shell,
  signal,
  switchButton,
  table,
  tag,
  VERSION,
} from '../src/html.ts'
import { renderShareImages, type Shared } from './book-share.ts'
import { BRAND_ZIP } from './brand-zip.ts'

const ROOT = join(import.meta.dirname, '..')

/** Where the book is served (infra/design-worker). Its assets server answers /03-farver with 200 and sends /03-farver.html there. */
const SITE = 'https://design.forspring.ai'
/** A page's description is its lede, whole: page 11 asks for at most this many characters. */
const DESCRIPTION_MAX = 160
const CONTENTS: Shared & { lede: string } = {
  slug: 'index',
  title: 'Designbogen',
  lede: 'Sådan ser Forspring ud. Sådan skriver vi. Tretten sider i rækkefølge.',
}

/** The kit's tokens, read once for the samples that draw a value (rhythm, control height, breakpoints). */
let tokens: Model | undefined
const kitModel = (): Model => (tokens ??= model(join(ROOT, 'tokens')))

/**
 * The bar as a page without the kit's helpers writes it: bar()'s own markup, with the figure as the product's mark.svg
 * file in place of the inline SVG bar() draws (page 01: the file follows the system's theme, as a page without data-theme
 * does). `base` is where the page serves the kit's brand/ folder. Page 06 shows it and page 12's smallest page carries it.
 */
export const barMarkup = (
  base: string,
  o: { product?: Product; nav?: { label: string; href: string; current?: boolean }[] } = {},
): string => {
  const product = o.product ?? 'appspring'
  const inline = String(mark())
  const out = String(
    bar({
      lang: 'da',
      product,
      productLabel: PRODUCT_NAMES[product],
      home: '/',
      ...(o.nav ? { nav: { label: 'Hovedmenu', toggle: 'Menu', items: o.nav } } : {}),
    }),
  ).replace(
    inline,
    `<img class="mark" src="${base}${product}/mark.svg" alt="" width="28" height="28">`,
  )
  if (out.includes('<svg'))
    throw new Error('bar(): the figure is no longer mark(); update barMarkup')
  return out
}

/** The marketing page's bar (page 12): SiteSpring's, with the site's pages in the bar's nav (a phone finds them in the footer). */
export const MARKETING_NAV = [
  { label: 'Produkter', href: '/produkter' },
  { label: 'Sådan arbejder vi', href: '/saadan-arbejder-vi', current: true },
  { label: 'Kontakt', href: '/kontakt' },
]

/**
 * The page's own CSS for a marketing page (hero, bands, three cards in a row, a price, a quote), as page 12's marketing page
 * carries it in its <style> and the book draws its samples with it. The kit has no class for these yet (book fix 3): a reader
 * copies this block as it is. Every value is a kit token but two px numbers: the phone breakpoint of a media query (page 05) and the width of a list of
 * questions (page 11), which has no token.
 * test/fixtures/book-marketing.html holds it and test/audit-pages-browser.test.ts audits that page with --marketing: 0 errors at four widths.
 */
export const MARKETING_CSS = `main.bands { padding-block-end: 0; }
.band { padding-block: var(--space-16); }
.band:first-child { padding-block-start: 0; }
.band.alt { background: var(--muted); }
.band > .wrap > * { margin-block: 0; }
.band > .wrap > * + * { margin-block-start: var(--rhythm-flow); }
.hero h1 { font: 900 clamp(var(--text-marketing-h1-min), 7vw, var(--text-marketing-h1))/var(--leading-marketing-h1) var(--font-display); }
.hero .lede { font-size: var(--text-marketing-lede); line-height: var(--leading-marketing-lede); }
.band h2 { font: 800 clamp(var(--text-marketing-h2-min), 4vw, var(--text-marketing-h2))/var(--leading-marketing-h2) var(--font-display); }
.three h3 { font: 700 var(--text-marketing-h3)/var(--leading-marketing-h3) var(--font-display); }
.three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--rhythm-flow); margin: 0; padding: 0; list-style: none; }
.three > .card { margin: 0; }
.price { font: 600 var(--text-marketing-h3)/var(--leading-content-lede) var(--font-sans); color: var(--foreground); }
.faq { display: grid; gap: var(--rhythm-actions); max-inline-size: 860px; }
.quote, .quote blockquote { margin: 0; }
.quote blockquote p { font-size: var(--text-marketing-lede); line-height: var(--leading-marketing-lede); color: var(--foreground); }
.quote figcaption { margin-block-start: var(--rhythm-stack); font-size: var(--text-content-small); line-height: var(--leading-content-small); color: var(--muted-foreground); }
@media (max-width: 560px) {
  .band { padding-block: var(--space-10); }
  .three { grid-template-columns: minmax(0, 1fr); }
}`

/** The one line of own CSS every page from the book has (page 12): the footer a section step under main. */
export const FOOTER_CSS = 'body > footer { margin-block-start: var(--rhythm-section); }'

/**
 * The slides on a web page (page 09): the five slide types, 16:9 or taller, on the marketing ladder. As MARKETING_CSS: the
 * kit has no slide class yet, page 09 shows this block and test/fixtures/book-slides.html carries it.
 */
export const SLIDE_CSS = `.slides { display: grid; gap: var(--rhythm-flow); margin: 0; padding: 0; list-style: none; }
.slide { aspect-ratio: 16 / 9; min-inline-size: 0; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: var(--rhythm-stack); padding: var(--space-10); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--background); }
.slide > * { margin: 0; }
.slide h1, .slide-number { font: 900 clamp(var(--text-marketing-h1-min), 7vw, var(--text-marketing-h1))/var(--leading-marketing-h1) var(--font-display); color: var(--foreground); }
.slide h2 { font: 800 clamp(var(--text-marketing-h2-min), 4vw, var(--text-marketing-h2))/var(--leading-marketing-h2) var(--font-display); }
.slide h3 { font: 700 var(--text-marketing-h3)/var(--leading-marketing-h3) var(--font-display); }
.slide p { font-size: var(--text-marketing-lede); line-height: var(--leading-marketing-lede); }
.slide .slide-topic, .slide .slide-source { font-size: var(--text-content-small); line-height: var(--leading-content-small); color: var(--muted-foreground); }
.slide-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--rhythm-flow); align-self: stretch; }
/* Logoets fil har fri plads til venstre: en sjettedel af sin højde. Uden linjen med transform starter figuren til højre for titlen. */
.slide-logo { block-size: var(--space-11); inline-size: auto; transform: translateX(calc(var(--space-11) / -6)); }
@media (max-width: 560px) {
  .slide { padding: var(--space-6); }
  .slide-cols { grid-template-columns: minmax(0, 1fr); }
}`

/**
 * The five slide types of page 09: the type's name, which is the book's word and never stands on a slide, and the slide. The small
 * label on a slide is its topic: an agent that had only the book wrote "Titel" and "Tal" on the slides of a real page.
 */
const SLIDES = (base: string): { type: string; slide: Html }[] => [
  {
    type: 'Titel',
    slide: html`<p class="slide-topic">Kundeservice</p><h1>Oplæg til jeres bestyrelse</h1><img class="slide-logo" src="${`${base}forspring/logo.svg`}" alt="Forspring" height="44">`,
  },
  {
    type: 'Udsagn',
    slide: html`<p class="slide-topic">Svartid</p><h2>Vi svarer jeres kunder når I ikke kan nå det.</h2><p>Tilbuddet er skrevet når I er tilbage på kontoret.</p>`,
  },
  {
    type: 'To kolonner',
    slide: html`<p class="slide-topic">Plan</p><h2>Start småt eller bredt</h2><div class="slide-cols"><div><h3>Start småt</h3><p>Én opgave i én afdeling.</p></div><div><h3>Start bredt</h3><p>Tre opgaver på én gang.</p></div></div>`,
  },
  {
    type: 'Tal',
    slide: html`<p class="slide-topic">Status</p><strong class="slide-number">41</strong><p>henvendelser i april</p><p class="slide-source">Kilde: Acme A/S, 2026 (eksempeltal)</p>`,
  },
  {
    type: 'Afslutning',
    slide: html`<p class="slide-topic">Opstart</p><h2>Skal vi begynde i januar?</h2><p>Book et møde.</p>`,
  },
]

/** The slides as a page has them (page 09's page to copy); `base` is where the page serves the kit's brand/ folder. */
export const slidesMarkup = (base: string): string =>
  String(
    html`<ul class="slides">${SLIDES(base).map(({ slide }) => html`<li class="slide">${slide}</li>`)}</ul>`,
  )

/** A rule broken in a page: the message starts with file:line. */
export class BookProblem extends Error {}
const fail = (file: string, line: number, msg: string): never => {
  throw new BookProblem(`${file}:${line}: ${msg}`)
}

// --- The samples: each is built from the helpers the demo uses ----------------------------------------------

const tiles = (doHtml: Html, doNote: string, dontHtml: Html, dontNote: string): Html =>
  html`<div class="book-dd"><div class="book-do"><b>Sådan</b>${doHtml}<small>${doNote}</small></div><div class="book-dont" data-example-wrong><b>Ikke sådan</b>${dontHtml}<small>${dontNote}</small></div></div>`

export const SAMPLES: Record<string, () => Html> = {
  // The slide and hero samples hold an h1 of their own: a specimen on a book page that has its own h1 (one-h1 skips it).
  // Each stands under the name of its type, outside the slide.
  slides: () =>
    html`<div data-ui-audit-specimen data-lockup-sample><ul class="slides">${SLIDES('../brand/').map(({ type, slide }) => html`<li class="book-slide-type"><small>${type}</small><div class="slide">${slide}</div></li>`)}</ul></div>`,
  hero: () =>
    html`<div class="hero" data-ui-audit-specimen><h1>Hjemmesider der svarer jeres kunder</h1><p class="lede">I får en side der er hurtig og let at læse.</p><a class="button" href="/kontakt">Book et møde</a></div>`,
  steps: () =>
    html`<ol class="three"><li class="card"><h3>Vi lytter</h3><p>Vi hører hvad der tager tid hos jer.</p></li><li class="card"><h3>Vi bygger</h3><p>I ser siden før den går i luften.</p></li><li class="card"><h3>Vi følger op</h3><p>Vi ser sammen på hvordan det går.</p></li></ol>`,
  pricing: () =>
    html`<div class="three"><div class="card"><h3>Start</h3><p class="price">4.500 kr.</p><p>Én side. Pris uden moms. Eksempeltal.</p></div><div class="card"><h3>Hjemmeside</h3><p class="price">Fra 12.400 kr.</p><p>Op til ti sider. Pris uden moms. Eksempeltal.</p></div><div class="card"><h3>Drift</h3><p class="price">900 kr. om måneden</p><p>Vi holder siden opdateret. Eksempeltal.</p></div></div>`,
  quote: () =>
    html`<figure class="quote"><blockquote><p>„Nu svarer vi kunderne samme dag.“</p></blockquote><figcaption>Acme A/S. Et eksempel på et citat.</figcaption></figure>`,
  faq: () =>
    html`<div class="faq"><details class="explain"><summary>Hvad sker der på mødet?</summary><p>Vi spørger hvad der tager tid hos jer. Så siger vi hvad vi kan gøre.</p></details><details class="explain"><summary>Hvor lang tid tager det?</summary><p>Det afhænger af siden. Vi siger det før vi går i gang.</p></details><details class="explain"><summary>Kan vi selv rette teksten?</summary><p>Ja. I retter teksten selv når siden er i luften.</p></details></div>`,
  chart: () => {
    const c = {
      type: 'bar' as const,
      title: 'Henvendelser pr. måned (eksempel)',
      x: { key: 'm', label: 'Måned', type: 'text' as const },
      y: [{ key: 'n', label: 'Henvendelser', type: 'number' as const }],
      rows: [
        { m: 'Jan', n: 31 },
        { m: 'Feb', n: 24 },
        { m: 'Mar', n: 33 },
        { m: 'Apr', n: 41 },
      ],
      source: 'eksempeltal',
    }
    const set = (cls: string, w: number, h: number) =>
      `<div class="${cls}">${(['light', 'dark'] as const).map((theme) => `<div class="book-chart book-chart-${theme}">${chartSvg(c, { theme, width: w, height: h, lang: 'da' })}</div>`).join('')}</div>`
    return html`<figure class="book-figure">${raw(set('book-chart-lg', 520, 280) + set('book-chart-sm', 320, 240))}<figcaption>Én serie i den første diagramfarve. Tabellen viser de samme tal.</figcaption></figure>`
  },
  sources: () =>
    html`<div class="book-sources"><div><small>Kittets beslutninger</small><code>docs/decisions.md</code></div><div><small>Værdier</small><code>tokens/</code></div><div><small>Bogen</small><code>brand/book/</code></div></div>`,
  icons: () =>
    html`<div class="book-icons">${(['check', 'alert-triangle', 'info', 'search'] as const).map((n, k) => html`<span class="book-icon">${icon(n)}<b>${['Betalt', 'Forfalden', 'Bemærk', 'Søg'][k]}</b></span>`)}</div>`,
  rules: () =>
    html`<div class="book-dd"><div class="book-do"><b>Sådan</b>${button({ label: 'Gem ændringer' })}<small>Teksten siger hvad der sker.</small></div><div class="book-dont" data-example-wrong><b>Ikke sådan</b>${button({ label: 'OK' })}<small>Et ord som ikke siger hvad der sker.</small></div></div>`,
  box: () =>
    tiles(
      html`<div class="book-box book-box-full">Kant hele vejen rundt</div>`,
      'En boks har kant hele vejen rundt eller slet ingen.',
      html`<div class="book-box book-box-half">Kant på to sider</div>`,
      'En halv kant ligner en fejl.',
    ),
  logorules: () => {
    const logo = (style?: string, height = 53) =>
      html`<img src="../brand/forspring/logo.svg" alt="Forspring" height="${height}"${raw(style ? ` style="${style}"` : '')}>`
    const dont = (art: Html, note: string) =>
      html`<div class="book-dont" data-example-wrong><b>Ikke sådan</b><div class="book-logobox">${art}</div><small>${note}</small></div>`
    return html`<div class="book-dd" data-lockup-sample><div class="book-do"><b>Sådan</b><div class="book-logobox">${logo()}</div><small>Filen som den er. Med fri plads rundt.</small></div>${dont(
      // Low enough that the stretched logo, 167 px wide, is whole in the narrowest card (.book-dd: 14rem).
      logo('transform:scaleX(1.6) rotate(-6deg)', 33),
      'Strakt og drejet. Figuren ser altid ens ud.',
    )}${dont(
      html`<svg class="book-outline" viewBox="${MARK_VIEWBOX}" width="48" height="48" aria-hidden="true">${raw(MARK_PATHS)}</svg>`,
      'Tegnet som omrids. Figuren er altid fyldt.',
    )}${dont(
      html`<span class="book-addon">${logo()}<span class="book-addon-mark" aria-hidden="true">✦</span></span>`,
      'Noget lagt til. Logoet står alene.',
    )}${dont(
      html`<span class="book-twotone"><img src="../brand/forspring/mark.svg" alt="" width="40" height="40"><span><span>For</span><span>spring</span></span></span>`,
      'Navnet i to farver. Navnet har én farve.',
    )}${dont(
      html`<span class="book-corner-mark"><img src="../brand/forspring/mark.svg" alt="" width="24" height="24"></span>`,
      'Figuren alene i et hjørne. Brug hele logoet.',
    )}</div>`
  },
  clearspace: () => {
    // The dashed frame is the edge of logo.svg; the dotted line is a quarter of the figure's height inside it, where the
    // ink is: src/brand.ts measures the ink and puts the free space outside it (D-284).
    const { width, height } = lockup(readWordmarks(ROOT), 'forspring').box
    const r2 = (n: number) => Math.round(n * 100) / 100
    const pct = (n: number, of: number) => `${r2((n / of) * 100)}%`
    // The quarter is 14 px, a whole number, so the four distances round to the same pixels.
    const box = `inline-size:${r2((14 / CLEAR) * width)}px;aspect-ratio:${r2(width)}/${r2(height)}`
    return html`<div class="book-clear" data-lockup-sample><div class="book-clearbox" style="${box}"><span class="book-clearinner" style="${`inset:${pct(CLEAR, height)} ${pct(CLEAR, width)}`}" aria-hidden="true"></span><img src="../brand/forspring/logo.svg" alt="Forspring"></div><small>Den prikkede linje er logoets kant. Den stiplede ramme er filens kant. Der er en kvart figurhøjde imellem på alle sider.</small></div>`
  },
  fields: () =>
    tiles(
      html`${field({ label: 'Telefon', name: 'tlf', value: '', hint: 'Vi ringer kun om din konto.', lang: 'da' })}`,
      'Et felt har en etiket og en hjælpetekst under.',
      // Drawn, not an input: a real field with no label is a fault of the page itself.
      html`<div class="book-fakefield">Telefon</div>`,
      'Kun en pladsholder i feltet. Den forsvinder når man skriver.',
    ),
  pattern: () =>
    html`<div class="book-pattern" aria-hidden="true">${Array.from({ length: 18 }, () => html`<img src="../brand/forspring/mark.svg" alt="" width="32" height="32">`)}</div>`,
  agentsteps: () =>
    tiles(
      html`<p class="book-say book-code"><code>color: var(--primary)</code></p>`,
      'Rollens navn i koden.',
      html`<p class="book-say book-code" data-example-wrong><code>color: #3a4fd1</code></p>`,
      'En hexkode virker kun i lys visning.',
    ),
  poster: () => {
    const b = lockup(readWordmarks(ROOT), 'forspring').box
    // The file's left margin stands outside the box, so the figure starts where the words under it start.
    const back = Math.round((CLEAR / b.height) * 700) / 10 // at .book-poster-logo's 70px
    return html`<div class="book-poster" data-lockup-sample><span class="book-poster-logo" role="img" aria-label="Forspring" style="${`-webkit-mask-position:-${back}px 50%;mask-position:-${back}px 50%`}"></span><strong>Hele fladen i én farve</strong><small>Logo og tekst i <code>--primary-foreground</code></small></div>`
  },
  padding: () =>
    html`<div class="book-padbox">${['3', '5', '8'].map((k) => html`<div class="book-padinner" style="${`padding:var(--space-${k})`}"><span>Indhold</span></div><small>${`Luften er space-${k} (${px(kitModel().space[k]!)}).`}</small>`)}</div>`,
  targets: () =>
    tiles(
      html`<div class="book-row">${button({ label: 'Gem' })}${button({ label: 'Annullér', variant: 'ghost' })}</div>`,
      'Mål på mindst 24 px; hovedkontroller er højere.',
      html`<div class="book-row book-tight"><span class="book-tiny">Gem</span><span class="book-tiny">Annullér</span></div>`,
      'Små mål tæt sammen rammes ikke af en tommelfinger.',
    ),
  sentence: () =>
    tiles(
      html`<p class="book-say">Vi svarer jeres kunder, når I ikke kan nå det.</p>`,
      'Pointen først, korte sætninger, noget man kan efterprøve.',
      html`<p class="book-say">Markedets bedste løsning.</p>`,
      'Hype og et løfte vi ikke kan vise.',
    ),
  status: () =>
    tiles(
      html`<div class="book-row">${tag('Forfalden', 'warning')}</div>`,
      'Et ord og en farve sammen.',
      html`<div class="book-row"><span class="book-dot" aria-hidden="true"></span></div>`,
      'Kun farve. Den der ikke ser rødt får intet at vide.',
    ),
  contrast: () =>
    tiles(
      html`<p class="book-say">Fakturaen er sendt til Globex.</p>`,
      'Mindst 4,5 i kontrast mellem tekst og flade.',
      html`<p class="book-say book-faint">Fakturaen er sendt til Globex.</p>`,
      'Svag grå tekst: under 3.',
    ),
  action: () =>
    tiles(
      html`<div class="book-row">${button({ label: 'Book et møde' })}${button({ label: 'Se priser', variant: 'ghost' })}</div>`,
      'Én farvet handling pr. side.',
      html`<div class="book-row">${button({ label: 'Book et møde' })}${button({ label: 'Se priser' })}</div>`,
      'To farvede knapper kæmper om samme blik.',
    ),
  audit: () =>
    tiles(
      html`<p class="book-say">Ret siden. Meld en regel, du er uenig i.</p>`,
      'Uenig i en melding? Meld den.',
      html`<p class="book-say">Slå reglen fra, så tjekket er grønt.</p>`,
      'Et grønt tjek uden at siden er rettet.',
    ),
  button: () =>
    html`<div class="book-row">${button({ label: 'Gem ændringer' })}${button({ label: 'Annullér', variant: 'ghost' })}${button({ label: 'Slet kunden', variant: 'danger' })}</div>`,
  field: () =>
    html`<div class="book-stack">${field({ label: 'Navn', name: 'navn', value: 'Acme A/S', lang: 'da' })}${field({ label: 'Telefon', name: 'telefon', type: 'tel', hint: 'Vi ringer kun om din konto.', lang: 'da' })}${field({ label: 'E-mail', name: 'mail', type: 'email', value: 'faktura@acme', error: 'Der mangler et domæne. Skriv hele adressen.', lang: 'da' })}</div>`,
  form: () =>
    html`<form class="form" method="post" action="/kunder">${field({ label: 'Navn', name: 'navn', id: 'kunde-navn', value: 'Acme A/S', lang: 'da' })}${field(
      {
        label: 'Kundetype',
        name: 'type',
        control: 'select',
        lang: 'da',
        options: [
          { value: 'firma', label: 'Firma', selected: true },
          { value: 'forening', label: 'Forening' },
          { value: 'privat', label: 'Privat' },
        ],
      },
    )}<fieldset><legend>Produkter</legend><label><input type="checkbox" name="produkt" value="sitespring" checked> SiteSpring</label><label><input type="checkbox" name="produkt" value="dataspring"> DataSpring</label></fieldset><label class="check"><input type="checkbox" name="kvittering" value="ja"> Send en kvittering på mail</label>${actions(
      {
        primary: button({ label: 'Gem kunden' }),
        secondary: button({ label: 'Annullér', variant: 'ghost', href: '/kunder' }),
      },
    )}</form>`,
  bar: () => html`<div class="book-bar">${raw(barMarkup('../brand/'))}</div>`,
  rhythm: () => {
    const m = kitModel()
    return html`<div class="book-rhythm" aria-hidden="true">${(
      ['stack', 'flow', 'section'] as const
    ).map(
      (k) =>
        html`<div class="book-rhythm-step"><div class="book-rhythm-pair"><span></span><i style="${`block-size:${m.rhythm[k]}px`}"></i><span></span></div><code>${k}</code><small>${px(m.rhythm[k]!)}</small></div>`,
    )}</div>`
  },
  controls: () => {
    const m = kitModel()
    return html`<div class="book-ctl"><div class="book-row">${button({ label: 'Gem', type: 'button' })}${button({ label: 'Annullér', variant: 'ghost', type: 'button' })}</div><small>${`control-height ${px(m.control.height!)}. På en telefon mindst ${px(m.control.touch!)}.`}</small><div class="book-row">${button({ label: 'Ret', variant: 'ghost', small: true, type: 'button' })}${button({ label: 'Slet', variant: 'ghost', small: true, type: 'button' })}</div><small>${`control-height-small ${px(m.control['height-small']!)}. I baren og i en tabels rækker.`}</small></div>`
  },
  breakpoints: () => {
    const m = kitModel()
    const widest = 1440
    const rows: [string, string, string][] = [
      ['Telefon', 'phone', 'til og med'],
      ['Tablet', 'tablet', 'til og med'],
      ['Bred', 'wide', 'fra'],
    ]
    return html`<div class="book-bps">${rows.map(
      ([name, k, word]) =>
        html`<div class="book-bp"><span class="book-bp-bar" style="${`inline-size:${Math.round((m.breakpoint[k]! / widest) * 1000) / 10}%`}" aria-hidden="true"></span><b>${name}</b><small>${word} ${px(m.breakpoint[k]!)}</small></div>`,
    )}<small>Linjen er hele bredden ved ${px(widest)}.</small></div>`
  },
  notice: () =>
    html`<div class="book-stack">${notice({ tone: 'info', text: 'Acme har ændret prisen fra første i måneden.', lang: 'da' })}${notice({ tone: 'success', text: 'Fakturaen er sendt til Globex.', lang: 'da' })}${notice({ tone: 'warning', text: 'Abonnementet udløber om otte dage.', lang: 'da' })}${notice({ tone: 'error', text: 'Betalingen blev afvist.', lang: 'da' })}</div>`,
  tag: () =>
    html`<div class="book-row">${tag('Kunde')}${tag('Sendt')}${tag('Betalt', 'success')}${tag('Forfalden', 'warning')}${tag('Afvist', 'danger')}${tag('Ny', 'primary')}</div>`,
  // The tag and the text in one div: a card spaces two paragraphs 16 px and a row of buttons 24 px, two steps in one stack, which
  // block-gap reports.
  card: () =>
    card(
      html`<h3>Acme A/S</h3><div><p>${tag('Betalt', 'success')}</p><p>Fast kunde. Fakturaen sendes på mail.</p></div><div class="actions">${button({ label: 'Åbn kunden', variant: 'ghost', type: 'button' })}</div>`,
    ),
  table: () => {
    const open = (who: string) =>
      button({
        label: html`Åbn<span class="visually-hidden"> fakturaen til ${who}</span>`,
        variant: 'ghost',
        small: true,
        type: 'button',
      })
    return table({
      label: 'Fakturaer',
      columns: [
        { label: 'Kunde' },
        { label: 'Status', phoneHide: true },
        { label: 'Beløb', num: true },
        { label: html`<span class="visually-hidden">Handling</span>` },
      ],
      rows: [
        ['Acme A/S', tag('Betalt', 'success'), '12.400,00', open('Acme A/S')],
        ['Globex ApS', tag('Forfalden', 'warning'), '8.950,00', open('Globex ApS')],
      ],
    })
  },
  switch: () =>
    html`<form class="check" method="post" action="/indstillinger"><span>Send faktura på mail</span>${switchButton({ checked: true, label: 'Send faktura på mail', name: 'faktura-mail', value: 'fra' })}</form>`,
  signal: () =>
    html`<div class="book-row">${signal('I orden', 'ok')}${signal('Vær opmærksom', 'warn')}${signal('Nede', 'down')}${signal('Slukket', 'off')}</div>`,
}

// --- Placeholders ---------------------------------------------------------------------------------------------

const da = (n: number, digits = 2) => String(Number(n.toFixed(digits))).replace('.', ',')
const px = (n: number) => `${n}\u00a0px`
/** A value of two parts never breaks over two lines: "USD 1,550", "12.400,00 kr.", "1. december 2026", "5,6 / 5,2". */
const keepValues = (t: string) =>
  t
    .replace(/(\d) ([/×]) (?=\d)/g, '$1\u00a0$2\u00a0')
    .replace(/\b(USD|EUR) (?=\d)/g, '$1\u00a0')
    .replace(/(\d) (?=(?:kr\.|px\b))/g, '$1\u00a0')
    .replace(/(\d\.?) (?=(?:december|December) \d{4})/g, '$1\u00a0')
// The number of ladder steps in the type table keep their Danish names; the ladder names are the tokens'.
const LADDER = {
  chrome: 'App, tæt',
  content: 'App, læsning',
  marketing: 'Markedsside og tryk',
} as Record<string, string>

/** A product's name as the kit writes it (PRODUCT_NAMES in src/html.ts); the account's own row says what it is. */
const productLabel = (p: string): string => {
  const name = PRODUCT_NAMES[p as Product]
  if (!name) throw new Error(`no display name for product "${p}"`)
  return p === 'forspring' ? `${name} (kontoen)` : name
}

const swatch = (hex: string) =>
  html`<span class="book-swatch" style="${`background:${hex}`}" aria-hidden="true"></span><code>${hex}</code>`

/** A colour's two values side by side, light then dark: a picture of both themes at once, so it is drawn and not styled. */
const split = (c: { light: string; dark: string }) =>
  html`<svg class="book-rolefield" viewBox="0 0 2 1" preserveAspectRatio="none" aria-hidden="true"><rect width="1" height="1" fill="${c.light}"/><rect x="1" width="1" height="1" fill="${c.dark}"/></svg>`

/** A paper-on-accent contrast, floored to one decimal so a 4.98 is never shown as 5. */
const paperOn = (m: Model, product: string, mode: 'light' | 'dark') =>
  contrast(m.colors['primary-foreground']![mode]!, m.product[product]!.primary[mode])
const paperBoth = (m: Model, product: string) =>
  `${oneDecimal(paperOn(m, product, 'light'))} / ${oneDecimal(paperOn(m, product, 'dark'))}`
const oneDecimal = (n: number) => da(Math.floor(n * 10) / 10, 1)

/** The corners from the smallest up. */
const RADII = (m: Model) =>
  ['control', 'tile', 'card', 'panel'].sort((a, b) => m.radius[a]! - m.radius[b]!)

/** Face and weight per type step, as css/components.css and brand/marketing.md set them (the tokens hold the size only). */
type Face = { font: 'display' | 'sans' | 'mono'; weight: number; upper?: boolean }
const FONT_NAME: Record<Face['font'], string> = {
  display: 'Archivo Condensed',
  sans: 'Archivo',
  mono: 'Space Mono',
}
function faceOf(ladder: string, step: string): Face {
  if (ladder === 'marketing') {
    if (step === 'eyebrow') return { font: 'mono', weight: 400, upper: true }
    if (step === 'lede') return { font: 'sans', weight: 400 }
    if (step === 'h3') return { font: 'display', weight: 700 }
    return { font: 'display', weight: /^h1/.test(step) ? 900 : 800 }
  }
  if (ladder === 'content') {
    if (/^h[12]/.test(step)) return { font: 'display', weight: 800 }
    if (step === 'h3') return { font: 'sans', weight: 600 }
    return { font: 'sans', weight: 400 }
  }
  if (step === 'figure') return { font: 'display', weight: 800 }
  return { font: 'sans', weight: step === 'label' || step === 'title' ? 600 : 400 }
}

const TABLES: Record<string, (m: Model) => Html> = {
  roles: (m) => {
    const GROUPS: [string, string[]][] = [
      ['Flader', ['background', 'card', 'popover', 'muted', 'secondary', 'accent']],
      [
        'Tekst',
        [
          'foreground',
          'body-foreground',
          'mark',
          'muted-foreground',
          'card-foreground',
          'popover-foreground',
          'secondary-foreground',
          'accent-foreground',
        ],
      ],
      ['Handling', ['primary', 'primary-foreground', 'ring', 'destructive']],
      ['Linjer', ['border', 'input']],
      [
        'Signaler',
        [
          'success',
          'warning',
          'info',
          'danger',
          'signal-ok',
          'signal-warn',
          'signal-down',
          'signal-off',
          'strip-warn',
          'strip-warn-foreground',
        ],
      ],
    ]
    const known = new Set(GROUPS.flatMap(([, rs]) => rs))
    const rest = m.roles.filter((r) => !/^chart-/.test(r) && !known.has(r))
    const groups = rest.length ? [...GROUPS, ['Øvrige', rest] as [string, string[]]] : GROUPS
    const MAIN = new Set([
      'background',
      'card',
      'muted',
      'foreground',
      'muted-foreground',
      'primary',
      'primary-foreground',
      'border',
      'destructive',
      'success',
      'warning',
      'info',
    ])
    const cell = (r: string) =>
      html`<div class="book-role">${split(m.colors[r]!)}<code>${r}</code><small>lys ${m.colors[r]!.light} · mørk ${m.colors[r]!.dark}</small></div>`
    const all = groups.flatMap(([, rs]) => rs).filter((r) => m.colors[r])
    return html`<div class="book-roles"><div class="book-rolegrid">${all.filter((r) => MAIN.has(r)).map(cell)}</div><details class="book-more"><summary>Alle roller (${all.length - all.filter((r) => MAIN.has(r)).length} flere)</summary>${groups.map(
      ([name, rs]) =>
        html`<section class="book-rolegroup" aria-label="${name}"><h3>${name}</h3><div class="book-rolegrid">${rs
          .filter((r) => m.colors[r] && !MAIN.has(r))
          .map(
            (r) =>
              html`<div class="book-role">${split(m.colors[r]!)}<code>${r}</code><small>lys ${m.colors[r]!.light} · mørk ${m.colors[r]!.dark}</small></div>`,
          )}</div></section>`,
    )}</details></div>`
  },
  products: (m) => {
    const WHAT: Record<string, string> = {
      forspring: 'Forspring (kontoen) og firmaet',
      spring: 'Svarer og løser opgaver',
      sitespring: 'Hjemmesider',
      dataspring: 'Data og rapporter',
      appspring: 'Interne systemer',
      flowspring: 'Arbejdsgange',
      pulsespring: 'Overvågning',
    }
    return html`<div class="book-products">${m.products.map(
      (p) =>
        html`<div class="book-product" data-lockup-sample><img src="${`../brand/${p}/logo.svg`}" alt="${PRODUCT_NAMES[p as Product] ?? p}" height="44"><b>${WHAT[p] ?? ''}</b><div class="book-productcol">${split(m.product[p]!.primary)}<small>lys</small><small>mørk</small></div><small>Kontrast for figur og tekst på farven: <span class="book-nowrap">lys ${oneDecimal(paperOn(m, p, 'light'))} / mørk ${oneDecimal(paperOn(m, p, 'dark'))}</span></small></div>`,
    )}</div>`
  },
  accents: (m) =>
    table({
      label: 'Produkternes farver',
      columns: [
        { label: 'Produkt' },
        { label: 'Lys' },
        { label: 'Mørk' },
        { label: 'Figur og tekst på farven (lys / mørk)', num: true },
      ],
      rows: m.products.map((p) => [
        productLabel(p),
        swatch(m.product[p]!.primary.light),
        swatch(m.product[p]!.primary.dark),
        paperBoth(m, p),
      ]),
    }),
  chart: (m) =>
    html`<div class="book-rolegrid book-chartgrid">${m.roles
      .filter((r) => /^chart-\d+$/.test(r))
      .map(
        (r) =>
          html`<div class="book-role">${split(m.colors[r]!)}<code>${r.replace('chart-', '')}</code><small>lys ${m.colors[r]!.light} · mørk ${m.colors[r]!.dark}</small></div>`,
      )}</div>`,
  space: (m) =>
    html`<div class="book-spaces">${Object.entries(m.space).map(
      ([k, v]) =>
        html`<div class="book-spacerow"><code>${k}</code><span class="book-space" style="${`inline-size:${v}px`}" aria-hidden="true"></span><small>${px(v)}</small></div>`,
    )}</div>`,
  radius: (m) =>
    html`<div class="book-radii">${RADII(m).map(
      (n) =>
        html`<div class="book-radius"><code>${n}</code><small>${px(m.radius[n]!)}</small><span class="book-corner" style="${`border-radius:var(--radius-${n})`}" aria-hidden="true"></span></div>`,
    )}</div>`,
  type: (m) =>
    html`<div class="book-types">${Object.entries(m.text).map(
      ([ladder, steps]) =>
        html`<section class="book-typegroup" aria-label="${LADDER[ladder] ?? ladder}"><h3>${LADDER[ladder] ?? ladder}</h3><ul class="book-typelist">${Object.entries(
          steps,
        ).map(([step, size]) => {
          const f = faceOf(ladder, step)
          // Drawn at the size it names, on a phone too: the -min step beside it is the one a phone uses. The words are short enough
          // for the widest step to stand on one line at 390.
          return html`<li class="book-typerow"><code>${ladder}-${step}</code><small>${[`${FONT_NAME[f.font]} ${f.weight}`, ...(f.upper ? ['store bogstaver'] : []), `linjehøjde ${da(m.leading[ladder]![step]!)}`].reduce<Html>((line, part) => html`${line} <span class="book-nowrap">· ${part}</span>`, html`${px(size)}`)}</small><span class="book-typesample"${raw(f.upper ? ' data-eyebrow' : '')} style="${`font-size:${size}px;line-height:${m.leading[ladder]![step]};font-family:var(--font-${f.font});font-weight:${f.weight}${f.upper ? ';text-transform:uppercase;color:var(--muted-foreground)' : ''}`}">Vi svarer</span></li>`
        })}</ul></section>`,
    )}</div>`,
}

/** An arrow of a diagram, 32 px: drawn, so it turns with the flow on a phone. */
const ARROW = raw(
  '<svg class="book-arrow" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
)

/** What page 12's card shows: the check as the book tells a reader to run it, "…" for its line per width and theme, and the last two lines a clean run prints. */
export const AUDIT_FLAGS = ['--widths', '390,1440', '--format', 'text']
export const AUDIT_CLEAN = ['0 findings', 'ok: no errors']

/** The picture on a page's first screen (front matter hero:). Drawn from the tokens, never typed. */
const HEROES: Record<string, (m: Model) => Html> = {
  colors: () =>
    html`<div class="book-hero-colors" aria-hidden="true"><span style="background:var(--background);color:var(--foreground)"><b>Grund</b></span><span style="background:var(--foreground);color:var(--background)"><b>Tekst</b></span><span style="background:var(--primary);color:var(--primary-foreground)"><b>Handling</b></span></div>`,
  shapes: (m) =>
    html`<div class="book-hero-shapes" aria-hidden="true">${RADII(m).map((n) => html`<span style="${`border-radius:${m.radius[n]}px`}"><b>${n}</b><small>${px(m.radius[n]!)}</small></span>`)}</div>`,
  spaces: (m) =>
    html`<div class="book-hero-spaces" aria-hidden="true">${Object.values(m.space)
      .filter((_, i) => i % 3 === 0)
      .slice(0, 5)
      .map((v) => html`<span style="${`inline-size:${v * 4}px`}"></span>`)}</div>`,
  logo: () =>
    html`<div class="book-hero-logo"><img src="../brand/forspring/logo.svg" alt="Forspring" height="132"></div>`,
  products: (m) =>
    html`<div class="book-hero-fields" aria-hidden="true">${m.products
      .filter((p) => p !== 'forspring')
      .map(
        (p) =>
          html`<span style="${`background:light-dark(${m.product[p]!.primary.light},${m.product[p]!.primary.dark})`}"></span>`,
      )}</div>`,
  components: () =>
    html`<div class="book-hero-components">${SAMPLES.tag!()}${SAMPLES.signal!()}</div>`,
  language: () =>
    html`<div class="book-hero-language"><p><small>En knap</small>Book et møde</p><p><small>En fejl</small>Vi kunne ikke gemme. Prøv igen om lidt.</p></div>`,
  slide: () =>
    html`<div class="book-hero-slide"><div class="book-slide book-slide-lead"><small>Kundeservice</small><strong>Oplæg til jeres bestyrelse</strong><img src="../brand/forspring/logo.svg" alt="Forspring" height="44"></div></div>`,
  pattern: () =>
    html`<div class="book-hero-pattern" aria-hidden="true">${Array.from({ length: 12 }, () => html`<img src="../brand/forspring/mark.svg" alt="" width="48" height="48">`)}</div>`,
  // The number on a tile is the contrast of that tile's own words on its own surface, in both themes.
  access: (m) => {
    const both = (text: string, on: string) =>
      (['light', 'dark'] as const).map(
        (t) =>
          html`<small>${t === 'light' ? 'lys' : 'mørk'} ${oneDecimal(contrast(m.colors[text]![t], m.colors[on]![t]))}</small>`,
      )
    return html`<div class="book-hero-access" aria-hidden="true"><span style="background:var(--card);color:var(--card-foreground)"><b>Tekst</b>${both('card-foreground', 'card')}</span><span style="background:var(--primary);color:var(--primary-foreground)"><b>Knap</b>${both('primary-foreground', 'primary')}</span><span style="outline:3px solid var(--ring);outline-offset:3px"><b>Tab</b><small>fokus</small></span></div>`
  },
  speed: () =>
    html`<div class="book-hero-speed" aria-hidden="true">${['Ydeevne', 'Tilgængelighed', 'God praksis', 'SEO'].map((l) => html`<span><b>100</b><small>${l}</small></span>`)}<small>Vores mål i Lighthouse</small></div>`,
  audit: () =>
    html`<div class="book-hero-audit" aria-hidden="true"><code>$ ui-audit <span>${AUDIT_FLAGS.slice(0, 2).join(' ')}</span> <span>${AUDIT_FLAGS.slice(2).join(' ')}</span> <span>&lt;adresse&gt;</span></code><code>…</code>${AUDIT_CLEAN.map((line) => html`<code><b>${line}</b></code>`)}</div>`,
  flow: () =>
    html`<div class="book-hero-flow" aria-hidden="true"><span>Beslutning</span>${ARROW}<span>Tokens</span>${ARROW}<span>Bogen</span></div>`,
  type: () =>
    html`<div class="book-hero-type" aria-hidden="true"><span style="font-family:var(--font-display)">Aa<small>Condensed</small></span><span style="font-family:var(--font-sans)">Aa<small>Archivo</small></span><span><code>Aa</code><small>Mono</small></span></div>`,
}

/** The value one `{{spec}}` stands for. Throws a plain Error for an unknown or empty one. */
export function resolvePlaceholder(spec: string, m: Model): string {
  const [kind, a, b] = spec.split(':')
  const need = (ok: boolean, why: string) => {
    if (!ok) throw new Error(why)
  }
  const mode = (v: string | undefined) => {
    need(v === 'light' || v === 'dark', `the mode is light or dark, not "${v ?? ''}"`)
    return v as 'light' | 'dark'
  }
  let out: string | undefined
  switch (kind) {
    case 'color': {
      need(!!a && !!m.colors[a], `no colour role "${a ?? ''}"`)
      out = m.colors[a!]![mode(b)]
      break
    }
    case 'accent': {
      need(!!a && !!m.product[a], `no product "${a ?? ''}"`)
      out = m.product[a!]!.primary[mode(b)]
      break
    }
    case 'contrast': {
      need(
        !!a && !!m.product[a] && (b === undefined || b === 'light' || b === 'dark'),
        `no product "${a ?? ''}"`,
      )
      out = oneDecimal(paperOn(m, a!, b === 'dark' ? 'dark' : 'light'))
      break
    }
    case 'space': {
      need(!!a && m.space[a] !== undefined, `no spacing step "${a ?? ''}"`)
      out = px(m.space[a!]!)
      break
    }
    case 'radius': {
      need(!!a && ['control', 'tile', 'card', 'panel'].includes(a), `no corner "${a ?? ''}"`)
      out = px(m.radius[a!]!)
      break
    }
    case 'type': {
      const [ladder, ...rest] = (a ?? '').split('-')
      const step = rest.join('-')
      const size = m.text[ladder!]?.[step]
      need(size !== undefined, `no type step "${a ?? ''}"`)
      out = px(size!)
      break
    }
    case 'control': {
      need(a === 'height' || a === 'height-small' || a === 'touch', `no control size "${a ?? ''}"`)
      out = px(m.control[a!]!)
      break
    }
    case 'rhythm': {
      need(!!a && m.rhythm[a] !== undefined, `no rhythm step "${a ?? ''}"`)
      out = px(m.rhythm[a!]!)
      break
    }
    case 'breakpoint': {
      need(!!a && m.breakpoint[a] !== undefined, `no breakpoint "${a ?? ''}"`)
      out = px(m.breakpoint[a!]!)
      break
    }
    case 'version':
      need(a === undefined, 'version takes no argument')
      out = VERSION
      break
    case 'motion': {
      const s = a ? m.motion.duration[a] : undefined
      need(a === 'fast' || a === 'base' || a === 'slow', `no duration "${a ?? ''}"`)
      out = `${da(s!)}\u00a0sekunder`
      break
    }
    case 'measure':
      need(a === undefined, 'measure takes no argument')
      out = px(m.layout.measure!)
      break
    default:
      throw new Error(`unknown placeholder "${spec}"`)
  }
  if (!out || /undefined|NaN/.test(out)) throw new Error(`"${spec}" resolves to nothing`)
  return out
}

// --- The prose check --------------------------------------------------------------------------------------------

export type Allowed = { px?: number[]; seconds?: number[]; hex?: string[] }

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b/gi
const NUM = '\\d+(?:[.,]\\d+)?'
// 1920 gange 1080 pixels: the unit at the end belongs to every number in the chain.
const PX = new RegExp(`(${NUM}(?:\\s*(?:gange|×|x)\\s*${NUM})*)\\s*(?:px|pixels?)\\b`, 'gi')
const SEC = new RegExp(`(${NUM})\\s*(?:ms|sekunder?|sek\\.?|s)(?![\\p{L}\\d])`, 'giu')

/** A hex colour, a px value or a seconds/ms value typed in a page's text (README rule 1) that is not on the allowed list.
 *  Fenced code blocks are examples of code and are left out; everything else, front matter and code spans too, is checked. */
export function proseProblems(
  file: string,
  src: string,
  allowed: Allowed,
): { line: number; value: string }[] {
  const out: { line: number; value: string }[] = []
  let fenced = false
  src
    .replace(/\r/g, '')
    .split('\n')
    .forEach((text, i) => {
      if (/^```/.test(text)) {
        fenced = !fenced
        return
      }
      if (fenced) return
      for (const m of text.matchAll(HEX))
        if (!(allowed.hex ?? []).includes(m[0].toLowerCase()))
          out.push({ line: i + 1, value: m[0] })
      for (const m of text.matchAll(PX))
        for (const n of m[1]!.split(/\s*(?:gange|×|x)\s*/i)) {
          const v = Number(n.replace(',', '.'))
          if (!(allowed.px ?? []).includes(v)) out.push({ line: i + 1, value: `${n} px` })
        }
      for (const m of text.matchAll(SEC)) {
        const v = Number(m[1]!.replace(',', '.'))
        if (!(allowed.seconds ?? []).includes(v)) out.push({ line: i + 1, value: m[0] })
      }
    })
  void file
  return out
}

// --- Pages ------------------------------------------------------------------------------------------------------

export type Page = {
  file: string
  slug: string
  n: number
  title: string
  lede: string
  hero?: string
  src: string
  bodyFrom: number
}

export function readPages(dir: string): Page[] {
  const files = readdirSync(dir)
    .filter((f) => /^\d\d-.+\.md$/.test(f))
    .sort()
  const pages = files.map((f): Page => {
    const src = readFileSync(join(dir, f), 'utf8').replace(/\r/g, '')
    const lines = src.split('\n')
    const rel = `brand/book/${f}`
    if (lines[0] !== '---') return fail(rel, 1, 'the page starts with front matter (---)')
    const end = lines.indexOf('---', 1)
    if (end < 0) return fail(rel, 1, 'the front matter is not closed with ---')
    const front: Record<string, string> = {}
    lines.slice(1, end).forEach((l, i) => {
      const m = /^(title|lede|hero): (.+)$/.exec(l)
      if (!m) return fail(rel, i + 2, 'front matter holds only title:, lede: and hero:')
      front[m[1]!] = m[2]!
    })
    for (const k of ['title', 'lede']) if (!front[k]) fail(rel, 1, `front matter has no ${k}`)
    const length = [...front.lede!].length
    if (length > DESCRIPTION_MAX)
      fail(
        rel,
        1,
        `the lede is ${length} characters; it is the page's description too, at most ${DESCRIPTION_MAX}`,
      )
    return {
      file: rel,
      slug: f.replace(/\.md$/, ''),
      n: Number(f.slice(0, 2)),
      title: front.title!,
      lede: front.lede!,
      hero: front.hero,
      src,
      bodyFrom: end + 1,
    }
  })
  pages.forEach((p, i) => {
    if (p.n !== i + 1)
      fail(
        p.file,
        1,
        `the pages are numbered 01, 02, ... with no gap; this one is ${p.n}, expected ${i + 1}`,
      )
  })
  if (!pages.length) throw new BookProblem(`${dir}: no pages (NN-name.md)`)
  return pages
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const slugOf = (t: string) =>
  t
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9æøå]+/g, '-')
    .replace(/^-|-$/g, '')

type Ctx = {
  m: Model
  pages: Page[]
  page: Page
  logos: Record<string, string>
  ids: Set<string>
  links: Link[]
}
type Link = { from: Page; line: number; page: Page | undefined; id: string | undefined }

/** Placeholders in a piece of source text, resolved. A table placeholder is a block of its own: not here. */
function resolveText(c: Ctx, line: number, text: string): string {
  const out = text.replace(/\{\{([^{}]*)\}\}/g, (_, spec: string) => {
    if (spec.startsWith('table:'))
      return fail(c.page.file, line, `{{${spec}}} stands alone on a line`)
    try {
      return resolvePlaceholder(spec, c.m)
    } catch (e) {
      return fail(c.page.file, line, (e as Error).message)
    }
  })
  if (/\{\{|\}\}/.test(out)) fail(c.page.file, line, 'a {{ without its }}')
  return out
}

function inline(c: Ctx, line: number, raw0: string): string {
  const text = resolveText(c, line, raw0)
  const codes: string[] = []
  let t = keepValues(
    text.replace(/`([^`]+)`/g, (_, code: string) => `\u0000${codes.push(code) - 1}\u0000`),
  )
  t = esc(t)
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
    const u = href.replace(/&amp;/g, '&')
    if (/^https:\/\//.test(u)) return `<a href="${esc(u)}">${label}</a>`
    // The one file beside the pages: infra/design-worker/build.sh makes it, and stops when a page links one that is not there.
    if (u === BRAND_ZIP) return `<a href="${u}">${label}</a>`
    const m = /^(\d\d-[^#]+)\.md(?:#(.+))?$/.exec(u)
    const hash = /^#(.+)$/.exec(u)
    if (hash) {
      c.links.push({ from: c.page, line, page: c.page, id: hash[1] })
      return `<a href="#${hash[1]}">${label}</a>`
    }
    if (!m)
      return fail(
        c.page.file,
        line,
        `the link ${u} is neither an https address nor a page (NN-name.md)`,
      )
    const target = c.pages.find((p) => p.slug === m[1])
    c.links.push({ from: c.page, line, page: target, id: m[2] })
    if (!target) return fail(c.page.file, line, `the link ${u} goes to a page that does not exist`)
    return `<a href="${target.slug}.html${m[2] ? `#${m[2]}` : ''}">${label}</a>`
  })
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  return t.replace(/\u0000(\d+)\u0000/g, (_, i: string) => inlineCode(codes[Number(i)]!))
}

/** The longest code that stands on one line of a phone at 390 px. */
const LINE_CODE = 36

/** Code in the text stays on one line. A longer command breaks between its words, never in one, or a phone's page scrolls sideways. */
const inlineCode = (code: string) =>
  code.length > LINE_CODE && code.includes(' ')
    ? `<code class="book-command">${code
        .split(' ')
        .map((word) => `<span class="book-nowrap">${esc(word)}</span>`)
        .join(' ')}</code>`
    : `<code>${esc(code)}</code>`

/** Code whose lines wrap: a name with a hyphen (`var(--leading-content-lede)`, `max-inline-size`) is never split at the hyphen. */
const wholeTokens = (code: string) =>
  code.replace(
    /(?:var\()?[\w-]*\w-[\w-]*\w\)?|(?:var\()?--\w[\w-]*\)?/g,
    (t) => `<span class="book-nowrap">${t}</span>`,
  )

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((x) => x.trim().replace(/\\\|/g, '|'))

const ALLOWED_PAGE_FORMS =
  'only headings (##), paragraphs, lists, tables, bold, code and links (brand/book/README.md)'

/** A page's body as HTML, and the ids of its headings (for the link check). */
function renderBody(c: Ctx): string {
  const p = c.page
  const lines = p.src.split('\n')
  const out: string[] = []
  let i = p.bodyFrom
  let section = p.title
  const codeNames = new Set<string>()
  const at = (k: number) => lines[k] ?? ''
  while (i < lines.length) {
    const l = at(i)
    const ln = i + 1
    if (l.trim() === '') {
      i++
      continue
    }
    let m: RegExpExecArray | null
    if ((m = /^(#{1,6}) (.+)$/.exec(l))) {
      const level = m[1]!.length
      if (level < 2 || level > 4)
        fail(p.file, ln, 'headings are ## to ####; the page title is the h1')
      const text = resolveText(c, ln, m[2]!)
      let id = slugOf(text) || `del-${ln}`
      for (let k = 2; c.ids.has(id); k++) id = `${slugOf(text)}-${k}`
      c.ids.add(id)
      if (level === 2) section = text
      out.push(`<h${level} id="${id}">${inline(c, ln, m[2]!)}</h${level}>`)
      i++
    } else if (/^```/.test(l)) {
      const body: string[] = []
      for (i++; i < lines.length && !/^```/.test(at(i)); i++) body.push(at(i))
      if (i >= lines.length) fail(p.file, ln, 'a ``` block is never closed')
      i++
      // A region a keyboard can reach, named by its section so two code frames on a page are told apart.
      let name = `Kode: ${section}`
      for (let k = 2; codeNames.has(name); k++) name = `Kode ${k}: ${section}`
      codeNames.add(name)
      out.push(
        `<pre class="book-pre" role="region" tabindex="0" aria-label="${esc(name)}"><code>${wholeTokens(esc(body.join('\n')))}</code></pre>`,
      )
    } else if ((m = /^:::(sample|logo) (\S+)$/.exec(l))) {
      if (at(i + 1) !== ':::')
        fail(p.file, ln, `:::${m[1]} ${m[2]} is closed with ::: on the next line`)
      i += 2
      if (m[1] === 'sample') {
        const sample = Object.hasOwn(SAMPLES, m[2]!) ? SAMPLES[m[2]!]! : undefined
        if (!sample)
          fail(
            p.file,
            ln,
            `no sample "${m[2]}"; the samples are ${Object.keys(SAMPLES).join(', ')}`,
          )
        const over = Object.hasOwn(MARKETING_HEADS, m[2]!) ? MARKETING_HEADS[m[2]!] : undefined
        const drawn = String(sample!())
        out.push(
          `<div class="book-sample" data-sample="${m[2]}">${over ? `<div class="band"><h2>${over}</h2>${drawn}</div>` : drawn}</div>`,
        )
      } else {
        const logo = c.logos[`brand/${m[2]}/logo.svg`]
        if (!logo) fail(p.file, ln, `no logo for "${m[2]}" in brand/`)
        out.push(
          `<figure class="book-logo" data-lockup-sample><img src="../brand/${m[2]}/logo.svg" alt="${esc(PRODUCT_NAMES[m[2] as Product] ?? m[2]!)}" height="44"></figure>`,
        )
      }
    } else if ((m = /^\{\{table:([a-z]+)\}\}$/.exec(l.trim()))) {
      const make = Object.hasOwn(TABLES, m[1]!) ? TABLES[m[1]!]! : undefined
      if (!make)
        fail(p.file, ln, `no table "${m[1]}"; the tables are ${Object.keys(TABLES).join(', ')}`)
      out.push(`<div class="book-table">${String(make!(c.m))}</div>`)
      i++
    } else if (/^\|/.test(l)) {
      const rows: string[][] = []
      const start = ln
      for (; i < lines.length && /^\|/.test(at(i)); i++) rows.push(cells(at(i)))
      const sep = rows[1]
      if (!sep || !sep.every((x) => /^:?-+:?$/.test(x)))
        fail(p.file, start, 'a table has a header row and a --- row')
      const width = rows[0]!.length
      rows.forEach((r, k) => {
        if (r.length !== width)
          fail(p.file, start + k, `the row has ${r.length} cells, the header ${width}`)
      })
      if (rows[0]!.join('|') === 'Ikke|Men') {
        const t = rows.slice(2).map((r, k) => {
          const wrong = r[0]!.replace(/^\{wrong\} /, '')
          return `<div class="book-dd"><div class="book-do"><b>Sådan</b><p class="book-say">${inline(c, start + 2 + k, r[1]!)}</p></div><div class="book-dont" data-example-wrong><b>Ikke sådan</b><p class="book-say">${inline(c, start + 2 + k, wrong)}</p></div></div>`
        })
        out.push(`<div class="book-pairs">${t.join('')}</div>`)
        continue
      }
      out.push(
        `<div class="book-table">${String(
          table({
            label: rows[0]!.join(', '),
            columns: rows[0]!.map((label, k) => ({
              label: raw(inline(c, start, label)),
              num: /-:$/.test(sep![k]!),
            })),
            rows: rows.slice(2).map((r, k) =>
              r.map((x) =>
                // A cell that starts with {wrong} is an example of what not to write: the one escape hatch of the text rules.
                x.startsWith('{wrong} ')
                  ? (raw(
                      `<span data-example-wrong>${inline(c, start + 2 + k, x.slice(8))}</span>`,
                    ) as Content)
                  : (raw(inline(c, start + 2 + k, x)) as Content),
              ),
            ),
          }),
        )}</div>`,
      )
    } else if (/^- /.test(l) || /^\d+\. /.test(l)) {
      const ordered = /^\d+\. /.test(l)
      const items: string[] = []
      for (; i < lines.length && (ordered ? /^\d+\. / : /^- /).test(at(i)); i++)
        items.push(`<li>${inline(c, i + 1, at(i).replace(ordered ? /^\d+\. / : /^- /, ''))}</li>`)
      const tagName = ordered ? 'ol' : 'ul'
      out.push(`<${tagName} class="prose">${items.join('')}</${tagName}>`)
    } else if (/^(>|!\[|<)/.test(l)) {
      fail(p.file, ln, `this form is not used: ${ALLOWED_PAGE_FORMS}`)
    } else {
      const para: string[] = []
      for (
        ;
        i < lines.length &&
        at(i).trim() !== '' &&
        !/^(#|\||- |\d+\. |:::|```|\{\{table:)/.test(at(i));
        i++
      )
        para.push(inline(c, i + 1, at(i)))
      out.push(`<p class="prose">${para.join(' ')}</p>`)
    }
  }
  return pairUp(out).join('\n')
}

/**
 * The one text+example pair of the book (the component every page uses; no page has its own layout).
 * Two modes, chosen by ONE rule from the content, never by page:
 *   side  the text on the left, the examples stacked on the right (from 1100 px; stacked below).
 *   stack the text on top across the width, the examples below in the same two columns as "side"
 *         (so every example starts at the same x as on every other pair), equal row height.
 * "stack" when there are 2+ examples and the text is short next to them (no empty block beside a short text);
 * otherwise "side" (a long text or list stays beside its examples, nothing is left empty on the right).
 * Text weight is estimated in lines: 60 characters per line, 1.5 lines of space per block, 1 per list item.
 */
function pairMode(text: string[], art: string[]): 'side' | 'stack' {
  if (art.length < 2 || art.some((x) => x.startsWith('<figure'))) return 'side'
  const plain = text
    .filter((x) => !x.startsWith('<h2'))
    .map((x) =>
      x
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
  const lines =
    plain.reduce((n, t) => n + Math.ceil(t.length / 60) + 1.5, 0) +
    text.join('').split('<li').length -
    1
  return lines < art.length * 9 * 0.5 ? 'stack' : 'side'
}

const WIDE_SAMPLES = ['slides', 'steps', 'pricing']

/**
 * The heading a marketing page has over these cards (page 12). The sample shows it, so the cards' titles stand under a larger h2 as
 * they do there, not under the book's own smaller one. The code under the sample is the cards alone.
 */
const MARKETING_HEADS: Record<string, string> = { steps: 'Tre trin', pricing: 'Priser' }

/**
 * Code longer than this, and a whole page to copy, takes the page's width, in its own place among the text: beside it the text's column would be empty for a
 * screen or more. The words before the code lead to it ("Kopiér den og byg videre") and the notes about it come after.
 */
const LONG_CODE = 40

/**
 * The page's blocks in class-less <section>s, so the kit's own rhythm sets them the section step apart: one per h2 with what
 * follows it, and one for what stands before the first h2. A section that holds a sample or a logo becomes a pair (see pairMode).
 */
function pairUp(out: string[]): string[] {
  const res: string[] = []
  let k = 0
  while (k < out.length) {
    let e = k + 1
    while (e < out.length && !out[e]!.startsWith('<h2')) e++
    const sec = out.slice(k, e)
    const isArt = (x: string) =>
      x.startsWith('<div class="book-sample"') ||
      x.startsWith('<pre class="book-pre"') ||
      x.startsWith('<figure class="book-logo"') ||
      x.startsWith('<div class="book-table"><div class="book-radii"') ||
      x.startsWith('<div class="book-table"><div class="book-spaces"')
    const art = sec.filter(isArt)
    const longCode = art.some(
      (x) =>
        x.startsWith('<pre') &&
        (x.split('\n').length > LONG_CODE || x.includes('<code>&lt;!doctype html')),
    )
    // A sample of a whole page width (slides, three cards in a row) takes the page's width: in a pair's column it would be a third.
    if (
      longCode ||
      !art.length ||
      art.some((x) => WIDE_SAMPLES.some((w) => x.includes(`data-sample="${w}"`)))
    )
      res.push(`<section>${sec.join('\n')}</section>`)
    else
      res.push(
        `<section><div class="book-pair" data-mode="${pairMode(
          sec.filter((x) => !isArt(x)),
          art,
        )}"><div class="book-pair-text">${sec.filter((x) => !isArt(x)).join('\n')}</div><div class="book-pair-art">${art.join('\n')}</div></div></section>`,
      )
    k = e
  }
  return res
}

const BOOK_CSS = `
.book-pair-art .book-stack { max-inline-size: none; }
.book-pair-art .book-sample { max-inline-size: none; }
/* Two notices side by side, one when two do not fit: under 17rem a notice's words wrap below its icon. */
.book-sample[data-sample="notice"] .book-stack { grid-template-columns: repeat(auto-fit, minmax(min(100%, max(17rem, (100% - var(--space-3)) / 2)), 1fr)); }
.book-rolegrid.book-chartgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (min-width: 700px) { .book-rolegrid.book-chartgrid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.book-chart-sm { display: none; }
@media (max-width: 700px) { .book-chart-lg { display: none; } .book-chart-sm { display: block; } }
.book-mini { inline-size: 100%; max-inline-size: none; }
.book-hero-spaces { display: grid; gap: var(--space-2); align-content: center; padding: var(--space-6); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.book-hero-spaces span { display: block; block-size: var(--space-4); max-inline-size: 100%; background: var(--primary); border-radius: var(--radius-control); }
.book-sources { display: grid; gap: var(--space-3); }
.book-sources div { display: grid; gap: var(--space-1); padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.book-sources small { color: var(--muted-foreground); }
.book-poster { background: var(--primary); color: var(--primary-foreground); display: grid; align-content: space-between; gap: var(--space-6); aspect-ratio: 4 / 3; padding: var(--space-6); border-radius: var(--radius-card); }
.book-poster strong { font-family: var(--font-display); font-size: var(--text-content-h1-min); line-height: var(--leading-content-h1); color: var(--primary-foreground); }
.book-poster code { color: inherit; }
/* The whole logo in one colour: the file as a mask over --primary-foreground. */
.book-poster-logo { block-size: 70px; inline-size: 100%; background: var(--primary-foreground); -webkit-mask: url(../brand/forspring/logo.svg) left / contain no-repeat; mask: url(../brand/forspring/logo.svg) left / contain no-repeat; }
.book-padbox { display: grid; gap: var(--space-3); }
.book-padinner { border: 1px dashed var(--primary); background: color-mix(in srgb, var(--primary) 12%, transparent); border-radius: var(--radius-card); }
.book-padinner span { display: block; background: var(--card); }
.book-padbox small { color: var(--muted-foreground); }
.book-row.book-tight { gap: 0; }
.book-tiny { padding: 0 var(--space-1); font-size: 11px; border: 1px solid var(--border); }
/* The hero art of page 09: one title slide drawn at 16:9 in the title slide's own order (the slides themselves are SLIDE_CSS, what a reader copies). */
.book-slide { position: relative; overflow: hidden; }
.book-slide-lead { justify-items: start; }
/* As .slide-logo: the file's free space on the left, a sixth of its height, stands outside the line the title starts on. */
.book-slide-lead img { block-size: 44px; inline-size: auto; transform: translateX(calc(44px / -6)); }
.book-clear { display: grid; gap: var(--space-3); }
.book-clearbox { position: relative; justify-self: start; max-inline-size: 100%; outline: 1px dashed var(--primary); background: color-mix(in srgb, var(--primary) 10%, transparent); }
.book-clearbox img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.book-clearinner { position: absolute; background: var(--card); outline: 1px dotted var(--muted-foreground); }
.book-outline .fill { fill: none; stroke: var(--foreground); stroke-width: 10; }
.book-outline .coil { fill: none; stroke: var(--foreground); }
.book-addon { position: relative; display: inline-block; }
.book-addon-mark { position: absolute; inset-block-start: calc(-1 * var(--space-1)); inset-inline-end: calc(-1 * var(--space-3)); color: var(--primary); font-size: var(--text-content-h2); line-height: 1; }
.book-twotone { display: inline-flex; align-items: center; gap: var(--space-2); font-family: var(--font-display); font-weight: 900; font-size: var(--text-content-h1-min); line-height: 1; }
.book-twotone span span:last-child { color: var(--primary); }
.book-corner-mark { display: grid; place-items: start; justify-self: stretch; block-size: var(--space-16); padding: var(--space-2); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--background); }
.book-fakefield { display: flex; align-items: center; block-size: var(--control-height); padding-inline: var(--space-3); border: 1px solid var(--input); border-radius: var(--radius-control); background: var(--card); color: var(--muted-foreground); }
.book-nowrap { white-space: nowrap; }
/* Code wraps inside its frame at every width, so every character of a line is on the screen and in a screenshot:
   a break is only where the line meets the frame's padding, never a cut. Were a line ever wider than the frame it would scroll,
   and the edge shadows (the kit's .table-wrap cue) would show it; the frame is a named region a keyboard reaches.
   The frame and the code in it have ONE font: with the browser's own monospace on the frame and Space Mono in the code, a line's
   height came from both, and a later layout made every line up to 1 px taller, so the page grew after it had loaded. */
.book-pre { max-inline-size: 100%; overflow-x: auto; padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); font: 400 var(--text-chrome-meta)/var(--leading-chrome-meta) var(--font-mono); white-space: pre-wrap; overflow-wrap: anywhere;
  background:
    linear-gradient(to right, var(--card) 30%, transparent) left / var(--space-10) 100% no-repeat local,
    linear-gradient(to left, var(--card) 30%, transparent) right / var(--space-10) 100% no-repeat local,
    radial-gradient(farthest-side at 0 50%, color-mix(in srgb, var(--foreground) 22%, transparent), transparent) left / var(--space-3) 100% no-repeat scroll,
    radial-gradient(farthest-side at 100% 50%, color-mix(in srgb, var(--foreground) 22%, transparent), transparent) right / var(--space-3) 100% no-repeat scroll,
    var(--card); }
.book-pre code { font: inherit; white-space: inherit; overflow-wrap: inherit; }
.book-bar { margin-inline: calc(-1 * var(--space-5)); margin-block: calc(-1 * var(--space-5)); overflow: hidden; border-radius: var(--radius-card); }
.book-bar .bar { border-bottom: 0; }
.book-rhythm { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); align-items: end; }
.book-rhythm-step { display: grid; gap: var(--space-1); justify-items: start; }
.book-rhythm-pair { display: grid; inline-size: 100%; border-radius: var(--radius-card); background: color-mix(in srgb, var(--primary) 22%, transparent); }
.book-rhythm-pair span { display: block; block-size: var(--space-6); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--background); }
.book-rhythm small, .book-ctl small, .book-bps small { color: var(--muted-foreground); }
.book-ctl { display: grid; gap: var(--rhythm-field); }
.book-ctl small + .book-row { margin-block-start: var(--rhythm-stack); }
.book-bps { display: grid; gap: var(--space-3); }
.book-bp { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-1); }
.book-bp-bar { display: block; block-size: var(--space-3); border-radius: var(--radius-control); background: var(--primary); }
.book-bp small { font-variant-numeric: tabular-nums; }
.book-clear small { color: var(--muted-foreground); }
.book-pair-art:has(.book-logo) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
.book-pairs { display: grid; gap: var(--space-4); row-gap: var(--space-8); max-inline-size: none; }
.book-logobox { display: grid; place-items: center; block-size: calc(var(--space-16) + var(--space-10)); padding-inline: var(--space-2); }
.book-pattern { display: grid; grid-template-columns: repeat(6, 1fr); gap: var(--space-3); justify-items: center; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.book-rolegrid { grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); }
@media (min-width: 1100px) { .book-roles > .book-rolegrid, .book-radii { grid-template-columns: repeat(4, 1fr); } }
.book-hero-shapes span { max-inline-size: 8rem; justify-self: center; inline-size: 100%; }
.book-hero-type small { font-family: var(--font-sans); font-size: var(--text-chrome-label); overflow-wrap: anywhere; text-align: center; max-inline-size: 100%; }
.book-hero-type code { font-size: inherit; }
.book-hero-type { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.book-hero-type span { min-inline-size: 0; font-size: var(--text-marketing-h1-min); }
.book-hero-type span { display: grid; place-items: center; align-content: center; gap: var(--space-1); }
.book-cards li:last-child { grid-column: 1 / -1; }
.book-product:first-child { grid-column: span 2; }
.book-spacerow { grid-template-columns: 3rem 7rem 5rem; }
.book-arrow { flex: 0 0 auto; }
@media (max-width: 700px) {
  .book-product:first-child { grid-column: auto; }
}
.book-box { display: grid; place-items: center; min-block-size: var(--space-12); background: var(--card); border-radius: var(--radius-card); }
.book-box-full { border: 1px solid var(--foreground); }
.book-box-half { border: 1px solid var(--foreground); border-inline-end: 0; border-block-end: 0; }
.book-hero-fields { display: grid; grid-template-columns: repeat(6, 1fr); gap: var(--space-3); }
.book-hero-fields span { aspect-ratio: 1 / 2; border-radius: var(--radius-card); }
.book-products { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: var(--space-4); }
.book-product { display: grid; gap: var(--rhythm-stack); align-content: start; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
/* As .slide-logo: the figure starts where the text around it starts. */
.book-product img, .book-logo img { transform: translateX(calc(44px / -6)); }
.book-product img { display: block; max-inline-size: 100%; block-size: 44px; inline-size: auto; }
.book-productcol { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-1) 0; }
.book-productcol .book-rolefield { grid-column: 1 / -1; }
.book-product small { color: var(--muted-foreground); }
.book-more > summary { cursor: pointer; padding-block: var(--space-2); font-weight: 600; }
.book-more[open] > summary { margin-block-end: var(--space-5); }
.book-role code { overflow-wrap: anywhere; white-space: normal; }
.book-typerow { grid-template-columns: minmax(11rem, 14rem) minmax(0, 1fr); align-items: baseline; column-gap: var(--space-6); }
.book-typerow > code { grid-column: 1; grid-row: 1; }
.book-typerow > small { grid-column: 1; grid-row: 2; }
.book-typerow > .book-typesample { grid-column: 2; grid-row: 1 / span 2; }
@media (max-width: 700px) { .book-typerow { grid-template-columns: minmax(0, 1fr); } .book-typerow > * { grid-column: 1; grid-row: auto; } .book-typerow > .book-typesample { grid-column: 1; grid-row: auto; } }
.book-hero-art { grid-template-columns: minmax(0, 1fr); }
/* The same two columns and gap as .book-pair, so the top card starts where every card below it starts. */
@media (min-width: 1100px) { .book-hero-art { grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); gap: var(--space-8); } }
.book-say { margin: 0; font-size: var(--text-content-lede); line-height: var(--leading-content-lede); color: var(--foreground); }
.book-faint { opacity: .35; }
.book-dot { display: inline-block; inline-size: var(--space-5); block-size: var(--space-5); border-radius: 50%; background: var(--danger); }
.book-chart-dark { display: none; }
@media (prefers-color-scheme: dark) { .book-chart-light { display: none; } .book-chart-dark { display: block; } }
[data-theme="dark"] .book-chart-light { display: none; }
[data-theme="dark"] .book-chart-dark { display: block; }
[data-theme="light"] .book-chart-light { display: block; }
[data-theme="light"] .book-chart-dark { display: none; }
.book-figure { margin: 0; display: grid; gap: var(--space-3); }
.book-figure svg { max-inline-size: 100%; block-size: auto; }
/* Under the chart's own words: chartSvg() sets its text space-4 in from its edge. */
.book-figure figcaption { padding-inline: var(--space-4); color: var(--muted-foreground); }
.book-mini { border-collapse: collapse; max-inline-size: 22rem; }
.book-mini th, .book-mini td { text-align: start; padding: var(--space-1) var(--space-3); border-block-end: 1px solid var(--border); }
.book-icons { display: flex; flex-wrap: wrap; gap: var(--space-3) var(--space-6); }
.book-icon { display: inline-flex; align-items: center; gap: var(--space-2); }
.book-icon b { font-weight: 400; }
.book-dd { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--space-4); }
.book-do, .book-dont { display: grid; gap: var(--space-3); align-content: start; padding: var(--space-4); border-radius: var(--radius-card); background: var(--card); border: 1px solid var(--border); }
.book-do { border-color: var(--success); }
.book-dont { border-color: var(--danger); }
.book-dd small { color: var(--muted-foreground); }
/* the text+example pair: one grid (columns 1fr 1.3fr), two modes (data-mode), one gap token; the space between blocks is the rhythm's (below) */
.book-pair { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--rhythm-stack); }
/* The rhythm: sections stand the section step apart (the kit's), the blocks of a section the stack step, a heading binds to what follows it. */
main > section > *, .book-pair-text > * { margin-block: 0; }
main > section > * + *, .book-pair-text > * + * { margin-block-start: var(--rhythm-stack); }
main > section > :is(h2, h3, h4) + *, .book-pair-text > :is(h2, h3, h4) + * { margin-block-start: var(--rhythm-field); }
main small { font-size: var(--text-content-small); line-height: var(--leading-content-small); }
.book-pair-art { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--rhythm-stack); align-content: start; }
@media (min-width: 1100px) { main > section > ul.prose:has(> li:nth-child(6)) { column-count: 2; column-gap: var(--space-8); max-inline-size: none; } main > section > ul.prose:has(> li:nth-child(6)) > li { break-inside: avoid; max-inline-size: var(--layout-measure); } }
@media (min-width: 1100px) {
  .book-pair { grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); column-gap: var(--space-8); align-items: start; }
  .book-pair[data-mode="stack"] { align-items: stretch; }
  .book-pair[data-mode="stack"] > .book-pair-text { grid-column: 1 / -1; }
  .book-pair[data-mode="stack"] > .book-pair-art { display: contents; }
  .book-pair[data-mode="stack"] > .book-pair-art > .book-sample { display: grid; align-content: center; }
}
.book-pair-art > * { margin-block: 0; }
.book-hero-access b { color: inherit; }
.book-hero-shapes span { display: grid; place-items: center; align-content: center; gap: var(--space-1); }
.book-hero-shapes small { color: var(--muted-foreground); }
.book-hero-logo, .book-hero-products, .book-hero-components, .book-hero-language, .book-hero-slide { padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.book-hero-logo img { max-inline-size: 100%; block-size: auto; display: block; }
.book-hero-products { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: var(--space-5); align-items: center; }
.book-hero-products img { display: block; max-inline-size: 100%; }
.book-hero-components { display: grid; gap: var(--space-4); }
.book-hero-language { display: grid; gap: var(--space-4); }
.book-hero-language p { margin: 0; font-size: var(--text-content-h3); line-height: var(--leading-content-h3); color: var(--foreground); }
.book-hero-language small { display: block; color: var(--muted-foreground); }
.book-hero-slide { padding: 0; border: 0; background: none; }
.book-hero-pattern { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-4); justify-items: center; padding: var(--space-6); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.book-hero-access, .book-hero-speed { display: grid; grid-template-columns: repeat(auto-fit, minmax(6rem, 1fr)); gap: var(--space-3); }
.book-hero-speed { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.book-hero-speed > small { grid-column: 1 / -1; color: var(--muted-foreground); }
@media (max-width: 700px) { .book-hero-speed { grid-template-columns: repeat(2, 1fr); } }
.book-hero-access span, .book-hero-speed span { display: grid; place-items: center; align-content: center; gap: var(--space-1); aspect-ratio: 1; border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
@media (max-width: 700px) { .book-hero-speed span { aspect-ratio: 2 / 1; } }
.book-hero-access b { font-family: var(--font-display); font-size: var(--text-content-h2); line-height: var(--leading-content-h1); }
.book-hero-speed b { font-family: var(--font-display); font-size: var(--text-content-h1-min); line-height: var(--leading-content-h1); }
.book-hero-audit { display: grid; gap: var(--space-2); padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); color: var(--foreground); }
.book-hero-audit code, .book-hero-audit b { color: inherit; white-space: normal; }
.book-hero-flow { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
.book-hero-flow span { flex: 1; text-align: center; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); font-family: var(--font-display); font-size: var(--text-content-h2); }
/* On a phone the flow runs down: after the rules above, so its boxes take the full width, all three alike, and stay low. */
@media (max-width: 700px) {
  .book-hero-flow { flex-direction: column; align-items: stretch; gap: var(--space-1); }
  .book-hero-flow span { flex: none; padding: var(--space-3); }
  .book-arrow { transform: rotate(90deg); align-self: center; }
}
.book-hero-audit code span { white-space: nowrap; }
.book-spaces, .book-radii { display: grid; gap: var(--space-2); }
.book-spaces { max-inline-size: 36rem; }
.book-radii { grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr)); gap: var(--space-4); }
.book-radius { display: grid; gap: var(--space-1); }
.book-spacerow { display: grid; grid-template-columns: 3rem 7rem 5rem; align-items: center; gap: var(--space-3); }
.book-spacerow small, .book-radius small { color: var(--muted-foreground); }
.book-hero-shapes { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-3); }
.book-hero-shapes span { aspect-ratio: 1; border: 2px solid var(--primary); background: var(--card); }
.book-cards { list-style: none; padding: 0; margin: var(--rhythm-section) 0 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: var(--space-4); }
/* The whole card is the page's link: the link holds the heading and its ::after covers the card. */
.book-cards li { position: relative; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.book-cards li:hover { border-color: var(--primary); }
.book-cards a { color: inherit; text-decoration: none; }
.book-cards a::after { content: ""; position: absolute; inset: 0; }
.book-cards a { display: block; }
.book-cards p { margin: 0; }
.book-build { display: block; margin-block-start: var(--rhythm-section); color: var(--muted-foreground); }
.has-menu .wrap { max-width: 1600px; }
.app > main { max-width: 100%; }
/* From the top, not centred: the title starts at the same height on every page, whatever stands beside it. */
.book-hero { display: grid; gap: var(--space-8); align-items: start; }
.book-hero-colors { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-3); }
.book-hero-colors b { color: inherit; }
.book-hero-colors span { border-color: color-mix(in srgb, var(--foreground) 35%, transparent) !important; display: flex; align-items: flex-end; aspect-ratio: 3 / 4; padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); font-family: var(--font-display); font-size: var(--text-content-h2); }
.book-hero-type { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-3); }
.book-hero-type span { display: grid; place-items: center; aspect-ratio: 1; border: 1px solid var(--border); border-radius: var(--radius-card); font-size: var(--text-marketing-h1-min); background: var(--card); }
.book-roles, .book-types { display: grid; gap: var(--space-8); max-inline-size: none; }
.book-rolegroup h3, .book-typegroup h3 { margin: 0 0 var(--space-3); }
.book-rolegrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: var(--space-4); }
.book-role { display: grid; gap: var(--space-1); align-content: start; }
.book-rolefield { display: block; inline-size: 100%; block-size: var(--space-12); border: 1px solid var(--border); border-radius: var(--radius-card); }
.book-role small, .book-typerow small { color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
.book-typelist { list-style: none; margin: 0; padding: 0; }
.book-typerow { display: grid; gap: var(--space-1); padding-block: var(--space-3); border-block-end: 1px solid var(--border); }
.book-typesample { overflow-wrap: anywhere; }
.book-prose-wide { max-inline-size: 100%; }
.book-sample { max-inline-size: 75rem; padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); display: grid; gap: var(--space-4); }
/* On a phone a sample gives its example the room a page's own gutter would: the table sample's row button fits its frame at 390. */
@media (max-width: 560px) { .book-sample { padding: var(--space-4); } .book-bar { margin: calc(-1 * var(--space-4)); } }
.book-row { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; }
.book-stack > * { margin-block: 0; }
.book-stack { display: grid; gap: var(--space-3); max-inline-size: var(--layout-measure); }
.book-swatch { display: inline-block; inline-size: var(--space-5); block-size: var(--space-5); border-radius: var(--radius-control); border: 1px solid var(--border); vertical-align: middle; margin-inline-end: var(--space-2); }
.book-space { display: inline-block; block-size: var(--space-3); background: var(--primary); }
.book-corner { display: inline-block; inline-size: var(--space-16); block-size: var(--space-16); border: 2px solid var(--primary); }
.book-table code { white-space: nowrap; }
.book-slide { aspect-ratio: 16 / 9; display: grid; align-content: center; gap: var(--space-2); padding: var(--space-5); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--background); }
.book-slide small { color: var(--muted-foreground); }
.book-slide-lead strong { font-family: var(--font-display); font-size: var(--text-content-h1); line-height: 1.05; }
@media (max-width: 560px) { .book-slide-lead strong { font-size: var(--text-marketing-h3); } }
.book-logo { margin: 0; }
.book-logo img { display: block; block-size: 44px; inline-size: auto; max-inline-size: none; }
.book-table { overflow-x: auto; max-inline-size: 75rem; }
.book-pager { max-inline-size: 75rem; display: flex; justify-content: space-between; gap: var(--space-4); margin-block-start: var(--rhythm-section); flex-wrap: wrap; }
main .prose code { white-space: nowrap; }
main .prose code.book-command { white-space: normal; }
.book-code code { font-family: var(--font-mono); font-size: var(--text-content-body); }
.book-contents { list-style: none; padding: 0; display: grid; gap: var(--space-4); max-inline-size: var(--layout-measure); }
.book-contents li { display: grid; gap: var(--space-1); }
`

/** How the book places the marketing and slide samples (not part of what a reader copies). */
const SAMPLE_CSS = `.book-sample .slides { grid-template-columns: repeat(auto-fill, minmax(min(100%, 28rem), 1fr)); }
.book-sample .slides { align-items: stretch; justify-items: stretch; }
.book-slide-type { display: grid; grid-template-rows: auto 1fr; gap: var(--space-2); align-items: stretch; justify-items: stretch; }
.book-slide-type > small { color: var(--muted-foreground); }
.book-sample .band { padding-block: 0; }
.book-sample .band > * { margin-block: 0; }
.book-sample .band > * + *, .book-sample .hero > * + * { margin-block-start: var(--rhythm-flow); }`

/** The pages that have a share image: the contents page and every page of the book. */
export const sharedPages = (root = ROOT): Shared[] => [
  CONTENTS,
  ...readPages(join(root, 'brand', 'book')),
]

/** Every page, the contents page and the page for a wrong address, as { 'book/<slug>.html': html }. */
export function renderBook(o: { root?: string; allowed?: Allowed } = {}): Record<string, string> {
  const root = o.root ?? ROOT
  const dir = join(root, 'brand', 'book')
  const allowed: Allowed =
    o.allowed ?? JSON.parse(readFileSync(join(dir, 'allowed-numbers.json'), 'utf8'))
  const m = model(join(root, 'tokens'))
  const pages = readPages(dir)
  const logos = brandSvgs(m, readWordmarks(root))
  const problems: string[] = []
  for (const p of pages)
    for (const h of proseProblems(p.file, p.src, allowed))
      problems.push(
        `${p.file}:${h.line}: ${h.value} is a value typed in the text; write a placeholder (brand/book/README.md) or add it to allowed-numbers.json`,
      )
  if (problems.length) throw new BookProblem(problems.join('\n'))

  const ctxs = pages.map((page): Ctx => ({ m, pages, page, logos, ids: new Set(), links: [] }))
  const bodies = ctxs.map((c) => renderBody(c))
  // Links to a heading must find it.
  for (const c of ctxs)
    for (const l of c.links) {
      if (!l.id) continue
      const target = ctxs[pages.indexOf(l.page!)]!
      if (!target.ids.has(l.id))
        fail(
          l.from.file,
          l.line,
          `the link goes to #${l.id}, which is not a heading of ${l.page!.slug}`,
        )
    }

  // The pages link each other and the kit's files by relative paths, so the book also reads from a folder (pnpm demo). The page
  // for a wrong address is served at any depth, so its paths start at the site's root (D-289).
  const FOLDER = { up: '../', home: 'index.html', page: (slug: string) => `${slug}.html` }
  const SITE_ROOT = { up: '/', home: '/', page: (slug: string) => `/${slug}` }
  const styles = (up: string) =>
    raw(
      `<link rel="stylesheet" href="${up}tokens.css"><link rel="stylesheet" href="${up}fonts.css"><link rel="stylesheet" href="${up}components.css"><style>${BOOK_CSS}\n${MARKETING_CSS}\n${SLIDE_CSS}\n${SAMPLE_CSS}</style>`,
    )
  const about = (p: Shared & { lede: string }) => {
    const url = `${SITE}/${p.slug === CONTENTS.slug ? '' : p.slug}`
    return html`<meta name="description" content="${p.lede}"><link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:title" content="${p.title} · Forspring"><meta property="og:description" content="${p.lede}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}/share/${p.slug}.png"><meta name="twitter:card" content="summary_large_image">`
  }
  const wrap = (
    title: string,
    body: Content,
    o: { paths: typeof FOLDER; current?: string; head?: Content },
  ) =>
    String(
      shell({
        lang: 'da',
        title,
        productLabel: 'designbog',
        homeLabel: 'Forspring designbog, indhold',
        home: o.paths.home,
        brandBase: `${o.paths.up}brand/`,
        head: html`${o.head ?? ''}${styles(o.paths.up)}`,
        menu: {
          label: 'Designbogen',
          toggle: 'Menu',
          groups: [
            {
              items: [
                { label: 'Indhold', href: o.paths.home, current: o.current === CONTENTS.slug },
                ...pages.map((p) => ({
                  label: p.title,
                  href: o.paths.page(p.slug),
                  current: o.current === p.slug,
                })),
              ],
            },
          ],
        },
        footer: [{ label: 'forspring.ai', href: 'https://forspring.ai' }],
        body: html`${body}${raw(`<small class="book-build">Kit v${VERSION}<!--build--></small>`)}`,
      }),
    ) + '\n'

  const files: Record<string, string> = {}
  pages.forEach((p, k) => {
    const prev = pages[k - 1]
    const next = pages[k + 1]
    const pager = html`<nav class="book-pager" aria-label="Sider">${prev ? html`<a href="${prev.slug}.html">← ${prev.title}</a>` : html`<a href="index.html">← Indhold</a>`}${next ? html`<a href="${next.slug}.html">${next.title} →</a>` : ''}</nav>`
    files[`book/${p.slug}.html`] = wrap(
      p.title,
      html`<header class="book-hero${p.hero ? ' book-hero-art' : ''}"><div><h1>${p.title}</h1><p class="lede prose">${p.lede}</p></div>${p.hero ? HEROES[p.hero]!(m) : ''}</header>${raw(bodies[k]!)}${pager}`,
      { paths: FOLDER, current: p.slug, head: about(p) },
    )
  })
  files['book/index.html'] = wrap(
    CONTENTS.title,
    html`<header class="book-hero book-hero-art"><div><h1>${CONTENTS.title}</h1><p class="lede prose">${CONTENTS.lede}</p></div>${HEROES.colors!(m)}</header><ol class="book-cards">${pages.map((p) => html`<li><a href="${p.slug}.html"><h2>${p.title}</h2></a><p>${p.lede}</p></li>`)}</ol>`,
    { paths: FOLDER, current: CONTENTS.slug, head: about(CONTENTS) },
  )
  // What the Worker answers a wrong address with (not_found_handling: 404-page). No page of the book: not in the menu or the order.
  files['book/404.html'] = wrap(
    'Siden findes ikke',
    html`<header class="book-hero"><div><h1>Siden findes ikke</h1><p class="lede prose">Adressen passer ikke til en side i bogen.</p>${actions({ primary: button({ label: 'Gå til indholdet', href: '/' }) })}</div></header>`,
    { paths: SITE_ROOT },
  )
  return files
}

/** Writes dist/book/. */
export function writeBook(root = ROOT): string[] {
  const files = renderBook({ root })
  rmSync(join(root, 'dist', 'book'), { recursive: true, force: true })
  mkdirSync(join(root, 'dist', 'book'), { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, 'dist', name), text)
  return Object.keys(files)
}

if (import.meta.main) {
  try {
    const names = writeBook()
    console.log(
      `dist/book/: ${names.length} pages (${names.map((n) => n.replace('book/', '')).join(', ')})`,
    )
    if (process.env.BRAND_PNG === '1') {
      await renderShareImages(ROOT, sharedPages())
      console.log('brand/book/share/: every share image drawn')
    }
  } catch (e) {
    if (!(e instanceof BookProblem)) throw e
    console.error(e.message)
    process.exit(1)
  }
}
