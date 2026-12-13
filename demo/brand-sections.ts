// The brand guide's second half (the redesign, 4 Dec 2026): type, components in context, voice and downloads. Like the first
// half (brand-visual.ts) each section opens with a picture, then the rule, then the detail, and every value comes from the
// package: the sizes from tokens/geometry.json, the components from src/html.ts, the voice from brand/voice.md.

import { MODES, type Mode } from '../src/emit.ts'
import { button, field, type Html, html, notice, raw, tag } from '../src/html.ts'
import { publicText } from './brand-guide.ts'
import { markdown } from './markdown.ts'

type Geometry = {
  text: Record<string, Record<string, { $value: { value: number } }>>
  leading: Record<string, Record<string, { $value: number }> | { $value: number }>
}

const between = (src: string, from: RegExp, to: RegExp) => {
  const a = src.search(from)
  const rest = src.slice(a)
  const b = rest.slice(1).search(to)
  return b < 0 ? rest : rest.slice(0, b + 1)
}

// --- Type -------------------------------------------------------------------------------------------------------------

const CONTENT_STEPS: { step: string; name: string; display: boolean }[] = [
  { step: 'h1', name: 'Page title', display: true },
  { step: 'h2', name: 'Section', display: true },
  { step: 'h3', name: 'Subsection', display: true },
  { step: 'lede', name: 'Lede', display: false },
  { step: 'body', name: 'Body', display: false },
  { step: 'small', name: 'Small', display: false },
]

export function typeSection(g: Geometry, voice: string): Html {
  // A Danish sample: the first approved Danish line in the voice (its "Danish" part), word for word.
  const danish = /^\s*- "([^"]+)"/m.exec(between(voice, /^## 5\. Danish/m, /^## /m))?.[1] ?? ''
  const size = (ladder: string, step: string) => g.text[ladder]![step]!.$value.value
  const lead = (ladder: string, step: string) =>
    (g.leading[ladder] as Record<string, { $value: number }>)[step]!.$value
  return html`<div class="bg-specimens">
<figure class="bg-specimen bg-specimen-display" data-specimen><p class="bg-specimen-big">Forspring</p><figcaption><strong>Archivo Condensed</strong> · 700 to 900 · headings and the wordmark</figcaption>
<p class="bg-glyphs bg-display">ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ<br>abcdefghijklmnopqrstuvwxyzæøå 0123456789</p></figure>
<figure class="bg-specimen"><p class="bg-specimen-aa">Aa</p><figcaption><strong>Archivo</strong> · 100 to 900 · running text and the interface</figcaption>
<p class="bg-danish" lang="da">${danish}</p></figure>
<figure class="bg-specimen"><p class="bg-specimen-aa bg-mono" data-mono>Aa</p><figcaption><strong>Space Mono</strong> · 400 · labels, meta, figures and code</figcaption>
<p class="bg-mono bg-mono-sample" data-mono>STATUS · 2026-12-04 · #3A4FD1 · 12.480 rækker</p></figure>
</div>
<p class="bg-rule">Three families, all self-hosted. Archivo Condensed for what you read first, Archivo for what you read for a while,
Space Mono for what you look up.</p>

<h3>The size ladder, at its real sizes</h3>
<ol class="bg-ladder">${CONTENT_STEPS.map(({ step, name, display }) => {
    const px = step === 'h1' ? size('content', 'h1') : size('content', step)
    const lh = lead('content', step)
    return html`<li><span class="bg-ladder-meta"><strong>${name}</strong> ${px} px / ${lh}</span><span class="${display ? 'bg-display bg-ladder-sample' : 'bg-ladder-sample'}"${display ? raw(' data-specimen') : ''} style="${raw(`font-size:${px}px;line-height:${lh}`)}" lang="da">${step === 'body' || step === 'small' ? danish : 'Et sandt billede af forretningen'}</span></li>`
  })}</ol>
<p>Page titles grow from ${size('content', 'h1-min')} px on a phone to ${size('content', 'h1')} px on a wide screen. The interface uses a denser
ladder of its own (${['label', 'meta', 'title', 'body'].map((s) => `${size('chrome', s)}`).join(', ')} px), and landing pages a larger one (up to ${size('marketing', 'h1')} px).</p>

<h3>Weights</h3>
<div class="bg-weights">${[700, 800, 900].map((w) => html`<span class="bg-display" style="${raw(`font-weight:${w}`)}">${w} Forspring</span>`)}${[400, 600, 700].map((w) => html`<span style="${raw(`font-weight:${w}`)}">${w} Archivo</span>`)}</div>`
}

// --- Components in context --------------------------------------------------------------------------------------------

