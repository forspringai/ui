// A page head's two phone options (D-237; tick 5m5): `.meta.stack-phone` stacks its facts one per line, label beside value, at
// 560 px and under and keeps one row above; a lone `phoneMenu` button is the row menu's borderless square with a 44 px hit area on a
// phone and the plain bordered small button above. Runs in Chromium (pnpm test:browser; ui-ci has no browser). Invented names.
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { button } from '../src/html.ts'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
}

const PAGE = `<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/dist/tokens.css"><link rel="stylesheet" href="/dist/fonts.css"><link rel="stylesheet" href="/dist/components.css"></head>
<body><main class="wrap"><h1>Bageriet Fjordbakken</h1>
<p class="meta stack-phone"><span class="fact"><span>Ejer</span><span>Karen Holm</span></span><span class="fact"><span>Oprettet</span><span>3. marts 2026</span></span><span class="fact"><span>Plan</span><span>Standard</span></span></p>
<div class="actions">${button({ icon: 'more-horizontal', label: '', ariaLabel: 'Flere handlinger', phoneMenu: true })}</div>
</main></body></html>`

let server: Server
let base: string
let browser: Browser

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    if (path === '/head.html') {
      res.writeHead(200, { 'content-type': TYPES['.html']! })
      return void res.end(PAGE)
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

async function open(width: number): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 800 } })
  const p = await context.newPage()
  await p.goto(`${base}/head.html`)
  await p.evaluate(() => document.fonts.ready)
  return p
}

const measure = (p: Page) =>
  p.evaluate(() => {
    const facts = [...document.querySelectorAll<HTMLElement>('.meta .fact')].map((f) => {
      const [label, value] = [...f.children].map((c) => c.getBoundingClientRect())
      return {
        labelTop: label!.top,
        valueTop: value!.top,
        labelRight: label!.right,
        valueLeft: value!.left,
      }
    })
    const btn = document.querySelector<HTMLElement>('button.row-menu-phone')!
    const cs = getComputedStyle(btn)
    const after = getComputedStyle(btn, '::after')
    return {
      facts,
      borderWidth: Number.parseFloat(cs.borderTopWidth),
      borderColor: cs.borderTopColor,
      afterWidth: Number.parseFloat(after.width),
      afterHeight: Number.parseFloat(after.height),
    }
  })

test('at 390 the facts read one per line, label beside value, and the lone More button is borderless with a 44 px hit area', async () => {
  const p = await open(390)
  const m = await measure(p)
  expect(m.facts).toHaveLength(3)
  for (const f of m.facts) {
    expect(Math.abs(f.labelTop - f.valueTop)).toBeLessThan(2)
    expect(f.valueLeft).toBeGreaterThanOrEqual(f.labelRight)
  }
  const tops = m.facts.map((f) => f.labelTop)
  expect(new Set(tops.map(Math.round)).size).toBe(3)
  expect(m.borderColor).toBe('rgba(0, 0, 0, 0)')
  expect(m.afterWidth).toBeGreaterThanOrEqual(44)
  expect(m.afterHeight).toBeGreaterThanOrEqual(44)
  await p.context().close()
})

test('at 1280 the same markup shows the facts in one row and a bordered button', async () => {
  const p = await open(1280)
  const m = await measure(p)
  expect(new Set(m.facts.map((f) => Math.round(f.labelTop))).size).toBe(1)
  expect(m.borderWidth).toBeGreaterThanOrEqual(1)
  expect(m.borderColor).not.toBe('rgba(0, 0, 0, 0)')
  await p.context().close()
})
