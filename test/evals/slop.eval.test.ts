// Evals for ai-slop (D-100): how well findSlop sorts a labelled corpus of whole blocks of copy into slop and clean.
//
// The oracle (test/slop.oracle.test.ts) proves that every listed form is found and nothing else is; it cannot say whether the
// list is the right list. This file measures that, on test/evals/slop-corpus.json: blocks a reviewer labelled by reading them
// (brand/voice.md is the standard), not by running the rules. A block is flagged when findSlop reports at least one hit.
//
//   precision = flagged slop / everything flagged        (how often a warning is worth a rewrite)
//   recall    = flagged slop / everything labelled slop  (how much of the slop a reviewer would see gets a warning)
//
// The run prints both, overall and per language, with the missed slop and the false alarms by id, so a new rule can be
// aimed at the misses. It fails when a figure drops below its floor. The floors sit a little under today's figures on
// purpose: a rule that starts flagging clean copy, or a rule lost, fails here; adding slop the list misses to the corpus
// lowers recall, and that is a reason to write a rule, never to lower a floor without a decision.
// Every name in the corpus is invented (Acme, Globex): this repo is public (D-55).

import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { findSlop } from '../../src/audit/slop.ts'

type Label = 'slop' | 'clean'
type Lang = 'en' | 'da'
type Block = { id: string; lang: Lang; label: Label; text: string; why: string }
type Corpus = { blocks: Block[] }

/** The floors: a run below either fails. Raise them as rules improve; lowering one is a decision. */
const FLOORS = {
  // Measured when the corpus was written (93 blocks): all 90.2% / 77.1%, en 90.0% / 75.0%, da 90.5% / 79.2%.
  all: { precision: 0.85, recall: 0.72 },
  en: { precision: 0.8, recall: 0.7 },
  da: { precision: 0.8, recall: 0.7 },
} as const

const corpus = JSON.parse(
  readFileSync(new URL('./slop-corpus.json', import.meta.url), 'utf8'),
) as Corpus

type Scored = Block & { flagged: boolean; rules: string[] }
const scored: Scored[] = corpus.blocks.map((b) => {
  const rules = findSlop(b.text, b.lang, 50).map((h) => h.id)
  return { ...b, flagged: rules.length > 0, rules }
})

type Score = {
  n: number
  tp: number
  fp: number
  fn: number
  tn: number
  precision: number
  recall: number
}
const score = (bs: Scored[]): Score => {
  const tp = bs.filter((b) => b.label === 'slop' && b.flagged).length
  const fp = bs.filter((b) => b.label === 'clean' && b.flagged).length
  const fn = bs.filter((b) => b.label === 'slop' && !b.flagged).length
  const tn = bs.filter((b) => b.label === 'clean' && !b.flagged).length
  // With nothing flagged there is no false alarm: precision 1. With no slop labelled there is nothing to miss: recall 1.
  return {
    n: bs.length,
    tp,
    fp,
    fn,
    tn,
    precision: tp + fp ? tp / (tp + fp) : 1,
    recall: tp + fn ? tp / (tp + fn) : 1,
  }
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const scores = {
  all: score(scored),
  en: score(scored.filter((b) => b.lang === 'en')),
  da: score(scored.filter((b) => b.lang === 'da')),
}

const report = [
  'ai-slop eval on test/evals/slop-corpus.json',
  ...(Object.keys(scores) as (keyof typeof scores)[]).map((k) => {
    const s = scores[k]
    const f = FLOORS[k]
    return `  ${k.padEnd(3)} n=${String(s.n).padStart(3)}  tp=${s.tp} fp=${s.fp} fn=${s.fn} tn=${s.tn}  precision ${pct(s.precision)} (floor ${pct(f.precision)})  recall ${pct(s.recall)} (floor ${pct(f.recall)})`
  }),
  `  missed slop:  ${
    scored
      .filter((b) => b.label === 'slop' && !b.flagged)
      .map((b) => b.id)
      .join(', ') || 'none'
  }`,
  `  false alarms: ${
    scored
      .filter((b) => b.label === 'clean' && b.flagged)
      .map((b) => `${b.id} (${b.rules.join(', ')})`)
      .join(', ') || 'none'
  }`,
].join('\n')
// Straight to stdout: vitest shows a file's console.log only when a test in it fails, and the figures belong in every run.
process.stdout.write(`${report}\n`)

describe('the corpus', () => {
  test("at least 60 blocks, each with a unique id, a language, a label, a text and the reviewer's reason", () => {
    expect(corpus.blocks.length).toBeGreaterThanOrEqual(60)
    expect(new Set(corpus.blocks.map((b) => b.id)).size).toBe(corpus.blocks.length)
    for (const b of corpus.blocks) {
      expect(['en', 'da'], b.id).toContain(b.lang)
      expect(['slop', 'clean'], b.id).toContain(b.label)
      expect(b.text.trim().length, b.id).toBeGreaterThan(10)
      expect(b.why.trim().length, b.id).toBeGreaterThan(5)
    }
  })
  test('each language has at least 15 slop and 15 clean blocks, so its figures mean something', () => {
    for (const lang of ['en', 'da'] as const)
      for (const label of ['slop', 'clean'] as const)
        expect(
          corpus.blocks.filter((b) => b.lang === lang && b.label === label).length,
          `${lang} ${label}`,
        ).toBeGreaterThanOrEqual(15)
  })
  test('names are the invented ones only: a company form (A/S, ApS, Inc, Ltd) follows Acme or Globex', () => {
    for (const b of corpus.blocks)
      for (const m of b.text.matchAll(/(\S+)\s+(?:A\/S|ApS|I\/S|Inc\.?|Ltd\.?|LLC|GmbH)(?=\W|$)/gu))
        expect(['Acme', 'Globex'], `${b.id}: ${m[0]}`).toContain(m[1])
  })
})

describe('the score', () => {
  for (const k of ['all', 'en', 'da'] as const) {
    test(`${k}: precision at or above ${pct(FLOORS[k].precision)}`, () =>
      expect(scores[k].precision, report).toBeGreaterThanOrEqual(FLOORS[k].precision))
    test(`${k}: recall at or above ${pct(FLOORS[k].recall)}`, () =>
      expect(scores[k].recall, report).toBeGreaterThanOrEqual(FLOORS[k].recall))
  }
})
