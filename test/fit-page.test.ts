// Fit mode and the compact page header (D-268), without a browser: the fixtures are the helpers' own output, and the fit chain is
// `contain: paint`, never an overflow that a script could scroll. test/fit-page-browser.test.ts measures the pages in Chromium.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { FIT_PAGES, fitPage } from './fixtures/fit-page.page.ts'

const css = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')

/** The declarations of the rule whose selector list is exactly `selector`. */
const rule = (selector: string) => {
  const at = css.indexOf(`${selector} {`)
  if (at < 0) throw new Error(`no rule ${selector}`)
  return css.slice(at, css.indexOf('}', at))
}

describe('fit mode (D-268)', () => {
  test("test/fixtures/fit-page-*.html are the helpers' own output (node test/fixtures/fit-page.page.ts <name> writes them)", () => {
    for (const name of FIT_PAGES)
      expect(
        readFileSync(new URL(`./fixtures/fit-page-${name}.html`, import.meta.url), 'utf8'),
        name,
      ).toBe(fitPage(name))
  })

  test('the red page has no data-fit and the plain header; the green pages have data-fit on main and the compact header', () => {
    expect(fitPage('red')).not.toContain('data-fit')
    expect(fitPage('red')).not.toContain('data-compact')
    for (const name of ['green', 'barecn', 'block'] as const) {
      expect(fitPage(name), name).toContain('<main id="main" class="wrap" data-fit>')
      expect(fitPage(name), name).toMatch(/<header [^>]*data-compact/)
    }
  })

  test('every box of the chain is contain: paint and none is an overflow box a script could scroll', () => {
    const chain = rule(
      'body :has(main.wrap[data-fit]),\n  main.wrap[data-fit],\n  main.wrap[data-fit] .fit-fill',
    )
    expect(chain).toContain('contain: paint;')
    expect(chain).toContain('min-block-size: 0;')
    const root = rule(':root:has(main.wrap[data-fit]),\n  body:has(main.wrap[data-fit])')
    expect(root).toContain('block-size: 100dvh;')
    expect(root).toContain('contain: paint;')
    const fit = css.slice(css.indexOf('/* --- Fit mode')).replace(/\/\*[\s\S]*?\*\//g, '')
    // the one scroll container is .fit-scroll; nothing else in the fit rules clips by overflow
    expect(fit.match(/overflow[\w-]*:/g)).toEqual(['overflow-y:'])
    expect(rule('main.wrap[data-fit] .fit-scroll')).toContain('overflow-y: auto;')
  })

  test('every fit rule is under main.wrap[data-fit]: without the attribute the same markup is an ordinary page', () => {
    const fit = css.slice(css.indexOf('/* --- Fit mode'), css.lastIndexOf('}'))
    const selectors = [...fit.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)].flatMap(
      (m) => m[1]!.split(',').map((s) => s.trim()),
    )
    expect(selectors.length).toBeGreaterThan(8)
    for (const s of selectors) expect(s, s).toContain('main.wrap[data-fit]')
  })
})
