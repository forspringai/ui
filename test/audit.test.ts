// The design audit on two pages: the built demo, which must pass, and a fixture broken on purpose,
// which must fail with every rule it breaks. The pages come from a server this test starts; the
// browser resolves no other host, and the audit answers every off-origin request itself, so nothing
// here reaches the internet. Something on the dev host probes new localhost ports (hub learnings),
// so nothing below counts the server's requests.

import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  createReadStream,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { promisify } from 'node:util'
import { type Browser, chromium } from 'playwright'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { customerTheme } from '../dist/theme.js'
import * as tokens from '../dist/tokens.js'
import { parseArgs, parseSize, redactor } from '../src/audit/args.ts'
import {
  audit,
  DEFAULT_THEMES,
  DEFAULT_WIDTHS,
  dedupe,
  findings,
  layoutFindings,
  layoutScale,
  marketingLadder,
  NO_ANCHOR,
  oklabL,
  popoverFindings,
  primitives,
  RICH_SLOTS,
  rowInsetFindings,
  SETTLE_MAX,
  withoutAnchorPositioning,
} from '../src/audit/audit.ts'
import {
  type BasicsFinding,
  oneCurrent,
  pageOverflowX,
  tableScrollNeedless,
} from '../src/audit/basics-measures.ts'
import { collectLayout, type LayoutObservations } from '../src/audit/page.ts'
import { collectSlopBlocks, SLOP_BLOCK_CONFIG, SLOP_BLOCK_SELECTOR } from '../src/audit/slop.ts'
import type { AuditOptions, AuditResult, Finding } from '../src/audit/types.ts'
import { consentHeaders, fontFaces, orgList } from '../src/html.ts'
import { helpConfigOf } from '../src/react.ts'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
// Every product the demo can show (?product=), each audited with its own accent (--product).
const PRODUCTS = tokens.products as readonly string[]

/** /slow/<n>: pages that answer after 400 ms, counting how many are being answered at once (the crawl's concurrency). */
const slow = { now: 0, max: 0 }
let server: Server
let base: string
// The single-page app's API, on a port of its own (D-16).
let apiServer: Server
let api: string
let browser: Browser

// A session only this run knows: /private/... answers 401 without it, so a pass proves the audit
// sent it on the page and every subresource.
const SESSION = `audit_session=${randomUUID()}; theme=x`

beforeAll(async () => {
  server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    let status = 200
    if (path.startsWith('/private/')) {
      if (req.headers.cookie !== SESSION) return void res.writeHead(401).end()
      path = path.slice('/private'.length)
    } else if (path.startsWith('/redirect/')) {
      return void res.writeHead(302, { location: path.slice('/redirect'.length) }).end()
    } else if (path.startsWith('/cdn-img/')) {
      // an image CDN (D-180): one picture, whose type follows ?fm= and not the path's extension
      const fm = new URL(req.url ?? '/', 'http://x').searchParams.get('fm')
      res.writeHead(200, { 'content-type': fm === 'webp' ? 'image/webp' : 'image/jpeg' })
      return void res.end(Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64'))
    } else if (path === '/hop') {
      // An IP literal on a port nothing listens on: needs no resolving, so only the audit's own
      // record of the hop can catch it.
      return void res.writeHead(302, { location: 'http://127.0.0.1:1/hop.png' }).end()
    } else if (path === '/hop-page') {
      res.writeHead(200, { 'content-type': TYPES['.html'] })
      return void res.end(
        `<!doctype html><html lang="en"><head><title>hop</title></head><body><main><img alt="" src="/hop"></main></body></html>`,
      )
    } else if (path.startsWith('/no-anchor/')) {
      // The same files, with the stylesheet as a browser without anchor positioning applies it (D-41).
      path = path.slice('/no-anchor'.length)
      if (path.endsWith('.css')) {
        const file = normalize(join(root, path))
        if (!file.startsWith(root)) return void res.writeHead(403).end()
        res.writeHead(200, { 'content-type': TYPES['.css'] })
        return void res.end(withoutAnchorPositioning(readFileSync(file, 'utf8')))
      }
    } else if (path.startsWith('/consent/')) {
      // D-77: a consent page whose rows post somewhere, answered three ways; and the demo's sample, whose
      // rows post to "#".
      const kind = path.slice('/consent/'.length)
      const rows = String(
        orgList({
          lang: 'en',
          action: kind === 'sample' ? '#' : '/approve',
          fields: { csrf: 't' },
          orgs: [{ name: 'Acme', role: 'admin', value: 'v1' }],
        }),
      )
      const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Consent</title></head><body><main><h1>Allow</h1>${rows}</main></body></html>`
      const own = {
        'content-type': TYPES['.html']!,
        'content-security-policy': "default-src 'self'; frame-ancestors 'self'",
      }
      res.writeHead(
        200,
        kind === 'safe'
          ? consentHeaders(own)
          : kind === 'framed'
            ? { ...own, 'cache-control': 'no-store' }
            : own,
      )
      return void res.end(page)
    } else if (path.startsWith('/slow/')) {
      slow.now++
      slow.max = Math.max(slow.max, slow.now)
      const n = Number(path.slice('/slow/'.length))
      const links =
        n === 0 ? [1, 2, 3, 4, 5, 6].map((i) => `<a href="/slow/${i}">Page ${i}</a>`).join(' ') : ''
      return void setTimeout(() => {
        slow.now--
        res.writeHead(200, { 'content-type': TYPES['.html']! })
        res.end(
          `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Slow ${n}</title></head><body><main><h1>Acme ${n}</h1>${links}</main></body></html>`,
        )
      }, 400)
    } else if (path.startsWith('/status/403/')) {
      // The document only: a stylesheet answered 403 would not apply.
      if (path.endsWith('/')) status = 403
      path = path.slice('/status/403'.length)
    }
    let file = normalize(join(root, path))
    if (!file.startsWith(root)) return void res.writeHead(403).end()
    try {
      if (statSync(file).isDirectory()) file = join(file, 'index.html')
      statSync(file)
    } catch {
      return void res.writeHead(404).end()
    }
    // D-177: the page-head fixtures carry absolute og addresses, so they name this server (and the API server) by a placeholder.
    if (/\/page-head-[a-z0-9]+\.html$/.test(file)) {
      res.writeHead(status, { 'content-type': TYPES['.html'] })
      return void res.end(
        readFileSync(file, 'utf8').replaceAll('__ORIGIN__', base).replaceAll('__API__', api),
      )
    }
    res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  // Answers /api/me after 600 ms, like an API a page waits on, and only with the session.
  apiServer = createServer((req, res) => {
    const cors = { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true' }
    // D-177: an og:image on another origin, as a CDN serves it.
    if (new URL(req.url ?? '/', 'http://x').pathname === '/og.png')
      return void res
        .writeHead(200, { 'content-type': 'image/png' })
        .end(readFileSync(join(root, 'test/fixtures/og-2400x1260.png')))
    if (new URL(req.url ?? '/', 'http://x').pathname !== '/api/me')
      return void res.writeHead(404, cors).end()
    setTimeout(() => {
      if (req.headers.cookie !== SESSION) return void res.writeHead(401, cors).end()
      res
        .writeHead(200, { ...cors, 'content-type': 'application/json' })
        .end(JSON.stringify({ name: 'DataSpring' }))
    }, 600)
  })
  await new Promise<void>((ok) => apiServer.listen(0, '127.0.0.1', ok))
  api = `http://127.0.0.1:${(apiServer.address() as AddressInfo).port}`
  // Every other host fails to resolve, so a request the audit failed to intercept would fail loudly
  // instead of fetching from the internet.
  browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  })
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await new Promise((ok) => server?.close(ok))
  await new Promise((ok) => apiServer?.close(ok))
})

const options = (urls: string[], o: Partial<AuditOptions> = {}): AuditOptions => ({
  urls,
  budgetJs: 0,
  allowSpacing: [],
  widths: DEFAULT_WIDTHS,
  themes: DEFAULT_THEMES,
  ...o,
})
const all = (r: AuditResult) =>
  r.pages.flatMap((p) => p.findings.map((f) => ({ ...f, width: p.width, theme: p.theme })))
describe('the demo page', () => {
  test('passes at 1280 and 380 px, light and dark, with no --allow-spacing (D-14)', async () => {
    const r = await audit(options([`${base}/dist/demo/`]), browser)
    expect(r.pages.map((p) => `${p.width} ${p.theme}`)).toEqual([
      '1280 light',
      '1280 dark',
      '380 light',
      '380 dark',
    ])
    // No warnings either: every colour on the demo is a token or a shade components.css mixes.
    expect(all(r).filter((f) => f.severity !== 'review')).toEqual([])
    expect(r.ok).toBe(true)
    // The tables' edge shadows are no-repeat images narrower than the table: measured on the card, no review (D-214).
    expect(all(r)).toEqual([])
  }, 120_000)

  test.each(PRODUCTS)(
    "passes as %s, both widths and themes, with only that product's accent",
    async (product) => {
      const r = await audit(
        options([`${base}/dist/demo/?product=${product}`], { product }),
        browser,
      )
      expect(r.pages).toHaveLength(4)
      expect(all(r).filter((f) => f.severity !== 'review')).toEqual([])
      expect(r.ok).toBe(true)
    },
    120_000,
  )

  // The standard pages around signing in (D-17), in DataSpring's bar with its org, products and person.
  test('the standard pages pass: choose an org, and a refusal with who can fix it', async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/pages/choose-org.da.html`,
          `${base}/dist/demo/pages/refused-product_off.en.html`,
        ],
        { product: 'dataspring' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    expect(all(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 120_000)

  // The record (D-41, D-69): one form, its actions in one row from actions(). No finding at all, the
  // five layout rules' warnings included.
  test('the regression page passes, layout rules too, both widths and themes', async () => {
    const r = await audit(
      options([`${base}/dist/demo/pages/lead.en.html`], { product: 'appspring' }),
      browser,
    )
    expect(r.pages).toHaveLength(4)
    expect(all(r)).toEqual([])
  }, 120_000)

  // Without anchor positioning (Firefox today) the menus take the fallback; the probe opens each one
  // and popover-anchor still finds nothing: next to its trigger, inside the window (D-41).
  // The rewrite must really drop the anchored block: in the browser the replacement is unsupported, and
  // an opened menu has no position-area (0.27.1's custom-property condition was true, so this measured
  // the anchored menus; lead-bench found it). The served page is checked against the plain one.
  test('the forced fallback is in force: the condition is unsupported and an open menu has no position-area', async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 800 } })
    try {
      const area = async (url: string) => {
        await page.goto(url)
        return page.evaluate(() => {
          const d = document.querySelector<HTMLDetailsElement>('details.product-switcher')!
          d.open = true
          return getComputedStyle(d.querySelector('.bar-panel')!).getPropertyValue('position-area')
        })
      }
      expect(await page.evaluate((c) => CSS.supports(c), NO_ANCHOR)).toBe(false)
      expect(await area(`${base}/dist/demo/pages/lead.en.html`)).not.toBe('none')
      expect(await area(`${base}/no-anchor/dist/demo/pages/lead.en.html`)).toBe('none')
    } finally {
      await page.close()
    }
  })

  test('without anchor positioning the menus still open at their trigger', async () => {
    const r = await audit(
      options(
        [
          `${base}/no-anchor/dist/demo/pages/lead.en.html`,
          `${base}/no-anchor/dist/demo/?product=appspring`,
        ],
        { product: 'appspring' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    // As on the demo test: no finding, the tables' edge shadows included (D-214). No layout finding, popover-anchor included.
    expect(all(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 180_000)

  // The confirm page with no script (D-23), and the dialog open over the demo.
  test('the confirm page and the open dialog pass', async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/pages/delete-site.en.html`,
          `${base}/dist/demo/?product=sitespring&open=delete-site`,
        ],
        { product: 'sitespring', themes: ['light'] },
      ),
      browser,
    )
    expect(all(r).filter((f) => f.severity !== 'review')).toEqual([])
  }, 120_000)

  // Connect an agent (D-19), in SiteSpring's bar, with the copy buttons' script run.
  test('the connect panel passes, in Danish and English', async () => {
    const r = await audit(
      options(
        [`${base}/dist/demo/pages/connect.da.html`, `${base}/dist/demo/pages/connect.en.html`],
        { product: 'sitespring' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    expect(all(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 120_000)

  // The approval page (D-148): approval() with details, grouped changes and undo, segmented() and revisions(), in AppSpring's
  // bar. No finding at all, the basics (hit-area, looks-like-control, the row rules) as errors, at a phone's 390 and 1440.
  test('the approval page passes, in Danish and English, 390 and 1440, light and dark, basics as errors', async () => {
    const r = await audit(
      options(
        [`${base}/dist/demo/pages/approval.da.html`, `${base}/dist/demo/pages/approval.en.html`],
        { product: 'appspring', widths: [390, 1440], basicsError: true },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    expect(
      all(r).map((f) => `${f.rule} ${f.selector} @${f.width} ${f.theme}: ${f.value ?? ''}`),
    ).toEqual([])
    expect(r.ok).toBe(true)
  }, 180_000)
})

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

describe('redirects', () => {
  const one = { widths: [1280], themes: ['light' as const] }

  test('a page that redirects is a page-load error, not an audit of wherever it led', async () => {
    const r = await audit(
      options([`${base}/redirect/dist/demo/`], { ...one, cookie: SESSION }),
      browser,
    )
    expect(all(r).map((f) => [f.rule, f.value])).toEqual([
      ['page-load', `redirected to ${base}/dist/demo/`],
    ])
  }, 60_000)

  test('a same-origin request redirected off-origin is a third-party error, though the route never saw it', async () => {
    const r = await audit(options([`${base}/hop-page`], one), browser)
    const hop = all(r).filter((f) => f.rule === 'third-party')
    expect(hop.map((f) => [f.severity, f.value])).toEqual([['error', 'http://127.0.0.1:1/hop.png']])
    expect(hop[0]!.note).toContain('redirect')
  }, 60_000)
})

describe('single-page apps (D-16)', () => {
  const one = { widths: [1280], themes: ['light' as const] }
  const spa = (q: string) => `${base}/test/fixtures/spa.html?${q}`
  const errors = (r: AuditResult) => all(r).filter((f) => f.severity !== 'review')

  test('by default the audit waits for the API call and the drawing it leads to, not just the load event', async () => {
    const r = await audit(
      options([spa(`api=${api}&tiny=1`)], { ...one, cookie: SESSION, allowOrigins: [api] }),
      browser,
    )
    // The 10px paragraph is drawn only after the API answered, 600 ms after load.
    expect(errors(r).map((f) => [f.rule, f.selector])).toEqual([['text-min', 'main#main > p.tiny']])
  }, 60_000)

  test('--wait-for and --allow-origin: the drawn page passes, and its API is not a third party', async () => {
    const r = await audit(
      options([spa(`api=${api}`)], {
        ...one,
        cookie: SESSION,
        allowOrigins: [api + '/'],
        waitFor: '#ready',
      }),
      browser,
    )
    expect(errors(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 60_000)

  test('without --allow-origin the API call is a third-party error, answered by the audit', async () => {
    const r = await audit(options([spa(`api=${api}`)], { ...one, cookie: SESSION }), browser)
    expect(errors(r).map((f) => [f.rule, f.value])).toEqual([['third-party', `${api}/api/me`]])
  }, 60_000)

  test('the cookie reaches the allowed origin: without it the API refuses and --wait-for fails, naming the selector and page', async () => {
    const r = await audit(
      options([spa(`api=${api}`)], {
        ...one,
        allowOrigins: [api],
        waitFor: '#ready',
        waitTimeout: 2000,
      }),
      browser,
    )
    expect(errors(r).map((f) => [f.rule, f.selector, f.value])).toEqual([
      ['page-load', '#ready', `#ready not visible on ${spa(`api=${api}`)} after 2000 ms`],
    ])
    const bad = await audit(options([spa('late=0')], { ...one, waitFor: '!!' }), browser)
    expect(errors(bad).map((f) => [f.rule, f.selector])).toEqual([['page-load', '!!']])
  }, 60_000)

  test('--settle waits for a page that draws on a timer, with nothing in flight before it', async () => {
    const quick = await audit(options([spa('late=1200&tiny=1')], one), browser)
    expect(errors(quick)).toEqual([])
    const settled = await audit(
      options([spa('late=1200&tiny=1')], { ...one, settle: 1500 }),
      browser,
    )
    expect(errors(settled).map((f) => [f.rule, f.selector])).toEqual([
      ['text-min', 'main#main > p.tiny'],
    ])
  }, 60_000)

  test('a page that never goes quiet is measured after 10 s, with a review note', async () => {
    const start = Date.now()
    const r = await audit(options([spa('busy=1')], one), browser)
    expect(Date.now() - start).toBeLessThan(15_000)
    expect(r.ok).toBe(true)
    expect(
      all(r)
        .filter((f) => f.rule === 'page-load')
        .map((f) => [f.severity, f.value]),
    ).toEqual([['review', 'still changing 10 s after load']])
  }, 60_000)

  test('a static page settles quickly', async () => {
    const start = Date.now()
    const r = await audit(options([`${base}/dist/demo/`], one), browser)
    const run = Date.now() - start
    // The page's own settle time (settleMs), not the run's: the old test timed the whole audit(), which is mostly the
    // alignment measurer (D-66) and grows with load, so it said nothing about settling and went red at a load of 6
    // (1 Dec). A static page settles in about SETTLE_QUIET plus polling.
    expect(all(r).filter((f) => f.rule === 'page-load')).toEqual([])
    expect(r.pages.length).toBeGreaterThan(0)
    for (const p of r.pages)
      expect(p.settleMs, `${p.width} ${p.theme}`).toBeLessThan(SETTLE_MAX / 4)
    // The whole run, looser: 15 s is about 2.4x today's ~6.2 s on an idle ralph, safe at a load of 6 to 8, and still red on
    // a regression like 27 Nov's (one demo page took 20.6 s from layout thrash and whole-page menu passes). The settle
    // itself is held by settleMs above.
    expect(run).toBeLessThan(15_000)
  }, 60_000)
})

// D-88 (Peter, 1 Dec): a language link that shows the other language as a command is for review; ui's
// langSwitch(), which shows the current one, and a sentence that names a language, are not.
describe('lang-switch (D-88)', () => {
  test("the other language's code as a link is reported; the shared switcher, a sentence and a hidden link are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/lang-switch.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'lang-switch')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      ['review', 'a#cmd', '"EN" on a page in da: the other language, shown as a command'],
    ])
    // The switcher's name starts with the code it shows (WCAG 2.5.3): axe's label-content-name-mismatch passes it (0.61.2).
    expect(all(r).filter((f) => f.rule === 'axe' && f.selector.includes('summary'))).toEqual([])
  }, 60_000)
})

// D-95 (Peter, 1 Dec): what connects a product to an outside system is an Integration; Executor, connector and Danish
// forbindelse are internal. Code, a third party's own label and hidden text are not a customer's reading.
describe('customer-words (D-95)', () => {
  test('internal words in text, a name and a placeholder are reported; code, a marked third-party label and hidden text are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/customer-words.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'customer-words')
    expect(found.map((f) => [f.severity, f.selector, f.value.split(' in ')[0]])).toEqual([
      ['warning', 'p#text', '"connectoren"'],
      ['warning', 'p#net', '"forbindelse"'],
      ['warning', 'p#faq', '"connectoren"'],
      ['warning', 'button#named', '"forbindelser"'],
      ['warning', 'input#hint', '"Executor"'],
      ['warning', 'a#people', '"Folk"'],
    ])
  }, 60_000)
})

// D-106 (cos order, 2 Dec): WCAG 2.5.3 Label in Name. The accessible name is Chromium's own; the visible text must be in it
// (a failure) and should start it (best practice). Both are warnings; one finding per control.
describe('label-in-name (D-106)', () => {
  test('a name without the visible text, and one that does not start with it, are reported; a name that starts with it, an icon, a select, a text input and hidden controls are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/label-in-name.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'label-in-name')
    expect(found.map((f) => [f.severity, f.selector, f.value, f.expected])).toEqual([
      [
        'warning',
        'button#lang-miss',
        'visible "DA", name "Sprog: Dansk"',
        'a name that contains the visible text, and starts with it',
      ],
      [
        'warning',
        'button#save-miss',
        'visible "Save", name "Submit form"',
        'a name that contains the visible text, and starts with it',
      ],
      [
        'warning',
        'button#lang-late',
        'visible "DA", name "Sprog: Dansk (DA)"',
        'a name that starts with the visible text',
      ],
      [
        'warning',
        'span#tab',
        'visible "Invoices", name "Billing overview"',
        'a name that contains the visible text, and starts with it',
      ],
    ])
  }, 60_000)
})

// D-97 (cos OK, 1 Dec): a lone item in a grid's last row reads as left over; for review.
describe('grid-orphan (D-97)', () => {
  test('seven items in three columns are reported; a full row, a spanning last item, two columns, one row and a hidden grid are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/grid-orphan.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'grid-orphan')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      ['review', 'ul#orphan', '7 items in 3 columns: the last row holds one'],
    ])
  }, 60_000)
})

// D-100 (Peter, 2 Dec): phrases that read as machine-written copy, in English and Danish, by the block's language.
describe('ai-slop (D-100)', () => {
  test('Danish and English slop is reported by language; plain copy, code, a marked quote and hidden text are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ai-slop.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'ai-slop')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      ['warning', 'p#da', '"resultater, ikke løfter." (x-ikke-y)'],
      ['warning', 'p#selve', '"Selve" (selve)'],
      ['warning', 'p#en', `"It's not just a website, it's a growth engine" (not-x-but-y)`],
      ['warning', 'p#faq', '"Selve" (selve)'],
    ])
  }, 60_000)
})

// D-128 (cos, via lead-brand): copy directly in an element with a table role is read like a td or th.
describe('ai-slop in ARIA table cells (D-128)', () => {
  test('a role=cell, gridcell, rowheader or columnheader is read; a clean cell is not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/slop-roles.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'ai-slop')
    expect(found.map((f) => [f.selector, f.value])).toEqual([
      ['span#colh', '"resultater, ikke løfter." (x-ikke-y)'],
      ['span#rowh', '"resultater, ikke løfter." (x-ikke-y)'],
      ['span#cell', '"virksomheden, ikke pr." (x-ikke-y)'],
      ['span#alt-us', '"virksomheden, ikke pr." (x-ikke-y)'],
      ['span#grid', '"resultater, ikke løfter." (x-ikke-y)'],
    ])
  }, 60_000)
})

// D-129 (cos, 4 Dec): an element with its own visible text is a block, not only the listed tags (u23, shared with SiteSpring).
describe('ai-slop in loose text (D-129)', () => {
  test('a div or span with its own text, text through transparent elements and a loose block holding a block are read; hidden, code, svg and marked text are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/slop-own-text.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'ai-slop')
    expect(found.map((f) => [f.selector, f.value])).toEqual([
      ['span#alt-us', '"virksomheden, ikke pr." (x-ikke-y)'],
      ['div#loose', '"resultater, ikke løfter." (x-ikke-y)'],
      ['span#sp', '"Kort sagt" (kort-sagt)'],
      ['div#tr', '"resultater, ikke løfter." (x-ikke-y)'],
      ['div#mixed', '"Det handler om" (det-handler-om)'],
      ['p#para', '"Kort sagt" (kort-sagt)'],
      ['span#inner', '"resultater, ikke løfter." (x-ikke-y)'],
    ])
  }, 60_000)
})

// D-129: the blocks of the shared definition (u23), read straight from collectSlopBlocks().
describe('collectSlopBlocks (D-129)', () => {
  const ROW = `<div lang="da" role="row"><strong role="rowheader">Pris</strong>
    <span role="cell"><span class="m">Vores</span> <svg aria-hidden="true"><path d="M3 8l3 3 6-7"/></svg> <span>Fast pris til hele virksomheden, ikke pr. bruger. Svende koster ikke ekstra.</span></span>
    <span role="cell"><span class="m">Konkurrent A</span> Fuld-bruger 549 kr./md ved årlig betaling. <a href="#">Se priser</a>.</span></div>`
  const read = async (html: string, cfg = SLOP_BLOCK_CONFIG) => {
    const page = await browser.newPage()
    try {
      await page.setContent(`<!doctype html><html lang="da"><body>${html}</body></html>`)
      return (await page.evaluate(collectSlopBlocks, cfg)).map((b) => b.text)
    } finally {
      await page.close()
    }
  }
  // tick xae (lead-brand's review of 0.97): a statically hidden descendant adds no text, in a loose block and in a listed one
  test('a hidden descendant ([hidden], aria-hidden, inline display:none) adds no text, and a block with only hidden text is no block', async () => {
    expect(
      await read(`<div>Se vores priser <i aria-hidden="true">skjult tekst</i>nu</div>`),
    ).toEqual(['Se vores priser nu'])
    expect(
      await read(
        `<div>Se vores priser <span hidden>skjult</span><em style="display: none">skjult</em><b>her</b></div>`,
      ),
    ).toEqual(['Se vores priser her'])
    expect(await read(`<div><i aria-hidden="true">Kun skjult tekst her</i></div>`)).toEqual([])
    expect(
      await read(`<p>Vi hjælper <span aria-hidden="true">skjult tekst</span>jer i gang.</p>`),
    ).toEqual(['Vi hjælper jer i gang.'])
  }, 60_000)

  test("point 4: a loose block holding a block gives its own text and the block's", async () => {
    expect(await read('<div>Intro <p>Para</p></div>')).toEqual(['Intro', 'Para'])
    expect(await read('<div>Before <p>Mid</p> after</div>')).toEqual(['Before after', 'Mid'])
  })
  test('the comparison row: with the roles the cells are the blocks', async () => {
    expect(await read(ROW)).toEqual([
      'Pris',
      'Vores Fast pris til hele virksomheden, ikke pr. bruger. Svende koster ikke ekstra.',
      'Konkurrent A Fuld-bruger 549 kr./md ved årlig betaling. Se priser.',
    ])
  })
  test('the comparison row: with the own-text rule alone each span with its own text is one', async () => {
    const noRoles = { ...SLOP_BLOCK_CONFIG, block: SLOP_BLOCK_SELECTOR.split(', [role=')[0]! }
    expect(await read(ROW, noRoles)).toEqual([
      'Pris',
      'Vores',
      'Fast pris til hele virksomheden, ikke pr. bruger. Svende koster ikke ekstra.',
      'Konkurrent A',
      'Fuld-bruger 549 kr./md ved årlig betaling. Se priser.',
    ])
  })
  test('a span is not transparent; a strong, em and a are; a br is a space', async () => {
    expect(await read('<div>Fri <span>Nemt</span> levering</div>')).toEqual([
      'Fri levering',
      'Nemt',
    ])
    expect(await read('<div>Fri <em>og <b>nem</b></em> levering<br>i dag</div>')).toEqual([
      'Fri og nem levering i dag',
    ])
  })
  test("skipped, hidden and listed-inside text is not a loose block's", async () => {
    expect(
      await read(
        '<div>Se <code>x_id</code> nu</div><div hidden>Skjult</div><div aria-hidden="true">Skjult</div><div style="display:none">Skjult</div><div data-slop-ok>Citat</div><svg><text>Logo</text></svg>',
      ),
    ).toEqual(['Se nu'])
    expect(await read('<p>Et afsnit <span>med en span</span></p>')).toEqual([
      'Et afsnit med en span',
    ])
  })
  const SHEET =
    '<style>.gone{display:none}</style><p class="gone">Skjult af stil.</p><div class="gone">Skjult div af stil</div><p>Synlig tekst her.</p>'
  test("D-129: a style sheet's display:none is read by default (the element tree only) and left out with layoutHidden", async () => {
    expect(await read(SHEET)).toEqual([
      'Skjult af stil.',
      'Skjult div af stil',
      'Synlig tekst her.',
    ])
    expect(await read(SHEET, { ...SLOP_BLOCK_CONFIG, layoutHidden: true })).toEqual([
      'Synlig tekst her.',
    ])
  })
  test('D-129: [hidden], aria-hidden and an inline display:none leave out a listed block as well as a loose one, with or without layoutHidden', async () => {
    const html =
      '<p hidden>Skjult a</p><p aria-hidden="true">Skjult b</p><div style="display: none"><p>Skjult c</p></div><p>Synlig tekst her.</p>'
    expect(await read(html)).toEqual(['Synlig tekst her.'])
    expect(await read(html, { ...SLOP_BLOCK_CONFIG, layoutHidden: true })).toEqual([
      'Synlig tekst her.',
    ])
  })
  test('D-129: the default path touches no layout: with checkVisibility, getComputedStyle and getBoundingClientRect throwing it gives the same list', async () => {
    const page = await browser.newPage()
    try {
      await page.setContent(
        `<!doctype html><html lang="da"><body>${ROW}${SHEET}<div>Intro <p>Para</p></div><details><summary>Spørgsmål?</summary><p>Svar her.</p></details></body></html>`,
      )
      const normal = await page.evaluate(collectSlopBlocks, SLOP_BLOCK_CONFIG)
      await page.evaluate(() => {
        const boom = () => {
          throw new Error('layout used')
        }
        Element.prototype.checkVisibility = boom
        Element.prototype.getBoundingClientRect = boom
        window.getComputedStyle = boom
      })
      expect(await page.evaluate(collectSlopBlocks, SLOP_BLOCK_CONFIG)).toEqual(normal)
      await expect(
        page.evaluate(collectSlopBlocks, { ...SLOP_BLOCK_CONFIG, layoutHidden: true }),
      ).rejects.toThrow(/layout used/)
    } finally {
      await page.close()
    }
  })
  test('at most 400 blocks, and a block of fewer than 3 characters is none', async () => {
    expect((await read('<div>ab</div>' + '<div>abc</div>'.repeat(450))).length).toBe(400)
  })
})

// D-108 (Peter, 2 Dec, a Salg app): three shapes no rule measured. Each bad case is the fault's shape, each good one the fix.
describe('UI basics (D-108)', () => {
  test('a stretched box, a crowded header action and a thin segment are reported; their fixed shapes are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ui-basics.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const by = (rule: string) =>
      all(r)
        .filter((f) => f.rule === rule)
        .map((f) => f.selector)
    expect(by('check-shape')).toEqual(['span#stretched', 'button#ring'])
    expect(by('row-action-centre')).toEqual(['button#tight-btn'])
    expect(by('control-padding')).toEqual([
      'button#thin-on',
      'button#thin-off',
      'button#tall-on',
      'button#tall-off',
    ])
    expect(by('line-clip')).toEqual(['h3#cut'])
  }, 60_000)

  test('D-157: the basics are errors by default (no flag), so CI fails on them', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ui-basics.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    const basics = all(r).filter((f) =>
      ['check-shape', 'row-action-centre', 'control-padding', 'line-clip'].includes(f.rule),
    )
    expect(basics.length).toBe(8)
    expect(new Set(basics.map((f) => f.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)
})

// D-113 (D-112's guard): ui's element rules reach no class-less element inside an app's own kit ([data-kit]).
describe('kit-leak (D-113)', () => {
  test('an unguarded base rule reaching a class-less kit element is reported, once per rule; a classed kit th is too; a guarded rule, a [data-forspring-ui] island and the page outside are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/kit-leak.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'kit-leak')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      [
        'error',
        'h2#bare-h2',
        `ui's rule "h2" reaches 2 kit elements (classed or not) outside a [data-forspring-ui] island`,
      ],
      [
        'error',
        'main > div > section',
        `ui's rule "section" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
      [
        'error',
        'tbody > tr > th.r',
        `ui's rule "th" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
      [
        'error',
        'h3#nested-h3',
        `ui's rule "h3" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
    ])
  }, 60_000)

  test("D-117: a kit's .button and .card outside an island are one kit-class advisory per class (review, even with --basics-error), naming the rule and layer, and no kit-leak; the same markup in an island gives nothing", async () => {
    for (const basicsError of [false, true]) {
      const r = await audit(
        options([`${base}/test/fixtures/kit-class.html`], {
          widths: [1280],
          themes: ['light'],
          ...(basicsError ? { basicsError: true } : {}),
        }),
        browser,
      )
      const found = all(r).filter((f) => f.rule === 'kit-class' || f.rule === 'kit-leak')
      expect(found.map((f) => [f.rule, f.severity, f.selector, f.value])).toEqual([
        [
          'kit-class',
          'review',
          'button#k-btn',
          `uses ui's class .button outside a data-forspring-ui island (ui's rule ".button", layer forspring.components), 2 elements`,
        ],
        [
          'kit-class',
          'review',
          'div#k-card',
          `uses ui's class .card outside a data-forspring-ui island (ui's rule ".card", layer forspring.components), 1 element`,
        ],
        [
          'kit-class',
          'review',
          'div#k-notice',
          `uses ui's class .notice outside a data-forspring-ui island (ui's rule ".notice > p", layer forspring.components), 1 element`,
        ],
      ])
      expect(found[0]!.expected).toContain('rename it')
    }
  }, 60_000)

  test('with the marker on <html> (a region frame), html, head and body are not kit elements; an unguarded h2 still leaks', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/kit-leak-html.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'kit-leak')
    expect(found.map((f) => [f.selector, f.value])).toEqual([
      [
        'h2#bare',
        `ui's rule "h2" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
    ])
  }, 60_000)
})

// D-121 (cos order, 3 Dec): about 48 px of empty page under the app bar before the app starts (AppSpring: 24 shell padding + 24 flow margin, the
// first ink inside a region iframe). ui-audit reads the band from the bar's bottom to the first ink, in the page and in its frames.
describe('bar-gap (D-121)', () => {
  const run = async (name: string, width: number) => {
    const r = await audit(
      options([`${base}/test/fixtures/${name}.html`], { widths: [width], themes: ['light'] }),
      browser,
    )
    return all(r).filter((f) => f.rule === 'bar-gap')
  }
  test.each([1280, 380])(
    "at %i px: 48 px (24 + 24, ink in an iframe) is reported with its chain; 24 px, a title at 24, a 48 px tinted band, a page with no bar, a page whose --page-top-gap is 40 with a 40 band and a narrow card page at 72 are not; ui's old main at 44 is",
    async (w) => {
      const red = await run('bar-gap-48', w)
      expect(red).toHaveLength(1)
      expect(red[0]!.severity).toBe('error')
      expect(red[0]!.value).toContain(
        '48 px of empty page under the app bar before the first content (allowed: --page-top-gap = 24)',
      )
      expect(red[0]!.value).toContain('iframe#frame')
      expect(red[0]!.value).toContain('div.sp padding-top 24px')
      expect(red[0]!.value).toContain('div#region margin-top 24px')
      const old = await run('bar-gap-44', w)
      expect(old.map((f) => f.value.slice(0, 20))).toEqual(['44 px of empty page '])
      expect(old[0]!.value).toContain('main padding-top 44px')
      const fixedToast = await run('bar-gap-fixed', w)
      expect(fixedToast.map((f) => f.value.slice(0, 20))).toEqual(['48 px of empty page '])
      for (const name of [
        'bar-gap-24',
        'bar-gap-title',
        'bar-gap-tint',
        'bar-gap-none',
        'bar-gap-token',
        'bar-gap-narrow',
      ])
        expect(await run(name, w), name).toEqual([])
    },
    60_000,
  )
  // 0.95.1 (lead-sitespring): the first ink is the smallest top over every ink-bearing element, not five sampled columns. A short breadcrumb line or
  // a short left h2 at the left edge of a 920 px main (centred at 1280) fell between the columns, so the h1 or list further down was taken as the first ink.
  test.each([1280, 380])(
    'at %i px: short crumbs or a short h2 at 24 px in a 920 px main are not reported; short crumbs at 48 px are, naming the crumbs',
    async (w) => {
      for (const name of ['bar-gap-crumbs', 'bar-gap-heading'])
        expect(await run(name, w), name).toEqual([])
      const red = await run('bar-gap-crumbs-48', w)
      expect(red.map((f) => f.value.slice(0, 20))).toEqual(['48 px of empty page '])
      expect(red[0]!.value).toContain('the first content is main#main > nav.crumbs > a')
      expect(red[0]!.value).toContain('main#main padding-top 48px')
    },
    60_000,
  )
  test('the finding is an error with or without --basics-error (D-157: the flag changes nothing)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/bar-gap-48.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'bar-gap')
        .map((f) => f.severity),
    ).toEqual(['error'])
  }, 60_000)
})

