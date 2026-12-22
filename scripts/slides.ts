/// <reference lib="dom" />
// The slides template (D-271, brand/templates/slides/): start a deck, and check a deck.
//
//   pnpm slides new <folder> [--title "…"]      a deck of eight example slides, one per layout, in <folder>/project/
//   pnpm slides check <folder> [--out <dir>]    every slide drawn at 1920 x 1080: a PNG each and report.json in
//                                               <dir> (default <folder>/check); exit 1 on a fault
//
// A deck travels without the kit, so `new` writes everything it needs beside the slides: the token values above
// deck.css's rules, the fonts, and each lockup in fixed light and dark colours (a Slides upload drops an SVG's <style>,
// and a prefers-color-scheme rule would follow the viewer and not the slide). All of it comes from tokens/, fonts/ and
// brand/<product>/logo.svg at that moment; nothing is a second copy in this repo.
//
// `check` needs Chromium. It serves the deck's files to the page itself (no server, no port) and lets nothing else load.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, extname, join, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'
import { type Mode, type Model, model } from '../src/emit.ts'

const ROOT = join(import.meta.dirname, '..')
const TEMPLATE = join(ROOT, 'brand', 'templates', 'slides')
const FONTS = ['archivo.woff2', 'archivo-condensed.woff2', 'space-mono.woff2']

// --- new ------------------------------------------------------------------------------------------------------

/** The token values a deck carries: the light roles, the dark ones under .dark, and a product's under .product-<key>. */
export function tokenCss(m: Model): string {
  const rule = (selector: string, vars: [string, string][]) =>
    `${selector} {\n${vars.map(([n, v]) => `  --${n}: ${v};`).join('\n')}\n}`
  const roles = (mode: Mode) => m.roles.map((r): [string, string] => [r, m.colors[r]![mode]])
  const product = (p: string, mode: Mode) =>
    Object.entries(m.product[p]!).map(([r, c]): [string, string] => [r, c[mode]])
  return [
    '/* Token values, written by `pnpm slides new` from the kit. Change a value in the kit, never here. */',
    rule(':root', [
      ...roles('light'),
      ...Object.entries(m.radius).map(([n, v]): [string, string] => [`radius-${n}`, `${v}px`]),
      ...Object.entries(m.fonts).map(([n, v]): [string, string] => [`font-${n}`, v]),
    ]),
    rule('.dark', roles('dark')),
    ...m.products.map((p) => rule(`.product-${p}`, product(p, 'light'))),
    ...m.products.map((p) => rule(`.dark.product-${p}, .dark .product-${p}`, product(p, 'dark'))),
  ].join('\n\n')
}

