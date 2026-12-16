// The words for what AppSpring builds (Peter, 15 Dec 2026, q-db72afa3; the Factory's config/names.md): "app" / "AppSpring app", "block",
// "app generator". The old names must not come back in what a person reads: README, the brand files and the usage doc. docs/decisions.md
// is the log of what was decided at the time and keeps its words; code identifiers (a `.springml` extension, a test server's file name) stay
// until someone touches them. The one place the old words are quoted is the rule itself, in brand/voice.md.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const files = [
  'README.md',
  'docs/usage.md',
  ...readdirSync(join(root, 'brand'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => `brand/${f}`),
]

const QUOTED_RULE = /Never "HTML app",\s+"script app", "SpringML app" or "Spring App"\./
const OLD = [
  { name: 'HTML app', re: /\bHTML[ -]apps?\b(?!-server)/i },
  { name: 'script app', re: /\bscript[ -]apps?\b/i },
  { name: 'SpringML app', re: /\bSpringML[ -]apps?\b/i },
  { name: 'Spring App', re: /\bSpring App\b/ },
]

describe('words for what AppSpring builds', () => {
  for (const f of files) {
    test(`${f} has none of the retired app words`, () => {
      const text = readFileSync(join(root, f), 'utf8').replace(QUOTED_RULE, '')
      for (const { name, re } of OLD) expect(text, `"${name}" in ${f}`).not.toMatch(re)
    })
  }

  test('the rule itself is written down once, in brand/voice.md', () => {
    expect(readFileSync(join(root, 'brand/voice.md'), 'utf8')).toMatch(QUOTED_RULE)
  })
})
