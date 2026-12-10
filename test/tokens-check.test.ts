// forspring-ui-check tokens (D-96): the vars a product reads must be defined somewhere, and its colours come from the tokens.
// unknown-var: var(--name) with no definition in ui's CSS or in any scanned file (a fallback does not excuse it);
// raw-colour: a colour literal on an ordinary property. Fixtures are invented (Acme).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { readAllow } from '../src/check/org-lists.ts'
import { readOverridesAllow } from '../src/check/overrides.ts'
import { checkTokens, loadUiVars, readTokensAllow } from '../src/check/tokens.ts'

const here = join(import.meta.dirname, 'fixtures/tokens')
const UI = new Set(['--space-4', '--primary', '--background'])
const run = (roots: string[], extra: { allow?: string } = {}) =>
  checkTokens(roots, { cwd: here, uiVars: UI, ...extra })
const brief = (roots: string[]) =>
  run(roots).findings.map(
    (f) =>
      `${f.file.split('/').pop()}:${f.line} ${f.rule} ${f.selector}${f.property ? ` ${f.property}` : ''}`,
  )
const allowFile = (e: object[]) => {
  const p = join(mkdtempSync(join(tmpdir(), 'tk-')), 'allow.json')
  writeFileSync(p, JSON.stringify(e))
  return p
}

describe('tokens: unknown-var', () => {
  test("a var() nothing defines is found, once per file and name; a fallback does not excuse it; ui's and our own are defined", () => {
    const f = run(['red/unknown-var.css']).findings
    expect(f.map((x) => `${x.line} ${x.rule} ${x.selector}`)).toEqual([
      '3 unknown-var --acme-missing',
      '7 unknown-var --acme-typo',
    ])
    expect(f[0]?.text).not.toContain('fallback')
    expect(f[1]?.text).toContain('has a fallback')
  })

  test('a var declared in this file, in another scanned file, by @property, or from script (setProperty) is defined', () => {
    expect(brief(['green/defs.css', 'green/elsewhere.css', 'green/defs.ts'])).toEqual([])
  })

  test('a --flag: in a help string or a template literal defines nothing; only a CSS declaration does', () => {
    expect(
      brief(['red/uses-flag.css', 'red/help.ts']).map((x) => x.split(' ').slice(1).join(' ')),
    ).toEqual(['unknown-var --acme-flag', 'unknown-var --acme-other', 'unknown-var --acme-line'])
  })

  test('a declaration in a <style> block or a style attribute, @property, a quoted key and setProperty define a var', () => {
    expect(brief(['green/uses-host.css', 'green/defs-host.ts'])).toEqual([])
  })

  test('a var declared only in a file that is not scanned is not defined', () => {
    expect(brief(['green/defs.css']).map((x) => x.split(' ')[2])).toEqual([
      '--acme-elsewhere',
      '--acme-js',
    ])
  })
})

describe('tokens: raw-colour', () => {
  test('hex, colour functions, color() and named colours on ordinary properties; one finding per selector and property', () => {
    expect(brief(['red/raw-colour.css'])).toEqual([
      'raw-colour.css:2 raw-colour .acme-hex color',
      'raw-colour.css:3 raw-colour .acme-hex background',
      'raw-colour.css:4 raw-colour .acme-hex border',
      'raw-colour.css:8 raw-colour .acme-fn color',
      'raw-colour.css:9 raw-colour .acme-fn background-color',
      'raw-colour.css:10 raw-colour .acme-fn border-color',
      'raw-colour.css:11 raw-colour .acme-fn outline-color',
      'raw-colour.css:12 raw-colour .acme-fn fill',
      'raw-colour.css:16 raw-colour .acme-named color',
      'raw-colour.css:17 raw-colour .acme-named border',
      'raw-colour.css:18 raw-colour .acme-named box-shadow',
      'raw-colour.css:22 raw-colour .acme-mix background',
      'raw-colour.css:26 raw-colour .acme-fallback color',
      'raw-colour.css:31 raw-colour .acme-a, .acme-b color',
    ])
  })

  test('a CSS function word is not a named colour (tan() and calc() on a colour property); the colour tan still is', () => {
    expect(brief(['red/named-vs-function.css'])).toEqual([
      'named-vs-function.css:3 raw-colour .acme-tan color',
    ])
  })

  test("a custom property's value, keywords, url(), tokens-only colour-mix and colour functions, words that are not colours: no finding", () => {
    expect(brief(['green/colours.css'])).toEqual([])
  })
})

describe('tokens: CSS in a .ts file', () => {
  test("a <style> block is read with the host's line numbers", () => {
    expect(brief(['red/page.ts'])).toEqual([
      'page.ts:3 unknown-var --acme-nothing',
      'page.ts:4 raw-colour .acme-y background',
    ])
  })
})

