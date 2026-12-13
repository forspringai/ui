// The brand guide's visual sections (the redesign, after Peter's review on 4 Dec 2026: "Kinda ironic for a brand page"): the
// hero, the mark and colour. Each section opens with a big picture, then the rule in a sentence or two, then the detail. All
// of it is drawn from the package: the doll from src/html.ts, every colour from the tokens (as CSS variables, so a light and
// a dark panel side by side are the same markup under data-theme), every contrast figure computed by src/color.ts.

import { contrast } from '../src/color.ts'
import { MODES, type Mode, type model } from '../src/emit.ts'
import { type Html, html, mark, type Product, productMark, raw } from '../src/html.ts'

type Model = ReturnType<typeof model>

export const PRODUCT_NAME: Record<string, string> = {
  forspring: 'Forspring',
  spring: 'Spring',
  sitespring: 'SiteSpring',
  dataspring: 'DataSpring',
  appspring: 'AppSpring',
  flowspring: 'FlowSpring',
  pulsespring: 'PulseSpring',
}

const ratio = (r: number) => `${r.toFixed(1)}:1`

/** WCAG's grade for text of normal size: AAA from 7, AA from 4.5, "large" from 3 (headings, a mark), else none. */
function grade(r: number): { label: string; tone: 'pass' | 'large' | 'fail' } {
  if (r >= 7) return { label: 'AAA', tone: 'pass' }
  if (r >= 4.5) return { label: 'AA', tone: 'pass' }
  if (r >= 3) return { label: 'AA large', tone: 'large' }
  return { label: 'Fails', tone: 'fail' }
}

const badge = (r: number) => {
  const g = grade(r)
  return html`<span class="bg-badge" data-tone="${g.tone}"><b>${g.label}</b> ${ratio(r)}</span>`
}

/** A colour value that copies itself when pressed (the page's one script does it, and says so to a screen reader). */
const hex = (value: string, label?: string) =>
  html`<button type="button" class="bg-hex" data-mono data-copy="${value}" aria-label="${`${value}, ${label ? `${label}, ` : ''}copy`}">${value}</button>`

// --- The hero ---------------------------------------------------------------------------------------------------------

export function hero(idea: string, version: string): Html {
  return html`<section class="bg-hero" data-theme="dark" data-product="spring" aria-labelledby="bg-title">
<div class="bg-hero-text">
<p class="bg-kicker">Brand guide · v${version}</p>
<h1 id="bg-title">Forspring</h1>
<p class="bg-idea">${idea}</p>
<p class="bg-hero-actions"><a class="button" href="forspring-brand.zip" download>Download the brand pack</a></p>
</div>
<div class="bg-hero-doll">${mark()}</div>
</section>`
}

// --- The mark ---------------------------------------------------------------------------------------------------------

const doll = (p: string, theme: Mode, cls = '') =>
  html`<span class="${['bg-doll', cls].filter(Boolean).join(' ')}" data-product="${p}" data-theme="${theme}">${mark()}</span>`

