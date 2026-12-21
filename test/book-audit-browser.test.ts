// The design audit over every built book page (scripts/book-audit.ts, D-270): 390, 800, 1280 and 1440 px, light and dark, equal to
// brand/book/audit-baseline.json. Runs in Chromium (pnpm test:browser, the "browser" check; ui-ci has no browser). The compare's
// own cases are in test/book-audit.test.ts.

import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { checkBook } from '../scripts/book-audit.ts'

const root = join(import.meta.dirname, '..')

test('every book page measures what the baseline says', async () => {
  const r = await checkBook()
  console.log(r.text)
  expect(r.text).toMatch(/: ok$/)
  expect(r.exit).toBe(0)
}, 900_000)

/** A book of one page, index.html, on the kit's real CSS, with an empty baseline. */
function book(main: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'book-audit-'))
  for (const f of ['tokens.css', 'fonts.css', 'components.css'])
    cpSync(join(root, 'dist', f), join(dir, 'dist', f))
  cpSync(join(root, 'fonts'), join(dir, 'fonts'), { recursive: true })
  mkdirSync(join(dir, 'dist/book'))
  mkdirSync(join(dir, 'brand/book'), { recursive: true })
  writeFileSync(
    join(dir, 'brand/book/audit-baseline.json'),
    JSON.stringify({ why: 'a test', marketing: [], entries: [] }),
  )
  writeFileSync(
    join(dir, 'dist/book/index.html'),
    `<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prøve</title><link rel="stylesheet" href="../tokens.css"><link rel="stylesheet" href="../fonts.css"><link rel="stylesheet" href="../components.css"></head><body><main class="wrap"><h1>Prøve</h1>${main}</main></body></html>`,
  )
  return dir
}

test('red: a fault planted in a page is a NEW finding at every width and theme; the same page without it is green', async () => {
  const clean = await checkBook({ root: book('<p>Fakturaen er sendt til Globex.</p>') })
  expect(clean.text).toBe('book audit: 1 pages, 8 runs, 0 findings, baseline 0: ok')
  const planted = await checkBook({
    root: book('<p style="font-size:17px">Fakturaen er sendt til Globex.</p>'),
  })
  expect(planted.exit).toBe(1)
  expect(planted.text.match(/^NEW: index (light|dark) \d+ font-size: 1, /gm)).toHaveLength(8)
}, 240_000)

test('red: a page of the book that was not built is a tool error, never clean', async () => {
  const dir = book('<p>Fakturaen er sendt til Globex.</p>')
  writeFileSync(join(dir, 'brand/book/01-a.md'), 'not built')
  const r = await checkBook({ root: dir })
  expect(r.exit).toBe(2)
  expect(r.text).toMatch(/TOOL ERROR, failing closed: 01-a did not load: /)
}, 120_000)
