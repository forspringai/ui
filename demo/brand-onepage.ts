// dist/demo/brand/one-page.html, printed by the publish step to forspring-brand.pdf: the brand guide on one A4 sheet, for
// someone who prints it or attaches it to a brief. Like the guide it is drawn from the package's own sources, so it cannot
// drift: the dolls from src/html.ts, every colour from the tokens, the brand idea and the four traits from brand/voice.md
// (through the guide's publicText, so no internal reference reaches it). The full rules stay on the guide; this sheet points
// there.
//
// One sheet, always: the page is 210 x 297 mm with nothing that scrolls, and a browser test prints it and counts the pages.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { model } from '../src/emit.ts'
import { type Html, html, mark, raw } from '../src/html.ts'
import { publicText } from './brand-guide.ts'
import { PRODUCT_NAME } from './brand-visual.ts'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

/** The voice's four traits: the bold name and the first sentence after "Which means:", word for word. */
export function traits(voice: string): { name: string; means: string }[] {
  const part = voice.slice(voice.search(/^## 1\. /m), voice.search(/^## 2\. /m))
  return [...publicText(part).matchAll(/\*\*([^*]+?)\.?\*\* Which means: ([^.]+\.)/g)].map((x) => ({
    name: x[1]!,
    means: x[2]![0]!.toUpperCase() + x[2]!.slice(1),
  }))
}

const STYLE = `
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;background:#fff}
.op{width:210mm;height:297mm;overflow:hidden;display:grid;grid-template-rows:auto 1fr auto;background:var(--background);color:var(--body-foreground);
  font:400 9.5pt/1.4 var(--font-sans);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.op h1,.op h2{font-family:var(--font-display);color:var(--foreground);margin:0}
.op p{margin:0}
.op-top{display:grid;grid-template-columns:1fr 38mm;gap:8mm;align-items:center;padding:11mm 14mm;background:var(--background);color:var(--body-foreground)}
.op-top h1{font-size:40pt;font-weight:900;line-height:1;color:var(--foreground)}
.op-kicker{font:400 7.5pt/1 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted-foreground);margin-bottom:4mm!important}
.op-idea{font-size:12pt;line-height:1.35;margin-top:4mm!important;max-width:110mm}
.op-top .mark{width:38mm;height:auto;display:block}
.op .mark .fill{fill:var(--mark)}
.op .mark .coil{stroke:var(--mark)}
.op-body{display:grid;grid-template-columns:1fr 1fr;gap:6mm 9mm;padding:9mm 14mm 0;align-content:start}
.op-body section{min-width:0;margin:0}
.op-body h2{font-size:13pt;font-weight:800;margin-bottom:2.5mm;padding-bottom:1.5mm;border-bottom:1px solid var(--border)}
.op-wide{grid-column:1/-1}
.op-lockups{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin-bottom:3mm}
.op-lockup{display:grid;place-items:center;height:18mm;border:1px solid var(--border);border-radius:var(--radius-card);background:var(--background)}
.op-lockup img{height:9.9mm;width:auto}
.op-rules{margin:0;padding-left:4mm}
.op-rules li{margin:0 0 1mm}
.op-products{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(7,1fr);gap:2mm}
.op-products li{text-align:center;font-size:7.5pt;line-height:1.25}
.op-tile{display:grid;place-items:center;aspect-ratio:1;background:var(--background);border:1px solid var(--border);border-radius:var(--radius-card);margin-bottom:1.5mm}
.op-tile .mark{width:58%;height:auto}
.op-products strong{display:block;color:var(--foreground)}
.op-hex{font:400 7pt/1.3 var(--font-mono);color:var(--muted-foreground)}
.op-swatches{list-style:none;margin:0 0 3mm;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:2mm}
.op-swatch{height:15mm;border-radius:var(--radius-card);padding:2mm;display:flex;flex-direction:column;justify-content:space-between;border:1px solid var(--border)}
.op-swatch strong{font-size:8.5pt;color:inherit}
.op-swatch .op-hex{color:inherit;opacity:.85}
.op-status{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:2mm}
.op-status li{font-size:7.5pt;line-height:1.25}
.op-chip{display:block;height:5mm;border-radius:var(--radius-control);margin-bottom:1mm}
.op-type{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}
.op-type li{display:grid;grid-template-columns:14mm 1fr;gap:2mm;align-items:center}
.op-type-sample{font-size:19pt;line-height:1;color:var(--foreground)}
.op-display{font-family:var(--font-display);font-weight:900}
.op-mono{font-family:var(--font-mono)}
.op-traits{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:2.5mm 9mm}
.op-traits strong{display:block;color:var(--foreground);font-family:var(--font-display);font-weight:800;font-size:10pt}
.op-foot{display:flex;justify-content:space-between;gap:6mm;padding:4mm 14mm 7mm;font-size:8pt;color:var(--muted-foreground);border-top:1px solid var(--border);margin:0 14mm;padding-left:0;padding-right:0}
.op-foot strong{color:var(--foreground)}
`

export function brandOnePage(): string {
  const m = model(join(root, 'tokens'))
  const version = (JSON.parse(read('package.json')) as { version: string }).version
  const voice = read('brand/voice.md')
  const idea = /\*\*The one line\*\*[\s\S]*?\n((?:> .*\n)+)/
    .exec(voice)![1]!
    .replace(/^> /gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  const c = (role: string, mode: 'light' | 'dark') => m.colors[role]![mode]
  const swatch = (name: string, bg: string, ink: string) =>
    html`<li class="op-swatch" style="${raw(`background:${bg};color:${ink}`)}"><strong>${name}</strong><span class="op-hex">${bg}</span></li>`
  const products = Object.keys(PRODUCT_NAME)
  const body = html`<div class="op">
<div class="op-top" data-theme="dark" data-product="forspring">
<div>
<p class="op-kicker">Brand at a glance · v${version}</p>
<h1>Forspring</h1>
<p class="op-idea">${idea}</p>
</div>
${mark()}
</div>
<div class="op-body" data-theme="light">
<section>
<h2>The mark</h2>
<div class="op-lockups">
<div class="op-lockup" data-theme="light"><img src="../../brand/forspring/logo.svg" alt="The Forspring lockup on Paper"></div>
<div class="op-lockup" data-theme="dark"><img src="../../brand/forspring/logo.svg" alt="The Forspring lockup on Graphite"></div>
</div>
<ul class="op-rules">
<li>One mark, the doll. Only its colour changes, one colour per product.</li>
<li>Clear space is a quarter of the doll's height on every side.</li>
<li>The smallest doll is 16 px tall on a screen.</li>
<li>Never stretch, outline, rotate or recolour it, or set it on a busy picture.</li>
</ul>
</section>
<section>
<h2>Colour</h2>
<ul class="op-swatches">
${swatch('Paper', c('background', 'light'), c('foreground', 'light'))}
${swatch('Graphite', c('background', 'dark'), c('foreground', 'dark'))}
${swatch('Indigo', c('primary', 'light'), c('background', 'light'))}
</ul>
<ul class="op-status">${(
    [
      ['Success', 'success'],
      ['Warning', 'warning'],
      ['Danger', 'danger'],
      ['Info', 'info'],
    ] as const
  ).map(
    ([name, role]) =>
      html`<li><span class="op-chip" style="${raw(`background:${c(role, 'light')}`)}"></span>${name}<br><span class="op-hex">${c(role, 'light')}</span></li>`,
  )}</ul>
</section>
<section class="op-wide">
<h2>Every product</h2>
<ul class="op-products">${products.map(
    (p) =>
      html`<li><span class="op-tile" data-product="${p}">${mark()}</span><strong>${PRODUCT_NAME[p]}</strong><span class="op-hex">${m.product[p]?.primary.light ?? ''}</span></li>`,
  )}</ul>
</section>
<section class="op-wide">
<h2>Type</h2>
<ul class="op-type">
<li><span class="op-type-sample op-display">Aa</span><p><strong>Archivo Condensed</strong><br>Headings and the wordmark</p></li>
<li><span class="op-type-sample">Aa</span><p><strong>Archivo</strong><br>Running text and the interface</p></li>
<li><span class="op-type-sample op-mono">Aa</span><p><strong>Space Mono</strong><br>Labels, figures and code</p></li>
</ul>
</section>
<section class="op-wide">
<h2>Voice</h2>
<ul class="op-traits">${traits(voice).map((t) => html`<li><strong>${t.name}</strong>${t.means}</li>`)}</ul>
</section>
</div>
<div class="op-foot"><p>The full guide, the files and the tokens: <strong>brand.forspring.ai</strong></p><p>Fonts under the SIL Open Font Licence</p></div>
</div>`
  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Forspring brand at a glance</title>
<link rel="stylesheet" href="../../tokens.css"><link rel="stylesheet" href="../../fonts.css"><link rel="stylesheet" href="../../components.css">
<style>${STYLE}</style>
</head>
<body>
${String(body)}
</body>
</html>
`
}