export function markSection(): Html {
  const products = Object.keys(PRODUCT_NAME)
  const files = (p: string) =>
    html`<a href="../../brand/${p}/logo.svg">Logo SVG</a> · <a href="../../brand/${p}/mark.svg">Doll SVG</a> · <a href="../../brand/${p}/icon-512.png">Icon PNG</a>`
  return html`<div class="bg-stage">
<figure class="bg-lockups" data-lockup-sample>
<div class="bg-lockup" data-theme="light"><img src="../../brand/forspring/logo.svg" alt="The Forspring lockup on Paper" width="480" height="120"></div>
<div class="bg-lockup" data-theme="dark"><img src="../../brand/forspring/logo.svg" alt="The Forspring lockup on Graphite" width="480" height="120"></div>
</figure>
</div>
<p class="bg-rule">One mark, the doll: a head and a coil. Only its colour changes, one colour per product. Forspring's own doll is ink on
Paper and Paper on Graphite.</p>

<h3>Every product</h3>
<ul class="bg-products">${products.map(
    (p) => html`<li class="bg-product">
<div class="bg-product-tiles">${doll(p, 'light', 'bg-tile')}${doll(p, 'dark', 'bg-tile')}</div>
<p><strong>${PRODUCT_NAME[p]}</strong><br><span class="bg-files">${files(p)}</span></p>
</li>`,
  )}</ul>

<h3>Room and size</h3>
<div class="bg-space">
<figure class="bg-figure">
<svg class="bg-clear" viewBox="0 0 240 240" role="img" aria-label="Clear space: a quarter of the doll's height on every side">
<rect class="bg-clear-zone" x="30" y="30" width="180" height="180" rx="4"/>
<rect class="bg-clear-edge" x="60" y="60" width="120" height="120"/>
<svg x="60" y="60" width="120" height="120" viewBox="-184 -160 368 368" class="bg-clear-doll">${raw(MARK_INNER)}</svg>
<line class="bg-clear-dim" x1="30" y1="120" x2="60" y2="120"/><text class="bg-clear-label" x="45" y="112" text-anchor="middle">¼h</text>
<line class="bg-clear-dim" x1="120" y1="30" x2="120" y2="60"/><text class="bg-clear-label" x="126" y="49">¼h</text>
<line class="bg-clear-dim" x1="196" y1="60" x2="196" y2="180"/><text class="bg-clear-label" x="202" y="124">h</text>
</svg>
<figcaption>Clear space is a quarter of the doll's height on every side. Nothing else enters it.</figcaption>
</figure>
<figure class="bg-figure">
<div class="bg-sizes">${[64, 32, 24, 16].map((px) => html`<span class="bg-size"><span class="bg-size-doll" style="${raw(`--size:${px}px`)}" data-product="forspring">${mark()}</span><span>${px} px</span></span>`)}</div>
<figcaption>The smallest doll is 16 px tall on a screen. The favicon is the full doll, cropped to itself; there is no simpler small version.</figcaption>
</figure>
</div>

<h3>Do and don't</h3>
<ul class="bg-dos">
<li><figure class="bg-do" data-verdict="do"><div class="bg-do-stage" data-theme="light">${doll('spring', 'light')}</div><figcaption><span class="bg-verdict">Do</span> Use the doll as it is, in its product's colour.</figcaption></figure></li>
<li><figure class="bg-do" data-verdict="do"><div class="bg-do-stage" data-theme="dark">${doll('forspring', 'dark')}</div><figcaption><span class="bg-verdict">Do</span> Put it on Paper or Graphite, with its clear space.</figcaption></figure></li>
<li><figure class="bg-do" data-verdict="dont"><div class="bg-do-stage" data-theme="light">${doll('spring', 'light', 'bg-stretched')}</div><figcaption><span class="bg-verdict">Don't</span> Stretch or squash it.</figcaption></figure></li>
<li><figure class="bg-do" data-verdict="dont"><div class="bg-do-stage" data-theme="light">${doll('spring', 'light', 'bg-recoloured')}</div><figcaption><span class="bg-verdict">Don't</span> Give it a colour that is not a product's.</figcaption></figure></li>
<li><figure class="bg-do" data-verdict="dont"><div class="bg-do-stage" data-theme="light">${doll('spring', 'light', 'bg-outlined')}</div><figcaption><span class="bg-verdict">Don't</span> Outline it, rotate it or add to it.</figcaption></figure></li>
<li><figure class="bg-do" data-verdict="dont"><div class="bg-do-stage bg-busy" data-theme="light" role="img" aria-label="The doll on a busy picture">${doll('spring', 'light')}</div><figcaption><span class="bg-verdict">Don't</span> Put it on a busy picture.</figcaption></figure></li>
</ul>`
}

// The doll's inner paths, for the clear-space drawing (one svg inside another keeps the doll's own viewBox).
const MARK_INNER = String(mark())
  .replace(/^<svg[^>]*>/, '')
  .replace(/<\/svg>$/, '')

// --- Colour -----------------------------------------------------------------------------------------------------------

type RampStep = { $value?: { hex: string } }
type Ramps = Record<string, Record<string, RampStep> & { $description?: string }>

const ROLES: { role: string; name: string; use: string; text: boolean }[] = [
  { role: 'background', name: 'Paper', use: 'The page', text: false },
  {
    role: 'card',
    name: 'Card',
    use: 'Panes on the page: cards, the bar, dialogs, fields',
    text: false,
  },
  { role: 'muted', name: 'Soft', use: 'A quiet surface: table heads, hover rows', text: false },
  { role: 'border', name: 'Line', use: 'Hairlines and the edge of a pane', text: false },
  { role: 'input', name: 'Line strong', use: 'Field borders, ghost buttons, tags', text: false },
  { role: 'foreground', name: 'Ink', use: 'Headings, strong text, the wordmark', text: true },
  { role: 'body-foreground', name: 'Body', use: 'Running text', text: true },
  { role: 'muted-foreground', name: 'Muted', use: 'Secondary text', text: true },
  {
    role: 'primary',
    name: 'Indigo',
    use: "Forspring's one accent: the primary action, links, focus",
    text: true,
  },
  { role: 'success', name: 'Success', use: 'An outcome went well', text: true },
  { role: 'warning', name: 'Warning', use: 'Something needs care', text: true },
  { role: 'danger', name: 'Danger', use: 'An error, a destructive action', text: true },
  { role: 'info', name: 'Info', use: 'Neutral information', text: true },
]

