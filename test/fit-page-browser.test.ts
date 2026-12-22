// Fit mode and the compact page header (D-268), measured in Chromium on test/fixtures/fit-page-*.html (written by
// fit-page.page.ts from ui's helpers; the shape of a site review page). Red: the page today scrolls, and a script in the framed
// preview scrolls it (scrollIntoView); its header puts the back link on a line of its own. Green (kit, barecn and the React
// blocks): the page is the window and does not scroll, nothing scrolls the page when the frame tries, ONE region (the comments)
// scrolls, every ancestor of the region and of the frame is `contain: paint`, the header is one line with one h1 and 44 px
// actions, and the design audit has no error at 390, 1440, 1920 and 2560, light and dark. Runs in Chromium (pnpm test:browser).
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import { type BasicsFinding, lineClip } from '../src/audit/basics-measures.ts'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}
/** Each width with a window height a person has at it: a phone, a laptop, a desktop, a large screen. */
const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
] as const
const GREEN = ['green', 'barecn', 'block'] as const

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

const url = (name: string) => `${base}/test/fixtures/fit-page-${name}.html`

async function open(
  name: string,
  size: { width: number; height: number },
  fn: (p: Page) => Promise<void>,
) {
  const context = await browser.newContext({ viewport: size })
  const page = await context.newPage()
  try {
    await page.goto(url(name))
    await page.evaluate(() => document.fonts.ready)
    await fn(page)
  } finally {
    await context.close()
  }
}

/** How the page sits: its scroll range, the scroll offsets of every ancestor of the region and of the frame, the header's parts. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const doc = document.scrollingElement!
    const region = document.querySelector('.fit-scroll') as HTMLElement
    const frame = document.querySelector('iframe')
    const up = (el: Element | null) => {
      const out: Element[] = []
      for (let n = el?.parentElement ?? null; n; n = n.parentElement) out.push(n)
      return out
    }
    const chain = [...new Set([...up(region), ...up(frame)])]
    const name = (el: Element) =>
      el.tagName.toLowerCase() +
      (el.id ? `#${el.id}` : '') +
      [...el.classList].map((c) => `.${c}`).join('')
    const box = (s: string) => {
      const r = document.querySelector(s)!.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, height: r.height }
    }
    const header = document.querySelector('header.page-header, header[data-slot="page-header"]')!
    const actions = [
      ...header.querySelectorAll('.page-header-actions > *, [data-slot="page-header-actions"] > *'),
    ].map((a) => a.getBoundingClientRect())
    return {
      pageRange: doc.scrollHeight - window.innerHeight,
      notPaint: chain.filter((el) => !getComputedStyle(el).contain.includes('paint')).map(name),
      scrollers: chain
        .filter((el) => /auto|scroll|hidden/.test(getComputedStyle(el).overflowY))
        .map(name),
      regionRange: region.scrollHeight - region.clientHeight,
      regionHeight: region.clientHeight,
      h1s: document.querySelectorAll('h1').length,
      back: box('header a.back'),
      h1: box('header h1'),
      header: header.getBoundingClientRect().height,
      actions: actions.map((r) => ({ top: r.top, height: r.height })),
    }
  })

/** What the framed preview's own script can do: scrollIntoView and focus on its last element. Returns every scroll offset after. */
async function attack(page: Page) {
  const frame = page.frames().find((f) => f !== page.mainFrame())!
  const offsets = () =>
    page.evaluate(() => {
      const moved: string[] = []
      if (window.scrollY !== 0) moved.push(`window ${window.scrollY}`)
      for (let n = document.querySelector('iframe')!.parentElement; n; n = n.parentElement)
        if (n.scrollTop !== 0) moved.push(`${n.tagName.toLowerCase()} ${n.scrollTop}`)
      return moved
    })
  const moved: string[] = []
  // each step from the top, so a later step cannot hide what an earlier one moved
  for (const step of ['start', 'center', 'end', 'focus'] as const) {
    await page.evaluate(() => {
      window.scrollTo(0, 0)
      for (let n = document.querySelector('iframe')!.parentElement; n; n = n.parentElement)
        n.scrollTop = 0
    })
    await frame.evaluate((s) => {
      const p = document.getElementById('contact')!
      window.scrollTo(0, 0)
      if (s === 'focus') {
        p.tabIndex = 0
        p.focus()
      } else p.scrollIntoView({ block: s })
    }, step)
    moved.push(...(await offsets()).map((m) => `${step}: ${m}`))
  }
  return moved
}

