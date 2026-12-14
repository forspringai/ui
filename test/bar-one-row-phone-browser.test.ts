// The one-row bar on a phone with a long org name (D-236; tick uhv, the SiteSpring report of 12 Dec 2026): brand, org switcher,
// product switcher, help and the person did not fit one row at 390 px, so the wordmark was clipped and the org name cut. On a phone
// the org switcher takes its own full-width row under the brand's row; the brand never shrinks; a bar whose items fit one row
// (no org switcher) stays one row; at 1280 nothing moves. The pages are shell()'s own output, served from the helpers, so they
// cannot drift. Runs in Chromium (pnpm test:browser; ui-ci has no browser). Invented names.
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { raw, type ShellOptions, shell } from '../src/html.ts'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
}

const LONG = 'Bageriet Fjordbakken og Soenner ApS'

const page = (withOrg: boolean): string =>
  String(
    shell({
      lang: 'da',
      title: 'Sider',
      product: 'sitespring',
      productLabel: 'SiteSpring',
      home: '#',
      favicon: false,
      head: raw(`<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">`),
      ...(withOrg
        ? {
            org: {
              current: { slug: 'fjordbakken', name: LONG, role: 'owner' },
              orgs: [
                { slug: 'fjordbakken', name: LONG, role: 'owner', href: '#' },
                { slug: 'acme', name: 'Acme Energi', role: 'admin', href: '#' },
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
      help: { lang: 'da', product: 'SiteSpring', appVersion: '2026.12.1', signInHref: '/log-ind' },
      body: [raw('<h1>Sider</h1>')],
    } satisfies ShellOptions),
  )

let server: Server
let base: string
let browser: Browser

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    if (path === '/bar-org.html' || path === '/bar-plain.html') {
      res.writeHead(200, { 'content-type': TYPES['.html']! })
      return void res.end(page(path === '/bar-org.html'))
    }
    const file = normalize(join(root, path))
    if (!file.startsWith(root)) return void res.writeHead(403).end()
    try {
      statSync(file)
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

async function open(file: string, width: number): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 800 } })
  const p = await context.newPage()
  await p.goto(`${base}/${file}`)
  await p.evaluate(() => document.fonts.ready)
  return p
}

const ITEMS = [
  '.brand',
  '.org-switcher > summary',
  '.product-switcher > summary',
  '.help-trigger',
  '.user-menu > summary',
]

// Every bar item's box, rounded to a tenth, and what the brand and the org name show.
const measure = (p: Page) =>
  p.evaluate((items) => {
    const inner = document.querySelector('.bar-inner')!
    const found = items
      .map((s) => [s, inner.querySelector<HTMLElement>(s)] as const)
      .filter((e): e is readonly [string, HTMLElement] => e[1] !== null)
    const r1 = (n: number) => Math.round(n * 10) / 10
    const rects = Object.fromEntries(
      found.map(([s, el]) => {
        const r = el.getBoundingClientRect()
        return [s, { x: r1(r.x), y: r1(r.y), w: r1(r.width), h: r1(r.height) }]
      }),
    )
    const overlaps: string[] = []
    for (const [i, [a, ea]] of found.entries())
      for (const [b, eb] of found.slice(i + 1)) {
        const p = ea.getBoundingClientRect()
        const q = eb.getBoundingClientRect()
        const x = Math.min(p.right, q.right) - Math.max(p.left, q.left)
        const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)
        if (x > 0.5 && y > 0.5) overlaps.push(`${a} and ${b}`)
      }
    const clipped = (el: Element | null) =>
      el !== null && (el.scrollWidth > el.clientWidth || el.getBoundingClientRect().width < 1)
    const brand = inner.querySelector<HTMLElement>('.brand')!
    const word = brand.querySelector<HTMLElement>('.word')!
    const name = inner.querySelector<HTMLElement>('.org-switcher .bar-menu-name')
    const outside = found
      .filter(([, el]) => {
        const r = el.getBoundingClientRect()
        return r.left < 0 || r.right > window.innerWidth + 0.5
      })
      .map(([s]) => s)
    const rowOne = found
      .filter(([s]) => s !== '.org-switcher > summary')
      .map(([, el]) => el.getBoundingClientRect())
    return {
      rects,
      overlaps,
      outside,
      pageScrolls: document.documentElement.scrollWidth > window.innerWidth,
      brandClipped:
        clipped(brand) ||
        clipped(word) ||
        word.scrollWidth > word.getBoundingClientRect().width + 0.5,
      orgSummaryClipped: clipped(inner.querySelector('.org-switcher > summary')),
      orgNameInFull: name === null ? null : !clipped(name) && name.textContent === name.innerText,
      rowOneIsOneRow: rowOne.every((a) =>
        rowOne.every((b) => a.top < b.bottom && b.top < a.bottom),
      ),
      orgRow: (() => {
        const r = inner.querySelector('.org-switcher')?.getBoundingClientRect()
        return r ? { x: r.x, right: r.right } : null
      })(),
      gutter: {
        left: inner.getBoundingClientRect().left + parseFloat(getComputedStyle(inner).paddingLeft),
        right:
          inner.getBoundingClientRect().right - parseFloat(getComputedStyle(inner).paddingRight),
      },
    }
  }, ITEMS)

