// The design book (brand/book/*.md -> dist/book/): its placeholders, its rules and the built pages
// (scripts/book.ts). dist/ is committed (D-2), so dist/book must equal a fresh render.

import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  BookProblem,
  proseProblems,
  renderBook,
  resolvePlaceholder,
  SAMPLES,
} from '../scripts/book.ts'
import { grams, hash } from '../scripts/name-guard.ts'
import { model } from '../src/emit.ts'

const root = join(import.meta.dirname, '..')
const bookDir = join(root, 'brand', 'book')
const pages = readdirSync(bookDir).filter((f) => /^\d\d-.+\.md$/.test(f))
const m = model(join(root, 'tokens'))

// A temporary kit root with the real tokens and wordmarks and the pages given.
function fixture(book: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'book-'))
  cpSync(join(root, 'tokens'), join(dir, 'tokens'), { recursive: true })
  mkdirSync(join(dir, 'brand', 'book'), { recursive: true })
  cpSync(join(root, 'brand', 'wordmarks.json'), join(dir, 'brand', 'wordmarks.json'))
  writeFileSync(join(dir, 'brand', 'book', 'allowed-numbers.json'), JSON.stringify({ px: [16] }))
  for (const [name, text] of Object.entries(book))
    writeFileSync(join(dir, 'brand', 'book', name), text)
  return dir
}
const page = (body: string) => `---\ntitle: Prøve\nlede: En prøveside.\n---\n${body}\n`
const problem = (body: string, extra: Record<string, string> = {}) => {
  try {
    renderBook({ root: fixture({ '01-a.md': page(body), ...extra }) })
  } catch (e) {
    if (e instanceof BookProblem) return e.message
    throw e
  }
  return ''
}

