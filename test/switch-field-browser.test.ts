// A Basecoat/barecn switch (<input type="checkbox" role="switch" class="input">) is not a text field (D-253): the kit's field rules
// (radius --radius-control, width 100%, the 44px box) leave it alone, so it keeps its own pill radius and its own size, while a plain
// text input beside it keeps the control radius and the control height. Runs in Chromium (pnpm test:browser; ui-ci has no browser).
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium } from 'playwright'
import { afterAll, beforeAll, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
}

let server: Server
let base: string
let browser: Browser

beforeAll(async () => {
  server = createServer((req, res) => {
    const file = normalize(
      join(root, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)),
    )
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

test('a switch input keeps its pill radius and size; a text input keeps the control radius and height', async () => {
  for (const width of [1280, 390])
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({ viewport: { width, height: 700 } })
      const page = await context.newPage()
      try {
        await page.goto(`${base}/test/fixtures/switch-field.html`)
        await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
        const m = await page.evaluate(() => {
          const read = (sel: string) => {
            const el = document.querySelector(sel) as HTMLElement
            const cs = getComputedStyle(el)
            return {
              radius: cs.borderTopLeftRadius,
              height: el.getBoundingClientRect().height,
              width: el.getBoundingClientRect().width,
            }
          }
          return { on: read('#s1'), off: read('#s2'), text: read('#t1') }
        })
        const where = `${width} ${theme}`
        for (const s of [m.on, m.off]) {
          expect(parseFloat(s.radius), `switch radius at ${where}`).toBeGreaterThanOrEqual(999)
          expect(s.height, `switch height at ${where}`).toBeCloseTo(18.4, 0)
          expect(s.width, `switch width at ${where}`).toBeCloseTo(32, 0)
        }
        expect(m.text.radius, `text radius at ${where}`).toBe('3px')
        expect(m.text.height, `text height at ${where}`).toBeGreaterThanOrEqual(44)
      } finally {
        await context.close()
      }
    }
}, 120_000)
