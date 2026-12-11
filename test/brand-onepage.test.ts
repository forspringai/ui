// The brand guide's one-page summary (demo/brand-onepage.ts): public like the guide, so the same guards (no internal reference,
// no price, no customer name, only files the package ships), and drawn from the sources (the brand idea and the four traits
// word for word, every colour the token's value).

import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, test } from 'vitest'
import { brandOnePage, traits } from '../demo/brand-onepage.ts'
import { findHits } from '../scripts/name-guard.ts'
import { model } from '../src/emit.ts'

const root = join(import.meta.dirname, '..')
const voice = readFileSync(join(root, 'brand/voice.md'), 'utf8')
const page = brandOnePage()
const text = page
  .replace(/<(style|script|svg)[^>]*>[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z]+;|&#\d+;/g, ' ')

test('the brand idea, word for word from the voice', () => {
  const idea = /\*\*The one line\*\*[\s\S]*?\n((?:> .*\n)+)/
    .exec(voice)![1]!
    .replace(/^> /gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  expect(page).toContain(idea.replace(/'/g, '&#39;'))
})

test("the voice's four traits, each with its first 'which means' sentence", () => {
  const t = traits(voice)
  expect(t.map((x) => x.name)).toEqual([
    'People who built businesses and like helping others grow theirs',
    'Direct',
    'Honest about the problem',
    'Accountable for the result',
  ])
  for (const x of t) {
    expect(x.means).toMatch(/^[A-Z].{10,}\.$/)
    expect(page).toContain(x.means.replace(/'/g, '&#39;'))
  }
})

test("every colour it shows is the token's value", () => {
  const m = model(join(root, 'tokens'))
  for (const [role, mode] of [
    ['background', 'light'],
    ['background', 'dark'],
    ['primary', 'light'],
    ['success', 'light'],
    ['warning', 'light'],
    ['danger', 'light'],
    ['info', 'light'],
  ] as const)
    expect(page, `${role} ${mode}`).toContain(m.colors[role]![mode])
  for (const p of m.products) expect(page, p).toContain(m.product[p]!.primary.light)
})

test('every relative link and image is a file the package ships', () => {
  const here = join(root, 'dist/demo/brand')
  const refs = [...page.matchAll(/(?:href|src)="([^"#]+)"/g)]
    .map((x) => x[1]!)
    .filter((u) => !/^(https?:|data:)/.test(u))
  expect(refs.length).toBeGreaterThan(3)
  for (const u of refs) {
    expect(u).not.toMatch(/^\//)
    const file = resolve(here, u)
    expect(existsSync(file) || existsSync(join(root, u.replace(/^(\.\.\/)+/, ''))), u).toBe(true)
  }
})

test('no internal reference, price model or price in its text', () => {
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
  expect(text).not.toMatch(/setup fee|monthly price|one of four levels|oprettelsesgebyr/i)
  expect(text).not.toMatch(/\d[\d.,]*\s?(?:kr\.?|DKK|EUR|€|\$)(?![\w])/)
})

test.skipIf(!process.env.UI_NAME_GUARD)("no customer name on it (the name guard's hashes)", () => {
  const hashes = new Set(
    process.env
      .UI_NAME_GUARD!.split(',')
      .map((h) => h.trim())
      .filter(Boolean),
  )
  expect(findHits(page, hashes)).toEqual([])
})