// D-115 (cos, 3 Dec, sitespring.app's "Anmod om adgang" on a phone): a button label wrapping onto many lines.
describe('control-wrap (D-115)', () => {
  test('a label on three lines, a primary action on two and a filled call-to-action link on two are reported; a secondary on two, one-line buttons and a wrapping text link are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/control-wrap.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'control-wrap')
    expect(found.map((f) => f.selector)).toEqual(['button#three', 'button#primary-two', 'a#cta'])
    expect(found[1]!.value).toContain('a primary action')
  }, 60_000)

  test("D-116: ui's org picker row (a monogram, a name over a role) is two parts, not a wrap; a name that wraps onto three lines is", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/control-wrap-rows.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'control-wrap')
        .map((f) => f.selector),
    ).toEqual(['button#narrow'])
  }, 60_000)
})

// D-125 (cos, a CRM kit frame: `.greet{margin:7vh 0 18px}` on an h1): spacing that changes with the window. A margin or padding in a
// viewport unit on an in-flow block, read from the style sheets and style attributes (the computed value is always px).
describe('viewport-spacing (D-125)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'viewport-spacing')

  test('the greeting, the hello block, a clamp() in a layer, a style attribute, a custom property holding vh, a vw margin under @supports and the greeting in a region frame are reported, each naming the property, its px and the declared unit; a vh hero, absolute, fixed, hidden, contents, visually hidden, the body, an overridden rule, a pseudo-element, fluid type and tokens are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/viewport-spacing.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'h1#greet',
        `margin-top is 81px at this window, declared in vh: "9vh" (rule ".greet")`,
      ],
      [
        'error',
        'div#hello',
        `margin-top is 72px at this window, declared in vh: "8vh" (rule ".hello")`,
      ],
      [
        'error',
        'p#lede',
        `padding-bottom is 27px at this window, declared in vh: "clamp(8px, 3vh, 40px)" (rule ".lede")`,
      ],
      [
        'error',
        'section#inline',
        `padding-top is 45px at this window, declared in vh: "5vh" (style attribute)`,
      ],
      [
        'error',
        'div#intro',
        `margin-top is 54px at this window, declared in vh: "var(--gap-hero)" = "6vh" (rule ".intro")`,
      ],
      [
        'error',
        'p#aside',
        `margin-inline-start is 25.6px at this window, declared in vw: "2vw" (rule ".aside-note")`,
      ],
      [
        'error',
        'iframe#region > h1#frame-greet',
        `margin-top is 28px at this window, declared in vh: "7vh" (rule ".greet")`,
      ],
    ])
    expect(f[0]!.expected).toBe('use a --space token (var(--space-4), var(--space-6) ...)')
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/viewport-spacing.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(new Set(found(r).map((x) => x.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test('the same greeting and hello block on --space tokens, on the page and in the frame, give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/viewport-spacing-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-119 (Peter, account /admin: "Filtrér" and "Nulstil" in one .actions row, the link's text at the top): a control and a link or words
// in one flex row share a text centre line.
describe('row-action-centre, the words of a row (D-119)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'row-action-centre')

  test("ui's .actions rows (a plain link, a ghost link, words, a form, the inline span.actions) have their words on one centre line, at 1280 and 380; only the hand-made stretched row is reported", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-action-words.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => `${x.width} ${x.selector}`)).toEqual(['1280 div#hand', '380 div#hand'])
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(/px apart/)
  }, 60_000)

  test('a bare text node beside a button counts as words: the stretched row is reported, the centred one is not, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-action-bare.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => `${x.width} ${x.selector}`)).toEqual(['1280 div#bare', '380 div#bare'])
    expect(f[0]!.value).toContain('"Nothing selected"')
  }, 60_000)

  test('--basics-error makes it an error', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-action-words.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).map((x) => x.severity)).toEqual(['error'])
  }, 60_000)

  test("ui's own demo pages have no row-action-centre finding, at 380 and 1280, light and dark", async () => {
    const pages = [
      'connect.en',
      'org-picker.en',
      'choose-org.en',
      'delete-site.en',
      'no-org.en',
      'lead.en',
    ].map((p) => `${base}/dist/demo/pages/${p}.html`)
    const r = await audit(
      options([`${base}/dist/demo/index.html`, ...pages], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value}`)).toEqual([])
  }, 240_000)
})

// D-119: .cards, a handful of cards that each lead somewhere (lead-forspring's account Overblik).
describe('.cards (D-119)', () => {
  const geometry = async (width: number) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    try {
      await page.goto(`${base}/test/fixtures/cards.html`)
      return await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#grid > .card')].map((c) =>
          c.getBoundingClientRect(),
        )
        const perRow = new Set(cards.map((r) => Math.round(r.top))).size
        return {
          rows: perRow,
          firstRow: cards.filter((r) => Math.abs(r.top - cards[0]!.top) < 1).length,
          widest: Math.max(...cards.map((r) => r.width)),
          narrowest: Math.min(...cards.map((r) => r.width)),
          secondMarginTop: getComputedStyle(document.querySelectorAll('#grid > .card')[1]!)
            .marginTop,
          gap: getComputedStyle(document.querySelector('#grid')!).columnGap,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }
      })
    } finally {
      await page.close()
    }
  }

  test('at 1280 the five cards sit three or more to a row; at 380 they are one column, with no sideways scroll and no margin on the second card', async () => {
    const wide = await geometry(1280)
    expect(wide.firstRow).toBeGreaterThanOrEqual(3)
    expect(wide.secondMarginTop).toBe('0px')
    expect(wide.gap).toBe('24px')
    const narrow = await geometry(380)
    expect(narrow.firstRow).toBe(1)
    expect(narrow.rows).toBe(5)
    expect(narrow.scrollW).toBeLessThanOrEqual(narrow.innerW)
    expect(narrow.secondMarginTop).toBe('0px')
  }, 60_000)

  test('ui-audit on the cards page: no error; grid-orphan advises on a last row of one at 1280 (five cards, four columns)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/cards.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(all(r).filter((f) => f.severity === 'error')).toEqual([])
    // grid-orphan advises (review, not an error) on five cards in four columns at 1280: the last row holds one. That is the
    // rule doing its job on a count of five; a page with a fifth card chooses a count that fits, or accepts the advice (D-119).
    expect(
      all(r)
        .filter((f) => f.rule === 'grid-orphan')
        .map((f) => `${f.width} ${f.theme}: ${f.value}`),
    ).toEqual([
      '1280 light: 5 items in 4 columns: the last row holds one',
      '1280 dark: 5 items in 4 columns: the last row holds one',
    ])
  }, 120_000)
})

describe('the broken fixture', () => {
  let r: AuditResult
  let found: (Finding & { width: number; theme: string })[]
  beforeAll(async () => {
    r = await audit(options([`${base}/test/fixtures/broken.html`]), browser)
    found = all(r)
  }, 120_000)
  const has = (rule: string, match: Partial<Finding> & { width?: number } = {}) =>
    expect(
      found.filter(
        (f) =>
          f.rule === rule &&
          Object.entries(match).every(([k, v]) =>
            typeof v === 'string'
              ? String(f[k as keyof Finding]).includes(v)
              : f[k as keyof typeof f] === v,
          ),
      ),
    ).not.toEqual([])

  test('fails', () => {
    expect(r.ok).toBe(false)
    expect(r.pages).toHaveLength(4)
  })

  test('off-scale and tiny type', () => {
    has('font-size', { selector: 'p.off-scale', value: '17px', severity: 'error' })
    has('text-min', { selector: 'p.tiny', value: '10px', severity: 'error' })
  })

  test('low contrast, in both themes', () => {
    has('contrast', { selector: 'p.faint', severity: 'error', theme: 'light' } as Partial<Finding>)
    has('contrast', { selector: 'p.faint', severity: 'error', theme: 'dark' } as Partial<Finding>)
  })

  test('an odd radius and off-grid padding', () => {
    has('radius', { selector: 'div.card.odd-radius', value: '5px' })
    has('spacing', { selector: 'div.off-grid', value: '7px', note: 'padding-top' })
  })

  test('a 16 px button: under 24 px everywhere, under 44 px on a phone', () => {
    has('target-size', { selector: 'button.mini', value: '16x16px', width: 1280 })
    has('target-primary', { selector: 'button.mini', width: 380 })
    expect(found.filter((f) => f.rule === 'target-primary' && f.width === 1280)).toEqual([])
  })

  test('third-party requests: the font CSS and the script, answered by the audit, never fetched', () => {
    has('third-party', { value: 'https://fonts.googleapis.com/css2?family=Inter' })
    has('third-party', { value: 'https://cdn.example.com/analytics.js', selector: 'script' })
  })

  test('a script file over the default budget of 0', () => {
    has('js-budget', { severity: 'error', value: 'in 1 file' })
  })

  test('a font outside the family, and a colour outside the palette', () => {
    has('font-family', { selector: 'p.inter', value: 'Inter', severity: 'error' })
    has('palette', { selector: 'p.faint', value: '#bbbbbb', severity: 'warning' })
    has('palette', { selector: 'p.faint', value: '#444444', severity: 'warning' })
  })

  test('axe: an image with no text alternative', () => {
    has('axe', { value: 'image-alt', severity: 'error' })
  })
})

// form-rhythm (D-87): a form with a class of its own gets none of ui's form spacing. The red form copies the shape of a
// product's booking form (Acme names): fields flush under each other, the button flush under the last field, a label that
// reads as the field above's, and weekday rows whose time inputs sit on two left edges. The same fields spaced by ui
// (class-less, .form), by a gap of the product's own, and a one-row search form are green.
describe('crawl', () => {
  test('--crawl visits two pages at a time by default; --crawl-parallel changes it, up to four', async () => {
    const one = { widths: [1280], themes: ['light' as const], crawl: 1 }
    slow.max = 0
    const r = await audit(options([`${base}/slow/0`], one), browser)
    expect(new Set(r.pages.map((p) => p.url)).size).toBe(7)
    expect(slow.max).toBe(2)
    slow.max = 0
    await audit(options([`${base}/slow/0`], { ...one, crawlParallel: 4 }), browser)
    expect(slow.max).toBeGreaterThan(2)
    expect(slow.max).toBeLessThanOrEqual(4)
    slow.max = 0
    await audit(options([`${base}/slow/0`], { ...one, crawlParallel: 1 }), browser)
    expect(slow.max).toBe(1)
  }, 120_000)

  test('--crawl 1 audits the page and the same-host pages it links to, never an action path or another host; depth 2 reaches the next', async () => {
    const one = { widths: [1280], themes: ['light' as const] }
    const start = `${base}/test/fixtures/crawl/index.html`
    const urls = (r: AuditResult) => [...new Set(r.pages.map((p) => p.url.replace(base, '')))]
    expect(urls(await audit(options([start], one), browser))).toEqual([
      '/test/fixtures/crawl/index.html',
    ])
    expect(urls(await audit(options([start], { ...one, crawl: 1 }), browser))).toEqual([
      '/test/fixtures/crawl/index.html',
      '/test/fixtures/crawl/a.html',
    ])
    expect(urls(await audit(options([start], { ...one, crawl: 2 }), browser))).toEqual([
      '/test/fixtures/crawl/index.html',
      '/test/fixtures/crawl/a.html',
      '/test/fixtures/crawl/c.html',
    ])
  }, 120_000)
})

describe('field-shape', () => {
  const shapes = (r: AuditResult) => all(r).filter((f) => f.rule === 'field-shape')

  test("a hand-built 36px input, 6px-radius select and 14px textarea are warnings naming the element, property and numbers; ui's own fields are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/field-shape.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const f = shapes(r)
    expect(f.every((x) => x.severity === 'warning')).toBe(true)
    expect(f.map((x) => `${x.selector.split(' > ').pop()} ${x.value}`).sort()).toEqual([
      'input#own-name height 36px',
      'select#own-topic radius 6px',
      'textarea#own-note font-size 14px',
    ])
    expect(f.find((x) => x.value === 'height 36px')!.expected).toContain('44 or 32px')
    expect(f[0]!.note).toBe(
      "use ui's field (field(), .field, or the shadcn slot), not a hand-built one",
    )
  }, 60_000)

  test("ui's own demo pages and the theme preview have no field-shape finding, at 380 and 1280, light and dark", async () => {
    const pages = [
      'connect.en',
      'org-picker.en',
      'choose-org.en',
      'delete-site.en',
      'no-org.en',
      'lead.en',
    ].map((p) => `${base}/dist/demo/pages/${p}.html`)
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/theme-preview.html`, ...pages], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(shapes(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value}`)).toEqual([])
  }, 240_000)
})

describe('field-border (D-265)', () => {
  const edges = (r: AuditResult) => all(r).filter((f) => f.rule === 'field-border')

  test("a pale hand-built input and textarea are errors naming the ratio; ui's own fields (select trigger included) and a disabled pale field are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/field-border.html`], {
        widths: [1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    const f = edges(r).filter((x) => x.theme === 'light')
    expect(f.every((x) => x.severity === 'error')).toBe(true)
    expect(f.map((x) => `${x.selector.split(' > ').pop()} ${x.value}`).sort()).toEqual([
      'input#pale-name 1.87:1 (border #c1bdb5 on #ffffff)',
      'textarea#pale-note 1.87:1 (border #c1bdb5 on #ffffff)',
    ])
    expect(edges(r).some((x) => /#ui-|select-trigger|#green/.test(x.selector))).toBe(false)
  }, 60_000)

  test("ui's own demo pages and the theme preview have no field-border finding, at 380 and 1280, light and dark", async () => {
    const pages = ['connect.en', 'org-picker.en', 'delete-site.en', 'no-org.en', 'lead.en'].map(
      (p) => `${base}/dist/demo/pages/${p}.html`,
    )
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/theme-preview.html`, ...pages], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(edges(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value}`)).toEqual([])
  }, 240_000)
})

describe('form-rhythm', () => {
  const rhythm = (r: AuditResult) => all(r).filter((f) => f.rule === 'form-rhythm')

  test('the booking-shaped form is red by all four measurements, naming the form, both elements and the px; the others are green', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/form-rhythm.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const f = rhythm(r)
    expect(new Set(f.map((x) => x.selector))).toEqual(new Set(['form#booking', 'form#gridoff']))
    expect(f.filter((x) => x.selector === 'form#gridoff').map((x) => x.expected)).toEqual([
      'equal gaps between the rows of one grid',
    ])
    expect(f.every((x) => x.severity === 'error')).toBe(true)
    const kinds = f.map((x) => x.expected)
    expect(
      kinds.filter((k) => k.startsWith('--rhythm-stack (16px) between fields')).length,
    ).toBeGreaterThanOrEqual(1)
    expect(kinds).toContain('--rhythm-stack (16px) above the actions')
    expect(kinds).toContain('a label nearer its own control than the field above')
    expect(kinds).toContain('one left edge for a column of controls across rows')
    expect(f.find((x) => x.expected.includes('above the actions'))!.value).toMatch(
      /^0px from the last field to the actions: form#booking > div\.field \| form#booking > p\.row > button\.small$/,
    )
    expect(f[0]!.note).toContain(
      "a form with a class gets ui's form rhythm only as .form or .stack (D-87)",
    )
    expect(r.ok).toBe(false)
  }, 60_000)

  test('D-215: fields in different lines of one wrapping flex row are not measured as stacked; a plain stack still is', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/form-rhythm-wrap.html`], {
        widths: [380],
        themes: ['light'],
      }),
      browser,
    )
    const f = rhythm(r)
    expect(f.filter((x) => x.selector === 'form#filters').map((x) => x.value)).toEqual([])
    expect(
      f.filter((x) => x.selector === 'form#stacked' && x.expected.includes('between fields')),
    ).toHaveLength(1)
    expect(
      f.filter((x) => x.selector === 'form#fullrow' && x.expected.includes('between fields')),
    ).toHaveLength(1)
  }, 60_000)

  test('a heading or a note between fields, or before the actions, is not measured across (D-87)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/form-heading-note.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(rhythm(r).map((f) => `${f.selector} @${f.width}: ${f.value}`)).toEqual([])
  }, 60_000)

  // D-154: a composite control's drawn box ([data-control-box], the multi-select's .mc-field) is the control: its label is
  // measured to the box, the field is the element that holds it, and its parts (the chips' x buttons, the input) are one control.
  test('a composite marked data-control-box is one control: no form-rhythm, control-gap, control-radius or control-height finding; unmarked, it is measured by its parts', async () => {
    const one = { widths: [380, 1280], themes: ['light' as const] }
    const green = await audit(
      options([`${base}/test/fixtures/form-rhythm-composite.html`], one),
      browser,
    )
    const rules = ['form-rhythm', 'control-gap', 'control-radius', 'control-height']
    expect(
      all(green)
        .filter((f) => rules.includes(f.rule))
        .map((f) => `${f.rule} ${f.selector} @${f.width}: ${f.value}`),
    ).toEqual([])
    const red = await audit(
      options([`${base}/test/fixtures/form-rhythm-composite-red.html`], one),
      browser,
    )
    expect(
      rhythm(red).some(
        (f) =>
          /^\d+px from its label to its control: .*label\.mc-label.* \| .*input#u-many-input$/.test(
            f.value,
          ) && f.width === 1280,
      ),
    ).toBe(true)
    expect(
      all(red).some(
        (f) => f.rule === 'control-gap' && f.width === 380 && f.selector.includes('mc-chip-remove'),
      ),
    ).toBe(true)
  }, 60_000)

  test("ui's own demo pages have no form-rhythm finding, at 380 and 1280, light and dark", async () => {
    const pages = [
      'connect.en',
      'org-picker.en',
      'choose-org.en',
      'delete-site.en',
      'no-org.en',
      'lead.en',
    ].map((p) => `${base}/dist/demo/pages/${p}.html`)
    const r = await audit(
      options([`${base}/dist/demo/index.html`, ...pages], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      rhythm(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value} [${f.expected}]`),
    ).toEqual([])
  }, 180_000)
})

// The label's ink (D-42). Peter found day chips with the words 2 px high that the old line-box measure
// passed. The measure (cap top to baseline, from the DOM) must be what a screenshot shows, and ui's
// fonts must centre it.
// own-org-list (D-59): an org list the page draws itself, outside the package's data-forspring-org-list.
describe('own-org-list', () => {
  test("a hand-drawn list of org links, a select of orgs and radios named org are errors; the package's list and one org's pages are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/own-org-list.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const own = all(r).filter((f) => f.rule === 'own-org-list')
    expect(own.map((f) => [f.selector, f.value, f.severity]).sort()).toEqual(
      [
        ['fieldset#radios', '2 organisations as choices, drawn by the page', 'error'],
        ['section#links > ul', '2 organisations as links, drawn by the page', 'error'],
        ['form#sel > select', '2 organisations as a select, drawn by the page', 'error'],
      ].sort(),
    )
  }, 60_000)

  test("the package's org lists pass: the picker in both modes' demo, choose an org", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/pages/org-picker.en.html`,
          `${base}/dist/demo/pages/choose-org.en.html`,
        ],
        { widths: [1280], themes: ['light'] },
      ),
      browser,
    )
    expect(all(r).filter((f) => f.rule === 'own-org-list')).toEqual([])
  }, 60_000)
})

describe("the label's ink (D-42)", () => {
  test("control-text-centre's band is the screenshot's ink rows, within a pixel, and ui's controls pass", async () => {
    const page = await browser.newPage({
      viewport: { width: 800, height: 600 },
      deviceScaleFactor: 1,
    })
    try {
      await page.goto(`${base}/test/fixtures/ink.html`)
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const { texts } = await page.evaluate(collectLayout)
      // Each label's text span across, so a chevron or an icon beside it is not counted.
      const spans = await page.evaluate(() =>
        [...document.querySelectorAll('main button, main a.button, main a.chip, main summary')].map(
          (el) => {
            const n = [...el.childNodes].find(
              (c) => c.nodeType === 3 && (c.textContent ?? '').trim(),
            )!
            const r = document.createRange()
            r.selectNodeContents(n)
            const q = r.getBoundingClientRect()
            return {
              x0: Math.ceil(q.left),
              x1: Math.floor(q.right),
              y0: Math.floor(el.getBoundingClientRect().top),
              y1: Math.ceil(el.getBoundingClientRect().bottom),
            }
          },
        ),
      )
      expect(texts).toHaveLength(spans.length)
      // Ink is what changes when the words go transparent.
      const shot = async () => (await page.screenshot()).toString('base64')
      const before = await shot()
      await page.addStyleTag({ content: 'main * { color: transparent !important; }' })
      const after = await shot()
      const rows = await page.evaluate(
        async ({ before, after, spans }) => {
          const load = async (b64: string) => {
            const img = new Image()
            img.src = `data:image/png;base64,${b64}`
            await img.decode()
            const c = document.createElement('canvas')
            ;[c.width, c.height] = [img.width, img.height]
            const g = c.getContext('2d')!
            g.drawImage(img, 0, 0)
            return g.getImageData(0, 0, img.width, img.height)
          }
          const [a, b] = [await load(before), await load(after)]
          return spans.map(({ x0, x1, y0, y1 }) => {
            let [top, bottom] = [-1, -1]
            for (let y = y0; y < y1; y++)
              for (let x = x0; x < x1; x++) {
                const o = (y * a.width + x) * 4
                if (
                  Math.abs(a.data[o]! - b.data[o]!) +
                    Math.abs(a.data[o + 1]! - b.data[o + 1]!) +
                    Math.abs(a.data[o + 2]! - b.data[o + 2]!) >
                  96
                ) {
                  if (top < 0) top = y
                  bottom = y + 1
                  break
                }
              }
            return { top, bottom }
          })
        },
        { before, after, spans },
      )
      texts.forEach((t, i) => {
        expect(Math.abs(rows[i]!.top - t.inkTop), `${t.selector} top`).toBeLessThanOrEqual(1)
        expect(
          Math.abs(rows[i]!.bottom - t.inkBottom),
          `${t.selector} baseline`,
        ).toBeLessThanOrEqual(1)
      })
      expect(
        layoutFindings(
          { controls: [], composite: [], texts, stacks: [], regions: [], clips: [], forms: [] },
          layoutScale(tokens.rhythm, tokens.space),
        ),
      ).toEqual([])
    } finally {
      await page.close()
    }
  })

  // 0.28.1: the account's pages on 0.28.0 found two in ui's own CSS: the org switcher's two-line
  // summary 1.2px nearer its top, and a back link over a section 72px apart (inline-block margins add).
  test("ui's org switcher and a back link over a section pass the basics, light and dark", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/basics.html`], { widths: [1280] }),
      browser,
    )
    expect(
      all(r).filter((f) => ['control-text-centre', 'off-scale', 'clip'].includes(f.rule)),
    ).toEqual([])
  }, 60_000)

  test("with fontFaces' metrics Archivo's cap band sits within half a pixel of a centred line, 11 to 24 px on lines of 1 to 1.7", async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/ink.html`)
      const offs = await page.evaluate(async (faces) => {
        document.head.innerHTML = `<style>${faces} body { margin: 0; } div { display: inline-flex; align-items: center; padding: 8px 6px; border: 1px solid; margin: 2px; font-family: Archivo; font-weight: 600; }</style>`
        const cases: [number, number][] = []
        for (let s = 11; s <= 24; s++)
          for (let l = s; l <= Math.ceil(s * 1.7); l++) cases.push([s, l])
        document.body.innerHTML = cases
          .map(([s, l]) => `<div style="font-size: ${s}px; line-height: ${l}px">Hb ${s}/${l}</div>`)
          .join('')
        await document.fonts.load('600 14px Archivo')
        await document.fonts.ready
        const g = document.createElement('canvas').getContext('2d')!
        return [...document.querySelectorAll('div')].map((d, i) => {
          g.font = `600 ${cases[i]![0]}px Archivo`
          const m = g.measureText('H')
          const r = document.createRange()
          r.selectNodeContents(d.firstChild!)
          const base = r.getClientRects()[0]!.top + m.fontBoundingBoxAscent
          const box = d.getBoundingClientRect()
          return {
            c: cases[i]!.join('/'),
            off: base - m.actualBoundingBoxAscent / 2 - (box.top + box.bottom) / 2,
          }
        })
      }, fontFaces('/fonts/'))
      expect(offs).toHaveLength(192)
      expect(offs.filter((o) => Math.abs(o.off) > 0.51)).toEqual([])
    } finally {
      await page.close()
    }
  })
})

// D-66: the vendored alignment measurer. Only a shared edge or a single-line shared baseline 2 px or
// more off fails the run; text inside a control is not measured against a wordmark; the red-line
// report holds a 2x crop of each finding.
describe('alignment red-lines (D-66)', () => {
  let r: AuditResult
  let dir: string
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ui-redlines-'))
    r = await audit(
      options([`${base}/test/fixtures/alignment.html`], {
        widths: [1280],
        themes: ['light'],
        redlines: dir,
      }),
      browser,
    )
  }, 60_000)
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  test('without --redlines a run carries only the errors', async () => {
    const plain = await audit(
      options([`${base}/test/fixtures/alignment.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(
      all(plain)
        .filter((f) => f.rule.startsWith('alignment-'))
        .every((f) => f.severity === 'error'),
    ).toBe(true)
  }, 60_000)
  const of = (sev: string) =>
    all(r)
      .filter((f) => f.rule.startsWith('alignment-') && f.severity === sev)
      .map((f) => `${f.rule} ${f.selector}`)
      .sort()

  test('a 3 px edge and a 4 px baseline between plain texts fail the run', () => {
    expect(of('error').filter((s) => !s.includes('details#menu'))).toEqual([
      'alignment-shared-baseline div#baseline "Wordmarksub"',
      'alignment-shared-edge div#edge > p "Off by three"',
      'alignment-symbol-line div#symbol-off.row > span.signal-mark',
    ])
    expect(
      all(r).some((f) => f.rule === 'alignment-symbol-line' && f.selector.includes('symbol-ok')),
    ).toBe(false)
    expect(r.ok).toBe(false)
  })

  test("a 1 px edge is for a person to look at; a wordmark beside a control's label, and a row on one baseline, are not reported (D-66)", () => {
    expect(of('review')).toEqual(
      expect.arrayContaining(['alignment-shared-edge div#edge-small > p "Off by one"']),
    )
    // Peter, 2026-11-30: the bar's wordmark stays centred in the bar, beside its switchers' labels centred in their boxes.
    expect(
      all(r).some(
        (f) =>
          f.rule === 'alignment-shared-baseline' && f.selector.startsWith('div#baseline-control'),
      ),
    ).toBe(false)
    // The same KEEP with an app's plain page links in the bar (D-46, AppSpring): the bar's wordmark is not held to them.
    expect(
      all(r).some(
        (f) => f.rule === 'alignment-shared-baseline' && f.selector.includes('baseline-bar'),
      ),
    ).toBe(false)
    expect(
      all(r).some(
        (f) => f.rule === 'alignment-shared-baseline' && f.selector.startsWith('div#baseline-ok'),
      ),
    ).toBe(false)
  })

  // D-74: what a sighted reader sees is what is measured.
  test("a label only a screen reader reads is not ink, and a divider's section is not a box", () => {
    expect(
      all(r).some((f) => f.rule.startsWith('alignment-') && f.selector.includes('sr-close')),
    ).toBe(false)
    expect(
      all(r).some((f) => f.rule.startsWith('alignment-') && f.selector.includes('p#foot')),
    ).toBe(false)
    expect(of('review')).toContain('alignment-ink-centre div.row > span#ink-off "Badge"')
  })

  test('a fault in a closed menu is measured, once, with the menu open, and its crop shows it', async () => {
    expect(of('error').filter((s) => s.includes('details#menu'))).toEqual([
      'alignment-shared-edge details#menu > div.card > p "Off by three"',
    ])
    const html = readFileSync(join(dir, 'index.html'), 'utf8')
    const name = /details#menu[^<]*<\/code><br>[^<]*<\/figcaption><img src="(\d+\.png)"/.exec(
      html.replace(/&gt;/g, '>').replace(/&quot;/g, '"'),
    )![1]!
    // The crop shows the menu's words, not a blank: dark text pixels on it.
    const page = await browser.newPage()
    const dark = await page.evaluate(
      async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        const c = document.createElement('canvas')
        ;[c.width, c.height] = [img.width, img.height]
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data
        let n = 0
        for (let i = 0; i < d.length; i += 4)
          if (d[i]! < 80 && d[i + 1]! < 80 && d[i + 2]! < 80) n++
        return n
      },
      `data:image/png;base64,${readFileSync(join(dir, name)).toString('base64')}`,
    )
    await page.close()
    expect(dark).toBeGreaterThan(200)
  })

  test('the red-line report: a page naming each finding and a 2x crop beside it', () => {
    const html = readFileSync(join(dir, 'index.html'), 'utf8')
    expect(html).toContain('<title>ui-audit report</title>')
    // D-157: the headline over every finding, and the list of every finding, alignment or not
    expect(html).toMatch(
      /<p class="headline">errors \d+, warnings \d+, for review \d+, waived 0<\/p>/,
    )
    expect(html).toContain('<h2 id="findings">Every finding</h2>')
    expect(html).toContain('raphaelsalaja/skill aa9f452')
    expect(html).toContain('Fails the run')
    const png = readFileSync(join(dir, '1.png'))
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    // 2x: the crop's pixel width is twice the width the page shows it at.
    const shown = Number(/<img src="1\.png"[^>]* width="(\d+)"/.exec(html)![1])
    expect(png.readUInt32BE(16)).toBe(shown * 2)
    // D-79: the page as audited, light, at each width: the picture for a finding with no crop of its own.
    expect(html).toContain('The pages as audited')
    const jpeg = readFileSync(join(dir, 'page-1.jpg'))
    expect([jpeg[0], jpeg[1]]).toEqual([0xff, 0xd8])
  })
})

// D-126: ui's list() rows (account's audit, 4 Dec). A name over its meta line, centred beside the action, has no first
// baseline in common with it; a link that wraps onto a flex line of its own is not in one row with the name. Neither is a
// finding, not even for review. Two single-line plain texts of two sizes, top-aligned, stay an error.
describe("shared baseline on ui's list rows (D-126)", () => {
  let r: AuditResult
  let dir: string
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ui-list-baseline-'))
    // --redlines keeps the review findings too: the account runs with it.
    r = await audit(
      options([`${base}/test/fixtures/list-baseline.html`], {
        widths: [1280, 380],
        themes: ['light'],
        redlines: dir,
      }),
      browser,
    )
  }, 90_000)
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  const baseline = () =>
    all(r)
      .filter((f) => f.rule === 'alignment-shared-baseline')
      .map((f) => `${f.width} ${f.severity} ${/[a-z]+#[\w-]+/.exec(f.selector)?.[0]}`)

  test("the fixture is the case: at 1280 every row is one flex line; at 380 the two-line rows keep their action beside a taller block, and #wrap-action's link wraps onto a line of its own", async () => {
    const lines = async (width: number) => {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      try {
        await page.goto(`${base}/test/fixtures/list-baseline.html`)
        await page.evaluate(() => document.fonts.ready)
        return await page.evaluate(() =>
          Object.fromEntries(
            [...document.querySelectorAll('ul.list > li')].map((li) => {
              const [a, b] = [...li.children].map((k) => k.getBoundingClientRect())
              return [li.parentElement!.id, b!.top >= a!.bottom ? 'wrapped' : 'one line']
            }),
          ),
        )
      } finally {
        await page.close()
      }
    }
    const rows = ['tagged', 'terms', 'session', 'plain-action', 'wrap-action', 'one-line']
    expect(await lines(1280)).toEqual(Object.fromEntries(rows.map((id) => [id, 'one line'])))
    expect(await lines(380)).toEqual(
      Object.fromEntries(rows.map((id) => [id, id === 'wrap-action' ? 'wrapped' : 'one line'])),
    )
  }, 60_000)

  test("a name over its meta line beside the action (a form's button, a plain link), a link wrapped onto its own line, and a one-line row: no finding", () => {
    expect(baseline().filter((s) => s.includes('ul'))).toEqual([])
  })

  test('two single-line plain texts of two sizes, top-aligned, stay an error at both widths', () => {
    expect(baseline()).toEqual(['1280 error div#misaligned', '380 error div#misaligned'])
  })
})

