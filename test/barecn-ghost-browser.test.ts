// A button that names a variant is not the primary (D-280), on a console page in barecn's markup with the files in a console's order
// (test/fixtures/barecn-ghost.html). Two layer orders are read: the kit's own (components.css says it first, as FlowSpring loads it),
// where the kit's base layer comes after barecn's, and the one a console states in a layers.css of its own (SiteSpring), where it
// comes first. Runs in Chromium (pnpm test:browser; ui-ci has no browser); test/shadcn-theme.test.ts holds the CSS and the fixture's
// markup in node.

import { readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
}
const LAYERS =
  '@layer forspring.base, forspring.components, theme, base, components, utilities, forspring-shadcn;'

let server: Server
let base: string
let browser: Browser

beforeAll(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x')
    const file = normalize(join(root, decodeURIComponent(url.pathname)))
    if (!file.startsWith(root)) return void res.writeHead(403).end()
    try {
      statSync(file)
    } catch {
      return void res.writeHead(404).end()
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    if (url.searchParams.has('layers'))
      return void res.end(
        readFileSync(file, 'utf8').replace('<head>', `<head><style>${LAYERS}</style>`),
      )
    res.end(readFileSync(file))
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

const CLEAR = 'rgba(0, 0, 0, 0)'
// each role as the page resolves it
const roles = (page: Page) =>
  page.evaluate(() => {
    const out: Record<string, string> = {}
    for (const r of ['primary', 'foreground', 'input', 'danger', 'success', 'warning']) {
      const p = document.createElement('span')
      p.style.color = `var(--${r})`
      document.body.append(p)
      out[r] = getComputedStyle(p).color
      p.remove()
    }
    return out
  })
const look = (page: Page, id: string) =>
  page.evaluate((i) => {
    const s = getComputedStyle(document.getElementById(i)!)
    return {
      bg: s.backgroundColor,
      fg: s.color,
      edge: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
      line: s.textDecorationLine,
    }
  }, id)
// WCAG contrast of the text against the first ground under it
const contrast = (page: Page, id: string) =>
  page.evaluate((i) => {
    const rgb = (c: string) => c.match(/[\d.]+/g)!.map(Number)
    const el = document.getElementById(i)!
    let ground: Element | null = el
    while (ground && (rgb(getComputedStyle(ground).backgroundColor)[3] ?? 1) === 0)
      ground = ground.parentElement
    const lum = (c: number[]) => {
      const [r, g, b] = c
        .slice(0, 3)
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    const a = lum(rgb(getComputedStyle(el).color))
    const b = lum(rgb(getComputedStyle(ground ?? document.documentElement).backgroundColor))
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }, id)

const GHOSTS = ['ghost', 'ghost-link', 'ghost-small', 'ghost-icon', 'page-prev', 'ghost-outside']

describe.each([
  ['the kit order', ''],
  ["a console's layers.css", '?layers'],
])('buttons in barecn mode, %s (D-280)', (_, query) => {
  for (const width of [1280, 380])
    for (const theme of ['light', 'dark'] as const)
      test(`${width} ${theme}: one filled button; a ghost has no fill, the text colour and an edge`, async () => {
        const ctx = await browser.newContext({
          viewport: { width, height: 900 },
          colorScheme: theme,
        })
        const page = await ctx.newPage()
        try {
          await page.goto(`${base}/test/fixtures/barecn-ghost.html${query}`)
          const role = await roles(page)
          for (const id of GHOSTS) {
            const l = await look(page, id)
            expect(l, id).toEqual({
              bg: CLEAR,
              fg: role.foreground,
              edge: `1px solid ${role.input}`,
              line: 'none',
            })
            expect(await contrast(page, id), `${id} contrast`).toBeGreaterThanOrEqual(4.5)
          }
          // the ones that keep the look they have in kit mode: no edge at rest, and the strip's own ink as the edge
          for (const id of ['row-menu', 'bare'])
            expect(await look(page, id), id).toMatchObject({
              bg: CLEAR,
              edge: `1px solid ${CLEAR}`,
            })
          const strip = await look(page, 'strip-ghost')
          expect(strip.bg).toBe(CLEAR)
          expect(strip.edge).toBe(`1px solid ${strip.fg}`)
          // the other variants wear their own colours, not the primary's
          expect(await look(page, 'danger')).toMatchObject({ bg: CLEAR, fg: role.danger })
          expect((await look(page, 'success')).bg).toBe(role.success)
          expect((await look(page, 'warning')).bg).toBe(role.warning)
          for (const id of ['outline', 'secondary']) {
            const l = await look(page, id)
            expect(l.bg, id).not.toBe(role.primary)
            expect(l.fg, id).toBe(role.foreground)
            expect(await contrast(page, id), `${id} contrast`).toBeGreaterThanOrEqual(4.5)
          }
          const filled = await page.evaluate(
            (p) =>
              [...document.querySelectorAll('.btn')]
                .filter((b) => getComputedStyle(b).backgroundColor === p)
                .map((b) => b.id),
            role.primary,
          )
          expect(filled).toEqual(['primary'])
        } finally {
          await ctx.close()
        }
      }, 60_000)

  test('hover darkens the edge and does not fill; the keyboard focus draws the ring', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    try {
      await page.goto(`${base}/test/fixtures/barecn-ghost.html${query}`)
      await page.addStyleTag({ content: '* { transition: none !important }' })
      const role = await roles(page)
      await page.hover('#ghost')
      expect(await look(page, 'ghost')).toMatchObject({
        bg: CLEAR,
        fg: role.foreground,
        edge: `1px solid ${role.foreground}`,
      })
      await page.focus('#primary')
      await page.keyboard.press('Tab')
      const ring = await page.evaluate(() => {
        const s = getComputedStyle(document.activeElement!)
        return { id: document.activeElement!.id, style: s.outlineStyle, width: s.outlineWidth }
      })
      expect(ring).toEqual({ id: 'ghost', style: 'solid', width: '2px' })
    } finally {
      await ctx.close()
    }
  }, 60_000)
})