describe('fit mode (D-268)', () => {
  test('red: without data-fit the page scrolls, and a script in the frame scrolls it', async () => {
    await open('red', SIZES[1], async (page) => {
      const m = await measure(page)
      expect(m.pageRange).toBeGreaterThan(100)
      expect(await attack(page)).not.toEqual([])
    })
  }, 60_000)

  for (const name of GREEN)
    test(`${name}: the page is the window at every size; one region scrolls; every ancestor is contain: paint`, async () => {
      for (const size of SIZES)
        await open(name, size, async (page) => {
          const at = `${name} ${size.width}x${size.height}`
          const m = await measure(page)
          expect(m.pageRange, at).toBeLessThanOrEqual(0)
          expect(m.notPaint, at).toEqual([])
          expect(m.scrollers, at).toEqual([])
          expect(m.regionRange, at).toBeGreaterThan(40)
          expect(m.regionHeight, at).toBeGreaterThan(80)
          // a wheel over the page and a script both leave it where it is; the region scrolls
          await page.mouse.move(size.width / 2, size.height / 2)
          await page.mouse.wheel(0, 800)
          await page.evaluate(() => window.scrollTo(0, 500))
          expect(await page.evaluate(() => window.scrollY), at).toBe(0)
          const scrolled = await page.evaluate(() => {
            const r = document.querySelector('.fit-scroll')!
            r.scrollTop = 120
            return r.scrollTop
          })
          expect(scrolled, at).toBeGreaterThan(0)
        })
    }, 120_000)

  for (const name of ['green', 'barecn'] as const)
    test(`${name}: a script in the framed preview scrolls nothing (scrollIntoView and focus)`, async () => {
      for (const size of SIZES)
        await open(name, size, async (page) => {
          expect(await attack(page), `${name} ${size.width}`).toEqual([])
        })
    }, 60_000)
})

describe('compact page header (D-268)', () => {
  test('red: the header as before puts the back link on a line of its own above the title', async () => {
    await open('red', SIZES[1], async (page) => {
      const m = await measure(page)
      expect(m.back.bottom).toBeLessThanOrEqual(m.h1.top)
    })
  }, 60_000)

  for (const name of GREEN)
    test(`${name}: back link and title share a line, one h1, actions 44 px, lower than the plain header`, async () => {
      let red = 0
      await open('red', SIZES[1], async (page) => {
        red = (await measure(page)).header
      })
      for (const size of SIZES)
        await open(name, size, async (page) => {
          const at = `${name} ${size.width}`
          const m = await measure(page)
          expect(m.h1s, at).toBe(1)
          expect(m.back.bottom, at).toBeGreaterThan(m.h1.top)
          expect(m.back.top, at).toBeLessThan(m.h1.bottom)
          for (const a of m.actions) expect(a.height, at).toBeGreaterThanOrEqual(44)
          if (size.width >= 1440) {
            // one line: the actions sit on the title's line, and the header is no taller than an action
            for (const a of m.actions) expect(a.top, at).toBeLessThan(m.h1.bottom)
            expect(m.header, at).toBeLessThan(red)
          }
        })
    }, 120_000)
})

// The audit exemption: line-clip reads boxes that clip by overflow or a line clamp. The fit chain clips with contain: paint, which
// is neither, so a contain: paint box is not read even when a line crosses its edge; the same box with overflow: clip is.
test('line-clip does not read a contain: paint box (the fit chain); the same box with overflow: clip is a finding', async () => {
  const context = await browser.newContext({ viewport: { width: 800, height: 600 } })
  const page = await context.newPage()
  try {
    const box = (style: string) =>
      `<div style="${style}; width: 200px; height: 30px; font: 16px/20px sans-serif">Acme Energi sends the spring prices to every customer on 1 March.</div>`
    const read = async (style: string) => {
      await page.setContent(`<!doctype html><html lang="en"><body>${box(style)}</body></html>`)
      return page.evaluate(lineClip as () => BasicsFinding[])
    }
    expect(await read('contain: paint')).toEqual([])
    expect((await read('overflow: clip')).map((f) => f.rule)).toEqual(['line-clip'])
  } finally {
    await context.close()
  }
}, 60_000)

describe('the design audit (D-268)', () => {
  for (const name of GREEN)
    test(`${name}: no error at 390, 1440, 1920 and 2560, light and dark`, async () => {
      const r = await audit(
        {
          urls: [url(name)],
          budgetJs: 0,
          allowSpacing: [],
          widths: SIZES.map((s) => s.width),
          themes: ['light', 'dark'],
          product: name === 'block' ? 'appspring' : 'sitespring',
          ...(name === 'block' ? { richApp: true } : {}),
        },
        browser,
      )
      const errors = r.pages.flatMap((p) =>
        p.findings
          .filter((f) => f.severity === 'error')
          .map((f) => `${p.width} ${p.theme} ${f.rule} ${f.selector}: ${f.value}`),
      )
      expect(errors).toEqual([])
    }, 300_000)
})
