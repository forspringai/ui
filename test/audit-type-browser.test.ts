// The audit's rules on type and colour: the type ladder, the measure, faces, heading colour, the palette per theme.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import type { AuditOptions, AuditResult } from '../src/audit/types.ts'
import {
  all,
  base,
  browser,
  options,
  PRODUCTS,
  root,
  serveAuditPages,
} from './helpers/audit-pages.ts'

serveAuditPages()

// D-99: the palette is per theme. A light-only token colour on a dark page is a finding; each theme's own colours pass.
describe('palette per theme (D-99)', () => {
  const run = async (o: Partial<AuditOptions> = {}) =>
    all(
      await audit(
        options([`${base}/test/fixtures/palette-theme.html`], { widths: [1280], ...o }),
        browser,
      ),
    ).filter((f) => f.rule === 'palette')
  const at = (fs: Awaited<ReturnType<typeof run>>, theme: string) =>
    fs.filter((f) => f.theme === theme).map((f) => `${f.selector.split(' > ').pop()} ${f.value}`)

  test("a light-only token colour is found in dark and not in light; each theme's own colour is found in neither", async () => {
    const fs = await run()
    expect(at(fs, 'dark')).toEqual(['div.swatch.light-only #26700f'])
    expect(at(fs, 'light')).toEqual(['div.swatch.dark-only #3dd06a'])
    expect(
      fs.every(
        (f) =>
          f.severity === 'warning' &&
          /token colour of the (light|dark) theme/.test(f.expected ?? ''),
      ),
    ).toBe(true)
  }, 60_000)

  test('--palette-error makes them errors', async () => {
    const fs = await run({ paletteError: true })
    expect(fs).toHaveLength(2)
    expect(fs.every((f) => f.severity === 'error')).toBe(true)
  }, 60_000)
})

