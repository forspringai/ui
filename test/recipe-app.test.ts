// docs/recipe-app.md is true (tick 7jj, epic 4bf, D-263). Every file the recipe shows is a file of test/fixtures/recipe-app/,
// the app the recipe builds, byte for byte. Its theme passes validateTheme. Its page, drawn by the blocks of dist/ (the page
// imports '@forspring/ui/blocks', which is this package's own export map), is test/fixtures/recipe-app.html, and
// test/audit-pages-browser.test.ts audits that file ('the app recipe (7jj)'). `UPDATE_RECIPE=1 pnpm exec vitest run test/recipe-app.test.ts`
// writes the fixture again.
//
// The fixture has no Tailwind build: the demo's stand-ins (demo/blocks*.ts) give the utilities the blocks write, as on the blocks'
// demo pages, and the last test holds that every class on the page is in them or is the kit's own. The layer order is a real
// build's: Tailwind's four layers first, then the kit's (components.css declares them), so the kit's layers come after the
// utilities as they do in the app.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { UTILITIES_2 } from '../demo/blocks/batch2.ts'
import { PREFLIGHT, UTILITIES } from '../demo/blocks.ts'
import { UTILITIES_3A } from '../demo/blocks-3a.ts'
import { UTILITIES_3B } from '../demo/blocks-3b.ts'
import { UTILITIES_4A } from '../demo/blocks-4a.ts'
import { UTILITIES_4B } from '../demo/blocks-4b.ts'
import { validateTheme } from '../dist/theme.js'
import { OrdersPage } from './fixtures/recipe-app/src/OrdersPage.tsx'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const APP = 'test/fixtures/recipe-app'
const FIXTURE = 'test/fixtures/recipe-app.html'

const RECIPE = read('docs/recipe-app.md')
/** The recipe's files: a fence whose info string is a language and the file's path in the app. */
const FILES = [...RECIPE.matchAll(/^```(\w+) (\S+)\n([\s\S]*?)^```$/gm)].map((m) => ({
  path: m[2]!,
  body: m[3]!,
}))

const STAND_INS = [
  UTILITIES,
  UTILITIES_2,
  UTILITIES_3A,
  UTILITIES_3B,
  UTILITIES_4A,
  UTILITIES_4B,
].join('')
/** Tailwind's preflight, the part the blocks lean on: every box is border-box and starts with no margin, padding or border, and
 *  a link takes its parent's colour (AppShell's skip link has no colour of its own at rest). */
const RESET =
  '*,::before,::after{box-sizing:border-box;margin:0;padding:0;border:0 solid var(--border)}a{color:inherit;text-decoration:inherit}'

/** What a browser gets from each @import of the recipe's app.css: theme.css is tokens.css plus Tailwind's names for them, and
 *  shadcn-theme.css imports shadcn.css itself. */
const AS_SERVED: Record<string, string> = {
  '@forspring/ui/theme.css': 'tokens.css',
  '@forspring/ui/fonts.css': 'fonts.css',
  '@forspring/ui/components.css': 'components.css',
  '@forspring/ui/shadcn-theme.css': 'shadcn-theme.css',
}
const kitImports = () =>
  [...read(`${APP}/src/app.css`).matchAll(/^@import "([^"]+)";$/gm)]
    .map((m) => m[1]!)
    .filter((i) => i !== 'tailwindcss')

function recipePage(): string {
  const links = kitImports()
    .map((i) => `<link rel="stylesheet" href="/dist/${AS_SERVED[i]}">`)
    .join('\n')
  return `<!doctype html>
<html lang="en" data-product="appspring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Written by test/recipe-app.test.ts (UPDATE_RECIPE=1) from test/fixtures/recipe-app/: the page docs/recipe-app.md builds. -->
<title>Orders · Acme Orders</title>
<style>@layer theme, base, components, utilities;</style>
${links}
<style>@layer base{${RESET}${PREFLIGHT}}@layer utilities{${STAND_INS}}</style>
</head>
<body>
<div id="root">${renderToStaticMarkup(h(OrdersPage))}</div>
</body>
</html>
`
}

