// @forspring/ui/basics-measures (D-110): the UI basics checks as plain DOM functions a product bundles into its own frame
// (AppSpring's region check). Their behaviour is tested in the browser (test/audit.test.ts, "UI basics"); here, the export.
import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// D-198: D-144's platform-drawn lists are self-contained copies in each measure (the function source is sent into the page, so it cannot
// import). Every KIT_PARTS string and KIT_CLASSES set in src/audit must be the same, so a hand edit cannot miss one.
test('every KIT_CLASSES and KIT_PARTS copy in src/audit is equal', () => {
  const dir = new URL('../src/audit/', import.meta.url)
  const parts: { file: string; value: string }[] = []
  const classes: { file: string; value: string }[] = []
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
    const src = readFileSync(new URL(file, dir), 'utf8')
    for (const m of src.matchAll(/\bKIT_PARTS\s*=\s*(['"`])([^'"`]*)\1/g))
      parts.push({ file, value: m[2]! })
    for (const m of src.matchAll(/\bKIT_CLASSES\s*=\s*new Set\(\[([^\]]*)\]/g))
      classes.push({
        file,
        value: [...m[1]!.matchAll(/(['"`])([^'"`]+)\1/g)]
          .map((c) => c[2]!)
          .sort()
          .join(' '),
      })
  }
  expect(parts.length).toBeGreaterThanOrEqual(3)
  expect(classes.length).toBeGreaterThanOrEqual(3)
  expect(new Set(parts.map((p) => p.value)).size, JSON.stringify(parts, null, 1)).toBe(1)
  expect(new Set(classes.map((c) => c.value)).size, JSON.stringify(classes, null, 1)).toBe(1)
  for (const c of ['menu-item', 'menu-item-danger', 'tab'])
    expect(classes[0]!.value.split(' ')).toContain(c)
  for (const p of ['.menu-panel', '.tab-list']) expect(parts[0]!.value).toContain(p)
})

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
    'vagueLinkText',
    'oversizedH1',
    'gradientText',
    'bounceEasing',
    'tightLeading',
    'skippedHeading',
    'iconTileStack',
    'kickerAboveHeading',
    'productName',
    'chromeTone',
    'blockGap',
    'blockGapMarketing',
    'faceByRole',
    'statusNeedsWord',
    'dollMinSize',
    'oneLockup',
    'focusRing',
    'accentHeading',
    'altSaysNothing',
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

// product-name and chrome-tone (D-173) are errors without --basics-error, and chrome-tone skips what the slop lint skips
test('product-name and chrome-tone are always errors', async () => {
  const { basicsFindings } = await import('../src/audit/audit.ts')
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  for (const rule of ['product-name', 'chrome-tone' as const]) {
    const f = {
      rule: rule as 'product-name',
      selector: 'p',
      message: '',
      expected: '',
      note: '',
      rect: { x: 0, y: 0, width: 1, height: 1 },
      error: true,
    }
    expect(basicsFindings([f]).map((x) => x.severity)).toEqual(['error'])
    expect(src).toMatch(new RegExp(`rule: '${rule}',[\\s\\S]{0,1200}?error: true,`))
  }
})

// the measure runs in a page and cannot import slop.ts, so it carries SLOP_SKIP_SELECTOR as a value: it must be slop.ts's own,
// plus the one mark of a customer's own words (D-173)
test("chrome-tone's skip list is the slop lint's, plus [data-user-content]", async () => {
  const { SLOP_SKIP_SELECTOR } = await import('../src/audit/slop.ts')
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  const fn = src.slice(src.indexOf('export function chromeTone'))
  const m = /const SKIP =\s*'([^']+)'/.exec(fn)
  expect(m?.[1]).toBe(`${SLOP_SKIP_SELECTOR}, [data-user-content]`)
})

// doll-min-size and one-lockup (D-175) are errors without --basics-error: every finding carries error: true
test('doll-min-size and one-lockup are always errors', async () => {
  const { basicsFindings } = await import('../src/audit/audit.ts')
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  for (const rule of ['doll-min-size', 'one-lockup'] as const) {
    const f = {
      rule,
      selector: 'svg.mark',
      message: '',
      expected: '',
      note: '',
      rect: { x: 0, y: 0, width: 1, height: 1 },
      error: true,
    }
    expect(basicsFindings([f]).map((x) => x.severity)).toEqual(['error'])
    expect(src).toMatch(new RegExp(`rule: '${rule}',[\\s\\S]{0,1200}?error: true,`))
  }
})

// vague-link-text (D-174) is an error without --basics-error: every finding carries error: true
test('vague-link-text is always an error', async () => {
  const { basicsFindings } = await import('../src/audit/audit.ts')
  const f = {
    rule: 'vague-link-text' as const,
    selector: 'a',
    message: '',
    expected: '',
    note: '',
    rect: { x: 0, y: 0, width: 1, height: 1 },
    error: true,
  }
  expect(basicsFindings([f]).map((x) => x.severity)).toEqual(['error'])
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  expect(src).toMatch(/rule: 'vague-link-text',[\s\S]{0,1200}?error: true,/)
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

// alt-says-nothing (D-178) is an error without --basics-error: every finding carries error: true
test('alt-says-nothing is always an error (D-178)', async () => {
  const { basicsFindings } = await import('../src/audit/audit.ts')
  const f = {
    rule: 'alt-says-nothing' as const,
    selector: 'img',
    message: '',
    expected: '',
    note: '',
    rect: { x: 0, y: 0, width: 1, height: 1 },
    error: true,
  }
  expect(basicsFindings([f]).map((x) => x.severity)).toEqual(['error'])
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  expect(src).toMatch(/rule: 'alt-says-nothing',[\s\S]{0,1200}?error: true,/)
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

// blockGap and blockGapMarketing (D-159) run inside a page that may not load tokens.css, so they carry the rhythm tokens, the marketing
// section padding (space.16 wide, space.10 phone) and the phone breakpoint as values: they must be the package's.
test("blockGap's rhythm and blockGapMarketing's section padding are tokens/geometry.json's", async () => {
  const t = (await import('../dist/tokens.js')) as unknown as {
    rhythm: Record<string, number>
    space: Record<string, number>
    breakpoint: Record<string, number>
  }
  const mod = (await import('../dist/audit/basics-measures.js')) as unknown as Record<
    string,
    unknown
  >
  const r = /const RHYTHM = (\{[^}]*\})/.exec(String(mod.blockGap))
  expect(r).not.toBeNull()
  expect(JSON.parse(r![1]!.replace(/(\w+):/g, '"$1":'))).toEqual(t.rhythm)
  const s = /const SECTION = (\{[^}]*\})/.exec(String(mod.blockGapMarketing))
  expect(s).not.toBeNull()
  expect(JSON.parse(s![1]!.replace(/(\w+):/g, '"$1":'))).toEqual({
    wide: t.space['16'],
    phone: t.space['10'],
    breakpoint: t.breakpoint.phone,
  })
})