export function colourSection(m: Model, ramps: Ramps): Html {
  const c = (r: string, mode: Mode) => m.colors[r]![mode]
  const names = Object.keys(ramps).filter((k) => !k.startsWith('$'))

  const grounds = html`<div class="bg-stage bg-grounds">${(
    [
      ['Paper', 'background', 'light'],
      ['Graphite', 'background', 'dark'],
      ['Indigo', 'primary', 'light'],
    ] as const
  ).map(([name, role, mode]) => {
    // the words on a ground: ink or Paper, whichever stands off it (the page's theme does not decide it)
    const bg = c(role, mode)
    const ink = [c('foreground', 'light'), c('foreground', 'dark')].sort(
      (a, b) => contrast(bg, b) - contrast(bg, a),
    )[0]!
    return html`<div class="bg-ground" style="${raw(`background:${bg};color:${ink}`)}"><span class="bg-ground-name">${name}</span>${hex(bg, name)}</div>`
  })}</div>`

  const strips = html`<div class="bg-ramps">${names.map((n) => {
    const steps = Object.keys(ramps[n]!).filter((k) => !k.startsWith('$'))
    const title = n[0]!.toUpperCase() + n.slice(1)
    return html`<div class="bg-ramp"><p class="bg-ramp-name">${title}</p><ol class="bg-strip" aria-label="${`${title}, 50 to 900`}">${steps.map(
      (s) => {
        const v = ramps[n]![s]!.$value!.hex
        return html`<li class="bg-step" style="${raw(`background:${v}`)}" title="${`${title} ${s} ${v}`}"><span class="visually-hidden">${s} ${v}</span></li>`
      },
    )}</ol><p class="bg-steps" aria-hidden="true">${steps.map((s) => html`<span data-mono>${s}</span>`)}</p></div>`
  })}</div>`

  const roleCards = html`<ul class="bg-roles">${ROLES.filter((r) => m.colors[r.role]).map(
    (r) => html`<li class="bg-role">
<div class="bg-role-pair">${MODES.map((mode) => {
      const v = c(r.role, mode)
      const on = c('background', mode)
      return html`<div class="bg-role-half" data-theme="${mode}">${r.text ? html`<span class="bg-aa" style="${raw(`color:${v}`)}">Aa</span>` : html`<span class="bg-chip" style="${raw(`background:${v}`)}"></span>`}${hex(v, `${r.name} ${mode}`)}${r.text ? badge(contrast(v, on)) : ''}</div>`
    })}</div>
<p><strong>${r.name}</strong> <code>--${r.role}</code><br>${r.use}</p>
</li>`,
  )}</ul>`

  const accents = html`<ul class="bg-accents">${m.products.map((p) => {
    const a = m.product[p]!.primary
    return html`<li class="bg-accent-card">
<div class="bg-accent-head">${productMark(p as Product)}<strong>${PRODUCT_NAME[p] ?? p}</strong></div>
<div class="bg-role-pair">${MODES.map((mode) => html`<div class="bg-role-half" data-theme="${mode}"><span class="bg-chip" style="${raw(`background:${a[mode]}`)}"></span>${hex(a[mode], `${PRODUCT_NAME[p]} ${mode}`)}${badge(contrast(a[mode], c('background', mode)))}</div>`)}</div>
</li>`
  })}</ul>`

  return html`${grounds}
<p class="bg-rule">Paper and Graphite carry every page, light and dark. Indigo marks the one thing to do. Each product adds one accent
of its own, and nothing else is coloured.</p>

<h3>The ramps</h3>
<p>Ten ramps, 50 to 900. Every role below is a step of one of them; point at a step for its value.</p>
${strips}

<h3>The roles, light and dark</h3>
<p>Text needs 4.5:1 on every surface it can sit on, in both themes; a mark or a border that carries meaning needs 3:1. The badges
are computed from the tokens when this page is built.</p>
${roleCards}

<h3>Product accents</h3>
${accents}

<h3>Charts</h3>
<p>Eight slots, assigned in order and never cycled; a ninth series folds into "Other". A status never wears a chart slot.</p>
<div class="bg-charts">${MODES.map((mode) => chart(m, mode))}</div>`
}

