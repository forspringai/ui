// A table's own surfaces (D-292): its header and the row under the pointer have two roles of their own, so a product whose --muted is a TEXT
// tone keeps words it can read there; and a person sees, in light and in dark, that a wide table goes on. Chromium.

import type { Page } from 'playwright'
import { describe, expect, test } from 'vitest'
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

/**
 * What the cue draws at the cut edge of a scroll box: the strongest contrast of the edge's last pixel with the ground 20 px further in, along
 * the edge. Words, borders and grounds inside the box are taken away first, so only the box itself is read.
 */
const cue = async (page: Page, box: string, side: 'right' | 'bottom'): Promise<number> => {
  await page.addStyleTag({ content: `${box} * { visibility: hidden !important }` })
  await page.evaluate((b) => document.querySelector(b)!.scrollIntoView({ block: 'center' }), box)
  const clip = await page.evaluate((b) => {
    const el = document.querySelector<HTMLElement>(b)!
    const r = el.getBoundingClientRect()
    return {
      x: r.left + el.clientLeft,
      y: r.top + el.clientTop,
      width: el.clientWidth,
      height: el.clientHeight,
    }
  }, box)
  const png = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(
    async ([data, at]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${data}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const cx = c.getContext('2d')!
      cx.drawImage(img, 0, 0)
      const lum = (x: number, y: number) => {
        const [r, g, b] = [...cx.getImageData(x, y, 1, 1).data]
          .slice(0, 3)
          .map((v) => v / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
      }
      const across = at === 'right'
      const [length, last] = across ? [c.height, c.width - 1] : [c.width, c.height - 1]
      let best = 1
      // not the frame's rounded corners (6 px): the page shows there
      for (let i = 8; i < length - 8; i++) {
        const a = across ? lum(last, i) : lum(i, last)
        const b = across ? lum(last - 20, i) : lum(i, last - 20)
        best = Math.max(best, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05))
      }
      return Math.round(best * 100) / 100
    },
    [png, side] as const,
  )
}

// 1.66 in light and 2.07 in dark; the dark one was 1.04 and nobody saw it
const SEEN = 1.5
const NONE = 1.02
const scrollToEnd = (page: Page, box: string) =>
  page.evaluate((b) => {
    const el = document.querySelector(b)!
    el.scrollLeft = el.scrollWidth
    el.scrollTop = el.scrollHeight
  }, box)

describe.each([390, 1440])('at %i px', (width) => {
  test.each(THEMES)(
    'the cut edge of a wide table shows that it goes on, framed, shadcn and in a card with no frame; its end and a table that fits show nothing, %s',
    async (theme) => {
      for (const box of ['#kit', '#shadcn', '#in-card']) {
        await open(theme, width, async (page) => {
          await page.addStyleTag({ content: `${box} table { min-inline-size: 1700px }` })
          expect(await cue(page, box, 'right'), `${box} at the start`).toBeGreaterThanOrEqual(SEEN)
          await scrollToEnd(page, box)
          expect(await cue(page, box, 'right'), `${box} at the end`).toBeLessThanOrEqual(NONE)
        })
        await open(theme, width, async (page) => {
          await page.addStyleTag({
            content: `${box} :is(th, td):nth-child(n + 2) { display: none }`,
          })
          const over = await page.evaluate((b) => {
            const el = document.querySelector(b)!
            return el.scrollWidth - el.clientWidth
          }, box)
          expect(over, `${box} fits`).toBe(0)
          expect(await cue(page, box, 'right'), `${box} that fits`).toBeLessThanOrEqual(NONE)
        })
      }
    },
    60_000,
  )

  test.each(THEMES)(
    'the foot of a bottom sheet and of a fit region has the same cue, and none at the end, %s',
    async (theme) => {
      const text = '<p>Three rows were not read.</p>'.repeat(60)
      for (const [box, markup] of [
        ['.sheet-body', `<div class="sheet-body" style="block-size: 200px">${text}</div>`],
        ['.fit-scroll', `<div class="fit-fill"><div class="fit-scroll">${text}</div></div>`],
      ] as const)
        await open(theme, width, async (page) => {
          await page.evaluate(
            ([html, fit]) => {
              const main = document.querySelector('main')!
              main.innerHTML = html!
              if (fit) main.dataset.fit = ''
            },
            [markup, box === '.fit-scroll' ? 'fit' : ''] as const,
          )
          expect(await cue(page, box, 'bottom'), box).toBeGreaterThanOrEqual(SEEN)
          await scrollToEnd(page, box)
          expect(await cue(page, box, 'bottom'), `${box} at the end`).toBeLessThanOrEqual(NONE)
        })
    },
    60_000,
  )
})
