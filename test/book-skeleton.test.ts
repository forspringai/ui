// The design book's code is the kit's (t5r, book fix of 21 Dec 2026, after a fresh agent with only the book could not wire up a
// page). Page 12's smallest page is test/fixtures/book-skeleton.html byte for byte, and test/audit.test.ts audits that file
// ('the book skeleton'): 0 errors at four widths, light and dark. Page 06's markup for a card, a table and a switch is what the
// sample beside it draws (the kit's own helpers), so the code a reader copies is the code the book shows working.
// `UPDATE_SKELETON=1 pnpm exec vitest run test/book-skeleton.test.ts` writes the fixture again.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { SAMPLES } from '../scripts/book.ts'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const FIXTURE = 'test/fixtures/book-skeleton.html'

/** The ```html blocks of a book page, in order. */
const fences = (page: string) =>
  [...read(`brand/book/${page}`).matchAll(/^```html\n([\s\S]*?)^```$/gm)].map((m) => m[1]!)
/** Markup with the line breaks and indentation between tags taken out: how a helper writes it. */
const flat = (s: string) => s.replace(/>\s*\n\s*</g, '><').trim()

describe("page 12's smallest page", () => {
  const [skeleton] = fences('12-agenter.md')

  test('is test/fixtures/book-skeleton.html, byte for byte', () => {
    expect(skeleton).toBeDefined()
    if (process.env.UPDATE_SKELETON) writeFileSync(join(root, FIXTURE), skeleton!)
    expect(read(FIXTURE)).toBe(skeleton)
  })

  test("has what the book says a page needs: data-product and data-theme, the kit's three files in order, the skip link, one h1, a card with a button, the footer a section step under main", () => {
    const page = read(FIXTURE)
    expect(page).toMatch(/<html lang="da" data-product="[a-z]+" data-theme="(light|dark)">/)
    expect([...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1])).toEqual([
      '/kit/dist/tokens.css',
      '/kit/dist/fonts.css',
      '/kit/dist/components.css',
    ])
    expect(page).toMatch(/<body>\n<a class="skip" href="#main">/)
    expect(page.match(/<main id="main"/g)).toHaveLength(1)
    expect(page.match(/<h1\b/g)).toHaveLength(1)
    expect(page).toMatch(
      /<div class="card">[\s\S]*<div class="actions"><button type="button">[^<]+<\/button><\/div>\n<\/div>/,
    )
    expect(page).toContain('body > footer { margin-block-start: var(--rhythm-section); }')
  })
})

describe("page 06's markup is what its sample draws", () => {
  test.each([
    ['card', 0],
    ['table', 1],
    ['switch', 2],
  ] as const)('%s', (sample, k) => {
    const code = fences('06-komponenter.md')[k]
    expect(code, `06-komponenter.md has no ${sample} code block`).toBeDefined()
    expect(flat(code!)).toBe(String(SAMPLES[sample]!()))
  })
})