// D-132 (ticks rsz, olx; t46, the account's phone-width reach-ins). test/fixtures/phone-rows.html is shell()'s own output
// (test/bar.test.ts holds it so): bar({ oneRow }), list(items, { stack }) and a default list() row whose name is a long tag.
describe('phone-width bar and list options (D-132)', () => {
  const at = async <T>(
    file: string,
    width: number,
    fn: () => T,
    theme: 'light' | 'dark' = 'light',
  ): Promise<T> => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme })
    try {
      await page.goto(`${base}/test/fixtures/${file}`)
      await page.evaluate(() => document.fonts.ready)
      return await page.evaluate(fn)
    } finally {
      await page.close()
    }
  }

  // olx: a tag is white-space: nowrap; in a row's name at 380 a long one ran out of .grow and under the action (list-baseline
  // #terms: the tag to x 345, .grow ending at 197, the button at 213-347). Every box inside .grow stays inside it and off the action.
  const rowBoxes = () =>
    [...document.querySelectorAll('ul.list > li')]
      .map((li, n) => {
        const grow = li.querySelector(':scope > .grow')!
        const action = [...li.children].filter((c) => c !== grow).pop()
        const g = grow.getBoundingClientRect()
        const a = action?.getBoundingClientRect()
        const out = [...grow.querySelectorAll('*')].filter((el) => {
          const r = el.getBoundingClientRect()
          if (r.width === 0) return false
          const overAction =
            a !== undefined &&
            r.left < a.right &&
            r.right > a.left &&
            r.top < a.bottom &&
            r.bottom > a.top
          return r.right > g.right + 0.5 || r.left < g.left - 0.5 || overAction
        })
        return `${li.closest('[id]')?.id ?? n}:${n}: ${out.map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} to x ${Math.round(el.getBoundingClientRect().right)} (.grow ends at ${Math.round(g.right)}, action from ${Math.round(a?.left ?? 0)})`).join(', ')}`
      })
      .filter((s) => !s.endsWith(': '))

  test.each([380, 1280])(
    "olx: at %i px no box in a row's name runs out of .grow or under the action (list-baseline and phone-rows)",
    async (width) => {
      expect(await at('list-baseline.html', width, rowBoxes)).toEqual([])
      expect(await at('phone-rows.html', width, rowBoxes)).toEqual([])
    },
    60_000,
  )

  test("olx: at 380 the long tag in a row's name wraps inside .grow; a tag elsewhere stays one line", async () => {
    const r = await at('phone-rows.html', 380, () => {
      const h = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().height)
      return {
        row: h('#orgs .grow .tag'),
        lone: h('#status .tag'),
        nowrap: getComputedStyle(document.querySelector('#status .tag')!).whiteSpace,
      }
    })
    expect(r.lone).toBe(20)
    expect(r.nowrap).toBe('nowrap')
    expect(r.row).toBeGreaterThan(20)
  }, 60_000)

  // rsz 1: the one-row bar. Brand and avatar share a row; the brand keeps its width; nothing runs past the bar. Since D-236 the
  // org switcher has its own row under them on a phone and its name is whole (D-132 cut it with an ellipsis). Without bar-one-row
  // the same bar wraps at 380 (the default is unchanged).
  const barRow = () => {
    const inner = document.querySelector('.bar-inner')!
    const parts = ['.brand', '.org-switcher > summary', '.user-menu > summary'].map(
      (s) => inner.querySelector(s)!,
    )
    const measure = () => {
      const r = parts.map((p) => p.getBoundingClientRect())
      const brand = parts[0] as HTMLElement
      const before = brand.getBoundingClientRect().width
      brand.style.flex = 'none'
      const natural = brand.getBoundingClientRect().width
      brand.style.flex = ''
      const name = inner.querySelector<HTMLElement>('.org-switcher .bar-menu-name')!
      const pad = parseFloat(getComputedStyle(inner).paddingRight)
      return {
        oneRow: r.every((a) => r.every((b) => a.top < b.bottom && b.top < a.bottom)),
        orgBelow: r[1]!.top >= r[0]!.bottom && r[1]!.top >= r[2]!.bottom,
        brandKept: Math.abs(before - natural) < 0.5,
        cut:
          name.scrollWidth > name.clientWidth + 0.5 &&
          getComputedStyle(name).textOverflow === 'ellipsis',
        inside:
          r[2]!.right <= inner.getBoundingClientRect().right - pad + 0.5 &&
          inner.scrollWidth <= inner.clientWidth &&
          document.documentElement.scrollWidth <= window.innerWidth,
      }
    }
    const option = measure()
    document.querySelector('.bar')!.classList.remove('bar-one-row')
    const plain = measure()
    return { option, plain }
  }

  test.each(['light', 'dark'] as const)(
    'rsz, D-236: at 380 px (%s) bar({ oneRow }) keeps brand and avatar on one row, the org switcher on its own row under them with the whole name; the plain bar still wraps',
    async (theme) => {
      const r = await at('phone-rows.html', 380, barRow, theme)
      expect(r.option).toEqual({
        oneRow: false,
        orgBelow: true,
        brandKept: true,
        cut: false,
        inside: true,
      })
      expect(r.plain.oneRow).toBe(false)
    },
    60_000,
  )

  test('rsz: at 1280 px the one-row bar shows the whole org name', async () => {
    const r = await at('phone-rows.html', 1280, barRow)
    expect(r.option).toEqual({
      oneRow: true,
      orgBelow: false,
      brandKept: true,
      cut: false,
      inside: true,
    })
  }, 60_000)

  // D-141 bar-one-row: an app's bar with the wordmark, the product switcher, the help button and the person, and no option set,
  // is one row at 320, 360 and 390 px in both languages; the switcher and the help are 44 px squares there, their words kept as
  // the accessible name; at 1440 the words show. Nothing runs past the window.
  const appBar = () => {
    const inner = document.querySelector('.bar-inner')!
    const parts = [
      '.brand',
      '.product-switcher > summary',
      '.help-trigger',
      '.user-menu > summary',
    ].map((s) => inner.querySelector<HTMLElement>(s)!.getBoundingClientRect())
    const word = (s: string) =>
      inner.querySelector<HTMLElement>(s)!.getBoundingClientRect().width > 1
    return {
      oneRow: parts.every((a) => parts.every((b) => a.top < b.bottom && b.top < a.bottom)),
      order: parts.every((p, i) => i === 0 || p.left >= parts[i - 1]!.right),
      squares: [parts[1]!, parts[2]!].map((r) => [Math.round(r.width), Math.round(r.height)]),
      words: [word('.product-switcher .bar-menu-word'), word('.help-trigger-word')],
      inside:
        parts[3]!.right <= window.innerWidth &&
        document.documentElement.scrollWidth <= window.innerWidth,
    }
  }

  test.each([320, 360, 390].flatMap((w) => (['en', 'da'] as const).map((l) => [w, l] as const)))(
    "bar-one-row: at %i px (%s) the app's bar is one row, products and help icon only",
    async (w, l) => {
      const r = await at(`bar-phone.${l}.html`, w, appBar)
      expect(r).toEqual({
        oneRow: true,
        order: true,
        squares: [
          [44, 44],
          [44, 44],
        ],
        words: [false, false],
        inside: true,
      })
    },
    60_000,
  )

  test('bar-one-row: at 1440 px the product switcher and the help show their words', async () => {
    const r = await at('bar-phone.en.html', 1440, appBar)
    expect(r).toMatchObject({ oneRow: true, words: [true, true], inside: true })
  }, 60_000)

  // D-142 bar-overlap and bar-one-look: always errors (no --basics-error), found from computed boxes and styles only. The red page is a
  // product's own bar (its own classes): a boxed burger over the end of the app name, a boxed org chip, a borderless apps icon. The
  // green pages are the same bar from ui's helpers (a long app name, a ghost burger, a ghost org chip, a bare apps icon, help, the
  // person), which on 0.107.2 drew boxes and ran past the window (proved red against that CSS, see D-142).
  const barFound = (r: AuditResult) =>
    all(r).filter((f) => f.rule === 'bar-overlap' || f.rule === 'bar-one-look')
  const BAR_WIDTHS = [320, 360, 390, 1440]

  test("D-142: a product's own bar with a boxed burger over the app name, a boxed org chip and a borderless apps icon fails both rules as errors at 320, 360, 390 and 1440", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/bar-one-look-red.html`], {
        widths: BAR_WIDTHS,
        themes: ['light'],
      }),
      browser,
    )
    expect(barFound(r).map((f) => `${f.width} ${f.rule} ${f.severity}`)).toEqual(
      BAR_WIDTHS.flatMap((w) => [`${w} bar-overlap error`, `${w} bar-one-look error`]),
    )
    expect(barFound(r)[0]!.value).toMatch(/^"Acme CRM Support" and "\S+" overlap/)
    expect(barFound(r)[1]!.value).toMatch(
      /is borderless where 2 of the bar's 3 controls are bordered$/,
    )
    expect(r.ok).toBe(false)
  }, 60_000)

  test.each(['en', 'da'] as const)(
    "D-142: ui's bar with a long app name, a burger, an org chip, an apps icon, help and the person (%s) has no bar-overlap or bar-one-look finding at 320, 360, 390 and 1440, light and dark",
    async (l) => {
      const r = await audit(
        options([`${base}/test/fixtures/bar-one-look.${l}.html`], {
          widths: BAR_WIDTHS,
          themes: ['light', 'dark'],
          basicsError: true,
        }),
        browser,
      )
      expect(barFound(r).map((f) => `${f.width} ${f.theme} ${f.rule}: ${f.value}`)).toEqual([])
    },
    120_000,
  )

  // D-143 the tasks item: the app's bar with the wordmark, the product switcher, "Mine opgaver" at its widest count (99+), the help button
  // and the person stays one row at 320, 360 and 390 px in both languages, every item a 44 px square, the badge inside the window and
  // clear of the neighbours' boxes by the bar's gap.
  const tasksBar = () => {
    const inner = document.querySelector('.bar-inner')!
    const box = (s: string) => inner.querySelector<HTMLElement>(s)!.getBoundingClientRect()
    const parts = [
      '.brand',
      '.product-switcher > summary',
      '.bar-tasks',
      '.help-trigger',
      '.user-menu > summary',
    ].map(box)
    const b = box('.bar-tasks > .badge')
    const t = parts[2]!
    return {
      oneRow: parts.every((p) => parts.every((q) => p.top < q.bottom && q.top < p.bottom)),
      order: parts.every((p, i) => i === 0 || p.left >= parts[i - 1]!.right),
      squares: parts.slice(1, 4).map((r) => [Math.round(r.width), Math.round(r.height)]),
      badge: inner.querySelector('.bar-tasks > .badge')!.textContent,
      badgeInside:
        b.right <= window.innerWidth &&
        b.top >= 0 &&
        b.left >= parts[1]!.right &&
        b.right <= parts[3]!.left,
      badgeOnCorner:
        b.left + b.width / 2 > t.left + t.width / 2 && b.top + b.height / 2 < t.top + t.height / 2,
      inside:
        parts[4]!.right <= window.innerWidth &&
        document.documentElement.scrollWidth <= window.innerWidth,
    }
  }

  test.each([320, 360, 390].flatMap((w) => (['en', 'da'] as const).map((l) => [w, l] as const)))(
    "D-143: at %i px (%s) the bar with products, tasks (99+), help and the person is one row, 44 px squares, the badge on the icon's corner",
    async (w, l) => {
      const r = await at(`bar-tasks.${l}.html`, w, tasksBar)
      expect(r).toEqual({
        oneRow: true,
        order: true,
        squares: [
          [44, 44],
          [44, 44],
          [44, 44],
        ],
        badge: '99+',
        badgeInside: true,
        badgeOnCorner: true,
        inside: true,
      })
    },
    60_000,
  )

  test('D-143: the tasks item is borderless like every bar item, and the badge takes no tap (the link under it answers)', async () => {
    const r = await at('bar-tasks.da.html', 390, () => {
      const t = document.querySelector<HTMLElement>('.bar-tasks')!
      const b = t.querySelector<HTMLElement>('.badge')!.getBoundingClientRect()
      return {
        border: getComputedStyle(t).borderTopColor,
        name: t.getAttribute('aria-label'),
        hit:
          document
            .elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
            ?.closest('.bar-tasks') === t,
      }
    })
    expect(r).toEqual({ border: 'rgba(0, 0, 0, 0)', name: 'Mine opgaver, 99+', hit: true })
  }, 60_000)

  // The fixture pages pass the audit, basics as errors, with bar-overlap and bar-one-look among them: the list page at a phone, a tablet
  // and a desktop width, light and dark; the bar fixtures at the phone widths.
  test.each([
    ['tasks.da.html', [320, 390, 820, 1440]],
    ['bar-tasks.da.html', BAR_WIDTHS],
    ['bar-tasks.en.html', BAR_WIDTHS],
  ] as const)(
    'D-143: %s passes the audit with the basics as errors, light and dark',
    async (file, widths) => {
      const r = await audit(
        options([`${base}/test/fixtures/${file}`], {
          widths: [...widths],
          themes: ['light', 'dark'],
          basicsError: true,
        }),
        browser,
      )
      expect(
        all(r).map((f) => `${f.width} ${f.theme} ${f.severity} ${f.rule}: ${f.value}`),
      ).toEqual([])
      expect(r.ok).toBe(true)
    },
    180_000,
  )

  // One look: every control in the bar is borderless, the same box, 44 px square on a phone (the hit area), a wash on hover; the name
  // is cut with an ellipsis, never under a button.
  const oneLook = () => {
    const inner = document.querySelector('.bar-inner')!
    const controls = [...inner.querySelectorAll<HTMLElement>('button, summary')].filter(
      (c) => !c.closest('.bar-panel, dialog'),
    )
    const look = controls.map((c) => {
      const st = getComputedStyle(c),
        r = c.getBoundingClientRect()
      return { border: st.borderTopColor, w: Math.round(r.width), h: Math.round(r.height) }
    })
    const brand = inner.querySelector<HTMLElement>('.brand')!.getBoundingClientRect()
    return {
      n: controls.length,
      borders: [...new Set(look.map((l) => l.border))],
      heights: [...new Set(look.map((l) => l.h))],
      squares: look.filter((l) => l.w !== l.h).length,
      brandRight: Math.round(brand.right),
      firstControlLeft: Math.round(controls[0]!.getBoundingClientRect().left),
    }
  }

  test.each([320, 360, 390].map((w) => [w] as const))(
    'D-142: at %i px every bar control is borderless and 44 px high, and the name ends before the first control',
    async (w) => {
      const r = await at('bar-one-look.da.html', w, oneLook)
      expect(r.n).toBe(5)
      expect(r.borders).toEqual(['rgba(0, 0, 0, 0)'])
      expect(r.heights).toEqual([44])
      expect(r.brandRight).toBeLessThanOrEqual(r.firstControlLeft)
    },
    60_000,
  )

  test("D-142: at 1440 px every bar control is borderless and the small control's 32 px high", async () => {
    const r = await at('bar-one-look.da.html', 1440, oneLook)
    expect(r.borders).toEqual(['rgba(0, 0, 0, 0)'])
    expect(r.heights).toEqual([32])
  }, 60_000)

  // D-279 supersedes D-142's ellipsis: the long app name is shown whole or not at all (the mark only), never cut.
  test('D-279: at 360 px the long app name is not cut by an ellipsis: its box holds all its text, or it is out of the brand', async () => {
    const r = await at('bar-one-look.da.html', 360, () => {
      const word = document.querySelector<HTMLElement>('.brand .word')!
      const b = word.closest('.brand')!.getBoundingClientRect()
      return {
        cut: word.scrollWidth > word.clientWidth + 0.5,
        ellipsis: getComputedStyle(word).textOverflow,
        drawn: word.getBoundingClientRect().top < b.bottom - 1,
      }
    })
    // at 360 this bar has room for the whole word (drawn); the mark-only look is read in bar-word-cut's tests
    expect(r).toEqual({ cut: false, ellipsis: 'clip', drawn: true })
  }, 60_000)

  test("D-142: the page header's pageMenu button has no border at 390 and 1440", async () => {
    for (const w of [390, 1440]) {
      const r = await at('bar-one-look.en.html', w, () => {
        const m = document.querySelector<HTMLElement>('button.page-menu')!
        const st = getComputedStyle(m)
        return { border: st.borderTopColor, bg: st.backgroundColor }
      })
      expect(r).toEqual({ border: 'rgba(0, 0, 0, 0)', bg: 'rgba(0, 0, 0, 0)' })
    }
  }, 60_000)

  // rsz 2: list(items, { stack }): at 380 each row's action is on a line of its own under the text, at the row's start, the
  // text the row's full width; at 1280 it stays beside. Without list-stack the same rows keep the action beside at 380.
  const stackRows = () => {
    const rows = () =>
      [...document.querySelectorAll('#attention ul.list > li')].map((li) => {
        const g = li.querySelector(':scope > .grow')!.getBoundingClientRect()
        const a = li.lastElementChild!.getBoundingClientRect()
        const cs = getComputedStyle(li)
        const content =
          li.getBoundingClientRect().width -
          parseFloat(cs.paddingLeft) -
          parseFloat(cs.paddingRight)
        return a.top >= g.bottom - 0.5 &&
          Math.abs(a.left - g.left) < 0.5 &&
          Math.abs(g.width - content) < 0.5
          ? 'under'
          : a.top < g.bottom && a.left >= g.right
            ? 'beside'
            : 'other'
      })
    const option = rows()
    document.querySelector('#attention ul.list')!.classList.remove('list-stack')
    return { option, plain: rows() }
  }

  test('rsz: list(items, { stack }) puts the action under the text at 380 and beside it at 1280; the plain list keeps it beside at 380', async () => {
    expect(await at('phone-rows.html', 380, stackRows)).toEqual({
      option: ['under', 'under'],
      plain: ['beside', 'beside'],
    })
    expect((await at('phone-rows.html', 1280, stackRows)).option).toEqual(['beside', 'beside'])
  }, 60_000)

  test('the three together pass ui-audit at 1280 and 380, light and dark, with --basics-error: no finding at all', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/phone-rows.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
        basicsError: true,
      }),
      browser,
    )
    expect(r.pages).toHaveLength(4)
    expect(all(r).map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`)).toEqual(
      [],
    )
    expect(r.ok).toBe(true)
  }, 120_000)
})

// D-136: the suite's help. test/fixtures/help.html is shell()'s own output with bar({ oneRow, help }) and the real HELP_SCRIPT
// (test/help.test.ts holds it so); its ?state= lines stand in for a product and drive the panel to each state.
describe('the help panel (D-136)', () => {
  type Body = {
    kind: string
    submission_id: string
    text: string
    language: string
    page_url?: string
    app_version?: string
    browser?: string
  }
  type W = Window & {
    forspringHelp: { configure: (c: object) => void }
    calls: [Body, { screenshot?: string }][]
    shots: boolean[]
    done: (rows: unknown) => void
  }
  const url = (q = '') => `${base}/test/fixtures/help.html${q}`
  const open = async (
    width: number,
    q = '',
    theme: 'light' | 'dark' = 'light',
    init?: () => void,
  ) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme })
    if (init) await page.addInitScript(init)
    await page.goto(url(q))
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  const OK = { ok: true, case_id: 'hel_9', created: true }

  test('keyboard: Enter on the trigger opens a modal with the focus in the text field and the context filled in; Escape closes it and the focus goes back', async () => {
    const page = await open(1280, '?x=1#y')
    try {
      await page.focus('.help-trigger')
      await page.keyboard.press('Enter')
      const r = await page.evaluate(() => {
        const d = document.querySelector<HTMLDialogElement>('#forspring-help')!
        const fill = (k: string) => d.querySelector(`[data-help-fill="${k}"]`)!.textContent
        const t = d.querySelector('[data-help-fill="time"]')!
        return {
          open: d.open,
          modal: d.matches(':modal'),
          focus: document.activeElement?.id,
          label: d.getAttribute('aria-labelledby'),
          url: fill('url'),
          time: fill('time'),
          iso: t.getAttribute('title'),
          local: new Intl.DateTimeFormat('da-DK', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(t.getAttribute('title')!)),
          browser: fill('browser'),
          title: document.getElementById(d.getAttribute('aria-labelledby')!)!.textContent,
        }
      })
      // the page without its query or fragment, as the intake keeps it
      expect(r).toMatchObject({
        open: true,
        modal: true,
        focus: 'forspring-help-text',
        label: 'forspring-help-report-title',
        url: url(),
        title: 'Hvad skete der?',
      })
      // the time in Danish words, "7. dec. 2026 16.14"; the ISO instant as the row's title
      expect(r.iso).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
      expect(r.time).toBe(r.local)
      expect(r.time).toMatch(/^\d{1,2}\. [a-zæøå]+\.? \d{4}/)
      // a short label, never the User-Agent
      expect(r.browser).toMatch(/^[A-Za-z][\w ]* \d+, Linux$/)
      expect(r.browser).not.toContain('Mozilla/')
      await page.keyboard.press('Escape')
      expect(
        await page.evaluate(() => ({
          open: document.querySelector<HTMLDialogElement>('#forspring-help')!.open,
          back: document.activeElement?.classList.contains('help-trigger'),
        })),
      ).toEqual({ open: false, back: true })
    } finally {
      await page.close()
    }
  }, 60_000)

  test('without capture() there is no screenshot box, without list() no My cases; an empty Send says what is missing in its own words and calls nothing', async () => {
    const page = await open(1280)
    try {
      await page.evaluate((ok) => {
        const w = window as unknown as W
        w.calls = []
        w.forspringHelp.configure({
          submit: (b: Body, x: { screenshot?: string }) => (w.calls.push([b, x]), ok),
        })
      }, OK)
      await page.click('.help-trigger')
      await page.click('[data-help-send]')
      const r = await page.evaluate(() => {
        const d = document.querySelector('#forspring-help')!
        const ta = d.querySelector('textarea')!
        const cases = [...d.querySelectorAll<HTMLElement>('[data-help-cases-open]')].map((e) =>
          e.checkVisibility(),
        )
        return {
          boxes: d.querySelectorAll('input[type="checkbox"]').length,
          cases,
          invalid: ta.getAttribute('aria-invalid'),
          described: ta.getAttribute('aria-describedby'),
          error: d.querySelector<HTMLElement>('[data-help-text-error]')!.checkVisibility(),
          focus: document.activeElement?.id,
          calls: (window as unknown as W).calls.length,
        }
      })
      expect(r).toEqual({
        boxes: 0,
        cases: [false, false],
        invalid: 'true',
        described: 'forspring-help-text-error',
        error: true,
        focus: 'forspring-help-text',
        calls: 0,
      })
    } finally {
      await page.close()
    }
  }, 60_000)

  test("a send: submit() gets the intake's HelpBody (no org, product, name or email; an http page sends no page_url) and the screenshot apart; capture() runs only when ticked; then the confirmation", async () => {
    const page = await open(1280)
    try {
      await page.evaluate((ok) => {
        const w = window as unknown as W
        w.calls = []
        w.shots = []
        w.forspringHelp.configure({
          submit: (b: Body, x: { screenshot?: string }) => (w.calls.push([b, x]), ok),
          capture: (o: { panel: unknown }) => (
            w.shots.push(o.panel === document.getElementById('forspring-help')),
            'data:image/png;base64,AAAA'
          ),
        })
      }, OK)
      await page.click('.help-trigger')
      const box = await page.evaluate(() => {
        const c = document.querySelector<HTMLInputElement>(
          '#forspring-help input[type="checkbox"]',
        )!
        return {
          visible: c.checkVisibility(),
          checked: c.checked,
          label: c.labels?.[0]?.textContent,
          note: document.getElementById(c.getAttribute('aria-describedby')!)!.textContent,
        }
      })
      expect(box).toEqual({
        visible: true,
        checked: false,
        label: 'Vedhæft et skærmbillede af siden',
        note: 'Skærmbilledet kan vise data, der står på siden, fx navne og beløb.',
      })
      await page.fill('#forspring-help-text', '  Siden bliver hvid, når jeg trykker Gem.  ')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      const r = await page.evaluate(() => {
        const w = window as unknown as W
        const d = document.querySelector('#forspring-help')!
        return {
          calls: w.calls,
          shots: w.shots,
          focus: document.activeElement?.id,
          label: d.getAttribute('aria-labelledby'),
          text: d.querySelector('textarea')!.value,
          shown: d.querySelector('[data-help-fill="browser"]')!.textContent,
        }
      })
      expect(r.calls).toHaveLength(1)
      const [body, extra] = r.calls[0]!
      expect(Object.keys(body).sort()).toEqual([
        'app_version',
        'browser',
        'kind',
        'language',
        'submission_id',
        'text',
      ])
      expect(body).toMatchObject({
        kind: 'help',
        text: 'Siden bliver hvid, når jeg trykker Gem.',
        language: 'da',
        app_version: '2026.12.1',
        browser: r.shown,
      })
      expect(body.submission_id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      )
      expect(extra).toEqual({})
      expect(r).toMatchObject({
        shots: [],
        focus: 'forspring-help-sent-title',
        label: 'forspring-help-sent-title',
        text: '',
      })
      // Again, with the box ticked: capture() runs with the panel to leave out, its picture rides apart, and a new report has a new id.
      await page.keyboard.press('Escape')
      await page.click('.help-trigger')
      expect(
        await page.evaluate(() =>
          document.querySelector('[data-help-view="report"]')!.checkVisibility(),
        ),
      ).toBe(true)
      await page.check('#forspring-help input[type="checkbox"]')
      await page.fill('#forspring-help-text', 'Igen.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      const again = await page.evaluate(() => ({
        calls: (window as unknown as W).calls,
        shots: (window as unknown as W).shots,
      }))
      expect(again.calls[1]![1]).toEqual({ screenshot: 'data:image/png;base64,AAAA' })
      expect(again.shots).toEqual([true])
      expect(again.calls[1]![0].submission_id).not.toBe(again.calls[0]![0].submission_id)
    } finally {
      await page.close()
    }
  }, 60_000)

  test('a 401 on a page with no signInHref keeps the words and the retry: no Log ind link', async () => {
    const page = await open(1280)
    try {
      await page.evaluate(() => {
        document.querySelector('[data-help-sign-in]')!.remove()
        ;(window as unknown as W).forspringHelp.configure({
          submit: () => ({
            ok: false,
            status: 401,
            reason: 'not_signed_in',
            note: 'Du er ikke logget ind.',
          }),
        })
      })
      await page.click('.help-trigger')
      await page.fill('#forspring-help-text', 'Hej.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-error]:not([hidden])')
      expect(
        await page.evaluate(() => [
          document.querySelector<HTMLElement>('[data-help-send]')!.checkVisibility(),
          document.querySelector('[data-help-send]')!.textContent,
          document.querySelector('[data-help-error-text]')!.textContent,
        ]),
      ).toEqual([
        true,
        'Prøv igen',
        'Du er ikke logget ind. Log ind igen, og send den så. Din tekst er her stadig.',
      ])
    } finally {
      await page.close()
    }
  }, 60_000)

  // Fable (D-136): a case reads title, status, answer at both widths; the foot has a clear top edge over a scrolling body.
  test.each([1280, 380])(
    'at %i px each case is its title, then its status under it, then the answer; one outline tag for every status',
    async (width) => {
      const page = await open(width, '?state=cases-all')
      try {
        await page.waitForSelector('.help-cases-list li')
        const rows = await page.evaluate(() =>
          [...document.querySelectorAll('.help-cases-list li')].map((li) => {
            const box = (s: string) => li.querySelector<HTMLElement>(s)?.getBoundingClientRect()
            const name = box('.name')!,
              tag = box('.tag')!,
              answer = li.querySelector<HTMLElement>('.help-case-answer')!.checkVisibility()
                ? box('.help-case-answer')!
                : null
            const cs = getComputedStyle(li.querySelector('.tag')!, '::before')
            return {
              order:
                tag.top >= name.bottom - 0.5 &&
                Math.abs(tag.left - name.left) < 0.5 &&
                (!answer || answer.top >= tag.bottom - 0.5),
              dot: cs.content !== 'none' && cs.content !== 'normal',
              tag: li.querySelector('.tag')!.className,
            }
          }),
        )
        expect(rows.map((r) => r.order)).toEqual([true, true, true, true, true, true])
        expect(rows.map((r) => r.dot)).toEqual([false, false, false, false, false, false])
        // received, answered, waiting for you, in progress, resolved, closed (the fixture's order)
        expect(rows.map((r) => r.tag)).toEqual([
          'tag',
          'tag',
          'tag warning',
          'tag',
          'tag success',
          'tag',
        ])
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  // D-144: support's answer is a subtle box, never a quote line at one side: a muted fill, no border, the card radius.
  test.each([1280, 380])(
    "at %i px support's answer sits in a muted box with no border and the card radius",
    async (width) => {
      const page = await open(width, '?state=cases-all')
      try {
        await page.waitForSelector('.help-cases-list li')
        const m = await page.evaluate(() => {
          const a = [...document.querySelectorAll<HTMLElement>('.help-case-answer')].find((e) =>
            e.checkVisibility(),
          )!
          const st = getComputedStyle(a)
          const probe = document.createElement('span')
          probe.style.cssText = 'background: var(--muted); border-radius: var(--radius-card)'
          document.body.append(probe)
          const ps = getComputedStyle(probe)
          const want = { bg: ps.backgroundColor, radius: ps.borderTopLeftRadius }
          probe.remove()
          return {
            widths: [
              st.borderTopWidth,
              st.borderRightWidth,
              st.borderBottomWidth,
              st.borderLeftWidth,
            ],
            bg: st.backgroundColor,
            radius: st.borderTopLeftRadius,
            want,
          }
        })
        expect(m.widths).toEqual(['0px', '0px', '0px', '0px'])
        expect(m.bg).toBe(m.want.bg)
        expect(m.radius).toBe(m.want.radius)
        expect(m.radius).not.toBe('0px')
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test.each(['light', 'dark'] as const)(
    'on a short window (%s) the foot sticks with a 1px top edge and a fade above it; with nothing scrolled the fade lies over empty card',
    async (theme) => {
      const page = await browser.newPage({
        viewport: { width: 380, height: 640 },
        colorScheme: theme,
      })
      try {
        await page.goto(url('?state=failed'))
        await page.evaluate(() => document.fonts.ready)
        const r = await page.evaluate(() => {
          const d = document.querySelector<HTMLDialogElement>('#forspring-help')!
          const foot = d.querySelector<HTMLElement>('[data-help-view="report"] .help-foot')!
          const edge = getComputedStyle(foot, '::before')
          const f = foot.getBoundingClientRect(),
            dr = d.getBoundingClientRect()
          const fadeAt = () => parseFloat(getComputedStyle(foot, '::before').height)
          const scrolling = fadeAt()
          d.scrollTop = d.scrollHeight
          return {
            scrolls: d.scrollHeight > d.clientHeight,
            sticky: getComputedStyle(foot).position,
            edge: edge.borderBottomWidth,
            fade: edge.backgroundImage.startsWith('linear-gradient'),
            atBottom: Math.abs(f.bottom - dr.bottom + 1) < 1.5,
            buttons: [...foot.querySelectorAll<HTMLElement>('button')]
              .filter((b) => b.checkVisibility())
              .every((b) => b.getBoundingClientRect().bottom <= dr.bottom),
            scrolling,
          }
        })
        // the fade is 32px tall while there is more below (scroll-state queries), the foot's 16px margin otherwise
        expect(r).toEqual({
          scrolls: true,
          sticky: 'sticky',
          edge: '1px',
          fade: true,
          atBottom: true,
          buttons: true,
          scrolling: 32,
        })
        await page.waitForFunction(
          () =>
            getComputedStyle(
              document.querySelector('#forspring-help [data-help-view="report"] .help-foot')!,
              '::before',
            ).height === '16px',
        )
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test('a plain resolve with no value is a success (a simple product that only throws on failure)', async () => {
    const page = await open(1280)
    try {
      await page.evaluate(() =>
        (window as unknown as W).forspringHelp.configure({ submit: async () => undefined }),
      )
      await page.click('.help-trigger')
      await page.fill('#forspring-help-text', 'Hej.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      expect(
        await page.evaluate(() => document.querySelector<HTMLElement>('[data-help-error]')!.hidden),
      ).toBe(true)
    } finally {
      await page.close()
    }
  }, 60_000)

  // lead-brand (t23): the React hook handed configure() undefined for the callbacks a Help was not given, which cleared them.
  // helpConfigOf (the hook's builder) runs here against the real script: submit set by the product's own script stays.
  test('a React Help with only list keeps the submit the product set elsewhere (helpConfigOf against the real script)', async () => {
    const page = await open(1280)
    try {
      await page.addScriptTag({ content: `window.helpConfigOf = ${helpConfigOf.toString()};` })
      await page.evaluate(() => {
        const w = window as unknown as W & { helpConfigOf: (p: object) => object }
        w.calls = []
        w.forspringHelp.configure({
          submit: (b: Body, x: { screenshot?: string }) => (
            w.calls.push([b, x]), { ok: true, case_id: 'hel_1', created: true }
          ),
        })
        w.forspringHelp.configure(
          w.helpConfigOf({ lang: 'da', product: 'SiteSpring', list: () => [] }),
        )
      })
      await page.click('.help-trigger')
      expect(
        await page.evaluate(() =>
          document
            .querySelector<HTMLElement>('[data-help-view="report"] [data-help-cases-open]')!
            .checkVisibility(),
        ),
      ).toBe(true)
      await page.fill('#forspring-help-text', 'Hej.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      expect(await page.evaluate(() => (window as unknown as W).calls.length)).toBe(1)
    } finally {
      await page.close()
    }
  }, 60_000)

  // A failure keeps the text and shows the server's note, with what to do: the intake's reasons, and a throw.
  test.each([
    [
      '502 intake_unavailable',
      {
        ok: false,
        status: 502,
        reason: 'intake_unavailable',
        note: 'Supporten svarer ikke lige nu.',
      },
      'Supporten svarer ikke lige nu. Din tekst er her stadig.',
    ],
    [
      '429 with retry_after_s',
      {
        ok: false,
        status: 429,
        reason: 'person_rate_limited',
        note: 'Du har sendt mange beskeder.',
        retry_after_s: 1500,
      },
      'Du har sendt mange beskeder. Prøv igen om 25 min. Din tekst er her stadig.',
    ],
    [
      '401 not_signed_in',
      { ok: false, status: 401, reason: 'not_signed_in', note: 'Du er ikke logget ind.' },
      'Du er ikke logget ind. Log ind igen, og send den så. Din tekst er her stadig.',
    ],
    ['a throw', 'throw', 'Din tekst er her stadig.'],
  ] as const)(
    'a failed send (%s) shows the note inline, keeps the text and offers a retry, which sends the same submission_id',
    async (_name, result, words) => {
      const page = await open(1280)
      try {
        await page.evaluate((res) => {
          const w = window as unknown as W
          w.calls = []
          w.forspringHelp.configure({
            submit: (b: Body, x: { screenshot?: string }) => {
              w.calls.push([b, x])
              if (res === 'throw') throw new Error('network')
              return res
            },
          })
        }, result)
        await page.click('.help-trigger')
        await page.fill('#forspring-help-text', 'Eksporten stopper.')
        await page.click('[data-help-send]')
        await page.waitForSelector('[data-help-error]:not([hidden])')
        const r = await page.evaluate(() => {
          const d = document.querySelector('#forspring-help')!
          return {
            text: d.querySelector('textarea')!.value,
            button: d.querySelector('[data-help-send]')!.textContent,
            title: d.querySelector('[data-help-error] .notice-title')!.textContent,
            words: d.querySelector('[data-help-error-text]')!.textContent,
            alert: !!d.querySelector('[data-help-error] [role=alert]'),
            report: d.querySelector<HTMLElement>('[data-help-view="report"]')!.checkVisibility(),
          }
        })
        expect(r).toEqual({
          text: 'Eksporten stopper.',
          button: 'Prøv igen',
          title: 'Vi kunne ikke sende din besked',
          words,
          alert: true,
          report: true,
        })
        // the foot: a 429 takes Send away (the words say when), a 401 puts "Log ind" in its place; the focus is never lost
        const foot = await page.evaluate(() => {
          const d = document.querySelector('#forspring-help')!
          const shown = (s: string) => d.querySelector<HTMLElement>(s)!.checkVisibility()
          return {
            send: shown('[data-help-send]'),
            signIn: shown('[data-help-sign-in]'),
            focus: document.activeElement?.matches('[data-help-close]')
              ? 'close'
              : document.activeElement?.matches('[data-help-sign-in]')
                ? 'sign-in'
                : document.activeElement?.matches('[data-help-send]')
                  ? 'send'
                  : document.activeElement?.tagName,
          }
        })
        const kind = typeof result === 'object' ? result.status : 0
        expect(foot).toEqual(
          kind === 429
            ? { send: false, signIn: false, focus: 'close' }
            : kind === 401
              ? { send: false, signIn: true, focus: 'sign-in' }
              : { send: true, signIn: false, focus: 'send' },
        )
        if (kind === 401)
          expect(await page.getAttribute('[data-help-sign-in]', 'href')).toBe('/log-ind')
        // opening the panel again brings Send back, as a retry of the same report
        await page.keyboard.press('Escape')
        await page.click('.help-trigger')
        expect(
          await page.evaluate(() => [
            document.querySelector<HTMLElement>('[data-help-send]')!.checkVisibility(),
            document.querySelector('[data-help-send]')!.textContent,
            document.querySelector<HTMLElement>('[data-help-sign-in]')!.checkVisibility(),
          ]),
        ).toEqual([true, 'Prøv igen', false])
        await page.evaluate((ok) => {
          const w = window as unknown as W
          w.forspringHelp.configure({
            submit: (b: Body, x: { screenshot?: string }) => (w.calls.push([b, x]), ok),
          })
        }, OK)
        await page.click('[data-help-send]')
        await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
        const calls = await page.evaluate(() =>
          (window as unknown as W).calls.map(([b]) => [b.text, b.submission_id]),
        )
        expect(calls).toHaveLength(2)
        expect(calls[1]).toEqual(calls[0])
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test("My cases: loading, then each case's title, its status in words and support's answer once sent, as text; empty; failed with a retry; New case goes back to the field", async () => {
    // configured before the script runs, through the queue
    const page = await open(1280, '', 'light', () => {
      const w = window as unknown as { forspringHelp: unknown }
      w.forspringHelp = [
        {
          submit: () => undefined,
          list: () => new Promise((ok) => ((window as unknown as W).done = ok)),
        },
      ]
    })
    try {
      await page.click('.help-trigger')
      await page.click('[data-help-view="report"] [data-help-cases-open]')
      const loading = await page.evaluate(() => ({
        focus: document.activeElement?.id,
        loading: !!document.querySelector('[data-help-cases] .data-state.loading'),
        busy: document.querySelector('[data-help-cases]')!.getAttribute('aria-busy'),
      }))
      expect(loading).toEqual({ focus: 'forspring-help-cases-title', loading: true, busy: 'true' })
      const seen = { first_seen: '2026-12-01T09:00:00Z', last_seen: '2026-12-02T09:00:00Z' }
      await page.evaluate(
        (s) =>
          (window as unknown as W).done([
            {
              id: 'a',
              title: 'Fakturaen viser forkert moms',
              status: 'answered',
              answer: 'Rettet.\nFakturaen er sendt igen.',
              href: '#sag-a',
              ...s,
            },
            {
              id: 'b',
              title: '<b>Logo</b>',
              status: 'waiting_for_you',
              answer: 'Hvilket format har logoet?',
              ...s,
            },
            {
              id: 'c',
              title: 'Eksport',
              status: 'something_new',
              answer: '  ',
              href: 'javascript:alert(1)',
            },
            // waiting for you with no question (the intake never sends one; the panel's fixed line is the fallback)
            {
              id: 'd',
              title: 'Domænet',
              status: 'waiting_for_you',
              answer: '',
              href: '#sag-d',
              ...s,
            },
            { id: 'e', title: 'Fakturaadresse', status: 'waiting_for_you', ...s },
          ]),
        seen,
      )
      await page.waitForSelector('.help-cases-list li')
      const rows = await page.evaluate(() =>
        [...document.querySelectorAll('.help-cases-list li')].map((li) => {
          const a = li.querySelector<HTMLElement>('.help-case-answer')!
          const link = a.querySelector('[data-help-answer] a')
          return [
            li.querySelector('.name')!.textContent,
            li.querySelector('.name a')?.getAttribute('href') ?? null,
            li.querySelector('.tag')!.textContent,
            li.querySelector('.tag')!.className,
            a.checkVisibility()
              ? `${a.querySelector('.help-case-answer-label')!.textContent}: ${a.querySelector('[data-help-answer]')!.textContent}${link ? ` [${link.textContent} -> ${link.getAttribute('href')}]` : ''}`
              : null,
            li.querySelector('b') ? 'markup!' : '',
          ]
        }),
      )
      expect(rows).toEqual([
        [
          'Fakturaen viser forkert moms',
          '#sag-a',
          'Besvaret',
          'tag',
          'Vores svar: Rettet.\nFakturaen er sendt igen.',
          '',
        ],
        // waiting for you: support's text is a question to the person, and its label says so
        [
          '<b>Logo</b>',
          null,
          'Venter på dig',
          'tag warning',
          'Vores spørgsmål: Hvilket format har logoet?',
          '',
        ],
        // a status the panel has no word for reads as received, as the intake maps it; a script href becomes "#"
        ['Eksport', '#', 'Modtaget', 'tag', null, ''],
        // the fallback: "åbn sagen" a link to the case's page when it has one, plain words when not
        [
          'Domænet',
          '#sag-d',
          'Venter på dig',
          'tag warning',
          'Vores spørgsmål: Vi har stillet dig et spørgsmål: åbn sagen [åbn sagen -> #sag-d]',
          '',
        ],
        [
          'Fakturaadresse',
          null,
          'Venter på dig',
          'tag warning',
          'Vores spørgsmål: Vi har stillet dig et spørgsmål: åbn sagen',
          '',
        ],
      ])
      await page.click('[data-help-report-open]')
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('forspring-help-text')
      await page.evaluate(() =>
        (window as unknown as W).forspringHelp.configure({ list: () => [] }),
      )
      await page.click('[data-help-view="report"] [data-help-cases-open]')
      await page.waitForSelector('[data-help-cases] .data-state.empty')
      expect(await page.textContent('[data-help-cases] .data-state-title')).toBe(
        'Du har ingen sager endnu',
      )
      await page.click('[data-help-report-open]')
      await page.evaluate(() =>
        (window as unknown as W).forspringHelp.configure({
          list: () => Promise.reject(new Error('offline')),
        }),
      )
      await page.click('[data-help-view="report"] [data-help-cases-open]')
      await page.waitForSelector('[data-help-cases] .notice.error')
      expect(await page.textContent('[data-help-cases] .notice-title')).toBe(
        'Vi kunne ikke hente dine sager',
      )
      // one retry look: no button in the notice; the foot's primary "Prøv igen" takes the focus, and Luk stays
      const foot = await page.evaluate(() => {
        const v = document.querySelector('[data-help-view="cases"]')!
        const retry = v.querySelector<HTMLElement>('.help-foot [data-help-cases-retry]')!
        return {
          inNotice: v.querySelectorAll('[data-help-cases] button').length,
          retry: retry.checkVisibility(),
          primary: !retry.className,
          focus: document.activeElement === retry,
          close: v.querySelector<HTMLElement>('.help-foot [data-help-close]')!.checkVisibility(),
        }
      })
      expect(foot).toEqual({ inNotice: 0, retry: true, primary: true, focus: true, close: true })
      await page.evaluate(
        (s) =>
          (window as unknown as W).forspringHelp.configure({
            list: () => [{ id: 'd', title: 'Ny eksport', status: 'received', ...s }],
          }),
        seen,
      )
      await page.click('[data-help-cases-retry]')
      await page.waitForSelector('.help-cases-list li')
      expect(
        await page.evaluate(() => ({
          n: document.querySelectorAll('.help-cases-list li').length,
          focus: document.activeElement?.id,
          retry: document.querySelector<HTMLElement>('[data-help-cases-retry]')!.checkVisibility(),
        })),
      ).toEqual({ n: 1, focus: 'forspring-help-cases-title', retry: false })
    } finally {
      await page.close()
    }
  }, 60_000)

  // The bar: next to the person. At 380 in the one-row bar the trigger is a touch-floor square, its word its accessible name,
  // and brand, help and avatar share the row inside the window, the org switcher on its own row under them (D-236); at 1280 the
  // word shows and all four share the row.
  const barParts = () => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)!
    const parts = [
      '.brand',
      '.org-switcher > summary',
      '.help-trigger',
      '.user-menu > summary',
    ].map((s) => q(s).getBoundingClientRect())
    const t = parts[2]!
    const word = q('.help-trigger-word').getBoundingClientRect()
    // D-236: on a phone the org switcher has its own row under the others, so the row is brand, help and avatar.
    const org = parts[1]!
    const orgBelow = org.top >= parts[0]!.bottom
    const row = orgBelow ? [parts[0]!, t, parts[3]!] : parts
    return {
      oneRow: row.every((a) => row.every((b) => a.top < b.bottom && b.top < a.bottom)),
      order: row.every((p, i) => i === 0 || p.left >= row[i - 1]!.right),
      orgBelow,
      nextToPerson: parts[3]!.left - t.right,
      size: [Math.round(t.width), Math.round(t.height)],
      wordShown: word.width > 1,
      inside:
        parts[3]!.right <= window.innerWidth &&
        document.documentElement.scrollWidth <= window.innerWidth,
    }
  }

  test.each(['light', 'dark'] as const)(
    'at 380 px (%s) the one-row bar keeps brand, help and avatar on one row, the org switcher under them (D-236); the help is a 44 px square named Hjælp',
    async (theme) => {
      const page = await open(380, '', theme)
      try {
        expect(await page.evaluate(barParts)).toEqual({
          oneRow: true,
          order: true,
          orgBelow: true,
          nextToPerson: 8,
          size: [44, 44],
          wordShown: false,
          inside: true,
        })
        expect(await page.getByRole('button', { name: 'Hjælp', exact: true }).count()).toBe(1)
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test('at 1280 px the help shows its word, a small control, right before the avatar', async () => {
    const page = await open(1280)
    try {
      const r = await page.evaluate(barParts)
      expect(r).toMatchObject({
        oneRow: true,
        order: true,
        nextToPerson: 16,
        wordShown: true,
        inside: true,
      })
      expect(r.size[1]).toBe(32)
    } finally {
      await page.close()
    }
  }, 60_000)

  const STATES = [
    '',
    '?state=form',
    '?state=invalid',
    '?state=sent',
    '?state=failed',
    '?state=limited',
    '?state=signin',
    '?state=form&capture=0&list=0',
  ]
  const CASES = [
    '?state=cases',
    '?state=cases-all',
    '?state=empty',
    '?state=cases-failed',
    '?state=loading',
  ]
  test.each([
    ['closed, form, invalid, sent, failed, limited, signin', STATES],
    ['my cases: list, all six statuses, empty, failed, loading', CASES],
  ] as const)(
    'ui-audit with --basics-error on the help (%s) at 1280 and 380, light and dark: no finding',
    async (_name, qs) => {
      const r = await audit(
        options(
          qs.map((q) => url(q)),
          {
            widths: [1280, 380],
            themes: ['light', 'dark'],
            basicsError: true,
            product: 'sitespring',
          },
        ),
        browser,
      )
      expect(r.pages).toHaveLength(qs.length * 4)
      expect(
        all(r).map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`),
      ).toEqual([])
      expect(r.ok).toBe(true)
    },
    400_000,
  )
})

