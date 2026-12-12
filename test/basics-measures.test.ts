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
    'oversizedH1',
    'gradientText',
    'bounceEasing',
    'tightLeading',
    'skippedHeading',
    'iconTileStack',
    'kickerAboveHeading',
    'pageHead',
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

// page-head (D-177): a fake head; every fault is one error finding that names the tag
test('page-head: a head with nothing gives four findings, one per missing tag, each an error', async () => {
  const { pageHead } = await import('../src/audit/basics-measures.ts')
  const g = globalThis as Record<string, unknown>
  g.location = { origin: 'https://example.test', href: 'https://example.test/' }
  g.document = { head: { querySelector: () => null } }
  try {
    const f = await pageHead()
    expect(f.map((x) => [x.rule, x.selector, x.error])).toEqual([
      ['page-head', 'head > meta[name=description]', true],
      ['page-head', 'head > link[rel=canonical]', true],
      ['page-head', 'head > meta[property="og:url"]', true],
      ['page-head', 'head > meta[property="og:image"]', true],
    ])
    expect(f.map((x) => x.message)).toEqual([
      'the page has no meta description',
      'the page has no canonical link',
      'the page has no og:url',
      'the page has no og:image',
    ])
  } finally {
    delete g.location
    delete g.document
  }
})

test('page-head: a canonical on another origin, or with index in the path, is named; a clean one and a cross-origin og:image are not', async () => {
  const { pageHead } = await import('../src/audit/basics-measures.ts')
  const g = globalThis as Record<string, unknown>
  g.location = { origin: 'https://example.test', href: 'https://example.test/a' }
  const head = (tags: Record<string, string>) => ({
    head: {
      querySelector: (sel: string) => (sel in tags ? { getAttribute: () => tags[sel] } : null),
    },
  })
  const base = {
    'meta[name="description"]': 'En kort beskrivelse.',
    'meta[property="og:image"]': 'https://cdn.example.net/og.png',
  }
  try {
    g.document = head({
      ...base,
      'link[rel="canonical"]': 'https://other.test/a',
      'meta[property="og:url"]': 'https://other.test/a',
    })
    expect((await pageHead()).map((x) => x.message)).toEqual([
      "the canonical https://other.test/a is not on the page's origin (https://example.test)",
    ])
    g.document = head({
      ...base,
      'link[rel="canonical"]': '/blog/index.html',
      'meta[property="og:url"]': 'https://example.test/blog/index.html',
    })
    expect((await pageHead()).map((x) => x.message)).toEqual([
      'the canonical path /blog/index.html has .html or index in it',
    ])
    g.document = head({
      ...base,
      'link[rel="canonical"]': '/blog',
      'meta[property="og:url"]': 'https://example.test/blog',
    })
    expect(await pageHead()).toEqual([])
  } finally {
    delete g.location
    delete g.document
  }
})

test('page-head: a relative og:url or og:image, and an SVG og:image, are named; a data URL svg too', async () => {
  const { pageHead } = await import('../src/audit/basics-measures.ts')
  const g = globalThis as Record<string, unknown>
  g.location = { origin: 'https://example.test', href: 'https://example.test/a' }
  const head = (tags: Record<string, string>) => ({
    baseURI: 'https://example.test/a',
    head: {
      querySelector: (sel: string) => (sel in tags ? { getAttribute: () => tags[sel] } : null),
    },
  })
  const base = {
    'meta[name="description"]': 'En kort beskrivelse.',
    'link[rel="canonical"]': 'https://example.test/a',
    'meta[property="og:url"]': 'https://example.test/a',
  }
  try {
    g.document = head({
      ...base,
      'meta[property="og:url"]': '/a',
      'meta[property="og:image"]': '/og.png',
    })
    expect((await pageHead()).map((x) => x.message)).toEqual([
      'og:url /a must be an absolute URL',
      'og:image /og.png must be an absolute URL',
    ])
    g.document = head({ ...base, 'meta[property="og:image"]': 'https://example.test/og.svg' })
    const svg = await pageHead()
    expect(svg.map((x) => x.message)).toEqual(['og:image https://example.test/og.svg is an SVG'])
    expect(svg[0]!.expected).toBe('a png or jpeg (webp where supported)')
    g.document = head({ ...base, 'meta[property="og:image"]': 'data:image/svg+xml,%3Csvg%3E' })
    expect((await pageHead()).map((x) => x.message)).toEqual([
      'og:image data:image/svg+xml,%3Csvg%3E is an SVG',
    ])
  } finally {
    delete g.location
    delete g.document
  }
})

test('page-head is always an error', () => {
  const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
  expect(src).toMatch(/rule: 'page-head',[\s\S]{0,200}?error: true/)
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
