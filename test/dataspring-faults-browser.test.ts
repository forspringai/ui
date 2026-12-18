// Kit faults DataSpring found in production pictures (D-252, tick t5h, epic doz; D-258, D-261, tick gwb). Chromium (pnpm test:browser; ui-ci has no browser).
//  1. The bar follows the nearest data-theme: on a scope element, on html, from the system with no attribute, and through a token
//     scope that is not the root (a product that scopes the kit's files under its own class, as DataSpring does, puts the token block's
//     `color-scheme: light dark` on that class: it must not shadow the explicit theme the page already chose on html).
//  2. The kit DataTable at 390 px scrolls inside its frame with the server table's edge shadows, a first column that stays put, and
//     is reachable by keyboard. It must do so with the kit's CSS alone: a product's Tailwind does not scan node_modules, so the
//     utility classes on the markup may be absent.
//  3. Its label is the table's name for a screen reader; a visible caption is left aligned, never centred on the border.
//  4. The header's first cell has its row's surface, also when the product's header class sits in Tailwind's utilities layer below
//     the kit's, and stays over the product's sticky header cells that scroll under it (D-258, D-261).
// The DataTable markup is the block's own (react-dom/server), the CSS the built dist, no Tailwind on the page. Invented names.
import { createReadStream, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { DataTable, type DataTableColumn } from '../src/blocks/data-table.ts'
import { bar } from '../src/html.ts'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
}

const LINKS = ['tokens', 'fonts', 'components', 'shadcn']
  .map((f) => `<link rel="stylesheet" href="/dist/${f}.css">`)
  .join('')
// A rich app loads the tokens and the shadcn preset, not components.css (DataSpring scopes that file under its own class).
const RICH = ['tokens', 'fonts', 'shadcn']
  .map((f) => `<link rel="stylesheet" href="/dist/${f}.css">`)
  .join('')
const barHtml = String(
  bar({
    lang: 'en',
    product: 'dataspring',
    productLabel: 'DataSpring',
    home: '#',
    userMenu: {
      name: 'Karen Holm',
      email: 'karen@example.com',
      accountHref: '#',
      signOut: { action: '#' },
    },
  }),
)
const doc = (htmlAttr: string, head: string, body: string) =>
  `<!doctype html><html lang="en" ${htmlAttr}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head}</head><body>${body}</body></html>`

type Row = { id: string; [k: string]: string }
const columns: DataTableColumn<Row>[] = [
  'Pipeline',
  'Schedule',
  'Next fire',
  'Last run',
  'Tables',
  'Rows',
  'Freshness',
].map((header, i) => ({
  key: `c${i}`,
  header,
  rowHeader: i === 0,
  align: i === 5 ? 'end' : 'start',
}))
const rows: Row[] = ['eregnskab', 'shopify_orders', 'gsc'].map((name, r) => ({
  id: `r${r}`,
  ...Object.fromEntries(columns.map((c, i) => [c.key, i === 0 ? name : `${c.header} ${r + 1}`])),
}))
const table = (extra: { caption?: string } = {}) =>
  renderToStaticMarkup(
    createElement(DataTable<Row>, {
      columns,
      rows,
      rowKey: (r) => r.id,
      label: 'Pipelines',
      ...extra,
    }),
  )

