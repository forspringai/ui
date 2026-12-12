// @forspring/ui/basics-measures (D-110): the UI basics checks as plain DOM functions a product bundles into its own frame
// (AppSpring's region check). Their behaviour is tested in the browser (test/audit.test.ts, "UI basics"); here, the export.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('the export points at the built file, which imports nothing (it runs in a frame or a Worker-free page)', async () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  expect(pkg.exports['./basics-measures']).toEqual({
    types: './dist/audit/basics-measures.d.ts',
    default: './dist/audit/basics-measures.js',
  })
  const built = readFileSync(new URL('../dist/audit/basics-measures.js', import.meta.url), 'utf8')
  expect(built).not.toMatch(/^\s*import\b|\brequire\(|\bimport\(/m)
  const mod = (await import('../dist/audit/basics-measures.js')) as unknown as Record<
    string,
    unknown
  >
  for (const f of [
    'checkShape',
    'rowActionCentre',
    'controlPadding',
    'lineClip',
    'kitLeak',
    'controlWrap',
    'viewportSpacing',
    'radiusConsistency',
    'measure',
    'rowActionSize',
    'orphanGlyph',
    'buttonGap',
    'controlRadius',
    'controlHeight',
    'textWrap',
    'focusRing',
    'accentHeading',
    'basicsMeasures',
  ])
    expect(typeof mod[f]).toBe('function')
})

// radiusConsistency (D-130) runs inside a page that may not load tokens.css, so it carries the radius tokens as values: they must
// be the package's.
test("radiusConsistency's radius tokens are tokens/geometry.json's", async () => {
  const { radius } = (await import('../dist/tokens.js')) as unknown as {
    radius: Record<string, number>
  }
  const mod = (await import('../dist/audit/basics-measures.js')) as unknown as Record<
    string,
    unknown
  >
  const m = /const TOKENS = (\{[^}]*\})/.exec(String(mod.radiusConsistency))
  expect(m).not.toBeNull()
  expect(JSON.parse(m![1]!.replace(/(\w+):/g, '"$1":'))).toEqual(radius)
})

// D-155: the table names --radius-control first, so a tie (the deprecated button and input aliases are 3 px too) names it
test('radiusConsistency names --radius-control before its deprecated aliases', async () => {
  const mod = (await import('../dist/audit/basics-measures.js')) as unknown as Record<
    string,
    unknown
  >
  const m = /const TOKENS = (\{[^}]*\})/.exec(String(mod.radiusConsistency))
  const keys = Object.keys(JSON.parse(m![1]!.replace(/(\w+):/g, '"$1":')))
  expect(keys[0]).toBe('control')
  expect(keys.indexOf('button')).toBeGreaterThan(keys.indexOf('panel'))
  expect(keys.indexOf('input')).toBeGreaterThan(keys.indexOf('panel'))
})

// control-radius and control-height (D-155) are errors without --basics-error, as bar-overlap is (D-142): every finding carries
// error: true, which basicsFindings turns into an error whatever asErrors says.
test('control-radius and control-height are always errors', async () => {
  const { basicsFindings } = await import('../src/audit/audit.ts')
  const f = (rule: 'control-radius' | 'control-height') => ({
    rule,
    selector: 'button',
    message: '',
    expected: '',
    note: '',
    rect: { x: 0, y: 0, width: 1, height: 1 },
    error: true,
  })
  expect(basicsFindings([f('control-radius'), f('control-height')]).map((x) => x.severity)).toEqual(
    ['error', 'error'],
  )
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  for (const rule of ['control-radius', 'control-height'])
    expect(src).toMatch(new RegExp(`rule: '${rule}',[\\s\\S]{0,800}?error: true,`))
})

// text-wrap (D-162) is an error without --basics-error: every finding carries error: true
test('text-wrap is always an error', async () => {
  const { basicsFindings } = await import('../src/audit/audit.ts')
  const f = {
    rule: 'text-wrap' as const,
    selector: 'h1',
    message: '',
    expected: '',
    note: '',
    rect: { x: 0, y: 0, width: 1, height: 1 },
    error: true,
  }
  expect(basicsFindings([f]).map((x) => x.severity)).toEqual(['error'])
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  expect(src).toMatch(/rule: 'text-wrap',[\s\S]{0,1200}?error: true,/)
})

// focusRing moves focus on the page, so basicsMeasures() (a product's check on a live page) must not run it (D-172)
test('basicsMeasures does not call focusRing', () => {
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  const body = src.slice(src.indexOf('export function basicsMeasures'))
  expect(body).not.toMatch(/\.\.\.focusRing\(/)
  expect(body).toMatch(/\.\.\.accentHeading\(/)
})

// focus-ring and accent-heading (D-172) are errors without --basics-error: every finding carries error: true
test('focus-ring and accent-heading are always errors', async () => {
  const { basicsFindings } = await import('../src/audit/audit.ts')
  const f = (rule: 'focus-ring' | 'accent-heading') => ({
    rule,
    selector: 'a',
    message: '',
    expected: '',
    note: '',
    rect: { x: 0, y: 0, width: 1, height: 1 },
    error: true,
  })
  expect(basicsFindings([f('focus-ring'), f('accent-heading')]).map((x) => x.severity)).toEqual([
    'error',
    'error',
  ])
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  for (const rule of ['focus-ring', 'accent-heading'])
    expect(src).toMatch(new RegExp(`rule: '${rule}',[\\s\\S]{0,1200}?error: true,`))
})

// rowActionSize and buttonGap (D-135) run inside a page that may not load tokens.css, so they carry the small control's and the touch
// floor's heights, the phone breakpoint and the actions gap as values: they must be the package's.
test("rowActionSize's geometry and buttonGap's actions gap are tokens/geometry.json's", async () => {
  const t = (await import('../dist/tokens.js')) as unknown as {
    control: Record<string, number>
    breakpoint: Record<string, number>
    rhythm: Record<string, number>
  }
  const mod = (await import('../dist/audit/basics-measures.js')) as unknown as Record<
    string,
    unknown
  >
  const g = /const GEOMETRY = (\{[^}]*\})/.exec(String(mod.rowActionSize))
  expect(g).not.toBeNull()
  expect(JSON.parse(g![1]!.replace(/(\w+):/g, '"$1":'))).toEqual({
    small: t.control['height-small'],
    touch: t.control.touch,
    phone: t.breakpoint.phone,
  })
  const a = /const ACTIONS = (\d+);/.exec(String(mod.buttonGap))
  expect(Number(a?.[1])).toBe(t.rhythm.actions)
})
