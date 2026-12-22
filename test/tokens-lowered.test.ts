// D-283: an app's build may lower light-dark() for older browsers (Vite's default target does, through Lightning CSS). It reads a literal
// color-scheme to define the switches its lowered colours use; when tokens.css had only color-scheme: var(--_scheme, ...), every role lost
// its colour (AppSpring's shell on 0.125.0). A plain Vite build of the shipped file, no option set.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test } from 'vitest'

// the Vite that Vitest runs on: the kit has no Vite of its own
type Asset = { type: string; fileName: string; source?: string | Uint8Array }
type Vite = { build: (o: object) => Promise<{ output: Asset[] } | { output: Asset[] }[]> }
const vitest = createRequire(createRequire(import.meta.url).resolve('vitest/package.json'))
const { build } = (await import(pathToFileURL(vitest.resolve('vite')).href)) as Vite

const lowered = async (css: string): Promise<string> => {
  const root = mkdtempSync(join(tmpdir(), 'tokens-lowered-'))
  try {
    writeFileSync(join(root, 'app.css'), css)
    writeFileSync(join(root, 'index.html'), '<link rel="stylesheet" href="/app.css">')
    const out = await build({
      root,
      configFile: false,
      logLevel: 'silent',
      build: { write: false },
    })
    const files = [out].flat().flatMap((o) => o.output)
    const sheet = files.find((f) => f.fileName.endsWith('.css'))
    if (sheet?.source === undefined) throw new Error('the build wrote no css')
    return Buffer.from(sheet.source).toString('utf8')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
const tokens = readFileSync(new URL('../dist/tokens.css', import.meta.url), 'utf8')
const PLAIN = '  color-scheme: light dark;\n'

test('a default Vite build of tokens.css keeps the colours: the light and dark switches are defined on :root', async () => {
  const css = await lowered(tokens)
  // the build does lower: if a newer Vite stops doing so, this test says nothing and must be looked at
  expect(css).not.toContain('light-dark(')
  expect(css).toMatch(/:root\{[^}]*--lightningcss-light:\s*initial/)
  expect(css).toMatch(
    /@media \(prefers-color-scheme:\s*dark\)\{:root\{[^}]*--lightningcss-dark:\s*initial/,
  )
  expect(css).toMatch(/color-scheme:var\(--_scheme,\s*light dark\)/)
}, 60_000)

test('red case: without the plain color-scheme line the switches are gone', async () => {
  expect(tokens.split(PLAIN)).toHaveLength(2)
  const css = await lowered(tokens.replace(PLAIN, ''))
  expect(css).not.toMatch(/:root\{[^}]*--lightningcss-light:\s*initial/)
}, 60_000)
