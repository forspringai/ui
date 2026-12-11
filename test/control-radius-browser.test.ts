// One control radius in a browser (D-155): every control class the demo and the button inventory draw (buttons of every variant,
// fields, selects, textareas, the segmented control, pressable chips, Google's button) has the same computed corner,
// --radius-control, at a desktop and a phone width, light and dark; read-only tags and badges stay pills. And control-radius, the
// audit rule that guards it, finds nothing there. Runs in Chromium (pnpm test:browser; ui-ci has no browser).
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium } from 'playwright'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { type BasicsFinding, controlHeight, controlRadius } from '../src/audit/basics-measures.ts'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

let server: Server
let base: string
let browser: Browser

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    let file = normalize(join(root, path))
    if (!file.startsWith(root)) return void res.writeHead(403).end()
    try {
      if (statSync(file).isDirectory()) file = join(file, 'index.html')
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

const PAGES = ['/dist/demo/index.html', '/dist/demo/buttons.html']

test('every control class drawn in the demo has the one control radius, and the tags and badges stay pills', async () => {
  for (const width of [1280, 380])
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await context.newPage()
      try {
        for (const p of PAGES) {
          await page.goto(`${base}${p}?theme=${theme}`)
          const m = await page.evaluate(() => {
            const probe = document.createElement('span')
            probe.style.cssText = 'position:absolute;border-radius:var(--radius-control)'
            document.body.append(probe)
            const token = getComputedStyle(probe).borderTopLeftRadius
            probe.remove()
            // a multi-select's chip is a removable tag (a pill); its x button is part of the pill
            const MARK = '.tag, .badge, .avatar, .mc-chip'
            const CONTROL =
              'button, a.button, a.chip, input, select, textarea, [role="button"], .segmented-options, .gsi'
            const byClass = new Map<string, Set<string>>()
            for (const el of document.querySelectorAll(CONTROL)) {
              if (
                el.matches(
                  'input[type="hidden"], input[type="checkbox"], input[type="radio"], input[type="range"], input[type="color"]',
                )
              )
                continue
              if (
                el.closest(MARK) ||
                el.parentElement?.closest('button, a.button, a.chip, [role="button"]')
              )
                continue
              if (!el.checkVisibility({ visibilityProperty: true })) continue
              const r = el.getBoundingClientRect()
              if (r.width < 2 || r.height < 2) continue
              const cls = `${el.tagName.toLowerCase()}${[...el.classList]
                .sort()
                .map((c) => `.${c}`)
                .join('')}`
              const set = byClass.get(cls) ?? new Set<string>()
              set.add(getComputedStyle(el).borderTopLeftRadius)
              byClass.set(cls, set)
            }
            const pills = [...document.querySelectorAll('.tag, .badge')]
              .filter((el) => el.checkVisibility())
              .map((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))
            return {
              token,
              classes: [...byClass].map(([cls, radii]) => [cls, [...radii]] as const),
              pills,
            }
          })
          expect(m.token, p).toBe('3px')
          expect(m.classes.length, `${p}: no control found`).toBeGreaterThan(5)
          const off = m.classes.filter(([, radii]) => radii.length !== 1 || radii[0] !== m.token)
          expect(off, `${p} at ${width} ${theme}`).toEqual([])
          expect(
            m.pills.every((r) => r >= 999),
            `${p}: a tag or badge lost its pill`,
          ).toBe(true)
          // the guard itself: the demo has no control-radius finding
          // sent as source text, as ui-audit does (audit.ts inPage): the functions take no argument in the page
          for (const rule of [controlRadius, controlHeight])
            expect(
              await page.evaluate(rule as () => BasicsFinding[]),
              `${p} at ${width} ${theme}`,
            ).toEqual([])
        }
      } finally {
        await context.close()
      }
    }
}, 180_000)
