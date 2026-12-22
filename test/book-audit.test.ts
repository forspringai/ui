// The book audit's compare (scripts/book-audit.ts, D-270), with no browser: what is measured must equal the baseline exactly.
// test/book-audit-browser.test.ts audits the real pages.

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import type { PageResult } from '../dist/audit/audit.js'
import {
  BOOK_THEMES,
  BOOK_WIDTHS,
  type BookBaseline,
  type BookEntry,
  bookPages,
  checkBook,
  compareBook,
  parseBookBaseline,
  type Run,
  toRuns,
} from '../scripts/book-audit.ts'

const root = join(import.meta.dirname, '..')
const PAGES = ['01-a', 'index']

/** Every page at every width and theme, clean but for the counts given ("01-a light 390 axe": 2). */
const runs = (found: Record<string, number> = {}): Run[] =>
  PAGES.flatMap((page) =>
    BOOK_THEMES.flatMap((theme) =>
      BOOK_WIDTHS.map((width) => {
        const at = `${page} ${theme} ${width} `
        const mine = Object.entries(found).filter(([k]) => k.startsWith(at))
        return {
          page,
          theme,
          width,
          rules: Object.fromEntries(mine.map(([k, n]) => [k.slice(at.length), n])),
        }
      }),
    ),
  )
const entry = (o: Partial<BookEntry> = {}): BookEntry => ({
  page: '01-a',
  rule: 'axe',
  theme: 'light',
  width: 390,
  count: 2,
  reason: 'a wrong example shown on purpose',
  ...o,
})
const baseline = (...entries: BookEntry[]): BookBaseline => ({ marketing: [], entries })

describe('compareBook', () => {
  test('is green only when the book measures what the baseline says', () => {
    expect(compareBook(PAGES, runs(), baseline())).toEqual([])
    expect(compareBook(PAGES, runs({ '01-a light 390 axe': 2 }), baseline(entry()))).toEqual([])
  })

  test('red: a rule the page has no entry for, also when another theme, width or page has one', () => {
    for (const key of [
      '01-a light 390 clip',
      '01-a dark 390 axe',
      '01-a light 800 axe',
      'index light 390 axe',
    ]) {
      const out = compareBook(PAGES, runs({ '01-a light 390 axe': 2, [key]: 1 }), baseline(entry()))
      expect(out).toEqual([
        `NEW: ${key}: 1, the baseline has 0: fix the page, the baseline is never raised`,
      ])
    }
  })

  test('red: a higher count', () => {
    expect(compareBook(PAGES, runs({ '01-a light 390 axe': 3 }), baseline(entry()))).toEqual([
      'MORE: 01-a light 390 axe: 3, the baseline has 2: fix the page, the baseline is never raised',
    ])
  })

  test('red: a lower count, and none at all, say "shrink the baseline"', () => {
    for (const now of [1, 0]) {
      const out = compareBook(
        PAGES,
        runs(now ? { '01-a light 390 axe': now } : {}),
        baseline(entry()),
      )
      expect(out).toEqual([
        `FEWER: 01-a light 390 axe: ${now}, the baseline has 2: shrink the baseline`,
      ])
    }
  })

  test('red: a page that did not run, one run of it that is missing, and a run of no pages', () => {
    const noIndex = compareBook(
      PAGES,
      runs().filter((r) => r.page !== 'index'),
      baseline(),
    )
    expect(noIndex).toHaveLength(BOOK_THEMES.length * BOOK_WIDTHS.length)
    expect(noIndex.every((l) => l.startsWith('NOT RUN: index '))).toBe(true)
    expect(compareBook(PAGES, runs().slice(1), baseline())).toEqual([
      'NOT RUN: 01-a light 390: a page that did not run is not clean',
    ])
    expect(compareBook([], [], baseline())).toEqual(['NOT RUN: the book has no pages'])
  })

  test('red: an entry or a marketing page for a page the book does not have', () => {
    expect(compareBook(PAGES, runs(), baseline(entry({ page: '99-gone' })))).toEqual([
      'NOT A PAGE: 99-gone light 390 axe: shrink the baseline, the book has no such page',
    ])
    const b = { marketing: [{ page: '99-gone', reason: 'it says so' }], entries: [] }
    expect(compareBook(PAGES, runs(), b)).toEqual([
      "NOT A PAGE: 99-gone is in the baseline's marketing list, not in the book",
    ])
  })
})

test('toRuns counts errors and warnings an element at a time, and leaves a review note out', () => {
  const f = { selector: 'p', value: 'v', expected: 'e', note: '' }
  const page: PageResult = {
    url: 'http://127.0.0.1:1/dist/book/01-a.html',
    width: 390,
    theme: 'dark',
    findings: [
      { ...f, rule: 'axe', severity: 'error', count: 3 },
      { ...f, rule: 'axe', severity: 'error', selector: 'b' },
      { ...f, rule: 'block-gap', severity: 'warning' },
      { ...f, rule: 'kit-class', severity: 'review' },
    ],
  }
  expect(toRuns([page])).toEqual([
    { page: '01-a', theme: 'dark', width: 390, rules: { axe: 4, 'block-gap': 1 } },
  ])
})

describe('a tool error fails closed', () => {
  const file = (o: object) => JSON.stringify({ why: 'x', marketing: [], entries: [], ...o })
  test.each([
    ['not JSON', 'nope'],
    ['null', 'null'],
    ['no why', JSON.stringify({ marketing: [], entries: [] })],
    ['no entries', JSON.stringify({ why: 'x', marketing: [] })],
    ['no marketing list', JSON.stringify({ why: 'x', entries: [] })],
    ['an entry with no reason', file({ entries: [entry({ reason: ' ' })] })],
    ['a count of 0', file({ entries: [entry({ count: 0 })] })],
    ['a width the run does not have', file({ entries: [entry({ width: 380 })] })],
    ['a theme that is none', file({ entries: [entry({ theme: 'sepia' })] })],
    ['the same entry twice', file({ entries: [entry(), entry()] })],
    ['a marketing page with no reason', file({ marketing: [{ page: '01-a' }] })],
  ])('a baseline that is broken: %s', (_, text) => {
    expect(() => parseBookBaseline(text)).toThrow()
  })

  test('the check exits 2 when it has no baseline or no built book', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'book-audit-'))
    const none = await checkBook({ root: dir })
    expect(none.exit).toBe(2)
    expect(none.text).toMatch(/^book audit: TOOL ERROR, failing closed: /)
    mkdirSync(join(dir, 'brand/book'), { recursive: true })
    writeFileSync(join(dir, 'brand/book/audit-baseline.json'), file({}))
    expect((await checkBook({ root: dir })).exit).toBe(2)
  })
})

describe('brand/book/audit-baseline.json', () => {
  const committed = parseBookBaseline(
    readFileSync(join(root, 'brand/book/audit-baseline.json'), 'utf8'),
  )
  test('names only pages of the book', () => {
    const pages = bookPages(root)
    expect(pages).toContain('index')
    expect(pages).toContain('404')
    for (const x of [...committed.marketing, ...committed.entries]) expect(pages).toContain(x.page)
  })

  // The ceiling of D-270. Lower it with the file; raising it is a decision (docs/decisions.md) first.
  test('holds no more than the last change left: 12 findings (18 when the gate began)', () => {
    expect(committed.entries.reduce((n, e) => n + e.count, 0)).toBeLessThanOrEqual(12)
  })
})
