// `pnpm slides check` in Chromium (D-271; pnpm test:browser, ui-ci has no browser): the template's own slides are clean, and
// each fault the check promises to find makes the command exit 1. The first red case is the one it was made for: too much text.

import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, expect, test } from 'vitest'
import { newDeck } from '../scripts/slides.ts'

const root = join(import.meta.dirname, '..')
const tmp = mkdtempSync(join(tmpdir(), 'slides-browser-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

const run = (dir: string) => {
  const r = spawnSync('node', ['scripts/slides.ts', 'check', dir], { cwd: root, encoding: 'utf8' })
  return { status: r.status, out: r.stdout + r.stderr }
}

test('the eight example slides: no fault, a 1920 x 1080 picture each', () => {
  const dir = join(tmp, 'clean')
  newDeck(dir)
  const { status, out } = run(dir)
  expect(out).toContain('slides: 8 drawn at 1920 x 1080, 0 fault(s)')
  expect(out).not.toContain('note:')
  expect(status).toBe(0)
  const report = JSON.parse(readFileSync(join(dir, 'check', 'report.json'), 'utf8'))
  for (const { picture } of report) {
    const png = readFileSync(join(dir, 'check', picture))
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], picture).toEqual([1920, 1080])
  }
}, 120_000)

const long = 'Vi skriver alt for meget tekst på en slide. '
// name, the slide, the file to change, from, to, what the report says
const RED: [string, string, string, string, string, RegExp][] = [
  [
    'too much text in the cards',
    'steps',
    'slides/steps.html',
    'At skrive de samme linjer af i tre systemer.',
    long.repeat(20),
    /overflow: .*past the margin: \d+ px bottom/,
  ],
  [
    'too much text in a box of the diagram',
    'diagram',
    'slides/diagram.html',
    'Globex Finans',
    long.repeat(4),
    /overflow: p\.box\.ext .* runs out of its box/,
  ],
  [
    'a label on top of a box',
    'diagram',
    'slides/diagram.html',
    'left: 324px; top: 171px;',
    'left: 100px; top: 190px;',
    /overflow: .* lies over /,
  ],
  [
    'a picture that is not there',
    'quote',
    'slides/quote.html',
    '<p class="by">',
    '<img src="project/pictures/team.jpg" alt="Holdet"><p class="by">',
    /request: \/project\/pictures\/team\.jpg is not in the deck/,
  ],
  [
    'a font from another origin',
    'quote',
    'deck.json',
    'project/ds/forspring/fonts/archivo.woff2',
    '/fonts.example/archivo.woff2',
    /request: https?:\/\/fonts\.example\/archivo\.woff2 is not a file of the deck[\s\S]*font: Archivo is not loaded/,
  ],
  [
    'a font the deck does not carry',
    'quote',
    'deck.css',
    '--font-sans: Archivo,',
    '--font-sans: Georgia,',
    /font: Georgia is not loaded/,
  ],
  [
    'a table head centred over a left column',
    'table',
    'deck.css',
    'table.facts th { background',
    'table.facts th { text-align: center; background',
    /table-head: head cell "Pakke" is center .* over a left column/,
  ],
  [
    'the ink lockup on a dark slide',
    'cover',
    'slides/cover.html',
    'forspring-dark.svg',
    'forspring.svg',
    /footer: .*forspring\.svg on a dark slide/,
  ],
]

test.each(RED)(
  '%s: exit 1',
  (_, id, file, from, to, says) => {
    const dir = mkdtempSync(join(tmp, 'red-'))
    const project = newDeck(dir)
    const index = join(project, 'deck.json')
    const deck = JSON.parse(readFileSync(index, 'utf8'))
    for (const other of deck.order.filter((x: string) => x !== id))
      rmSync(join(project, 'slides', `${other}.html`))
    writeFileSync(index, JSON.stringify({ ...deck, order: [id] }))

    expect(run(dir), 'the slide is clean before the change').toMatchObject({ status: 0 })
    const text = readFileSync(join(project, file), 'utf8')
    expect(text).toContain(from)
    writeFileSync(join(project, file), text.replaceAll(from, to))
    const { status, out } = run(dir)
    expect(out).toMatch(says)
    expect(status).toBe(1)
  },
  60_000,
)

test('a slide the order names but the folder does not have: exit 1', () => {
  const dir = join(tmp, 'missing')
  const project = newDeck(dir)
  rmSync(join(project, 'slides', 'quote.html'))
  const { status, out } = run(dir)
  expect(out).toContain("file: deck.json's order names quote, but slides/quote.html is not there")
  expect(status).toBe(1)
}, 120_000)