describe("tokens: ui's own var list is read from its CSS", () => {
  test("it holds tokens and component vars, none of a product's", () => {
    const vars = loadUiVars()
    for (const v of [
      '--space-4',
      '--primary',
      '--rhythm-stack',
      '--foreground',
      '--control-height',
    ])
      expect(vars.has(v), v).toBe(true)
    expect(vars.has('--acme-missing')).toBe(false)
    expect(vars.size).toBeGreaterThan(100)
  })
})

describe('tokens: the allowlist', () => {
  const entry = (extra: object) => ({
    file: 'red/unknown-var.css',
    rule: 'unknown-var',
    reason: 'r',
    tick: 't',
    ...extra,
  })

  test('an entry covers a file and rule; with a selector (the var name for unknown-var) it covers that name only', () => {
    expect(run(['red/unknown-var.css'], { allow: allowFile([entry({})]) }).findings).toEqual([])
    const one = run(['red/unknown-var.css'], {
      allow: allowFile([entry({ selector: '--acme-typo' })]),
    })
    expect(one.allowed.map((f) => f.selector)).toEqual(['--acme-typo'])
    expect(one.findings.map((f) => f.selector)).toEqual(['--acme-missing'])
  })

  test("for raw-colour the selector is the rule's selector, whitespace collapsed", () => {
    const e = {
      file: 'red/raw-colour.css',
      rule: 'raw-colour',
      reason: 'r',
      tick: 't',
      selector: '.acme-a,   .acme-b',
    }
    const r = run(['red/raw-colour.css'], { allow: allowFile([e]) })
    expect(r.allowed).toHaveLength(1)
    expect(r.unused).toEqual([])
  })

  test('an unused entry is reported; one without a tick is a problem', () => {
    const r = run(['red/unknown-var.css'], {
      allow: allowFile([entry({}), entry({ selector: '--gone' }), entry({ tick: '' })]),
    })
    expect(r.unused.map((e) => e.selector)).toEqual(['--gone'])
    expect(r.problems.join('\n')).toContain('no tick')
  })

  test('org-lists and overrides skip tokens entries, and tokens skips theirs', () => {
    const p = allowFile([
      { file: 'a.css', rule: 'unknown-var', reason: 'r', tick: 't1', selector: '--x' },
      { file: 'a.css', rule: 'raw-colour', reason: 'r', tick: 't2' },
      { file: 'a.css', rule: 'restyle', reason: 'r', tick: 't3' },
      { file: 'a.tsx', rule: 'control', reason: 'r', tick: 't4' },
    ])
    expect(readAllow(p)).toMatchObject({ entries: [{ rule: 'control' }], problems: [] })
    expect(readOverridesAllow(p)).toMatchObject({ entries: [{ rule: 'restyle' }], problems: [] })
    const t = readTokensAllow(p)
    expect(t.entries.map((e) => e.rule)).toEqual(['unknown-var', 'raw-colour'])
    expect(t.problems).toEqual([])
  })
})

describe('tokens: the command', () => {
  const cli = (...args: string[]) => {
    try {
      return {
        code: 0,
        out: execFileSync(
          process.execPath,
          [join(import.meta.dirname, '../dist/check/cli.js'), ...args],
          { cwd: here, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        ),
      }
    } catch (e) {
      const x = e as { status: number; stdout: string; stderr: string }
      return { code: x.status, out: x.stdout + x.stderr }
    }
  }

  test('exit 1 with file:line and the rule on a finding, 0 on green, 0 with --report, 64 with no path, a missing path or no file', () => {
    const red = cli('tokens', 'red/unknown-var.css')
    expect(red.code).toBe(1)
    expect(red.out).toContain('red/unknown-var.css:3: unknown-var: --acme-missing')
    expect(red.out).toContain('has a fallback')
    expect(cli('tokens', 'green/colours.css').code).toBe(0)
    const rep = cli('tokens', '--report', 'red')
    expect(rep.code).toBe(0)
    expect(rep.out).toMatch(/unknown-var\s+raw-colour\s+allowed\s+file/)
    expect(cli('tokens').code).toBe(64)
    expect(cli('tokens', 'nope.css').code).toBe(64)
    expect(cli('tokens', mkdtempSync(join(tmpdir(), 'tk-empty-'))).code).toBe(64)
  })

  test('--json has the counts and `scanned`', () => {
    const j = JSON.parse(cli('tokens', '--report', '--json', 'red/unknown-var.css').out)
    expect(j.counts.rules['unknown-var']).toBe(2)
    expect(j.counts.files['red/unknown-var.css']['unknown-var']).toBe(2)
    expect(j.scanned).toBe(1)
  })
})
