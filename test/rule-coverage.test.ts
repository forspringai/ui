// D-230: every UI basics rule has a red fixture, a green fixture and a line in docs/usage.md that names it in backticks, and
// BASICS_RULES (the policy list, D-157) is the BasicsRule union. Node only, so it runs in test:ci.
// A rule tick that adds a BasicsRule must add its row to RULE_FIXTURES, its fixtures to test/fixtures/ and its usage.md line,
// or this test fails.
// A file that holds both the fault and its fixed shape (ui-basics.html, kit-leak.html ...) may stand in red and in green; the
// browser tests in test/audit-*-browser.test.ts say which elements are which.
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
  'control-radius': {
    red: ['control-radius.html', 'control-radius-pill-red.html'],
    green: ['control-radius-green.html', 'control-radius-pill-green.html'],
  },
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
  'section-rhythm': { red: ['section-rhythm.html'], green: ['section-rhythm-green.html'] },
  'section-grounds': { red: ['section-grounds.html'], green: ['section-grounds-green.html'] },
  'one-dark-surface': { red: ['one-dark-surface.html'], green: ['one-dark-surface-green.html'] },
  'product-name': {
    red: ['product-name-red.html', 'text-product-name-red.html'],
    green: ['product-name-green.html', 'text-product-name-green.html'],
  },
  'chrome-tone': { red: ['chrome-tone-red.html'], green: ['chrome-tone-green.html'] },
  // the rules added after this table was first written (kit trains 3 and 4), one row each
  'block-gap': {
    red: ['block-gap-red.html', 'block-gap-marketing-red.html'],
    green: ['block-gap-green.html', 'block-gap-marketing-green.html'],
  },
  'face-by-role': { red: ['face-by-role-red.html'], green: ['face-by-role-green.html'] },
  'row-control-baseline': {
    red: ['row-control-baseline-red.html'],
    green: ['row-control-baseline-green.html'],
  },
  'status-needs-word': {
    red: ['status-needs-word-red.html'],
    green: ['status-needs-word-green.html'],
  },
  'doll-min-size': { red: ['doll-min-size.html'], green: ['doll-min-size-green.html'] },
  'one-lockup': { red: ['one-lockup.html'], green: ['one-lockup-green.html'] },
  'vague-link-text': { red: ['vague-link-text.html'], green: ['vague-link-text-green.html'] },
  'focus-ring': { red: ['focus-ring-red.html'], green: ['focus-ring-green.html'] },
  'accent-heading': { red: ['accent-heading-red.html'], green: ['accent-heading-green.html'] },
  'alt-says-nothing': {
    red: ['alt-says-nothing-red.html'],
    green: ['alt-says-nothing-green.html'],
  },
  'page-head': {
    red: ['page-head-red.html', 'page-head-relative.html', 'page-head-cdn.html'],
    green: ['page-head-green.html', 'page-head-2x.html'],
  },
  'asset-format': {
    red: ['asset-format.html', 'asset-format-cdn.html'],
    green: ['asset-format-green.html'],
  },
  'stretched-image': { red: ['stretched-image-red.html'], green: ['stretched-image-green.html'] },
  'skip-link': {
    red: ['skip-link-missing.html', 'skip-link-hidden.html', 'skip-link-small.html'],
    green: ['skip-link-green.html', 'skip-link-nonav-green.html', 'skip-link-modal-green.html'],
  },
  'content-width': { red: ['content-width.html'], green: ['content-width-green.html'] },
  'one-h1': {
    red: ['one-h1-none.html', 'one-h1-two.html'],
    green: ['one-h1-green.html', 'one-h1-fragment.html'],
  },
  'dialog-fit': {
    red: ['dialog-fit-tall.html', 'dialog-fit-narrow.html'],
    green: ['dialog-fit-green.html'],
  },
  'one-cta': { red: ['one-cta-red.html'], green: ['one-cta-green.html'] },
  'suite-row': {
    red: ['suite-row-missing.da.html', 'suite-row-wrong.da.html', 'suite-row-wrong.en.html'],
    green: ['suite-row-green.da.html', 'suite-row-green.en.html'],
  },
  'signin-link': { red: ['signin-link-red.html'], green: ['signin-link-green.html'] },
  'heading-colour': {
    red: ['heading-colour-red.html', 'heading-colour-oklch-red.html'],
    green: ['heading-colour-green.html'],
  },
  'marketing-motion': {
    red: ['marketing-motion-red.html'],
    green: ['marketing-motion-green.html'],
  },
  'canvas-motion': { red: ['canvas-motion-red.html'], green: ['canvas-motion-green.html'] },
  'reduced-motion': { red: ['canvas-motion-red.html'], green: ['canvas-motion-green.html'] },
  'marketing-type': { red: ['marketing-type-red.html'], green: ['marketing-type-green.html'] },
  'one-language': {
    red: ['one-language-red.da.html'],
    green: ['one-language-green.da.html', 'one-language-green.en.html'],
  },
  'ladder-role': {
    red: ['ladder-role-red.html', 'ladder-role-marketing-red.html'],
    green: ['ladder-role-green.html'],
  },
  'notice-touch': { red: ['notice-touch-red.html'], green: ['notice-touch-green.html'] },
  'stacked-touch': {
    red: ['stacked-touch-red.html', 'stacked-touch-bar-red.html'],
    green: [
      'stacked-touch-green.html',
      'stacked-touch-negatives.html',
      'stacked-touch-bar-green.html',
      'stacked-touch-bar-band.html',
    ],
  },
  'edge-align': {
    red: ['lone-offset-red.html'],
    green: ['lone-offset-green.html', 'lone-offset-negatives.html'],
  },
  'row-align': {
    red: ['lone-offset-red.html'],
    green: ['lone-offset-green.html', 'lone-offset-negatives.html'],
  },
  'table-scroll-needless': {
    red: ['table-wide-red.html', 'table-phone-fit-red.html'],
    green: ['table-wide-green.html', 'table-wide-negatives.html', 'table-phone-fit-green.html'],
  },
  'cell-baselines': {
    red: ['table-wide-red.html'],
    green: ['table-wide-green.html', 'table-wide-negatives.html'],
  },
  'table-last-control-visible': {
    red: ['table-last-control-red.html'],
    green: ['table-last-control-green.html'],
  },
  'empty-width': {
    red: ['empty-width-red.html', 'empty-width-row-red.html'],
    green: ['empty-width-green.html'],
  },
  'width-mismatch': {
    red: ['width-mismatch-red.html'],
    green: [
      'width-mismatch-green.html',
      'width-mismatch-negatives.html',
      'width-mismatch-narrow.html',
      'width-mismatch-bands.html',
    ],
  },
  'page-overflow-x': {
    red: [
      'page-overflow-x-red.html',
      'page-overflow-x-label-red.html',
      'page-overflow-x-pseudo-red.html',
    ],
    green: ['page-overflow-x-green.html', 'page-overflow-x-pseudo-green.html'],
  },
  'cell-two-facts': {
    red: ['cell-two-facts-red.html'],
    green: ['cell-two-facts-green.html'],
  },
  'table-header-cells': {
    red: ['table-header-cells-red.html'],
    green: ['table-header-cells-green.html'],
  },
  'short-value-wraps': {
    red: ['short-value-wraps-red.html'],
    green: ['short-value-wraps-green.html'],
  },
  'row-overlap': { red: ['row-overlap-red.html'], green: ['row-overlap-green.html'] },
  'card-padding-even': {
    red: ['card-padding-even-red.html'],
    green: ['card-padding-even-green.html'],
  },
  'one-current': { red: ['one-current-red.html'], green: ['one-current-green.html'] },
  'bar-word-cut': {
    red: ['bar-word-cut-red.html'],
    green: ['bar-word-cut-green.html'],
  },
  'ghost-filled': { red: ['ghost-filled-red.html'], green: ['barecn-ghost.html'] },
  'em-dash': { red: ['text-em-dash-red.html'], green: ['text-em-dash-green.html'] },
  'exclamation-mark': {
    red: ['text-exclamation-mark-red.html'],
    green: ['text-exclamation-mark-green.html'],
  },
  emoji: { red: ['text-emoji-red.html'], green: ['text-emoji-green.html'] },
  'heading-number': {
    red: ['text-heading-number-red.html'],
    green: ['text-heading-number-green.html'],
  },
  'heading-comma': {
    red: ['text-heading-comma-red.html'],
    green: ['text-heading-comma-green.html'],
  },
  'many-commas': { red: ['text-many-commas-red.html'], green: ['text-many-commas-green.html'] },
  'alt-text': { red: ['text-alt-text-red.html'], green: ['text-alt-text-green.html'] },
  'text-opt-out': { red: ['text-opt-out-red.html'], green: ['text-opt-out-green.html'] },
}

/** block-gap is the one basics rule that is a warning, not an error, and is kept out of BASICS_RULES on purpose (D-159). */
const NOT_IN_POLICY = new Set(['block-gap'])

/** The ids quoted in the `export type BasicsRule =` block of basics-measures.ts. */
function unionIds(): string[] {
  const src = readFileSync(here('../src/audit/basics-measures.ts'), 'utf8')
  const block = /export type BasicsRule =([\s\S]*?)\nexport /.exec(src)
  expect(block, 'the BasicsRule union').not.toBeNull()
  return [...block![1]!.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]!)
}

test('BASICS_RULES is the BasicsRule union (D-157, D-230)', () => {
  const ids = unionIds()
  expect(ids.length).toBeGreaterThan(0)
  expect(new Set(BASICS_RULES)).toEqual(new Set(ids.filter((id) => !NOT_IN_POLICY.has(id))))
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
