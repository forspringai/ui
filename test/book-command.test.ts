// The check as the book gives it (page 12's card, pages 09 and 12): the flags are the tool's own, the words in the card are what a clean
// run prints, and every command measures at the widths the book promises 0 errors for. The card once showed Danish words the tool
// never prints beside a command that measured other widths (the read of 22 Dec). test/book-command-browser.test.ts runs it.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { AUDIT_CLEAN, AUDIT_FLAGS } from '../scripts/book.ts'
import { parseArgs } from '../src/audit/args.ts'
import { formatText } from '../src/audit/audit.ts'
import { headline } from '../src/audit/policy.ts'
import type { AuditResult } from '../src/audit/types.ts'

const root = join(import.meta.dirname, '..')

test("the card's flags are the tool's, and they mean 390 and 1440 px, read by a person", () => {
  const p = parseArgs([...AUDIT_FLAGS, 'https://eksempel.dk/'], [])
  if (!('opts' in p)) throw new Error(p.refusal.note)
  expect(p.opts.widths).toEqual([390, 1440])
  expect(p.format).toBe('text')
})

test("the card's words are the last two lines of a clean run", () => {
  const clean = {
    ok: true,
    pages: [],
    waivers: { applied: [], stale: [] },
    headline: headline({ errors: 0, warnings: 0, review: 0, waived: 0 }),
  } as unknown as AuditResult
  expect(formatText(clean).split('\n').slice(-2)).toEqual(AUDIT_CLEAN)
  const page = readFileSync(join(root, 'dist/book/12-agenter.html'), 'utf8')
  const card = /<div class="book-hero-audit"[\s\S]*?<\/div>/.exec(page)![0].replace(/<[^>]+>/g, '|')
  for (const line of AUDIT_CLEAN) expect(card).toContain(`|${line}|`)
  // the lines before them, one per width and theme, are left out, and the card says so
  expect(card.split('|').filter(Boolean).slice(-3)).toEqual(['…', ...AUDIT_CLEAN])
  expect(card.replace(/\|/g, '')).toContain(`$ ui-audit ${AUDIT_FLAGS.join(' ')} &lt;adresse&gt;`)
})

test('every command with an address in the book measures at 390 and 1440 px', () => {
  const commands: string[] = []
  for (const f of readdirSync(join(root, 'brand/book')).filter((f) => /^\d\d-/.test(f)))
    for (const m of readFileSync(join(root, 'brand/book', f), 'utf8').matchAll(
      /`([^`]*ui-audit [^`]*<adresse>)`/g,
    ))
      commands.push(m[1]!)
  expect(commands.length).toBeGreaterThan(5)
  for (const c of commands) expect(c).toContain(' --widths 390,1440 <adresse>')
})
