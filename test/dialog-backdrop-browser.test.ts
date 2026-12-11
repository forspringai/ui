// The modal dialog's dim covers the whole viewport at any scroll position and any page height (D-183). The native ::backdrop is
// position:fixed, inset 0, in the top layer; this proves it in Chromium on a 4000 px page: its computed box, then viewport
// screenshots at the top, in the middle and at the very bottom, compared pixel by pixel with the same page without the dialog.
// Light dims towards ink; dark dims towards the ground. Runs in Chromium (pnpm test:browser; ui-ci has no browser).
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium } from 'playwright'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { luma, readPng } from './helpers/png.ts'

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

const SIZES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]

// Dark: the dim is the ground colour at 45%, and the page's own ground is that colour, so on the bare page it changes nothing
// (measured: 0 levels at every point). That is a finding (D-183), kept as a test.fails below that flips when the dim is visible.
async function check(
  size: { width: number; height: number },
  scheme: 'light' | 'dark',
  darkMustShow: boolean,
) {
  {
    const context = await browser.newContext({ viewport: size, colorScheme: scheme })
    const page = await context.newPage()
    try {
      await page.goto(`${base}/test/fixtures/dialog-tall.html`)
      const { width: w, height: h } = size
      const maxScroll = await page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight,
      )
      expect(maxScroll).toBeGreaterThan(3000)
      // the points to read: four corners and the middle of the left and right edges, 2 px in (outside the dialog box)
      const pts: [number, number][] = [
        [2, 2],
        [w - 3, 2],
        [2, h - 3],
        [w - 3, h - 3],
        [2, Math.floor(h / 2)],
        [w - 3, Math.floor(h / 2)],
      ]
      const scrolls = [0, 1500, maxScroll]

      // the page without the dialog, at each scroll position
      const bare: number[][] = []
      for (const y of scrolls) {
        await page.evaluate((t) => scrollTo(0, t), y)
        const png = readPng(await page.screenshot())
        bare.push(pts.map(([x, py]) => luma(png.at(x, py))))
      }

      await page.evaluate(() => scrollTo(0, 0))
      await page.click('#open')
      expect(
        await page.evaluate(
          () => (document.getElementById('delete-site') as HTMLDialogElement).open,
        ),
      ).toBe(true)
      expect(
        await page.evaluate(() => document.getElementById('delete-site')?.matches(':modal')),
      ).toBe(true)

      const bd = await page.evaluate(() => {
        const s = getComputedStyle(document.getElementById('delete-site') as Element, '::backdrop')
        return {
          position: s.position,
          top: s.top,
          right: s.right,
          bottom: s.bottom,
          left: s.left,
          width: s.width,
          height: s.height,
        }
      })
      expect(bd.position).toBe('fixed')
      expect([bd.top, bd.left, bd.right, bd.bottom]).toEqual(['0px', '0px', '0px', '0px'])
      expect([bd.width, bd.height]).toEqual([`${w}px`, `${h}px`])

      const measured: string[] = []
      for (const [i, y] of scrolls.entries()) {
        await page.evaluate((t) => scrollTo(0, t), y)
        expect(await page.evaluate(() => Math.round(scrollY))).toBe(Math.round(y))
        const png = readPng(await page.screenshot())
        const with_ = pts.map(([x, py]) => luma(png.at(x, py)))
        for (const [k, v] of with_.entries()) {
          const before = bare[i]?.[k] ?? 0
          if (scheme === 'light') {
            // dims towards ink: at least 25 percent darker
            expect(
              v,
              `light, scroll ${y}, point ${pts[k]}: ${before.toFixed(1)} -> ${v.toFixed(1)}`,
            ).toBeLessThanOrEqual(before * 0.75)
          } else if (darkMustShow) {
            expect(
              Math.abs(v - before),
              `dark, scroll ${y}, point ${pts[k]}: ${before.toFixed(1)} -> ${v.toFixed(1)}`,
            ).toBeGreaterThan(8)
          }
        }
        measured.push(
          `scroll ${Math.round(y)}: ${(bare[i] ?? []).map((v, k) => `${v.toFixed(0)}>${(with_[k] ?? 0).toFixed(0)}`).join(' ')}`,
        )
        // the dim does not move with the page: the same box at every scroll position
        const b2 = await page.evaluate(() => {
          const s = getComputedStyle(
            document.getElementById('delete-site') as Element,
            '::backdrop',
          )
          return `${s.position} ${s.width} ${s.height}`
        })
        expect(b2).toBe(`fixed ${w}px ${h}px`)
      }
      console.log(
        `[D-183] ${w}x${h} ${scheme}: luma page>dimmed at ${pts.length} points\n  ${measured.join('\n  ')}`,
      )

      // the page behind is inert: a point outside the dialog box answers with the dialog or the root, never page content
      const hit = await page.evaluate(
        ([x, y]) => {
          const el = document.elementFromPoint(x ?? 0, y ?? 0)
          return el ? el.id || el.tagName : null
        },
        [w - 3, Math.floor(h / 2)],
      )
      expect(['delete-site', 'HTML']).toContain(hit)
      // the link behind, at its own centre, is covered too: a real click there does not reach it
      await page.evaluate(() => scrollTo(0, 0))
      const c = await page.evaluate(() => {
        const r = (document.getElementById('behind') as Element).getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      })
      const top = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.id ?? '',
        [c.x, c.y],
      )
      expect(top).not.toBe('behind')
      await page.mouse.click(c.x, c.y)
      expect(await page.evaluate(() => location.hash)).toBe('')
    } finally {
      await context.close()
    }
  }
}

for (const size of SIZES)
  for (const scheme of ['light', 'dark'] as const)
    test(`the dim covers the whole viewport at every scroll position, ${size.width}x${size.height} ${scheme}`, async () => {
      await check(size, scheme, false)
    }, 60_000)

for (const size of SIZES)
  test.fails(`FINDING D-183: the dark dim is visible on the page ground, ${size.width}x${size.height}`, async () => {
    await check(size, 'dark', true)
  }, 60_000)
