// The design audit over whole pages: signed-in and refusal pages, the brand guide, the app recipe and the design book.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { customerTheme } from '../dist/theme.js'
import { audit } from '../src/audit/audit.ts'
import type { AuditOptions } from '../src/audit/types.ts'
import {
  all,
  base,
  browser,
  options,
  root,
  SESSION,
  serveAuditPages,
  TYPES,
} from './helpers/audit-pages.ts'

serveAuditPages()

describe('contrast: edge-cue background images (D-214)', () => {
  test('D-214: no-repeat images narrower than the box are measured on the colour; a full-size or repeating image stays for review', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/contrast-edge-shadow.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    const review = all(r).filter((f) => f.rule === 'contrast' && f.value === 'background-image')
    expect(review.map((f) => f.selector).sort()).toEqual([
      'div#band',
      'div#full',
      'div#pattern',
      'div#photo',
    ])
  }, 60_000)
})

describe('signed-in and refusal pages', () => {
  const one = { widths: [1280], themes: ['light' as const] }

  test("--cookie-env's session reaches the page and its stylesheets and fonts; without it the page is a 401", async () => {
    const ok = await audit(
      options([`${base}/private/dist/demo/`], { ...one, cookie: SESSION }),
      browser,
    )
    expect(all(ok).filter((f) => f.severity !== 'review')).toEqual([])
    const without = await audit(options([`${base}/private/dist/demo/`], one), browser)
    expect(all(without).map((f) => [f.rule, f.value])).toEqual([['page-load', 'HTTP 401']])
  }, 60_000)

  test('a 403 fails unless --allow-status names it', async () => {
    const r = await audit(options([`${base}/status/403/dist/demo/`], one), browser)
    expect(all(r).map((f) => [f.rule, f.value])).toEqual([['page-load', 'HTTP 403']])
    const allowed = await audit(
      options([`${base}/status/403/dist/demo/`], { ...one, allowStatus: [403] }),
      browser,
    )
    expect(allowed.ok).toBe(true)
  }, 60_000)
})

// D-124: the brand guide is a public brand page (the marketing ladder) that shows light and dark panels side by side and every
// product's colour; it passes the audit with nothing but review notes (a grid's last row).
describe('the brand guide', () => {
  test('passes as a marketing page at 1280 and 380 px, light and dark', async () => {
    const r = await audit(options([`${base}/dist/demo/brand/`], { marketing: true }), browser)
    expect(r.pages).toHaveLength(4)
    expect(all(r).filter((f) => f.severity !== 'review')).toEqual([])
    expect(r.ok).toBe(true)
  }, 180_000)
})