// D-261: DataSpring's shape. The product's Tailwind declares its four layers before the kit's files load, so the kit's layers rank
// above the product's utilities; its vendored shadcn TableHead puts the same utility classes on every header cell: a soft surface of
// its own and a header that sticks at the top.
const PRODUCT_LAYERS = '<style>@layer theme, base, components, utilities;</style>'
const PRODUCT_UTILITIES = `<style>@layer utilities {
  .bg-soft { background-color: light-dark(rgb(241 241 236), rgb(22 23 30)); }
  .sticky { position: sticky; }
  .top-0 { top: 0; }
  .z-10 { z-index: 10; }
  .px-2 { padding-inline: 8px; }
}</style>`
const HEAD_CLASS = 'sticky top-0 z-10 bg-soft px-2'
const productTable = () =>
  `<div data-slot="table-container"><table data-slot="table"><thead data-slot="table-header"><tr data-slot="table-row">${columns
    .map((c) => `<th data-slot="table-head" class="${HEAD_CLASS}">${c.header}</th>`)
    .join('')}</tr></thead><tbody data-slot="table-body">${rows
    .map(
      (r) =>
        `<tr data-slot="table-row">${columns.map((c) => `<td data-slot="table-cell">${r[c.key]}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div>`

// A token scope that is not the root: the kit's tokens with `:root` renamed to `.scope`, the way a product scopes the package's file.
const scopedTokens = () =>
  readFileSync(join(root, 'dist/tokens.css'), 'utf8').replaceAll(':root', '.scope')

const PAGES: Record<string, string> = {
  '/bar-scope.html': doc('', LINKS, `<div data-theme="dark">${barHtml}</div>`),
  '/bar-root.html': doc('data-theme="dark"', LINKS, barHtml),
  '/bar-system.html': doc('', LINKS, barHtml),
  '/bar-token-scope.html': doc(
    'data-theme="dark"',
    `<style>${scopedTokens()}</style><link rel="stylesheet" href="/dist/components.css">`,
    `<div class="scope" data-product="dataspring">${barHtml}</div>`,
  ),
  '/bar-nested-light.html': doc(
    'data-theme="dark"',
    LINKS,
    `<div data-theme="light">${barHtml}</div>`,
  ),
  '/table.html': doc('', RICH, `<main style="padding:16px">${table()}</main>`),
  // A product's own header class on every th, unlayered the way a product's CSS is (D-258).
  '/table-header-class.html': doc(
    '',
    `${RICH}<style>[data-slot="table-head"] { background-color: var(--muted); }</style>`,
    `<main style="padding:16px">${table()}</main>`,
  ),
  '/table-product-layer.html': doc(
    '',
    `${PRODUCT_LAYERS}${RICH}${PRODUCT_UTILITIES}`,
    `<main style="padding:16px">${productTable()}</main>`,
  ),
  '/table-caption.html': doc(
    '',
    RICH,
    `<main style="padding:16px">${table({ caption: 'Pipelines' })}</main>`,
  ),
}

let server: Server
let base: string
let browser: Browser

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    if (PAGES[path]) {
      res.writeHead(200, { 'content-type': TYPES['.html']! })
      return void res.end(PAGES[path])
    }
    const file = normalize(join(root, path))
    if (!file.startsWith(root)) return void res.writeHead(403).end()
    try {
      if (!statSync(file).isFile()) throw new Error('dir')
    } catch {
      return void res.writeHead(404).end()
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  })
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await new Promise((ok) => server?.close(ok))
})

async function open(
  file: string,
  width: number,
  colorScheme: 'light' | 'dark' = 'light',
): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme })
  const p = await context.newPage()
  await p.goto(`${base}/${file}`)
  await p.evaluate(() => document.fonts.ready)
  return p
}

const barBg = (p: Page) =>
  p.evaluate(() => getComputedStyle(document.querySelector('.bar')!).backgroundColor)
const DARK = 'rgb(42, 41, 39)'
const LIGHT = 'rgb(255, 255, 255)'

test.each([
  ['bar-scope.html', 'light', DARK, 'data-theme=dark on a scope element'],
  ['bar-scope.html', 'dark', DARK, 'the same, system dark'],
  ['bar-root.html', 'light', DARK, 'data-theme=dark on html'],
  ['bar-system.html', 'dark', DARK, 'no attribute, the system is dark'],
  ['bar-system.html', 'light', LIGHT, 'no attribute, the system is light'],
  [
    'bar-token-scope.html',
    'light',
    DARK,
    'html says dark, the token scope sets no theme: the scope does not shadow it',
  ],
  ['bar-nested-light.html', 'dark', LIGHT, 'the nearest data-theme wins: light inside dark'],
] as const)(
  'the bar follows the nearest theme: %s, system %s (%s)',
  async (file, system, want, _why) => {
    const p = await open(file, 1440, system)
    expect(await barBg(p)).toBe(want)
    await p.context().close()
  },
)

test("the DataTable scrolls sideways inside its frame at 390 px, never clipped, with the server table's edge shadows", async () => {
  const p = await open('table.html', 390)
  const m = await p.evaluate(() => {
    const c = document.querySelector<HTMLElement>('[data-slot="table-container"]')!
    const cs = getComputedStyle(c)
    const lastTh = [...c.querySelectorAll('thead th')].pop()!
    return {
      overflowX: cs.overflowX,
      scrollable: c.scrollWidth > c.clientWidth + 40,
      pageFits: document.documentElement.scrollWidth <= window.innerWidth,
      lastBeyond: lastTh.getBoundingClientRect().right > c.getBoundingClientRect().right,
      shadows: (cs.backgroundImage.match(/radial-gradient/g) ?? []).length,
      region: c.getAttribute('role'),
      tabindex: c.getAttribute('tabindex'),
      name: c.getAttribute('aria-label'),
    }
  })
  expect(m).toMatchObject({
    overflowX: 'auto',
    scrollable: true,
    pageFits: true,
    lastBeyond: true,
    shadows: 2,
    region: 'region',
    tabindex: '0',
    name: 'Pipelines',
  })
  await p.context().close()
})

