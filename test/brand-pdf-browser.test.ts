// The one-page summary prints to exactly one A4 page, and nothing on it runs past the sheet (demo/brand-onepage.ts). Needs
// pnpm build first (it prints dist/demo/brand/one-page.html with the package's fonts, as the publish step does).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { expect, test } from 'vitest'
import { printOnePage } from '../scripts/brand-pdf.ts'

const src = join(import.meta.dirname, '..', 'dist/demo/brand/one-page.html')

test('the summary prints to one page', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brand-pdf-'))
  try {
    const out = join(dir, 'x.pdf')
    await printOnePage(src, out)
    const pages =
      readFileSync(out)
        .toString('latin1')
        .match(/\/Type\s*\/Page(?!s)/g) ?? []
    expect(pages).toHaveLength(1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("nothing runs past the A4 sheet, and the fonts are the package's", async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } })
    await page.goto(pathToFileURL(src).href)
    await page.evaluate(() => document.fonts.ready)
    await page.emulateMedia({ media: 'print' })
    const got = await page.evaluate(() => {
      const sheet = document.querySelector('.op')!
      const box = sheet.getBoundingClientRect()
      const out = [...sheet.querySelectorAll('*')]
        .map((e) => ({ e, r: e.getBoundingClientRect() }))
        .filter(
          ({ r }) => r.width > 0 && (r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5),
        )
        .map(({ e }) => `${e.tagName.toLowerCase()}.${e.className}`)
      const fonts = ['Archivo', 'Archivo Condensed', 'Space Mono'].filter(
        (f) => !document.fonts.check(`12px "${f}"`),
      )
      return { overflow: sheet.scrollHeight - sheet.clientHeight, out, fonts, height: box.height }
    })
    expect(got.height).toBeCloseTo(1122.5, 0)
    expect(got.overflow).toBeLessThanOrEqual(0)
    expect(got.out).toEqual([])
    expect(got.fonts).toEqual([])
  } finally {
    await browser.close()
  }
})