// D-263, D-264: the page docs/recipe-app.md builds (test/fixtures/recipe-app.html, written by test/recipe-app.test.ts from the
// recipe's own files), audited as the recipe tells an app: the rich-app checks, basics as errors, the theme given with --theme, light
// and dark. The page is served the way the host serves an app: the CSP `base-uri 'none'` (a <base> tag is void), every unknown path
// answers the page (a single-page app's fallback), and the build's files from the root (/assets/ is the app's public/, /dist/ and
// /fonts/ are the kit's files as the bundle carries them). Its layer order is a real Tailwind build's (Tailwind's four layers first).
// D-264 fixed the kit faults D-263 recorded here; the page has no finding at all.
describe('the app recipe (7jj)', () => {
  const APP_DIR = join(root, 'test/fixtures/recipe-app')
  const PAGE = readFileSync(join(root, 'test/fixtures/recipe-app.html'), 'utf8')
  // The recipe as D-263 had it, the red case of the nested route: a <base href="/"> and a logo path relative to it.
  const OLD_PAGE = PAGE.replace('<title>', '<base href="/">\n<title>').replace(
    'src="/assets/acme-orders.svg"',
    'src="assets/acme-orders.svg"',
  )
  const themeCss = customerTheme(
    JSON.parse(readFileSync(join(APP_DIR, 'src/theme.json'), 'utf8')) as Record<string, unknown>,
    { product: 'appspring' },
  ).css
  let appServer: Server
  let app: string

  beforeAll(async () => {
    appServer = createServer((req, res) => {
      const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
      const from = path.startsWith('/assets/')
        ? join(APP_DIR, 'public')
        : /^\/(dist|fonts)\//.test(path)
          ? root
          : null
      if (from) {
        const file = normalize(join(from, path))
        if (!file.startsWith(from)) return void res.writeHead(403).end()
        try {
          if (!statSync(file).isFile()) throw new Error('not a file')
        } catch {
          return void res.writeHead(404).end()
        }
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
        return void createReadStream(file).pipe(res)
      }
      res.writeHead(200, {
        'content-type': TYPES['.html']!,
        'content-security-policy': "base-uri 'none'",
      })
      res.end(path.startsWith('/old/') ? OLD_PAGE : PAGE)
    })
    await new Promise<void>((ok) => appServer.listen(0, '127.0.0.1', ok))
    app = `http://127.0.0.1:${(appServer.address() as AddressInfo).port}`
  })
  afterAll(async () => {
    await new Promise((ok) => appServer?.close(ok))
  })

  const recipeRun = (o: Partial<AuditOptions> = {}) =>
    audit(
      options([`${app}/`], {
        product: 'appspring',
        richApp: true,
        basicsError: true,
        widths: [1280, 380],
        themes: ['light', 'dark'],
        ...o,
      }),
      browser,
    )
  const line = (f: ReturnType<typeof all>[number]) =>
    `${f.rule} ${f.severity} ${f.selector.replace(/#_R_\w+_/, '')} @${f.width} ${f.theme}: ${f.value ?? ''}`

  test('the recipe page has no finding at 1280 and 380 px, light and dark, --rich-app, basics as errors, --theme', async () => {
    const r = await recipeRun({ themeCss })
    expect(r.pages.map((p) => `${p.width} ${p.theme}`)).toEqual([
      '1280 light',
      '1280 dark',
      '380 light',
      '380 dark',
    ])
    expect(all(r).map(line)).toEqual([])
    expect(r.ok).toBe(true)
  }, 120_000)

  test("without --theme the theme's accent is not a token colour: the two primary buttons are palette warnings in every run", async () => {
    const r = await recipeRun({ widths: [1280] })
    expect(
      all(r)
        .map((f) => `${f.rule} ${f.severity} ${f.theme}: ${f.value}`)
        .sort(),
    ).toEqual(
      [
        'palette warning light: #0b6e8a',
        'palette warning light: #0b6e8a',
        'palette warning dark: #7cc8e0',
        'palette warning dark: #7cc8e0',
      ].sort(),
    )
  }, 120_000)

  // D-264 item 1 and 2, measured in the real layer order: PageHeader's Button is shadcn's (15 px, the variant's colours), and
  // AppShell's main starts --page-top-gap under the bar with --rhythm-flow between its blocks.
  test("in a real build's layer order PageHeader's Button is 15 px and AppShell's main spaces the page on the kit's tokens, 1280 and 380", async () => {
    for (const width of [1280, 380]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await ctx.newPage()
      try {
        await page.goto(`${app}/`)
        const m = await page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
          const button = document.querySelector('[data-slot="page-header"] [data-slot="button"]')!
          const main = document.querySelector('main#main')!
          return {
            font: getComputedStyle(button).fontSize,
            weight: getComputedStyle(button).fontWeight,
            top: getComputedStyle(main).paddingTop,
            barToH1: box('h1').top - box('[data-forspring-ui] .bar').bottom,
            headerToTable:
              box('[data-slot="data-table"]').top - box('[data-slot="page-header"]').bottom,
            tableToForm:
              box('[data-slot="form-block"]').top - box('[data-slot="data-table"]').bottom,
          }
        })
        expect(m.font, `${width}`).toBe('15px')
        expect(m.weight, `${width}`).toBe('500')
        expect(m.top, `${width}`).toBe('24px')
        expect(m.barToH1, `${width}`).toBeGreaterThanOrEqual(24)
        expect(m.headerToTable, `${width}`).toBeCloseTo(24, 0)
        expect(m.tableToForm, `${width}`).toBeCloseTo(24, 0)
      } finally {
        await ctx.close()
      }
    }
  }, 60_000)

  // D-264 item 1, the class: in the layer order a Tailwind build keeps, the kit's base a and button rules come after the utilities
  // and shadcn.css. A shadcn part inside a block's island must look the same there as on the blocks' demo pages, whose own order
  // puts the utilities and shadcn.css last. Every blocks demo page, every [data-slot] button or link in an island.
  test("on every blocks demo page, a shadcn button or link in an island looks the same in a real build's layer order", async () => {
    const REAL = '<style>@layer theme, base, components, utilities;</style>'
    const PROPS = [
      'font-size',
      'font-weight',
      'line-height',
      'color',
      'background-color',
      'border-top-color',
      'border-top-width',
      'border-radius',
      'text-decoration-line',
    ]
    const pages = readdirSync(join(root, 'dist/demo/blocks')).filter((f) => f.endsWith('.html'))
    const differ: string[] = []
    let seen = 0
    for (const f of pages) {
      const url = `${base}/dist/demo/blocks/${f}`
      const html = readFileSync(join(root, 'dist/demo/blocks', f), 'utf8')
      const declared = /<style>@layer [^<]*;<\/style>/.exec(html)
      expect(declared, f).not.toBeNull()
      const looks: Record<string, string>[][] = []
      for (const body of [html, html.replace(declared![0], REAL)]) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
        const page = await ctx.newPage()
        try {
          await page.route(url, (r) =>
            r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }),
          )
          await page.goto(url)
          looks.push(
            await page.evaluate(
              (props) =>
                [
                  ...document.querySelectorAll(
                    '[data-forspring-ui] :is(button, a)[data-slot="button"]',
                  ),
                ].map((el) => {
                  const cs = getComputedStyle(el)
                  return Object.fromEntries([
                    ['id', `${el.getAttribute('data-variant')} "${el.textContent?.trim()}"`],
                    ...props.map((p) => [p, cs.getPropertyValue(p)]),
                  ])
                }),
              PROPS,
            ),
          )
        } finally {
          await ctx.close()
        }
      }
      const [demo, real] = looks as [Record<string, string>[], Record<string, string>[]]
      expect(real.length, f).toBe(demo.length)
      seen += demo.length
      demo.forEach((d, i) => {
        for (const p of PROPS)
          if (d[p] !== real[i]![p]) differ.push(`${f} ${d.id} ${p}: ${d[p]} -> ${real[i]![p]}`)
      })
    }
    expect(differ).toEqual([])
    expect(seen).toBeGreaterThan(5)
  }, 180_000)

  // D-264 item 6: the host serves an app with CSP base-uri 'none', so on a nested route only paths from the root load.
  const nested = async (path: string) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const page = await ctx.newPage()
    const answers: string[] = []
    page.on('response', (r) =>
      answers.push(
        `${r.request().resourceType()} ${new URL(r.url()).pathname} ${r.status()} ${(r.headers()['content-type'] ?? '').split(';')[0]}`,
      ),
    )
    try {
      await page.goto(`${app}${path}`, { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      const logo = await page.evaluate(() => {
        const img = document.querySelector('img.app-logo') as HTMLImageElement
        const r = img.getBoundingClientRect()
        return {
          src: img.getAttribute('src'),
          ok: img.complete && img.naturalWidth > 0,
          w: r.width,
          h: r.height,
        }
      })
      return { answers, logo }
    } finally {
      await ctx.close()
    }
  }

  test('on the nested route /tickets/42 no file answers 404 or the page, and the logo shows', async () => {
    const { answers, logo } = await nested('/tickets/42')
    expect(answers.filter((a) => / (404|[45]\d\d) /.test(a))).toEqual([])
    // a sub-resource that got the fallback page instead of its file is the broken path the 404 check cannot see
    expect(answers.filter((a) => !a.startsWith('document ') && a.endsWith(' text/html'))).toEqual(
      [],
    )
    expect(answers.some((a) => /^stylesheet \/dist\/components\.css 200 text\/css$/.test(a))).toBe(
      true,
    )
    expect(answers.some((a) => /^font \/fonts\/.+\.woff2 200 font\/woff2$/.test(a))).toBe(true)
    expect(answers).toContain('image /assets/acme-orders.svg 200 image/svg+xml')
    expect(logo.src).toBe('/assets/acme-orders.svg')
    expect(logo.ok).toBe(true)
    expect(logo.w).toBeGreaterThan(0)
    expect(logo.h).toBeGreaterThan(0)
  }, 60_000)

  test("the red case: the old recipe's <base href=\"/\"> is void under base-uri 'none', and its relative logo breaks on a nested route", async () => {
    const { answers, logo } = await nested('/old/tickets/42')
    expect(logo.ok).toBe(false)
    expect(answers).toContain('image /old/tickets/assets/acme-orders.svg 200 text/html')
  }, 60_000)
})