test('the first column stays put and is never cut when the table is scrolled to its end', async () => {
  const p = await open('table.html', 390)
  const m = await p.evaluate(() => {
    const c = document.querySelector<HTMLElement>('[data-slot="table-container"]')!
    c.scrollLeft = c.scrollWidth
    const first = c.querySelector('tbody th')!.getBoundingClientRect()
    const box = c.getBoundingClientRect()
    return {
      scrolled: c.scrollLeft > 0,
      firstLeft: Math.round(first.left - box.left),
      firstVisible: first.right <= box.right && first.width > 40,
    }
  })
  expect(m.scrolled).toBe(true)
  expect(m.firstLeft).toBeLessThanOrEqual(1)
  expect(m.firstVisible).toBe(true)
  await p.context().close()
})

test.each([390, 1440])(
  'the label is a visually hidden caption at %i px, named for a screen reader',
  async (w) => {
    const p = await open('table.html', w)
    const m = await p.evaluate(() => {
      const cap = document.querySelector('caption')!
      const r = cap.getBoundingClientRect()
      return {
        text: cap.textContent,
        w: r.width,
        h: r.height,
        clip: getComputedStyle(cap).clipPath,
      }
    })
    expect(m.text).toBe('Pipelines')
    expect(m.w).toBeLessThanOrEqual(1)
    expect(m.h).toBeLessThanOrEqual(1)
    await p.context().close()
  },
)

test.each([390, 1440])(
  "a visible caption is left aligned like the server table's, at %i px",
  async (w) => {
    const p = await open('table-caption.html', w)
    const m = await p.evaluate(() => {
      const cap = document.querySelector('caption')!
      const c = document.querySelector('[data-slot="table-container"]')!
      return {
        align: getComputedStyle(cap).textAlign,
        left: Math.round(cap.getBoundingClientRect().left - c.getBoundingClientRect().left),
        h: cap.getBoundingClientRect().height,
      }
    })
    expect(['left', 'start']).toContain(m.align)
    expect(m.left).toBeLessThanOrEqual(2)
    expect(m.h).toBeGreaterThan(16)
    await p.context().close()
  },
)

// D-258: the header's first cell has the surface of the cells beside it. It is sticky, so it stays opaque.
const headerSurfaces = (p: Page) =>
  p.evaluate(() => {
    const surface = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = getComputedStyle(e).backgroundColor
        if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c
      }
      return 'none'
    }
    const [first, second] = document.querySelectorAll('[data-slot="table-header"] th')
    return {
      first: getComputedStyle(first!).backgroundColor,
      firstSurface: surface(first!),
      second: surface(second!),
    }
  })

test.each(['light', 'dark'] as const)(
  "the header's first cell has its siblings' surface, system %s",
  async (scheme) => {
    const p = await open('table.html', 1440, scheme)
    const m = await headerSurfaces(p)
    expect(m.first).not.toMatch(/rgba\(.*, 0\)|transparent/)
    expect(m.firstSurface).toBe(m.second)
    await p.context().close()
  },
)

test.each(['light', 'dark'] as const)(
  "a product's header class gives one surface across the header row, system %s",
  async (scheme) => {
    const p = await open('table-header-class.html', 1440, scheme)
    const m = await headerSurfaces(p)
    expect(m.first).toBe(m.second)
    await p.context().close()
  },
)

// D-261: the product's header class sits in Tailwind's utilities layer, which ranks below the kit's. The first cell still takes it,
// as its siblings do, and stays opaque.
test.each([
  ['light', 'rgb(241, 241, 236)'],
  ['dark', 'rgb(22, 23, 30)'],
] as const)(
  "a product's header class in the utilities layer, under the kit's layers, gives one surface across the header row, system %s",
  async (scheme, soft) => {
    const p = await open('table-product-layer.html', 1440, scheme)
    const m = await headerSurfaces(p)
    expect(m.second).toBe(soft)
    expect(m.first).toBe(m.second)
    await p.context().close()
  },
)

// D-261: the product's header cells are positioned with a z-index of their own (sticky top-0 z-10). Scrolled sideways, they pass
// under the first header cell; nothing of them may show over it.
test("scrolled sideways, the header's first cell stays over the product's sticky header cells that pass under it", async () => {
  const p = await open('table-product-layer.html', 390)
  const m = await p.evaluate(() => {
    const c = document.querySelector<HTMLElement>('[data-slot="table-container"]')!
    c.scrollLeft = 120
    const first = c.querySelector('thead th')!
    const r = first.getBoundingClientRect()
    const over = new Set<string>()
    for (let x = r.left + 2; x < r.right - 2; x += 4) {
      const el = document.elementFromPoint(x, r.top + r.height / 2)
      if (el && el !== first && !first.contains(el)) over.add(el.textContent ?? '')
    }
    return { scrolled: c.scrollLeft > 0, over: [...over] }
  })
  expect(m.scrolled).toBe(true)
  expect(m.over).toEqual([])
  await p.context().close()
})
