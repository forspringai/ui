// A dialog that holds a form fits the window (D-235): at most 90% of its height with the body scrolling inside and the actions
// always in view, 720px (92%) wide on a wide window, full width on a bottom edge on a phone, text areas from the kit minimum to 6 lines, and
// short fields side by side from 560px up. Runs in Chromium (pnpm test:browser; ui-ci has no browser).
import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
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

async function open(width: number, height: number): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  await page.goto(`${base}/test/fixtures/dialog-form-7.html?open`)
  return page
}

const measure = (page: Page) =>
  page.evaluate(() => {
    const box = (sel: string) => {
      const r = (document.querySelector(sel) as Element).getBoundingClientRect()
      return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
    }
    const body = document.querySelector('.dialog-body') as HTMLElement
    return {
      open: (document.getElementById('add-item') as HTMLDialogElement).open,
      dialog: box('#add-item'),
      actions: box('.dialog-actions'),
      title: box('.dialog-title'),
      bodyScrolls: body.scrollHeight > body.clientHeight,
      bodyOverflow: getComputedStyle(body).overflowY,
      winH: innerHeight,
      winW: innerWidth,
    }
  })

test('1280x720: the dialog ends inside the window, the actions are in view, the body scrolls', async () => {
  const page = await open(1280, 720)
  try {
    const m = await measure(page)
    expect(m.open).toBe(true)
    expect(m.dialog.y).toBeGreaterThanOrEqual(0)
    expect(m.dialog.bottom).toBeLessThanOrEqual(m.winH)
    expect(m.dialog.height).toBeLessThanOrEqual(m.winH * 0.9 + 1)
    expect(m.actions.bottom).toBeLessThanOrEqual(m.winH)
    expect(m.actions.y).toBeGreaterThanOrEqual(m.dialog.y)
    expect(m.title.y).toBeGreaterThanOrEqual(0)
    expect(m.bodyOverflow).toBe('auto')
    expect(m.bodyScrolls).toBe(true)
    // the save button can be clicked without scrolling anything
    const save = page.getByRole('button', { name: 'Save item' })
    await save.click({ trial: true })
  } finally {
    await page.context().close()
  }
}, 60_000)

test('2000px wide: the dialog is at least 600px wide, 720px at most', async () => {
  const page = await open(2000, 1000)
  try {
    const m = await measure(page)
    expect(m.dialog.width).toBeGreaterThanOrEqual(600)
    expect(m.dialog.width).toBeLessThanOrEqual(720 + 1)
    expect(m.dialog.bottom).toBeLessThanOrEqual(m.winH)
  } finally {
    await page.context().close()
  }
}, 60_000)

test('390px: full width, on the bottom edge, scrolling inside', async () => {
  const page = await open(390, 700)
  try {
    const m = await measure(page)
    expect(m.dialog.width).toBeCloseTo(m.winW, 0)
    expect(m.dialog.x).toBeCloseTo(0, 0)
    expect(m.dialog.bottom).toBeCloseTo(m.winH, 0)
    expect(m.dialog.height).toBeLessThanOrEqual(m.winH * 0.9 + 1)
    expect(m.actions.bottom).toBeLessThanOrEqual(m.winH)
    expect(m.bodyScrolls).toBe(true)
  } finally {
    await page.context().close()
  }
}, 60_000)

test('a text area starts at the kit minimum, grows to 6 lines, then scrolls', async () => {
  const page = await open(1280, 1400)
  try {
    const h = () =>
      page.evaluate(() => (document.getElementById('f-summary') as HTMLElement).offsetHeight)
    const line = await page.evaluate(() =>
      parseFloat(getComputedStyle(document.getElementById('f-summary') as Element).lineHeight),
    )
    const empty = await h()
    // the kit's textarea minimum (twice --space-16, held by field-shape), never taller than the 6-line cap
    expect(empty).toBeGreaterThanOrEqual(line * 3)
    expect(empty).toBeLessThanOrEqual(line * 6 + 30)
    await page.fill('#f-summary', Array.from({ length: 6 }, (_, i) => `line ${i}`).join('\n'))
    expect(await h()).toBeGreaterThan(empty)
    await page.fill('#f-summary', Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n'))
    const capped = await h()
    expect(capped).toBeLessThanOrEqual(line * 6 + 30)
    expect(capped).toBeGreaterThanOrEqual(line * 6)
  } finally {
    await page.context().close()
  }
}, 60_000)

test('a field row puts its fields side by side from 560px up and stacks them below', async () => {
  for (const [width, side] of [
    [1280, true],
    [561, true],
    [390, false],
  ] as const) {
    const page = await open(width, 900)
    try {
      const xs = await page.evaluate(() =>
        [...document.querySelectorAll('.field-row .field')].map((f) => {
          const r = f.getBoundingClientRect()
          return { x: r.x, y: r.y }
        }),
      )
      expect(xs).toHaveLength(3)
      if (side) {
        expect(new Set(xs.map((r) => Math.round(r.y))).size, `at ${width}px: one row`).toBe(1)
        expect(xs[1]!.x).toBeGreaterThan(xs[0]!.x)
      } else {
        expect(new Set(xs.map((r) => Math.round(r.x))).size, `at ${width}px: one column`).toBe(1)
      }
    } finally {
      await page.context().close()
    }
  }
}, 60_000)

test('a confirm with no field keeps its narrow width', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await context.newPage()
  try {
    await page.goto(`${base}/test/fixtures/dialog-tall.html`)
    await page.click('#open')
    const w = await page.evaluate(
      () => (document.getElementById('delete-site') as Element).getBoundingClientRect().width,
    )
    expect(w).toBeLessThanOrEqual(520)
  } finally {
    await context.close()
  }
}, 60_000)
