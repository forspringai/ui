// css/marketing.css (D-295): the classes of a marketing page and of slides on a web page, in a file of their own. A product's
// console never loads it, because .price, .quote and .hero are words a product uses too, so no other stylesheet of the kit may
// name one of its classes. The colour, size, spacing and breakpoint rules are components.test.ts's, over this file as well.
// The book gives a reader classes and never CSS to copy: its two tables name exactly the classes the file has.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { parseRulesV } from '../src/check/overrides.ts'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const code = strip(read('css/marketing.css'))
/** The classes in the selectors; a layer's name (forspring.base) is not one. */
const classes = (css: string) =>
  new Set(
    [...css.replace(/@layer [^;{]+/g, '').matchAll(/\.([a-z][\w-]*)(?=[^{}]*\{)/g)].map(
      (m) => m[1]!,
    ),
  )

const MARKETING = ['bands', 'band', 'alt', 'hero', 'three-cards', 'price', 'quote', 'faq']
const SLIDES = [
  'slides',
  'slide',
  'slide-topic',
  'slide-number',
  'slide-source',
  'slide-cols',
  'slide-logo',
]
/** The kit's own classes its rules reach: they are in components.css. */
const FROM_COMPONENTS = ['wrap', 'lede', 'card', 'actions', 'button', 'btn', 'tag', 'badge']

describe('css/marketing.css', () => {
  test('has the classes of the two families and no other', () => {
    expect([...classes(code)].sort()).toEqual([...MARKETING, ...SLIDES, ...FROM_COMPONENTS].sort())
    for (const c of FROM_COMPONENTS)
      expect(classes(strip(read('css/components.css'))), c).toContain(c)
  })

  test('no other stylesheet of the kit names one of them, so a page that does not load the file has none of its rules', () => {
    const others = readdirSync(join(root, 'dist')).filter(
      (f) => f.endsWith('.css') && f !== 'marketing.css',
    )
    expect(others).toContain('components.css')
    for (const f of others) {
      const has = classes(strip(read(`dist/${f}`)))
      expect(
        [...MARKETING, ...SLIDES].filter((c) => has.has(c)),
        f,
      ).toEqual([])
    }
  })

  test("declares the same layer order as components.css, and every rule sits in the kit's components layer", () => {
    const order = /^@layer [^;{]+;/.exec(code.trimStart())![0]
    expect(strip(read('css/components.css')).trimStart().startsWith(order)).toBe(true)
    const rest = code.trimStart().slice(order.length).trim()
    expect(rest.startsWith('@layer forspring.components {')).toBe(true)
    let depth = 0
    const end = [...rest].findIndex(
      (c) => (depth += c === '{' ? 1 : c === '}' ? -1 : 0) === 0 && c === '}',
    )
    expect(end).toBe(rest.length - 1)
  })

  // The footer line is the one rule with no class. In components.css it would move the footer of every product's page (D-295).
  test('only the footer line names no class, and it stops at a kit of an app', () => {
    const bare = parseRulesV(code)
      .flatMap((r) => r.selectors)
      .filter((s) => !/\./.test(s))
    expect(bare).toEqual([
      'body > footer:where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)',
    ])
    expect(strip(read('css/components.css'))).not.toMatch(/body > footer/)
  })

  test('is what the package exports as @forspring/ui/marketing.css', () => {
    expect(JSON.parse(read('package.json')).exports['./marketing.css']).toBe('./dist/marketing.css')
    expect(read('dist/marketing.css')).toContain(read('css/marketing.css'))
  })
})

describe('the book names the file and its classes, and gives no CSS to copy', () => {
  /** The first column of the table under a heading, one class per row, and the classes the rows name beside it. */
  const table = (page: string, heading: string) => {
    const section = read(`brand/book/${page}`).split(`\n## ${heading}\n`)[1]!.split('\n## ')[0]!
    expect(section, page).toContain('`marketing.css`')
    return [...section.matchAll(/^\| `([a-z-]+)` \| (.*) \|$/gm)].map((m) => ({
      name: m[1]!,
      use: m[2]!,
    }))
  }

  test('page 06 has the marketing classes, page 09 the slide classes', () => {
    const marketing = table('06-komponenter.md', 'Klasser til en markedsside')
    // `alt` has no row: it stands beside `band`, which says so
    expect(marketing.map((r) => r.name)).toEqual(MARKETING.filter((c) => c !== 'alt'))
    expect(marketing.find((r) => r.name === 'band')!.use).toContain('`alt`')
    expect(table('09-slides.md', 'Slides på en side').map((r) => r.name)).toEqual(SLIDES)
  })

  test('docs/usage.md names every class', () => {
    const usage = read('docs/usage.md')
    for (const c of [...MARKETING, ...SLIDES]) expect(usage, c).toMatch(new RegExp(`\`\\.${c}\``))
  })

  test("the only CSS in a code block is the smallest page's footer line", () => {
    const css: string[] = []
    for (const f of readdirSync(join(root, 'brand/book')).filter((f) => /^\d\d-/.test(f)))
      for (const [, lang, body] of read(`brand/book/${f}`).matchAll(
        /^```(\w*)\n([\s\S]*?)^```$/gm,
      )) {
        if (lang === 'css') css.push(`${f}: a css block`)
        for (const m of body!.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
          css.push(`${f}: ${m[1]}`)
      }
    expect(css).toEqual([
      '12-agenter.md: body > footer { margin-block-start: var(--rhythm-section); }',
    ])
  })
})
