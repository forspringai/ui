// A table's own surfaces (D-292): its header and the row under the pointer have two roles of their own, so a product whose --muted is a TEXT
// tone keeps words it can read there; and at 390 px a person sees, in light and in dark, that a wide table goes on. Chromium.

import type { Page } from 'playwright'
import { expect, test } from 'vitest'
import { base, browser, serveAuditPages } from './helpers/audit-pages.ts'
import { seen } from './helpers/surface-contrast.ts'

serveAuditPages()

const THEMES = ['light', 'dark'] as const

async function open(theme: 'light' | 'dark', width: number, read: (page: Page) => Promise<void>) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme })
  const page = await ctx.newPage()
  try {
    await page.goto(`${base}/test/fixtures/table-surfaces.html`)
    await read(page)
  } finally {
    await ctx.close()
  }
}

/** Gives every cell an id, so each can be read by it. */
const cells = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('th, td')].map((c, i) => {
      c.id ||= `c${i}`
      return c.id
    }),
  )

test.each(THEMES)(
  'a product whose --muted is a text tone reads every header and every cell under the pointer, %s',
  async (theme) => {
    await open(theme, 1280, async (page) => {
      await page.addStyleTag({ content: ':root { --muted: var(--muted-foreground) }' })
      const rows = await seen(page, await cells(page))
      expect(
        rows.filter((r) => r.words < 4.5).map((r) => `${r.id} ${r.state}: ${r.words}`),
      ).toEqual([])
    })
  },
  60_000,
)

test.each(THEMES)(
  "the kit's own table looks as it did: both roles are the muted surface, %s",
  async (theme) => {
    await open(theme, 1280, async (page) => {
      const ground = (sel: string) =>
        page.evaluate((s) => getComputedStyle(document.querySelector(s)!).backgroundColor, sel)
      const muted = await page.evaluate(() => {
        const p = document.createElement('span')
        p.style.backgroundColor = 'var(--muted)'
        document.body.append(p)
        return getComputedStyle(p).backgroundColor
      })
      for (const frame of ['#kit', '#shadcn'])
        for (const cell of ['first-child', 'last-child'])
          expect(await ground(`${frame} thead th:${cell}`), `${frame} ${cell}`).toBe(muted)
      await page.hover('#shadcn tbody th')
      expect(await ground('#shadcn tbody th')).toBe(muted)
      expect(await ground('#shadcn tbody tr')).toBe(muted)
    })
  },
)

/** The strongest contrast with the card in the strip of 12 px at the end of a frame, beside a row's words: what the cue draws. */
const cue = async (page: Page, frame: string): Promise<number> => {
  const clip = await page.evaluate((f) => {
    const box = document.querySelector<HTMLElement>(f)!
    box.scrollIntoView()
    const b = box.getBoundingClientRect()
    const r = box.querySelector('tbody tr')!.getBoundingClientRect()
    const right = b.left + box.clientLeft + box.clientWidth
    return { x: right - 12, y: r.top + 3, width: 12, height: 6 }
  }, frame)
  const png = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async (data) => {
    const img = new Image()
    img.src = `data:image/png;base64,${data}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const cx = c.getContext('2d')!
    cx.drawImage(img, 0, 0)
    const d = cx.getImageData(0, 0, c.width, c.height).data
    cx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--card')
    const p = document.createElement('span')
    p.style.color = 'var(--card)'
    document.body.append(p)
    cx.fillStyle = getComputedStyle(p).color
    p.remove()
    cx.fillRect(0, 0, 1, 1)
    const lum = (r: number, g: number, b: number) => {
      const [x, y, z] = [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!
    }
    const k = cx.getImageData(0, 0, 1, 1).data
    const card = lum(k[0]!, k[1]!, k[2]!)
    let best = 1
    for (let i = 0; i < d.length; i += 4) {
      const l = lum(d[i]!, d[i + 1]!, d[i + 2]!)
      best = Math.max(best, (Math.max(l, card) + 0.05) / (Math.min(l, card) + 0.05))
    }
    return Math.round(best * 100) / 100
  }, png)
}

test.each(THEMES)('at 390 px the end of a wide table shows that it goes on, %s', async (theme) => {
  await open(theme, 390, async (page) => {
    for (const frame of ['#kit', '#shadcn']) {
      const wide = await page.evaluate((f) => {
        const b = document.querySelector(f)!
        return b.scrollWidth - b.clientWidth
      }, frame)
      expect(wide, frame).toBeGreaterThan(100)
      expect(await cue(page, frame), `${frame} at the start`).toBeGreaterThanOrEqual(1.4)
      // scrolled to its end there is nothing more, and no cue
      await page.evaluate((f) => {
        const b = document.querySelector(f)!
        b.scrollLeft = b.scrollWidth
      }, frame)
      expect(await cue(page, frame), `${frame} at the end`).toBeLessThanOrEqual(1.05)
    }
  })
})
