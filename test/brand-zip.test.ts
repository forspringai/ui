// The brand files in one zip (scripts/brand-zip.ts, D-289), which page 01 of the design book links: read back, every file in it is
// the repo's own, byte for byte, and nothing is missing.

import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { expect, test } from 'vitest'
import { brandZip, brandZipFiles } from '../scripts/brand-zip.ts'
import { inkBounds } from '../src/ink-bounds.ts'
import { unzip } from './helpers/unzip.ts'

const root = join(import.meta.dirname, '..')
const zip = brandZip(root)
const files = unzip(zip)
const under = (dir: string) =>
  Object.keys(files).filter((f) => f.startsWith(`forspring-brand/${dir}`))

test('every file is the one in the repo', () => {
  const sources = brandZipFiles(root)
  expect(Object.keys(files)).toEqual(Object.keys(sources).map((f) => `forspring-brand/${f}`))
  for (const [name, source] of Object.entries(sources))
    expect(files[`forspring-brand/${name}`]!.equals(readFileSync(join(root, source))), name).toBe(
      true,
    )
})

test("every product's brand files, every font with its licence, the tokens as CSS and JSON, and no PDF", () => {
  const products = readdirSync(join(root, 'dist/brand'))
  expect(products).toHaveLength(7)
  for (const p of products)
    expect(under(`brand/${p}/`)).toHaveLength(readdirSync(join(root, 'dist/brand', p)).length)
  const fonts = readdirSync(join(root, 'fonts'))
  const licences = fonts.filter((f) => f.startsWith('OFL-'))
  expect(licences).toHaveLength(3)
  expect(under('fonts/').sort()).toEqual(
    [...licences, ...fonts.filter((f) => f.endsWith('.woff2'))]
      .map((f) => `forspring-brand/fonts/${f}`)
      .sort(),
  )
  expect(under('tokens/')).toHaveLength(
    readdirSync(join(root, 'tokens')).filter((f) => f.endsWith('.json')).length,
  )
  expect(under('css/')).toEqual(['forspring-brand/css/fonts.css', 'forspring-brand/css/tokens.css'])
  expect(Object.keys(files).filter((f) => /\.pdf$/i.test(f))).toEqual([])
})

// dist/fonts.css asks for ../fonts/: at the top of the zip that was outside the folder, and a page that linked it had no font.
test('every file a stylesheet in the zip asks for is in the zip, seen from its own folder', () => {
  let asked = 0
  for (const [name, data] of Object.entries(files).filter(([f]) => f.endsWith('.css')))
    for (const [, url] of data.toString('utf8').matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      asked++
      expect(Object.keys(files), `${name}: ${url}`).toContain(posix.join(posix.dirname(name), url!))
    }
  expect(asked).toBe(3)
})

test('the logo in it has the whole clear space: a quarter of the figure on every side (D-284)', () => {
  const svg = files['forspring-brand/brand/forspring/logo.svg']!.toString('utf8')
  const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number)
  const ink = inkBounds(svg)
  for (const free of [ink.left - x!, ink.top - y!, x! + w! - ink.right, y! + h! - ink.bottom])
    expect(free).toBeCloseTo(92, 0)
})

test('the same files give the same bytes', () => {
  expect(brandZip(root).equals(zip)).toBe(true)
})

const python = spawnSync('python3', ['--version']).status === 0
test.skipIf(!python)('another program reads it too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'brand-zip-'))
  try {
    writeFileSync(join(dir, 'x.zip'), zip)
    const r = spawnSync('python3', ['-I', '-m', 'zipfile', '-t', join(dir, 'x.zip')], {
      encoding: 'utf8',
    })
    expect(r.status, r.stderr).toBe(0)
    expect(r.stdout).not.toContain('corrupt')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
