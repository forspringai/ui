// The clear-space drawing on page 01 (scripts/book.ts, the clearspace sample): the dotted line is the logo's ink and the
// dashed line a quarter of the figure's height outside it, on all four sides. Both are read back from the drawing's own
// styles and compared with the box of the paths in the logo file (scripts/ink-bounds.ts).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { SAMPLES } from '../scripts/book.ts'
import { type Bounds, inkBounds } from '../scripts/ink-bounds.ts'
import { MARK_PATHS, PRODUCT_NAMES } from '../src/html.ts'

const root = join(import.meta.dirname, '..')
const SIDES = ['left', 'top', 'right', 'bottom'] as const
const logo = (p: string) => readFileSync(join(root, 'brand', p, 'logo.svg'), 'utf8')
const viewBox = (svg: string) =>
  svg
    .match(/viewBox="([^"]+)"/)![1]!
    .split(' ')
    .map(Number) as [number, number, number, number]

/** The drawing's two frames in the logo file's units, from where the drawing puts the file and the dotted box. */
function frames(drawing: string, svg: string): { dashed: Bounds; dotted: Bounds } {
  const style = (tag: RegExp) => drawing.match(tag)?.[0].match(/style="([^"]*)"/)?.[1] ?? ''
  const percent = (css: string, name: string, or: number) =>
    Number(css.match(new RegExp(`(?:^|;)${name}:(-?[\\d.]+)%`))?.[1] ?? or) / 100
  const img = style(/<img[^>]*>/)
  const [x, y, w, h] = viewBox(svg)
  const width = w / percent(img, 'width', 100)
  const height = h / percent(img, 'height', 100)
  const left = x - percent(img, 'left', 0) * width
  const top = y - percent(img, 'top', 0) * height
  const inset = style(/<span class="book-clearinner"[^>]*>/).match(/inset:([\d.]+)% ([\d.]+)%/)!
  const [dy, dx] = [(Number(inset[1]) / 100) * height, (Number(inset[2]) / 100) * width]
  return {
    dashed: { left, top, right: left + width, bottom: top + height },
    dotted: { left: left + dx, top: top + dy, right: left + width - dx, bottom: top + height - dy },
  }
}

describe('inkBounds', () => {
  test('curves, arcs, a stroke and a transform', () => {
    const box = (d: string, more = '') => inkBounds(`<path d="${d}"${more}/>`)
    expect(box('M0 0Q50 100 100 0Z')).toEqual({ left: 0, top: 0, right: 100, bottom: 50 })
    expect(box('M0 0C0 100 100 100 100 0')).toEqual({ left: 0, top: 0, right: 100, bottom: 75 })
    // A half circle over the line, then the same ends the other way round, under it.
    expect(box('M 0 0 A 50 50 0 0 1 100 0').top).toBeCloseTo(-50)
    expect(box('M 0 0 A 50 50 0 0 0 100 0').bottom).toBeCloseTo(50)
    // The long way round a circle, and a circle drawn as two relative halves.
    expect(box('M 0 -50 A 50 50 0 1 1 -50 0').right).toBeCloseTo(50)
    expect(box('M 10 0 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0').top).toBeCloseTo(-5)
    expect(box('M0 0L10 10', ' stroke-width="4"')).toEqual({
      left: -2,
      top: -2,
      right: 12,
      bottom: 12,
    })
    expect(box('M0 0L10 10', ' transform="translate(5 48) scale(2)"')).toEqual({
      left: 5,
      top: 48,
      right: 25,
      bottom: 68,
    })
  })

  test('a shape it does not read is refused', () => {
    expect(() => inkBounds('<rect width="4" height="4"/>')).toThrow('only <path>')
    expect(() => inkBounds('<path d="M0 0S1 1 2 2"/>')).toThrow('command S')
    expect(() => inkBounds('<path d="M0 0" transform="rotate(4)"/>')).toThrow('rotate(4)')
  })

  test('the figure is 368 high, jaw included', () => {
    const b = inkBounds(MARK_PATHS)
    for (const [side, value] of Object.entries({ left: -160, top: -160, right: 160, bottom: 208 }))
      expect(b[side as keyof Bounds], side).toBeCloseTo(value, 1)
  })
})

describe('the clear-space drawing', () => {
  const svg = logo('forspring')
  const ink = inkBounds(svg)
  const figure = inkBounds(MARK_PATHS)
  const quarter = (figure.bottom - figure.top) / 4
  const { dotted, dashed } = frames(String(SAMPLES.clearspace!()), svg)

  // Half a unit is under a tenth of a pixel at the drawing's size.
  test.each(SIDES)('%s: the dotted line is the ink, the dashed line a quarter out', (side) => {
    const out = side === 'left' || side === 'top' ? -quarter : quarter
    expect(
      Math.abs(dotted[side] - ink[side]),
      `dotted ${dotted[side]}, ink ${ink[side]}`,
    ).toBeLessThan(0.5)
    expect(
      Math.abs(dashed[side] - (ink[side] + out)),
      `dashed ${dashed[side]}, ink ${ink[side]}`,
    ).toBeLessThan(0.5)
  })

  // The texts say so (page 01, brand/README.md section 2, brand/marketing.md section 4). When the files carry the whole
  // quarter this fails: then those texts change too.
  test.each(Object.keys(PRODUCT_NAMES))('%s: the file has a smaller margin than the rule', (p) => {
    const text = logo(p)
    const [x, y, w, h] = viewBox(text)
    const b = inkBounds(text)
    const margins = [b.left - x, b.top - y, x + w - b.right, y + h - b.bottom]
    expect(Math.max(...margins), margins.join(' ')).toBeLessThan(quarter)
    expect(Math.min(...margins)).toBeGreaterThan(0)
  })
})