// D-109: ui's button box (height, padding, border) is for a class-less button and ui's own classes; a product's classed button
// keeps the box its own CSS gives it (Salg's CRM kit: a 16px tick box was 44px tall under ui's components.css).
describe('button geometry (D-109)', () => {
  test.each([1280, 380])(
    "at %i px a product's classed buttons keep their own boxes; ui's own are 44px (small 32px at both widths: D-138 grows the hit area, not the box)",
    async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 800 } })
      try {
        await page.goto(`${base}/test/fixtures/button-geometry.html`)
        const box = (id: string) =>
          page.evaluate((i) => {
            const r = document.getElementById(i)!.getBoundingClientRect()
            return [Math.round(r.width), Math.round(r.height)]
          }, id)
        expect(await box('kit-box')).toEqual([16, 16])
        expect((await box('kit-seg'))[1]).toBe(26)
        expect((await box('kit-head'))[1]).toBe(30)
        expect((await box('kit-pill'))[1]).toBeLessThan(30)
        for (const id of ['bare', 'ghost', 'danger']) expect((await box(id))[1], id).toBe(44)
        for (const id of ['small', 'ghost-small']) expect((await box(id))[1], id).toBe(32)
      } finally {
        await page.close()
      }
    },
    60_000,
  )
})

// D-111: the base layer's bare-element rules (a section's rhythm margin, a field's box, the .go link) are ui's only on class-less elements and
// ui's own classes; a product's own classed element keeps what its CSS gives it (Salg's CRM: a 48px band under its toolbar, a search input
// pushed 10px right).
describe('field geometry (D-111)', () => {
  test.each([1280, 380])(
    "at %i px a product's classed section, field and .go button keep their own boxes; ui's own keep ui's",
    async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 800 } })
      try {
        await page.goto(`${base}/test/fixtures/field-geometry.html`)
        const st = (id: string, ...props: string[]) =>
          page.evaluate(
            ([i, ...ps]) => {
              const cs = getComputedStyle(document.getElementById(i!)!)
              return ps.map((p) => cs.getPropertyValue(p as string))
            },
            [id, ...props],
          )
        // the kit's own elements: no ui margin, padding or floor
        expect(await st('lane', 'margin-top')).toEqual(['0px'])
        const free = /^(auto|0px)$/ // min-height: auto, which a flex item reads back as 0px: not ui's 44px or 24px
        const search = await st('kit-search', 'padding-left', 'padding-top', 'min-height')
        expect(search.slice(0, 2)).toEqual(['2px', '1px'])
        expect(search[2]).toMatch(free)
        expect((await st('kit-select', 'min-height'))[0]).toMatch(free)
        expect((await st('kit-note', 'min-height'))[0]).toMatch(free)
        const go = await st('kit-go', 'min-height', 'display')
        expect(go[0]).toMatch(free)
        expect(go[1]).toBe('inline-block')
        expect(
          await page.evaluate(
            () => getComputedStyle(document.getElementById('kit-go')!, '::after').content,
          ),
        ).toBe('none')
        // ui's own: class-less and .small fields keep their boxes, a class-less section its rhythm, a.go its 24px and chevron
        expect((await st('bare', 'margin-top'))[0]).not.toBe('0px')
        expect((await st('card-section', 'margin-top'))[0]).not.toBe('0px')
        for (const id of ['bare-input', 'bare-select'])
          expect((await st(id, 'min-height'))[0], id).toBe('44px')
        for (const id of ['small-input', 'small-select'])
          expect((await st(id, 'min-height'))[0], id).toBe(width === 380 ? '44px' : '32px')
        expect(await st('bare-input', 'padding-left')).toEqual(['12px'])
        expect((await st('bare-text', 'min-height'))[0]).not.toBe('auto')
        expect((await st('ui-go', 'min-height'))[0]).toBe('24px')
        expect(
          await page.evaluate(
            () => getComputedStyle(document.getElementById('ui-go')!, '::after').content,
          ),
        ).toContain('\u203a')
      } finally {
        await page.close()
      }
    },
    60_000,
  )
})

// D-117: the guard lets only a [data-forspring-ui] island keep ui; classed kit elements are stripped too. // D-112: a class-less element inside a [data-kit] root takes no ui base style (geometry, weight, background, radius, borders); an element with a class, ui's own
// included, keeps it. Compared with the same markup and no ui stylesheet. The body's type and colour still flow in (inheritance is not touched).
describe('the data-kit guard (D-112)', () => {
  const PROPS = [
    'marginTop',
    'marginBottom',
    'paddingTop',
    'paddingLeft',
    'minHeight',
    'borderTopWidth',
    'display',
    'fontWeight',
    'backgroundColor',
    'borderTopLeftRadius',
    'borderCollapse',
    'textDecorationLine',
  ] as const
  const CLASSLESS = [
    'k-h1',
    'k-h2',
    'k-p',
    'k-section',
    'k-input',
    'k-button',
    'k-table',
    'k-td',
    'k-a',
    'k-label',
    'k-th',
    'k-rc',
    'k-x',
    'k-ax',
  ]
  const measure = (page: import('playwright').Page, ids: string[]) =>
    // margins in em: the browser's own margins are em-based and the font size is inherited from the body (the one thing a kit still takes from ui)
    page.evaluate(
      ([list, props]) =>
        Object.fromEntries(
          (list as string[]).map((id) => {
            const cs = getComputedStyle(document.getElementById(id)!)
            const fs = parseFloat(cs.fontSize)
            const o = Object.fromEntries(
              (props as string[]).map((p) => [p, cs[p as keyof CSSStyleDeclaration] as string]),
            )
            for (const m of ['marginTop', 'marginBottom'])
              o[m] = `${Math.round((parseFloat(o[m]!) / fs) * 100) / 100}em`
            return [id, o]
          }),
        ),
      [ids, [...PROPS] as string[]] as [string[], string[]],
    )

  test('class-less elements in a data-kit root equal the same markup with no ui stylesheet; the author-classed ones too; a [data-forspring-ui] island keeps ui', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/data-kit.html`)
      const withUi = await measure(page, CLASSLESS)
      const classed = await measure(page, ['u-ghost', 'u-small', 'u-card', 'u-muted', 'u-go'])
      const html = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        /<link[^>]*>/g,
        '',
      )
      await page.setContent(html)
      const bare = await measure(page, CLASSLESS)
      for (const id of CLASSLESS) expect(withUi[id], id).toEqual(bare[id])
      expect(classed['u-ghost']!.minHeight).toBe('44px')
      expect(classed['u-small']!.minHeight).toBe('32px')
      expect(classed['u-card']!.marginTop).not.toBe('0em')
      expect(classed['u-go']!.minHeight).toBe('24px')
      expect(classed['u-muted']!.marginBottom).not.toBe(bare['k-p']!.marginBottom)
      // the island equals the same markup outside any kit
      const html2 = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        ' data-kit>',
        '>',
      )
      await page.route('**/__nokit2.html', (r) =>
        r.fulfill({ contentType: 'text/html', body: html2 }),
      )
      await page.goto(`${base}/__nokit2.html`)
      const outside = await measure(page, ['u-ghost', 'u-small', 'u-card', 'u-muted', 'u-go'])
      expect(classed).toEqual(outside)
    } finally {
      await page.close()
    }
  }, 60_000)

  test("a kit's own main, class-less section and form: the children's margins (the rhythm rules) equal the same markup with no ui stylesheet", async () => {
    const ids = [
      'r-m1',
      'r-m2',
      'r-m3',
      'r-mb1',
      'r-mb2',
      'r-s1',
      'r-s2',
      'r-s3',
      'r-sb1',
      'r-sb2',
      'r-f1',
      'r-f2',
      'r-f3',
      'r-fb1',
      'r-fb2',
    ]
    const read = (page: import('playwright').Page) =>
      page.evaluate(
        (list) =>
          Object.fromEntries(
            list.map((id) => {
              const cs = getComputedStyle(document.getElementById(id)!)
              const fs = parseFloat(cs.fontSize)
              return [
                id,
                [cs.marginTop, cs.marginInlineStart].map(
                  (v) => `${Math.round((parseFloat(v) / fs) * 100) / 100}em`,
                ),
              ]
            }),
          ),
        ids,
      )
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/data-kit.html`)
      const withUi = await read(page)
      await page.setContent(
        (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
          /<link[^>]*>/g,
          '',
        ),
      )
      expect(withUi).toEqual(await read(page))
    } finally {
      await page.close()
    }
  }, 60_000)

  test("ui's .button (and .button ghost, .button danger) look and measure the same inside a kit with no island as outside any kit", async () => {
    const ids = ['o-btn', 'o-link', 'o-danger']
    const read = async (page: import('playwright').Page) => (
      await page.evaluate(() => document.fonts.ready.then(() => undefined)),
      page.evaluate(
        (list) =>
          Object.fromEntries(
            list.map((id) => {
              const e = document.getElementById(id)!
              const cs = getComputedStyle(e)
              const r = e.getBoundingClientRect()
              return [
                id,
                {
                  font: `${cs.fontFamily}|${cs.fontSize}|${cs.fontWeight}|${cs.lineHeight}`,
                  radius: cs.borderTopLeftRadius,
                  h: r.height,
                  w: r.width,
                  pad: `${cs.paddingTop} ${cs.paddingLeft}`,
                  border: `${cs.borderTopWidth} ${cs.borderTopColor}`,
                  bg: cs.backgroundColor,
                  color: cs.color,
                },
              ]
            }),
          ),
        ids,
      )
    )
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/data-kit.html`)
      const inKit = await read(page)
      const html = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        ' data-kit>',
        '>',
      )
      await page.route('**/__nokit3.html', (r) =>
        r.fulfill({ contentType: 'text/html', body: html }),
      )
      await page.goto(`${base}/__nokit3.html`)
      expect(inKit).toEqual(await read(page))
    } finally {
      await page.close()
    }
  }, 60_000)

  test("the same markup without data-kit takes ui's base (the guard is the only difference)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      const html = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        ' data-kit>',
        '>',
      )
      await page.route('**/__nokit.html', (r) =>
        r.fulfill({ contentType: 'text/html', body: html }),
      )
      await page.goto(`${base}/__nokit.html`)
      const withUi = await measure(page, CLASSLESS)
      expect(withUi['k-button']!.minHeight).toBe('44px')
      expect(withUi['k-input']!.minHeight).toBe('44px')
      expect(withUi['k-h1']!.fontWeight).toBe('800')
    } finally {
      await page.close()
    }
  }, 60_000)
})

// D-78: every button that draws a box is one of the inventory's shapes; and a page that leaves by script ends its own
// audit, not the run.
describe('button-shape and a script redirect (D-78)', () => {
  test("ui's buttons pass; a size of its own and the default box with 16px type are warnings, naming what is off", async () => {
    const r = await audit(options([`${base}/test/fixtures/button-shapes.html`]), browser)
    const at = (w: number) =>
      [
        ...new Set(
          all(r)
            .filter((f) => f.rule === 'button-shape' && f.width === w)
            .map((f) => `${f.severity} ${f.selector} | ${f.value}`),
        ),
      ].sort()
    expect(at(1280)).toEqual([
      'warning a#bigtype | nearest the default size: type 16px (14)',
      'warning button#odd | nearest the default size: padding x 10px (20), padding y 6px (12)',
    ])
    expect(at(380).map((x) => x.split(' | ')[0])).toEqual([
      'warning a#bigtype',
      'warning button#odd',
    ])
  }, 120_000)
  test('the button inventory is the table: none of its buttons is off a shape, at either width, in either theme', async () => {
    const r = await audit(
      options([`${base}/dist/demo/buttons.html`], { budgetJs: 20 * 1024 }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'button-shape')
        .map((f) => `${f.width} ${f.selector} ${f.value}`),
    ).toEqual([])
  }, 120_000)
  test('with a session, two pages in a row that bounce to a sign-in stop the run (D-79): no sign-in started for each page left', async () => {
    const r = await audit(
      options(
        [
          `${base}/redirect/test/fixtures/sign-in.html`,
          `${base}/redirect/test/fixtures/sign-in.html`,
          `${base}/test/fixtures/alignment.html`,
        ],
        { widths: [1280], themes: ['light'], cookie: 'session=abcdefgh' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(2)
    expect(r.pages[1]!.findings.map((f) => f.value)).toContain(
      'stopped: two pages in a row bounced to a sign-in',
    )
  }, 120_000)
  test("a redirect within the product to a page that is not a sign-in (one org's chooser to its home) does not stop the run (0.56.1)", async () => {
    const r = await audit(
      options(
        [
          `${base}/redirect/test/fixtures/alignment.html`,
          `${base}/redirect/test/fixtures/layout.html`,
          `${base}/test/fixtures/alignment.html`,
        ],
        { widths: [1280], themes: ['light'], cookie: 'session=abcdefgh' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(3)
  }, 120_000)
  test('a page that leaves by script after load is a page-load error for it; the other pages are still audited', async () => {
    const r = await audit(
      options(
        [`${base}/test/fixtures/script-redirect.html`, `${base}/test/fixtures/button-shapes.html`],
        { widths: [1280], themes: ['light'] },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(2)
    expect(r.pages[0]!.findings.map((f) => [f.rule, f.value])).toContainEqual([
      'page-load',
      `left for ${base}/test/fixtures/alignment.html after load`,
    ])
    expect(r.pages[1]!.findings.some((f) => f.rule === 'button-shape')).toBe(true)
  }, 120_000)
})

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

// D-77: a page where one click gives consent is never framed and never stored.
describe('consent-headers (D-77)', () => {
  const run = async (kind: string) =>
    all(
      await audit(
        options([`${base}/consent/${kind}`], { widths: [1280], themes: ['light'] }),
        browser,
      ),
    ).filter((f) => f.rule === 'consent-headers')
  test('a choice list answered without them fails, naming what is missing; with consentHeaders() it passes', async () => {
    expect((await run('open')).map((f) => [f.severity, f.value])).toEqual([
      ['error', "CSP frame-ancestors 'self'; Cache-Control missing"],
    ])
    expect((await run('framed')).map((f) => f.value)).toEqual(["CSP frame-ancestors 'self'"])
    expect(await run('safe')).toEqual([])
  }, 60_000)
  test('a sample whose rows post to # gives nothing and is not held', async () => {
    expect(await run('sample')).toEqual([])
  }, 60_000)
})

// A marketing page on text.marketing (D-22): on scale only when the run asks for that ladder (D-29).
describe('the layout rules in a browser (D-41, D-42)', () => {
  let found: Finding[]
  beforeAll(async () => {
    const r = await audit(
      options([`${base}/test/fixtures/layout.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    found = all(r).filter((f) =>
      [
        'control-gap',
        'control-text-centre',
        'stack-rhythm',
        'popover-anchor',
        'surface-distinct',
        'off-scale',
        'clip',
        'menu-row-inset',
      ].includes(f.rule),
    )
  }, 60_000)
  const of = (rule: string) => found.filter((f) => f.rule === rule).map((f) => f.selector)

  test("D-41's taste rules are warnings; D-42's basics (centred labels, the space scale, nothing cut) are errors", () => {
    const by = (rules: string[]) => found.filter((f) => rules.includes(f.rule))
    expect(
      by(['control-gap', 'stack-rhythm', 'popover-anchor', 'surface-distinct']).every(
        (f) => f.severity === 'warning',
      ),
    ).toBe(true)
    expect(by(['control-text-centre', 'off-scale', 'clip']).length).toBeGreaterThan(0)
    expect(
      by(['control-text-centre', 'off-scale', 'clip']).every((f) => f.severity === 'error'),
    ).toBe(true)
  })

  test("off-scale: 36px between two siblings; a browser's own heading margin (18.7px) in a section; not space shared out", () => {
    expect(of('off-scale').sort()).toEqual([
      'div#offscale',
      'section#divided',
      'section#painted',
      'section#plain',
    ])
  })

  test('clip: cut across and down, out of a painted box, past the window, a scroller with more below and no cue; not an ellipsis, a line clamp, a scroller with a local shadow or one sideways', () => {
    expect(
      found
        .filter((f) => f.rule === 'clip')
        .map((f) => [f.selector, f.value])
        .sort(),
    ).toEqual([
      [
        'div#cut',
        expect.stringMatching(/^"A label far too long for its box" cut by [\d.]+px at the end$/),
      ],
      ['div#cutdown', expect.stringMatching(/cut by [\d.]+px at the bottom$/)],
      ['div#scrolly', expect.stringMatching(/^[\d.]+px more below, and nothing shows it$/)],
      ['div#wide', expect.stringMatching(/^1\d\d(\.\d)?px past the window's end$/)],
      [
        'span#spill',
        expect.stringMatching(/^"Overflowing chip" out of its box by [\d.]+px at the end$/),
      ],
    ])
  })

  test('control-gap: Save on Remove in different containers', () => {
    expect(of('control-gap')).toEqual(['button#save | button#remove'])
  })

  test('control-text-centre: a label at the top of its box; an icon with a hidden label is measured by its glyph; descenders do not count', () => {
    expect(of('control-text-centre')).toEqual(['a#offcentre'])
  })

  test('stack-rhythm: the odd gap of three', () => {
    expect(
      found.filter((f) => f.rule === 'stack-rhythm').map((f) => [f.selector, f.value]),
    ).toEqual([['div#stack', '12px between div#stack > p and div#stack > p']])
  })

  test('surface-distinct: (1) the nearest painted ground, (2) four sides or nothing, (3) a pane paints, (4) nested cards skipped; a plain section is no region', () => {
    expect(of('surface-distinct').sort()).toEqual([
      'aside#divider',
      'div#clear',
      'div#flat',
      'section#painted',
    ])
  })

  test('popover-anchor: the probe opens each menu, a script-driven one found by aria-controls, and reports a popover with no trigger', () => {
    expect(
      found
        .filter((f) => f.rule === 'popover-anchor')
        .map((f) => [f.selector, f.value.split(';')[0]])
        .sort(),
    ).toEqual([
      [
        'details#far > div (trigger details#far > summary)',
        expect.stringMatching(/^\d+(\.\d)?px below its trigger$/),
      ],
      [
        'div#menu2 (trigger button#ctrl)',
        expect.stringMatching(/px (below|above) its trigger|outside its trigger's inline span/),
      ],
      ['div#orphan', 'no trigger found'],
    ])
  })

  test('menu-row-inset (D-76): in an open menu, a button 4px further in than the rows fails; one inset, or a content disclosure, passes', () => {
    expect(
      found
        .filter((f) => f.rule === 'menu-row-inset')
        .map((f) => [f.selector, f.severity, f.value]),
    ).toEqual([
      [
        'div > form > button (in details#inset-bad > div)',
        'error',
        "inset 8px at the start and 8px at the end; the menu's other rows 4px and 4px",
      ],
    ])
  })

  test("composites: a clear button in an input's box, an icon button in a combobox's wrapper, a framed segmented group", () => {
    expect(
      found.filter(
        (f) => f.rule === 'control-gap' && /#(q|clearq|combo|comboopen)\b|#seg/.test(f.selector),
      ),
    ).toEqual([])
  })
})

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

// A rich React app on shadcn (D-33): the stock components on @forspring/ui/shadcn.css pass; the same
// app with its copies restyled fails, under --rich-app, on each part, though every value is a token.
describe("a rich app's primitives (--rich-app)", () => {
  const slotOf = (f: Finding) => /data-slot="([^"]+)"\]$/.exec(f.selector)?.[1]

  test("shadcn's markup with its stock utilities, on theme.css and shadcn.css, passes at both widths and themes", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/shadcn.html`], { richApp: true, product: 'dataspring' }),
      browser,
    )
    expect(r.pages).toHaveLength(4)
    // its Reports h1 at 18 px is ladder-role's one review finding (D-208), pinned in that rule's own test
    expect(all(r).filter((f) => f.rule !== 'ladder-role')).toEqual([])
    expect(r.ok).toBe(true)
  }, 120_000)

  test('restyled copies fail on every off-family radius, height and size, naming the slot; without the flag they pass', async () => {
    const desk = { widths: [1280], themes: ['light' as const] }
    const without = await audit(options([`${base}/test/fixtures/shadcn-drift.html`], desk), browser)
    // the fixture's copies carry literal radii on purpose (a token's value as px): radius-consistency (D-130) rightly flags them, and
    // the restyled field and button disagree in radius and height, which control-radius and control-height (D-155) rightly flag; and
    // its 8px literal (the old input radius) is no longer a token value (radius.control is 3px), so the generic radius rule names it too
    // and ladder-role (D-208, review) reads its restyled headings
    const own = ['radius-consistency', 'control-radius', 'control-height', 'radius', 'ladder-role']
    expect(all(without).filter((f) => f.severity !== 'review' && !own.includes(f.rule))).toEqual([])

    const r = await audit(
      options([`${base}/test/fixtures/shadcn-drift.html`], { ...desk, richApp: true }),
      browser,
    )
    expect(r.ok).toBe(false)
    // the same literal radii also draw radius-consistency warnings (D-130); this test is about the primitive errors
    const found = all(r).filter((f) => !own.includes(f.rule))
    expect(found.every((f) => f.rule === 'primitive' && f.severity === 'error')).toBe(true)
    expect(found.map((f) => `${slotOf(f)}: ${f.value} (expected ${f.expected})`).sort()).toEqual([
      'badge: border-radius 6px (expected a pill (999px))',
      'button: border-radius 8px (expected 3px (--radius-control))',
      'button: font-size 14px (expected 15px (--text-content-body))',
      'button: min-height 36px, 36px tall (expected min-height 44px (--control-height))',
      'card: border-radius 10px (expected 6px (--radius-card))',
      'dialog-content: border-radius 6px (expected 10px (--radius-panel))',
      'dialog-title: font-size 18px (expected 21px (--text-content-h2))',
      'input: border-radius 6px (expected 3px (--radius-control))',
      'table-cell: font-size 12px (expected 14px (--text-chrome-body))',
    ])
  }, 120_000)
})

describe('rules on measurements', () => {
  const sc = {
    sizes: [11, 12, 13, 14, 15, 16, 18, 21, 30, 40],
    h1: [30, 40] as [number, number],
    radii: [0, 3, 6, 8, 10],
    palette: [[252, 252, 250]] as [number, number, number][],
    allowSpacing: [6],
  }
  const box = (o: object) => ({
    selector: 'div',
    gsi: false,
    radii: ['0px', '0px', '0px', '0px'],
    spacing: [],
    colours: [],
    ...o,
  })
  const run = (o: object, scale: Parameters<typeof findings>[1] = sc) =>
    findings(
      { texts: [], boxes: [], smallTargets: [], primaries: [], fonts: [], slots: [], ...o },
      scale,
      1280,
    )

  test('radius: pills, 50% and the four tokens pass; anything else fails', () => {
    expect(run({ boxes: [box({ radii: ['999px', '50%', '3px', '10px 6px'] })] })).toEqual([])
    expect(
      run({ boxes: [box({ radii: ['4px', '0px', '25%', '0px'] })] }).map((f) => f.value),
    ).toEqual(['4px 25%'])
  })

  test('spacing: multiples of 4 (negative too) and the allowlist pass', () => {
    expect(
      run({
        boxes: [
          box({
            spacing: [
              { prop: 'margin-top', px: -4 },
              { prop: 'gap', px: 6 },
              { prop: 'padding-left', px: 64 },
            ],
          }),
        ],
      }),
    ).toEqual([])
    expect(
      run({ boxes: [box({ spacing: [{ prop: 'padding-left', px: 7.5 }] })] }).map((f) => f.value),
    ).toEqual(['7.5px'])
  })

  test("type: h1 is fluid between its steps, other text is not; Google's button keeps Roboto", () => {
    const text = (o: object) => ({
      selector: 'p',
      size: 15,
      weight: 400,
      family: 'Archivo',
      h1: false,
      gsi: false,
      disabled: false,
      fg: [20, 21, 26, 1],
      bg: [252, 252, 250],
      ...o,
    })
    expect(run({ texts: [text({ h1: true, size: 34.5 })] })).toEqual([])
    expect(run({ texts: [text({ size: 34.5 })] }).map((f) => f.rule)).toEqual(['font-size'])
    expect(run({ texts: [text({ gsi: true, family: 'Roboto GSI', size: 14 })] })).toEqual([])
    expect(run({ texts: [text({ family: 'Roboto' })] }).map((f) => f.note)).toEqual([
      "Roboto belongs inside Google's button (.gsi) only",
    ])
  })

  test('type: the marketing ladder is on scale only when asked for, its fluid steps as ranges (D-29)', () => {
    const text = (o: object) => ({
      selector: 'p',
      size: 15,
      weight: 400,
      family: 'Archivo',
      h1: false,
      gsi: false,
      disabled: false,
      fg: [20, 21, 26, 1],
      bg: [252, 252, 250],
      ...o,
    })
    const ladder = marketingLadder(tokens.text.marketing)
    expect(ladder.ranges).toEqual([
      [30, 36],
      [48, 72],
    ])
    const marketing = {
      ...sc,
      sizes: [...new Set([...sc.sizes, ...ladder.sizes])].sort((x, y) => x - y),
      ranges: ladder.ranges,
      marketing: true,
    }
    const texts = [20, 24, 33.28, 60].map((size) => text({ size }))
    expect(run({ texts }, marketing)).toEqual([])
    expect(run({ texts }).map((f) => f.value)).toEqual(['20px', '24px', '33.28px', '60px'])
    // Between the ranges is still off scale.
    expect(run({ texts: [text({ size: 42 })] }, marketing).map((f) => f.expected)).toEqual([
      '11, 12, 13, 14, 15, 16, 18, 20, 21, 24, 30, 36, 40, 48, 72 px, 30 to 36 px, 48 to 72 px',
    ])
  })

  test("primitives: a slot's own token, the small size, the touch floor on a phone, a pill (D-33)", () => {
    const rich = {
      radius: tokens.radius,
      control: tokens.control,
      space: tokens.space,
      text: tokens.text,
    }
    const slot = (o: object) => ({
      selector: 'button',
      slot: 'button',
      size: 'default',
      radii: ['3px', '3px', '3px', '3px'],
      minHeight: 44,
      height: 44,
      fontSize: 15,
      ...o,
    })
    const check = (o: object, width = 1280) =>
      primitives([slot(o)], rich, width).map((f) => `${f.value} / ${f.expected}`)
    expect(check({})).toEqual([])
    // A 6px radius is a token, so the generic rule passes it; on a button it is the card's.
    expect(check({ radii: ['6px', '6px', '6px', '6px'] })).toEqual([
      'border-radius 6px / 3px (--radius-control)',
    ])
    expect(check({ size: 'sm', minHeight: 32, height: 32, fontSize: 13 })).toEqual([])
    expect(check({ size: 'icon-sm', minHeight: 32, height: 32, fontSize: 13 })).toEqual([])
    expect(check({ size: 'sm', minHeight: 32, height: 32, fontSize: 13 }, 380)).toEqual([
      'min-height 32px, 32px tall / min-height 44px (--control-touch, on a phone)',
    ])
    // A min-height can be right while a fixed height under it is not, and the other way round.
    expect(check({ height: 36 })).toEqual([
      'min-height 44px, 36px tall / min-height 44px (--control-height)',
    ])
    expect(check({ minHeight: 48, height: 48 })).toEqual([
      'min-height 48px, 48px tall / min-height 44px (--control-height)',
    ])
    expect(
      check({
        slot: 'badge',
        size: null,
        radii: ['33554400px', '33554400px', '33554400px', '33554400px'],
        minHeight: 20,
        height: 20,
        fontSize: 11,
      }),
    ).toEqual([])
    expect(
      check({
        slot: 'badge',
        size: null,
        radii: ['50%', '50%', '50%', '50%'],
        minHeight: 20,
        height: 20,
        fontSize: 11,
      }),
    ).toEqual(['border-radius 50% / a pill (999px)'])
    // A slot the family does not fix is the app's.
    expect(
      check({ slot: 'card-header', radii: ['4px', '0px', '0px', '0px'], fontSize: 17 }),
    ).toEqual([])
    expect(Object.keys(RICH_SLOTS)).toContain('dialog-content')
  })

  test('primitives are checked only under --rich-app', () => {
    const slots = [
      {
        selector: 'button',
        slot: 'button',
        size: null,
        radii: ['8px', '8px', '8px', '8px'],
        minHeight: 36,
        height: 36,
        fontSize: 14,
      },
    ]
    expect(run({ slots })).toEqual([])
    const rich = {
      ...sc,
      rich: {
        radius: tokens.radius,
        control: tokens.control,
        space: tokens.space,
        text: tokens.text,
      },
    }
    expect(run({ slots }, rich).map((f) => f.rule)).toEqual(['primitive', 'primitive', 'primitive'])
  })

  test('contrast: large text needs 3:1, alpha is composited, disabled text is exempt', () => {
    const text = (o: object) => ({
      selector: 'p',
      size: 15,
      weight: 400,
      family: 'Archivo',
      h1: false,
      gsi: false,
      disabled: false,
      bg: [255, 255, 255],
      ...o,
    })
    // #949494 on white is 3.03:1.
    expect(run({ texts: [text({ fg: [148, 148, 148, 1], size: 30 })] })).toEqual([])
    expect(run({ texts: [text({ fg: [148, 148, 148, 1] })] }).map((f) => f.rule)).toEqual([
      'contrast',
    ])
    expect(run({ texts: [text({ fg: [0, 0, 0, 0.3] })] }).map((f) => f.rule)).toEqual(['contrast'])
    expect(run({ texts: [text({ fg: [148, 148, 148, 1], disabled: true })] })).toEqual([])
  })

  test('dedupe counts repeats and puts errors first', () => {
    const f = (severity: Finding['severity']): Finding => ({
      rule: 'spacing',
      severity,
      selector: 'li',
      value: '6px',
      expected: '',
      note: '',
    })
    expect(dedupe([f('review'), f('error'), f('error')])).toEqual([
      { ...f('error'), count: 2 },
      f('review'),
    ])
  })
})

describe('layout rules on measurements (D-41, D-42)', () => {
  const t = layoutScale(tokens.rhythm, tokens.space)
  const none: LayoutObservations = {
    controls: [],
    composite: [],
    texts: [],
    stacks: [],
    regions: [],
    clips: [],
    forms: [],
  }
  const run = (o: Partial<LayoutObservations>) => layoutFindings({ ...none, ...o }, t)
  const b = (x: number, y: number, w: number, h: number) => ({ x, y, w, h })

  test('the thresholds come from the rhythm and space tokens', () => {
    expect(t.rhythm).toEqual([4, 8, 16, 24, 48])
    expect(t.space).toEqual([4, 8, 12, 16, 20, 24, 28, 32, 40, 44, 48, 64])
    expect(t.minGap).toBe(8)
    expect([t.anchorGap, t.fillStep, t.borderStep]).toEqual([8, 0.02, 0.04])
  })

  test('control-gap: 8px apart passes, side by side or stacked; touching, overlapping and 4px fail, one finding per pair', () => {
    const pair = (second: ReturnType<typeof b>) =>
      run({
        controls: [
          { selector: 'button.a', box: b(0, 0, 80, 44) },
          { selector: 'button.b', box: second },
        ],
      })
    expect(pair(b(88, 0, 80, 44))).toEqual([])
    expect(pair(b(0, 52, 80, 44))).toEqual([])
    // Saves in different containers count too: only the boxes matter.
    expect(pair(b(0, 44, 120, 44)).map((f) => [f.rule, f.selector, f.value])).toEqual([
      ['control-gap', 'button.a | button.b', 'touching (0px, one above the other)'],
    ])
    expect(pair(b(84, 0, 80, 44)).map((f) => f.value)).toEqual(['4px apart, side by side'])
    expect(pair(b(70, 10, 80, 44)).map((f) => f.value)).toEqual([
      'overlapping (-10px, overlapping)',
    ])
    // Diagonal neighbours overlap on neither axis.
    expect(pair(b(82, 46, 80, 44))).toEqual([])
  })

  test("control-gap: a composite's parts are one control", () => {
    const controls = [
      { selector: 'input', box: b(0, 0, 200, 44) },
      { selector: 'button.clear', box: b(160, 6, 32, 32) },
    ]
    expect(run({ controls }).length).toBe(1)
    expect(run({ controls, composite: [[0, 1]] })).toEqual([])
  })

  test('control-text-centre: the ink (cap top to baseline) in the middle of the padding box; above and below within 1px; several lines use their union; an error', () => {
    const text = (top: number, bottom: number, lines = 1) => ({
      selector: 'summary',
      inkTop: top,
      inkBottom: bottom,
      lines,
      boxTop: 1,
      boxBottom: 31,
    })
    // 11 above, 10 below: half a pixel off, the closest whole pixels allow.
    expect(run({ texts: [text(12, 21)] })).toEqual([])
    expect(run({ texts: [text(11, 21)] })).toEqual([])
    // D-81: macOS Chromium's 11.1 above and 10 below for ui's bar summary (0.55 px off) passes, as on Linux; a
    // label 1.5 px apart passes; a whole pixel off (9 above, 11 below, below) still fails.
    expect(
      run({
        texts: [
          { selector: 'summary', inkTop: 12.1, inkBottom: 22, lines: 1, boxTop: 1, boxBottom: 32 },
        ],
      }),
    ).toEqual([])
    expect(
      run({
        texts: [
          { selector: 'summary', inkTop: 12.5, inkBottom: 21, lines: 1, boxTop: 1, boxBottom: 31 },
        ],
      }),
    ).toEqual([])
    // Peter's day chip (D-42): 8 above, 12 below in a 31px box.
    const chip = run({
      texts: [{ selector: 'a.chip', inkTop: 8, inkBottom: 19, lines: 1, boxTop: 0, boxBottom: 31 }],
    })
    expect(chip.map((f) => [f.severity, f.value])).toEqual([
      ['error', '8px above the label, 12px below'],
    ])
    expect(run({ texts: [text(10, 20)] }).map((f) => f.value)).toEqual([
      '9px above the label, 11px below',
    ])
    expect(run({ texts: [text(4, 22, 2)] }).map((f) => f.value)).toEqual([
      '3px above the label, 9px below (2 lines)',
    ])
  })

  test("off-scale: a gap on the space scale (within 1px) or none passes; 36px fails; a grid's or shared-out gaps are not measured; an error", () => {
    const pair = (gap: number, laidOut = false, axis: 'block' | 'inline' = 'block') =>
      run({
        stacks: [
          {
            selector: 'div.s',
            axis,
            laidOut,
            children: [
              { selector: 'a', box: b(0, 0, 100, 20), autoBefore: false, autoAfter: false },
              axis === 'block'
                ? {
                    selector: 'b',
                    box: b(0, 20 + gap, 100, 20),
                    autoBefore: false,
                    autoAfter: false,
                  }
                : {
                    selector: 'b',
                    box: b(100 + gap, 0, 100, 20),
                    autoBefore: false,
                    autoAfter: false,
                  },
            ],
          },
        ],
      }).filter((f) => f.rule === 'off-scale')
    expect(pair(0)).toEqual([])
    expect(pair(16)).toEqual([])
    expect(pair(16.8)).toEqual([])
    expect(pair(17.2, false, 'inline').map((f) => [f.severity, f.value])).toEqual([
      ['error', '17.2px between a and b'],
    ])
    expect(pair(36).map((f) => f.value)).toEqual(['36px between a and b'])
    expect(pair(36, true)).toEqual([])
  })

  test('clip: cut, spill and viewport findings say what and where; errors', () => {
    const f = run({
      clips: [
        { selector: 'div.name', kind: 'cut', by: 12.5, sides: ['end'], text: 'Bager Holmen ApS' },
        { selector: 'a.chip', kind: 'spill', by: 3, sides: ['bottom'], text: 'Mon 17' },
        { selector: 'div.table', kind: 'viewport', by: 40, sides: ['end'], text: '' },
        { selector: 'div.day-grid', kind: 'scroll', by: 212, sides: ['bottom'], text: '' },
      ],
    })
    expect(f.map((x) => [x.rule, x.severity, x.selector, x.value])).toEqual([
      ['clip', 'error', 'div.name', '"Bager Holmen ApS" cut by 12.5px at the end'],
      ['clip', 'error', 'a.chip', '"Mon 17" out of its box by 3px at the bottom'],
      ['clip', 'error', 'div.table', "40px past the window's end"],
      ['clip', 'error', 'div.day-grid', '212px more below, and nothing shows it'],
    ])
  })

  test('stack-rhythm: equal gaps pass, rhythm tokens pass, one odd gap fails naming both neighbours', () => {
    const stack = (...ys: [number, number][]) => ({
      selector: 'main',
      axis: 'block' as const,
      laidOut: false,
      children: ys.map(([y, h], i) => ({
        selector: `p${i}`,
        box: b(0, y, 300, h),
        autoBefore: false,
        autoAfter: false,
      })),
    })
    expect(run({ stacks: [stack([0, 20], [32, 20], [64, 20])] })).toEqual([])
    expect(run({ stacks: [stack([0, 40], [56, 20], [100, 20], [144, 30])] })).toEqual([])
    expect(run({ stacks: [stack([0, 40], [56, 20], [88, 20])] }).map((f) => f.value)).toEqual([
      '12px between p1 and p2',
    ])
  })

  test("stack-rhythm: an auto margin's far end and another line of a wrapped row are not rhythm gaps", () => {
    const row = {
      selector: 'div.actions',
      axis: 'inline' as const,
      laidOut: false,
      children: [
        { selector: 'a', box: b(0, 0, 80, 44), autoBefore: false, autoAfter: false },
        { selector: 'b', box: b(88, 0, 80, 44), autoBefore: false, autoAfter: false },
        { selector: 'c', box: b(600, 0, 80, 44), autoBefore: true, autoAfter: false },
        { selector: 'd', box: b(0, 52, 80, 44), autoBefore: false, autoAfter: false },
      ],
    }
    expect(run({ stacks: [row] })).toEqual([])
  })

  describe('surface-distinct', () => {
    const paper: [number, number, number] = [246, 246, 244]
    const region = (o: object) => ({
      selector: 'div.card',
      fill: null,
      behind: paper,
      border: null,
      ...o,
    })

    test("a fill 0.02 L from the surface behind passes; today's white on the old paper fails without its border", () => {
      expect(oklabL([255, 255, 255]) - oklabL(paper)).toBeGreaterThan(0.025)
      expect(run({ regions: [region({ fill: [255, 255, 255] })] })).toEqual([])
      const old: [number, number, number] = [252, 252, 250]
      expect(
        run({ regions: [region({ fill: [255, 255, 255], behind: old })] }).map((f) => f.rule),
      ).toEqual(['surface-distinct'])
    })

    test("(1) the surface behind is what the page measured: a card on a card's ground is measured against it", () => {
      expect(
        run({ regions: [region({ fill: [255, 255, 255], behind: [255, 255, 255] })] }).map(
          (f) => f.value,
        ),
      ).toEqual(['fill 0.000 L, no four-sided border from the surface behind (#ffffff)'])
    })

    test('(2) a border counts when all four sides show at 0.04 L; the page reports none for a single side', () => {
      expect(
        run({ regions: [region({ fill: [252, 252, 250], border: [210, 212, 206] })] }),
      ).toEqual([])
      expect(
        run({ regions: [region({ fill: [252, 252, 250], border: [236, 236, 234] })] }).length,
      ).toBe(1)
      expect(run({ regions: [region({ fill: [247, 247, 245], border: null })] }).length).toBe(1)
    })

    test('(3) a region that paints nothing fails', () => {
      expect(run({ regions: [region({})] }).map((f) => f.value)).toEqual([
        'no fill, no four-sided border from the surface behind (#f6f6f4)',
      ])
    })
  })

  test('popover-anchor: next to its trigger, across its span, inside the window; flipped up is fine', () => {
    const pop = (box: ReturnType<typeof b>, trigger = b(16, 100, 100, 32)) =>
      popoverFindings(
        [
          {
            selector: 'div.bar-panel',
            trigger: 'summary',
            box,
            triggerBox: trigger,
            viewport: { w: 390, h: 800 },
            rows: [],
          },
        ],
        t,
      )
    expect(pop(b(16, 136, 288, 200))).toEqual([])
    expect(pop(b(16, 300, 288, 200), b(16, 504, 100, 32))).toEqual([])
    expect(pop(b(16, 700, 288, 200)).map((f) => f.value)).toEqual([
      "568px below its trigger; past the window's bottom",
    ])
    expect(pop(b(200, 136, 288, 200)).map((f) => f.value)).toEqual([
      "outside its trigger's inline span; past the window's end",
    ])
    // An open popover with nothing that names it is a finding, not nothing.
    const orphan = popoverFindings(
      [
        {
          selector: 'div#menu',
          trigger: null,
          box: b(16, 136, 288, 200),
          triggerBox: null,
          viewport: { w: 390, h: 800 },
          rows: [],
        },
      ],
      t,
    )
    expect(orphan.map((f) => [f.rule, f.selector, f.value])).toEqual([
      ['popover-anchor', 'div#menu', 'no trigger found'],
    ])
  })

  test("menu-row-inset (D-76): the inset most rows share is the menu's; a row more than 1px off it is an error", () => {
    const menu = (rows: [number, number][]) =>
      rowInsetFindings({
        selector: 'div.bar-panel',
        trigger: 'summary',
        box: b(16, 136, 288, 200),
        triggerBox: b(16, 100, 100, 32),
        viewport: { w: 390, h: 800 },
        rows: rows.map(([start, end], i) => ({ selector: `a#r${i}`, start, end })),
      })
    expect(
      menu([
        [4, 4],
        [4, 4],
        [4.8, 3.2],
      ]),
    ).toEqual([])
    expect(
      menu([
        [4, 4],
        [4, 4],
        [8, 8],
      ]).map((f) => [f.rule, f.severity, f.selector, f.value]),
    ).toEqual([
      [
        'menu-row-inset',
        'error',
        'a#r2 (in div.bar-panel)',
        "inset 8px at the start and 8px at the end; the menu's other rows 4px and 4px",
      ],
    ])
    // Only the end off (a toggle that stops short) is a finding too; one row alone has nothing to share.
    expect(
      menu([
        [4, 4],
        [4, 4],
        [4, 10],
      ]).map((f) => f.selector),
    ).toEqual(['a#r2 (in div.bar-panel)'])
    expect(menu([[8, 8]])).toEqual([])
    // A tie goes to the smaller inset: the panel's own padding, before anything added.
    expect(
      menu([
        [4, 4],
        [8, 8],
      ]).map((f) => f.selector),
    ).toEqual(['a#r1 (in div.bar-panel)'])
  })
})