function screen(mode: Mode): Html {
  const id = (n: string) => `bg-${n}-${mode}`
  return html`<div class="bg-screen" data-theme="${mode}">
<div class="bg-screen-bar"><span class="bg-screen-title">Kunder</span>${tag('Kladde')}</div>
<div class="card">
<h2>Ny kunde</h2>
${notice({ tone: 'success', text: 'Kunden er gemt som kladde.' })}
<form class="form" action="#" onsubmit="return false">
${field({ label: 'Firmanavn', name: id('firma'), id: id('firma'), value: 'Bager Holmen ApS' })}
${field({ label: 'Mail', name: id('mail'), id: id('mail'), type: 'email', value: 'kontakt@bagerholmen.example' })}
<div class="actions">${button({ label: 'Opret kunde', type: 'submit' })}${button({ label: 'Annuller', variant: 'ghost', type: 'button' })}</div>
</form>
</div>
<p class="bg-screen-tags">${tag('Aktiv', 'success')}${tag('Afventer', 'warning')}${tag('Spærret', 'danger')}</p>
</div>`
}

export function componentsSection(): Html {
  return html`<div class="bg-screens">${MODES.map(screen)}</div>
<p class="bg-rule">One screen, built from the package's own components, in both themes. Products use the same markup, so a screen
looks like this without a line of its own CSS.</p>

<h3>Square is a button, a pill is a tag</h3>
<div class="bg-shapes">
<figure class="bg-shape"><div class="bg-shape-stage">${button({ label: 'Gem ændringer', type: 'button' })}</div><figcaption><strong>Button</strong>: square corners (3 px), 44 px tall. Something happens when you press it.</figcaption></figure>
<figure class="bg-shape"><div class="bg-shape-stage">${tag('Aktiv', 'success')}</div><figcaption><strong>Tag</strong>: a pill. It describes; it never does anything.</figcaption></figure>
</div>
<p>One look per role on a page: one primary action, one secondary look, one destructive look. Every component, with its
measurements, is in <a href="https://ui.appspring.app/components">the component gallery</a>.</p>`
}

// --- Voice ------------------------------------------------------------------------------------------------------------

// Danish copy quoted in voice.md's English text, as it is written there. The English page marks each lang="da" (WCAG 3.1.2, D-212);
// a phrase that is no longer in the text stops the build.
const DANISH_QUOTES = [
  'Spring er AI-kollegaen i jeres Slack, der udfører arbejdet ud fra det, virksomheden ved.',
  'et sandt billede af forretningen og mindre manuelt arbejde',
  'sat sammen af vores egne agentiske byggeklodser og betalt for resultater',
  'DataSpring giver virksomheden ét sandt sæt tal, hentet fra de systemer, den allerede bruger.',
  'SiteSpring driver virksomhedens hjemmeside: hurtig, let at finde og holdt opdateret af agenter.',
  'BrainSpring samler det, virksomheden ved, ét sted: fakta, hvordan arbejdet gøres, og hvem der må se hvad.',
  'Ejer, Administrator, Medlem, Læser',
  'du er medlem',
]