// The design book's smallest page (brand/book/12-agenter.md, test/fixtures/book-skeleton.html; test/book-skeleton.test.ts holds them
// equal), served as the book tells a reader to: the kit's dist/ and fonts/ copied side by side under /kit/. A fresh agent that had
// only the book wrote a page whose footer touched main (stacked-touch, 4 errors); the skeleton is the page a reader starts from,
// so it has no error and no warning at a phone, a tablet, a laptop and a wide window. The page sets no data-theme (book fix 2: it
// follows the reader's system), so each theme is the browser's colour scheme, and the bar's mark.svg follows the same scheme; a page
// that did set one gets it replaced by the theme under audit. The red case is the fresh agent's shape: main
// ends in a row of actions and nothing spaces the footer; the skeleton's footer rule is what makes the same page green.
describe('the book skeleton (t5r)', () => {
  const PAGE = readFileSync(join(root, 'test/fixtures/book-skeleton.html'), 'utf8')
  const FOOTER_RULE =
    '<style>body > footer { margin-block-start: var(--rhythm-section); }</style>\n'
  const ACTIONS_LAST = (page: string) =>
    page.replace(
      '</div>\n</main>',
      '</div>\n<div class="actions"><button type="button" class="ghost">Ny kunde</button></div>\n</main>',
    )
  const VARIANTS: Record<string, string> = {
    page: PAGE,
    green: ACTIONS_LAST(PAGE),
    red: ACTIONS_LAST(PAGE).replace(FOOTER_RULE, ''),
  }
  let kitServer: Server
  let kit: string

  beforeAll(async () => {
    kitServer = createServer((req, res) => {
      const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
      const m = /^\/kit\/((?:dist|fonts)\/.+)$/.exec(path)
      if (m) {
        const file = normalize(join(root, m[1]!))
        if (!file.startsWith(root)) return void res.writeHead(403).end()
        try {
          if (!statSync(file).isFile()) throw new Error('not a file')
        } catch {
          return void res.writeHead(404).end()
        }
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
        return void createReadStream(file).pipe(res)
      }
      const v = /^\/(page|green|red)\/(light|dark)\.html$/.exec(path)
      if (!v) return void res.writeHead(404).end()
      res.writeHead(200, { 'content-type': TYPES['.html']! })
      res.end(VARIANTS[v[1]!]!.replace(/data-theme="(light|dark)"/, `data-theme="${v[2]}"`))
    })
    await new Promise<void>((ok) => kitServer.listen(0, '127.0.0.1', ok))
    kit = `http://127.0.0.1:${(kitServer.address() as AddressInfo).port}`
  })
  afterAll(async () => {
    await new Promise((ok) => kitServer?.close(ok))
  })

  const WIDTHS = [390, 800, 1280, 1440]
  const run = async (variant: string) => {
    const lines: string[] = []
    for (const theme of ['light', 'dark'] as const) {
      const r = await audit(
        options([`${kit}/${variant}/${theme}.html`], {
          product: 'appspring',
          basicsError: true,
          widths: WIDTHS,
          themes: [theme],
        }),
        browser,
      )
      expect(r.pages.map((p) => `${p.width} ${p.theme}`)).toEqual(
        WIDTHS.map((w) => `${w} ${theme}`),
      )
      lines.push(
        ...all(r)
          .filter((f) => f.severity !== 'review')
          .map(
            (f) => `${f.rule} ${f.severity} ${f.selector} @${f.width} ${f.theme}: ${f.value ?? ''}`,
          ),
      )
    }
    return lines
  }

  test('has no error and no warning at 390, 800, 1280 and 1440 px, light and dark, basics as errors', async () => {
    expect(await run('page')).toEqual([])
  }, 180_000)

  test("the red case: main ending in a row of actions with no footer rule is a stacked-touch error at every run; the skeleton's footer rule makes it none", async () => {
    const red = await run('red')
    expect(red.length).toBe(WIDTHS.length * 2)
    expect(red.every((l) => /^stacked-touch error body > footer @/.test(l))).toBe(true)
    expect(await run('green')).toEqual([])
  }, 240_000)
})

