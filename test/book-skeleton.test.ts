// The design book's code is the kit's (t5r, book fix of 21 Dec 2026, after a fresh agent with only the book could not wire up a
// page). Page 12's smallest page is test/fixtures/book-skeleton.html byte for byte, and test/audit-pages-browser.test.ts audits that file
// ('the book skeleton'): 0 errors at four widths, light and dark. Page 06's markup for the bar, a form, a card, a table and a switch
// is what the sample above it draws (the kit's own helpers), so the code a reader copies is the code the book shows working, and
// the smallest page's bar is page 06's bar.
// Book fix 3 (three fresh agents built a pricing page, a marketing page and a slides page and got 28 to 36 errors): page 12's
// marketing page is test/fixtures/book-marketing.html and page 09's slides page is test/fixtures/book-slides.html, byte for byte;
// they load the kit's marketing.css, which the book draws its own samples with, and have no CSS of their own (D-295); page 06's step
// cards, pricing cards, quote and questions are the markup inside the marketing page. test/audit-pages-browser.test.ts audits both pages with
// --marketing: 0 errors at four widths, light and dark.
// `UPDATE_SKELETON=1 pnpm exec vitest run test/book-skeleton.test.ts` writes the fixtures again.

import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { barMarkup, MARKETING_NAV, SAMPLES, slidesMarkup } from '../scripts/book.ts'
import { inkBounds } from '../src/ink-bounds.ts'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const FIXTURE = 'test/fixtures/book-skeleton.html'
/** Where the smallest page serves the kit (page 12: dist/ and fonts/ copied under /kit/). */
const KIT_BRAND = '/kit/dist/brand/'

/** What a marketing page and a page with slides load, in order (D-295). */
const MARKETING_FILES = ['tokens', 'fonts', 'components', 'marketing'].map(
  (f) => `/kit/dist/${f}.css`,
)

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

  test('every code block on page 06 sits under its sample, and each component the book promises has one; the one without is the four files of a marketing page', () => {
    expect(blocks.map((b) => b.sample)).toEqual([
      'bar',
      'form',
      'card',
      'table',
      'switch',
      undefined,
      'steps',
      'pricing',
      'quote',
      'faq',
    ])
  })

  test("the four files are the ones page 12's marketing page and page 09's slides page load", () => {
    const code = blocks.find((b) => b.sample === undefined)!.code
    expect([...code.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(MARKETING_FILES)
    for (const f of ['test/fixtures/book-marketing.html', 'test/fixtures/book-slides.html'])
      expect(read(f), f).toContain(code)
  })

  test.each(['form', 'card', 'table', 'switch', 'steps', 'pricing', 'quote', 'faq'])(
    '%s',
    (sample) => {
      const code = blocks.find((b) => b.sample === sample)?.code
      expect(code, `06-komponenter.md has no ${sample} code block`).toBeDefined()
      expect(flat(code!)).toBe(String(SAMPLES[sample]!()))
    },
  )

  test("bar: the sample is barMarkup() served from the book's brand/, the code the same served from /kit/", () => {
    const code = blocks.find((b) => b.sample === 'bar')!.code
    expect(flat(code)).toBe(barMarkup(KIT_BRAND))
    expect(String(SAMPLES.bar!())).toContain(barMarkup('../brand/'))
  })
})

/** A whole page from the book: its fence is the fixture byte for byte (UPDATE_SKELETON writes the fixture). */
const wholePage = (page: string, index: number, fixture: string) => {
  const code = fences(page)[index]?.code
  expect(code, `${page} has no html block ${index}`).toBeDefined()
  if (process.env.UPDATE_SKELETON) writeFileSync(join(root, fixture), code!)
  expect(read(fixture)).toBe(code!)
  return code!
}
const stylesheets = (page: string) =>
  [...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1])

