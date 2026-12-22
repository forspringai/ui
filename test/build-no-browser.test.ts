// A plain `pnpm build` starts no browser (D-269): ralph and every agent box must never get a Chromium
// from a build. The build runs in a copy of the repo with a loader hook that replaces `playwright` by a
// spy: any chromium.launch() is appended to a log file and then fails. Browser-free, so test:ci runs it.

import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
let work = ''
let log = ''

const HOOKS = `
export async function resolve(specifier, context, next) {
  if (specifier === 'playwright') return { url: 'spy:playwright', shortCircuit: true }
  return next(specifier, context)
}
export async function load(url, context, next) {
  if (url !== 'spy:playwright') return next(url, context)
  const source = \`import { appendFileSync } from 'node:fs'
export const chromium = { launch() { appendFileSync(process.env.PLAYWRIGHT_SPY_LOG, 'launch\\\\n'); throw new Error('spy: no browser in a test') } }\`
  return { format: 'module', source, shortCircuit: true }
}
`
const REGISTER = `import { register } from 'node:module'
register('./hooks.mjs', import.meta.url)
`

function build(
  env: Record<string, string>,
  script = 'scripts/build.ts',
): { ok: boolean; out: string } {
  try {
    const out = execFileSync('node', [script], {
      cwd: work,
      env: {
        ...process.env,
        BRAND_PNG: '',
        PLAYWRIGHT_SPY_LOG: log,
        NODE_OPTIONS: `--import ${join(work, 'spy-register.mjs')}`,
        ...env,
      },
      stdio: 'pipe',
    })
    return { ok: true, out: out.toString() }
  } catch (e) {
    const err = e as { stdout?: Buffer; stderr?: Buffer }
    return { ok: false, out: `${err.stdout ?? ''}${err.stderr ?? ''}` }
  }
}

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'forspring-ui-nobrowser-'))
  for (const entry of [
    'brand',
    'css',
    'demo',
    'dist',
    'docs',
    'fonts',
    'schema',
    'scripts',
    'src',
    'tokens',
    'package.json',
    'tsconfig.audit.json',
    'tsconfig.html.json',
    'tsconfig.json',
    'tsconfig.scripts.json',
  ]) {
    if (existsSync(join(root, entry)))
      cpSync(join(root, entry), join(work, entry), { recursive: true })
  }
  symlinkSync(join(root, 'node_modules'), join(work, 'node_modules'))
  writeFileSync(join(work, 'hooks.mjs'), HOOKS)
  writeFileSync(join(work, 'spy-register.mjs'), REGISTER)
  log = join(work, 'launches.log')
}, 60_000)

afterAll(() => {
  if (work) rmSync(work, { recursive: true, force: true })
})

test('a plain build starts no browser and keeps the committed brand PNGs', () => {
  const r = build({})
  expect(r.out).not.toContain('spy: no browser')
  expect(existsSync(log) ? readFileSync(log, 'utf8') : '', 'chromium.launch() was called').toBe('')
  expect(r.ok, r.out).toBe(true)
  const png = join('dist', 'brand', 'appspring', 'icon-512.png')
  expect(readFileSync(join(work, png)).equals(readFileSync(join(root, png)))).toBe(true)
}, 120_000)

// The last step of `pnpm build` (D-289): the book's share images are drawn only when BRAND_PNG=1 asks for it.
test('the book builds without a browser and leaves its share images; BRAND_PNG=1 starts one', () => {
  const png = join('brand', 'book', 'share', 'index.png')
  const plain = build({}, 'scripts/book.ts')
  expect(plain.ok, plain.out).toBe(true)
  expect(existsSync(log) ? readFileSync(log, 'utf8') : '', 'chromium.launch() was called').toBe('')
  expect(readFileSync(join(work, png)).equals(readFileSync(join(root, png)))).toBe(true)
  const asked = build({ BRAND_PNG: '1' }, 'scripts/book.ts')
  expect(asked.ok).toBe(false)
  expect(asked.out).toContain('spy: no browser')
  expect(existsSync(join(work, png)), 'a failed run took the old images away').toBe(true)
  rmSync(log)
}, 120_000)

test('a missing committed PNG fails the plain build with a message naming BRAND_PNG=1', () => {
  rmSync(join(work, 'dist', 'brand', 'appspring', 'icon-512.png'))
  const r = build({})
  expect(r.ok).toBe(false)
  expect(r.out).toContain('BRAND_PNG=1')
  expect(existsSync(log) ? readFileSync(log, 'utf8') : '').toBe('')
}, 120_000)
