// scripts/publish-demo.sh puts dist/ on a public host, by hand (D-62). What it may not publish: the design book, which has its own
// address (D-288), anything of the old brand guide, which the book replaced, and a redirect to something the book does not answer
// (D-290). The guide's host is touched only when it is asked for. The script runs whole here, on a small made-up package in a
// temporary folder. Every command that would reach a network or a browser is a stand-in, first in PATH: `wrangler` writes down
// the files it was given and the redirects, `curl` writes down what it was asked and says 200, but $DOWN_STATUS for the address
// $DOWN (000 with a failed exit: no such host; with DOWN_AFTER only once the guide's host is out), `node` runs only the script
// that says where the old addresses lead.

import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { oldAddresses } from '../scripts/brand-redirects.ts'
import { target } from '../scripts/brand-worker.ts'

const root = join(import.meta.dirname, '..')
const tmp = mkdtempSync(join(tmpdir(), 'publish-demo-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

const BOOK = 'https://design.forspring.ai/'
const ZIP = `${BOOK}forspring-brand.zip`
const LOGO = `${BOOK}brand/sitespring/logo.svg`

const STAND_INS: Record<string, string> = {
  wrangler: `{ sed -n 's/.*"name": "\\(.*\\)",.*/site \\1/p' wrangler.jsonc; find . -type f | sort; [ ! -f _redirects ] || sed 's/^/redirect /' _redirects; } >> "$DEPLOYS"`,
  node: `case "$1" in -p) echo 0.0.0 ;; scripts/brand-redirects.ts) exec '${process.execPath}' "$@" ;; esac`,
  curl: `for url; do :; done
case "$url" in http://127.0.0.1:*) exit 0 ;; esac
echo "$url" >> "$ASKED"
if [ "$url" = "$DOWN" ] && { [ -z "$DOWN_AFTER" ] || grep -q '^site forspring-brand$' "$DEPLOYS"; }; then
  printf '%s' "$DOWN_STATUS"; [ "$DOWN_STATUS" != 000 ]; exit
fi
printf 200`,
}
const PACKAGE = [
  'dist/tokens.css',
  'dist/book/index.html',
  'dist/book/01-figur.html',
  'dist/brand/forspring/logo.svg',
  'dist/demo/index.html',
  'dist/demo/brand/index.html',
  'dist/demo/brand/one-page.html',
  'fonts/archivo.woff2',
  'package.json',
]
const SCRIPTS = [
  'publish-demo.sh',
  'brand-worker.ts',
  'brand-redirects.ts',
  'brand-old-addresses.txt',
]

/** Runs the script: how it ended, what it said, the addresses it asked, and the files and redirects each deploy got, by the site's name. */
function publish(name: string, env: Record<string, string>) {
  const dir = join(tmp, name)
  const bin = join(dir, 'bin')
  mkdirSync(bin, { recursive: true })
  mkdirSync(join(dir, 'scripts'))
  for (const [command, body] of Object.entries(STAND_INS))
    writeFileSync(join(bin, command), `#!/bin/sh\n${body}\n`, { mode: 0o755 })
  for (const file of PACKAGE) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), file === 'package.json' ? '{"type":"module"}' : 'x')
  }
  for (const file of SCRIPTS) copyFileSync(join(root, 'scripts', file), join(dir, 'scripts', file))
  const [deploys, asked] = [join(dir, 'deploys.txt'), join(dir, 'asked.txt')]
  writeFileSync(deploys, '')
  writeFileSync(asked, '')
  const run = spawnSync('bash', [join(dir, 'scripts/publish-demo.sh')], {
    encoding: 'utf8',
    // Not the caller's environment: no real token, and no other way to a real wrangler.
    env: {
      PATH: `${bin}:/usr/bin:/bin`,
      UI_DEMO_DEPLOY_TOKEN: 'none',
      DEPLOYS: deploys,
      ASKED: asked,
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
  return {
    status: run.status,
    out: run.stdout,
    err: run.stderr,
    asked: readFileSync(asked, 'utf8').split('\n').filter(Boolean),
    sites,
  }
}

describe('the demo', () => {
  const { status, out, err, sites } = publish('plain', {})
  const demo = sites['ui-demo']!

  test('goes out alone, without the design book and without anything of the old guide', () => {
    expect(status, err).toBe(0)
    expect(Object.keys(sites)).toEqual(['ui-demo'])
    expect(demo.files).toContain('./dist/demo/index.html')
    expect(demo.files.filter((f) => /\/book\/|\/demo\/brand\/|\.zip$|\.pdf$/.test(f))).toEqual([])
    expect(out).toContain('design book: left out')
    expect(out).toContain('brand guide: left out')
  })

  test('sends /brand, and every address the guide had there, to the book, and the zip to the zip', () => {
    for (const path of [
      '/brand',
      '/brand/',
      '/dist/demo/brand',
      '/dist/demo/brand/',
      '/dist/demo/brand/index',
      '/dist/demo/brand/index.html',
      '/dist/demo/brand/one-page',
      '/dist/demo/brand/one-page.html',
      '/dist/demo/brand/forspring-brand.pdf',
    ])
      expect(demo.redirects).toContain(`${path} ${BOOK} 302`)
    expect(demo.redirects).toContain(`/dist/demo/brand/forspring-brand.zip ${ZIP} 302`)
    expect(demo.redirects).toContain('/theme-preview /dist/demo/theme-preview 302')
  })

  test('keeps the stylesheets and fonts the guide used here, with no redirect on them', () => {
    expect(demo.files).toContain('./dist/tokens.css')
    expect(demo.files).toContain('./fonts/archivo.woff2')
    expect(demo.redirects.filter((r) => /^\S+\.(?:css|woff2) /.test(r))).toEqual([])
    // a 302, which no browser keeps for good
    expect(demo.redirects.filter((r) => !r.endsWith(' 302'))).toEqual([])
  })
})

test.each([
  ['book', BOOK],
  ['zip', ZIP],
])(
  'while the %s does not answer, the demo goes out without a redirect to the book, and says so',
  (name, url) => {
    const { status, out, err, sites } = publish(`plain-no-${name}`, {
      DOWN: url,
      DOWN_STATUS: '404',
    })
    expect(status, err).toBe(0)
    const { redirects } = sites['ui-demo']!
    expect(redirects.filter((r) => /brand|design\.forspring/.test(r))).toEqual([])
    expect(redirects).toContain('/theme-preview /dist/demo/theme-preview 302')
    expect(out).toContain(`/brand: no redirect, ${url} answered 404, not 200`)
  },
)

test("PUBLISH_BRAND_GUIDE=1 publishes the guide's host too: the Worker and no file; every old address's target is asked before and after", () => {
  const { status, out, err, asked, sites } = publish('guide', { PUBLISH_BRAND_GUIDE: '1' })
  expect(status, err).toBe(0)
  expect(Object.keys(sites)).toEqual(['ui-demo', 'forspring-brand'])
  expect(sites['forspring-brand']!.files).toEqual(['./worker.ts', './wrangler.jsonc'])
  expect(out).not.toContain('brand guide: left out')
  const targets = oldAddresses().map(target)
  expect(targets).toContain(LOGO)
  // the first two are the demo's own question
  expect(asked).toEqual([BOOK, ZIP, ...targets, ...targets])
})

// 301 is no 200 either: what the redirect leads to must be the thing itself.
test.each([
  [BOOK, '404'],
  [BOOK, '000'],
  [BOOK, '301'],
  [ZIP, '404'],
  [LOGO, '500'],
])(
  "the guide's host is refused, and nothing is deployed, while %s answers %s",
  (DOWN, DOWN_STATUS) => {
    const { status, err, sites } = publish(`guide-${DOWN.length}-${DOWN_STATUS}`, {
      PUBLISH_BRAND_GUIDE: '1',
      DOWN,
      DOWN_STATUS,
    })
    expect(status).toBe(1)
    expect(err).toContain(`leads to ${DOWN}, which answered ${DOWN_STATUS}, not 200`)
    expect(err).toContain('nothing is published')
    expect(sites).toEqual({})
  },
)

test('a target that stops answering while the host goes out ends the publish red, by name', () => {
  const { status, out, err, sites } = publish('guide-after', {
    PUBLISH_BRAND_GUIDE: '1',
    DOWN: LOGO,
    DOWN_STATUS: '404',
    DOWN_AFTER: '1',
  })
  expect(status).toBe(1)
  expect(Object.keys(sites)).toEqual(['ui-demo', 'forspring-brand'])
  expect(err).toContain(`/brand/sitespring/logo.svg leads to ${LOGO}, which answered 404, not 200`)
  expect(err).toContain('is out')
  expect(out).not.toContain("published the brand guide's host")
})
