// The design book's code is the kit's (t5r, book fix of 21 Dec 2026, after a fresh agent with only the book could not wire up a
// page). Page 12's smallest page is test/fixtures/book-skeleton.html byte for byte, and test/audit.test.ts audits that file
// ('the book skeleton'): 0 errors at four widths, light and dark. Page 06's markup for the bar, a form, a card, a table and a switch
// is what the sample above it draws (the kit's own helpers), so the code a reader copies is the code the book shows working, and
// the smallest page's bar is page 06's bar.
// `UPDATE_SKELETON=1 pnpm exec vitest run test/book-skeleton.test.ts` writes the fixture again.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { barMarkup, SAMPLES } from '../scripts/book.ts'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const FIXTURE = 'test/fixtures/book-skeleton.html'
/** Where the smallest page serves the kit (page 12: dist/ and fonts/ copied under /kit/). */
const KIT_BRAND = '/kit/dist/brand/'

/** Each ```html block of a book page with the sample named closest above it in the same section. */
const fences = (page: string) => {
  const out: { sample: string | undefined; code: string }[] = []
  let sample: string | undefined
  const src = read(`brand/book/${page}`)
  for (const m of src.matchAll(/^(## .*|:::sample (\S+)|```html\n([\s\S]*?)^```)$/gm)) {
    if (m[1]!.startsWith('## ')) sample = undefined
    else if (m[2]) sample = m[2]
    else out.push({ sample, code: m[3]! })
  }
  return out
}
/** Markup with the line breaks and indentation between tags taken out: how a helper writes it. */
const flat = (s: string) => s.replace(/>\s*\n\s*</g, '><').trim()

describe("page 12's smallest page", () => {
  const [skeleton] = fences('12-agenter.md')

  test('is test/fixtures/book-skeleton.html, byte for byte', () => {
    expect(skeleton).toBeDefined()
    if (process.env.UPDATE_SKELETON) writeFileSync(join(root, FIXTURE), skeleton!.code)
    expect(read(FIXTURE)).toBe(skeleton!.code)
  })

  test("has what the book says a page needs: data-product and no theme lock, the kit's three files in order, the skip link, the kit's bar, one h1, a card with a button, the footer a section step under main", () => {
    const page = read(FIXTURE)
    // no data-theme: the page follows the reader's system, light and dark (page 12; the audit runs both colour schemes)
    expect(page).toMatch(/<html lang="da" data-product="[a-z]+">/)
    expect(page).not.toContain('data-theme')
    expect([...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1])).toEqual([
      '/kit/dist/tokens.css',
      '/kit/dist/fonts.css',
      '/kit/dist/components.css',
    ])
    expect(page).toMatch(/<body>\n<a class="skip" href="#main">/)
    const header = /<header[\s\S]*?<\/header>/.exec(page)?.[0]
    expect(header, 'the smallest page has a bar').toBeDefined()
    expect(flat(header!)).toBe(barMarkup(KIT_BRAND))
    expect(page.indexOf('</header>')).toBeLessThan(page.indexOf('<main'))
    expect(page.match(/<main id="main"/g)).toHaveLength(1)
    expect(page.match(/<h1\b/g)).toHaveLength(1)
    expect(page).toMatch(
      /<div class="card">\n<h2>[\s\S]*<div class="actions"><button type="button">[^<]+<\/button><\/div>\n<\/div>/,
    )
    expect(page).toContain('body > footer { margin-block-start: var(--rhythm-section); }')
  })
})

describe("page 06's markup is what its sample draws", () => {
  const blocks = fences('06-komponenter.md')

  test('every code block on page 06 sits under its sample, and each component the book promises has one', () => {
    expect(blocks.map((b) => b.sample)).toEqual(['bar', 'form', 'card', 'table', 'switch'])
  })

  test.each(['form', 'card', 'table', 'switch'])('%s', (sample) => {
    const code = blocks.find((b) => b.sample === sample)?.code
    expect(code, `06-komponenter.md has no ${sample} code block`).toBeDefined()
    expect(flat(code!)).toBe(String(SAMPLES[sample]!()))
  })

  test("bar: the sample is barMarkup() served from the book's brand/, the code the same served from /kit/", () => {
    const code = blocks.find((b) => b.sample === 'bar')!.code
    expect(flat(code)).toBe(barMarkup(KIT_BRAND))
    expect(String(SAMPLES.bar!())).toContain(barMarkup('../brand/'))
  })
})
