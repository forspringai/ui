// The built outputs as a snapshot. The snapshot files are dist/ itself, which is committed (D-2): a
// token change shows up in review as a diff of the CSS and the types, and a dist/ that was not rebuilt
// fails here. Run pnpm build after changing tokens.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import * as tokens from '../dist/tokens.js'
import { pageScriptsTs } from '../scripts/page-scripts.ts'
import { assets } from '../src/assets.ts'
import { build, familyTs, model } from '../src/emit.ts'

const root = join(import.meta.dirname, '..')
const files = { ...build(join(root, 'tokens')), ...assets(root) }

// One tsc compile of tsconfig.html.json into a temp folder, shared by the tests that compare against it.
let htmlOut: string | undefined
function htmlCompile(): string {
  if (htmlOut) return htmlOut
  const out = mkdtempSync(join(tmpdir(), 'forspring-ui-html-'))
  execFileSync(join(root, 'node_modules/.bin/tsc'), [
    '-p',
    join(root, 'tsconfig.html.json'),
    '--outDir',
    out,
  ])
  htmlOut = out
  return out
}

// dist/demo/ is written by the build from the files map (assets.ts): the committed folder holds
// exactly those files, no more (an orphan) and no fewer (a missing one).
test('dist/demo/ holds exactly the demo files a build writes (tick 6tl)', () => {
  const written = Object.keys(files)
    .filter((n) => n.startsWith('demo/'))
    .map((n) => n.slice('demo/'.length))
    .sort()
  const committed = (readdirSync(join(root, 'dist/demo'), { recursive: true }) as string[])
    .filter((n) => statSync(join(root, 'dist/demo', n)).isFile())
    .sort()
  expect(committed).toEqual(written)
})

describe.each(Object.keys(files))('dist/%s', (name) => {
  test('matches a fresh build', async () => {
    // toMatchFileSnapshot writes a missing file instead of failing: a missing one must fail.
    expect(existsSync(join(root, 'dist', name)), `dist/${name} is missing: run pnpm build`).toBe(
      true,
    )
    await expect(files[name]).toMatchFileSnapshot(join(root, 'dist', name))
  })
})

test('src/family.ts, the values @forspring/ui/theme checks against, matches the tokens (D-34)', async () => {
  await expect(familyTs(model(join(root, 'tokens')))).toMatchFileSnapshot(
    join(root, 'src', 'family.ts'),
  )
})

// Read and compared, not a file snapshot: a missing src/page-scripts.ts must fail, not be written.
test("src/page-scripts.ts, the browser scripts' text, matches a fresh compile of src/scripts/ (tick u7l)", () => {
  const file = join(root, 'src', 'page-scripts.ts')
  expect(existsSync(file), 'src/page-scripts.ts is missing: run pnpm build').toBe(true)
  expect(pageScriptsTs(root)).toBe(readFileSync(file, 'utf8'))
})

test('dist/html, icons/lucide, refusals, pages, connect, react, blocks, theme, family, color and page-scripts (.js, .d.ts) match a fresh compile of src/', () => {
  const out = htmlCompile()
  for (const f of [
    'html',
    'icons/lucide',
    'refusals',
    'pages',
    'connect',
    'react',
    'blocks/index',
    'theme',
    'family',
    'color',
    'page-scripts',
  ].flatMap((n) => [`${n}.js`, `${n}.d.ts`]))
    expect(readFileSync(join(out, f), 'utf8')).toBe(readFileSync(join(root, 'dist', f), 'utf8'))
})

// The per-script files (.js, .d.ts) the demo and the products load come from the same tsc compile
// as html.js (tsconfig.html.json pulls src/scripts/ in through src/html.ts), so this reuses it.
test('dist/scripts/ holds exactly the files a fresh compile writes, each equal (tick 6tl)', () => {
  const out = join(htmlCompile(), 'scripts')
  const built = readdirSync(out).sort()
  expect(readdirSync(join(root, 'dist/scripts')).sort()).toEqual(built)
  for (const f of built)
    expect(readFileSync(join(root, 'dist/scripts', f), 'utf8'), `dist/scripts/${f}`).toBe(
      readFileSync(join(out, f), 'utf8'),
    )
})

