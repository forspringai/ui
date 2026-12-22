// The design book's share images (og:image, D-289): one 1200 x 630 PNG per page with the page's h1, drawn by the kit's own
// shareImage(). They are committed in brand/book/share/ and infra/design-worker/build.sh copies them to the site. Only
// `BRAND_PNG=1 node scripts/book.ts` renders them (Chromium, on a box that may run one), never a plain build, as with the brand
// PNGs (D-269). made-from.json says which SVG each file was drawn from, so test/book-share.test.ts finds one that is out of
// date without a browser.

import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { shareImage } from '../src/share-image.ts'

/** What a share image is made of: the name of its page's file and the page's h1. */
export type Shared = { slug: string; title: string }

export const SHARE_DIR = 'brand/book/share'

const svg = (title: string, fontBase?: string): string =>
  shareImage({ headline: title, domain: 'design.forspring.ai', ...(fontBase ? { fontBase } : {}) })

/** The hash of the SVG a page's image is drawn from. */
export const madeFrom = (title: string): string =>
  createHash('sha256').update(svg(title)).digest('hex')

/** Draws every image in Chromium and writes the folder anew. Nothing is written when one of them fails. */
export async function renderShareImages(root: string, pages: readonly Shared[]): Promise<void> {
  const { chromium } = await import('playwright')
  const fonts = `${pathToFileURL(join(root, 'fonts')).href}/`
  const work = mkdtempSync(join(tmpdir(), 'book-share-'))
  const files: Record<string, Buffer | string> = {}
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      colorScheme: 'light',
      deviceScaleFactor: 1,
    })
    for (const p of pages) {
      const file = join(work, `${p.slug}.svg`)
      writeFileSync(file, svg(p.title, fonts))
      await page.goto(pathToFileURL(file).href)
      const faces = await page.evaluate(async () => {
        await document.fonts.ready
        return [...document.fonts].map((f) => `${f.family}: ${f.status}`)
      })
      if (faces.length !== 2 || faces.some((f) => !f.endsWith(': loaded')))
        throw new Error(`${p.slug}: the fonts did not load (${faces.join(', ') || 'none'})`)
      files[`${p.slug}.png`] = await page.screenshot({ type: 'png' })
    }
  } finally {
    await browser.close()
    rmSync(work, { recursive: true, force: true })
  }
  files['made-from.json'] =
    `${JSON.stringify(Object.fromEntries(pages.map((p) => [p.slug, madeFrom(p.title)])), null, 2)}\n`
  const out = join(root, SHARE_DIR)
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  for (const [name, data] of Object.entries(files)) writeFileSync(join(out, name), data)
}