/** A small real chart in the eight slots: eight series over six months, stacked, on a panel of the theme. */
function chart(m: Model, mode: Mode): Html {
  const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  // fixed, invented values: a chart that looks like data and builds the same every time
  const series = [
    [22, 24, 23, 27, 30, 33],
    [14, 15, 17, 16, 18, 20],
    [11, 12, 11, 13, 12, 14],
    [8, 9, 10, 9, 11, 12],
    [6, 7, 6, 8, 8, 9],
    [5, 5, 6, 6, 7, 7],
    [4, 4, 4, 5, 5, 6],
    [3, 3, 4, 3, 4, 4],
  ]
  const W = 300,
    H = 160,
    pad = 24,
    bw = 28
  const totals = months.map((_, i) => series.reduce((s, row) => s + row[i]!, 0))
  const max = Math.max(...totals)
  const step = (W - pad * 2) / months.length
  const bars = months.map((mo, i) => {
    let y = H - pad
    const x = pad + i * step + (step - bw) / 2
    const parts = series.map((row, k) => {
      const h = (row[i]! / max) * (H - pad * 2)
      y -= h
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" fill="${m.colors[`chart-${k + 1}`]![mode]}"/>`
    })
    return (
      parts.join('') +
      `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="bg-chart-label">${mo}</text>`
    )
  })
  const legend = series.map((_, k) => {
    const v = m.colors[`chart-${k + 1}`]![mode]
    return html`<li><span class="bg-key" style="${raw(`background:${v}`)}"></span><span data-mono>${k + 1}</span> ${hex(v, `chart ${k + 1} ${mode}`)}</li>`
  })
  return html`<figure class="bg-chart" data-theme="${mode}">
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${`A stacked bar chart in the eight chart slots, ${mode} theme`}">${raw(bars.join(''))}</svg>
<figcaption>${mode === 'light' ? 'Light' : 'Dark'}</figcaption>
<ul class="bg-legend">${legend}</ul>
</figure>`
}

/** The page's one script: a colour value copies itself, and a live region says so. */
export const COPY_SCRIPT = `<p class="visually-hidden" aria-live="polite" id="bg-said"></p>
<script>
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-copy]");
  if (!b || !navigator.clipboard) return;
  var v = b.getAttribute("data-copy");
  navigator.clipboard.writeText(v).then(function () {
    document.getElementById("bg-said").textContent = "Copied " + v;
    b.setAttribute("data-copied", "");
    setTimeout(function () { b.removeAttribute("data-copied"); }, 1200);
  });
});
</script>`

