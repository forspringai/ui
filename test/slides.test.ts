// The slides template (D-271, brand/templates/slides/) without a browser: what `pnpm slides new` writes, that the layouts the
// book and the README name exist, and that the template keeps the brand's rules. slides-browser.test.ts draws it.

import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { fixedLockup, newDeck, reportLines, tokenCss } from '../scripts/slides.ts'
import { model } from '../src/emit.ts'

const root = join(import.meta.dirname, '..')
const template = join(root, 'brand', 'templates', 'slides')
const read = (...p: string[]) => readFileSync(join(root, ...p), 'utf8')
const css = readFileSync(join(template, 'deck.css'), 'utf8')
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '')
const slides = readdirSync(join(template, 'slides')).map((f) => ({
  id: f.replace('.html', ''),
  html: readFileSync(join(template, 'slides', f), 'utf8'),
}))
const m = model(join(root, 'tokens'))

const layoutsIn = (s: string) => [...new Set(s.match(/(?<![\w-])deck-[a-z]+\b/g) ?? [])].sort()
const LAYOUTS = layoutsIn([...rules.matchAll(/section\.(deck-[a-z]+)/g)].map((x) => x[1]).join(' '))

describe('the layouts', () => {
  test('the eight of D-271 are in deck.css, with one example slide each', () => {
    expect(LAYOUTS).toEqual(
      ['cover', 'diagram', 'flow', 'quote', 'roadmap', 'section', 'steps', 'table'].map(
        (n) => `deck-${n}`,
      ),
    )
    for (const { id, html } of slides)
      expect(html, id).toMatch(new RegExp(`^<section id="${id}" class="deck-${id}[ "]`))
    expect(slides.map((s) => `deck-${s.id}`).sort()).toEqual(LAYOUTS)
  })

  test.each([
    ['book page 09', ['brand', 'book', '09-slides.md']],
    ['the built page 09', ['dist', 'book', '09-slides.html']],
    ['brand/templates/README.md', ['brand', 'templates', 'README.md']],
  ])('%s names every layout class, and none that deck.css does not have', (_, path) => {
    const code = [...read(...path).matchAll(/`([^`\n]+)`|<code>([^<]+)<\/code>/g)]
    const named = layoutsIn(code.map((x) => x[1] ?? x[2]).join('\n'))
    expect(named).toEqual(LAYOUTS)
  })

  test('every part the guide names is in deck.css', () => {
    const guide = read('brand', 'templates', 'README.md')
    const slidesPart = guide.slice(guide.indexOf('## slides/'), guide.indexOf('## deck.html'))
    const parts = [...slidesPart.matchAll(/`(?:table|ul)?\.([a-z][a-z0-9-]*)`/g)].map((x) => x[1]!)
    expect(new Set(parts).size).toBeGreaterThan(20)
    for (const c of parts) expect(rules, `.${c}`).toMatch(new RegExp(`\\.${c}(?![\\w-])`))
  })

  test('the roadmap has as many columns as periods, all the same width', () => {
    const rule = (sel: string) => new RegExp(`\\n${sel} \\{([^}]*)\\}`).exec(rules)![1]
    expect(rule('\\.track')).toContain('display: flex;')
    expect(rule('\\.phase')).toMatch(/flex: 1;[\s\S]*min-width: 0;/)
  })

  test('every class an example uses is in deck.css', () => {
    // "pn" and "foot-mark" are in the CSS too; product-<key> comes with the token values.
    const known = `${rules}\n${tokenCss(m)}`
    for (const { id, html } of slides)
      for (const [, list] of html.matchAll(/class="([^"]+)"/g))
        for (const c of list!.split(' '))
          expect(known, `${id}: .${c}`).toMatch(new RegExp(`\\.${c}(?![\\w-])`))
  })
})

describe('the brand rules', () => {
  test('deck.css holds no colour of its own, and every var() it reads is written into a deck', () => {
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
    const known = `${rules}\n${tokenCss(m)}`
    for (const [, name] of rules.matchAll(/var\((--[\w-]+)\)/g))
      expect(known, name).toContain(`\n  ${name}: `)
  })

  test('no text under 24 px, and only the --deck-* steps', () => {
    for (const [, px] of css.matchAll(/--deck-[a-z0-9]+: (\d+)px/g))
      expect(Number(px)).toBeGreaterThanOrEqual(24)
    for (const [, v] of rules.matchAll(/font-size: ([^;]+);/g))
      expect(v).toMatch(/^var\(--deck-[a-z0-9]+\)$/)
    for (const { id, html } of slides) expect(html, id).not.toContain('font-size')
  })

  test('Space Mono is the eyebrow only, Archivo Condensed the headings only', () => {
    const using = (font: string) =>
      [...rules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
        .filter((r) => r[2]!.includes(`var(--font-${font})`))
        .map((r) => r[1]!.trim())
    expect(using('mono')).toEqual(['.eyebrow'])
    expect(using('display')).toEqual(['h1, h2, h3'])
  })

  test('head cells and body cells share one alignment and one inset (no centred head over a left column)', () => {
    const cells = /table\.facts th, table\.facts td \{([^}]*)\}/.exec(rules)![1]!
    expect(cells).toContain('text-align: left;')
    for (const [, sel, body] of rules.matchAll(/([^{}]+)\{([^}]*(?:text-align|padding)[^}]*)\}/g)) {
      const t = sel!.trim()
      if (/\bt[hd]\b/.test(t))
        expect([/\bth\b/.test(t), /\btd\b/.test(t)], `${t} {${body}}`).toEqual([true, true])
    }
  })

  test('the examples keep the word limit the guide states: 30 of body, 50 on the table and the roadmap', () => {
    expect(read('brand', 'templates', 'README.md')).toContain(
      '**At most 30 words of body on a slide, 50 on `deck-table` and `deck-roadmap`.**',
    )
    for (const { id, html } of slides) {
      const body = html
        .replace(/<div class="foot">[\s\S]*$/, '')
        .replace(
          /<(p|h[12])( class="(?:eyebrow|n|tag|when)")?>[^\n]*?<\/\1>/g,
          (all, tag, label) => (label || tag !== 'p' ? ' ' : all),
        )
        .replace(/<[^>]+>/g, ' ')
      const words = body.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w))
      expect(words.length, `${id}: ${words.join(' ')}`).toBeLessThanOrEqual(
        ['table', 'roadmap'].includes(id) ? 50 : 30,
      )
      expect(words.length, id).toBeGreaterThan(5)
    }
  })

  test('the examples: footer, notes in the documented form, no em dash, invented names only', () => {
    for (const { id, html } of slides) {
      const [, classes] = /<section id="[^"]*" class="([^"]*)"/.exec(html)!
      const product = /product-([a-z]+)/.exec(classes!)?.[1] ?? 'forspring'
      const dark = classes!.split(' ').includes('dark') ? '-dark' : ''
      expect(html, id).toContain(
        `<div class="foot"><div class="foot-mark"><img src="project/ds/forspring/logos/${product}${dark}.svg"`,
      )
      expect(html, id).toContain('<div class="pn"></div></div>')
      const notes = /<aside>([\s\S]+)<\/aside>\n<\/section>\n$/.exec(html)?.[1]
      for (const line of notes!.split('\n'))
        expect(line, id).toMatch(/^(Sig|Spørgsmål|Kilde|Tid): /)
      expect(notes, id).toMatch(/^Sig: /)
      expect(html, id).not.toContain('\u2014')
    }
  })
})

describe('pnpm slides new', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'slides-')), 'deck')
  const project = newDeck(dir, 'Kaffe & <te>')
  const at = (...p: string[]) => readFileSync(join(project, ...p), 'utf8')

  test('writes every file deck.json and the slides name', () => {
    const deck = JSON.parse(at('deck.json'))
    expect(deck.title).toBe('Kaffe & <te>')
    expect(deck.createdOnFiles.at).toMatch(/^\d{4}-\d\d-\d\dT/)
    expect([...deck.order].sort()).toEqual(slides.map((s) => s.id).sort())
    const named = [
      ...at('deck.json').matchAll(/"project\/([^"]+)"/g),
      ...slides.flatMap((s) => [
        ...at('slides', `${s.id}.html`).matchAll(/src="project\/([^"]+)"/g),
      ]),
    ].map((x) => x[1]!)
    expect(named.length).toBeGreaterThan(10)
    for (const f of named) expect(at(f).length, f).toBeGreaterThan(0)
  })

  test('the title is in every footer, escaped', () => {
    for (const { id } of slides)
      expect(at('slides', `${id}.html`), id).toContain('<p>Kaffe &amp; &lt;te&gt;</p></div>')
  })

  test('deck.css has the light, dark and product values of the tokens', () => {
    const out = at('deck.css')
    expect(out).toContain(`\n  --background: ${m.colors.background!.light};`)
    expect(/\n\.dark \{([^}]*)\}/.exec(out)![1]).toContain(
      `--background: ${m.colors.background!.dark};`,
    )
    for (const p of m.products)
      expect(new RegExp(`\\n\\.product-${p} \\{([^}]*)\\}`).exec(out)![1]).toContain(
        `--primary: ${m.product[p]!.primary.light};`,
      )
    expect(out.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/@import|light-dark\(/)
  })

  test('it never writes over a deck', () => {
    expect(() => newDeck(dir)).toThrow('is there already')
  })
})

test('a lockup in one theme: the doll in the mark colour, the word in ink or paper, no <style>', () => {
  for (const p of m.products)
    for (const mode of ['light', 'dark'] as const) {
      const svg = fixedLockup(read('brand', p, 'logo.svg'), mode)
      expect(svg).not.toMatch(/<style|class=/)
      const colours = [...svg.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/g)].map((x) => x[1])
      const mark = m.product[p]!.mark[mode]
      expect(colours, `${p} ${mode}`).toEqual([mark, mark, m.colors.foreground![mode]])
    }
})

test('the report names each fault under its slide and counts them last', () => {
  expect(
    reportLines([
      { id: 'cover', picture: '01-cover.png', faults: [], notes: [] },
      {
        id: 'plan',
        picture: '',
        faults: [{ kind: 'font', text: 'X is not loaded' }],
        notes: ['n'],
      },
    ]),
  ).toEqual([
    ' 1 cover: ok',
    ' 2 plan: 1 fault(s)',
    '     font: X is not loaded',
    '     note: n',
    'slides: 2 drawn at 1920 x 1080, 1 fault(s)',
  ])
})
