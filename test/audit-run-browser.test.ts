// How the audit runs: redirects, single-page apps, the crawl, its arguments, the bin, and the fixture broken on purpose.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { beforeAll, describe, expect, test } from 'vitest'
import * as tokens from '../dist/tokens.js'
import { parseArgs, parseSize, redactor } from '../src/audit/args.ts'
import { audit, SETTLE_MAX } from '../src/audit/audit.ts'
import type { AuditOptions, AuditResult, Finding } from '../src/audit/types.ts'
import {
  all,
  api,
  base,
  browser,
  options,
  root,
  SESSION,
  serveAuditPages,
  slow,
} from './helpers/audit-pages.ts'

serveAuditPages()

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