/** logo.svg in one theme: its own light or dark colours as attributes, no <style>. */
export function fixedLockup(svg: string, mode: Mode): string {
  const style = /<style>(.*?)@media[^{]*\{(.*?)\}<\/style>/s.exec(svg)
  if (!style) throw new Error('logo.svg has no light and dark rules')
  const rules = mode === 'light' ? style[1]! : style[2]!
  const colour = (cls: string) => {
    const hex = new RegExp(`\\.${cls}\\{(?:fill|stroke):(#[0-9a-f]{6})\\}`).exec(`${rules}}`)?.[1]
    if (!hex) throw new Error(`logo.svg has no ${mode} colour for .${cls}`)
    return hex
  }
  return svg
    .replace(style[0], '')
    .replaceAll('class="fill"', `fill="${colour('fill')}"`)
    .replaceAll('class="coil"', `stroke="${colour('coil')}"`)
    .replaceAll('class="word"', `fill="${colour('word')}"`)
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Writes <dir>/project/ and returns its path. Refuses a folder that already holds a deck. */
export function newDeck(dir: string, title?: string): string {
  const project = join(resolve(dir), 'project')
  if (existsSync(project)) throw new Error(`${project} is there already; start in a new folder`)
  const m = model(join(ROOT, 'tokens'))
  const ds = join(project, 'ds', 'forspring')
  for (const d of ['fonts', 'logos']) mkdirSync(join(ds, d), { recursive: true })
  mkdirSync(join(project, 'slides'))

  const deck = JSON.parse(readFileSync(join(TEMPLATE, 'deck.json'), 'utf8'))
  const sample = `<p>${deck.title}</p>` // the deck's name in every footer
  deck.createdOnFiles.at = new Date().toISOString()
  if (title) deck.title = title
  writeFileSync(join(project, 'deck.json'), `${JSON.stringify(deck, null, 2)}\n`)
  writeFileSync(
    join(project, 'deck.css'),
    `${tokenCss(m)}\n\n${readFileSync(join(TEMPLATE, 'deck.css'), 'utf8')}`,
  )
  for (const f of readdirSync(join(TEMPLATE, 'slides'))) {
    const html = readFileSync(join(TEMPLATE, 'slides', f), 'utf8')
    writeFileSync(
      join(project, 'slides', f),
      html.replace(sample, () => `<p>${escapeHtml(deck.title)}</p>`),
    )
  }
  for (const f of FONTS) copyFileSync(join(ROOT, 'fonts', f), join(ds, 'fonts', f))
  for (const p of m.products) {
    const svg = readFileSync(join(ROOT, 'brand', p, 'logo.svg'), 'utf8')
    writeFileSync(join(ds, 'logos', `${p}.svg`), fixedLockup(svg, 'light'))
    writeFileSync(join(ds, 'logos', `${p}-dark.svg`), fixedLockup(svg, 'dark'))
  }
  return project
}

// --- check ----------------------------------------------------------------------------------------------------

type Kind = 'overflow' | 'request' | 'font' | 'table-head' | 'footer' | 'file'
export type Fault = { kind: Kind; text: string }
export type SlideReport = { id: string; picture: string; faults: Fault[]; notes: string[] }

/** What Slides gives every deck, and what a browser does not draw by itself: x-shape and x-connector (drawExtras). */
const HOST_CSS = `
html, body, h1, h2, h3, p, ul, ol { margin: 0; }
h1, h2, h3 { font-weight: 600; } h1 { font-size: 96px; } h2 { font-size: 64px; } h3 { font-size: 44px; } p { font-size: 32px; }
table { border-collapse: collapse; } th, td { padding: 0.35em 0.6em; border-bottom: 1px solid #c8c8c8; }
section { position: relative; width: 1920px; height: 1080px; overflow: hidden; }
aside { display: none; }
x-shape { display: block; flex: none; } x-connector { position: absolute; inset: 0; pointer-events: none; }`

const ORIGIN = 'http://deck.test'
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

/** Runs in the page: draws the x-shape and x-connector kinds the template uses; returns the ones it can't draw. */
function drawExtras(): string[] {
  const skipped: string[] = []
  const outline: Record<string, string> = {
    'arrow-right': '0 25%, 60% 25%, 60% 0, 100% 50%, 60% 100%, 60% 75%, 0 75%',
    'arrow-left': '100% 25%, 40% 25%, 40% 0, 0 50%, 40% 100%, 40% 75%, 100% 75%',
    'arrow-down': '25% 0, 25% 60%, 0 60%, 50% 100%, 100% 60%, 75% 60%, 75% 0',
    'arrow-up': '25% 100%, 25% 40%, 0 40%, 50% 0, 100% 40%, 75% 40%, 75% 100%',
    diamond: '50% 0, 100% 50%, 50% 100%, 0 50%',
  }
  for (const el of document.querySelectorAll<HTMLElement>('x-shape')) {
    const kind = el.getAttribute('kind') ?? ''
    if (outline[kind]) el.style.clipPath = `polygon(${outline[kind]})`
    else if (kind === 'ellipse') el.style.borderRadius = '50%'
    else if (kind !== 'rect') skipped.push(`x-shape ${kind}`)
  }
  for (const el of document.querySelectorAll<HTMLElement>('x-connector')) {
    const at = ['x1', 'y1', 'x2', 'y2'].map((a) => Number.parseFloat(el.getAttribute(a) ?? ''))
    if (at.some(Number.isNaN) || (el.getAttribute('route') ?? 'straight') !== 'straight') {
      skipped.push('x-connector that is not one straight line')
      continue
    }
    const [x1, y1, x2, y2] = at as [number, number, number, number]
    const cs = getComputedStyle(el)
    const width = Number.parseFloat(cs.borderTopWidth) || 2
    const dash = cs.borderTopStyle === 'dashed' ? ' stroke-dasharray="8 6"' : ''
    el.style.border = '0'
    const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
    const head =
      el.getAttribute('head') === 'none'
        ? ''
        : `<path d="M -14 -7 L 0 0 L -14 7" fill="none" stroke-width="${width}" stroke="currentColor" transform="translate(${x2} ${y2}) rotate(${deg})"/>`
    el.innerHTML = `<svg width="100%" height="100%" style="display:block;overflow:visible"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${width}"${dash}/>${head}</svg>`
  }
  for (const el of document.querySelectorAll('x-icon, x-embed')) skipped.push(el.localName)
  return [...new Set(skipped)]
}

/** Runs in the page: what is wrong with the slide as drawn. One self-contained function (Playwright sends its source). */
function measure(): { faults: Fault[]; notes: string[] } {
  const faults: Fault[] = []
  const notes: string[] = []
  const section = document.querySelector('section')
  if (!section) return { faults: [{ kind: 'file', text: 'the file has no <section>' }], notes }
  const SLACK = 1.5
  type Box = { left: number; top: number; right: number; bottom: number }
  const round = Math.round
  const words = (el: Element) => (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48)
  const name = (el: Element) =>
    `${el.localName}${el.classList.length ? `.${[...el.classList].join('.')}` : ''} "${words(el)}"`
  const past = (b: Box, l: Box) =>
    [
      ['left', l.left - b.left],
      ['top', l.top - b.top],
      ['right', b.right - l.right],
      ['bottom', b.bottom - l.bottom],
    ].filter((x): x is [string, number] => (x[1] as number) > SLACK)
  const say = (over: [string, number][]) => over.map(([s, n]) => `${round(n)} px ${s}`).join(', ')

  const canvas = section.getBoundingClientRect()
  const pad = getComputedStyle(section)
  const area: Box = {
    left: canvas.left + Number.parseFloat(pad.paddingLeft),
    top: canvas.top + Number.parseFloat(pad.paddingTop),
    right: canvas.right - Number.parseFloat(pad.paddingRight),
    bottom: canvas.bottom - Number.parseFloat(pad.paddingBottom),
  }
  const pinned = (el: Element): boolean => {
    for (let e: Element | null = el; e && e !== section; e = e.parentElement)
      if (getComputedStyle(e).position === 'absolute') return true
    return false
  }
  const painted = (el: Element) => {
    const c = getComputedStyle(el)
    if (c.display === 'inline' || c.display === 'contents') return false
    const border = ['Top', 'Right', 'Bottom', 'Left'].every(
      (s) => Number.parseFloat(c.getPropertyValue(`border-${s.toLowerCase()}-width`)) > 0,
    )
    return (
      border || !/^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor) || c.overflow !== 'visible'
    )
  }
  const boxOf = (el: Element): Element | null => {
    for (let e: Element | null = el; e && e !== section; e = e.parentElement)
      if (painted(e)) return e
    return null
  }
  const blockOf = (el: Element): Element => {
    let e = el
    while (getComputedStyle(e).display === 'inline' && e.parentElement) e = e.parentElement
    return e
  }

  // Every line of text, as tall as its line height (the font's own box is taller than a tight heading's line).
  const blocks = new Map<Element, Box[]>()
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement!
    if (!n.textContent?.trim() || el.closest('aside, svg')) continue
    const c = getComputedStyle(el)
    const line = Number.parseFloat(c.lineHeight) || Number.parseFloat(c.fontSize) * 1.2
    const range = document.createRange()
    range.selectNodeContents(n)
    const block = blockOf(el)
    const lines = blocks.get(block) ?? []
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue
      const mid = (r.top + r.bottom) / 2
      lines.push({ left: r.left, right: r.right, top: mid - line / 2, bottom: mid + line / 2 })
    }
    blocks.set(block, lines)

    const family = c.fontFamily.split(',')[0]!.trim().replace(/["']/g, '')
    const loaded = [...document.fonts].some(
      (f) => f.family.replace(/["']/g, '') === family && f.status === 'loaded',
    )
    const text = `${family} is not loaded, so its words are in another face`
    if (!loaded && !faults.some((f) => f.text === text)) faults.push({ kind: 'font', text })
  }
  const union = (rs: Box[]): Box => ({
    left: Math.min(...rs.map((r) => r.left)),
    top: Math.min(...rs.map((r) => r.top)),
    right: Math.max(...rs.map((r) => r.right)),
    bottom: Math.max(...rs.map((r) => r.bottom)),
  })
  const overflow = (el: Element, over: [string, number][], what: string) => {
    if (over.length) faults.push({ kind: 'overflow', text: `${name(el)} ${what}: ${say(over)}` })
    return over.length > 0
  }
  for (const [el, lines] of blocks) {
    if (!lines.length) continue
    const b = union(lines)
    if (overflow(el, past(b, canvas), 'runs off the slide')) continue
    const box = boxOf(el)
    if (box && overflow(el, past(b, box.getBoundingClientRect()), 'runs out of its box')) continue
    if (!pinned(el)) overflow(el, past(b, area), 'runs past the margin')
  }
  // A box, a picture or a table past the margin, also when its words are inside.
  for (const el of section.querySelectorAll('*')) {
    if (
      el.closest('aside, x-connector') ||
      el.closest('svg') !== (el.localName === 'svg' ? el : null)
    )
      continue
    if (blocks.has(el) && !painted(el)) continue
    if (!painted(el) && el.localName !== 'img' && el.localName !== 'svg') continue
    if (/^(td|th|tr)$/.test(el.localName)) continue
    let b: Box & { width: number; height: number } = el.getBoundingClientRect()
    if (!b.width || !b.height) continue
    // A lockup file carries its clear space (a quarter of the doll's height, brand/README.md): that part may hang out. The
    // file is the doll and a quarter above and below it, so the space is a sixth of the file's height.
    const clear = /\/logos\/[a-z-]+\.svg$/.test(el.getAttribute('src') ?? '') ? b.height / 6 : 0
    if (clear)
      b = {
        left: b.left + clear,
        top: b.top + clear,
        right: b.right - clear,
        bottom: b.bottom - clear,
        width: b.width,
        height: b.height,
      }
    if (overflow(el, past(b, canvas), 'is off the slide')) continue
    const outer = el.parentElement ? boxOf(el.parentElement) : null
    if (
      outer &&
      overflow(el, past(b, outer.getBoundingClientRect()), 'is outside the box it is in')
    )
      continue
    if (!pinned(el)) overflow(el, past(b, area), 'is past the margin')
  }
  // Two texts on top of each other.
  const all = [...blocks]
  all.forEach(([a, as], i) => {
    for (const [b, bs] of all.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue
      const hit = as.some((p) =>
        bs.some(
          (q) =>
            Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 &&
            Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4,
        ),
      )
      if (hit) faults.push({ kind: 'overflow', text: `${name(a)} lies over ${name(b)}` })
    }
  })

  // A head cell stands over its column: the same alignment and the same inset as every cell under it.
  const side = (c: Element) => {
    const s = getComputedStyle(c)
    const align = s.textAlign
      .replace('-webkit-', '')
      .replace('start', 'left')
      .replace('end', 'right')
    return { align, inset: align === 'right' ? s.paddingRight : s.paddingLeft }
  }
  for (const table of section.querySelectorAll('table')) {
    const [head, ...rows] = table.rows
    if (!head?.querySelector('th')) continue
    ;[...head.cells].forEach((th, i) => {
      if (!words(th)) return
      const h = side(th)
      const off = rows
        .map((r) => r.cells[i])
        .find((td) => {
          if (!td) return false
          const s = side(td)
          return s.align !== h.align || (h.align !== 'center' && s.inset !== h.inset)
        })
      if (off)
        faults.push({
          kind: 'table-head',
          text: `head cell "${words(th)}" is ${h.align} (${h.inset}) over a ${side(off).align} column (${side(off).inset})`,
        })
    })
  }

  // The footer: lockup and page number, the lockup that goes with the ground and the product.
  const foot = (text: string) => faults.push({ kind: 'footer', text })
  const src = section.querySelector('.foot img')?.getAttribute('src') ?? ''
  const file = /\/logos\/([a-z]+)(-dark)?\.svg$/.exec(src)
  const product = [...section.classList].find((c) => c.startsWith('product-'))?.slice(8)
  if (!file) foot('no lockup (a file of ds/forspring/logos/) in .foot')
  else {
    const dark = section.classList.contains('dark')
    if (dark !== Boolean(file[2])) foot(`${src} on a ${dark ? 'dark' : 'light'} slide`)
    if (file[1] !== (product ?? 'forspring')) foot(`${src} on a ${product ?? 'forspring'} slide`)
  }
  if (!section.querySelector('.foot .pn')) foot('no page number (.pn) in .foot')

  if (section.lastElementChild?.localName !== 'aside' || !words(section.lastElementChild))
    notes.push('no speaker notes (<aside>, last in the section)')
  return { faults, notes }
}

type Deck = {
  order?: string[]
  faces?: Record<
    string,
    { family: string; src?: string; files?: { src: string; weight?: string | number }[] }
  >
}

/** The folder that holds deck.json: <dir>/project, or <dir> itself. */
function projectOf(dir: string): string {
  const found = [join(resolve(dir), 'project'), resolve(dir)].find((d) =>
    existsSync(join(d, 'deck.json')),
  )
  if (!found) throw new Error(`no deck.json in ${dir} or ${dir}/project`)
  return found
}

/** Draws every slide of the deck in `dir`, writes a PNG each and report.json to `out`, and returns what it found. */
export async function checkDeck(dir: string, out: string): Promise<SlideReport[]> {
  const project = projectOf(dir)
  const deck = JSON.parse(readFileSync(join(project, 'deck.json'), 'utf8')) as Deck
  const onDisk = readdirSync(join(project, 'slides'))
    .filter((f) => f.endsWith('.html'))
    .map((f) => basename(f, '.html'))
  const order = deck.order ?? []
  // A file the order leaves out is shown last, as Slides shows it.
  const ids = [...order, ...onDisk.filter((id) => !order.includes(id)).sort()]
  const faces = Object.values(deck.faces ?? {})
    .flatMap((f) =>
      (f.files ?? [{ src: f.src ?? '', weight: undefined }]).map(
        (x) =>
          `@font-face { font-family: "${f.family}"; src: url("/${x.src}"); font-weight: ${x.weight ?? 'normal'}; }`,
      ),
    )
    .join('\n')
  mkdirSync(out, { recursive: true })

  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ args: ['--font-render-hinting=none'] })
  const reports: SlideReport[] = []
  try {
    for (const [i, id] of ids.entries()) {
      const picture = `${String(i + 1).padStart(2, '0')}-${id}.png`
      if (!onDisk.includes(id)) {
        const text = `deck.json's order names ${id}, but slides/${id}.html is not there`
        reports.push({ id, picture: '', faults: [{ kind: 'file', text }], notes: [] })
        continue
      }
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
      const failed = new Set<string>()
      await page.route('**/*', async (route) => {
        const url = new URL(route.request().url())
        if (url.origin !== ORIGIN) {
          failed.add(`${url.href} is not a file of the deck, and nothing else may load`)
          return route.abort()
        }
        if (url.pathname === '/slide') {
          const slide = readFileSync(join(project, 'slides', `${id}.html`), 'utf8')
          return route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<!doctype html><meta charset="utf-8"><title>${id}</title><style>${HOST_CSS}\nbody { counter-reset: page ${i}; }\n${faces}</style><link rel="stylesheet" href="/project/deck.css">${slide}`,
          })
        }
        const path = decodeURIComponent(url.pathname).replace(/^\/(project\/)?/, '')
        const file = resolve(project, path)
        const inside = file.startsWith(project + sep)
        if (!inside || !existsSync(file) || !statSync(file).isFile()) {
          failed.add(`${url.pathname} is not in the deck`)
          return route.fulfill({ status: 404, body: '' })
        }
        return route.fulfill({
          contentType: TYPES[extname(file)] ?? 'application/octet-stream',
          body: readFileSync(file),
        })
      })
      await page.goto(`${ORIGIN}/slide`)
      const skipped = await page.evaluate(drawExtras)
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const found = await page.evaluate(measure)
      await page.screenshot({ path: join(out, picture), animations: 'disabled' })
      await page.close()
      reports.push({
        id,
        picture,
        faults: [...failed].map((text): Fault => ({ kind: 'request', text })).concat(found.faults),
        notes: [
          ...found.notes,
          ...skipped.map((s) => `not drawn here, look at it in Slides: ${s}`),
          ...(order.includes(id) ? [] : ["not in deck.json's order, so it comes last"]),
        ],
      })
    }
  } finally {
    await browser.close()
  }
  writeFileSync(join(out, 'report.json'), `${JSON.stringify(reports, null, 2)}\n`)
  return reports
}

/** The report as lines: a line per slide, its faults and notes under it, the total last. */
export function reportLines(reports: SlideReport[]): string[] {
  const total = reports.reduce((n, r) => n + r.faults.length, 0)
  return [
    ...reports.flatMap((r, i) => [
      `${String(i + 1).padStart(2)} ${r.id}: ${r.faults.length ? `${r.faults.length} fault(s)` : 'ok'}`,
      ...r.faults.map((f) => `     ${f.kind}: ${f.text}`),
      ...r.notes.map((n) => `     note: ${n}`),
    ]),
    `slides: ${reports.length} drawn at 1920 x 1080, ${total} fault(s)`,
  ]
}

// --- the command ----------------------------------------------------------------------------------------------

const USAGE = `pnpm slides new <folder> [--title "…"]
pnpm slides check <folder> [--out <dir>]`

if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { title: { type: 'string' }, out: { type: 'string' } },
    })
    const [command, dir, ...rest] = positionals
    if (!dir || rest.length || (command !== 'new' && command !== 'check')) throw new Error(USAGE)
    if (command === 'new') {
      const project = newDeck(dir, values.title)
      console.log(
        `${project}: one slide per layout. Keep the ones you need, then: pnpm slides check ${dir}`,
      )
    } else {
      const out = resolve(values.out ?? join(dir, 'check'))
      const reports = await checkDeck(dir, out)
      console.log([...reportLines(reports), `pictures: ${out}`].join('\n'))
      if (reports.some((r) => r.faults.length)) process.exitCode = 1
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e)
    process.exitCode = 2
  }
}
