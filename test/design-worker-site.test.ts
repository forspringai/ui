// infra/design-worker/build.sh makes the folder design.forspring.ai serves (D-289). It runs whole here, in a copy of what it reads,
// with stand-ins for `pnpm` (it would install) and `git` (the copy is no clone); nothing is deployed. Read from that folder: the
// page for a wrong address works at any depth, and every address in a page's head is a file of the site.

import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { sharedPages } from '../scripts/book.ts'
import { oldAddresses } from '../scripts/brand-redirects.ts'
import { target } from '../scripts/brand-worker.ts'
import { BRAND_ZIP } from '../scripts/brand-zip.ts'
import { unzip } from './helpers/unzip.ts'

const root = join(import.meta.dirname, '..')
const work = mkdtempSync(join(tmpdir(), 'design-worker-'))
const site = join(work, 'infra/design-worker/site')
afterAll(() => rmSync(work, { recursive: true, force: true }))

beforeAll(() => {
  for (const entry of ['brand', 'dist', 'fonts', 'scripts', 'src', 'tokens', 'package.json'])
    cpSync(join(root, entry), join(work, entry), { recursive: true })
  for (const f of ['build.sh', 'worker.ts', '_headers', 'wrangler.jsonc'])
    cpSync(join(root, 'infra/design-worker', f), join(work, 'infra/design-worker', f))
  const bin = join(work, 'bin')
  mkdirSync(bin)
  for (const [command, body] of [
    ['pnpm', 'exit 0'],
    ['git', 'exit 0'],
  ])
    writeFileSync(join(bin, command!), `#!/bin/sh\n${body}\n`, { mode: 0o755 })
  const run = build()
  expect(run.status, run.stderr).toBe(0)
}, 60_000)

const build = () =>
  spawnSync('bash', [join(work, 'infra/design-worker/build.sh')], {
    encoding: 'utf8',
    env: {
      PATH: `${join(work, 'bin')}:${dirname(process.execPath)}:/usr/bin:/bin`,
      WORKERS_CI_COMMIT_SHA: '0123456789abcdef',
    },
  })

/** The file the assets server answers a path with: / is index.html, and a page's address has no .html. */
const served = (path: string) =>
  [path === '/' ? '/index.html' : path, `${path}.html`].find((f) => existsSync(join(site, f)))

test('the page for a wrong address loads and links only what the site root serves', () => {
  const page = readFileSync(join(site, '404.html'), 'utf8')
  const refs = [
    ...page.replace(/<style>[\s\S]*?<\/style>/g, '').matchAll(/ (?:href|src)="([^"]+)"/g),
  ]
    .map((m) => m[1]!)
    .filter((u) => u !== '#main' && !u.startsWith('https://forspring.ai'))
  expect(refs.length).toBeGreaterThan(20)
  for (const u of refs) {
    // From the root, so the same at /a/b/c as at /a.
    expect(u).toMatch(/^\/(?!\/)/)
    expect(served(u), u).toBeDefined()
  }
  expect(page).toContain('Kit v')
  expect(page).toContain(' · 0123456')
})

test("every page's own address and share image are in the site", () => {
  for (const { slug } of sharedPages()) {
    const page = readFileSync(join(site, `${slug}.html`), 'utf8')
    const url = /<link rel="canonical" href="https:\/\/design\.forspring\.ai([^"]*)">/.exec(
      page,
    )![1]!
    expect(served(url), slug).toBe(`/${slug}.html`)
    const image = /property="og:image" content="https:\/\/design\.forspring\.ai([^"]*)"/.exec(
      page,
    )![1]!
    expect(existsSync(join(site, image)), image).toBe(true)
  }
})

test('page 01 links the zip of the brand files, which is in the site and holds the same logos', () => {
  const page = readFileSync(join(site, '01-figur.html'), 'utf8')
  expect(page).toContain(`<a href="${BRAND_ZIP}">`)
  const zip = unzip(readFileSync(join(site, BRAND_ZIP)))
  expect(zip['forspring-brand/brand/forspring/logo.svg']).toEqual(
    readFileSync(join(site, 'brand/forspring/logo.svg')),
  )
})

// What brand.forspring.ai answered on 22 Dec 2026, one by one: where each address leads now is a page or a file of this site (D-290).
test.each(oldAddresses())('the old address %s leads to something the site has', (path) => {
  const url = new URL(target(path))
  expect(url.origin).toBe('https://design.forspring.ai')
  // A page and the PDF: the front page. A file: that very file, so with the same ending, and with it the same content type.
  const page = /^\/(?:(?:index|one-page)(?:\.html)?|forspring-brand\.pdf)?$/.test(path)
  expect(url.pathname).toBe(page ? '/' : path)
  expect(served(url.pathname)).toBe(page ? '/index.html' : path)
})

// Last: it makes the site again, without the step that makes the zip.
test('a page that links a file the site does not have stops the build', () => {
  const script = join(work, 'infra/design-worker/build.sh')
  const text = readFileSync(script, 'utf8')
  const without = text.replace(/^node scripts\/brand-zip\.ts .*\n/m, '')
  expect(without).not.toBe(text)
  writeFileSync(script, without)
  const run = build()
  expect(run.status).toBe(1)
  expect(run.stderr).toContain(`a page links ${BRAND_ZIP}, which is not in the site`)
}, 60_000)
