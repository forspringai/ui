// The brand guide (D-120) is generated from the package's sources: it shows every role, accent and chart value the tokens
// hold, links only files the package ships (relative, so it works on any host), never links a private repository, and
// names no customer (the guide is public).

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { expect, test } from 'vitest'
import { brandGuidePage, publicText } from '../demo/brand-guide.ts'
import { markdown } from '../demo/markdown.ts'
import { findHits } from '../scripts/name-guard.ts'
import { MODES, model } from '../src/emit.ts'

const root = join(import.meta.dirname, '..')
const m = model(join(root, 'tokens'))
const page = brandGuidePage()

test("every role, product accent and chart slot the guide lists is the token's value", () => {
  for (const role of [
    'background',
    'card',
    'muted',
    'foreground',
    'body-foreground',
    'muted-foreground',
    'border',
    'input',
    'primary',
    'success',
    'warning',
    'danger',
  ])
    for (const mode of MODES) expect(page, `${role} ${mode}`).toContain(m.colors[role]![mode])
  for (const p of m.products)
    for (const mode of MODES) expect(page, `${p} ${mode}`).toContain(m.product[p]!.primary[mode])
  for (let i = 1; i <= 8; i++)
    for (const mode of MODES)
      expect(page, `chart-${i} ${mode}`).toContain(m.colors[`chart-${i}`]![mode])
})

test('every relative link and image is a file the package ships (host-agnostic: no root-absolute path)', () => {
  // The page is dist/demo/brand/index.html; a published host mirrors dist/ and fonts/ around it.
  const here = join(root, 'dist/demo/brand')
  const refs = [...page.matchAll(/(?:href|src)="([^"#]+)"/g)]
    .map((x) => x[1]!)
    .filter((u) => !/^(https?:|mailto:|data:)/.test(u))
  expect(refs.length).toBeGreaterThan(10)
  for (const u of refs) {
    expect(u, 'no root-absolute path').not.toMatch(/^\//)
    if (u === 'forspring-brand.zip' || u === 'forspring-brand.pdf') continue // made by the publish step
    const file = resolve(here, u)
    const shipped =
      existsSync(file) ||
      existsSync(file.replace(join(root, 'dist/fonts'), join(root, 'fonts'))) ||
      existsSync(join(root, u.replace(/^(\.\.\/)+/, '')))
    expect(shipped, u).toBe(true)
  }
  expect(dirname(here)).toBe(join(root, 'dist/demo'))
})

test('no link into a private repository', () => {
  expect(page).not.toMatch(/github\.com\/forspringai\/(?!ui\b)/)
})

// The names never live in this public repository, not even in a test: the name guard's hashes come from UI_NAME_GUARD on
// ui-ci (D-55, D-57), and without it the check is skipped, as the guard itself is.
test.skipIf(!process.env.UI_NAME_GUARD)(
  "no customer name on the page (the name guard's hashes)",
  () => {
    const hashes = new Set(
      process.env
        .UI_NAME_GUARD!.split(',')
        .map((h) => h.trim())
        .filter(Boolean),
    )
    expect(findHits(page, hashes)).toEqual([])
  },
)

test('the voice section draws its tables as tables, not as text', () => {
  expect(page).not.toMatch(/<p>\|/)
})

// D-123: the page is public, so the team's references stay in the sources (cos's brief, 4 Dec 2026): no decision number, file
// name, "hub", tick, section number or person's name in the page's text.
test("no internal reference in the page's text", () => {
  const text = page
    .replace(/<(style|script|svg)[^>]*>[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/g, ' ')
  for (const re of [
    /\bD-\d+/,
    /\.md\b/,
    /\bhub /i,
    /\btick [a-z0-9]{3}\b/,
    /\b[Ss]ection \d/,
    /\bPeter\b/,
    /\bAnders\b/,
    /\blead-[a-z]+/,
    /\bcos\b/,
  ])
    expect(text.match(re)?.[0], String(re)).toBeUndefined()
})

test('publicText keeps the rule and drops the reference', () => {
  expect(publicText('Never redraw it (hub D-101).')).toBe('Never redraw it.')
  expect(
    publicText("What to avoid is in vision.md's\n[Words](../docs/vision.md#words) table."),
  ).toBe('What to avoid is in the Words table.')
  expect(publicText('The one line, from vision.md, word for word:')).toBe(
    'The one line word for word:',
  )
  expect(publicText('Keep it short. The letter changes only with Peter.')).toBe('Keep it short.')
  expect(publicText('- See docs/offer.md for prices.\n- Plain words.')).toBe('- Plain words.')
  expect(publicText('| a | b |\n| --- | --- |\n| x | tick abc |\n| y | z |')).toBe(
    '| a | b |\n| --- | --- |\n| y | z |',
  )
  expect(publicText('[Primer](https://primer.style)')).toBe('[Primer](https://primer.style)')
})

test('markdown: a list that opens with an indented item (its parent cut) renders and ends', () => {
  expect(markdown('Match these:\n  - one\n  - two', { prefix: 't' })).toBe(
    '<p>Match these:</p>\n<ul><li>one</li><li>two</li></ul>',
  )
})

// D-124: the redesign draws its voice from brand/voice.md: four traits, each with a line we say and a line we don't.
test("the voice section has the four traits, each with a 'we say' and a 'we don't say'", () => {
  expect(page.match(/class="bg-trait"/g)).toHaveLength(4)
  const traits = page.slice(
    page.indexOf('class="bg-traits"'),
    page.indexOf('</ul>', page.indexOf('class="bg-traits"')),
  )
  expect(traits.match(/class="bg-verdict bg-yes">We say</g)).toHaveLength(4)
  expect(traits.match(/class="bg-verdict bg-no">We don(?:'|&#39;)t say</g)).toHaveLength(4)
})

test('the hero carries the brand idea word for word from the voice', () => {
  const voice = readFileSync(join(root, 'brand/voice.md'), 'utf8')
  const idea = /\*\*The one line\*\*[\s\S]*?\n((?:> .*\n)+)/
    .exec(voice)![1]!
    .replace(/^> /gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  expect(page).toContain(idea.replace(/'/g, '&#39;'))
})

test('before and after never quotes a price model (cos, 4 Dec 2026)', () => {
  const pairs = page.slice(
    page.indexOf('class="bg-pairs"'),
    page.indexOf('</ul>', page.indexOf('class="bg-pairs"')),
  )
  expect(pairs.match(/class="bg-pair"/g)).toHaveLength(4)
  expect(pairs).not.toMatch(/\b(?:price|fee|level)s?\b/i)
})

// cos (4 Dec 2026): the guide is public, so no price model and no price anywhere on it, the folded full texts included.
test('no price model and no price anywhere on the page', () => {
  const text = page
    .replace(/<(style|script|svg)[^>]*>[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/g, ' ')
  expect(text).not.toMatch(
    /setup fee|monthly price|one of four levels|praktikant|studentermedhjælper|oprettelsesgebyr/i,
  )
  expect(text).not.toMatch(/\d[\d.,]*\s?(?:kr\.?|DKK|EUR|€|\$)(?![\w])/)
})
