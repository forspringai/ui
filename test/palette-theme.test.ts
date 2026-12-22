// ui-audit's palette rule is per theme (D-97): a colour on a page audited in theme T passes only if it is a token colour of T
// (a light-only colour on a dark page is a finding), within +-2 per channel and at any alpha; --palette-error makes it an
// error. These are the rule's decisions on measurements; the rendered fixture is in test/audit-type-browser.test.ts (the browser suite).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { parseArgs } from '../src/audit/args.ts'
import { findings } from '../src/audit/audit.ts'

type Rgb = [number, number, number]
const LIGHT: Rgb = [38, 112, 15]
const DARK: Rgb = [61, 208, 106]
const sc = {
  sizes: [16],
  h1: [30, 40] as [number, number],
  radii: [0],
  palette: [LIGHT, DARK],
  palettes: { light: [LIGHT], dark: [DARK] },
  allowSpacing: [],
}
const box = (rgba: [number, number, number, number]) => ({
  selector: 'div.swatch',
  gsi: false,
  radii: ['0px', '0px', '0px', '0px'],
  spacing: [],
  colours: [{ prop: 'background-color', rgba }],
})
const run = (
  rgba: [number, number, number, number],
  theme?: 'light' | 'dark',
  scale: Parameters<typeof findings>[1] = sc,
) =>
  findings(
    { texts: [], boxes: [box(rgba)], smallTargets: [], primaries: [], fonts: [], slots: [] },
    scale,
    1280,
    theme,
  ).filter((f) => f.rule === 'palette')

describe('palette: per theme', () => {
  test('a light-only token colour is a finding on a dark page and none on a light page', () => {
    expect(run([...LIGHT, 1], 'light')).toEqual([])
    const dark = run([...LIGHT, 1], 'dark')
    expect(dark).toHaveLength(1)
    expect(dark[0]?.expected).toBe('a token colour of the dark theme (any alpha)')
  })

  test('the other way round: a dark-only token colour is a finding on a light page', () => {
    expect(run([...DARK, 1], 'dark')).toEqual([])
    expect(run([...DARK, 1], 'light')[0]?.expected).toBe(
      'a token colour of the light theme (any alpha)',
    )
  })

  test("a colour of the page's own theme passes in each theme", () => {
    expect(run([...LIGHT, 1], 'light')).toEqual([])
    expect(run([...DARK, 1], 'dark')).toEqual([])
  })

  test('+-2 per channel and any alpha still hold', () => {
    expect(run([40, 110, 17, 0.3], 'light')).toEqual([])
    expect(run([41, 112, 15, 1], 'light')).toHaveLength(1)
  })

  test("with no theme given, or a scale with no per-theme palettes, both themes' colours together pass (the old behaviour)", () => {
    expect(run([...LIGHT, 1])).toEqual([])
    expect(run([...DARK, 1])).toEqual([])
    const { palettes: _p, ...union } = sc
    expect(run([...DARK, 1], 'light', union)).toEqual([])
  })
})

describe('palette: --palette-error', () => {
  test('findings are warnings by default and errors with the flag', () => {
    expect(run([...LIGHT, 1], 'dark')[0]?.severity).toBe('warning')
    expect(run([...LIGHT, 1], 'dark', { ...sc, paletteError: true })[0]?.severity).toBe('error')
  })

  test('the flag is parsed, takes no value, and is off by default', () => {
    const on = parseArgs(['--palette-error', 'http://127.0.0.1:1/'], ['forspring'])
    expect('opts' in on && on.opts.paletteError).toBe(true)
    const off = parseArgs(['http://127.0.0.1:1/'], ['forspring'])
    expect('opts' in off && off.opts.paletteError).toBe(false)
    expect(
      'refusal' in parseArgs(['--palette-error=1', 'http://127.0.0.1:1/'], ['forspring']),
    ).toBe(true)
  })
})

// --theme FILE (D-264): an app's customer theme, held to validateTheme, whose CSS the palette rule resolves the roles under. The
// rendered proof (the recipe's page passes the palette rule with it and has the accent's two warnings without it) is in
// test/audit-pages-browser.test.ts, 'the app recipe (7jj)'.
describe('--theme', () => {
  const root = join(import.meta.dirname, '..')
  const URL_ = 'http://127.0.0.1:1/'
  const products = ['forspring', 'appspring']
  const dir = mkdtempSync(join(tmpdir(), 'ui-theme-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  test('a theme that validateTheme passes gives the run its CSS, read from where the run starts; none by default', () => {
    const p = parseArgs(
      ['--theme', 'test/fixtures/recipe-app/src/theme.json', '--product', 'appspring', URL_],
      products,
      {},
      root,
    )
    expect('opts' in p && p.opts.themeCss).toMatch(
      /\[data-customer-theme\] \{\n {2}--primary: light-dark\(#0b6e8a, #7cc8e0\);/,
    )
    const off = parseArgs([URL_], products, {}, root)
    expect('opts' in off && off.opts.themeCss).toBeUndefined()
  })

  test('a theme validateTheme refuses, a file that is not there or not JSON, and a missing value stop the run', () => {
    const low = join(dir, 'low.json')
    writeFileSync(
      low,
      JSON.stringify({ level: 'brand', brand: { accent: { light: '#7fb4c4', dark: '#7cc8e0' } } }),
    )
    const bad = join(dir, 'bad.json')
    writeFileSync(bad, '{ not json')
    const refused = parseArgs(['--theme', low, URL_], products)
    expect('refusal' in refused && refused.exit).toBe(2)
    expect('refusal' in refused && refused.refusal.reason).toBe('invalid_theme')
    expect('refusal' in refused && refused.refusal.note).toMatch(/theme\.accent\.contrast/)
    for (const f of [join(dir, 'none.json'), bad]) {
      const r = parseArgs(['--theme', f, URL_], products)
      expect('refusal' in r && [r.exit, r.refusal.reason]).toEqual([2, 'invalid_theme'])
    }
    const noValue = parseArgs([URL_, '--theme'], products)
    expect('refusal' in noValue && noValue.exit).toBe(64)
  })
})
