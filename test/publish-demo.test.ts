// scripts/publish-demo.sh puts dist/ on a public host, by hand (D-62). What it may not publish (D-288): the design book, which
// is not public yet, and the old brand guide, unless it is asked for. The script runs whole here, on a small made-up package in
// a temporary folder. Every command that would reach a network or a browser is a stand-in, first in PATH: `wrangler` writes down
// the files it was given, `node`, `curl` and `python3` do nothing but leave the file the script reads next.

import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const tmp = mkdtempSync(join(tmpdir(), 'publish-demo-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

const STAND_INS: Record<string, string> = {
  wrangler: `{ sed -n 's/.*"name": "\\(.*\\)",.*/site \\1/p' wrangler.jsonc; find . -type f | sort; } >> "$DEPLOYS"`,
  node: `case "$1" in -p) echo 0.0.0 ;; scripts/brand-pdf.ts) echo pdf > "$3" ;; esac`,
  curl: 'exit 0',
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

/** Runs the script and returns what it said and the files each deploy got, by the site's name. */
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
    env: { PATH: `${bin}:/usr/bin:/bin`, UI_DEMO_DEPLOY_TOKEN: 'none', DEPLOYS: deploys, ...env },
  })
  expect(run.status, run.stderr).toBe(0)
  const sites: Record<string, string[]> = {}
  for (const line of readFileSync(deploys, 'utf8').split('\n').filter(Boolean)) {
    if (line.startsWith('site ')) sites[line.slice(5)] = []
    else Object.values(sites).at(-1)!.push(line)
  }
  return { out: run.stdout, sites }
}

test('the demo goes out without the design book, and the old brand guide stays home', () => {
  const { out, sites } = publish('plain', {})
  expect(Object.keys(sites)).toEqual(['ui-demo'])
  expect(sites['ui-demo']).toContain('./dist/demo/index.html')
  expect(sites['ui-demo']!.filter((f) => f.includes('/book/'))).toEqual([])
  expect(out).toContain('design book: left out')
  expect(out).toContain('brand guide: left out')
})

test('PUBLISH_BRAND_GUIDE=1 publishes the guide too, still without the book', () => {
  const { out, sites } = publish('guide', { PUBLISH_BRAND_GUIDE: '1' })
  expect(Object.keys(sites)).toEqual(['ui-demo', 'forspring-brand'])
  expect(sites['forspring-brand']).toContain('./index.html')
  expect(
    Object.values(sites)
      .flat()
      .filter((f) => f.includes('/book/')),
  ).toEqual([])
  expect(out).not.toContain('brand guide: left out')
})
