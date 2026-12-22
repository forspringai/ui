// scripts/publish-demo.sh puts dist/ on a public host, by hand (D-62). What it may not publish: the design book, which has its own
// address (D-288), the old brand guide's pages, which the book replaced, and a redirect to the book while the book does not answer
// (D-290). The guide's host is touched only when it is asked for. The script runs whole here, on a small made-up package in a
// temporary folder. Every command that would reach a network or a browser is a stand-in, first in PATH: `wrangler` writes down
// the files it was given and the redirects, `curl` answers for the book with $BOOK_STATUS (000 and a failed exit: no such host),
// `node` and `python3` do nothing but leave the file the script reads next.

import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const tmp = mkdtempSync(join(tmpdir(), 'publish-demo-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

const STAND_INS: Record<string, string> = {
  wrangler: `{ sed -n 's/.*"name": "\\(.*\\)",.*/site \\1/p' wrangler.jsonc; find . -type f | sort; [ ! -f _redirects ] || sed 's/^/redirect /' _redirects; } >> "$DEPLOYS"`,
  node: `case "$1" in -p) echo 0.0.0 ;; scripts/brand-pdf.ts) echo pdf > "$3" ;; esac`,
  curl: `case "$*" in *' https://design.forspring.ai/') printf '%s' "$BOOK_STATUS"; [ "$BOOK_STATUS" != 000 ] ;; *http://127.0.0.1:*) exit 0 ;; *) echo "curl: $*" >&2; exit 9 ;; esac`,
  python3: `echo zip > "$4"`,
}
const PACKAGE = [
  'dist/tokens.css',
  'dist/fonts.css',
  'dist/components.css',
  'dist/book/index.html',
  'dist/book/01-figur.html',
  'dist/brand/forspring/logo.svg',
  'dist/demo/index.html',
  'dist/demo/brand/index.html',
  'dist/demo/brand/one-page.html',
  'fonts/archivo.woff2',
  'fonts/OFL-archivo.txt',
  'tokens/palette.json',
  'scripts/brand-worker.ts',
  'package.json',
]

/** Runs the script and returns how it ended, what it said, and the files and redirects each deploy got, by the site's name. */
function publish(name: string, env: Record<string, string>) {
  const dir = join(tmp, name)
  const bin = join(dir, 'bin')
  mkdirSync(bin, { recursive: true })
  for (const [command, body] of Object.entries(STAND_INS))
    writeFileSync(join(bin, command), `#!/bin/sh\n${body}\n`, { mode: 0o755 })
  for (const file of PACKAGE) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), 'x')
  }
  copyFileSync(join(root, 'scripts/publish-demo.sh'), join(dir, 'scripts/publish-demo.sh'))
  const deploys = join(dir, 'deploys.txt')
  writeFileSync(deploys, '')
  const run = spawnSync('bash', [join(dir, 'scripts/publish-demo.sh')], {
    encoding: 'utf8',
    // Not the caller's environment: no real token, and no other way to a real wrangler.
    env: {
      PATH: `${bin}:/usr/bin:/bin`,
      UI_DEMO_DEPLOY_TOKEN: 'none',
      DEPLOYS: deploys,
      BOOK_STATUS: '200',
      ...env,
    },
  })
  const sites: Record<string, { files: string[]; redirects: string[] }> = {}
  for (const line of readFileSync(deploys, 'utf8').split('\n').filter(Boolean)) {
    const site = Object.values(sites).at(-1)
    if (line.startsWith('site ')) sites[line.slice(5)] = { files: [], redirects: [] }
    else if (line.startsWith('redirect ')) site!.redirects.push(line.slice(9))
    else site!.files.push(line)
  }
  return { status: run.status, out: run.stdout, err: run.stderr, sites }
}

const PACK = ['./dist/demo/brand/forspring-brand.pdf', './dist/demo/brand/forspring-brand.zip']
const inGuide = (files: string[]) => files.filter((f) => f.startsWith('./dist/demo/brand/'))

describe('the demo', () => {
  const { status, out, err, sites } = publish('plain', {})
  const demo = sites['ui-demo']!

  test('goes out alone, without the design book', () => {
    expect(status, err).toBe(0)
    expect(Object.keys(sites)).toEqual(['ui-demo'])
    expect(demo.files).toContain('./dist/demo/index.html')
    expect(demo.files.filter((f) => f.includes('/book/'))).toEqual([])
    expect(out).toContain('design book: left out')
    expect(out).toContain('brand guide: left out')
  })

  test("has the old guide's zip and PDF and none of its pages", () => {
    expect(inGuide(demo.files)).toEqual(PACK)
  })

  test('sends /brand, and every address the guide had there, to the book', () => {
    for (const path of [
      '/brand',
      '/brand/',
      '/dist/demo/brand',
      '/dist/demo/brand/',
      '/dist/demo/brand/index',
      '/dist/demo/brand/index.html',
      '/dist/demo/brand/one-page',
      '/dist/demo/brand/one-page.html',
    ])
      expect(demo.redirects).toContain(`${path} https://design.forspring.ai/ 302`)
    expect(demo.redirects).toContain('/theme-preview /dist/demo/theme-preview 302')
  })
})

test('while the book does not answer, the demo goes out without a redirect to it, and says so', () => {
  const { status, out, err, sites } = publish('plain-no-book', { BOOK_STATUS: '404' })
  expect(status, err).toBe(0)
  const demo = sites['ui-demo']!
  expect(demo.redirects.filter((r) => /brand|design\.forspring/.test(r))).toEqual([])
  expect(demo.redirects).toContain('/theme-preview /dist/demo/theme-preview 302')
  expect(inGuide(demo.files)).toEqual(PACK)
  expect(out).toContain('/brand: no redirect, https://design.forspring.ai/ answered 404')
})

test("PUBLISH_BRAND_GUIDE=1 publishes the guide's host too: its files and its Worker, no page of it and no book", () => {
  const { status, out, err, sites } = publish('guide', { PUBLISH_BRAND_GUIDE: '1' })
  expect(status, err).toBe(0)
  expect(Object.keys(sites)).toEqual(['ui-demo', 'forspring-brand'])
  expect(sites['forspring-brand']!.files).toEqual([
    './.assetsignore',
    './_headers',
    './brand/forspring/logo.svg',
    './components.css',
    './fonts.css',
    './fonts/archivo.woff2',
    './forspring-brand.pdf',
    './forspring-brand.zip',
    './tokens.css',
    './worker.ts',
    './wrangler.jsonc',
  ])
  expect(out).not.toContain('brand guide: left out')
})

// 301 is no 200 either: what the redirect leads to must be the book itself.
test.each(['404', '000', '500', '301'])(
  "the guide's host is refused before anything is deployed while the book answers %s",
  (BOOK_STATUS) => {
    const { status, err, sites } = publish(`guide-${BOOK_STATUS}`, {
      PUBLISH_BRAND_GUIDE: '1',
      BOOK_STATUS,
    })
    expect(status).toBe(1)
    expect(err).toContain(`https://design.forspring.ai/ answered ${BOOK_STATUS}, not 200`)
    expect(sites).toEqual({})
  },
)
