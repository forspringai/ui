// The audit's rules for a marketing page and the site profile.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import type { AuditResult } from '../src/audit/types.ts'
import { all, api, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

describe('the marketing ladder', () => {
  const url = () => `${base}/test/fixtures/marketing.html`

  test('a page on the marketing ladder passes with --marketing, fluid steps between their tokens', async () => {
    const r = await audit(options([url()], { marketing: true, product: 'sitespring' }), browser)
    expect(r.pages).toHaveLength(4)
    expect(all(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 120_000)

  test('without it, the same page fails on every marketing size off the other two ladders', async () => {
    const r = await audit(options([url()], { product: 'sitespring' }), browser)
    expect(r.ok).toBe(false)
    const sizes = all(r).filter((f) => f.rule === 'font-size')
    expect(sizes.every((f) => f.severity === 'error')).toBe(true)
    // At 1280: the hero at 5vw is 64 px, the h2 at 2.6vw 33.28 px; at 380 they sit at their minimums.
    const at = (width: number) =>
      [
        ...new Set(sizes.filter((f) => f.width === width).map((f) => `${f.selector} ${f.value}`)),
      ].sort()
    expect(at(1280)).toEqual([
      'main#main > h1.hero 64px',
      'main#main > h2.section 33.28px',
      'main#main > h3.feature 24px',
      'main#main > p.lede 20px',
    ])
    expect(at(380)).toEqual([
      'main#main > h1.hero 48px',
      'main#main > h3.feature 24px',
      'main#main > p.lede 20px',
    ])
  }, 120_000)
})

// D-163: five rules the rule catalogue of Impeccable inspired (see NOTICE), written in this engine. Always errors, with or without
// --basics-error; each has a red page and a green twin in test/fixtures/.
describe('oversized-h1, gradient-text, bounce-easing, tight-leading, skipped-heading (D-163)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }
  const both = { widths: [1280, 380], themes: ['light' as const, 'dark' as const] }

  test('oversized-h1: a 96 px h1 of 95 characters is an error naming its size, length and share of the screen', async () => {
    const r = await audit(options([fx('oversized-h1')], desk), browser)
    const f = of(r, 'oversized-h1')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual(['error h1#title'])
    expect(f[0]!.value).toMatch(
      /^h1 is 96px, 9\d characters and fills (4[6-9]|[5-9]\d)% of the screen \(above the marketing ladder's 72px; taller than 45% of the screen; over 90 characters at 40px or more\)$/,
    )
    expect(f[0]!.expected).toBe(
      'shorten it or set it on the marketing ladder (--text-marketing-h1)',
    )
    expect(r.ok).toBe(false)
  }, 60_000)

  test('oversized-h1: a short h1 at the marketing ladder, and a long h2, give nothing, at 1280 and 380, light and dark', async () => {
    const r = await audit(options([fx('oversized-h1-green')], both), browser)
    expect(of(r, 'oversized-h1')).toEqual([])
  }, 60_000)

  test('gradient-text: a clipped linear and a clipped radial gradient with a transparent fill are errors, once each', async () => {
    const r = await audit(options([fx('gradient-text')], desk), browser)
    const f = of(r, 'gradient-text')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error span#word',
      'error p#wordmark',
    ])
    expect(f[1]!.value).toContain(
      'paints its text with a gradient (background-clip: text over linear-gradient)',
    )
    expect(f[1]!.expected).toBe('use a solid colour (--foreground or a role)')
  }, 60_000)

  test('gradient-text: solid text, a gradient behind it, and a clip with a solid fill give nothing', async () => {
    const r = await audit(options([fx('gradient-text-green')], both), browser)
    expect(of(r, 'gradient-text')).toEqual([])
  }, 60_000)

  test('bounce-easing: an overshooting transition, an undershooting animation and a linear() curve are errors naming the curve', async () => {
    const r = await audit(options([fx('bounce-easing')], desk), browser)
    const f = of(r, 'bounce-easing')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector).sort()).toEqual(['div#card', 'p#pop', 'p#spring'])
    const at = (sel: string) => f.find((x) => x.selector.endsWith(sel))!
    expect(at('#card').value).toBe(
      'easing overshoots (cubic-bezier(0.34, 1.6, 0.5, 1)) on transition transform',
    )
    expect(at('#pop').value).toBe(
      'easing overshoots (cubic-bezier(0.3, -0.4, 0.6, 1)) on animation pop',
    )
    expect(at('#spring').value).toMatch(
      /^easing overshoots \(linear\(.*1\.2.*\)\) on transition opacity$/,
    )
    expect(at('#card').expected).toBe("use the kit's --motion-ease-out")
  }, 60_000)

  test('bounce-easing: the kit ease-out, a plain ease, a rotating spinner on a bouncy curve and a curve with no duration give nothing', async () => {
    const r = await audit(options([fx('bounce-easing-green')], both), browser)
    expect(of(r, 'bounce-easing')).toEqual([])
  }, 60_000)

  test('tight-leading: a paragraph and a list item at 1.25 and a cell at 1.2 are errors naming the ratio and the lines', async () => {
    const r = await audit(
      options([fx('tight-leading')], { widths: [380], themes: ['light'] }),
      browser,
    )
    const f = of(r, 'tight-leading')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error p#tight',
      'error li#tight-li',
      'error td#tight-td',
    ])
    expect(f[0]!.value).toMatch(
      /^line-height 1\.25x on running text \(\d+(\.\d+)?px over \d+(\.\d+)?px, \d+ lines\)$/,
    )
    expect(f[2]!.value).toMatch(/^line-height 1\.2x /)
    expect(f[0]!.expected).toBe('use --leading-content-body (1.55) or at least 1.3')
  }, 60_000)

  test('tight-leading: the kit leading, exactly 1.3, one tight line and a tight big heading give nothing', async () => {
    const r = await audit(
      options([fx('tight-leading-green')], { widths: [380, 1280], themes: ['light'] }),
      browser,
    )
    expect(of(r, 'tight-leading')).toEqual([])
  }, 60_000)

  test('skipped-heading: a first heading at h3, an h2 then h4 and an h3 then h6 are reported once each with both texts; hidden headings are not read', async () => {
    const r = await audit(options([fx('skipped-heading')], desk), browser)
    const f = of(r, 'skipped-heading')
    expect(f.map((x) => `${x.severity} ${x.value}`)).toEqual([
      'error the first heading is h3 "Lead in"',
      'error h4 "Examples of the words" follows h2 "Voice and words": h3 is skipped',
      'error h6 "A footnote title" follows h3 "A sub-part": h4 is skipped',
    ])
    expect(f[1]!.expected).toBe('go down one level at a time (h2, then h3)')
  }, 60_000)

  test('skipped-heading: one level at a time, a way back up and hidden headings give nothing', async () => {
    const r = await audit(options([fx('skipped-heading-green')], both), browser)
    expect(of(r, 'skipped-heading')).toEqual([])
  }, 60_000)

  test("the five are errors without --basics-error (no flag needed), and ui's demo gives none of them at 380 and 1280, light and dark", async () => {
    const rules = [
      'oversized-h1',
      'gradient-text',
      'bounce-easing',
      'tight-leading',
      'skipped-heading',
    ]
    const r = await audit(options([`${base}/dist/demo/index.html`], both), browser)
    expect(
      all(r)
        .filter((f) => rules.includes(f.rule))
        .map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// D-164: the site profile (--profile site): two more rules for a marketing site on SiteSpring, not for the kit's own screens.
describe('icon-tile-stack and kicker-above-heading, the site profile (D-164)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const site = { widths: [1280], themes: ['light' as const], profile: 'site' as const }

  test('icon-tile-stack: three cards with a tile above the heading are one error; two cards and the kit .product-mark are not', async () => {
    const r = await audit(options([fx('icon-tile-stack')], site), browser)
    const f = of(r, 'icon-tile-stack')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual(['error div#three > div.card'])
    expect(f[0]!.value).toMatch(/^3 cards put an icon tile above the heading \(/)
    expect(f[0]!.expected).toBe('put the icon beside the heading or drop it')
  }, 60_000)

  test('icon-tile-stack: the icon beside the heading, one tile, a bare icon and a round avatar give nothing', async () => {
    const r = await audit(
      options([fx('icon-tile-stack-green')], { ...site, widths: [1280, 380] }),
      browser,
    )
    expect(of(r, 'icon-tile-stack')).toEqual([])
  }, 60_000)

  test('kicker-above-heading: a small tracked label over the heading of three sections is one error naming the count', async () => {
    const r = await audit(options([fx('kicker-above-heading')], site), browser)
    const f = of(r, 'kicker-above-heading')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual(['error span#k1'])
    expect(f[0]!.value).toMatch(/^a small label sits above the heading in 3 sections \(/)
    expect(f[0]!.expected).toBe('let the heading carry it')
  }, 60_000)

  test('kicker-above-heading: one hero eyebrow, a kit notice label, plain paragraphs and a label beside its heading give nothing', async () => {
    const r = await audit(
      options([fx('kicker-above-heading-green')], { ...site, widths: [1280, 380] }),
      browser,
    )
    expect(of(r, 'kicker-above-heading')).toEqual([])
  }, 60_000)

  test('both are off in the default profile (app): the same red pages give no finding', async () => {
    const r = await audit(
      options([fx('icon-tile-stack'), fx('kicker-above-heading')], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(of(r, 'icon-tile-stack')).toEqual([])
    expect(of(r, 'kicker-above-heading')).toEqual([])
  }, 60_000)

  test("ui's demo has no icon-tile-stack or kicker-above-heading under the site profile, except what this test names", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`], {
        ...site,
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'icon-tile-stack' || f.rule === 'kicker-above-heading')
        .map((f) => `${f.width} ${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// D-177: page-head (site profile): description, canonical, og:url, og:image (absolute, not an SVG, at least 1200 wide at 1.91:1).
describe('page-head, the site profile (D-177)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'page-head')
  const site = { widths: [1280], themes: ['light' as const], profile: 'site' as const }

  test('page-head: a description over 160, a canonical ending .html, an og:url that is not the canonical and an og:image of 800 x 400 are one error each', async () => {
    const r = await audit(options([fx('page-head-red')], site), browser)
    expect(of(r).map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error head > meta[name=description]',
      'error head > link[rel=canonical]',
      'error head > meta[property="og:url"]',
      'error head > meta[property="og:image"]',
    ])
    expect(of(r).map((x) => x.value.replaceAll(base, ''))).toEqual([
      expect.stringMatching(/^the meta description is 2\d\d characters$/),
      'the canonical path /test/fixtures/page-head-red.html has .html or index in it',
      'og:url /bakeriet-nordlys is not the canonical /test/fixtures/page-head-red.html',
      'og:image /test/fixtures/og-800x400.png is 800 x 400 px',
    ])
  }, 60_000)

  test('page-head: the complete head gives nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([fx('page-head-green')], { ...site, widths: [1280, 380] }),
      browser,
    )
    expect(of(r)).toEqual([])
  }, 60_000)

  test('page-head: a 2400 x 1260 og:image is a correct 2x card, and one on an allowed other origin is measured', async () => {
    const r = await audit(options([fx('page-head-2x')], site), browser)
    expect(of(r)).toEqual([])
    const c = await audit(options([fx('page-head-cdn')], { ...site, allowOrigins: [api] }), browser)
    expect(of(c)).toEqual([])
  }, 60_000)

  test('page-head: a relative og:url and a relative og:image are one error each', async () => {
    const r = await audit(options([fx('page-head-relative')], site), browser)
    expect(of(r).map((x) => `${x.severity} ${x.selector}: ${x.value}`)).toEqual([
      'error head > meta[property="og:url"]: og:url /bakeriet-nordlys must be an absolute URL',
      'error head > meta[property="og:image"]: og:image /test/fixtures/og-1200x630.svg must be an absolute URL',
    ])
  }, 60_000)

  test('page-head: off in the default profile (app): the red page gives no finding', async () => {
    const r = await audit(
      options([fx('page-head-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r)).toEqual([])
  }, 60_000)

  // The kit's demo and brand pages are specimens, not marketing pages: they carry no description, canonical or og tags, so the site
  // profile names all four on each. Listed here as the known false alarms (D-177); a product's own site must not have them.
  test("page-head: ui's demo and brand pages under the site profile give exactly the four missing-tag findings each, which this test names", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/brand/index.html`,
          `${base}/dist/demo/brand/one-page.html`,
        ],
        site,
      ),
      browser,
    )
    const missing = [
      'head > meta[name=description]: the page has no meta description',
      'head > link[rel=canonical]: the page has no canonical link',
      'head > meta[property="og:url"]: the page has no og:url',
      'head > meta[property="og:image"]: the page has no og:image',
    ]
    expect(of(r).map((f) => `${f.selector}: ${f.value}`)).toEqual([
      ...missing,
      ...missing,
      ...missing,
    ])
  }, 120_000)
})

// D-180: asset-format, the site profile: fonts swap, images are svg, webp or avif at display size
describe('asset-format, the site profile (D-180)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const site = { widths: [1280], themes: ['light' as const], profile: 'site' as const }

  test('D-180 red: a font with no display, a png and an oversized webp are three errors naming the file and sizes', async () => {
    const r = await audit(options([fx('asset-format')], site), browser)
    const f = of(r, 'asset-format')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error @font-face "Acme Sans normal normal"',
      'error img#photo',
      'error img#banner',
    ])
    expect(f[0]!.value).toMatch(/font-display "auto"/)
    expect(f[1]!.value).toMatch(/is a png file \(40px wide, drawn 40px\)/)
    expect(f[2]!.value).toMatch(
      /is 600px wide and drawn 120px: more than the 2x a screen shows \(240px\)/,
    )
    expect(f[2]!.expected).toMatch(/^a file at most 240px wide/)
  }, 60_000)

  test('D-180 red: a jpg path the server sends as jpeg is an error', async () => {
    const r = await audit(options([fx('asset-format-cdn')], site), browser)
    expect(of(r, 'asset-format').map((x) => x.selector)).toEqual(['img#plain'])
  }, 60_000)

  test('D-180 green: swap and optional fonts, a webp at 2x, an svg and an img not drawn give nothing', async () => {
    const r = await audit(
      options([fx('asset-format-green')], { ...site, widths: [1280, 380] }),
      browser,
    )
    expect(of(r, 'asset-format')).toEqual([])
  }, 60_000)

  test('D-180: off in the default profile (app)', async () => {
    const r = await audit(
      options([fx('asset-format')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r, 'asset-format')).toEqual([])
  }, 60_000)

  test("D-180: ui's demo and brand guide have no asset-format finding under the site profile", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/brand/index.html`,
          `${base}/dist/demo/brand/one-page.html`,
          `${base}/dist/demo/buttons.html`,
        ],
        { ...site, widths: [1280, 380], themes: ['light'] },
      ),
      browser,
    )
    expect(of(r, 'asset-format').map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// D-203: one-cta, the site profile
describe('one-cta (D-203)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const site = {
    widths: [1280, 380],
    themes: ['light' as const],
    profile: 'site' as const,
    product: 'sitespring' as const,
  }

  test('three distinct calls to action are one error on the first, naming each', async () => {
    const r = await audit(options([fx('one-cta-red')], site), browser)
    const f = of(r, 'one-cta')
    expect(f.filter((x) => x.width === 1280)).toHaveLength(1)
    expect(f.filter((x) => x.width === 380)).toHaveLength(1)
    expect(f).toHaveLength(2)
    expect(f.every((x) => x.severity === 'error')).toBe(true)
    expect(f[0]!.value).toBe(
      '3 calls to action on the page: "Book et møde" (/kontakt) x2, "Book en demo" (/kontakt), "Book et møde" (/demo): one call to action, the same words and destination wherever it appears',
    )
    expect(f[0]!.expected).toBe('one primary-filled action, said the same way')
  }, 60_000)

  test('the same call to action three times, a ghost link, a form submit and the sign-in give nothing', async () => {
    const r = await audit(options([fx('one-cta-green')], site), browser)
    expect(of(r, 'one-cta')).toEqual([])
  }, 60_000)

  test('a --primary in oklch() still counts: two keys are one error', async () => {
    const r = await audit(options([fx('one-cta-oklch')], site), browser)
    expect(of(r, 'one-cta')).toHaveLength(2)
  }, 60_000)

  test('a primary action in a dialog or a cookie banner is not a second call to action', async () => {
    const r = await audit(options([fx('one-cta-dialog')], site), browser)
    expect(of(r, 'one-cta')).toEqual([])
  }, 60_000)

  test('the red page gives nothing under the app profile', async () => {
    const r = await audit(
      options([fx('one-cta-red')], { widths: [1280], themes: ['light'], product: 'sitespring' }),
      browser,
    )
    expect(of(r, 'one-cta')).toEqual([])
  }, 60_000)
})

describe('head-unique (D-204)', () => {
  const fx = (name: string) => `${base}/test/fixtures/head-unique/${name}.html`
  const site = { widths: [1280], themes: ['light' as const], profile: 'site' as const }
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'head-unique')

  test('a, b, c: b repeats a description, c repeats a share image', async () => {
    const r = await audit(options([fx('a'), fx('b'), fx('c')], site), browser)
    const f = of(r)
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error meta[name="description"]',
      'error meta[property="og:image"]',
    ])
    expect(f[0]!.value).toBe(
      'description is the same as on /test/fixtures/head-unique/a.html: "We build websites for small firms."',
    )
    expect(f[1]!.value).toMatch(
      /^share image is the same as on \/test\/fixtures\/head-unique\/b\.html: /,
    )
    expect(f[1]!.expected).toBe('each page its own 1200 x 630 share image')
  }, 90_000)

  test('a and d share nothing', async () => {
    const r = await audit(options([fx('a'), fx('d')], site), browser)
    expect(of(r)).toEqual([])
  }, 60_000)

  test('a and e are one page under two addresses (same canonical): nothing', async () => {
    const r = await audit(options([fx('a'), fx('e')], site), browser)
    expect(of(r)).toEqual([])
  }, 60_000)

  test('f and g list each other as hreflang alternates: one share image is fine, a third page on it is not', async () => {
    const two = await audit(options([fx('f'), fx('g')], site), browser)
    expect(of(two)).toEqual([])
    const three = await audit(options([fx('f'), fx('g'), fx('a')], site), browser)
    expect(of(three)).toEqual([])
    const same = await audit(options([fx('f'), fx('g'), fx('c')], site), browser)
    expect(of(same)).toEqual([])
  }, 90_000)

  test('the app profile does not run it', async () => {
    const r = await audit(
      options([fx('a'), fx('b')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r)).toEqual([])
  }, 60_000)

  test('a single page gives nothing', async () => {
    const r = await audit(options([fx('a')], site), browser)
    expect(of(r)).toEqual([])
  }, 60_000)
})

// D-218: the marketing roles' face, weight, case and colour (--marketing only)
describe('marketing-type (D-218)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'marketing-type')
  const one = { widths: [1280], themes: ['light' as const], marketing: true }

  test('the red page gives one error per fault', async () => {
    const r = await audit(options([fx('marketing-type-red')], one), browser)
    const f = of(r)
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error p#e-face',
      'error h1#h1',
      'error p#e-colour',
      'error h2#h2',
    ])
    expect(f[1]!.value).toMatch(
      /^<h1> "Byg jeres app" is Archivo 500; a marketing h1 is the display face, Archivo Condensed 900/,
    )
    expect(f[0]!.value).toMatch(/^\.eyebrow "SiteSpring" is Archivo;/)
  }, 60_000)

  test('the green page and the marketing fixture give nothing', async () => {
    const r = await audit(options([fx('marketing-type-green'), fx('marketing')], one), browser)
    expect(of(r)).toEqual([])
  }, 60_000)

  test('without --marketing the red page gives nothing', async () => {
    const r = await audit(
      options([fx('marketing-type-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r)).toEqual([])
  }, 60_000)
})

// D-167: three marketing rules in the site profile (the browser tests run on ralph, not on the box that wrote them)
describe('section-rhythm, section-grounds and one-dark-surface, the site profile (D-167)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const site = { widths: [1280], themes: ['light' as const], profile: 'site' as const }

  test('section-rhythm: 52px above and 24px below are two errors; the hero, a tight band and a short strip are not judged', async () => {
    const r = await audit(options([fx('section-rhythm')], site), browser)
    const f = of(r, 'section-rhythm')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error section#prices',
      'error section#contact',
    ])
    expect(f[0]!.value).toBe(
      'section "Prices" has 52px top padding; sections take 64px (--space-16), 40px on a phone',
    )
    expect(f[1]!.value).toBe(
      'section "Contact" has 24px bottom padding; sections take 64px (--space-16), 40px on a phone',
    )
  }, 60_000)

  test('section-rhythm: on a phone the 40px and 24px side padding hold, and a section that is 64px there is the finding', async () => {
    const green = await audit(
      options([fx('section-rhythm-green')], { ...site, widths: [1280, 380] }),
      browser,
    )
    expect(of(green, 'section-rhythm')).toEqual([])
    const red = await audit(options([fx('section-rhythm')], { ...site, widths: [380] }), browser)
    expect(of(red, 'section-rhythm').map((x) => x.selector)).toEqual([
      'section#prices',
      'section#contact',
    ])
    expect(of(red, 'section-rhythm')[0]!.value).toBe(
      'section "Prices" has 52px top padding; sections take 64px (--space-16), 40px on a phone',
    )
  }, 60_000)

  test('section-grounds: two muted sections in a row are one error naming both', async () => {
    const r = await audit(options([fx('section-grounds')], site), browser)
    const f = of(r, 'section-grounds')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual(['error section#contact'])
    expect(f[0]!.value).toBe(
      'sections "Prices" and "Contact" are both on the muted ground; alternate background and muted',
    )
  }, 60_000)

  test('section-grounds: alternating grounds, and a gradient between two muted ones, give nothing', async () => {
    const r = await audit(options([fx('section-grounds-green')], site), browser)
    expect(of(r, 'section-grounds')).toEqual([])
  }, 60_000)

  test('one-dark-surface: three dark sections on a light page are one error naming the extra two', async () => {
    const r = await audit(options([fx('one-dark-surface')], site), browser)
    const f = of(r, 'one-dark-surface')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual(['error section#c'])
    expect(f[0]!.value).toMatch(
      /^3 sections are dark on a light page \(the extra: "Contact", "Visit"\); at most one dark surface$/,
    )
  }, 60_000)

  test('one-dark-surface: one dark section, and a dark footer outside main, give nothing', async () => {
    const r = await audit(options([fx('one-dark-surface-green')], site), browser)
    expect(of(r, 'one-dark-surface')).toEqual([])
  }, 60_000)

  test('all three are off in the default profile (app): the same red pages give no finding', async () => {
    const r = await audit(
      options([fx('section-rhythm'), fx('section-grounds'), fx('one-dark-surface')], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    for (const rule of ['section-rhythm', 'section-grounds', 'one-dark-surface'])
      expect(of(r, rule)).toEqual([])
  }, 60_000)
})
