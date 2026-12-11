// D-146: lint:source. The red fixture must be caught, the neutral cases must pass, and the real tree must be green.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  applyAllow,
  lintCssText,
  lintSource,
  lintTsText,
  loadAllow,
} from '../scripts/lint-source.ts'

const root = join(import.meta.dirname, '..')
const red = readFileSync(join(root, 'test/fixtures/lint-source-red.css'), 'utf8')

describe('lint:source (D-146)', () => {
  test('the red fixture is caught by every rule', () => {
    const f = lintCssText('test/fixtures/lint-source-red.css', red)
    const of = (r: string) => f.filter((x) => x.rule === r).map((x) => x.match)
    expect(of('colour')).toEqual(['#ff0000', 'rgb(10 20 30)'])
    expect(of('touch-floor')).toEqual([
      'button.fixture-small { min-height: 20px }',
      'button.fixture-small { width: 30px }',
    ])
    expect(of('one-sided')).toEqual([
      '.fixture-callout { border-left: 4px solid var(--primary) }',
      '.fixture-card { border-top: 3px solid var(--primary) }',
    ])
  })

  test('neutral dividers, the token size and a hit-area pseudo-element pass', () => {
    const css = `.x-card-footer { border-top: 1px solid var(--border); }
      button.a { min-height: var(--control-touch); }
      button.a::after { width: 20px; height: 20px; }
      .nav-item { border-bottom: 2px solid var(--primary); }
      .c { color: var(--foreground); background: color-mix(in srgb, var(--primary) 10%, transparent); }`
    expect(lintCssText('x.css', css)).toEqual([])
  })

  test('a CSS string and an inline style in a .ts file are scanned', () => {
    const ts =
      'export const css = `.my-notice { border-left: 3px solid var(--danger); color: #abc; }`;\nexport const h = \'<button class="b" style="height:24px">x</button>\';'
    const f = lintTsText('src/x.ts', ts)
    expect(f.map((x) => x.rule).sort()).toEqual(['colour', 'one-sided', 'touch-floor'])
  })

  test('a .ts comment, an anchor and an entity are not colours', () => {
    expect(
      lintTsText('src/x.ts', '// #fff\nexport const a = \'<a href="#main">&#123;</a>\';'),
    ).toEqual([])
  })

  test('the tree is green: every hit is in lint-allow.json, each with a reason, none stale', () => {
    const r = applyAllow(lintSource(root), loadAllow(root))
    expect(r.open).toEqual([])
    expect(r.stale).toEqual([])
    expect(r.weak).toEqual([])
  })

  test('without the allow list the red fixture fails the gate', () => {
    const r = applyAllow(lintCssText('test/fixtures/lint-source-red.css', red), [])
    expect(r.open.length).toBeGreaterThan(0)
  })
})