describe('arguments', () => {
  const p = (...a: string[]) => parseArgs(a, tokens.products)

  test('sizes', () => {
    expect(parseSize('20kb')).toBe(20480)
    expect(parseSize('0')).toBe(0)
    expect(parseSize('1.5MB')).toBe(1572864)
    expect(parseSize('lots')).toBeNull()
  })

  test('flags', () => {
    const r = p(
      'http://127.0.0.1:8787/',
      '--budget-js=20kb',
      '--product',
      'sitespring',
      '--allow-spacing',
      '2,6px,10',
      '--format',
      'text',
    )
    expect(r).toMatchObject({
      format: 'text',
      opts: {
        urls: ['http://127.0.0.1:8787/'],
        budgetJs: 20480,
        product: 'sitespring',
        allowSpacing: [2, 6, 10],
      },
    })
  })

  test('refusals: usage is 64, a bad value is 2', () => {
    expect(p()).toMatchObject({ exit: 64, refusal: { ok: false, reason: 'usage' } })
    expect(p('http://x/', '--nope')).toMatchObject({ exit: 64, refusal: { reason: 'usage' } })
    expect(p('file:///tmp/a.html')).toMatchObject({ exit: 2, refusal: { reason: 'invalid_url' } })
    expect(p('http://x/', '--budget-js', 'big')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_budget' },
    })
    expect(p('http://x/', '--product', 'acme')).toMatchObject({
      exit: 2,
      refusal: { reason: 'unknown_product' },
    })
    expect(p('http://x/', '--allow-spacing', '2,,x')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_spacing' },
    })
    expect(p('http://x/', '--allow-status', '200')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_status' },
    })
    expect(p('http://x/', '--allow-status', '403,5o3')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_status' },
    })
    expect(p('http://x/', '--allow-status', '403, 503')).toMatchObject({
      opts: { allowStatus: [403, 503] },
    })
  })

  test('--marketing is a switch, off unless given (D-29)', () => {
    expect(p('http://x/')).toMatchObject({ opts: { marketing: false } })
    expect(p('http://x/', '--marketing', '--product', 'sitespring')).toMatchObject({
      opts: { marketing: true, product: 'sitespring' },
    })
    expect(p('http://x/', '--marketing=yes')).toMatchObject({
      exit: 64,
      refusal: { reason: 'usage' },
    })
  })

  test('--rich-app is a switch, off unless given (D-33)', () => {
    expect(p('http://x/')).toMatchObject({ opts: { richApp: false } })
    expect(p('http://x/', '--rich-app', '--product', 'dataspring')).toMatchObject({
      opts: { richApp: true, product: 'dataspring' },
    })
    expect(p('http://x/', '--rich-app=yes')).toMatchObject({
      exit: 64,
      refusal: { reason: 'usage' },
    })
  })

  test('single-page app flags (D-16)', () => {
    const r = p(
      'http://x/',
      '--allow-origin',
      'http://127.0.0.1:8788/',
      '--allow-origin=https://api.example.com',
      '--wait-for',
      'main h1',
      '--wait-timeout',
      '5000',
      '--settle',
      '250',
    )
    expect(r).toMatchObject({
      opts: {
        allowOrigins: ['http://127.0.0.1:8788', 'https://api.example.com'],
        waitFor: 'main h1',
        waitTimeout: 5000,
        settle: 250,
      },
    })
    expect(p('http://x/')).toMatchObject({
      opts: { allowOrigins: [], waitFor: undefined, waitTimeout: undefined, settle: undefined },
    })
    expect(p('http://x/', '--allow-origin', 'http://127.0.0.1:8788/api')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_origin' },
    })
    expect(p('http://x/', '--allow-origin', '127.0.0.1:8788')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_origin' },
    })
    expect(p('http://x/', '--settle', '1s')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_settle' },
    })
    expect(p('http://x/', '--wait-timeout', '0')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_wait_timeout' },
    })
    expect(p('http://x/', '--wait-for', ' ')).toMatchObject({
      exit: 2,
      refusal: { reason: 'invalid_wait_for' },
    })
  })

  test('--cookie-env reads the cookie from the environment and never repeats it', () => {
    const env = { AUDIT_COOKIE: 'sid=s3cr3t-value' }
    expect(
      parseArgs(['http://x/', '--cookie-env', 'AUDIT_COOKIE'], tokens.products, env),
    ).toMatchObject({ opts: { cookie: 'sid=s3cr3t-value' } })
    const unset = parseArgs(['http://x/', '--cookie-env', 'NOT_SET'], tokens.products, env)
    expect(unset).toMatchObject({ exit: 2, refusal: { reason: 'cookie_env_unset' } })
    // Someone passing the cookie itself instead of a variable name gets a refusal that does not echo it.
    const pasted = parseArgs(
      ['http://x/', '--cookie-env', 'sid=s3cr3t-value'],
      tokens.products,
      env,
    )
    expect(pasted).toMatchObject({ exit: 2, refusal: { reason: 'invalid_cookie_env' } })
    expect(JSON.stringify(pasted)).not.toContain('s3cr3t')
    expect(
      parseArgs(['http://x/', '--cookie-env', 'AUDIT_COOKIE'], tokens.products, {
        AUDIT_COOKIE: 'a=b\r\nX-Evil: 1',
      }),
    ).toMatchObject({ exit: 2, refusal: { reason: 'invalid_cookie' } })
  })

  test('the redactor takes out the cookie and each value, raw and URL-encoded', () => {
    const r = redactor('sid=a%2Bb.c; lang=da-dk')
    expect(r('Cookie: sid=a%2Bb.c; lang=da-dk')).toBe('Cookie: [redacted]')
    expect(r('token a+b.c and a%2Bb.c, lang da-dk')).toBe(
      'token [redacted] and [redacted], lang [redacted]',
    )
    expect(redactor(undefined)('sid=x')).toBe('sid=x')
  })
})

