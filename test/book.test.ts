// The design book (brand/book/*.md -> dist/book/): its placeholders, its rules and the built pages
// (scripts/book.ts). dist/ is committed (D-2), so dist/book must equal a fresh render.

import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  BookProblem,
  MARKETING_CSS,
  proseProblems,
  renderBook,
  resolvePlaceholder,
  SAMPLES,
  SLIDE_CSS,
} from '../scripts/book.ts'
import { BRAND_ZIP } from '../scripts/brand-zip.ts'
import { model } from '../src/emit.ts'
import { VERSION } from '../src/html.ts'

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
    ['space:4', /^16\u00a0px$/],
    ['radius:card', /^\d+\u00a0px$/],
    ['type:marketing-h1', /^\d+\u00a0px$/],
    ['type:content-h2', /^\d+\u00a0px$/],
    ['control:height', /^\d+\u00a0px$/],
    ['control:touch', /^\d+\u00a0px$/],
    ['motion:fast', /^0,15\u00a0sekunder$/],
    ['motion:slow', /^0,6\u00a0sekunder$/],
    ['measure', /^\d+\u00a0px$/],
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
          ['roles', 'accents', 'chart', 'space', 'radius', 'type', 'products']
            .map((t) => `{{table:${t}}}\n`)
            .join('\n'),
        ),
      }),
    })
    const html = files['book/01-a.html']!
    // only accents stays a table; roles, chart, type, space and radius are cards, swatches, specimens and bars
    expect(html.match(/<table/g)?.length).toBe(1)
    expect(html).toContain('class="book-spaces"')
    expect(html).toContain('class="book-radii"')
    expect(html).toContain('class="book-roles"')
    expect(html).toContain('class="book-types"')
    expect(html.match(/class="book-rolegrid"/g)?.length).toBeGreaterThanOrEqual(2)
    expect(html).toContain(m.colors.background!.light)
  })

  test('the page values are the tokens', () => {
    const files = renderBook({
      root: fixture({ '01-a.md': page('{{color:primary:light}} {{space:3}}') }),
    })
    expect(files['book/01-a.html']).toContain(m.colors.primary!.light)
    expect(files['book/01-a.html']).toContain(`${m.space['3']}\u00a0px`)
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

  test('13 pages, a contents page and the page for a wrong address', () => {
    expect(pages).toHaveLength(13)
    expect(Object.keys(files).sort()).toEqual(
      [
        ...pages.map((p) => `book/${p.replace(/\.md$/, '.html')}`),
        'book/index.html',
        'book/404.html',
      ].sort(),
    )
  })

  // D-289: the Worker answers any wrong address with it, at any depth, so nothing in it is relative.
  test('the page for a wrong address is in no menu, and all its paths start at the root', () => {
    const { 'book/404.html': lost, ...rest } = files
    for (const [name, text] of Object.entries(rest)) expect(text, name).not.toContain('404')
    expect(lost).toContain('<h1>Siden findes ikke</h1>')
    expect(lost).toContain('<a class="button" href="/">Gå til indholdet</a>')
    expect(lost).not.toContain('aria-current')
    expect(lost).not.toMatch(/ (?:href|src)="(?!\/|#main"|https:\/\/forspring\.ai")/)
    for (const p of pages) expect(lost).toContain(`href="/${p.replace(/\.md$/, '')}"`)
    expect(lost).not.toMatch(/rel="canonical"|property="og:/)
  })

  test("every page's head describes it: its lede, its own address and its share image", () => {
    const own = Object.entries(files).filter(([name]) => name !== 'book/404.html')
    const texts = own.map(([name, text]) => {
      const head = text.slice(0, text.indexOf('<body'))
      const get = (re: RegExp) => {
        const found = [...head.matchAll(re)]
        expect(found, `${name}: ${re}`).toHaveLength(1)
        return found[0]![1]!
      }
      const slug = name.replace(/^book\/|\.html$/g, '')
      const url = `https://design.forspring.ai/${slug === 'index' ? '' : slug}`
      const description = get(/<meta name="description" content="([^"]*)">/g)
      expect(text, name).toContain(`<p class="lede prose">${description}</p>`)
      expect([...description].length, name).toBeLessThanOrEqual(160)
      expect(get(/<link rel="canonical" href="([^"]*)">/g)).toBe(url)
      expect(get(/<meta property="og:url" content="([^"]*)">/g)).toBe(url)
      expect(get(/<meta property="og:description" content="([^"]*)">/g)).toBe(description)
      expect(get(/<meta property="og:title" content="([^"]*)">/g)).toBe(get(/<title>([^<]*)</g))
      expect(get(/<meta property="og:type" content="([^"]*)">/g)).toBe('website')
      expect(get(/<meta property="og:image" content="([^"]*)">/g)).toBe(
        `https://design.forspring.ai/share/${slug}.png`,
      )
      expect(get(/<meta name="twitter:card" content="([^"]*)">/g)).toBe('summary_large_image')
      return description
    })
    expect(new Set(texts).size).toBe(14)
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
        // an absolute path is an example app's own address in a sample (the bar's "/", a form's "/kunder"), not a page of the book
        if (/^(https?:|mailto:|\/)/.test(href!)) continue
        // the brand files in one zip, which infra/design-worker/build.sh makes beside the pages (test/design-worker-site.test.ts)
        if (href === BRAND_ZIP) continue
        const [file, hash = ''] = href!.split('#')
        const target = file ? files[`book/${file}`] : text
        expect(target, `${name}: ${href}`).toBeDefined()
        if (hash) expect(ids(target!).has(hash), `${name}: ${href}`).toBe(true)
      }
  })

  test('no title, contents entry or link text starts with a number and a dot', () => {
    for (const [name, text] of Object.entries(files)) {
      expect(text, `${name}: <title>`).not.toMatch(/<title>\s*\d+\./)
      expect(text, `${name}: a heading or contents entry`).not.toMatch(
        /<(h1|strong|a)[^>]*>\s*\d+\.\s/,
      )
      expect(text, `${name}: the side menu`).not.toMatch(/class="menu-link"[^>]*>\s*\d+\./)
    }
  })

  test('no table row is labelled with a lower-case product key', () => {
    for (const [name, text] of Object.entries(files))
      for (const [, cell] of text.matchAll(/<tr><td[^>]*>([^<]*)<\/td>/g))
        expect(m.products, `${name}: row label ${cell}`).not.toContain(cell)
    expect(files['book/02-produkter.html']).toContain('Forspring (kontoen)')
    expect(files['book/02-produkter.html']).toContain('PulseSpring')
  })

  // Proof 7 (N2): the 03 roles table had five columns and at 390 px its values were off-screen and its words cut. Three columns fit
  // a phone's frame with no scroll (the kit's first column takes min(12rem, 33vw) then, D-262), so a table the book writes in its
  // pages has three columns or fewer; the samples (06's table) show the kit's own modes for wider ones.
  test("every table a page writes has three columns or fewer, so it fits a phone's frame", () => {
    for (const p of pages)
      readFileSync(join(bookDir, p), 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (!/^\|/.test(line) || /^\|\s*Ikke\s*\|\s*Men\s*\|/.test(line)) return
          const n = line.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).length
          expect(n, `${p}:${i + 1} has ${n} columns`).toBeLessThanOrEqual(3)
        })
  })

  // Proof 7 (N1): code was cut at its frame's edge with no sign it scrolled. Every code frame is a region a keyboard reaches, with a
  // name of its own on its page, and the book's CSS wraps its lines (so no line is cut in a picture either).
  test('every code frame is a named region a keyboard reaches, and its lines wrap', () => {
    for (const [name, text] of Object.entries(files)) {
      const frames = [...text.matchAll(/<pre class="book-pre"([^>]*)>/g)].map((x) => x[1]!)
      for (const a of frames)
        expect(a, name).toMatch(/ role="region" tabindex="0" aria-label="Kode[^"]*"/)
      const labels = frames.map((a) => /aria-label="([^"]+)"/.exec(a)![1])
      expect(new Set(labels).size, `${name}: two code frames share a name`).toBe(labels.length)
    }
    expect(files['book/12-agenter.html']).toMatch(
      /\.book-pre \{[^}]*white-space: pre-wrap; overflow-wrap: anywhere;/,
    )
  })

  // Book fix 4 (D-282): what a fresh reader found on proof 8.
  test('a page has one name: its title is the h1, the menu entry, the contents card and every pager link', () => {
    for (const p of pages) {
      const slug = p.replace(/\.md$/, '')
      const title = /^title: (.+)$/m.exec(readFileSync(join(bookDir, p), 'utf8'))![1]!
      expect(files[`book/${slug}.html`]).toContain(`<h1>${title}</h1>`)
      expect(files['book/index.html']).toContain(`<a href="${slug}.html"><h2>${title}</h2></a>`)
      // every link to the page inside a nav: the menu, its fold on a phone and the pager
      const navs = Object.values(files).flatMap((t) => t.match(/<nav[\s\S]*?<\/nav>/g) ?? [])
      const names = navs.flatMap((nav) =>
        [
          ...nav.matchAll(
            new RegExp(
              `<a [^>]*href="${slug}\\.html"[^>]*>(?:<span class="menu-text">)?([^<]+)<`,
              'g',
            ),
          ),
        ].map((x) => x[1]!.replace(/^← | →$/g, '')),
      )
      expect(names.length, slug).toBeGreaterThan(pages.length)
      expect(new Set(names), slug).toEqual(new Set([title]))
    }
  })

  test('the build line is the version page 12 tells a reader to install, and no word of ours', () => {
    for (const [name, text] of Object.entries(files))
      expect(text, name).toContain(`<small class="book-build">Kit v${VERSION}<!--build--></small>`)
    expect(files['book/12-agenter.html']).toContain(`github:forspringai/ui#v${VERSION}`)
  })

  test('a code frame has one font, so a later layout cannot make its lines taller and the page grow', () => {
    const css = files['book/12-agenter.html']!
    expect(css).toMatch(/\.book-pre \{[^}]*font: 400 [^;]+ var\(--font-mono\);/)
    expect(css).toMatch(/\.book-pre code \{ font: inherit;/)
  })

  test('the top card starts where the cards of the sections start: one pair of columns and one gap', () => {
    const css = files['book/01-figur.html']!
    const cols = 'grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);'
    expect(css).toContain(`.book-hero-art { ${cols} gap: var(--space-8); }`)
    expect(css).toContain(`.book-pair { ${cols} column-gap: var(--space-8);`)
  })

  test('every sample of the type scale is drawn at the size its name has', () => {
    const rows = [
      ...files['book/04-skrift.html']!.matchAll(
        /<li class="book-typerow"><code>([a-z]+)-([a-z0-9-]+)<\/code>.*?style="font-size:([^;]+);/g,
      ),
    ]
    expect(rows.length).toBeGreaterThan(15)
    for (const [, ladder, step, size] of rows)
      expect(size, `${ladder}-${step}`).toBe(`${m.text[ladder!]![step!]}px`)
  })

  test('a value of two parts stays on one line, and code never breaks at a hyphen', () => {
    expect(files['book/08-sprog.html']).toContain('USD\u00a01,550 og 1\u00a0December 2026')
    expect(files['book/08-sprog.html']).toContain('12.400,00\u00a0kr. og 1.\u00a0december 2026')
    expect(files['book/09-slides.html']).toContain('1920\u00a0×\u00a01080\u00a0px')
    expect(files['book/03-farver.html']).toMatch(/SiteSpring \d,\d\u00a0\/\u00a0\d,\d/)
    expect(files['book/12-agenter.html']).toContain(
      '<span class="book-nowrap">var(--leading-marketing-h1)</span>',
    )
  })

  test('the poster has the whole logo; the figure is alone only where page 01 says', () => {
    const poster = String(SAMPLES.poster!())
    expect(poster).toContain('book-poster-logo')
    expect(poster).not.toContain('mark')
  })

  // On a phone the notes about the smallest page stood between "Kopiér den og byg videre" and the code (the read of 22 Dec).
  test('a whole page to copy stands right after the words that lead to it, before the notes', () => {
    let pages = 0
    for (const name of ['book/09-slides.html', 'book/12-agenter.html'])
      for (const section of files[name]!.split('<section>').slice(1)) {
        if (!section.includes('<code>&lt;!doctype html')) continue
        pages++
        expect(section, name).not.toContain('book-pair')
        const [before, after] = section.split('<pre class="book-pre"')
        expect(before!.trimEnd(), name).toMatch(/<\/(p|ul)>$/)
        if (name.includes('12')) {
          expect(before).toMatch(/Kopiér den og byg videre\./)
          expect(before).not.toContain('<li>')
          expect(after).toContain('<li>')
        }
      }
    expect(pages).toBe(3)
  })

  // At 390 px a line of a list holds about 36 characters of code: a longer command on one line made the page scroll sideways.
  test('a long command in the text breaks between its words, and no word of code is longer than a phone', () => {
    let commands = 0
    for (const [name, text] of Object.entries(files))
      for (const [, attrs, code] of text
        .replace(/<pre[\s\S]*?<\/pre>/g, '')
        .matchAll(/<code([^>]*)>([\s\S]*?)<\/code>/g)) {
        const words = code!.replace(/<[^>]+>/g, '').replace(/&(?:lt|gt|quot);/g, '?')
        if (attrs === ' class="book-command"') commands++
        else if (words.includes(' ') && !words.startsWith('$'))
          expect(words.length, `${name}: ${words}`).toBeLessThanOrEqual(36)
        for (const w of words.split(' ')) expect(w.length, `${name}: ${w}`).toBeLessThanOrEqual(36)
      }
    expect(commands).toBeGreaterThan(5)
  })

  // The pages are public, their source too: no word that only we know (a CSS comment named an old review round).
  test('no page ships a word of our own work: a review round, a ticket, a decision number, a lane', () => {
    for (const [name, text] of Object.entries(files))
      expect(text, name).not.toMatch(
        /\bproof ?\d|\bbook fix\b|\b[NBS]\d\b[,:)]|\btick [a-z0-9]{3}\b|\bD-\d+|\blead-[a-z]+\b/,
      )
  })

  // Page 11 and brand/marketing.md section 2: a list of questions is at most 860 px wide.
  test('the page to copy holds its questions to the width page 11 names', () => {
    const width = /spørgsmål er højst (\d+) px bred/.exec(
      readFileSync(join(bookDir, '11-hjemmesider.md'), 'utf8'),
    )![1]
    expect(MARKETING_CSS).toContain(`max-inline-size: ${width}px; }`)
  })

  test('every sample is drawn, every page has its stylesheets', () => {
    expect(files['book/06-komponenter.html']).toContain('data-sample="button"')
    for (const [name, text] of Object.entries(files)) {
      const up = name === 'book/404.html' ? '/' : '../'
      expect(text).toContain(`href="${up}tokens.css"`)
      expect(text).toContain(`href="${up}components.css"`)
    }
  })
})