describe('the app recipe (7jj)', () => {
  test('every file the recipe shows is that file of test/fixtures/recipe-app/, byte for byte', () => {
    expect(FILES.map((f) => f.path)).toEqual([
      'vite.config.ts',
      'index.html',
      'src/app.css',
      'src/main.tsx',
      'src/theme.json',
      'src/OrdersPage.tsx',
      'forspring-ui-lint.json',
    ])
    for (const f of FILES) expect(f.body, f.path).toBe(read(`${APP}/${f.path}`))
  })

  test('the kit has no install script, so an app installs it from git with no allowBuilds; the gate audits with the theme (D-264)', () => {
    const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
    const lifecycle = ['preinstall', 'install', 'postinstall', 'prepare', 'prepack', 'postpack']
    expect(Object.keys(scripts).filter((s) => lifecycle.includes(s))).toEqual([])
    expect(RECIPE).not.toMatch(/allowBuilds|pnpm 1[12]/)
    expect(RECIPE).toMatch(/ui-audit http:\/\/127\.0\.0\.1:4173\/ [^\n]*--theme src\/theme\.json /)
  })

  test('the page is at most 60 lines', () => {
    expect(read(`${APP}/src/OrdersPage.tsx`).trimEnd().split('\n').length).toBeLessThanOrEqual(60)
  })

  test("the recipe installs this package's own tag", () => {
    const { version } = JSON.parse(read('package.json')) as { version: string }
    const tags = [...RECIPE.matchAll(/github:forspringai\/ui#(v[0-9.]+)/g)].map((m) => m[1])
    expect(tags.length).toBeGreaterThan(0)
    expect(new Set(tags)).toEqual(new Set([`v${version}`]))
  })

  test('the theme file passes validateTheme with no error and no warning; its logo is in public/', () => {
    const file = JSON.parse(read(`${APP}/src/theme.json`)) as {
      brand: { logo: { light: string } }
    }
    expect(validateTheme(file, { product: 'appspring' })).toEqual({
      ok: true,
      errors: [],
      warnings: [],
    })
    expect(existsSync(join(root, APP, 'public', file.brand.logo.light))).toBe(true)
  })

  test('what the recipe says refuses does refuse', () => {
    const file = JSON.parse(read(`${APP}/src/theme.json`)) as {
      level: 'brand'
      brand: { accent: { light: string; dark: string }; logo: { light: string; alt: string } }
    }
    const codes = (change: (f: typeof file) => void) => {
      const f = structuredClone(file)
      change(f)
      return validateTheme(f).errors.map((e) => e.code)
    }
    for (const logo of [
      '//cdn.example/acme-orders.svg',
      '../assets/acme-orders.svg',
      '/assets/../acme-orders.svg',
      '/assets\\acme-orders.svg',
      'http://x.example/l.svg',
    ])
      expect(
        codes((f) => {
          f.brand.logo.light = logo
        }),
      ).toEqual(['theme.logo.unsafe_url'])
    expect(
      codes((f) => {
        f.brand.logo.alt = ''
      }),
    ).toEqual(['theme.logo.alt_missing'])
    expect(
      codes((f) => {
        f.brand.accent.light = '#7fb4c4'
      }),
    ).toContain('theme.accent.contrast')
    expect(
      codes((f) => {
        ;(f as Record<string, unknown>).level = 'guideline'
      }),
    ).toContain('theme.guideline.unavailable')
    const { dark: _, ...lightOnly } = file.brand.accent
    expect(
      validateTheme({ ...file, brand: { ...file.brand, accent: lightOnly } }).warnings.map(
        (w) => w.code,
      ),
    ).toContain('theme.accent.dark_derived')
  })

  test('test/fixtures/recipe-app.html is the page drawn by the blocks of dist/', () => {
    const page = recipePage()
    if (process.env.UPDATE_RECIPE) writeFileSync(join(root, FIXTURE), page)
    expect(read(FIXTURE)).toBe(page)
  })

  test("the page has one h1 and a main#main, the theme's CSS inside the root that carries data-kit and data-customer-theme, and the kit's stylesheets in the recipe's order", () => {
    const page = read(FIXTURE)
    expect(page.match(/<h1\b/g)).toHaveLength(1)
    expect(page.match(/<main\b[^>]*\bid="main"/g)).toHaveLength(1)
    expect(page).toMatch(
      /<div id="root"><div data-kit="" data-customer-theme=""><style>\/\* A customer's theme[^<]*\[data-customer-theme\] \{\n {2}--primary: light-dark\(#0b6e8a, #7cc8e0\);/,
    )
    expect(
      [...page.matchAll(/<link rel="stylesheet" href="\/dist\/([^"]+)">/g)].map((m) => m[1]),
    ).toEqual(['tokens.css', 'fonts.css', 'components.css', 'shadcn-theme.css'])
    // a path from the root (D-264): no <base>, which a host's CSP base-uri 'none' would void
    expect(page).toContain('<img class="app-logo" src="/assets/acme-orders.svg"')
    expect(page).not.toMatch(/<base\b/)
  })

  test("every class the page writes is in the demo's stand-ins or is the kit's own", () => {
    const kit = read('css/components.css')
    const helpers = read('src/html.ts')
    const classes = new Set(
      [...read(FIXTURE).matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(' ')),
    )
    const esc = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
    const missing = [...classes].filter(
      (c) =>
        c &&
        !/^\[&(amp;)?_svg\]/.test(c) &&
        !STAND_INS.includes(`.${esc(c)}`) &&
        !kit.includes(`.${c}`) &&
        !helpers.includes(c),
    )
    expect(missing).toEqual([])
  })
})
