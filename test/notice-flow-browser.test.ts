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
import { notice } from '../src/html.ts'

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

// D-281: the icon stands beside the text at every width; an action with no room goes to its own line.
test('in a box from 200 to 480 px the icon and the first line of the text share a line, light tones and signal, with and without an action', async () => {
  const page = await browser.newPage({ viewport: { width: 700, height: 1200 } })
  try {
    await page.goto(`${base}/test/fixtures/notice-touch-green.html`)
    const action = { href: '#', label: 'Open the import' }
    const text = 'Acme has 12 invoices that wait for an answer.'
    const notices = [
      notice({ lang: 'en', text }),
      notice({ lang: 'en', tone: 'warning', title: 'Paused', text, action }),
      notice({ lang: 'en', tone: 'error', text, action }),
      notice({ lang: 'en', signal: 'warn', title: 'Slow', text }),
    ]
      .map(String)
      .join('')
    for (const width of [200, 216, 240, 255, 256, 320, 480]) {
      const m = await page.evaluate(
        ([markup, w]) => {
          const box = document.createElement('div')
          box.style.width = `${w}px`
          box.innerHTML = markup as string
          document.querySelector('main, body')!.append(box)
          const out = [...box.querySelectorAll('.notice')].map((n) => {
            const icon = n.firstElementChild!.getBoundingClientRect()
            const body = n.querySelector('.notice-body')!.getBoundingClientRect()
            const link = n.querySelector(':scope > .button')?.getBoundingClientRect()
            return {
              beside: body.left >= icon.right && icon.top < body.top + 24 && body.top < icon.bottom,
              inside: n.scrollWidth <= n.clientWidth + 1,
              action: link ? link.top >= body.bottom || link.left >= body.right : true,
            }
          })
          box.remove()
          return out
        },
        [notices, width] as const,
      )
      expect(m, `${width}px`).toHaveLength(4)
      for (const n of m)
        expect(n, `${width}px`).toEqual({ beside: true, inside: true, action: true })
    }
  } finally {
    await page.close()
  }
}, 60_000)

test('planted for the red proof: this test must fail', () => {
  expect('red').toBe('green')
})