// A CSS variable does not work inside @media, so the number is written there: it is one of the kit's breakpoints (page 05).
test('every @media in the CSS the book gives a reader stands at a breakpoint of the kit', () => {
  for (const css of [MARKETING_CSS, SLIDE_CSS]) {
    const widths = [...css.matchAll(/@media \((?:max|min)-width: (\d+)px\)/g)].map((x) =>
      Number(x[1]),
    )
    expect(widths.length).toBeGreaterThan(0)
    for (const w of widths) expect(Object.values(m.breakpoint)).toContain(w)
    expect(css.match(/@media/g)).toHaveLength(widths.length)
  }
})

const URL_OK =
  /^(https?:\/\/)?([a-z0-9-]+\.)*forspring\.ai(\/|$)|^(https?:\/\/)?github\.com\/forspringai(\/|$)/i

describe('names (brand/book/README.md rule 2)', () => {
  test.each(readdirSync(bookDir).filter((f) => f.endsWith('.md') || f.endsWith('.json')))(
    '%s holds no e-mail address and no URL outside forspring.ai and github.com/forspringai',
    (f) => {
      readFileSync(join(bookDir, f), 'utf8')
        .split('\n')
        .forEach((line, i) => {
          expect(line, `${f}:${i + 1} holds an e-mail address`).not.toMatch(
            /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i,
          )
          for (const [u] of line.matchAll(/(https?:\/\/|www\.)[^\s)>`'"]+/gi))
            expect(URL_OK.test(u), `${f}:${i + 1} links to ${u}`).toBe(true)
        })
    },
  )

  // Customer and person names are the D-57 guard's job: its list is the secret UI_NAME_GUARD (not in the repo, not even as
  // hashes), and scripts/name-guard.ts scans every tracked text file, brand/book included.
  test.skipIf(!process.env.UI_NAME_GUARD)(
    'scripts/name-guard.ts finds no name in the tracked files',
    () => {
      const out = spawnSync('node', ['scripts/name-guard.ts'], { cwd: root, encoding: 'utf8' })
      expect(out.stdout, out.stderr).toMatch(/name-guard: clean/)
      expect(out.status).toBe(0)
    },
    60_000,
  )
  if (!process.env.UI_NAME_GUARD)
    console.log(
      'book names: name-guard test skipped (UI_NAME_GUARD is not set here; ui-ci sets it)',
    )
})
