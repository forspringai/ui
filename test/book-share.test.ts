// The design book's share images (D-289): one committed PNG per page, 1200 x 630, drawn from the page's h1 as it is today and
// together under 1 MB. No browser here: made-from.json holds the hash of the SVG each file was drawn from (scripts/book-share.ts).

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { sharedPages } from '../scripts/book.ts'
import { madeFrom, SHARE_DIR } from '../scripts/book-share.ts'

const dir = join(import.meta.dirname, '..', SHARE_DIR)
const pages = sharedPages()
const HOW = 'run BRAND_PNG=1 node scripts/book.ts on a box that may run a browser'

test('every page has its own image, and no image is left without a page', () => {
  expect(pages).toHaveLength(14)
  expect(readdirSync(dir).sort(), HOW).toEqual(
    [...pages.map((p) => `${p.slug}.png`), 'made-from.json'].sort(),
  )
})

test("every image is drawn from its page's h1 as it is today", () => {
  expect(JSON.parse(readFileSync(join(dir, 'made-from.json'), 'utf8')), HOW).toEqual(
    Object.fromEntries(pages.map((p) => [p.slug, madeFrom(p.title)])),
  )
  expect(madeFrom('Farver')).not.toBe(madeFrom('Farve'))
})

test('every image is a PNG of 1200 x 630, and together they weigh under 1 MB', () => {
  let total = 0
  for (const p of pages) {
    const png = readFileSync(join(dir, `${p.slug}.png`))
    expect(png.subarray(1, 4).toString('latin1'), p.slug).toBe('PNG')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], p.slug).toEqual([1200, 630])
    total += png.length
  }
  expect(total).toBeLessThan(1_000_000)
})