describe('placeholders (brand/book/README.md)', () => {
  test.each([
    ['color:background:light', /^#[0-9a-f]{6}$/],
    ['color:background:dark', /^#[0-9a-f]{6}$/],
    ['accent:dataspring:dark', /^#[0-9a-f]{6}$/],
    ['contrast:appspring', /^\d,\d$/],
    ['space:4', /^16 px$/],
    ['radius:card', /^\d+ px$/],
    ['type:marketing-h1', /^\d+ px$/],
    ['type:content-h2', /^\d+ px$/],
    ['control:height', /^\d+ px$/],
    ['control:touch', /^\d+ px$/],
    ['motion:fast', /^0,15 sekunder$/],
    ['motion:slow', /^0,6 sekunder$/],
    ['measure', /^\d+ px$/],
  ])('{{%s}} resolves', (spec, shape) => {
    expect(resolvePlaceholder(spec, m)).toMatch(shape)
  })

  test.each([
    'color:nope:light',
    'color:card:blue',
    'accent:nope:light',
    'space:99',
    'radius:button',
    'type:nope',
    'motion:pulse',
    'wat',
  ])('{{%s}} does not', (spec) => {
    expect(() => resolvePlaceholder(spec, m)).toThrow()
  })

  test('every table placeholder in the README table builds', () => {
    const files = renderBook({
      root: fixture({
        '01-a.md': page(
          ['roles', 'accents', 'chart', 'space', 'radius', 'type']
            .map((t) => `{{table:${t}}}\n`)
            .join('\n'),
        ),
      }),
    })
    const html = files['book/01-a.html']!
    expect(html.match(/<table/g)?.length).toBe(6)
    expect(html).toContain(m.colors.background!.light)
  })

  test('the page values are the tokens', () => {
    const files = renderBook({
      root: fixture({ '01-a.md': page('{{color:primary:light}} {{space:3}}') }),
    })
    expect(files['book/01-a.html']).toContain(m.colors.primary!.light)
    expect(files['book/01-a.html']).toContain(`${m.space['3']} px`)
  })
})

describe('the rules fail the build with file:line', () => {
  test('an unknown placeholder', () => {
    expect(problem('Tekst {{farve:x}}')).toMatch(/01-a\.md:5: unknown placeholder "farve:x"/)
  })
  test('a placeholder that resolves to nothing', () => {
    expect(problem('Tekst {{space:99}}')).toMatch(/01-a\.md:5: no spacing step "99"/)
  })
  test('a hex colour in the prose', () => {
    expect(problem('Blå er #3a4fd1 her.')).toMatch(
      /01-a\.md:5: #3a4fd1 is a value typed in the text/,
    )
  })
  test('a px value and a seconds value in the prose', () => {
    expect(problem('Knappen er 44 px høj.')).toMatch(/01-a\.md:5: 44 px/)
    expect(problem('Det tager 0,3 sekunder.')).toMatch(/01-a\.md:5: 0,3 sekunder/)
    expect(problem('Det tager 200ms.')).toMatch(/01-a\.md:5: 200ms/)
  })
  test('a value on the allowed list passes, a value in a fenced code block is an example', () => {
    expect(problem('Mindst 16 pixels.\n\n```\ncolor: #3a4fd1\n```')).toBe('')
  })
  test('an unknown sample', () => {
    expect(problem(':::sample nonexistent\n:::')).toMatch(/01-a\.md:5: no sample "nonexistent"/)
  })
  test('an unknown logo', () => {
    expect(problem(':::logo nonexistent\n:::')).toMatch(/01-a\.md:5: no logo for "nonexistent"/)
  })
  test('a missing page in the order', () => {
    expect(problem('x', { '03-c.md': page('y') })).toMatch(/03-c\.md:1: .*expected 2/)
  })
  test('a broken internal link, and a link to a heading that is not there', () => {
    expect(problem('Se [side](09-nej.md).')).toMatch(/01-a\.md:5: .*page that does not exist/)
    expect(problem('Se [side](01-a.md#nej).')).toMatch(/01-a\.md:5: .*#nej/)
    expect(problem('## Her\n\nSe [side](01-a.md#her).')).toBe('')
  })
  test('a form the book does not use', () => {
    expect(problem('> et citat')).toMatch(/01-a\.md:5: this form is not used/)
    expect(problem('Se [x](http://eksempel.dk).')).toMatch(/neither an https address/)
  })
  test('proseProblems names the value', () => {
    expect(proseProblems('f', 'a\n1920 gange 1080 pixels', { px: [1080] })).toEqual([
      { line: 2, value: '1920 px' },
    ])
  })
})

describe('the samples', () => {
  test.each(Object.keys(SAMPLES))('%s draws', (name) => {
    expect(String(SAMPLES[name]!())).toMatch(/^<[a-z]/)
  })
})

describe('the book as written', () => {
  const files = renderBook()

  test('13 pages and a contents page', () => {
    expect(pages).toHaveLength(13)
    expect(Object.keys(files).sort()).toEqual(
      [...pages.map((p) => `book/${p.replace(/\.md$/, '.html')}`), 'book/index.html'].sort(),
    )
  })

  test('dist/book is what a fresh render gives', () => {
    for (const [name, text] of Object.entries(files))
      expect(readFileSync(join(root, 'dist', name), 'utf8'), `dist/${name}: run pnpm book`).toBe(
        text,
      )
    expect(readdirSync(join(root, 'dist', 'book')).sort()).toEqual(
      Object.keys(files)
        .map((n) => n.replace('book/', ''))
        .sort(),
    )
  })

  test('every internal link and anchor resolves', () => {
    const ids = (html: string) => new Set([...html.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]!))
    for (const [name, text] of Object.entries(files))
      for (const [, href] of text.matchAll(/<a [^>]*href="([^"]+)"/g)) {
        if (/^(https?:|mailto:)/.test(href!)) continue
        const [file, hash = ''] = href!.split('#')
        const target = file ? files[`book/${file}`] : text
        expect(target, `${name}: ${href}`).toBeDefined()
        if (hash) expect(ids(target!).has(hash), `${name}: ${href}`).toBe(true)
      }
  })

  test('every sample is drawn, every page has its stylesheets', () => {
    expect(files['book/06-komponenter.html']).toContain('data-sample="button"')
    for (const text of Object.values(files)) {
      expect(text).toContain('href="../tokens.css"')
      expect(text).toContain('href="../components.css"')
    }
  })
})

// The names that must never reach this public repo, kept as hashes (the guard's normalising hash, scripts/name-guard.ts),
// so the list itself names nobody: five customers or sites, and the first name that the book's second commit removed.
const DENY = new Set([
  'b198f3cd8e7048e4a523671b589864cf91401cc04a889a0e42215b3750edb6ff',
  '35b71c2a82ff18346039d7758cf7dd38c028fae559b6e2eff3e4105d376f447b',
  '6033e08e56699d7701ae55b09a5168872036657e56395db10bfd9c3cdc392f27',
  '1d90614a017d9fdf1e830479addf901ca79ad53a466f98643cf76143b1d2e94d',
  '7c44ed7fa4f369226f404d85e99e8d84590ede6ef3b5144e9904cb1550709980',
  'ec9c7b1532ea52be04033103118ae59a612ba41f8efc0e523afc14d4c36741b3',
  '19ea4ac2e1a53b1267fe5a61a3b6b81f760ce4223a25b495a5e2b6183da68717',
])
const URL_OK =
  /^(https?:\/\/)?([a-z0-9-]+\.)*forspring\.ai(\/|$)|^(https?:\/\/)?github\.com\/forspringai(\/|$)/i

describe('names (brand/book/README.md rule 2)', () => {
  test.each(readdirSync(bookDir).filter((f) => f.endsWith('.md') || f.endsWith('.json')))(
    '%s names no customer, person, address or foreign URL',
    (f) => {
      const text = readFileSync(join(bookDir, f), 'utf8')
      text.split('\n').forEach((line, i) => {
        // single words only: grams() also yields 2-4 word runs, which a denied single word is never part of by hash
        for (const g of grams(line).filter((x) => !x.includes(' ')))
          expect(DENY.has(hash(g)), `${f}:${i + 1} holds a name on the deny list`).toBe(false)
        expect(line, `${f}:${i + 1} holds an e-mail address`).not.toMatch(
          /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i,
        )
        for (const [u] of line.matchAll(/(https?:\/\/|www\.)[^\s)>`'"]+/gi))
          expect(URL_OK.test(u), `${f}:${i + 1} links to ${u}`).toBe(true)
      })
    },
  )
})
