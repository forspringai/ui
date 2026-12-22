// signal() stands on the line of the text it is in (D-292): its words share the baseline of the words beside it, in running text, a table
// cell, a notice and a list row, and its mark stays by the middle of its words (D-69; in a cell on their baseline, D-250). Chromium.

import { expect, test } from 'vitest'
import { base, browser, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

test.each(['text', 'late', 'cell', 'notice', 'row'])(
  'in #%s the words of a signal are on the baseline of the words beside them, at 1280 and 390',
  async (id) => {
    for (const width of [1280, 390]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await ctx.newPage()
      try {
        await page.goto(`${base}/test/fixtures/signal-line.html`)
        await page.evaluate(() => document.fonts.ready)
        const at = await page.evaluate((i) => {
          const box = document.getElementById(i)!
          const cx = document.createElement('canvas').getContext('2d')!
          // the text's own box and the font's ascent over the baseline
          const line = (node: Node, el: Element) => {
            const r = document.createRange()
            r.selectNodeContents(node)
            const s = getComputedStyle(el)
            cx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
            const rect = r.getClientRects()[0]!
            return { rect, baseline: rect.top + cx.measureText('x').fontBoundingBoxAscent }
          }
          const beside = box.querySelector('.beside')!
          const signal = box.querySelector('.signal')!
          const words = line(signal.lastChild!, signal)
          const mark = signal.querySelector('.signal-mark')!.getBoundingClientRect()
          return {
            off: words.baseline - line(beside.firstChild!, beside).baseline,
            // the mark's middle against the middle of the words' line
            mark: (mark.top + mark.bottom) / 2 - (words.rect.top + words.rect.bottom) / 2,
          }
        }, id)
        expect(Math.abs(at.off), `${width}: ${at.off} px off the line`).toBeLessThanOrEqual(1)
        expect(
          Math.abs(at.mark),
          `${width}: the mark ${at.mark} px off its words`,
        ).toBeLessThanOrEqual(2)
      } finally {
        await ctx.close()
      }
    }
  },
  60_000,
)
