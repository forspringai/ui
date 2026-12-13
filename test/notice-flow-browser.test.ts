// The notice in the flow (D-233), in a browser: a notice that follows a card has the kit's flow gap above it, takes its container's
// whole width in a block, a flex column and a grid, and an empty status notice draws nothing. The fixture is the markup of a transfer
// page's success notice (a card, then <p class="notice success" role="status">). Runs in Chromium (pnpm test:browser; ui-ci has no
// browser); test/notice.test.ts holds the CSS rules in node.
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
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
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

const PARENTS = [
  ['block', 'block-card', 'block-notice'],
  ['flex column', 'flex-card', 'flex-notice'],
  ['grid', 'grid-card', 'grid-notice'],
] as const

for (const width of [1280, 380])
  test(`${width}px: a notice after a card has the flow gap above it and the card's width, in a block, a flex column and a grid`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 } })
    const page = await context.newPage()
    try {
      await page.goto(`${base}/test/fixtures/notice-touch-green.html`)
      const flow = await page.evaluate(() => {
        const probe = document.createElement('div')
        probe.style.height = 'var(--space-4)'
        document.body.append(probe)
        const space4 = probe.getBoundingClientRect().height
        probe.remove()
        return space4
      })
      expect(flow).toBeGreaterThan(0)
      for (const [name, cardId, noticeId] of PARENTS) {
        const m = await page.evaluate(
          ([c, n]) => {
            const a = document.getElementById(c!)!.getBoundingClientRect()
            const b = document.getElementById(n!)!.getBoundingClientRect()
            const parent = document.getElementById(n!)!.parentElement!.getBoundingClientRect()
            return {
              gap: b.top - a.bottom,
              cardWidth: a.width,
              noticeWidth: b.width,
              containerWidth: parent.width,
            }
          },
          [cardId, noticeId],
        )
        expect(m.gap, `${name}: the gap under the card`).toBeGreaterThanOrEqual(flow)
        // the container's whole width, whatever the parent's align-items or justify-items says
        expect(
          Math.abs(m.noticeWidth - m.containerWidth),
          `${name}: the width (container ${m.containerWidth}, notice ${m.noticeWidth})`,
        ).toBeLessThanOrEqual(1)
        // and in a block, where the card is the container's width too, the card's
        if (name === 'block') expect(Math.abs(m.noticeWidth - m.cardWidth)).toBeLessThanOrEqual(1)
      }
    } finally {
      await context.close()
    }
  }, 60_000)

test('an empty status notice draws nothing: no height, no padding box', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  try {
    await page.goto(`${base}/test/fixtures/notice-touch-green.html`)
    const box = await page.evaluate(() => {
      const el = document.getElementById('empty')!
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return {
        height: r.height,
        padding: cs.paddingTop,
        border: cs.borderTopWidth,
        margin: cs.marginTop,
      }
    })
    // zeroed, not display: none, so the live region is still announced when the page fills it
    expect(box).toEqual({ height: 0, padding: '0px', border: '0px', margin: '0px' })
  } finally {
    await context.close()
  }
}, 60_000)
