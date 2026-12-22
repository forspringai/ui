// The audit's rules on the brand: product names, the chrome's tone, the figure's smallest size, one lockup.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import type { AuditResult } from '../src/audit/types.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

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