test('dist/audit/ matches a fresh compile of src/audit/', () => {
  const out = mkdtempSync(join(tmpdir(), 'forspring-ui-audit-'))
  execFileSync(join(root, 'node_modules/.bin/tsc'), [
    '-p',
    join(root, 'tsconfig.audit.json'),
    '--outDir',
    out,
  ])
  // dist/check/ too: the before-done bin ships from it. audit/ also holds vendor/, which the build copies (the alignment
  // measurer, D-66): plain JavaScript tsc does not emit.
  for (const dir of ['audit', 'check', 'lint']) {
    const built = readdirSync(join(out, dir)).sort()
    const extra = dir === 'audit' ? ['vendor'] : []
    expect(readdirSync(join(root, 'dist', dir)).sort()).toEqual([...built, ...extra].sort())
    for (const f of built)
      expect(readFileSync(join(out, dir, f), 'utf8')).toBe(
        readFileSync(join(root, 'dist', dir, f), 'utf8'),
      )
  }
  expect(readFileSync(join(root, 'dist/audit/vendor/alignment-measure.js'), 'utf8')).toBe(
    readFileSync(join(root, 'src/audit/vendor/alignment-measure.js'), 'utf8'),
  )
})

test("fonts.css points at the package's fonts/ folder, swaps, and covers the files' Latin subset", () => {
  const css = files['fonts.css']!
  for (const f of ['archivo.woff2', 'archivo-condensed.woff2', 'space-mono.woff2'])
    expect(css).toContain(`url("../fonts/${f}")`)
  expect(css.match(/font-display: swap;/g)).toHaveLength(3)
  expect(css.match(/unicode-range: U\+0000-00FF/g)).toHaveLength(3)
  expect(css).not.toContain('Roboto')
  expect(files['google-button.css']).toContain('url("../fonts/roboto-medium.woff2")')
})

test('tokens.css: roles pair light and dark, the theme override sets color-scheme, every product swaps primary', () => {
  const css = files['tokens.css']!
  expect(css).toMatch(
    /:root \{\n {2}color-scheme: light dark;\n {2}color-scheme: var\(--_scheme, light dark\);/,
  )
  expect(css).toContain('--background: light-dark(#f3f1ec, #1f1e1c);')
  expect(css).toContain('[data-theme="dark"] {\n  --_scheme: dark;\n  color-scheme: dark;\n}')
  expect(css).toContain('[data-theme="light"] {\n  --_scheme: light;\n  color-scheme: light;\n}')
  for (const p of tokens.products)
    expect(css).toContain(
      `[data-product="${p}"] {\n  --primary: light-dark(${tokens.accents[p].light}, ${tokens.accents[p].dark});`,
    )
  // The raw palette stays private.
  expect(css).not.toMatch(/--(paper|ink|blue|line-strong|soft):/)
})

test("theme.css maps every role into Tailwind's colour namespace", () => {
  const css = files['theme.css']!
  for (const r of Object.keys(tokens.roles.light))
    expect(css).toContain(`--color-${r}: var(--${r});`)
  expect(css).toContain('@theme inline {')
  expect(css).not.toMatch(/--font-sans: var\(--font-sans\)/)
})

test('tokens.js: themeFor gives a product its accent over the shared roles', () => {
  const t = tokens.themeFor('sitespring', 'dark')
  expect(t.primary).toBe('#e0714f')
  expect(t.ring).toBe('#e0714f')
  expect(t.background).toBe(tokens.roles.dark.background)
  expect(tokens.chart.light).toHaveLength(8)
  expect(() => tokens.themeFor('nope' as never, 'light')).toThrow(/unknown product/)
})

test('tokens.js carries leading, breakpoints, motion and shadows (D-27)', () => {
  expect(tokens.leading.content.body).toBe(1.55)
  expect(tokens.breakpoint.phone).toBe(560)
  expect(tokens.motion.duration.fast).toBe(0.15)
  expect(tokens.shadow.overlay.dark).toMatch(/^0px 4px 16px 0px rgb\(/)
})