export const VISUAL_STYLE = `
.bg-hero{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);align-items:center;gap:var(--space-8);background:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:var(--radius-card);padding:var(--space-16) var(--space-10);margin-block-end:var(--space-12)}
.bg-hero h1{font:900 clamp(var(--text-marketing-h1-min),7vw,var(--text-marketing-h1))/1 var(--font-display);letter-spacing:-0.02em;margin:0 0 var(--space-5)}
.bg-kicker{font:400 var(--text-chrome-meta)/1.3 var(--font-sans);color:var(--muted-foreground);margin:0 0 var(--space-3);text-transform:uppercase;letter-spacing:.08em}
.bg-idea{font-size:var(--text-marketing-lede);line-height:1.45;color:var(--body-foreground);max-width:36ch;margin:0 0 var(--space-8)}
.bg-hero-actions{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-3) var(--space-5);margin:0}
.bg-hero-text{min-width:0}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .bg-hero{background:var(--card)}}
:root[data-theme="dark"] .bg-hero{background:var(--card)}
.bg-hero-doll{display:grid;place-items:center}
.bg-hero-doll .mark{width:min(100%,16rem);height:auto}
.bg-hero .mark .fill,.bg-doll .mark .fill,.bg-size-doll .mark .fill{fill:var(--mark)}
.bg-hero .mark .coil,.bg-doll .mark .coil,.bg-size-doll .mark .coil{stroke:var(--mark)}
.bg-section{margin-block-end:var(--space-12)}
/* one flow gap (--rhythm-flow, 24 px) between the blocks of a section: ui-audit block-gap (D-159) */
.bg-section>*{margin-block:0}
.bg-section>*+*{margin-block-start:var(--space-6)}
.bg-section>h2{font:900 clamp(var(--text-marketing-h2-min),4vw,var(--text-marketing-h2))/1.05 var(--font-display);letter-spacing:-0.01em;margin:0 0 var(--space-6)}
.bg-section h3{font:900 var(--text-content-h2)/1.1 var(--font-display);margin:var(--space-6) 0 var(--space-4)}
.bg-rule{font-size:var(--text-marketing-lede);line-height:1.5;max-width:52ch;color:var(--foreground);margin:0}
.bg-stage{border-radius:var(--radius-card);overflow:hidden;border:1px solid var(--border)}
.bg-lockups{display:grid;grid-template-columns:1fr 1fr;margin:0}
.bg-lockup{display:grid;place-items:center;background:var(--background);padding:var(--space-12) var(--space-6)}
.bg-lockup img{width:min(100%,20rem);height:auto}
.bg-products{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr;gap:var(--space-4)}
.bg-product p{margin:var(--space-2) 0 0}
.bg-product-tiles{display:grid;grid-template-columns:1fr 1fr;border-radius:var(--radius-card);overflow:hidden;border:1px solid var(--border)}
.bg-tile{display:grid;place-items:center;background:var(--background);aspect-ratio:1}
.bg-tile .mark{width:55%;height:auto}
.bg-files{font-size:.875rem}
.bg-space{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr));gap:var(--space-6)}
.bg-figure{margin:0;padding:var(--space-6);background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card)}
.bg-figure figcaption{margin-top:var(--space-4);color:var(--body-foreground)}
.bg-clear{display:block;width:100%;max-width:16rem;margin:0 auto}
.bg-clear-zone{fill:none;stroke:var(--primary);stroke-dasharray:4 4}
.bg-clear-edge{fill:none;stroke:var(--input)}
.bg-clear-doll .fill{fill:var(--foreground)}.bg-clear-doll .coil{stroke:var(--foreground)}
.bg-clear-dim{stroke:var(--primary)}
.bg-clear-label{font:400 11px var(--font-mono);fill:var(--primary)}
.bg-sizes{display:flex;align-items:flex-end;justify-content:center;gap:var(--space-6);min-height:8rem}
.bg-size{display:flex;flex-direction:column;align-items:center;gap:var(--space-2);font:400 var(--text-chrome-meta)/1.3 var(--font-sans);color:var(--muted-foreground)}
.bg-size-doll .mark{width:var(--size);height:var(--size);display:block}
.bg-dos{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(13rem,100%),1fr));gap:var(--space-4)}
.bg-do{margin:0}
.bg-do-stage{display:grid;place-items:center;height:9rem;background:var(--background);border-radius:var(--radius-card);border:1px solid var(--border);overflow:hidden}
.bg-do-stage .mark{width:4.5rem;height:4.5rem}
.bg-do figcaption{margin-top:var(--space-2)}
.bg-verdict{font-weight:700;margin-right:var(--space-1)}
.bg-do[data-verdict="do"] .bg-verdict{color:var(--success)}
.bg-do[data-verdict="dont"] .bg-verdict{color:var(--danger)}
.bg-do[data-verdict="dont"] .bg-do-stage{border-color:var(--danger)}
.bg-do[data-verdict="do"] .bg-do-stage{border-color:var(--success)}
.bg-stretched .mark{transform:scaleX(1.5)}
.bg-recoloured .mark .fill{fill:var(--warning)}.bg-recoloured .mark .coil{stroke:var(--warning)}
.bg-outlined .mark .fill{fill:none;stroke:var(--mark);stroke-width:10}
.bg-busy{background:repeating-conic-gradient(var(--chart-2) 0 25%,var(--chart-4) 0 50%) 0 0/24px 24px}
.bg-grounds{display:grid;grid-template-columns:2fr 2fr 1fr;min-height:14rem}
.bg-ground{display:flex;flex-direction:column;justify-content:flex-end;gap:var(--space-1);padding:var(--space-6)}
.bg-ground-name{font:900 var(--text-content-h2)/1 var(--font-display)}
.bg-ground .bg-hex{color:inherit}
.bg-legend .bg-hex{margin-inline-start:0}
.bg-hex{font:400 var(--text-chrome-meta)/1.3 var(--font-mono);color:var(--body-foreground);background:none;border:0;border-radius:var(--radius-button);padding:0 var(--space-3);margin-inline-start:calc(-1 * var(--space-3));min-height:var(--control-height-small);display:inline-flex;align-items:center;cursor:copy;text-align:left}
@media (max-width:560px){.bg-hex{min-height:var(--control-touch)}}
.bg-hex:hover{text-decoration:underline}
.bg-hex[data-copied]::after{content:" copied";font-family:var(--font-sans)}
.bg-ramps{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(20rem,100%),1fr));gap:var(--space-4) var(--space-6)}
.bg-ramp-name{margin:0 0 var(--space-1);font-weight:600}
.bg-strip{display:flex;border-radius:var(--radius-card);overflow:hidden;border:1px solid var(--border)}
.bg-strip{list-style:none;padding:0;margin:0}
.bg-step{flex:1;min-width:0;height:var(--space-12)}
.bg-steps{display:flex;margin:var(--space-1) 0 0;font:400 var(--text-chrome-label)/1.3 var(--font-mono);color:var(--muted-foreground)}
.bg-steps span{flex:1;text-align:center;min-width:0}
.bg-roles,.bg-accents{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr;gap:var(--space-4)}
/* Fixed column counts, not auto-fill: the item counts follow the data, and a last item alone in its row reads as left over (D-97). At 3 columns a last item that would sit alone spans the row; below 3 columns the rule does not apply. */
@media (min-width:560px){.bg-products,.bg-roles,.bg-accents{grid-template-columns:repeat(2,1fr)}}
@media (min-width:960px){.bg-products,.bg-roles,.bg-accents{grid-template-columns:repeat(3,1fr)}.bg-products>:last-child:nth-child(3n+1),.bg-roles>:last-child:nth-child(3n+1),.bg-accents>:last-child:nth-child(3n+1){grid-column:1/-1}}
.bg-role,.bg-accent-card{border:1px solid var(--border);border-radius:var(--radius-card);overflow:hidden;background:var(--card)}
.bg-role p{margin:0;padding:var(--space-3) var(--space-4) var(--space-4);font-size:.9375rem;color:var(--body-foreground)}
.bg-role p strong{color:var(--foreground)}
.bg-role-pair{display:grid;grid-template-columns:1fr 1fr}
.bg-role-half{background:var(--background);padding:var(--space-4);display:flex;flex-direction:column;align-items:flex-start;gap:var(--space-2);min-width:0}
.bg-aa{font:900 var(--text-content-h1)/1 var(--font-display)}
.bg-chip{display:block;width:100%;height:2.5rem;border-radius:var(--radius-card);border:1px solid var(--border)}
.bg-badge{font:400 var(--text-chrome-meta)/1.3 var(--font-sans);color:var(--body-foreground)}
.bg-badge b{font-family:var(--font-sans);font-weight:700}
.bg-badge[data-tone="pass"] b{color:var(--success)}
.bg-badge[data-tone="large"] b{color:var(--warning)}
.bg-badge[data-tone="fail"] b{color:var(--danger)}
.bg-accent-head{display:flex;align-items:center;gap:var(--space-3);padding:var(--space-4)}
.bg-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(17rem,100%),1fr));gap:var(--space-4)}
.bg-chart{margin:0;padding:var(--space-5);background:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:var(--radius-card)}
.bg-chart svg{display:block;width:100%;height:auto}
.bg-chart-label{font:400 10px var(--font-mono);fill:var(--muted-foreground)}
.bg-chart figcaption{font-weight:600;margin:var(--space-2) 0}
.bg-legend{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:var(--space-2) var(--space-3)}
.bg-legend li{display:flex;align-items:center;gap:var(--space-2);font:400 var(--text-chrome-meta)/1.3 var(--font-mono)}
.bg-key{width:var(--space-3);height:var(--space-3);border-radius:var(--radius-card);flex:none}
@media (max-width:720px){
.bg-hero{grid-template-columns:1fr;padding:var(--space-16) var(--space-5)}
.bg-hero-doll{order:-1}.bg-hero-doll .mark{width:7rem}
.bg-lockups{grid-template-columns:1fr}
.bg-grounds{grid-template-columns:1fr 1fr}.bg-grounds .bg-ground:last-child{grid-column:1/-1}
}
@media (max-width:560px){.bg-hero{padding-block:var(--space-10)}}
`