describe('the bin', () => {
  const run = (...args: string[]) =>
    promisify(execFile)(process.execPath, [join(root, 'dist/audit/cli.js'), ...args]).then(
      (r) => ({ code: 0, stdout: r.stdout }),
      (e: { code: number; stdout: string }) => ({ code: e.code, stdout: e.stdout }),
    )

  test('exit codes and the refusal shape', async () => {
    const usage = await run()
    expect(usage.code).toBe(64)
    expect(JSON.parse(usage.stdout)).toMatchObject({ ok: false, reason: 'usage' })
    expect((await run('ftp://example.com/')).code).toBe(2)
    expect((await run('--help')).stdout).toContain('ui-audit <url...>')
  })

  test('--cookie-env: audits a signed-in page, and the cookie is in neither output', async () => {
    const env = { ...process.env, AUDIT_COOKIE: SESSION }
    const out = await promisify(execFile)(
      process.execPath,
      [
        join(root, 'dist/audit/cli.js'),
        `${base}/private/dist/demo/`,
        '--cookie-env',
        'AUDIT_COOKIE',
        '--format',
        'text',
      ],
      { env },
    ).then(
      (r) => ({ code: 0, stdout: r.stdout, stderr: r.stderr }),
      (e: { code: number; stdout: string; stderr: string }) => e,
    )
    expect(out.stdout).toMatch(/private\/dist\/demo\/ {2}1280px light {2}ok/)
    expect(out.code).toBe(0)
    expect(out.stdout + out.stderr).not.toContain(SESSION.split(';')[0]!.split('=')[1]!)
  }, 180_000)

  test('a single-page app with its API on another port: --allow-origin, --cookie-env and --wait-for', async () => {
    const env = { ...process.env, AUDIT_COOKIE: SESSION }
    const url = `${base}/test/fixtures/spa.html?api=${api}`
    const out = await promisify(execFile)(
      process.execPath,
      [
        join(root, 'dist/audit/cli.js'),
        url,
        '--allow-origin',
        api,
        '--cookie-env',
        'AUDIT_COOKIE',
        '--wait-for',
        '#ready',
        '--format',
        'text',
      ],
      { env },
    ).then(
      (r) => ({ code: 0, stdout: r.stdout, stderr: r.stderr }),
      (e: { code: number; stdout: string; stderr: string }) => e,
    )
    expect(out.stdout).toContain('ok: no errors')
    expect(out.code).toBe(0)
    expect(out.stdout + out.stderr).not.toContain(SESSION.split(';')[0]!.split('=')[1]!)
  }, 180_000)

  test('audits the demo from dist/ and exits 0; the fixture exits 1', async () => {
    const ok = await run(`${base}/dist/demo/`)
    expect(ok.code).toBe(0)
    expect(JSON.parse(ok.stdout)).toMatchObject({ ok: true })
    const bad = await run(`${base}/test/fixtures/broken.html`, '--format', 'text')
    expect(bad.code).toBe(1)
    expect(bad.stdout).toContain('failed: see the errors above')
  }, 180_000)

  test("D-157: an author's basics finding fails the run by default (exit 1); a waiver for each with a real reason makes it pass (exit 0), listed with its reason", async () => {
    const url = `${base}/test/fixtures/hit-area.html`
    const first = await run(url)
    expect(first.code).toBe(1)
    const before = JSON.parse(first.stdout) as AuditResult
    const errors = before.pages.flatMap((p) => p.findings).filter((f) => f.severity === 'error')
    expect(errors.some((f) => f.rule === 'hit-area' && f.selector === 'button#dot')).toBe(true)
    expect(before.headline).toMatch(/^errors [1-9]\d*, warnings \d+, for review \d+, waived 0$/)
    const tmp = mkdtempSync(join(tmpdir(), 'ui-audit-waivers-'))
    try {
      const keys = [...new Set(errors.map((f) => `${f.rule}\n${f.selector}`))]
      const allow = join(tmp, 'allow.json')
      writeFileSync(
        allow,
        JSON.stringify(
          keys.map((k) => {
            const [rule, selector] = k.split('\n')
            return {
              rule,
              page: '/test/fixtures/hit-area.html',
              selector,
              reason: 'the fixture draws this fault on purpose to test the rule',
              owner: 'kit-tests',
              tick: 'kw133',
            }
          }),
        ),
      )
      const second = await run(url, '--allow', allow, '--format', 'text')
      expect(second.code).toBe(0)
      expect(second.stdout).toMatch(/^errors 0, warnings \d+, for review \d+, waived [1-9]\d*$/m)
      expect(second.stdout).toContain(
        'waived  hit-area /test/fixtures/hit-area.html button#dot: the fixture draws this fault on purpose to test the rule',
      )
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }, 240_000)
})

// D-130 (Peter, the brand guide's side-nav card and hero panel with different corners: "that should be lint-prevented"): a box
// surface's radius is a --radius-* token, read from the declaration in force; and two surfaces side by side share one radius.
describe('radius-consistency (D-130)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'radius-consistency')

  test('literal radii (the nav card, a 6px literal in a layer, a rem in a style attribute, a custom property holding a literal, a wide-screen @media rule, the nav card in a region frame) and pairs side by side (the nav card and hero panel, a card above a panel) are reported; tokens, aliases, calc(), an overridden literal, nested surfaces, controls, tags, avatars, marks, images, boxes that draw nothing, pseudo-elements, far surfaces (siblings too), a floating menu, a dialog drawn in flow and a link drawn as a button are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/radius-consistency.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'nav#side',
        `border-radius is 12px, declared "12px" (rule ".side-card"); the nearest token is --radius-panel (10px)`,
      ],
      [
        'error',
        'nav#side',
        `12px (card), beside section#hero at 10px (panel): siblings in one layout`,
      ],
      [
        'error',
        'div#note',
        `border-radius is 6px, declared "6px" (rule ".note-box"); the nearest token is --radius-card (6px)`,
      ],
      [
        'error',
        'div#inline',
        `border-radius is 8px, declared "0.5rem" (style attribute); the nearest token is --radius-tile (8px)`,
      ],
      [
        'error',
        'div#kit',
        `border-radius is 4px, declared "var(--kit-radius)" = "4px" (rule ".kit-pane"); the nearest token is --radius-control (3px)`,
      ],
      [
        'error',
        'div#wide',
        `border-radius is 5px, declared "5px" (rule ".wide-card"); the nearest token is --radius-card (6px)`,
      ],
      [
        'error',
        'article#upper',
        `6px (card), beside aside#lower at 10px (panel): one above the other in one column, within 48px`,
      ],
      [
        'error',
        'iframe#region > nav#frame-side',
        `border-radius is 12px, declared "12px" (rule ".side-card"); the nearest token is --radius-panel (10px)`,
      ],
    ])
    expect(f[0]!.expected).toBe('use var(--radius-card) (or the --radius-* token of that role)')
    expect(f[1]!.expected).toBe(
      'one radius for both: var(--radius-card) on nav#side and on section#hero (a box nested inside a surface may be smaller; side by side they match)',
    )
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/radius-consistency.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBe(8)
    expect(new Set(found(r).map((x) => x.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test("the nav card and hero panel both on var(--radius-card), the card and panel likewise, and the frame's card on the token give nothing, at 1280 and 380", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/radius-consistency-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-158: cards are flat (README: 1 px border, no drop shadow, no gradient; shadow only on what floats).
describe('card-flat (D-158)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'card-flat')

  test('a card with a drop shadow, one with a gradient, an inset 1px edge and an unfocused ring are reported, each naming its numbers and the token', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/card-flat-red.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((x) => [x.selector, x.value])).toEqual([
      [
        'section#shadow',
        'card "Pris" has box-shadow 0 8px 24px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)',
      ],
      [
        'section#gradient',
        'card "Plus" has a linear-gradient background; cards are flat (1 px --border, one plain fill): a gradient is not used on a card',
      ],
      [
        'section#inset',
        'card "Kant" has box-shadow inset 0 0 0 1px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)',
      ],
      [
        'section#ring',
        'card "Ring" has box-shadow 0 0 0 2px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)',
      ],
    ])
  }, 60_000)

  test('the same cards flat, a popover with the overlay shadow and the table wrap with its scroll cue give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/card-flat-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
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

// D-178: an img alt that says nothing (a file name, the src's file name, one generic word) is an error; axe proves only that an alt exists.
describe('alt-says-nothing (D-178)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'alt-says-nothing')

  test('a file name, a camera name, "Screenshot" and "Skærmbillede 2" as alt are errors that name the alt', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/alt-says-nothing-red.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((x) => [x.severity, x.selector, x.value])).toEqual([
      ['error', 'img#file', 'alt="acme-team-photo.png" is a filename'],
      ['error', 'img#camera', 'alt="IMG_0042" is a filename'],
      ['error', 'img#word', 'alt="Screenshot" is only a generic word'],
      ['error', 'img#danish', 'alt="Skærmbillede 2" is only a generic word'],
    ])
  }, 60_000)

  test('real alts, a generic word among others and an empty alt on a decorative image give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/alt-says-nothing-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-176: a status is never colour alone (README: "a status is text or an icon with a word").
describe('status-needs-word (D-176)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'status-needs-word')

  test('an empty pill, a bare dot in a table cell, a bare square and a bare kit mark are each reported with the number and the colour', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/status-needs-word-red.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'span#empty-tag',
        'an empty .tag pill carries a status by colour alone: put the word in it (or an icon with a label)',
      ],
      [
        'error',
        'span#cell-dot',
        'a 10 px red dot carries a status by colour alone: add the word (or an icon with a label)',
      ],
      [
        'error',
        'span#square',
        'a 12 px green square carries a status by colour alone: add the word (or an icon with a label)',
      ],
      [
        'error',
        'span#mark',
        'a 10 px green dot carries a status by colour alone: add the word (or an icon with a label)',
      ],
    ])
  }, 60_000)

  test('the same marks with a word beside them, a label, a shape, a swatch, a legend, data-slop-ok and a labelled icon give nothing, at 1280 and 380, light and dark', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/status-needs-word-green.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-179: an image is drawn at its own proportions (within 2 percent) unless object-fit is cover, contain or scale-down.
describe('stretched-image (D-179)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'stretched-image')

  test('a raster doll at 200 x 100, a squeezed logo and a stretched content svg are errors naming both ratios', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/stretched-image-red.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'img#doll',
        'image img#doll is drawn 200 x 100 px (ratio 2) but its natural size is 100 x 100 (ratio 1): it is stretched by 100 percent',
      ],
      [
        'error',
        'img#logo',
        'image img#logo is drawn 80 x 40 px (ratio 2) but its natural size is 160 x 40 (ratio 4): it is stretched by 50 percent',
      ],
      [
        'error',
        'svg#mark',
        'image svg#mark is drawn 120 x 60 px (ratio 2) but its natural size is 100 x 100 (ratio 1): it is stretched by 100 percent',
      ],
    ])
  }, 60_000)

  test('the same images at their own proportions, within 2 percent, or with object-fit cover, contain or scale-down, an svg file with a viewBox off-ratio and an aria-hidden svg none divider give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/stretched-image-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-200: a page with a header or nav starts its tab order with a working, visible skip link (brand/README.md section 9).
describe('skip-link (D-200)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'skip-link')
  const run = (name: string, widths = [1280]) =>
    audit(options([`${base}/test/fixtures/${name}.html`], { widths, themes: ['light'] }), browser)

  test('a header and nav with no skip link: the first tab stop is the logo', async () => {
    const f = found(await run('skip-link-missing'))
    expect(f.map((x) => [x.severity, x.selector, x.value, x.expected])).toEqual([
      [
        'error',
        'header.bar.bar-one-row > div.wrap.bar-inner > a.brand',
        'the first tab stop is <a> "Forspring", not a skip link: put <a class="skip" href="#main">Spring til indhold</a> first in body',
        'a skip link as the first tab stop (page() draws one)',
      ],
    ])
  }, 60_000)

  test('a skip link whose fragment names no element', async () => {
    const f = found(await run('skip-link-target'))
    expect(f.map((x) => [x.severity, x.value])).toEqual([
      ['error', 'skip link "Spring til indhold" points at #indhold, which is not on the page'],
    ])
  }, 60_000)

  test('a skip link parked off the window with no :focus rule', async () => {
    const f = found(await run('skip-link-hidden'))
    expect(f.map((x) => [x.severity, x.value])).toEqual([
      [
        'error',
        'skip link "Spring til indhold" stays off the window when focused (x -9999): show it on :focus',
      ],
    ])
  }, 60_000)

  test('a skip link that shows on focus but is only about 16 px tall gives the size message', async () => {
    const f = found(await run('skip-link-small'))
    expect(f.map((x) => [x.severity, x.selector, x.value, x.expected])).toEqual([
      [
        'error',
        'body > a.skip',
        expect.stringMatching(
          /^skip link "Spring til indhold" is only \d+ x \d+ px when focused \(24 px at least\): show it at full size on :focus$/,
        ),
        'a skip link that is inside the window and at least 24 px wide and tall on :focus',
      ],
    ])
  }, 60_000)

  test("the kit's skip link on a page audited at #end, scrolled to the bottom: nothing", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/skip-link-scrolled-green.html#end`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)

  test('a modal dialog open over a page whose skip link is hidden: nothing, the page behind is inert', async () => {
    expect(found(await run('skip-link-modal-green'))).toEqual([])
  }, 60_000)

  test("the kit's skip link, and a page with no header or nav, give nothing, at 1280 and 380", async () => {
    for (const name of ['skip-link-green', 'skip-link-nonav-green'])
      expect(found(await run(name, [1280, 380]))).toEqual([])
  }, 60_000)
})

// D-212: one language per page: a block of 6 words or more in the other language (da or en) is a review finding.
describe('one-language (D-212)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'one-language')
  const run = (pages: string[]) =>
    audit(options(pages, { widths: [1280], themes: ['light'] }), browser)

  test('a bare English paragraph on a Danish page is a review finding; the Danish one and the lang="en" quote are not', async () => {
    const r = await run([`${base}/test/fixtures/one-language-red.da.html`])
    expect(found(r).map((f) => [f.severity, f.selector, f.value])).toEqual([
      [
        'review',
        'p#bare',
        '<p> "We build your" reads as English on a Danish page (lang=da): translate it or mark it lang="en"',
      ],
    ])
  }, 60_000)

  test("an identifier, English terms in a Danish sentence, code, and an English page with 'at least' give nothing", async () => {
    const r = await run([
      `${base}/test/fixtures/one-language-green.da.html`,
      `${base}/test/fixtures/one-language-green.en.html`,
    ])
    expect(found(r).map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('the 29 kit pages, the demo index and the brand guide give no finding', async () => {
    const dir = join(process.cwd(), 'dist/demo/pages')
    const pages = readdirSync(dir)
      .filter((n) => n.endsWith('.html'))
      .map((n) => `${base}/dist/demo/pages/${n}`)
    const r = await run([...pages, `${base}/dist/demo/index.html`, `${base}/dist/demo/brand/`])
    expect(found(r).map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 300_000)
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

// D-135 (Peter, an app's task table: "Markér færdig" and "…" full size and stuck to the cell's top, every row as tall as the button;
// the "Fra møde" link on two lines with its chevron in a column of its own; the two buttons 0 px apart): three rules on a row's actions.
describe('row-action-size, orphan-glyph, button-gap (D-135)', () => {
  const RULES = ['row-action-size', 'orphan-glyph', 'button-gap']
  const found = (r: AuditResult) => all(r).filter((f) => RULES.includes(f.rule))

  test('the task table drawn wrong: tall or top-stuck row actions, a wrapping link with its chevron apart, uneven gaps', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-actions.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const f = found(r)
    expect(f.filter((x) => x.rule === 'row-action-size').map((x) => x.selector)).toEqual([
      'button#done-long',
      'button#more-long',
      'button#done-one',
      'button#more-one',
      'button#done-span',
      'button#more-span',
      'button#open-one',
    ])
    expect(f.filter((x) => x.rule === 'orphan-glyph').map((x) => x.selector)).toEqual([
      'a#go-wrap',
      'span#chev',
      'span#chev-low',
    ])
    expect(f.filter((x) => x.rule === 'button-gap').map((x) => x.selector)).toEqual([
      'button#more-long',
      'button#more-one',
      'button#more-span',
      'button#more-gaps',
    ])
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    const value = (rule: string, selector: string) =>
      f.find((x) => x.rule === rule && x.selector === selector)!.value
    // the full-size button beside one line: too tall and off the line's centre; the small "…" beside it: off the centre only
    expect(value('row-action-size', 'button#done-one')).toBe(
      `"Mark done" 44px tall; the row's text is one line (line-height 23.3px, 23.3px in all), so a control in the row is at most 33px (the text's height plus the 32px small button's 8.8px over one line, + 1); its centre is 10.5px below the centre of the row's first text line (44px tall, line-height 23.3px)`,
    )
    expect(value('row-action-size', 'button#more-one')).toBe(
      `"…" its centre is 10.5px below the centre of the row's first text line (32px tall, line-height 23.3px)`,
    )
    // beside text of several lines the 44 px button fits (no size), but stuck to the top it is on neither the first line nor the middle
    expect(value('row-action-size', 'button#done-long')).toBe(
      `"Mark done" its centre is 10.5px below the centre of the row's first text line and 12.8px above the middle of its text (44px tall, line-height 23.3px)`,
    )
    expect(value('row-action-size', 'button#open-one')).toBe(
      `"Open" 44px tall; the row's text is one line (line-height 23.3px, 23.3px in all), so a control in the row is at most 33px (the text's height plus the 32px small button's 8.8px over one line, + 1)`,
    )
    const size = f.find((x) => x.selector === 'button#done-one')!
    expect(size.expected).toContain('use the small button (class small) in rows')
    expect(size.note).toContain("a row's height comes from its content")
    expect(value('orphan-glyph', 'a#go-wrap')).toBe(
      `"›" (the ::after of a#go-wrap) beside "Weekly 23 Nov", which wraps onto 2 lines`,
    )
    expect(value('orphan-glyph', 'span#chev')).toBe(
      `"›" beside "Weekly 30 Nov", which wraps onto 2 lines`,
    )
    expect(value('orphan-glyph', 'span#chev-low')).toMatch(
      /^"›" 2\d(\.\d)?px below the centre of the line of "Weekly 14 Dec" before it, outside that line's box \(line-height 23\.3px\)$/,
    )
    expect(f.find((x) => x.selector === 'a#go-wrap')!.expected).toBe(
      'keep link and glyph on one line (white-space: nowrap on the link cell)',
    )
    expect(value('button-gap', 'button#more-long')).toBe(`0px after "Mark done" (button#done-long)`)
    expect(value('button-gap', 'button#more-span')).toBe(`3px after "Mark done" (button#done-span)`)
    expect(value('button-gap', 'button#more-gaps')).toBe(
      `11px after "Edit" (button#edit-gaps); the group's other gaps: 8px`,
    )
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-actions.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBeGreaterThan(0)
    expect(new Set(found(r).map((x) => x.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test("the task table drawn right (small buttons in one .actions group, nowrap link cells, ui's cells as they come) gives nothing, at 1280 and 380", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-actions-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.rule} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("ui's own demo pages and test fixtures of ui's components have no finding, at 380 and 1280, light and dark", async () => {
    const pages = [
      'connect.en',
      'org-picker.en',
      'choose-org.en',
      'delete-site.en',
      'no-org.en',
      'lead.en',
    ].map((p) => `${base}/dist/demo/pages/${p}.html`)
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          ...pages,
          `${base}/test/fixtures/list-baseline.html`,
          `${base}/test/fixtures/phone-rows.html`,
        ],
        { widths: [380, 1280], themes: ['light', 'dark'] },
      ),
      browser,
    )
    expect(
      found(r).map((f) => `${f.rule} ${f.selector} @${f.width} ${f.theme}: ${f.value}`),
    ).toEqual([])
  }, 300_000)
})

// hit-area (D-138): at 560 px and under (or on a coarse pointer) every control's hit area is 44 x 44 px. ui's small, ghost and
// icon-only buttons and chips take it from an invisible ::after, not from a grown drawn box.
describe('hit-area (D-138)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'hit-area')

  test("a product's own tiny buttons (a 24 px square, a 28 px icon, two 20 px buttons 2 px apart) are errors at 380 (D-157), and not found at 1280", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/hit-area.html`], { widths: [380, 1280], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}`)).toEqual([
      '380 button#dot',
      '380 button#icon',
      '380 button#t1',
      '380 button#t2',
    ])
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
    const dot = found(r).find((f) => f.selector === 'button#dot')!
    expect(dot.value).toBe(
      '"Pick colour" drawn 24 x 24px; its hit area is under 44px on the right and top and bottom (the 44 x 44px around its centre is not its own there)',
    )
    expect(dot.expected).toContain('a hit area of at least 44 x 44px')
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/hit-area.html`], {
        widths: [380],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBe(4)
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test('ui\'s small, ghost, icon-only buttons, chips and a row\'s "..." give nothing, at 380 and 1280, light and dark', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/hit-area-green.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("the kit keeps the drawn box of a small button at 380 and gives it a 44 px hit area, borderless for a row's menu", async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 800 } })
    await page.goto(`${base}/test/fixtures/hit-area-green.html`)
    const m = await page.evaluate(() => {
      const box = (id: string) => {
        const el = document.getElementById(id)!
        const r = el.getBoundingClientRect()
        const a = getComputedStyle(el, '::after')
        return {
          w: Math.round(r.width),
          h: Math.round(r.height),
          after: { w: parseFloat(a.width), h: parseFloat(a.height) },
          border: getComputedStyle(el).borderTopColor,
        }
      }
      return {
        done: box('done'),
        edit: box('edit'),
        share: box('share'),
        more: box('more'),
        ghost: box('ghost'),
        chip: box('chip'),
      }
    })
    await page.close()
    expect(m.done.h).toBe(44)
    expect(m.edit.h).toBe(32)
    expect(m.edit.after.h).toBe(44)
    expect(m.share.h).toBe(32)
    expect(m.more.w).toBe(32)
    expect(m.more.h).toBe(32)
    expect(m.more.after).toEqual({ w: 41, h: 44 })
    expect(m.more.border).toBe('rgba(0, 0, 0, 0)')
    expect(m.chip.h).toBe(32)
    expect(m.chip.after.h).toBe(44)
  }, 60_000)

  test("neighbouring hit areas stop at the middle of the gap, a menu sits on the title line, icon-only is square, chips are the kit's gap apart (D-138 review)", async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 1000 } })
    await page.goto(`${base}/test/fixtures/hit-area-green.html`)
    const r = await page.evaluate(() => {
      const box = (id: string) => {
        const b = document.getElementById(id)!.getBoundingClientRect()
        return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }
      }
      const hit = (x: number, y: number) => document.elementFromPoint(x, y)?.id ?? null
      const e = box('a-edit'),
        x = box('a-x')
      const cy = e.y + e.h / 2
      const li = box('l-two'),
        menu = box('l-menu'),
        name = document.querySelector('#l-two .name')!.getBoundingClientRect()
      const one = box('l-menu1'),
        oneRow = box('l-one')
      const c1 = box('chip'),
        c2 = box('chip2')
      const m1 = box('l-menu'),
        m2 = box('l-menu1')
      const reach = (b: { x: number; y: number; w: number; h: number }, id: string) => {
        const cx = b.x + b.w / 2,
          cy = b.y + b.h / 2
        return {
          l: hit(cx - 22 + 0.5, cy),
          r: hit(cx + 22 - 0.5, cy),
          t: hit(cx, cy - 21.5),
          b: hit(cx, cy + 21.5),
          id,
          w: b.w,
          h: b.h,
        }
      }
      return {
        edit: e,
        x,
        gap: x.x - e.r,
        editEdge: hit(e.r - 1, cy),
        xOverhang: hit(x.x - 2, cy),
        xFar: hit(x.x - 5, cy),
        editFar: hit(e.r + 3, cy),
        menuCentre: menu.y + menu.h / 2,
        nameCentre: name.y + name.height / 2,
        liMid: li.y + li.h / 2,
        oneCentre: one.y + one.h / 2,
        oneRowMid: oneRow.y + oneRow.h / 2,
        chipGap: c2.x - c1.r,
        bx: box('b-x'),
        bdone: box('b-done'),
        menuAlone: reach(m1, 'l-menu'),
        menuBesideOpen: reach(m2, 'l-menu1'),
      }
    })
    await page.close()
    expect(Math.round(r.gap)).toBe(8)
    // the × takes the taps 2 px outside its box, Edit its own edge; neither reaches the middle of the 8 px gap
    expect(r.editEdge).toBe('a-edit')
    expect(r.xOverhang).toBe('a-x')
    expect(r.xFar).not.toBe('a-x')
    expect(r.editFar).not.toBe('a-edit')
    // an icon-only button is a square, stretched to 44 in a row with a default button or at its own 32
    expect(Math.round(r.x.w)).toBe(Math.round(r.x.h))
    expect(Math.round(r.bx.w)).toBe(44)
    expect(Math.round(r.bx.h)).toBe(44)
    // a two-line row's menu is centred on the first line, a one-line row's on the row
    expect(Math.abs(r.menuCentre - r.nameCentre)).toBeLessThan(1)
    expect(r.menuCentre).toBeLessThan(r.liMid - 5)
    expect(Math.abs(r.oneCentre - r.oneRowMid)).toBeLessThan(1)
    expect(Math.round(r.chipGap)).toBe(8)
    // the last control of a row takes the full 44 x 44 on its outer side, with and without an Open button beside it
    for (const m of [r.menuAlone, r.menuBesideOpen]) {
      expect(m.w).toBe(32)
      expect(m.h).toBe(32)
      expect([m.r, m.t, m.b], m.id).toEqual([m.id, m.id, m.id])
    }
    expect(r.menuAlone.l).toBe('l-menu') // nothing before it: 22 px on both sides
    expect(r.menuBesideOpen.l).not.toBe('l-open') // the side facing Open stops at the half gap
  }, 60_000)

  test("ui's own demo pages have no hit-area finding at 380", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// looks-like-control (D-138, RCA D3): a box with a border and the button's radius that is no control.
describe('looks-like-control (D-138)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'looks-like-control')

  test("the org's bordered chip with the button's radius that does nothing, and a bordered status word, are errors with or without --basics-error (D-157)", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}`)).toEqual([
      '1280 span#mark',
      '1280 span#state',
      '380 span#mark',
      '380 span#state',
    ])
    expect(found(r)[0]!.value).toMatch(
      /^a span that is no control is drawn as one: a 1px border and a 3px radius \(the button's\), \d+(\.\d)? x \d+(\.\d)?px$/,
    )
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
    const e = await audit(
      options([`${base}/test/fixtures/looks-like-control.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(new Set(found(e).map((f) => f.severity))).toEqual(new Set(['error']))
    expect(e.ok).toBe(false)
  }, 60_000)

  test('orgBadge, a tag, a chip, a card, a button and a link give nothing, at 1280 and 380, light and dark', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control-green.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("the kit's segmented control (a bordered box of real radios and their labels) gives nothing, at 1280 and 380, light and dark (D-171)", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control-segmented.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('a segmented look made of spans, a styled div and a radio box holding a stray span are still errors (D-171)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control-segmented-fake.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => f.selector)).toEqual([
      'span#fake-seg',
      'div#fake-btn',
      'span#fake-radio-seg',
    ])
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test("the kit's bare icon control has no border, a wash on hover and a 44 px hit area at 380; the badge has no border and no button radius", async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 800 } })
    await page.goto(`${base}/test/fixtures/looks-like-control-green.html`)
    const m = await page.evaluate(() => {
      const bare = document.querySelector('button.bare')!
      const badge = document.querySelector('.org-mark')!
      const bs = getComputedStyle(bare),
        ms = getComputedStyle(badge),
        a = getComputedStyle(bare, '::after')
      const r = bare.getBoundingClientRect()
      return {
        border: bs.borderTopColor,
        bg: bs.backgroundColor,
        w: Math.round(r.width),
        h: Math.round(r.height),
        after: [parseFloat(a.width), parseFloat(a.height)],
        badgeBorder: ms.borderTopWidth,
        badgeRadius: ms.borderTopLeftRadius,
        badgeCursor: ms.cursor,
      }
    })
    await page.close()
    expect(m.border).toBe('rgba(0, 0, 0, 0)')
    expect(m.bg).toBe('rgba(0, 0, 0, 0)')
    expect([m.w, m.h]).toEqual([32, 32])
    expect(m.after[1]).toBe(44)
    expect(m.badgeBorder).toBe('0px')
    expect(m.badgeRadius).not.toBe('3px')
    expect(m.badgeRadius).not.toBe('999px') // the avatar is the circle; the org mark is a tile
    expect(m.badgeCursor).toBe('default')
  }, 60_000)

  test("ui's own demo and button inventory have no looks-like-control finding at 380 and 1280", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// The phone filter's kit pieces (D-139): sheet(), .filter-groups, .chip-row, .badge.
describe('the phone filter: sheet, filter groups, chip row, badge (D-139)', () => {
  const open = async (width: number, height: number, query = '') => {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.goto(`${base}/test/fixtures/filter-sheet.html${query}`)
    return page
  }

  test('at 390 the sheet is anchored at the bottom, full width, top corners rounded, at most 85dvh, its body scrolls and its header and footer stay', async () => {
    const page = await open(390, 700, '?open')
    const m = await page.evaluate(() => {
      const q = (s: string) => document.querySelector(s) as HTMLElement
      const sh = q('dialog.sheet').getBoundingClientRect(),
        body = q('.sheet-body'),
        head = q('.sheet-header').getBoundingClientRect(),
        foot = q('.sheet-footer').getBoundingClientRect()
      const cs = getComputedStyle(q('dialog.sheet'))
      return {
        top: sh.top,
        bottom: sh.bottom,
        w: sh.width,
        h: sh.height,
        iw: innerWidth,
        ih: innerHeight,
        scrolls: body.scrollHeight > body.clientHeight + 1,
        overflowY: getComputedStyle(body).overflowY,
        tl: cs.borderTopLeftRadius,
        bl: cs.borderBottomLeftRadius,
        headTop: head.top,
        footBottom: foot.bottom,
        applyW: q('.sheet-footer > :first-child').getBoundingClientRect().width,
        clearW: q('.sheet-footer > :last-child').getBoundingClientRect().width,
      }
    })
    await page.close()
    expect(Math.abs(m.bottom - m.ih)).toBeLessThan(1)
    expect(Math.round(m.w)).toBe(m.iw)
    expect(m.h).toBeLessThanOrEqual(m.ih * 0.85 + 1)
    expect(m.scrolls).toBe(true)
    expect(m.overflowY).toBe('auto')
    expect(parseFloat(m.tl)).toBeGreaterThan(0)
    expect(parseFloat(m.bl)).toBe(0)
    // the header is the sheet's top and the footer its bottom: they did not scroll away
    expect(Math.abs(m.headTop - m.top)).toBeLessThan(2)
    expect(Math.abs(m.footBottom - m.bottom)).toBeLessThan(1)
    // the footer shares its row: the primary button fills it, the ghost keeps its own width
    expect(m.applyW).toBeGreaterThan(m.clearW)
  }, 60_000)

  test("at 1280 the sheet is the centred dialog's card, not full width", async () => {
    const page = await open(1280, 800, '?open')
    const m = await page.evaluate(() => {
      const r = document.querySelector('dialog.sheet')!.getBoundingClientRect()
      return { l: r.left, r: r.right, w: r.width, iw: innerWidth }
    })
    await page.close()
    expect(m.w).toBeLessThan(m.iw / 2)
    expect(Math.abs(m.l - (m.iw - m.r))).toBeLessThan(2)
  }, 60_000)

  test('every filter group has its label above its chips at 390 and 1280, in the same type and gap; the chips wrap', async () => {
    for (const width of [390, 1280]) {
      const page = await open(width, 800, '?open')
      const groups = await page.evaluate(() =>
        [...document.querySelectorAll('.filter-group')].map((g) => {
          const l = g.querySelector('.filter-group-label')!,
            ls = getComputedStyle(l)
          const chips = [...g.querySelectorAll('.chip')].map((c) => c.getBoundingClientRect())
          const gap = getComputedStyle(g.querySelector('ul')!).columnGap
          const tops = [...new Set(chips.map((c) => Math.round(c.top)))].sort((x, y) => x - y)
          return {
            above: l.getBoundingClientRect().bottom <= Math.min(...chips.map((c) => c.top)) + 0.5,
            font: ls.fontSize + ls.fontWeight,
            gap,
            lines: tops.length,
            pitch: tops.length > 1 ? tops[1]! - tops[0]! : 44,
            colour: ls.color,
          }
        }),
      )
      await page.close()
      expect(groups).toHaveLength(6)
      expect(
        groups.every((g) => g.above),
        `${width}`,
      ).toBe(true)
      expect(new Set(groups.map((g) => g.font)).size).toBe(1)
      expect(new Set(groups.map((g) => g.gap))).toEqual(new Set(['8px']))
      if (width === 390) expect(groups.some((g) => g.lines > 1)).toBe(true)
      // on a touch width the lines of a wrapped group are 44 px apart (32 drawn + 12): the 44 px hit areas meet and never overlap
      if (width === 390) for (const g of groups) expect(g.pitch).toBeGreaterThanOrEqual(44)
      expect(new Set(groups.map((g) => g.colour)).size).toBe(1)
    }
  }, 60_000)

  test('the chip row is one line that scrolls sideways at 390; the Filter button is drawn small with a 44 px hit area and its badge is hidden at 0', async () => {
    const page = await open(390, 700)
    const m = await page.evaluate(() => {
      const row = document.getElementById('row')!,
        chips = [...row.querySelectorAll('.chip')].map((c) =>
          Math.round(c.getBoundingClientRect().top),
        )
      const f = document.getElementById('filter-open')!,
        fa = getComputedStyle(f, '::after')
      return {
        oneLine: new Set(chips).size === 1,
        scrolls: row.scrollWidth > row.clientWidth + 1,
        overflowX: getComputedStyle(row).overflowX,
        h: Math.round(f.getBoundingClientRect().height),
        after: parseFloat(fa.height),
        count: getComputedStyle(document.getElementById('count')!).display,
        zero: getComputedStyle(document.getElementById('zero')!).display,
      }
    })
    await page.close()
    expect(m.oneLine).toBe(true)
    expect(m.scrolls).toBe(true)
    expect(m.overflowX).toBe('auto')
    expect(m.h).toBe(32)
    expect(m.after).toBe(44)
    expect(m.count).not.toBe('none')
    expect(m.zero).toBe('none')
  }, 60_000)

  test("the Filter and Sort buttons and the sheet's close x take taps 22 px from their centre (a 44 px hit area on a 32 px box); the chip row starts on the page gutter", async () => {
    const page = await open(390, 700)
    const m = await page.evaluate(() => {
      const reach = (el: Element) => {
        const b = el.getBoundingClientRect(),
          cx = b.x + b.width / 2,
          cy = b.y + b.height / 2
        const own = (p: Element | null) => !!p && (el.contains(p) || p.contains(el))
        return {
          up: own(document.elementFromPoint(cx, cy - 21.5)),
          down: own(document.elementFromPoint(cx, cy + 21.5)),
          h: Math.round(b.height),
        }
      }
      const row = document.getElementById('row')!.getBoundingClientRect(),
        main = document.querySelector('main')!,
        pad = parseFloat(getComputedStyle(main).paddingLeft)
      return {
        filter: reach(document.getElementById('filter-open')!),
        sort: reach(document.getElementById('none')!),
        rowLeft: row.left,
        pad,
      }
    })
    expect(m.filter).toEqual({ up: true, down: true, h: 32 })
    expect(m.sort).toEqual({ up: true, down: true, h: 32 })
    expect(m.rowLeft).toBe(m.pad)
    expect(m.pad).toBeGreaterThanOrEqual(16)
    await page.evaluate(() => (document.getElementById('filter') as HTMLDialogElement).showModal())
    const x = await page.evaluate(() => {
      const el = document.querySelector('.sheet-header button')!,
        b = el.getBoundingClientRect(),
        cx = b.x + b.width / 2,
        cy = b.y + b.height / 2,
        own = (p: Element | null) => !!p && (el.contains(p) || p.contains(el))
      const g = el.querySelector('svg')!.getBoundingClientRect(),
        s = document.querySelector('dialog.sheet')!.getBoundingClientRect()
      return {
        l: own(document.elementFromPoint(cx - 21.5, cy)),
        r: own(document.elementFromPoint(cx + 21.5, cy)),
        u: own(document.elementFromPoint(cx, cy - 21.5)),
        d: own(document.elementFromPoint(cx, cy + 21.5)),
        boxGap: s.right - b.right,
        glyph: g.width,
      }
    })
    await page.close()
    expect([x.l, x.r, x.u, x.d]).toEqual([true, true, true, true])
    expect(Math.round(x.boxGap)).toBe(20) // the header's 20px gutter (a phone sheet has no side border): the 32px box ends on it
  }, 60_000)

  test('ui-audit with --basics-error finds nothing on the page closed and the sheet open, at 390 and 1280', async () => {
    const r = await audit(
      options(
        [`${base}/test/fixtures/filter-sheet.html`, `${base}/test/fixtures/filter-sheet.html?open`],
        { widths: [390, 1280], themes: ['light'], basicsError: true },
      ),
      browser,
    )
    expect(all(r).map((f) => `${f.width} ${f.rule} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// D-144: the look rules (hit-area, looks-like-control, bar-overlap, bar-one-look) are errors on what the platform draws (the kit's bar, a
// part marked data-platform-*, an element carrying only the kit's own classes) and stay advice on an author's own element, whatever
// --basics-error says. Computed boxes, styles and classes only.
describe('platform-drawn parts are errors (D-144)', () => {
  const fixture = () => `${base}/test/fixtures/platform-errors.html`
  const sev = (r: AuditResult, rule: string) =>
    Object.fromEntries(
      all(r)
        .filter((f) => f.rule === rule)
        .map((f) => [f.selector.split(' > ').pop()!, f.severity]),
    )

  test("hit-area: the bar's, the panel's and the kit-classed control are errors marked platform; the author's button is an error too (D-157), not marked", async () => {
    const r = await audit(options([fixture()], { widths: [380], themes: ['light'] }), browser)
    expect(sev(r, 'hit-area')).toEqual({
      'button#bar-tiny': 'error',
      'button#panel-tiny': 'error',
      'button#kit-tiny': 'error',
      summary: 'error',
      'button#author-dot': 'error',
    })
    expect(
      all(r)
        .filter((f) => f.rule === 'hit-area' && !f.selector.endsWith('#author-dot'))
        .every((f) => f.platform === true),
    ).toBe(true)
    expect(all(r).find((f) => f.selector.endsWith('#author-dot'))!.platform).toBeUndefined()
  }, 60_000)

  test('hit-area (D-198): a 24px .menu-item in .menu-panel, a bare .menu-item, .menu-item-danger and .tab, and a tab in .tab-list are errors marked platform', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/platform-menu-errors.html`], {
        widths: [380],
        themes: ['light'],
      }),
      browser,
    )
    const hits = all(r).filter((f) => f.rule === 'hit-area')
    expect(hits.map((f) => f.selector.split(' > ').pop()!).sort()).toEqual([
      'button#bare-danger',
      'button#bare-row',
      'button#bare-tab',
      'button#list-tab',
      'button#panel-row',
    ])
    expect(hits.every((f) => f.severity === 'error' && f.platform === true)).toBe(true)
  }, 60_000)

  test("looks-like-control: the bar's, the panel's and the author's boxes are errors without the flag (D-157)", async () => {
    const r = await audit(options([fixture()], { widths: [380], themes: ['light'] }), browser)
    expect(sev(r, 'looks-like-control')).toEqual({
      'span#bar-mark': 'error',
      'span#panel-mark': 'error',
      'span#author-mark': 'error',
    })
  }, 60_000)

  test("--basics-error changes nothing: the author's elements are errors", async () => {
    const r = await audit(
      options([fixture()], { widths: [380], themes: ['light'], basicsError: true }),
      browser,
    )
    expect(sev(r, 'hit-area')['button#author-dot']).toBe('error')
    expect(sev(r, 'looks-like-control')['span#author-mark']).toBe('error')
  }, 60_000)

  test('a bar item that overlaps another stays an error without the flag, and says platform', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/bar-one-look-red.html`], {
        widths: [320],
        themes: ['light'],
      }),
      browser,
    )
    const f = all(r).filter((x) => x.rule === 'bar-overlap' || x.rule === 'bar-one-look')
    expect(f.length).toBeGreaterThan(0)
    expect(f.every((x) => x.severity === 'error' && x.platform === true)).toBe(true)
  }, 60_000)
})

// one-sided-border (D-144): no accent bar. A box with a border on one side only, 2 px or wider in any colour or coloured at any width, is
// an error on a platform-drawn part and a warning on an author's element.
describe('one-sided-border (D-144)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'one-sided-border')
  const red = () => `${base}/test/fixtures/one-sided-border.html`
  const green = () => `${base}/test/fixtures/one-sided-border-green.html`

  test('an amber left bar, a grey 4px quote bar, a 3px primary top bar a coloured 1px line, and a 1px neutral inline-start line on a padded quote (with or without a fill) are errors on author boxes (D-157); the kit notice turned into a bar is an error marked platform', async () => {
    const r = await audit(options([red()], { widths: [1280], themes: ['light'] }), browser)
    expect(
      Object.fromEntries(found(r).map((f) => [f.selector.split(' > ').pop()!, f.severity])),
    ).toEqual({
      'div#amber': 'error',
      'blockquote#quote': 'error',
      'div#top': 'error',
      'div#thin': 'error',
      'p#qline': 'error',
      'div#qbox': 'error',
      'div#bar-notice': 'error',
    })
    expect(found(r).find((f) => f.selector.endsWith('#bar-notice'))!.platform).toBe(true)
  }, 60_000)

  test("--basics-error changes nothing: the author's bars are errors", async () => {
    const r = await audit(
      options([red()], { widths: [1280], themes: ['light'], basicsError: true }),
      browser,
    )
    expect(found(r).length).toBe(7)
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test("a 1px neutral divider, the bar's product-word divider, list and footer rules, a tab underline, a bordered card, table rules and the kit's notices (every tone) give nothing, light and dark", async () => {
    const r = await audit(
      options([green()], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("the kit's notices draw a full border and a background in every tone, never a bar", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    await page.goto(green())
    const m = await page.evaluate(() =>
      ['n-info', 'n-success', 'n-warning', 'n-error'].map((id) => {
        const st = getComputedStyle(document.getElementById(id)!)
        const w = [
          st.borderTopWidth,
          st.borderRightWidth,
          st.borderBottomWidth,
          st.borderLeftWidth,
        ].map(parseFloat)
        return {
          id,
          sides: w.filter((x) => x >= 1).length,
          bg: st.backgroundColor !== 'rgba(0, 0, 0, 0)',
        }
      }),
    )
    await page.close()
    expect(m).toEqual(
      ['n-info', 'n-success', 'n-warning', 'n-error'].map((id) => ({ id, sides: 4, bg: true })),
    )
  }, 60_000)

  test("ui's own demo and button inventory have no one-sided-border finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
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

// block-gap (D-159): the drawn gap between consecutive blocks is a rhythm token, and one container keeps one token. A warning
// (the one basics rule that is not an error), until the count per product is known.
describe('block-gap (D-159)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'block-gap')
  const fixture = (name: string) => `${base}/test/fixtures/${name}.html`

  test('two cards 36 px apart and a section with 16 here and 24 there are warnings that name the gap and the tokens', async () => {
    const r = await audit(
      options([fixture('block-gap-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((f) => [f.severity, f.selector.split(' > ').pop()])).toEqual([
      ['warning', 'div#priser'],
      ['warning', 'section#mixed'],
    ])
    expect(found(r)[0]!.value).toBe(
      'gap between "Introduktion" and "Priser" is 36 px; the rhythm is 16, 24 or 48 (--rhythm-stack, --rhythm-flow, --rhythm-section)',
    )
    expect(found(r)[1]!.value).toContain('16 px between')
    expect(found(r)[1]!.value).toContain('24 px between')
  }, 60_000)

  test('--basics-error leaves it a warning (D-159)', async () => {
    const r = await audit(
      options([fixture('block-gap-red')], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBe(2)
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['warning']))
  }, 60_000)

  test('the same cards on 24 and 16, the gap after a heading, wrapped blocks and an hr row give nothing at 1280 and 380', async () => {
    const r = await audit(
      options([fixture('block-gap-green')], { widths: [1280, 380], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('section padding is read only under --marketing: 80 and 20 px are findings, 64 wide and 40 on a phone are not', async () => {
    const plain = await audit(
      options([fixture('block-gap-marketing-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(found(plain)).toEqual([])
    const red = await audit(
      options([fixture('block-gap-marketing-red')], {
        widths: [1280],
        themes: ['light'],
        marketing: true,
      }),
      browser,
    )
    expect(found(red).map((f) => f.value.replace(/^.*? has /, ''))).toEqual([
      '80 px of padding above; a marketing section has 64 px on a wide window and 40 px on a phone',
      '20 px of padding below; a marketing section has 64 px on a wide window and 40 px on a phone',
    ])
    const green = await audit(
      options([fixture('block-gap-marketing-green')], {
        widths: [1280, 380],
        themes: ['light'],
        marketing: true,
      }),
      browser,
    )
    expect(found(green)).toEqual([])
  }, 60_000)
})

// control-radius and control-height (D-155): the sign-in page's shape. A field above a button showed two corners, and Google's 40 px
// button sat beside 44 px controls. Always errors, with or without --basics-error.
describe('control-radius and control-height (D-155)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280, 380], themes: ['light' as const] }

  test('the e-mail field at 8 px and Google’s button at 4 px beside the 3 px submit are errors naming both radii and both elements', async () => {
    const r = await audit(options([fx('control-radius')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'control-radius')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect([...new Set(f.map((x) => x.selector.split(' > ').pop()))].sort()).toEqual([
      'button#google',
      'input#email',
    ])
    const email = f.find((x) => x.selector.endsWith('input#email'))!
    expect(email.value).toMatch(/^border-radius 8px beside .*button#submit at 3px/)
    const google = f.find((x) => x.selector.endsWith('button#google'))!
    expect(google.value).toMatch(/^border-radius 4px beside .*button#submit at 3px/)
  }, 60_000)

  test('the fixed sign-in page, every control at 3 px and a pill tag beside them, has no control-radius finding', async () => {
    const r = await audit(
      options([fx('control-radius-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'control-radius')).toEqual([])
    expect(of(r, 'control-height')).toEqual([])
  }, 60_000)

  test("Google's 40 px button beside the 44 px field and submit is an error naming the 40 and the 44", async () => {
    const r = await audit(options([fx('control-height')], desk), browser)
    const f = of(r, 'control-height')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect([...new Set(f.map((x) => x.selector.split(' > ').pop()))]).toEqual(['button#google'])
    expect(f[0]!.value).toMatch(/^40px tall beside .*(input#email|button#submit) at 44px/)
  }, 60_000)

  test('all three at 44 px with a small (32 px) button beside them: no control-height finding', async () => {
    const r = await audit(
      options([fx('control-height-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'control-height')).toEqual([])
    expect(of(r, 'control-radius')).toEqual([])
  }, 60_000)

  test('D-166: the kit org list rows (64 px) beside a 44 px button are no control-height finding', async () => {
    const r = await audit(options([fx('org-picker-rows')], desk), browser)
    expect(of(r, 'control-height')).toEqual([])
  }, 60_000)

  test('D-166: two rows of one org list, divided by the 1px list border, are no control-gap finding', async () => {
    const r = await audit(options([fx('org-picker-rows')], desk), browser)
    expect(of(r, 'control-gap').filter((f) => f.selector.includes('org-picker-row'))).toEqual([])
  }, 60_000)

  test('D-166: a real 64 px control (not an org-picker row) beside a 44 px button still gets control-height', async () => {
    const r = await audit(options([fx('org-picker-rows-control')], desk), browser)
    const f = of(r, 'control-height')
    expect(f.length).toBeGreaterThan(0)
    expect(f.every((x) => x.selector.endsWith('div#tall'))).toBe(true)
    expect(f[0]!.value).toMatch(/^64px tall beside .*button#small-plan at 44px/)
  }, 60_000)

  test("ui's own demo and button inventory have no control-radius or control-height finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'control-radius' || f.rule === 'control-height')
        .map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

describe('control-radius pill (D-217)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('D-217: a lone pill button, a row of three and a pill a.button give one finding each', async () => {
    const r = await audit(options([fx('control-radius-pill-red')], desk), browser)
    const f = of(r, 'control-radius')
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'a#link-pill',
      'button#lone-pill',
      'button#row-a',
      'button#row-b',
      'button#row-c',
    ])
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.every((x) => /draws a pill$/.test(x.value))).toBe(true)
    expect(f.find((x) => x.value.includes('"Save changes"'))).toBeTruthy()
  }, 60_000)

  test('D-217: a tag, badge, avatar, the multi-select chips and a switch give no finding', async () => {
    const r = await audit(
      options([fx('control-radius-pill-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'control-radius')).toEqual([])
  }, 60_000)
})

// text-wrap (D-162): where a line breaks depends on the window, so the kit sets text-wrap and the audit reads the computed value:
// headings balance, running text pretty (or balance). Always an error, one finding per selector path.
describe('text-wrap (D-162)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280, 380], themes: ['light' as const] }

  test('a heading and a paragraph with nothing set, and a heading that says wrap, are errors naming the element and its value', async () => {
    const r = await audit(options([fx('text-wrap')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'text-wrap')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect([...new Set(f.map((x) => x.selector.split(' > ').pop()))].sort()).toEqual([
      'h1#plain-heading',
      'h2#forced-heading',
      'p#plain-text',
    ])
    // one finding per selector path and width, not per element class
    expect(f.filter((x) => x.width === 1280)).toHaveLength(3)
    const h = f.find((x) => x.selector.endsWith('h1#plain-heading'))!
    expect(h.value).toMatch(/^a heading <h1> has text-wrap "wrap"/)
    expect(h.expected).toBe('set text-wrap: balance (headings)')
    const p = f.find((x) => x.selector.endsWith('p#plain-text'))!
    expect(p.value).toMatch(/^running text <p> has text-wrap "wrap"/)
    expect(p.expected).toMatch(/^set text-wrap: pretty \(running text\)/)
  }, 60_000)

  test('a short heading, a one-word paragraph, code in a pre and a region kit are left out', async () => {
    const r = await audit(options([fx('text-wrap')], desk), browser)
    const ids = of(r, 'text-wrap').map((x) => x.selector)
    for (const left of ['short-heading', 'one-word', 'kit-heading', 'pre'])
      expect(ids.filter((s) => s.includes(left))).toEqual([])
  }, 60_000)

  test('the same page with balance on the headings and pretty (or balance) on the text has no finding', async () => {
    const r = await audit(
      options([fx('text-wrap-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'text-wrap')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no text-wrap finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'text-wrap').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// notice-touch (D-233): a notice is not glued to the box above it and is as wide as it. Always an error, one finding per notice,
// naming both.
describe('notice-touch (D-233)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('a notice flush on a card, and one narrower than its card, are errors naming both; a notice with a gap and the width, and one beside its card, are not', async () => {
    const r = await audit(options([fx('notice-touch-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'notice-touch')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(['p#narrow', 'p#touching'])
    const t = f.find((x) => x.selector.endsWith('p#touching'))!
    expect(t.value).toMatch(/^the notice touches it \(gap 0px\): it follows .*div#card/)
    const n = f.find((x) => x.selector.endsWith('p#narrow'))!
    expect(n.value).toMatch(/is .*px wide where it is .*px: it follows .*div#wide-card/)
  }, 60_000)

  test('the same markup on the kit has a gap and the width in a block, a flex column and a grid, and an empty status notice is left out, light and dark', async () => {
    const r = await audit(
      options([fx('notice-touch-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'notice-touch')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no notice-touch finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'notice-touch').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// stacked-touch (D-240): a control or an actions row is not glued to the box below it, and a box is not glued to a box. Always an
// error, one finding per lower block, naming both and the measured gap.
describe('stacked-touch (D-240)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('the review workspace before: a button on the card under it (0 px), twice, and a card on a card, are errors naming both', async () => {
    const r = await audit(options([fx('stacked-touch-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'stacked-touch')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'div#draft',
      'div#first',
      'div#two',
    ])
    const d = f.find((x) => x.selector.endsWith('div#draft'))!
    expect(d.value).toMatch(
      /"Inviter en til at kommentere".*0 px between them: a control is 0 px above a box/,
    )
    expect(d.expected).toMatch(/--rhythm-stack \(16 px\)/)
    expect(f.find((x) => x.selector.endsWith('div#first'))!.value).toMatch(
      /"Send alle til Spring".*0 px/,
    )
    expect(f.find((x) => x.selector.endsWith('div#two'))!.value).toMatch(
      /a box touches a box \(0 px\)/,
    )
  }, 60_000)

  test('the same markup with the rhythm token under each button and between the cards has no finding, light and dark, 1280 and 380', async () => {
    const r = await audit(
      options([fx('stacked-touch-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'stacked-touch')).toEqual([])
  }, 60_000)

  test('a form, a list, rows in a card, a table, a cards grid, a segmented control, details and text under a button are not read', async () => {
    const r = await audit(
      options([fx('stacked-touch-negatives')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'stacked-touch').map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('two full-bleed bands of different fills touch by design: no finding (D-247)', async () => {
    const r = await audit(
      options([fx('stacked-touch-bands-negatives')], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(of(r, 'stacked-touch').map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('two full-bleed bands of the same fill that touch are still an error (D-247)', async () => {
    const r = await audit(options([fx('stacked-touch-bands-red')], desk), browser)
    const f = of(r, 'stacked-touch')
    expect(f.map((x) => x.selector.split(' > ').pop())).toEqual(['section#b'])
    expect(f[0]!.value).toMatch(/a box touches a box \(0 px\)/)
  }, 60_000)

  test("ui's own demo, button inventory and standard pages have no stacked-touch finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'stacked-touch').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// edge-align and row-align (D-249, tick 1bv): one block off the left edge of the blocks around it, and one item off its row. Errors.
describe('edge-align and row-align (D-249)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('a paragraph indented 37 px among three, and an item 9 px and one 8 px off their rows, are errors naming the odd one', async () => {
    const r = await audit(options([fx('lone-offset-red')], desk), browser)
    expect(r.ok).toBe(false)
    const edge = of(r, 'edge-align')
    expect(edge.map((x) => x.selector.split(' > ').pop())).toEqual(['p#indented'])
    expect(edge[0]!.value).toMatch(/starts 37 px right of the 2 blocks around it/)
    const row = of(r, 'row-align')
    expect(row.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(['div#lower', 'p#late'])
    expect(new Set([...edge, ...row].map((x) => x.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test('the same page with nothing off has no finding, light and dark, 1280 and 380', async () => {
    const r = await audit(
      options([fx('lone-offset-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect([...of(r, 'edge-align'), ...of(r, 'row-align')]).toEqual([])
  }, 60_000)

  test('a list indent, a nested list, a quote, a pre, a centred block, a cards grid, baseline and centre rows and an item with its own align-self are not read', async () => {
    const r = await audit(
      options([fx('lone-offset-negatives')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(
      [...of(r, 'edge-align'), ...of(r, 'row-align')].map(
        (f) => `${f.width} ${f.selector}: ${f.value}`,
      ),
    ).toEqual([])
  }, 60_000)
})

// table-scroll-needless and cell-baselines (D-250): a table that scrolls in a frame capped under the window, and a cell whose items sit on two baselines. Errors.
describe('table-scroll-needless and cell-baselines (D-250)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const wide = { widths: [1440], themes: ['light' as const] }

  test('a table that scrolls in a 760 px container in a 1440 px window, and a link 6 px off the signal, are errors with the numbers', async () => {
    const r = await audit(options([fx('table-wide-red')], wide), browser)
    expect(r.ok).toBe(false)
    const scroll = of(r, 'table-scroll-needless')
    expect(scroll.map((x) => x.selector.split(' > ').pop())).toEqual(['div#flows'])
    expect(scroll[0]!.value).toMatch(
      /scrolls sideways \(content \d+ px in a frame of \d+ px\) inside main#box, which is capped at 760px/,
    )
    expect(scroll[0]!.value).toMatch(/the window leaves \d+(\.\d)? px free to its right/)
    const cell = of(r, 'cell-baselines')
    expect(cell.map((x) => x.selector.split(' > ').pop())).toEqual(['td#last'])
    expect(cell[0]!.value).toMatch(/"Kørt".*"20\. dec 2026".*baselines are 6(\.\d)? px apart/)
    expect(new Set([...scroll, ...cell].map((x) => x.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test('the fixed markup, a wide container and the kit signal on the cell baseline, has no finding, light and dark, 1440 and 1920', async () => {
    const r = await audit(
      options([fx('table-wide-green')], { widths: [1440, 1920], themes: ['light', 'dark'] }),
      browser,
    )
    expect([...of(r, 'table-scroll-needless'), ...of(r, 'cell-baselines')]).toEqual([])
  }, 60_000)

  test('a code block, a table no window holds, a phone table as wide as the window, a bigger link, a tag, an icon and a wrapped child are not read', async () => {
    const r = await audit(
      options([fx('table-wide-negatives')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(
      [...of(r, 'table-scroll-needless'), ...of(r, 'cell-baselines')].map(
        (f) => `${f.width} ${f.selector}: ${f.value}`,
      ),
    ).toEqual([])
  }, 60_000)

  test('a page with a table takes the window up to 2560 and a page without one keeps 760 and 1120 (computed widths)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 900 } })
    const page = await ctx.newPage()
    const measure = () =>
      page.evaluate(() => {
        const w = (s: string) => document.querySelector(s)?.getBoundingClientRect().width ?? -1
        return { wrap: Math.round(w('.wrap')), main: Math.round(w('.app > main')) }
      })
    try {
      await page.goto(fx('table-shell-menu'))
      const withTable = await measure()
      expect(withTable.wrap).toBe(1920)
      expect(withTable.main).toBeGreaterThan(1500)
      await page.setViewportSize({ width: 2560, height: 900 })
      const wide = await measure()
      // window minus the menu (220), the gap and the two gutters: the table's frame fills the rest
      expect(wide.wrap).toBe(2560)
      expect(wide.main).toBeGreaterThan(2560 - 220 - 48 - 2 * 48)
      await page.setViewportSize({ width: 2758, height: 900 })
      const wider = await measure()
      expect(wider.wrap).toBe(2560)
      await page.goto(fx('table-shell-menu-none'))
      expect(await measure()).toEqual({ wrap: 1120, main: 760 })
    } finally {
      await ctx.close()
    }
  }, 60_000)
})

// table-last-control-visible (D-257): the last column's control is whole at the far right end of the table's scroll area. Always an error.
describe('table-last-control-visible (D-257)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'table-last-control-visible')

  test('a toggle in the last cell that the cell clips is an error naming the element, the container and the clipped px', async () => {
    const r = await audit(
      options([fx('table-last-control-red')], { widths: [390, 1440], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = of(r)
    expect(f.length).toBeGreaterThan(0)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f[0]!.selector.split(' > ').pop()).toBe('summary')
    expect(f[0]!.value).toMatch(
      /"Output" \(.*summary\) in the last column of div#steps is cut by details.* at the far right end of the scroll: \d+(\.\d)? px horizontally/,
    )
  }, 60_000)

  test('the same table with a product summary display and a frame block with a button and a link is whole, light and dark, from a phone to 1920', async () => {
    const r = await audit(
      options([fx('table-last-control-green')], {
        widths: [390, 1440, 1920],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(of(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('a fold in a cell keeps its own marker when a product makes the summary a flex box, and the last cell keeps room at its end', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    try {
      await page.goto(fx('table-last-control-green'))
      const m = await page.evaluate(() => {
        const s = document.querySelector('#out > summary') as HTMLElement
        const b = getComputedStyle(s, '::before')
        const td = s.closest('td') as HTMLElement
        const box = td.closest('.table-wrap') as HTMLElement
        return {
          display: getComputedStyle(s).display,
          marker: { content: b.content, width: b.width },
          cellEnd: getComputedStyle(td).paddingInlineEnd,
          scrollPad: getComputedStyle(box).scrollPaddingInlineEnd,
          inside:
            s.getBoundingClientRect().right <= box.getBoundingClientRect().right - box.clientLeft,
        }
      })
      expect(m.display).toBe('inline-flex')
      expect(m.marker).toMatchObject({ content: '""', width: '6px' })
      expect(parseFloat(m.cellEnd)).toBeGreaterThan(16)
      expect(parseFloat(m.scrollPad)).toBeGreaterThan(0)
      expect(m.inside).toBe(true)
    } finally {
      await ctx.close()
    }
  }, 60_000)
})

// table-scroll-needless on a phone (D-262): a table whose columns fit the frame at their full width does not scroll; the first column's
// minimum is at most a third of the window, and a wide table still scrolls under a sticky first column.
describe('table-scroll-needless on a phone (D-262)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'table-scroll-needless')

  test('three short columns that scroll at 390 px because the first column keeps 12rem are an error with the numbers', async () => {
    const r = await audit(
      options([fx('table-phone-fit-red')], { widths: [390], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = of(r)
    expect(f.map((x) => x.selector.split(' > ').pop())).toEqual(['div#steps'])
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(
      /scrolls sideways \(content \d+ px in a frame of \d+ px\) though its columns at their full width, no cell wrapped, need \d+(\.\d)? px: a minimum width on a cell/,
    )
  }, 60_000)

  test('the same table on the kit rules and a wide table that scrolls have no finding, light and dark, 360 to 1440', async () => {
    const r = await audit(
      options([fx('table-phone-fit-green')], {
        widths: [360, 390, 1440],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(of(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('the probe puts the table back: its markup, scroll position and width are as they were', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    try {
      await page.goto(fx('table-phone-fit-red'))
      // the web fonts first: a font that swaps in between the two reads moves the width by a few px (seen at 369 and 375)
      await page.evaluate(() => document.fonts.ready)
      const state = () =>
        page.evaluate(() => {
          const w = document.querySelector('#steps') as HTMLElement
          return {
            html: w.innerHTML,
            left: w.scrollLeft,
            width: w.scrollWidth,
          }
        })
      await page.evaluate(() => {
        ;(document.querySelector('#steps') as HTMLElement).scrollLeft = 10
      })
      const before = await state()
      const found = await page.evaluate(tableScrollNeedless as () => BasicsFinding[])
      expect(found.map((f) => f.rule)).toEqual(['table-scroll-needless'])
      expect(before.left).toBeGreaterThan(0)
      expect(await state()).toEqual(before)
    } finally {
      await ctx.close()
    }
  }, 60_000)

  test('at 390 px the three-column table, and a four-column one whose third is .phone-hide (D-264), fit with a first column of at most a third of the window; four columns shown, five and six keep 12rem and scroll under a sticky first column', async () => {
    const measure = async (width: number) => {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await ctx.newPage()
      try {
        await page.goto(fx('table-phone-fit-green'))
        return await page.evaluate(() => {
          const frame = (id: string) => document.querySelector(id) as HTMLElement
          const steps = frame('#steps')
          const stepsFirst = steps.querySelector('tbody th') as HTMLElement
          const people = frame('#people')
          const person = document.querySelector('#person') as HTMLElement
          const wide = frame('#wide')
          const first = document.querySelector('#first') as HTMLElement
          const startBefore = first.getBoundingClientRect().left - wide.getBoundingClientRect().left
          wide.scrollLeft = 200
          const startAfter = first.getBoundingClientRect().left - wide.getBoundingClientRect().left
          const second = first.nextElementSibling as HTMLElement
          const lines = (el: HTMLElement) => {
            const r = document.createRange()
            r.selectNodeContents(el)
            return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size
          }
          const tries = frame('#tries')
          const triesLast = (
            document.querySelector('#tries-last') as HTMLElement
          ).getBoundingClientRect()
          const triesBox = tries.getBoundingClientRect()
          const contacts = frame('#contacts')
          return {
            steps: { scroll: steps.scrollWidth, frame: steps.clientWidth },
            stepsMin: getComputedStyle(stepsFirst).minInlineSize,
            tries: { scroll: tries.scrollWidth, frame: tries.clientWidth },
            triesMin: getComputedStyle(tries.querySelector('tbody th') as HTMLElement)
              .minInlineSize,
            triesShown: [...tries.querySelectorAll('thead th')].filter(
              (c) => getComputedStyle(c).display !== 'none',
            ).length,
            triesLastWhole:
              triesLast.left >= triesBox.left && triesLast.right <= triesBox.right + 0.5,
            contacts: { scroll: contacts.scrollWidth, frame: contacts.clientWidth },
            contactMin: getComputedStyle(document.querySelector('#contact') as HTMLElement)
              .minInlineSize,
            people: { scroll: people.scrollWidth, frame: people.clientWidth },
            personMin: getComputedStyle(person).minInlineSize,
            personWidth: person.getBoundingClientRect().width,
            personLines: lines(person),
            wide: { scroll: wide.scrollWidth, frame: wide.clientWidth, left: wide.scrollLeft },
            firstMin: getComputedStyle(first).minInlineSize,
            firstWidth: first.getBoundingClientRect().width,
            startBefore,
            startAfter,
            // the second cell has passed under the first: the first paints over it
            under: second.getBoundingClientRect().left < first.getBoundingClientRect().right,
          }
        })
      } finally {
        await ctx.close()
      }
    }
    const phone = await measure(390)
    // three columns: the minimum gives way and the table fits
    expect(phone.steps.scroll).toBeLessThanOrEqual(phone.steps.frame)
    expect(parseFloat(phone.stepsMin)).toBeCloseTo(390 * 0.33, 0)
    // four columns with the third .phone-hide (D-264): three show, the minimum gives way, it fits and the last cell is whole
    expect(phone.triesShown).toBe(3)
    expect(parseFloat(phone.triesMin)).toBeCloseTo(390 * 0.33, 0)
    expect(phone.tries.scroll).toBeLessThanOrEqual(phone.tries.frame)
    expect(phone.triesLastWhole).toBe(true)
    // four columns, none hidden: 12rem, and it scrolls
    expect(phone.contactMin).toBe('192px')
    expect(phone.contacts.scroll).toBeGreaterThan(phone.contacts.frame)
    // five columns: 12rem, one line for the name, and it scrolls
    expect(phone.personMin).toBe('192px')
    expect(phone.personWidth).toBeGreaterThanOrEqual(191.5)
    expect(phone.personLines).toBe(1)
    expect(phone.people.scroll).toBeGreaterThan(phone.people.frame)
    // six columns: 12rem, scrolls, the first column stays at the start while the rest passes under it
    expect(phone.firstMin).toBe('192px')
    expect(phone.firstWidth).toBeGreaterThanOrEqual(191.5)
    expect(phone.wide.scroll).toBeGreaterThan(phone.wide.frame + 100)
    expect(phone.wide.left).toBe(200)
    expect(phone.startAfter).toBeCloseTo(phone.startBefore, 0)
    expect(phone.under).toBe(true)
    // a wide window keeps D-250's 12rem for every table
    const desk = await measure(1440)
    expect([desk.stepsMin, desk.personMin, desk.firstMin]).toEqual(['192px', '192px', '192px'])
    // the .phone-hide column shows at 1440 and the first column keeps 192 px
    expect([desk.triesShown, desk.triesMin, desk.contactMin]).toEqual([4, '192px', '192px'])
  }, 60_000)
})

// empty-width and page-overflow-x (D-259): rows use the window at 1920 and above, and a page never scrolls sideways at a phone width. Always errors.
describe('empty-width and page-overflow-x (D-259)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const wide = (r: AuditResult) => all(r).filter((f) => f.rule === 'empty-width')
  const over = (r: AuditResult) => all(r).filter((f) => f.rule === 'page-overflow-x')

  test('empty-width: a table and a list of rows in a column under 760 px are errors at 1920 and 2560, naming the block and its width', async () => {
    const r = await audit(
      options([fx('empty-width-red')], { widths: [1920, 2560], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = wide(r)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    // one finding per column and width: the table names the list as one more block in its column
    expect(f.map((x) => x.width).sort()).toEqual([1920, 2560])
    for (const x of f) {
      expect(x.selector).toBe('div#rules')
      expect(x.value).toMatch(
        /^table div#rules is \d+(\.\d)? px wide in a (1920|2560) px window, \d+(\.\d)? percent/,
      )
      expect(x.value).toMatch(/1 more block in the same column/)
    }
  }, 60_000)

  test('empty-width: the same rows at 1280 and 380 are not read (the rule needs a window of 1920 px or wider)', async () => {
    const r = await audit(
      options([fx('empty-width-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(wide(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('empty-width: full-width rows, reading text at its measure, a column with a box beside it and a short form are not findings, light and dark', async () => {
    const r = await audit(
      options([fx('empty-width-green')], { widths: [1920, 2560], themes: ['light', 'dark'] }),
      browser,
    )
    expect(wide(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('--widths takes a list of windows and refuses a bad one; the default stays 1280 and 380', () => {
    const ok = parseArgs(['http://127.0.0.1:1/', '--widths', '1920,2560'], ['forspring'])
    expect('opts' in ok && ok.opts.widths).toEqual([1920, 2560])
    const none = parseArgs(['http://127.0.0.1:1/'], ['forspring'])
    expect('opts' in none && none.opts.widths).toEqual([1280, 380])
    for (const bad of ['1920,', '100', 'wide', '1920,1920', '1,2,3,4,5,6,7'])
      expect(parseArgs(['http://127.0.0.1:1/', '--widths', bad], ['forspring'])).toMatchObject({
        refusal: { reason: 'invalid_widths' },
      })
  })

  test('page-overflow-x: a table with no frame and a long address in a heading make the page wider than 390 px; the widest element is named', async () => {
    const r = await audit(
      options([fx('page-overflow-x-red')], { widths: [390], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = over(r)
    expect(f).toHaveLength(1)
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.selector.split(' > ').pop()).toMatch(/^(table#wide|h1#who)$/)
    expect(f[0]!.value).toMatch(
      /^the page is \d+(\.\d)? px wide in a 390 px window \(it scrolls sideways by \d+(\.\d)? px\); the widest element is /,
    )
  }, 60_000)

  test('page-overflow-x: the table alone names the table, and the heading alone names the heading (a text line counts)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    try {
      await page.goto(fx('page-overflow-x-red'))
      const run = async () =>
        (await page.evaluate(pageOverflowX as () => BasicsFinding[])).map((f) => f.selector)
      await page.evaluate(() => document.getElementById('who')!.remove())
      expect(await run()).toEqual(['table#wide'])
      await page.goto(fx('page-overflow-x-red'))
      await page.evaluate(() => document.getElementById('wide')!.remove())
      expect(await run()).toEqual(['h1#who'])
    } finally {
      await ctx.close()
    }
  }, 60_000)

  test('page-overflow-x: a visually hidden label in a far cell of a table in a frame that is not positioned widens the page, and is named', async () => {
    const r = await audit(
      options([fx('page-overflow-x-label-red')], { widths: [390], themes: ['light' as const] }),
      browser,
    )
    expect(over(r).map((f) => f.selector.split(' > ').pop())).toEqual(['span#label'])
  }, 60_000)

  test('empty-width: three columns side by side in a 900 px frame are read as one row of blocks, named once', async () => {
    const r = await audit(
      options([fx('empty-width-row-red')], { widths: [1920], themes: ['light' as const] }),
      browser,
    )
    const f = wide(r)
    expect(f).toHaveLength(1)
    expect(f[0]!.selector).toBe('div#board')
    expect(f[0]!.value).toMatch(/^list of rows div#board is \d+(\.\d)? px wide in a 1920 px window/)
  }, 60_000)

  test('page-overflow-x: wide content inside a box that scrolls or clips by itself, and a heading that wraps, are whole at 390 and 380, light and dark; and wide windows are not read', async () => {
    const r = await audit(
      options([fx('page-overflow-x-green')], { widths: [390, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(over(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
    const red = await audit(
      options([fx('page-overflow-x-red')], { widths: [1280], themes: ['light' as const] }),
      browser,
    )
    expect(over(red)).toEqual([])
  }, 60_000)
})

// product-name and chrome-tone (D-173): the brand's spelling of the suite's names, and no exclamation mark or emoji in product chrome.
// Always errors; the measures run in the page and its frames.
describe('product-name and chrome-tone (D-173)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('product-name: each wrong spelling is an error naming the wrong and the right one, once per spelling', async () => {
    const r = await audit(options([fx('product-name-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'product-name')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.value)).toEqual([
      'text says "Sitespring"; write SiteSpring',
      'text says "SITESPRING"; write SiteSpring',
      'text says "Data Spring"; write DataSpring',
      'text says "Pulse spring"; write PulseSpring',
      'text says "Flow spring"; write FlowSpring',
      'text says "app-spring"; write AppSpring',
      'text says "forspring"; write Forspring',
    ])
  }, 60_000)

  test('product-name: right spellings, "for spring", an address, a command, a flag, a link to the lower-case form, code, data-slop-ok and user content are left out', async () => {
    const r = await audit(options([fx('product-name-green')], desk), browser)
    expect(of(r, 'product-name')).toEqual([])
    const red = await audit(options([fx('product-name-red')], desk), browser)
    const sel = of(red, 'product-name').map((x) => x.selector)
    for (const left of ['right', 'english', 'address', 'link', 'flag', 'cmd', 'code', 'ok', 'user'])
      expect(sel.filter((s) => s.endsWith(`#${left}`))).toEqual([])
  }, 90_000)

  test('chrome-tone: a button, a link, a table head, a label, a notice and a toast with a mark are errors naming the element', async () => {
    const r = await audit(options([fx('chrome-tone-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'chrome-tone')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.value)).toEqual([
      'button "Gem!" has an exclamation mark; product text has none (brand/README.md section 7)',
      'a "Kom i gang 🚀" has an emoji; product text has none (brand/README.md section 7)',
      'th "Pris!" has an exclamation mark; product text has none (brand/README.md section 7)',
      'label "Navn!" has an exclamation mark; product text has none (brand/README.md section 7)',
      'notice "Tilbuddet er sendt!" has an exclamation mark; product text has none (brand/README.md section 7)',
      'status "Gemt ✅" has an emoji; product text has none (brand/README.md section 7)',
    ])
  }, 60_000)

  test('chrome-tone: the plain twin, user content, data-slop-ok, body copy, code and text-style symbols give nothing', async () => {
    const r = await audit(options([fx('chrome-tone-green')], desk), browser)
    expect(of(r, 'chrome-tone')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no product-name or chrome-tone finding", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      [...of(r, 'product-name'), ...of(r, 'chrome-tone')].map(
        (f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`,
      ),
    ).toEqual([])
  }, 120_000)
})

// doll-min-size and one-lockup (D-175): the smallest doll is 16 px tall; one lockup per surface. Always errors.
describe('doll-min-size (D-175)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const one = { widths: [1280], themes: ['light' as const] }

  test('a doll at 12 px, a brand image at 10 px and a product-mark tile at 14 px are errors naming their height', async () => {
    const r = await audit(options([fx('doll-min-size')], one), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'doll-min-size')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => [x.selector.split(' > ').pop(), x.value])).toEqual([
      ['svg#small-doll', 'the doll is 12 px tall; the smallest is 16 px'],
      ['img#small-image', 'the doll is 10 px tall; the smallest is 16 px'],
      ['span#small-tile', 'the product mark is 14 px tall; the smallest is 16 px'],
    ])
  }, 60_000)

  test('16 px, 15.7 px, a 24 px tile, a doll not rendered, one in defs, an app logo and a favicon link give nothing', async () => {
    const r = await audit(
      options([fx('doll-min-size-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'doll-min-size')).toEqual([])
  }, 60_000)

  test("ui's own demo, button inventory and brand guide have no doll-min-size finding at 380 and 1280", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          `${base}/dist/demo/brand/`,
        ],
        { widths: [380, 1280], themes: ['light'], marketing: true },
      ),
      browser,
    )
    expect(of(r, 'doll-min-size').map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 180_000)
})

describe('one-lockup (D-175)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const one = { widths: [1280], themes: ['light' as const] }

  test('a doll with a wordmark and a logo image in the body, beside the bar lockup, are two lockups: one error naming the count', async () => {
    const r = await audit(options([fx('one-lockup')], one), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'one-lockup')
    expect(f).toHaveLength(1)
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(/^2 lockups in the page body, outside the bar and the footer/)
    expect(f[0]!.value).toContain('a#body-lockup')
  }, 60_000)

  test('the bar lockup, one in the body, the footer with its suite row and a data-lockup-sample pair give nothing', async () => {
    const r = await audit(
      options([fx('one-lockup-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'one-lockup')).toEqual([])
  }, 60_000)

  test("ui's own demo, button inventory and brand guide (its lockup sample is marked) have no one-lockup finding at 380 and 1280", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          `${base}/dist/demo/brand/`,
        ],
        { widths: [380, 1280], themes: ['light'], marketing: true },
      ),
      browser,
    )
    expect(of(r, 'one-lockup').map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// vague-link-text (D-174): a link or button named "Læs mere", "Click here" and the like says nothing out of context (WCAG 2.4.9).
// Always an error; the accessible name is computed, so a hidden suffix, an aria-label or aria-labelledby fixes it.
describe('vague-link-text (D-174)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('vague names are errors naming the element and the text, one per selector path and text', async () => {
    const r = await audit(options([fx('vague-link-text')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'vague-link-text')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'a#here-da',
      'a#label-vague',
      'a#more-da',
      'a#more-en',
      'a#sect-more',
      'a.more.card-a',
      'a.more.card-b',
      'button#details-btn',
    ])
    const d = f.find((x) => x.selector.endsWith('a#more-da'))!
    expect(d.value).toBe(
      '<a> "Læs mere →" says nothing out of context: name where it goes ("Læs om priserne")',
    )
    expect(f.find((x) => x.selector.endsWith('button#details-btn'))!.value).toMatch(
      /^<button> "Details"/,
    )
    // the aria-label that is vague wins over the longer visible text
    expect(f.find((x) => x.selector.endsWith('a#label-vague'))!.value).toMatch(/^<a> "Læs mere"/)
  }, 60_000)

  test('a name that says where it goes, a hidden suffix, aria-label, labelledby, describedby, a card heading, data-slop-ok and a region kit are fine', async () => {
    const r = await audit(
      options([fx('vague-link-text-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'vague-link-text')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no vague-link-text finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'vague-link-text').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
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

// D-201: the footer holds the suite row exactly as suiteRow() draws it (site profile only)
describe('suite-row (D-201)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const site = {
    widths: [1280],
    themes: ['light' as const],
    profile: 'site' as const,
    product: 'sitespring',
  }

  test('the green rows, Danish and English, give nothing', async () => {
    const r = await audit(
      options([fx('suite-row-green.da'), fx('suite-row-green.en')], site),
      browser,
    )
    expect(of(r, 'suite-row')).toEqual([])
  }, 60_000)

  test('a footer with links and no row is one error', async () => {
    const r = await audit(options([fx('suite-row-missing.da')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual(['error body > footer'])
    expect(f[0]!.value).toMatch(/^footer has no suite row \("En del af Forspring: DataSpring · /)
    expect(f[0]!.expected).toBe('add suiteRow() from @forspring/ui/suite')
  }, 60_000)

  test('names out of order: one error naming the list and the suite order', async () => {
    const r = await audit(options([fx('suite-row-wrong.da')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => x.severity)).toEqual(['error'])
    expect(f[0]!.value).toBe(
      "suite row lists DataSpring, AppSpring, SiteSpring, PulseSpring, FlowSpring; the suite's order is DataSpring, SiteSpring, AppSpring, PulseSpring, FlowSpring",
    )
  }, 60_000)

  test('a Danish address on an English page: one error naming the link and the expected address', async () => {
    const r = await audit(options([fx('suite-row-wrong.en')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => x.severity)).toEqual(['error'])
    expect(f[0]!.value).toBe(
      'AppSpring links to https://appspring.app/ on an English page; expected https://appspring.app/en/',
    )
  }, 60_000)

  test('a Forspring link with a trailing slash is still the Forspring link', async () => {
    const r = await audit(options([fx('suite-row-green-slash.da')], site), browser)
    expect(of(r, 'suite-row')).toEqual([])
  }, 60_000)

  test('Forspring after the products: one error saying it is not first', async () => {
    const r = await audit(options([fx('suite-row-forspring-last.da')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => x.value)).toEqual(['Forspring is not first in the suite row'])
  }, 60_000)

  test('the same pages under the default app profile give no suite-row finding', async () => {
    const r = await audit(
      options(
        [
          fx('suite-row-green.da'),
          fx('suite-row-missing.da'),
          fx('suite-row-wrong.da'),
          fx('suite-row-wrong.en'),
        ],
        { widths: [1280], themes: ['light'], product: 'sitespring' },
      ),
      browser,
    )
    expect(of(r, 'suite-row')).toEqual([])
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

// D-164: --profile on the command line
describe('--profile (D-164)', () => {
  test('site and app parse; another value is a refusal; the default carries no profile', async () => {
    const { parseArgs } = await import('../src/audit/args.ts')
    const ok = (a: string[]) => parseArgs(['http://127.0.0.1:1/', ...a], ['forspring'])
    expect(
      'opts' in ok(['--profile', 'site']) &&
        (ok(['--profile', 'site']) as { opts: AuditOptions }).opts.profile,
    ).toBe('site')
    expect((ok([]) as { opts: AuditOptions }).opts.profile).toBeUndefined()
    expect((ok(['--profile=app']) as { opts: AuditOptions }).opts.profile).toBeUndefined()
    const bad = ok(['--profile', 'shop'])
    expect('refusal' in bad && bad.refusal.reason).toBe('invalid_profile')
  })
})

// row-control-baseline (D-161): controls in one row share one label centre, to 1 px. A 40 px provider button beside a 44 px button,
// tops aligned, is a finding naming both labels and the two centres; the same row at 44 px, a small button beside a normal one, a wrapped
// row, a column of fields and a segmented control are not.
describe('row-control-baseline (D-161)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'row-control-baseline')
  const red = () => `${base}/test/fixtures/row-control-baseline-red.html`
  const green = () => `${base}/test/fixtures/row-control-baseline-green.html`

  test('the sign-in shape at wide width: "Fortsæt" (40 px) and "Send" (44 px) have label centres 2 px apart', async () => {
    const r = await audit(options([red()], { widths: [1280], themes: ['light'] }), browser)
    expect(found(r).length).toBe(1)
    const f = found(r)[0]!
    expect(f.value).toMatch(
      /^"Fortsæt" and "Send" in one row have label centres \d+\.\d px apart \(y \d+\.\d and \d+\.\d\)$/,
    )
    expect(f.expected).toMatch(/^one baseline: same control height and padding/)
  }, 60_000)

  test('--basics-error makes it an error', async () => {
    const r = await audit(
      options([red()], { widths: [1280], themes: ['light'], basicsError: true }),
      browser,
    )
    expect(found(r).map((f) => f.severity)).toEqual(['error'])
  }, 60_000)

  test('both at 44 px, a small beside a normal button, a wrapped row, a column of fields and a segmented control give nothing, light and dark', async () => {
    const r = await audit(
      options([green()], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// focus-ring and accent-heading (D-172): "focus is always visible, drawn with --ring" and "the accent is for one thing per view".
// Both always errors, one finding per selector path.
describe('focus-ring and accent-heading (D-172)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('focus-ring: a link, a button and a field with outline none, a faint ring and a 1px ring are errors; the parked skip link is not', async () => {
    const r = await audit(options([fx('focus-ring-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'focus-ring')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'a#bare-link',
      'a#faint-link',
      'a#thin-link',
      'button#bare-button',
      'button#flush-button',
      'input#bare-field',
    ])
    const link = f.find((x) => x.selector.endsWith('a#bare-link'))!
    expect(link.value).toMatch(
      /^<a> "Pris" shows no focus ring: draw it with --ring \(outline: 2px solid var\(--ring\)\)/,
    )
  }, 60_000)

  test('focus-ring: --ring outlines, offset 0, a box-shadow ring, a ring after an offset layer, a label ring, a 3:1 outline, a wrapper that draws the ring and a skip link that shows have no finding', async () => {
    const r = await audit(
      options([fx('focus-ring-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'focus-ring').map((f) => `${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('accent-heading: a heading wholly in the accent is an error; one accent word, a notice heading and a link heading are not', async () => {
    const r = await audit(options([fx('accent-heading-red')], desk), browser)
    const f = of(r, 'accent-heading')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'div#role',
      'h1#whole',
      'h2#teal',
      'h2#whole-child',
    ])
    const h = f.find((x) => x.selector.endsWith('h1#whole'))!
    expect(h.value).toBe(
      'heading "Holm Snedkeri builds the kitchen" is wholly in the accent colour (--primary); use one accent word, never a whole heading',
    )
  }, 60_000)

  test('accent-heading: headings in ink with one accent word have no finding', async () => {
    const r = await audit(
      options([fx('accent-heading-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'accent-heading')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no focus-ring or accent-heading finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'focus-ring' || f.rule === 'accent-heading')
        .map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 240_000)
})

// D-202: the product's sign-in linked from the header and the footer, only with --signin-url
describe('signin-link (D-202)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)

  test('red with --signin-url /login: the header and the footer each have no link to it', async () => {
    const r = await audit(
      options([fx('signin-link-red')], {
        widths: [1280],
        themes: ['light'],
        signinUrl: '/login',
      }),
      browser,
    )
    const f = of(r, 'signin-link')
    // the selector is the element's path from body, as the other basics rules write it
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error body > header.bar.bar-one-row',
      'error body > footer',
    ])
    expect(f[0]!.value).toMatch(/^header has no link to the sign-in \(\/login\)/)
    expect(f[1]!.value).toMatch(/^footer has no link to the sign-in \(\/login\)/)
    expect(f[0]!.expected).toMatch(/^a link to \/login in the header and in the footer/)
  }, 60_000)

  test('green: the kit sign-in link in the header and /login?next= in the footer give nothing at 1280 and 380', async () => {
    const r = await audit(
      options([fx('signin-link-green')], {
        widths: [1280, 380],
        themes: ['light'],
        signinUrl: '/login',
      }),
      browser,
    )
    expect(of(r, 'signin-link')).toEqual([])
  }, 60_000)

  test('red without --signin-url: the rule is silent', async () => {
    const r = await audit(
      options([fx('signin-link-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r, 'signin-link')).toEqual([])
  }, 60_000)

  test('--signin-url takes a path or an http(s) URL; javascript: and ftp: are refused', async () => {
    const { parseArgs } = await import('../src/audit/args.ts')
    const ok = (a: string[]) => parseArgs(['http://127.0.0.1:1/', ...a], ['forspring'])
    expect((ok(['--signin-url', '/login']) as { opts: AuditOptions }).opts.signinUrl).toBe('/login')
    expect(
      (ok(['--signin-url', 'https://app.example.com/login']) as { opts: AuditOptions }).opts
        .signinUrl,
    ).toBe('https://app.example.com/login')
    expect((ok([]) as { opts: AuditOptions }).opts.signinUrl).toBeUndefined()
    for (const v of [
      'javascript:alert(1)',
      'ftp://example.com/login',
      'login',
      '//evil.example/x',
    ]) {
      const bad = ok(['--signin-url', v])
      expect('refusal' in bad && bad.refusal.reason).toBe('invalid_signin_url')
    }
  })
})

// content-width (D-168): at 1280 a direct child block of main has at most about 1200 px of content plus its own padding; a full-bleed
// band whose content is held to 1200 is fine. A site-profile rule (--profile site): it is not run by default. Always an error. Nothing counts at 380.
describe('content-width (D-168)', () => {
  const site = { profile: 'site' as const }
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)

  test('a full-width block and a bare band are errors naming the block and its width; the padded block, the held band and the fixed bar are not; side margins do not shrink a child', async () => {
    const r = await audit(
      options([fx('content-width')], { widths: [1280, 380], themes: ['light'], ...site }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = of(r, 'content-width')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.every((x) => x.width === 1280)).toBe(true)
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'section#bare-band',
      'section#margin-band',
      'section#wide-block',
    ])
    const w = f.find((x) => x.selector.endsWith('section#wide-block'))!
    expect(w.value).toMatch(/^block "Vinterpriser" is 1280px wide; content stops at about 1200px/)
  }, 60_000)

  test('in the default (app) profile the red page has no content-width finding: a product with a full-width main is fine', async () => {
    const r = await audit(
      options([fx('content-width')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r, 'content-width')).toEqual([])
  }, 60_000)

  test('the same page with every block held to 1200 px, and a band with no ground holding a 1200 px container, has no finding, in both themes', async () => {
    const r = await audit(
      options([fx('content-width-green')], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
        ...site,
      }),
      browser,
    )
    expect(of(r, 'content-width')).toEqual([])
  }, 60_000)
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

// dialog-fit (D-235): an open dialog is no taller than the window, its actions are inside it, and a form dialog is not a narrow
// column in a wide window. Always an error.
describe('dialog-fit (D-235)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'dialog-fit')
  const desk = { widths: [1280], themes: ['light' as const] }

  test('a dialog taller than the window, its actions below the fold, is two errors', async () => {
    const r = await audit(options([fx('dialog-fit-tall')], desk), browser)
    const f = of(r)
    expect(f.map((x) => x.severity)).toEqual(['error', 'error'])
    expect(f[0]!.value).toMatch(/is \d+ px tall in a window 900 px tall/)
    expect(f[1]!.value).toMatch(/actions end at y \d+ px in a window 900 px tall/)
  }, 60_000)

  test('a form dialog of three fields at 440 px in a 1280 px window is an error', async () => {
    const r = await audit(options([fx('dialog-fit-narrow')], desk), browser)
    const f = of(r)
    expect(f).toHaveLength(1)
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(/holds 3 fields and is 440 px wide in a window 1280 px wide/)
  }, 60_000)

  test('the kit form dialog with seven fields has no finding, light and dark, wide and on a phone', async () => {
    const r = await audit(
      options([fx('dialog-fit-green')], { widths: [1280, 390], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r)).toEqual([])
  }, 60_000)
})

// D-209: marketing-motion, the site profile with --marketing: animation duration, easing and off-screen infinite loops
describe('marketing-motion (D-209)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'marketing-motion')
  const both = {
    widths: [1280],
    themes: ['light' as const],
    profile: 'site' as const,
    marketing: true,
  }

  test('D-209 red: four check-1 faults, the loop at 2600 px, and nothing for the spinner, the button or the ok heading', async () => {
    const r = await audit(options([fx('marketing-motion-red')], both), browser)
    const f = of(r).map((x) => `${x.severity} ${x.selector.split(' > ').pop()}: ${x.value}`)
    expect(f).toContain(
      'error h2.f1-short: h2.f1-short animates 200 ms; marketing motion is 400 to 1200 ms (brand/marketing.md)',
    )
    expect(f).toContain(
      'error h2.f1-long: h2.f1-long animates 2000 ms; marketing motion is 400 to 1200 ms (brand/marketing.md)',
    )
    expect(f).toContain(
      'error h2.f1-linear: h2.f1-linear eases linear; marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-easein: h2.f1-easein eases ease-in; marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-easein-bz: h2.f1-easein-bz eases cubic-bezier(0.42, 0, 1, 1); marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-inout-bz: h2.f1-inout-bz eases cubic-bezier(0.42, 0, 0.58, 1); marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-nofill: h2.f1-nofill animates 200 ms; marketing motion is 400 to 1200 ms (brand/marketing.md)',
    )
    // div#f2: 3000 ms linear (check 1, twice) and an infinite loop far down (check 2, review)
    const f2 = of(r).filter((x) => x.selector.endsWith('div#f2'))
    expect(f2.map((x) => x.severity).sort()).toEqual(['error', 'error', 'review'])
    expect(f2.find((x) => x.severity === 'review')!.value).toMatch(
      /^div#f2 loops forever 2\d{3} px down the page \(more than one screen below the fold\); stop a loop that is off screen or run it once$/,
    )
    expect(of(r)).toHaveLength(12)
    // a card wrapped in a link is not chrome (2 findings); a bounce curve is bounce-easing's (none here)
    expect(of(r).filter((x) => x.selector.endsWith('div#inlink'))).toHaveLength(2)
    expect(of(r).filter((x) => /bounce/.test(x.selector))).toEqual([])
    // a card wrapped in a link is not chrome (2 findings); a bounce curve is bounce-easing's (none here)
    expect(of(r).filter((x) => x.selector.endsWith('div#inlink'))).toHaveLength(2)
    expect(of(r).filter((x) => /bounce/.test(x.selector))).toEqual([])
    expect(of(r).filter((x) => /spinner|button|\.ok|h1/.test(x.selector))).toEqual([])
  }, 60_000)

  test('D-209 green: one ease-out heading and the chrome give nothing', async () => {
    const r = await audit(options([fx('marketing-motion-green')], both), browser)
    expect(of(r)).toEqual([])
  }, 60_000)

  test('D-209 off without both flags: the red page gives nothing under --profile site alone, or --marketing alone, or the default', async () => {
    for (const o of [
      { ...both, marketing: undefined },
      { ...both, profile: undefined },
      { widths: [1280], themes: ['light' as const] },
    ]) {
      const r = await audit(options([fx('marketing-motion-red')], o), browser)
      expect(of(r)).toEqual([])
    }
  }, 120_000)

  test("D-209 the kit's demo, buttons, org-picker and the marketing fixture give no marketing-motion finding", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          `${base}/dist/demo/pages/org-picker.da.html`,
          fx('marketing'),
        ],
        both,
      ),
      browser,
    )
    expect(of(r).map((f) => `${f.rule} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// D-210 and D-211: canvas-motion and reduced-motion, the site profile with --marketing
describe('canvas-motion and reduced-motion (D-210, D-211)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const both = {
    widths: [1280],
    themes: ['light' as const],
    profile: 'site' as const,
    marketing: true,
  }
  const tail = (f: { selector: string }) => f.selector.split(' > ').pop()

  test('D-210 red: the canvas without aria-hidden, the webgl context and the per-frame resize (one finding)', async () => {
    const r = await audit(options([fx('canvas-motion-red')], both), browser)
    const f = of(r, 'canvas-motion').map((x) => `${x.severity} ${tail(x)}: ${x.value}`)
    expect(f).toContain(
      'error canvas#c3: canvas#c3 is not hidden from screen readers; a decorative canvas takes aria-hidden="true"',
    )
    expect(f).toContain(
      'error canvas#c4: canvas#c4 asks for a webgl context; marketing pages draw no 3D (brand/README.md section 10)',
    )
    const c5 = f.filter((x) => x.includes('canvas#c5'))
    expect(c5).toHaveLength(1)
    expect(c5[0]).toMatch(
      /^error canvas#c5: canvas#c5 is redrawn at its size \d+ times in 3 s with no resize; set its size on resize only \(brand README section 10\)$/,
    )
    expect(of(r, 'canvas-motion')).toHaveLength(3)
  }, 60_000)

  test('D-211 red: two animations still run under reduce; the chrome spinner and the steps() timer are not reported', async () => {
    const r = await audit(options([fx('canvas-motion-red')], both), browser)
    const f = of(r, 'reduced-motion').map((x) => `${x.severity} ${tail(x)}: ${x.value}`)
    expect(f.sort()).toEqual([
      'error div#f2: div#f2 animates under prefers-reduced-motion: reduce; stop it or make it instant there (D-27)',
      'error h2.hero: h2.hero animates under prefers-reduced-motion: reduce; stop it or make it instant there (D-27)',
    ])
  }, 60_000)

  test('D-210 and D-211 green: an aria-hidden 2d canvas drawn once and an animation with a reduce rule give nothing', async () => {
    const r = await audit(options([fx('canvas-motion-green')], both), browser)
    expect(of(r, 'canvas-motion')).toEqual([])
    expect(of(r, 'reduced-motion')).toEqual([])
  }, 60_000)

  test('D-210 and D-211 off without both flags: the red page gives nothing under --profile site alone, --marketing alone, or the default', async () => {
    for (const o of [
      { ...both, marketing: undefined },
      { ...both, profile: undefined },
      { widths: [1280], themes: ['light' as const] },
    ]) {
      const r = await audit(options([fx('canvas-motion-red')], o), browser)
      expect(of(r, 'canvas-motion')).toEqual([])
      expect(of(r, 'reduced-motion')).toEqual([])
    }
  }, 120_000)

  test("D-210 and D-211 the kit's demo, buttons, org-picker and the marketing fixture give none", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          `${base}/dist/demo/pages/org-picker.da.html`,
          fx('marketing'),
        ],
        both,
      ),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'canvas-motion' || f.rule === 'reduced-motion')
        .map((f) => `${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 180_000)

  test('D-211 the chrome bucket of reducedMotion is the one of marketingMotion', () => {
    const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
    const lists = [...src.matchAll(/const CHROME =\s*\n?\s*'([^']+)'/g)].map((m) => m[1])
    expect(lists.length).toBeGreaterThanOrEqual(2)
    expect(new Set(lists).size).toBe(1)
  })
})

// D-213: the kit's own rhythm faults the calibration found stay fixed
describe('kit rhythm (D-213)', () => {
  test('the account_unavailable refusal pages have no stack-rhythm finding on the card, and buttons.html no form-rhythm finding', async () => {
    const one = { widths: [1280], themes: ['light' as const] }
    const refused = await audit(
      options(
        ['en', 'da'].map((l) => `${base}/dist/demo/pages/refused-account_unavailable.${l}.html`),
        { ...one, product: 'dataspring' },
      ),
      browser,
    )
    expect(
      all(refused).filter((f) => f.rule === 'stack-rhythm' && f.selector.includes('std-page')),
    ).toEqual([])
    const buttons = await audit(options([`${base}/dist/demo/buttons.html`], one), browser)
    expect(all(buttons).filter((f) => f.rule === 'form-rhythm')).toEqual([])
    // the theme-preview page at 1280 and 380: D-215 (merged before this in kit train 4) skips the gap between wrapped
    // flex lines, so the page has no form-rhythm finding at all (D-213's merge note)
    const preview = await audit(
      options([`${base}/dist/demo/theme-preview.html`], { ...one, widths: [1280, 380] }),
      browser,
    )
    expect(all(preview).filter((f) => f.rule === 'form-rhythm')).toEqual([])
  }, 120_000)
})

// text-rules (D-256): seven brand text checks on the real DOM (em-dash, exclamation-mark, emoji, heading-number, heading-comma,
// many-commas, alt-text), the data-example-wrong mark and the one rule's count line, and product-name's genitive and attributes.
describe('text rules (D-256)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }
  const run = async (name: string, extra: Partial<AuditOptions> = {}) =>
    audit(options([fx(name)], { ...desk, ...extra }), browser)
  const advice = { commaAdvice: true }
  const ids = (r: AuditResult, rule: string) =>
    of(r, rule).map((f) => f.selector.split(' > ').pop()!.replace(/^.*#/, ''))

  test('em-dash: an em dash and a spaced en dash are errors; a range, hidden text, code and a marked example are not', async () => {
    const r = await run('text-em-dash-red')
    const f = of(r, 'em-dash')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    // a cell that is only a dash is a placeholder; "3 kunder – 2 svar" and a date before a pause are no date range (D-283)
    expect(ids(r, 'em-dash')).toEqual(
      ['em', 'en', 'cell', 'cell-en > span', 'count', 'half'].map((x) => x.split(' > ').pop()!),
    )
    expect(of(await run('text-em-dash-green'), 'em-dash')).toEqual([])
  }, 90_000)

  test('exclamation-mark: text, placeholder, alt, title, aria-label and the meta description; not code, pre, hidden, a marked example or a customer', async () => {
    const r = await run('text-exclamation-mark-red')
    expect(new Set(of(r, 'exclamation-mark').map((x) => x.severity))).toEqual(new Set(['error']))
    expect(ids(r, 'exclamation-mark').sort()).toEqual([
      'alt',
      'aria',
      'h',
      'meta',
      'p',
      'ph',
      'title',
    ])
    expect(of(await run('text-exclamation-mark-green'), 'exclamation-mark')).toEqual([])
  }, 90_000)

  test('emoji: a rocket, a flag, a star, a bolt, a heart, check marks and a text symbol in emoji form; not text symbols or code', async () => {
    const r = await run('text-emoji-red')
    expect(new Set(of(r, 'emoji').map((x) => x.severity))).toEqual(new Set(['error']))
    expect(ids(r, 'emoji')).toEqual([
      'rocket',
      'flag',
      'star',
      'bolt',
      'heart',
      'check',
      'selector',
    ])
    expect(of(await run('text-emoji-green'), 'emoji')).toEqual([])
  }, 90_000)

  test('heading-number: "1.", "2)", "1.1", role=heading, h5, h6 and a nested strong; not "3 ting", "24 timer", a date or a list item', async () => {
    const r = await run('text-heading-number-red')
    expect(new Set(of(r, 'heading-number').map((x) => x.severity))).toEqual(new Set(['error']))
    expect(ids(r, 'heading-number')).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(of(await run('text-heading-number-green'), 'heading-number')).toEqual([])
  }, 90_000)

  test('heading-comma: a comma in a heading is review (advice, as many-commas); a decimal comma and a comma in body text are not', async () => {
    const r = await run('text-heading-comma-red', advice)
    expect(new Set(of(r, 'heading-comma').map((x) => x.severity))).toEqual(new Set(['review']))
    expect(ids(r, 'heading-comma')).toEqual(['a', 'b', 'c'])
    expect(of(await run('text-heading-comma-green', advice), 'heading-comma')).toEqual([])
  }, 90_000)

  test('many-commas: four commas in a sentence, also across inline tags, is review, not an error; decimals and abbreviations are not counted', async () => {
    const r = await run('text-many-commas-red', advice)
    expect(new Set(of(r, 'many-commas').map((x) => x.severity))).toEqual(new Set(['review']))
    expect(ids(r, 'many-commas')).toEqual(['a', 'b'])
    // off by default: without --comma-advice the same page gives neither comma rule
    const off = await run('text-many-commas-red')
    expect([...of(off, 'many-commas'), ...of(off, 'heading-comma')]).toEqual([])
    expect(of(await run('text-many-commas-green', advice), 'many-commas')).toEqual([])
  }, 90_000)

  test('alt-text: no alt, a role=img with no name and an image input with no alt are errors; a vague label is review', async () => {
    const r = await run('text-alt-text-red')
    const f = of(r, 'alt-text')
    expect(f.map((x) => [x.selector.split(' > ').pop()!.replace(/^.*#/, ''), x.severity])).toEqual([
      ['noalt', 'error'],
      ['roleimg', 'error'],
      ['inputimg', 'error'],
      ['vague', 'review'],
      ['vagueinput', 'review'],
    ])
    expect(of(await run('text-alt-text-green'), 'alt-text')).toEqual([])
  }, 90_000)

  test('text-opt-out: data-tjek is an error; data-example-wrong skips its subtree and shows one count line (review)', async () => {
    const r = await run('text-opt-out-red')
    const f = of(r, 'text-opt-out')
    expect(f.map((x) => x.severity)).toEqual(['error', 'review'])
    expect(f[0]!.value).toBe('data-tjek is used')
    expect(f[1]!.value).toMatch(/^2 elements are marked data-example-wrong/)
    // the marked elements' text gave no other finding; the unmarked data-tjek paragraph did
    expect(of(r, 'exclamation-mark').map((x) => x.selector.split(' > ').pop())).toEqual(['p#tjek'])
    expect(of(r, 'emoji')).toEqual([])
    expect(of(await run('text-opt-out-green'), 'text-opt-out')).toEqual([])
  }, 90_000)

  test('product-name: a name before a full stop, a genitive and an attribute or the meta description are found; the right spellings are not', async () => {
    const r = await run('text-product-name-red')
    expect(of(r, 'product-name').map((f) => f.value)).toEqual([
      'text says "sitespring"; write SiteSpring',
      'text says "forsprings"; write Forsprings',
      'alt says "Pulsespring"; write PulseSpring',
      'title says "Flow spring"; write FlowSpring',
      'placeholder says "DATASPRING"; write DataSpring',
      'meta description says "brain spring"; write BrainSpring',
    ])
    expect(of(await run('text-product-name-green'), 'product-name')).toEqual([])
  }, 90_000)

  test("ui's own demo and button inventory have no finding of the text rules (D-256); with --comma-advice only the two comma rules speak", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    const rules = new Set([
      'em-dash',
      'exclamation-mark',
      'emoji',
      'heading-number',
      'heading-comma',
      'many-commas',
      'alt-text',
      'text-opt-out',
      'product-name',
    ])
    expect(
      all(r)
        .filter((f) => rules.has(f.rule))
        .map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
    const adv = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [1280],
        themes: ['light'],
        commaAdvice: true,
      }),
      browser,
    )
    expect(
      new Set(
        all(adv)
          .filter((f) => rules.has(f.rule))
          .map((f) => f.rule),
      ),
    ).toEqual(new Set(['heading-comma', 'many-commas']))
  }, 180_000)
})

// cell-two-facts (D-260): a cell or list row packs two facts into one text block. Always an error.
describe('cell-two-facts (D-260)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const two = (r: AuditResult) => all(r).filter((f) => f.rule === 'cell-two-facts')

  test('a name then an address, an address then a date, a link then a date or an amount, and a list row are errors, one per cell', async () => {
    const r = await audit(
      options([fx('cell-two-facts-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = two(r).filter((x) => x.width === 1280)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(
      [
        'td#link-amount',
        'td#link-date',
        'td#mail-date',
        'td#name-mail',
        'td#span-mail',
        'li#row-mail',
      ].sort(),
    )
    expect(f.find((x) => x.selector.endsWith('td#name-mail'))!.value).toMatch(
      /^"Acme Ltd" and "anna@acme.example" are two facts in one text block/,
    )
    expect(two(r).filter((x) => x.width === 380)).toHaveLength(f.length)
  }, 60_000)

  test('a name over a muted address in two blocks, a single address, date, link or mailto link, a label, two addresses and a count have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('cell-two-facts-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(two(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// table-header-cells (D-273): a heading over every column. Always an error.
describe('table-header-cells (D-273)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const heads = (r: AuditResult) => all(r).filter((f) => f.rule === 'table-header-cells')

  test('3 headings over 4 cells and an empty header cell are one error per table', async () => {
    const r = await audit(
      options([fx('table-header-cells-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = heads(r).filter((x) => x.width === 1280)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'table#empty-header',
      'table#three-over-four',
    ])
    expect(f.find((x) => x.selector.endsWith('three-over-four'))!.value).toMatch(
      /3 headings over 4 cells in 2 rows/,
    )
    expect(heads(r).filter((x) => x.width === 380)).toHaveLength(f.length)
  }, 60_000)

  test('colspan, rowspan, hidden header text, an aria-label, a presentation table and a table with no th have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('table-header-cells-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(heads(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// short-value-wraps (D-274): a date, a time or a number with a unit drawn on two lines or more. Always an error.
describe('short-value-wraps (D-274)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const wraps = (r: AuditResult) => all(r).filter((f) => f.rule === 'short-value-wraps')

  test('a date in a narrow column over three lines is an error at 380 px', async () => {
    const r = await audit(
      options([fx('short-value-wraps-red')], { widths: [380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = wraps(r)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(
      ['li#row-date', 'td#text-date', 'time'].sort(),
    )
    expect(f.find((x) => x.selector.endsWith('td#text-date'))!.value).toMatch(
      /^"12 December 2026" is a short value drawn on \d lines/,
    )
  }, 60_000)

  test('a time on one line, long prose, a long address and a code have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('short-value-wraps-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(wraps(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('a long time in running text wraps in a card at 380 px and does not widen the page; one in a cell stays on its line', async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 900 } })
    try {
      await page.goto(fx('short-value-wraps-green'))
      const m = await page.evaluate(() => {
        const lines = (sel: string) =>
          new Set([...document.querySelector(sel)!.getClientRects()].map((r) => Math.round(r.top)))
            .size
        return {
          running: lines('#long-time'),
          bullet: lines('#bullet time'),
          cell: lines('#time-nowrap time'),
          page: document.documentElement.scrollWidth,
          digits: getComputedStyle(document.querySelector('#long-time')!).fontVariantNumeric,
        }
      })
      expect(m.running).toBeGreaterThan(1)
      expect(m.bullet).toBeGreaterThan(1)
      expect(m.cell).toBe(1)
      expect(m.page).toBeLessThanOrEqual(380)
      expect(m.digits).toBe('tabular-nums')
    } finally {
      await page.close()
    }
  }, 60_000)
})

// row-overlap (D-275): the drawn text of one child covers a sibling in a row. Always an error.
describe('row-overlap (D-275)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const over = (r: AuditResult) => all(r).filter((f) => f.rule === 'row-overlap')

  test('a long address and a long URL drawn past a fixed text box over the button beside them are errors at 1280 and 380', async () => {
    const r = await audit(
      options([fx('row-overlap-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const w of [1280, 380]) {
      const f = over(r).filter((x) => x.width === w)
      expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
        'div#flex-row',
        'div#grid-row',
      ])
    }
  }, 60_000)

  test('the kit row with the same address, a badge on an avatar and an open menu have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('row-overlap-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(over(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// card-padding-even (D-276): the space above a card's text and below it differ by more than 8px. Always an error.
describe('card-padding-even (D-276)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const even = (r: AuditResult) => all(r).filter((f) => f.rule === 'card-padding-even')

  test('a last paragraph with a bottom margin inside a card is an error', async () => {
    const r = await audit(
      options([fx('card-padding-even-red')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = even(r)
    expect(f).toHaveLength(4)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f[0]!.selector).toMatch(/div#empty-state$/)
  }, 60_000)

  test('an even card, a stretched card, a card with a minimum height, an image on top and a footer band have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('card-padding-even-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(even(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// one-current (D-277): one item of a menu is marked as the page. Always an error.
describe('one-current (D-277)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const one = (r: AuditResult) => all(r).filter((f) => f.rule === 'one-current')

  test('two items marked in one nav, and one item that only looks current, are an error each', async () => {
    const r = await audit(
      options([fx('one-current-red')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const width of [1280, 380])
      for (const theme of ['light', 'dark']) {
        const f = one(r).filter((x) => x.width === width && x.theme === theme)
        expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(['a', 'a'])
        expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      }
  }, 60_000)

  test('one marked item, aria-current=false, a parent and child on two levels, the language switch and the product switcher have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('one-current-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(one(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('a hovered item that shares the current look is not named', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(fx('one-current-green'))
      await page.hover('#hover-me')
      expect(await page.evaluate(oneCurrent as () => BasicsFinding[])).toEqual([])
    } finally {
      await page.close()
    }
  }, 60_000)
})

// stacked-touch under the bar (D-278): the first box of main touches the bar above it. Always an error.
describe('stacked-touch under the bar (D-278)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const st = (r: AuditResult) => all(r).filter((f) => f.rule === 'stacked-touch')

  test('a card at 0 px under the bar is an error, at 1280 and 380', async () => {
    const r = await audit(
      options([fx('stacked-touch-bar-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    for (const w of [1280, 380]) {
      const f = st(r).filter((x) => x.width === w)
      expect(f).toHaveLength(1)
      expect(f[0]!.severity).toBe('error')
      expect(f[0]!.value).toMatch(/the first box of the page touches the bar/)
    }
  }, 60_000)

  test('the kit standard page and a full-bleed band under the bar have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('stacked-touch-bar-green'), fx('stacked-touch-bar-band')], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(st(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
    // both rules pass on the same page: the card sits 24 px under the bar, the most bar-gap allows
    expect(all(r).filter((f) => f.rule === 'bar-gap')).toEqual([])
  }, 60_000)
})

// bar-word-cut (D-279): a brand word cut by an ellipsis, or a tab strip cut with no fade. Always an error.
describe('bar-word-cut (D-279)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const cut = (r: AuditResult) => all(r).filter((f) => f.rule === 'bar-word-cut')
  const WIDTHS = [1280, 390, 380]

  test('a brand word cut by an ellipsis and a tab strip with no fade are one error each, at every width', async () => {
    const r = await audit(
      options([fx('bar-word-cut-red')], { widths: WIDTHS, themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const w of WIDTHS) {
      for (const t of ['light', 'dark']) {
        const f = cut(r).filter((x) => x.width === w && x.theme === t)
        expect(f.map((x) => x.selector.split(' > ').pop()).sort(), `${w} ${t}`).toEqual([
          'div#strip',
          'span.word',
        ])
        expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      }
    }
  }, 120_000)

  test('the mark only, the whole word and a tab strip with its fade have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('bar-word-cut-green')], { widths: WIDTHS, themes: ['light', 'dark'] }),
      browser,
    )
    expect(cut(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)

  test('the brand link has the same accessible name with the word shown and with the mark only', async () => {
    const page = await browser.newPage()
    try {
      const names: string[] = []
      const shown: boolean[] = []
      for (const w of [1280, 320]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.goto(fx('bar-word-cut-green'))
        await page.evaluate(() => document.fonts.ready)
        names.push((await page.locator('a.brand').getAttribute('aria-label')) ?? '')
        shown.push(
          await page.locator('a.brand .word').evaluate((el) => {
            const b = el.closest('.brand')!.getBoundingClientRect()
            const r = el.getBoundingClientRect()
            return r.left < b.right - 1 && r.top < b.bottom - 1
          }),
        )
      }
      expect(shown).toEqual([true, false])
      expect(names[0]).toBe('Acme Fakturering og Betalinger')
      expect(names[1]).toBe(names[0])
      expect(await page.getByRole('link', { name: names[0]! }).count()).toBe(1)
    } finally {
      await page.close()
    }
  }, 60_000)
})

// ghost-filled (D-280): a button marked ghost and filled with the primary colour. Always an error.
describe('ghost-filled (D-280)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const filled = (r: AuditResult) => all(r).filter((f) => f.rule === 'ghost-filled')

  test("a product's base rule that fills the kit's ghost, a ghost link and a barecn ghost is an error each", async () => {
    const r = await audit(
      options([fx('ghost-filled-red')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const width of [1280, 380])
      for (const theme of ['light', 'dark']) {
        const f = filled(r).filter((x) => x.width === width && x.theme === theme)
        expect(f.map((x) => x.selector).sort()).toEqual([
          'a#kit-link',
          'button#barecn-ghost',
          'button#kit-ghost',
        ])
        expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      }
  }, 60_000)

  test("a console page in barecn's markup and a console's file order has no finding, light and dark", async () => {
    const r = await audit(
      options([fx('barecn-ghost')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(filled(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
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
  const PRICE =
    '.price { font: 600 var(--text-marketing-h3)/var(--leading-content-lede) var(--font-sans);'
  const VARIANTS: Record<string, string> = {
    marketing: MARKETING,
    slides: readFileSync(join(root, 'test/fixtures/book-slides.html'), 'utf8'),
    condensed: MARKETING.replace(
      PRICE,
      PRICE.replace('600', '800').replace('--font-sans', '--font-display'),
    ),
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
})