// The design book's marketing page and slides page (book fix 3, t5r): page 12's marketing page (test/fixtures/book-marketing.html:
// the kit's bar with the site's pages, a hero, three step cards, three pricing cards, a quote, questions as folds, the footer) and
// page 09's slides page (test/fixtures/book-slides.html: the five slide types). Three fresh agents built a pricing page, a marketing
// page and a slides page from the book alone and got 28, 36 and 28 errors: a 72 px h1 audited as an app page, a price, a number and
// a quote in Archivo Condensed, a quote at 1.2 line height, the first band's padding under the bar. Both pages are marketing pages, so
// they are audited with --marketing (page 12 says so): 0 errors and 0 warnings at four widths, light and dark. The red cases are the
// agents' two type faults: the same marketing page audited as an app page (no --marketing) has its 72 px h1 as a font-size error, and
// a price set in Archivo Condensed is a face-by-role error.
describe('the book marketing page and slides page (t5r, book fix 3)', () => {
  const MARKETING = readFileSync(join(root, 'test/fixtures/book-marketing.html'), 'utf8')
  // The page's own CSS after the kit's, as a page that sets the price itself has it.
  const CONDENSED =
    '<style>.price { font: 800 var(--text-marketing-h3)/var(--leading-content-lede) var(--font-display); }</style>\n</head>'
  // An app that draws its own parts (data-kit) and wears the kit's names in it, with and without the kit's file.
  const KIT = MARKETING.replace('<body>', '<body data-kit>')
  const MARKETING_LINK = '<link rel="stylesheet" href="/kit/dist/marketing.css">\n'
  const VARIANTS: Record<string, string> = {
    marketing: MARKETING,
    slides: readFileSync(join(root, 'test/fixtures/book-slides.html'), 'utf8'),
    condensed: MARKETING.replace('</head>', CONDENSED),
    kit: KIT,
    kitwithout: KIT.replace(MARKETING_LINK, ''),
  }
  let kitServer: Server
  let kit: string

  beforeAll(async () => {
    kitServer = createServer((req, res) => {
      const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
      const m = /^\/kit\/((?:dist|fonts)\/.+)$/.exec(path)
      if (m) {
        const file = normalize(join(root, m[1]!))
        if (!file.startsWith(root)) return void res.writeHead(403).end()
        try {
          if (!statSync(file).isFile()) throw new Error('not a file')
        } catch {
          return void res.writeHead(404).end()
        }
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
        return void createReadStream(file).pipe(res)
      }
      const v = /^\/([a-z]+)\.html$/.exec(path)
      if (!v || !Object.hasOwn(VARIANTS, v[1]!)) return void res.writeHead(404).end()
      res.writeHead(200, { 'content-type': TYPES['.html']! })
      res.end(VARIANTS[v[1]!]!)
    })
    await new Promise<void>((ok) => kitServer.listen(0, '127.0.0.1', ok))
    kit = `http://127.0.0.1:${(kitServer.address() as AddressInfo).port}`
  })
  afterAll(async () => {
    await new Promise((ok) => kitServer?.close(ok))
  })

  const WIDTHS = [390, 800, 1280, 1440]
  const run = async (variant: string, o: Partial<AuditOptions>) => {
    const r = await audit(
      options([`${kit}/${variant}.html`], { basicsError: true, widths: WIDTHS, ...o }),
      browser,
    )
    expect(r.pages.map((p) => `${p.width} ${p.theme}`).sort()).toEqual(
      WIDTHS.flatMap((w) => [`${w} dark`, `${w} light`]).sort(),
    )
    return all(r)
      .filter((f) => f.severity !== 'review')
      .map((f) => `${f.rule} ${f.severity} ${f.selector} @${f.width} ${f.theme}: ${f.value ?? ''}`)
  }

  test('the marketing page: no error and no warning with --marketing at 390, 800, 1280 and 1440 px, light and dark', async () => {
    expect(await run('marketing', { product: 'sitespring', marketing: true })).toEqual([])
  }, 240_000)

  test('the slides page: no error and no warning with --marketing at the same widths, light and dark', async () => {
    expect(await run('slides', { marketing: true })).toEqual([])
  }, 240_000)

  test('the red cases: the hero h1 audited as an app page is a font-size error; a price in Archivo Condensed is a face-by-role error', async () => {
    const app = await run('marketing', { product: 'sitespring' })
    expect(app.filter((l) => /^font-size error h1#top @1440 /.test(l))).toHaveLength(2)
    const condensed = await run('condensed', { product: 'sitespring', marketing: true })
    expect(condensed.length).toBeGreaterThan(0)
    expect(condensed.every((l) => /^face-by-role error .*p\.price @/.test(l))).toBe(true)
  }, 360_000)

  // D-295: the audit reads the kit's classes from the page's stylesheets, so marketing.css's are the kit's where it is loaded. The
  // kit-leak findings are components.css's own (.card in an app's kit), the same with and without the file.
  test("kit-class names marketing.css's classes in an app's own kit where the page loads the file, and none where it does not", async () => {
    const read = async (variant: string) => {
      const r = await audit(
        options([`${kit}/${variant}.html`], {
          product: 'sitespring',
          marketing: true,
          widths: [1280],
          themes: ['light'],
        }),
        browser,
      )
      const found = all(r)
      return {
        leaks: found.filter((f) => f.rule === 'kit-leak').map((f) => f.value),
        classes: ['band', 'hero', 'three-cards', 'price', 'quote', 'faq'].filter((c) =>
          found.some(
            (f) => f.rule === 'kit-class' && f.value?.startsWith(`uses ui's class .${c} `),
          ),
        ),
      }
    }
    expect(VARIANTS.kitwithout).not.toBe(KIT)
    const [loaded, without] = [await read('kit'), await read('kitwithout')]
    expect(loaded.classes).toEqual(['band', 'hero', 'three-cards', 'price', 'quote', 'faq'])
    expect(without.classes).toEqual([])
    expect(loaded.leaks).toEqual(without.leaks)
  }, 120_000)

  // The reader of 22 Dec: "1.495 kr. om måneden" broke in one card and moved its text under the others'. Measured in the page to copy,
  // where one of the three prices takes two lines.
  test('three cards stay level: the prices and the texts under them start on one line in all three, and a muted last band meets the footer', async () => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await p.goto(`${kit}/marketing.html`)
    await p.evaluate(() => document.fonts.ready)
    const m = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('div.three-cards > .card')]
      const top = (i: number) => cards.map((c) => c.children[i]!.getBoundingClientRect().top)
      const price = cards.map((c) => {
        // the words' own height: the box fills its row in every card
        const words = document.createRange()
        words.selectNodeContents(c.children[1]!)
        return words.getBoundingClientRect().height
      })
      const band = document.querySelector('.band:last-child')!.getBoundingClientRect()
      const footer = document.querySelector('body > footer')!.getBoundingClientRect()
      return { price, tops: [top(0), top(1), top(2)], gap: footer.top - band.bottom }
    })
    await p.close()
    expect(Math.max(...m.price)).toBeGreaterThan(Math.min(...m.price))
    for (const tops of m.tops) expect(new Set(tops).size).toBe(1)
    expect(m.gap).toBe(0)
  }, 60_000)

  // A card there is a grid (its rows are the group's), and a grid stretches what stands in it. The same children in a card outside
  // the group say what size they have (tick is6).
  test('a tag, a button and a link in one of three cards are as large as in any card, and what draws an edge fills the card', async () => {
    const p = await browser.newPage()
    const sizes: Record<string, string>[] = []
    for (const width of [390, 1440]) {
      await p.setViewportSize({ width, height: 900 })
      await p.goto(`${kit}/marketing.html`)
      await p.evaluate(() => document.fonts.ready)
      sizes.push(
        await p.evaluate(() => {
          const group = document.querySelector('div.three-cards')!
          const [card, tall] = [...group.children] as [HTMLElement, HTMLElement]
          card.innerHTML =
            '<span class="tag">Ny</span><h3>Start</h3><p>Én side.</p><a class="button" href="#">Bestil</a><button class="ghost" type="button">Spørg</button><a href="#">Læs mere</a><a class="go" href="#">Se alle</a><hr><div class="actions"><button type="button">Gem</button></div>'
          // the card beside it has a long text in every row
          tall.innerHTML = `<h3>Start</h3>${'<p>En lang tekst om hvad prisen dækker, og hvad den ikke dækker. Den fylder flere linjer end en knap er høj, også når kortet er bredt.</p>'.repeat(8)}`
          const alone = card.cloneNode(true) as HTMLElement
          group.after(alone)
          const inner = (c: HTMLElement) =>
            c.clientWidth -
            Number.parseFloat(getComputedStyle(c).paddingLeft) -
            Number.parseFloat(getComputedStyle(c).paddingRight)
          const out: Record<string, string> = {}
          const size = (e: Element) => {
            const r = e.getBoundingClientRect()
            return `${Math.round(r.width)}x${Math.round(r.height)}`
          }
          for (const s of ['.tag', '.button', 'button.ghost', '.go', '.actions > button'])
            out[s] =
              size(card.querySelector(s)!) === size(alone.querySelector(s)!)
                ? 'as in any card'
                : `${size(card.querySelector(s)!)}, in any card ${size(alone.querySelector(s)!)}`
          // a plain link is a box here and words in a line there: its width is the words'
          const [a, b] = [card, alone].map((c) =>
            Math.round(c.querySelector('a:not([class])')!.getBoundingClientRect().width),
          )
          out.a = a === b ? 'as in any card' : `${a} wide, in any card ${b}`
          for (const s of ['p', 'hr', '.actions'])
            out[s] =
              Math.abs(card.querySelector(s)!.getBoundingClientRect().width - inner(card)) < 1
                ? 'the whole card'
                : size(card.querySelector(s)!)
          const left = (e: Element) => Math.round(e.getBoundingClientRect().left)
          out.edge = [...new Set([...card.children].map(left))].length === 1 ? 'one' : 'several'
          return out
        }),
      )
    }
    await p.close()
    const own = Object.fromEntries(
      ['.tag', '.button', 'button.ghost', '.go', '.actions > button', 'a'].map((s) => [
        s,
        'as in any card',
      ]),
    )
    const whole = Object.fromEntries(['p', 'hr', '.actions'].map((s) => [s, 'the whole card']))
    expect(sizes).toEqual([
      { ...own, ...whole, edge: 'one' },
      { ...own, ...whole, edge: 'one' },
    ])
  }, 60_000)

  // The site profile adds what a page on SiteSpring must have in its head and its footer. One finding is about the classes, and it is
  // older than they are: on a phone a band has .wrap's 16 px at its sides and section-rhythm asks for 24 (D-295, "Open").
  test("the site profile finds the head tags, the footer's suite row and a band's 16 px sides on a phone, and nothing else", async () => {
    const found = await run('marketing', {
      product: 'sitespring',
      marketing: true,
      profile: 'site',
    })
    const [sides, rest] = [
      found.filter((l) => l.startsWith('section-rhythm ')),
      found.filter((l) => !l.startsWith('section-rhythm ')),
    ]
    expect(sides).toHaveLength(10)
    for (const l of sides) expect(l).toMatch(/@390 .* has 16px left and 16px right padding/)
    expect([...new Set(rest.map((l) => l.split(' ')[0]))].sort()).toEqual([
      'page-head',
      'suite-row',
    ])
  }, 360_000)
})