// D-208: six roles whose type step is certain sit on it (review severity; the sizes are read from the tokens).
describe('ladder-role (D-208)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'ladder-role')

  test('an h1 at 18, an h2 at 18, an h3 at 21, a .tag at 14, a .hint at 15 and a footer p at 14 are six review findings, each naming its numbers and the token', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ladder-role-red.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'review',
        'h1#title',
        '<h1> "Reports" is 18 px; a page title is the content h1 step, 30 to 40 px (--text-content-h1-min to --text-content-h1)',
      ],
      [
        'review',
        'h2#section',
        '<h2> "Spring vil opdatere appen" is 18 px; a page section heading is the content h2 step, 21 px (--text-content-h2)',
      ],
      [
        'review',
        'h3#block',
        '<h3> "Navn" is 21 px; a block heading is the content h3 step, 18 px (--text-content-h3)',
      ],
      [
        'review',
        'span#tag',
        '.tag "Ny" is 14 px; a tag is the chrome label or meta step, 11 or 12 px',
      ],
      [
        'review',
        'p#hint',
        '.hint "Brug det fulde navn." is 15 px; a hint is the chrome title step, 13 px (--text-chrome-title)',
      ],
      [
        'review',
        'p#legal',
        '<footer> text is 14 px; footer text is the chrome meta step, 12 px (--text-chrome-meta)',
      ],
    ])
    expect(r.ok).toBe(true)
  }, 60_000)

  test('each role on its step, an .approval-title h2 at 18, a th at 12 and a td at 15 give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ladder-role-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)

  test("the seven product demos, buttons.html and every demo page give no ladder-role finding; shadcn's Reports h1 at 18 is the one finding under --rich-app", async () => {
    const pages = readdirSync(join(root, 'dist/demo/pages'))
      .filter((p) => p.endsWith('.html'))
      .map((p) => `${base}/dist/demo/pages/${p}`)
    const kit = await audit(
      options(
        [
          ...PRODUCTS.map((p) => `${base}/dist/demo/?product=${p}`),
          `${base}/dist/demo/buttons.html`,
          ...pages,
        ],
        { widths: [380, 1280], themes: ['light'] },
      ),
      browser,
    )
    expect(found(kit).map((f) => `@${f.width} ${f.selector}: ${f.value}`)).toEqual([])
    const shadcn = await audit(
      options([`${base}/test/fixtures/shadcn.html`], {
        richApp: true,
        product: 'dataspring',
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(shadcn).map((f) => f.value)).toEqual([
      '<h1> "Reports" is 18 px; a page title is the content h1 step, 30 to 40 px (--text-content-h1-min to --text-content-h1)',
    ])
  }, 600_000)

  test('under --marketing only the h1 is read, against 48 to 72 px', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/marketing.html`], {
        marketing: true,
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)

  test('under --marketing and under --profile site an h1 at 36 is one finding against 48 to 72; the h2 at 18 is not read', async () => {
    for (const o of [{ marketing: true }, { profile: 'site' as const }]) {
      const r = await audit(
        options([`${base}/test/fixtures/ladder-role-marketing-red.html`], {
          ...o,
          widths: [1280],
          themes: ['light'],
        }),
        browser,
      )
      expect(found(r).map((f) => [f.severity, f.selector, f.value])).toEqual([
        [
          'review',
          'h1#hero',
          '<h1> "Sites that ship" is 36 px; a marketing page title is the marketing h1 step, 48 to 72 px (--text-marketing-h1-min to --text-marketing-h1)',
        ],
      ])
    }
  }, 60_000)
})

// D-134 (Peter's UI terms, pick 1): a block of running text sets at most about 80 characters a line. Measured on the rendered
// lines (one Range rect per character), so it holds whatever the font, the size or the column.
describe('measure (D-134)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'measure')

  test('a paragraph, a list item, a description and a quote over 80 characters a line, and the paragraph in a region frame, are reported at 1280; a single long line, short text, code, a table cell, a label, a flex row, a nav and hidden text are not; nothing at 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/measure.html`], { widths: [1280, 380], themes: ['light'] }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => [x.width, x.severity, x.selector, x.value])).toEqual([
      [
        1280,
        'error',
        'p#wide',
        `154 characters on the longest line (2 lines, 15px text, 1000px wide): "Every order you take at the counter or o…"`,
      ],
      [
        1280,
        'error',
        'li#wide-li',
        `143 characters on the longest line (2 lines, 15px text, 960px wide): "When a customer asks for a cake with a m…"`,
      ],
      [
        1280,
        'error',
        'dd#wide-dd',
        `144 characters on the longest line (2 lines, 15px text, 960px wide): "A wedding cake or an order over two thou…"`,
      ],
      [
        1280,
        'error',
        'blockquote#wide-quote',
        `138 characters on the longest line (2 lines, 15px text, 920px wide): "We started taking orders on the site in…"`,
      ],
      [
        1280,
        'error',
        'iframe#region > p#frame-wide',
        `138 characters on the longest line (2 lines, 15px text, 968px wide): "An app drawn in a region frame sets its…"`,
      ],
    ])
    expect(f[0]!.expected).toBe(
      'at most 80 characters a line: put the text in .prose, or limit its width to var(--layout-measure)',
    )
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/measure.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBe(5)
    expect(new Set(found(r).map((x) => x.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test("the same page on ui's components.css (a paragraph at the measure with no class, the rest in .prose) gives nothing, at 1280 and 380, light and dark", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/measure-green.html`], { widths: [1280, 380] }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// face-by-role (D-160): each face has one job. Archivo Condensed is for headings at 700 to 900, never running text; Space Mono is for code
// and quoted identifiers, and the marketing eyebrow.
describe('face-by-role (D-160)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'face-by-role')
  const red = () => `${base}/test/fixtures/face-by-role-red.html`
  const green = () => `${base}/test/fixtures/face-by-role-green.html`

  test('a paragraph and a button in Condensed, a heading in Condensed at 400, a label and a paragraph in Mono, and an eyebrow that is not upper case at 13 px are findings', async () => {
    const r = await audit(options([red()], { widths: [1280], themes: ['light'] }), browser)
    const byId = Object.fromEntries(found(r).map((f) => [f.selector.split(' > ').pop()!, f.value]))
    expect(Object.keys(byId).sort()).toEqual([
      'button#btn',
      'h2#thin',
      'label#lbl',
      'p#eyebrow-bad',
      'p#mono-para',
      'p#para',
      'td#mono-cell',
    ])
    expect(byId['p#para']).toContain('p uses Archivo Condensed (display only')
    expect(byId['label#lbl']).toContain('label uses Space Mono (code and identifiers only)')
  }, 60_000)

  test('an h1 at 900 and a long heading at 700 in Condensed, code, kbd, pre and [data-mono] in Mono, the upper case 13 px eyebrow, and Archivo text and labels give nothing, light and dark', async () => {
    const r = await audit(
      options([green()], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// D-207: heading-colour, site profile, review severity
describe('heading-colour (D-207)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const site = {
    widths: [1280],
    themes: ['light' as const, 'dark' as const],
    profile: 'site' as const,
  }

  test('red: muted, body, no role and a muted heading in a card are four findings; --primary and the dark section are not', async () => {
    const r = await audit(options([fx('heading-colour-red')], site), browser)
    const f = of(r, 'heading-colour').filter((x) => x.theme === 'light')
    expect(f.map((x) => x.selector).sort()).toEqual(
      ['h2#muted', 'h3#body', 'h4#norole', 'h4#incard'].sort(),
    )
    expect(f.every((x) => x.severity === 'review')).toBe(true)
    expect(f.find((x) => x.selector.endsWith('#muted'))!.value).toBe(
      '<h2> "Det får I" is muted-foreground; a heading is --foreground (brand/README.md: hierarchy by size and weight, not colour)',
    )
    expect(f.find((x) => x.selector.endsWith('#norole'))!.value).toMatch(
      /is rgb\(120, 40, 40\) \(no role\)/,
    )
    expect(f[0]!.expected).toBe(
      'color: var(--foreground) (inherit it: the kit sets no heading colour)',
    )
  }, 60_000)

  test('oklch tokens, undefined roles and a transparent heading: muted found, norole not renamed, gradient left to gradient-text', async () => {
    const r = await audit(options([fx('heading-colour-oklch-red')], site), browser)
    const f = of(r, 'heading-colour').filter((x) => x.theme === 'light')
    expect(f.map((x) => x.selector).sort()).toEqual(['h2#muted', 'h3#norole'])
    expect(f.find((x) => x.selector.endsWith('#muted'))!.value).toMatch(/is muted-foreground;/)
    expect(f.find((x) => x.selector.endsWith('#norole'))!.value).toMatch(/\(no role\)/)
  }, 60_000)

  test('green: plain headings, a dark section heading and a heading inside a link give nothing', async () => {
    const r = await audit(options([fx('heading-colour-green')], site), browser)
    expect(of(r, 'heading-colour')).toEqual([])
  }, 60_000)

  test('the kit demo and the marketing fixture give no heading-colour under the site profile', async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, fx('marketing')], { ...site, widths: [1280, 380] }),
      browser,
    )
    expect(of(r, 'heading-colour').map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// one-h1 (D-168): exactly one visible h1 per page document; a hidden one, one in an [data-ui-audit-specimen] and a frame's own do not count (role=presentation does not).
describe('one-h1 (D-168)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('a page with no h1 is an error that says so (a hidden h1 and an audit specimen do not count)', async () => {
    const r = await audit(options([fx('one-h1-none')], desk), browser)
    const f = of(r, 'one-h1')
    expect(f).toHaveLength(1)
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toBe('the page has no h1; a page has exactly one')
  }, 60_000)

  test('two visible h1 are one error naming the count and the first two; the hidden third is not counted', async () => {
    const r = await audit(options([fx('one-h1-two')], desk), browser)
    const f = of(r, 'one-h1')
    expect(f).toHaveLength(1)
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(
      /^the page has 2 h1 elements, the first two "Holm Snedkeri" \(h1#first\) and "Vinterpriser" \(h1#second\)/,
    )
  }, 60_000)

  test('a fragment (no main landmark) with no h1 has no finding', async () => {
    const r = await audit(options([fx('one-h1-fragment')], desk), browser)
    expect(of(r, 'one-h1')).toEqual([])
  }, 60_000)

  test('one visible h1, with a hidden one, an audit specimen and a region frame with none, has no finding', async () => {
    const r = await audit(
      options([fx('one-h1-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'one-h1')).toEqual([])
  }, 60_000)
})