describe("page 12's marketing page", () => {
  const FIXTURE = 'test/fixtures/book-marketing.html'

  test('is test/fixtures/book-marketing.html, byte for byte', () => {
    wholePage('12-agenter.md', 1, FIXTURE)
  })

  test("has no CSS of its own: it loads the kit's marketing.css, which the book's samples are drawn with", () => {
    const page = read(FIXTURE)
    expect(page).not.toMatch(/<style| style="/)
    expect(stylesheets(page)).toEqual(MARKETING_FILES)
    expect(stylesheets(read('dist/book/06-komponenter.html'))).toContain('../marketing.css')
  })

  test("has the kit's bar with the site's pages, the same links in the footer, one h1 in the hero, one coloured action in the hero and again in the last band, no theme lock", () => {
    const page = read(FIXTURE)
    expect(page).toMatch(/<html lang="da" data-product="sitespring">/)
    expect(page).not.toContain('data-theme')
    const header = /<header[\s\S]*?<\/header>/.exec(page)?.[0]
    expect(flat(header!)).toBe(barMarkup(KIT_BRAND, { product: 'sitespring', nav: MARKETING_NAV }))
    const footer = /<footer>[\s\S]*?<\/footer>/.exec(page)![0]
    for (const n of MARKETING_NAV) expect(footer).toContain(`<a href="${n.href}">${n.label}</a>`)
    expect(page.match(/<h1\b/g)).toHaveLength(1)
    expect(page).toMatch(/<section class="band hero"[^>]*>\n<div class="wrap">\n<h1 /)
    // one-cta: the same words and the same address, or it is a second action
    const buttons = [...page.matchAll(/<a class="button" href="([^"]+)">([^<]+)<\/a>/g)]
    expect(buttons.map((b) => [b[1], b[2]])).toEqual([
      ['/kontakt', 'Book et møde'],
      ['/kontakt', 'Book et møde'],
    ])
    expect(page.match(/class="button/g)).toHaveLength(2)
    const bands = page.split('<section ').slice(1)
    expect(bands[0]).toContain(buttons[0]![0])
    expect(bands.at(-1)).toContain(buttons[1]![0])
    expect(bands.map((b) => b.startsWith('class="band alt"'))).toEqual(
      bands.map((_, i) => i % 2 === 1),
    )
    expect(page).toContain('<main id="main" class="bands">')
  })

  test.each(['steps', 'pricing', 'quote', 'faq'])(
    "page 06's %s is the markup inside the marketing page",
    (sample) => {
      expect(flat(read(FIXTURE))).toContain(String(SAMPLES[sample]!()))
    },
  )
})

describe("page 12's page for another company", () => {
  const block = (lang: string) =>
    new RegExp(
      `## En side for et andet firma\\n[\\s\\S]*?^\`\`\`${lang}\\n([\\s\\S]*?)^\`\`\``,
      'm',
    ).exec(read('brand/book/12-agenter.md'))![1]!
  /** The two files saved and run as the page says, in a project that has the kit installed. */
  const run = (theme: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'book-company-'))
    mkdirSync(join(dir, 'node_modules/@forspring'), { recursive: true })
    symlinkSync(root, join(dir, 'node_modules/@forspring/ui'))
    writeFileSync(join(dir, 'acme.json'), theme)
    writeFileSync(join(dir, 'acme.mjs'), block('js'))
    const r = spawnSync(process.execPath, ['acme.mjs'], { cwd: dir, encoding: 'utf8' })
    const css = join(dir, 'acme.css')
    return { ...r, css: existsSync(css) ? readFileSync(css, 'utf8') : undefined }
  }

  test("the code writes the company's colour on the page's root, light and dark", () => {
    const r = run(block('json'))
    expect(r.status, r.stderr).toBe(0)
    expect(r.css).toMatch(/:root \{\n {2}--primary: light-dark\(#0f5132, #[0-9a-f]{6}\);/)
  })

  test('a colour nobody can read stops it, and the message has one that can', () => {
    const r = run(block('json').replace('#0f5132', '#f0c000'))
    expect(r.status).not.toBe(0)
    expect(r.stderr).toMatch(/fix: '#[0-9a-f]{6}'/)
    expect(r.css).toBeUndefined()
  })

  test("the bar has the company's name alone: none of our files, no product", () => {
    expect(block('html')).toMatch(
      /^<a class="brand"[^>]*><span class="word">Acme A\/S<\/span><\/a>\n$/,
    )
  })
})

describe("page 09's slides page", () => {
  const FIXTURE = 'test/fixtures/book-slides.html'

  test('is test/fixtures/book-slides.html, byte for byte', () => {
    wholePage('09-slides.md', 0, FIXTURE)
  })

  test("has no CSS of its own: it loads the kit's marketing.css; its slides are the sample above it, served from /kit/", () => {
    const page = read(FIXTURE)
    expect(page).not.toMatch(/<style| style="/)
    expect(stylesheets(page)).toEqual(MARKETING_FILES)
    expect(flat(page)).toContain(slidesMarkup(KIT_BRAND))
    const slides = [
      ...slidesMarkup('../brand/').matchAll(/<li class="slide">([\s\S]*?)<\/li>/g),
    ].map((m) => m[1]!)
    expect(slides).toHaveLength(5)
    for (const slide of slides)
      expect(String(SAMPLES.slides!())).toContain(`<div class="slide">${slide}</div>`)
    expect(stylesheets(read('dist/book/09-slides.html'))).toContain('../marketing.css')
  })

  // An agent with only the book wrote the types' names on real slides (22 Dec): the label is the topic, the type is the book's caption.
  test('no slide carries the name of its type; the sample has it outside each slide', () => {
    const sample = String(SAMPLES.slides!())
    const types = [
      ...sample.matchAll(/<li class="book-slide-type"><small>([^<]+)<\/small><div class="slide">/g),
    ].map((m) => m[1]!)
    expect(types).toEqual(['Titel', 'Udsagn', 'To kolonner', 'Tal', 'Afslutning'])
    const topics = [...read(FIXTURE).matchAll(/<p class="slide-topic">([^<]+)<\/p>/g)].map(
      (m) => m[1]!,
    )
    expect(topics).toHaveLength(5)
    for (const t of topics) expect(types).not.toContain(t)
  })

  // The file's free space on its left is moved out, as on page 03's poster: a sixth of the height, for every product's logo.
  test("the title slide's figure starts where the title starts", () => {
    for (const p of readdirSync(join(root, 'dist/brand'))) {
      const svg = read(`dist/brand/${p}/logo.svg`)
      const [x, , , height] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number)
      expect((inkBounds(svg).left - x!) / height!, p).toBeCloseTo(1 / 6, 2)
    }
    expect(read('css/marketing.css')).toMatch(
      /\.slide-logo \{[^}]*transform: translateX\(calc\(var\(--space-11\) \/ -6\)\);/,
    )
  })

  test('the logo stands once, on the title slide; no slide carries the mark alone', () => {
    const page = read(FIXTURE)
    expect(page.match(/logo\.svg/g)).toHaveLength(1)
    expect(page).not.toContain('mark.svg')
    expect(page.match(/<h1\b/g)).toHaveLength(1)
  })
})