for (const width of [390, 360]) {
  test(`${width} px: brand, a long org name, products, help and the person: nothing clipped, nothing overlaps, the org name in full`, async () => {
    const p = await open('bar-org.html', width)
    try {
      const m = await measure(p)
      // One object, so a failure shows every part at once. Brand, products, help and the person stay on one row.
      expect({
        overlaps: m.overlaps,
        outside: m.outside,
        pageScrolls: m.pageScrolls,
        brandClipped: m.brandClipped,
        orgSummaryClipped: m.orgSummaryClipped,
        orgNameInFull: m.orgNameInFull,
        rowOneIsOneRow: m.rowOneIsOneRow,
      }).toEqual({
        overlaps: [],
        outside: [],
        pageScrolls: false,
        brandClipped: false,
        orgSummaryClipped: false,
        orgNameInFull: true,
        rowOneIsOneRow: true,
      })
      // The org switcher has its own row under the brand's, the bar's full width less its gutters.
      const org = m.rects['.org-switcher > summary']!
      const brand = m.rects['.brand']!
      expect(org.y).toBeGreaterThanOrEqual(brand.y + brand.h - 0.5)
      expect(Math.abs(org.x - m.gutter.left)).toBeLessThanOrEqual(1)
      expect(Math.abs(m.orgRow!.x - m.gutter.left)).toBeLessThanOrEqual(1)
      expect(Math.abs(m.orgRow!.right - m.gutter.right)).toBeLessThanOrEqual(1)
    } finally {
      await p.context().close()
    }
  }, 60_000)
}

test('390 px: brand, help and the person without an org switcher stay one row', async () => {
  const p = await open('bar-plain.html', 390)
  try {
    const m = await measure(p)
    expect(m.rowOneIsOneRow).toBe(true)
    expect(m.overlaps).toEqual([])
    expect(m.outside).toEqual([])
    expect(m.brandClipped).toBe(false)
  } finally {
    await p.context().close()
  }
}, 60_000)

// Recorded from 0.112.0 (before the change): at 1280 every item keeps its box, to 1px.
const WIDE: Record<string, { x: number; y: number; w: number; h: number }> = {
  '.brand': { x: 200, y: 10, w: 125.9, h: 44 },
  '.org-switcher > summary': { x: 341.9, y: 16, w: 256, h: 32 },
  '.product-switcher > summary': { x: 613.9, y: 16, w: 105, h: 32 },
  '.help-trigger': { x: 945.5, y: 16, w: 83, h: 32 },
  '.user-menu > summary': { x: 1044.5, y: 16, w: 35.5, h: 32 },
}

test('1280 px: every bar item keeps the box it had before the change', async () => {
  const p = await open('bar-org.html', 1280)
  try {
    const m = await measure(p)
    expect(Object.keys(m.rects)).toEqual(ITEMS)
    for (const s of ITEMS) {
      const want = WIDE[s]!
      const got = m.rects[s]!
      for (const k of ['x', 'y', 'w', 'h'] as const)
        expect(Math.abs(got[k] - want[k]), `${s} ${k}`).toBeLessThanOrEqual(1)
    }
    // At 1280 the switcher keeps its 16rem cap, as before: a name this long is cut there, unchanged.
    expect(m.overlaps).toEqual([])
  } finally {
    await p.context().close()
  }
}, 60_000)