export function voiceSection(voice: string, readme: string): Html {
  const who = between(voice, /^## 1\./m, /^## /m)
  const traits = [
    ...who.matchAll(/\*\*([^*]+?)\.\*\* Which means: ([\s\S]*?)\n\n((?:> .*\n)+)\nNot: "([^"]+)"/g),
  ].map((m) => ({
    name: m[1]!,
    means: m[2]!
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^./, (c) => c.toUpperCase()),
    say: m[3]!.replace(/^> /gm, '').replace(/\s+/g, ' ').trim(),
    not: m[4]!,
  }))
  if (traits.length !== 4)
    throw new Error(`brand guide: voice.md section 1 should give 4 traits, found ${traits.length}`)

  // The word rules: the bold lead of each rule for copy and for product chrome, with its first sentence, when it is public.
  const rules = [between(voice, /^## 3\./m, /^## /m), between(voice, /^## 6\./m, /^### |^## /m)]
    .flatMap((part) => [...publicText(part).matchAll(/^- \*\*(.+?)\*\*:? ?([^\n]*)/gm)])
    .map((m) => ({
      lead: m[1]!.replace(/[.:,]$/, ''),
      first: (
        /^[^.]*\./.exec(m[2]!.replace(/`/g, '').replace(/^Beyond the words table, a/, 'A'))?.[0] ??
        ''
      ).trim(),
    }))
    .filter((r) => !/words table|^Price$/i.test(r.lead))
    // a lead that runs on into its sentence ("Buttons say what happens, verb first") keeps the comma
    .map((r) => ({
      ...r,
      first: /^[.,;:]?$/.test(r.first) ? '' : r.first,
      join: /^[a-zæøå]/.test(r.first) ? ', ' : '. ',
    }))

  // Before and after: what the voice replaced, as "we don't say / we say".
  // A retired price model is no example for a public page: pairs about prices, fees or levels are left out (cos, 4 Dec 2026).
  const pairs = [
    ...between(voice, /^## 4\./m, /^## /m).matchAll(
      /- Before: "([^"]+)"[^\n]*\n\s*- After: "([^"]+)"/g,
    ),
  ]
    .filter((m) => !/\b(?:price|fee|level)s?\b/i.test(m[1]!))
    .slice(0, 4)
    .map((m) => ({ before: m[1]!.replace(/\s*\(see [^)]*\)/g, ''), after: m[2]! }))

  return html`<ul class="bg-traits">${traits.map(
    (t) => html`<li class="bg-trait">
<h3>${t.name}</h3>
<p>${t.means}</p>
<p class="bg-say"><span class="bg-verdict bg-yes">We say</span> ${t.say}</p>
<p class="bg-say" data-slop-ok><span class="bg-verdict bg-no">We don't say</span> "${t.not}"</p>
</li>`,
  )}</ul>
<p class="bg-rule">The voice stays the same everywhere; the tone moves with the place. A site page can take its time and be warm;
the product is brief.</p>

<h3>Before and after</h3>
<ul class="bg-pairs" data-slop-ok>${pairs.map(
    (p) =>
      html`<li class="bg-pair"><p class="bg-say" data-slop-ok><span class="bg-verdict bg-no">We don't say</span> "${p.before}"</p><p class="bg-say"><span class="bg-verdict bg-yes">We say</span> "${p.after}"</p></li>`,
  )}</ul>

<h3>Rules for words</h3>
<ul class="bg-wordrules" data-slop-ok>${rules.map((r) => (r.first ? html`<li><strong>${r.lead}${r.join.trim()}</strong> ${r.first}</li>` : html`<li><strong>${r.lead}.</strong></li>`))}</ul>

<details class="bg-full" data-slop-ok data-third-party-words>
<summary>The voice and the brand rules in full</summary>
<p class="bg-meta">The full texts quote the words they forbid.</p>
<div class="bg-doc">${raw(markdown(publicText(voice.replace(/^# .*\n/, '')), { prefix: 'voice', shift: 2, da: DANISH_QUOTES }))}</div>
<div class="bg-doc">${raw(markdown(publicText(readme.replace(/^# .*\n/, '')), { prefix: 'rules', shift: 2 }))}</div>
</details>`
}

// --- Downloads --------------------------------------------------------------------------------------------------------

export function downloadsSection(): Html {
  const card = (title: string, what: string, links: Html) =>
    html`<li class="bg-download"><h3>${title}</h3><p>${what}</p><p class="bg-download-links">${links}</p></li>`
  return html`<div class="bg-pack"><div><h3 class="bg-pack-title">The brand pack</h3><p>Every product's doll, logo and icons, the fonts with their licences, and the tokens. One zip.</p></div><a class="button" href="forspring-brand.zip" download>Download the brand pack</a></div>
<ul class="bg-downloads">
${card('Logos and dolls', 'SVG for screens and print, PNG at 512 px for avatars and app stores, for every product.', html`<a href="forspring-brand.zip" download>In the pack</a> · <a href="../../brand/forspring/logo.svg">Forspring logo SVG</a>`)}
${card('Colour and type tokens', 'CSS custom properties, light and dark, and the same values as design-token JSON (DTCG).', html`<a href="../../tokens.css">tokens.css</a> · <a href="forspring-brand.zip" download>JSON in the pack</a>`)}
${card('Fonts', 'Archivo, Archivo Condensed and Space Mono, with their SIL Open Font Licences.', html`<a href="../../fonts.css">fonts.css</a> · <a href="forspring-brand.zip" download>Files in the pack</a>`)}
${card('One-page summary', 'The mark, the colours, the type and the voice on one A4 page, to print or attach to a brief.', html`<a href="forspring-brand.pdf" download>PDF</a> · <a href="one-page.html">As a page</a>`)}
${card('Components', 'The interface as HTML and CSS, the same in every product.', html`<a href="../../components.css">components.css</a> · <a href="https://ui.appspring.app/components">Gallery</a>`)}
</ul>`
}

export const SECTIONS_STYLE = `
.bg-specimens{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr));gap:var(--space-4)}
.bg-specimen{margin:0;padding:var(--space-6);background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card);display:flex;flex-direction:column;gap:var(--space-3)}
.bg-specimen-display{grid-column:1/-1}
.bg-specimen-big{font:900 clamp(var(--text-marketing-h1-min),9vw,var(--text-marketing-h1))/.95 var(--font-display);letter-spacing:-0.02em;margin:0;color:var(--foreground)}
.bg-specimen-aa{font:400 var(--text-marketing-h1)/1 var(--font-sans);margin:0;color:var(--foreground)}
.bg-display{font-family:var(--font-display);font-weight:900}
.bg-mono{font-family:var(--font-mono)}
.bg-glyphs{font-size:var(--text-marketing-lede);line-height:1.4;margin:0;overflow-wrap:anywhere}
.bg-danish{font-size:var(--text-content-lede);line-height:1.55;margin:0}
.bg-mono-sample{font-size:var(--text-chrome-body);margin:0;overflow-wrap:anywhere}
.bg-ladder{list-style:none;padding:0;margin:0;border-top:1px solid var(--border)}
.bg-ladder li{display:grid;grid-template-columns:12rem minmax(0,1fr);gap:var(--space-4);align-items:baseline;padding:var(--space-4) 0;border-bottom:1px solid var(--border)}
.bg-ladder-meta{font:400 var(--text-chrome-meta)/1.4 var(--font-sans);color:var(--muted-foreground)}
.bg-ladder-meta strong{font-family:var(--font-sans);color:var(--foreground);display:block}
.bg-ladder-sample{color:var(--foreground);overflow-wrap:anywhere}
.bg-weights{display:flex;flex-wrap:wrap;gap:var(--space-3) var(--space-8);font-size:var(--text-marketing-h3)}
.bg-screens{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(20rem,100%),1fr));gap:var(--space-4)}
.bg-screen{background:var(--background);color:var(--body-foreground);border:1px solid var(--border);border-radius:var(--radius-card);padding:var(--space-5)}
.bg-screen .card{margin:0}
.bg-screen-bar{display:flex;align-items:center;justify-content:space-between;margin-block-end:var(--space-4)}
.bg-screen-title{font:900 var(--text-content-h3)/1.1 var(--font-display);color:var(--foreground)}
.bg-screen-tags{display:flex;flex-wrap:wrap;gap:var(--space-2);margin:var(--space-4) 0 0}
.bg-shapes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr));gap:var(--space-4)}
.bg-shape{margin:0}
.bg-shape-stage{display:grid;place-items:center;height:8rem;background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card)}
.bg-shape figcaption{margin-top:var(--space-2)}
.bg-traits,.bg-pairs{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(18rem,100%),1fr));gap:var(--space-4)}
.bg-trait,.bg-pair{padding:var(--space-5);background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card)}
.bg-trait h3{font:900 var(--text-content-h3)/1.2 var(--font-display);margin:0 0 var(--space-2);color:var(--foreground)}
.bg-trait p,.bg-pair p{margin:0 0 var(--space-3)}
.bg-say{padding:var(--space-2) var(--space-3);background:var(--muted);border-radius:var(--radius-card)}
.bg-say:last-child{margin-bottom:0}
.bg-yes{color:var(--success)}
.bg-no{color:var(--danger)}
.bg-say .bg-verdict{display:block;font-size:var(--text-chrome-meta);text-transform:uppercase;letter-spacing:.06em}
.bg-wordrules{columns:2 18rem;column-gap:var(--space-8);padding-left:var(--space-5);margin:0 0 var(--space-4)}
.bg-wordrules li{break-inside:avoid;margin-block-end:var(--space-2)}
.bg-full{margin-top:var(--space-10);border:1px solid var(--border);border-radius:var(--radius-card);padding:var(--space-4) var(--space-5);background:var(--card)}
.bg-full summary{cursor:pointer;font-weight:600;color:var(--foreground);min-block-size:var(--control-touch);display:flex;align-items:center}
.bg-meta{color:var(--muted-foreground);font-size:.875rem}
.bg-pack{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-4);padding:var(--space-8);background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card);margin-block-end:var(--space-4)}
.bg-pack p{margin:0}
.bg-pack .bg-pack-title{font:900 var(--text-content-h2)/1.1 var(--font-display);color:var(--foreground);margin:0 0 var(--space-1)}
.bg-downloads{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(14rem,100%),1fr));gap:var(--space-4)}
.bg-download{padding:var(--space-5);background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card)}
.bg-download h3{font:900 var(--text-content-h3)/1.2 var(--font-display);margin:0 0 var(--space-2);color:var(--foreground)}
.bg-download p{margin:0 0 var(--space-3)}
.bg-download-links{font-size:.9375rem}
@media (max-width:720px){.bg-ladder li{grid-template-columns:1fr;gap:var(--space-1)}}
`
