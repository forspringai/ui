// D-220: every UI basics rule has a red fixture, a green fixture and a line in docs/usage.md that names it in backticks, and
// BASICS_RULES (the policy list, D-157) is the BasicsRule union. Node only, so it runs in test:ci.
// A rule tick that adds a BasicsRule must add its row to RULE_FIXTURES, its fixtures to test/fixtures/ and its usage.md line,
// or this test fails.
// A file that holds both the fault and its fixed shape (ui-basics.html, kit-leak.html ...) may stand in red and in green; the
// browser test in test/audit.test.ts says which elements are which.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { BasicsRule } from '../src/audit/basics-measures.js'
import { BASICS_RULES } from '../src/audit/policy.js'

const here = (p: string) => new URL(p, import.meta.url)

const RULE_FIXTURES: Record<BasicsRule, { red: string[]; green: string[] }> = {
  'check-shape': { red: ['ui-basics.html'], green: ['ui-basics.html'] },
  'row-action-centre': {
    red: ['ui-basics.html', 'row-action-words.html', 'row-action-bare.html'],
    green: ['row-action-words.html', 'row-action-bare.html'],
  },
  'control-padding': { red: ['ui-basics.html'], green: ['ui-basics.html'] },
  'line-clip': { red: ['ui-basics.html'], green: ['ui-basics.html'] },
  'kit-leak': { red: ['kit-leak.html', 'kit-leak-html.html'], green: ['kit-leak.html'] },
  'kit-class': { red: ['kit-class.html'], green: ['kit-class.html'] },
  'control-wrap': {
    red: ['control-wrap.html'],
    green: ['control-wrap.html', 'control-wrap-rows.html'],
  },
  'bar-gap': {
    red: ['bar-gap-48.html', 'bar-gap-44.html', 'bar-gap-crumbs-48.html'],
    green: ['bar-gap-24.html', 'bar-gap-title.html', 'bar-gap-none.html', 'bar-gap-token.html'],
  },
  'viewport-spacing': { red: ['viewport-spacing.html'], green: ['viewport-spacing-green.html'] },
  'radius-consistency': {
    red: ['radius-consistency.html'],
    green: ['radius-consistency-green.html'],
  },
  measure: { red: ['measure.html'], green: ['measure-green.html'] },
  'row-action-size': { red: ['row-actions.html'], green: ['row-actions-green.html'] },
  'orphan-glyph': { red: ['row-actions.html'], green: ['row-actions-green.html'] },
  'button-gap': { red: ['row-actions.html'], green: ['row-actions-green.html'] },
  'hit-area': { red: ['hit-area.html'], green: ['hit-area-green.html'] },
  'looks-like-control': {
    red: ['looks-like-control.html', 'looks-like-control-segmented-fake.html'],
    green: ['looks-like-control-green.html', 'looks-like-control-segmented.html'],
  },
  'bar-overlap': { red: ['bar-one-look-red.html'], green: ['bar-one-look.en.html'] },
  'bar-one-look': { red: ['bar-one-look-red.html'], green: ['bar-one-look.en.html'] },
  'one-sided-border': { red: ['one-sided-border.html'], green: ['one-sided-border-green.html'] },
  'control-radius': { red: ['control-radius.html'], green: ['control-radius-green.html'] },
  'control-height': { red: ['control-height.html'], green: ['control-height-green.html'] },
  'text-wrap': { red: ['text-wrap.html'], green: ['text-wrap-green.html'] },
  'card-flat': { red: ['card-flat-red.html'], green: ['card-flat-green.html'] },
  'oversized-h1': { red: ['oversized-h1.html'], green: ['oversized-h1-green.html'] },
  'gradient-text': { red: ['gradient-text.html'], green: ['gradient-text-green.html'] },
  'bounce-easing': { red: ['bounce-easing.html'], green: ['bounce-easing-green.html'] },
  'tight-leading': { red: ['tight-leading.html'], green: ['tight-leading-green.html'] },
  'skipped-heading': { red: ['skipped-heading.html'], green: ['skipped-heading-green.html'] },
  'icon-tile-stack': { red: ['icon-tile-stack.html'], green: ['icon-tile-stack-green.html'] },
  'kicker-above-heading': {
    red: ['kicker-above-heading.html'],
    green: ['kicker-above-heading-green.html'],
  },
  'product-name': { red: ['product-name-red.html'], green: ['product-name-green.html'] },
  'chrome-tone': { red: ['chrome-tone-red.html'], green: ['chrome-tone-green.html'] },
}

/** The ids quoted in the `export type BasicsRule =` block of basics-measures.ts. */
function unionIds(): string[] {
  const src = readFileSync(here('../src/audit/basics-measures.ts'), 'utf8')
  const block = /export type BasicsRule =([\s\S]*?)\nexport /.exec(src)
  expect(block, 'the BasicsRule union').not.toBeNull()
  return [...block![1]!.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]!)
}

test('BASICS_RULES is the BasicsRule union (D-157, D-220)', () => {
  const ids = unionIds()
  expect(ids.length).toBeGreaterThan(0)
  expect(new Set(BASICS_RULES)).toEqual(new Set(ids))
  expect(new Set(BASICS_RULES).size).toBe(BASICS_RULES.length)
})

test('every BasicsRule has a RULE_FIXTURES row and no row names an unknown rule', () => {
  expect(Object.keys(RULE_FIXTURES).sort()).toEqual([...unionIds()].sort())
})

test('every row has a red and a green fixture, and each file exists', () => {
  for (const [rule, { red, green }] of Object.entries(RULE_FIXTURES)) {
    expect(red.length, `${rule}: a red fixture`).toBeGreaterThan(0)
    expect(green.length, `${rule}: a green fixture`).toBeGreaterThan(0)
    for (const f of [...red, ...green])
      expect(existsSync(here(`./fixtures/${f}`)), `${rule}: test/fixtures/${f}`).toBe(true)
  }
})

test('every listed fixture is named by a test that loads it', () => {
  const dir = new URL('./', import.meta.url)
  const tests = readdirSync(dir)
    .filter((f) => f.endsWith('.test.ts') && f !== 'rule-coverage.test.ts')
    .map((f) => readFileSync(new URL(f, dir), 'utf8'))
    .join('\n')
  for (const [rule, { red, green }] of Object.entries(RULE_FIXTURES))
    for (const f of new Set([...red, ...green])) {
      // A test names a fixture as 'name', 'name.html' or `.../name.html`; the bare rule id in a comment does not count.
      const stem = f.replace(/\.html$/, '')
      const named = new RegExp(`[/'"\`]${stem}(\\.html|['"\`])`).test(tests)
      expect(named, `${rule}: no test loads test/fixtures/${f}`).toBe(true)
    }
})

test('docs/usage.md names every BasicsRule in backticks', () => {
  const usage = readFileSync(here('../docs/usage.md'), 'utf8')
  for (const rule of unionIds()) expect(usage, `usage.md: \`${rule}\``).toContain(`\`${rule}\``)
})
