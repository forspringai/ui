// D-157, the audit's policy, with no browser: a basics finding is an error by default and fails the run; a waiver in the repo's
// .forspring-ui-allow.json with a real reason turns that one finding into a waived one and the run passes; the run refuses a
// short or stock reason, a waiver with no owner or no tick, and an option that drops a basics rule; a waiver that matches
// nothing is stale; one headline counts errors, warnings, for review and waived, and says "0 findings" only when all are 0.
// The report lists every finding, waived ones greyed with their reason. The same run through Chromium is in test/audit-run-browser.test.ts.

import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterAll, describe, expect, test } from 'vitest'
import { redlineReport } from '../src/audit/alignment.ts'
import { parseArgs, USAGE } from '../src/audit/args.ts'
import {
  basicsFindings,
  formatText,
  SITE_MARKETING_MEASURES,
  SITE_MEASURES,
} from '../src/audit/audit.ts'
import type { BasicsFinding } from '../src/audit/basics-measures.ts'
import { conclude, headline, readWaivers, SITE_PROFILE_RULES } from '../src/audit/policy.ts'
import type { Finding, PageResult, Waiver } from '../src/audit/types.ts'
import { readAllow } from '../src/check/org-lists.ts'

const root = join(import.meta.dirname, '..')
const dir = mkdtempSync(join(tmpdir(), 'audit-policy-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const URL_ = 'http://127.0.0.1:4319/dist/demo/pages/tasks.en.html'
const basic = (over: Partial<BasicsFinding> = {}): BasicsFinding => ({
  rule: 'hit-area',
  selector: 'main > button.mine',
  message: 'hit area 32 x 32 px',
  expected: 'at least 44 x 44 px',
  note: 'a tap needs room',
  rect: { x: 0, y: 0, width: 32, height: 32 },
  ...over,
})
const page = (findings: Finding[], url = URL_): PageResult => ({
  url,
  width: 380,
  theme: 'light',
  findings,
})
const waiver = (over: Partial<Waiver> = {}): Waiver => ({
  rule: 'hit-area',
  page: URL_,
  selector: 'main > button.mine',
  reason: 'the dot is a decoration; its row is the control and is 48 px tall',
  owner: 'kit-team',
  tick: 'kw133',
  ...over,
})
const allowFile = (name: string, entries: unknown[]) => {
  const p = join(dir, name)
  writeFileSync(p, JSON.stringify(entries))
  return p
}
const parse = (...argv: string[]) => parseArgs(argv, ['forspring'], {}, dir)

describe('a basics finding is an error by default', () => {
  test("an author's element, a platform part and a measure's own error are all errors; kit-class stays review", () => {
    const out = basicsFindings([
      basic(),
      basic({ platform: true, selector: 'header.bar > button' }),
      basic({ rule: 'bar-overlap', error: true }),
      basic({ rule: 'kit-class', advisory: true }),
    ])
    expect(out.map((f) => f.severity)).toEqual(['error', 'error', 'error', 'review'])
  })

  test('so the run fails (exit 1): ok is false and the headline counts the error', () => {
    const r = conclude([page(basicsFindings([basic()]))])
    expect(r.ok).toBe(false)
    expect(r.headline).toBe('errors 1, warnings 0, for review 0, waived 0')
    expect(formatText(r)).toContain('failed: see the errors above')
  })

  test('--basics-error is still accepted and changes nothing', () => {
    expect(parse('--basics-error', 'http://127.0.0.1:1/')).toMatchObject({ opts: {} })
  })
})

describe('waivers', () => {
  test('a waiver with a real reason waives that one finding: listed with its reason, counted as waived, the run passes (exit 0)', () => {
    const other = basicsFindings([basic({ selector: 'main > button.other' })])[0]!
    const r = conclude(
      [page([...basicsFindings([basic()]), { ...other, severity: 'warning' }])],
      [waiver()],
    )
    expect(r.ok).toBe(true)
    expect(r.counts).toEqual({ errors: 0, warnings: 1, review: 0, waived: 1 })
    expect(r.headline).toBe('errors 0, warnings 1, for review 0, waived 1')
    const waived = r.pages[0]!.findings.find((f) => f.waived)!
    expect(waived).toMatchObject({
      selector: 'main > button.mine',
      severity: 'error',
      waived: { reason: waiver().reason, owner: 'kit-team', tick: 'kw133' },
    })
    expect(r.waivers.applied).toEqual([{ ...waiver(), matched: 1 }])
    const text = formatText(r)
    expect(text).toContain(`waived  hit-area ${URL_} main > button.mine: ${waiver().reason}`)
    expect(text).toContain('[was error; waived:')
    expect(text).toContain('ok: no errors')
  })

  test("a waiver's page may be the URL's path; the selector's spaces do not count", () => {
    const r = conclude(
      [page(basicsFindings([basic()]))],
      [waiver({ page: '/dist/demo/pages/tasks.en.html', selector: 'main  >  button.mine' })],
    )
    expect(r.counts.waived).toBe(1)
    expect(r.ok).toBe(true)
  })

  test('a waiver covers its own rule, page and selector only', () => {
    const r = conclude(
      [page(basicsFindings([basic()]), 'http://127.0.0.1:4319/other.html')],
      [waiver()],
    )
    expect(r.ok).toBe(false)
    expect(r.counts.waived).toBe(0)
  })

  test('a waiver that matches nothing is stale: a warning line, listed in the JSON', () => {
    const r = conclude([page([])], [waiver({ selector: 'main > button.gone' })])
    expect(r.waivers.stale).toEqual([waiver({ selector: 'main > button.gone' })])
    expect(r.waivers.applied).toEqual([])
    expect(formatText(r)).toMatch(
      /^warning stale waiver hit-area \S+ main > button\.gone \(owner kit-team, tick kw133\): it matched nothing in this run; remove it$/m,
    )
  })

  test('the run reads the waivers from the allow file, and uses them', () => {
    const p = allowFile('good.json', [
      waiver(),
      { file: 'src/x.css', rule: 'restyle', reason: 'an org-lists or overrides entry', tick: 't' },
    ])
    const parsed = parse('http://127.0.0.1:1/', '--allow', p)
    expect(parsed).toMatchObject({ opts: { waivers: [waiver()] } })
    // the default file is .forspring-ui-allow.json where the run starts
    writeFileSync(join(dir, '.forspring-ui-allow.json'), JSON.stringify([waiver()]))
    expect(parse('http://127.0.0.1:1/')).toMatchObject({ opts: { waivers: [waiver()] } })
    rmSync(join(dir, '.forspring-ui-allow.json'))
  })

  test.each([
    ['a 10-character reason', { reason: 'tap is ok.' }, /a reason of 20 characters or more/],
    ["'by design'", { reason: 'by design' }, /a reason of 20 characters or more/],
    [
      "a long reason saying 'by design'",
      { reason: 'The button is this size By Design, says the brief' },
      /"by design" is not a reason/,
    ],
    [
      "a long reason saying 'kit noise'",
      { reason: 'this is kit noise from the bar markup' },
      /"kit noise" is not a reason/,
    ],
    [
      "a long reason saying 'false alarm'",
      { reason: 'a false alarm on the decorative dot' },
      /"false alarm" is not a reason/,
    ],
    ['no tick', { tick: undefined }, /no tick/],
    ['an empty tick', { tick: ' ' }, /no tick/],
    ['no owner', { owner: undefined }, /no owner/],
  ])('the run refuses a waiver with %s (exit 2)', (_name, over, why) => {
    const p = allowFile('bad.json', [{ ...waiver(), ...over }])
    expect(readWaivers(p).problems).toEqual([expect.stringMatching(why)])
    const parsed = parse('http://127.0.0.1:1/', '--allow', p)
    expect(parsed).toMatchObject({ exit: 2, refusal: { reason: 'invalid_waiver' } })
    expect('refusal' in parsed && parsed.refusal.note).toMatch(why)
  })

  test('the bin refuses a bad waiver with exit 2 before it opens a browser', async () => {
    const p = allowFile('bin.json', [{ ...waiver(), reason: 'by design' }])
    const out = await promisify(execFile)(process.execPath, [
      join(root, 'dist/audit/cli.js'),
      'http://127.0.0.1:1/',
      '--allow',
      p,
    ]).then(
      () => ({ code: 0, stdout: '' }),
      (e: { code: number; stdout: string }) => e,
    )
    expect(out.code).toBe(2)
    expect(JSON.parse(out.stdout)).toMatchObject({ ok: false, reason: 'invalid_waiver' })
  })

  test("forspring-ui-check's readers leave the audit's waivers alone", () => {
    const p = allowFile('shared.json', [
      waiver(),
      { file: 'src/a.ts', rule: 'control', reason: 'moves to orgList()', tick: 't1' },
    ])
    expect(readAllow(p)).toMatchObject({ entries: [{ rule: 'control' }], problems: [] })
    expect(readWaivers(p)).toEqual({ waivers: [waiver()], problems: [] })
  })
})

describe('waiver expiry (D-194)', () => {
  const today = new Date('2026-12-11T10:00:00Z')

  test('no expiry: the waiver applies and a warning line asks for one', () => {
    const r = conclude([page(basicsFindings([basic()]))], [waiver()], today)
    expect(r.ok).toBe(true)
    expect(r.waivers.expired).toEqual([])
    expect(formatText(r)).toContain(
      `waiver without expiry: hit-area ${URL_} main > button.mine: add one (D-194)`,
    )
  })

  test('a future expiry (or today) applies, with no warning', () => {
    for (const expiry of ['2027-03-01', '2026-12-11']) {
      const r = conclude([page(basicsFindings([basic()]))], [waiver({ expiry })], today)
      expect(r.ok).toBe(true)
      expect(r.counts.waived).toBe(1)
      expect(r.pages[0]!.findings[0]!.waived).toMatchObject({ expiry })
      expect(formatText(r)).not.toContain('without expiry')
      expect(formatText(r)).not.toContain('expired waiver')
    }
  })

  test('a past expiry does not apply: the finding counts again, the run fails, the line says how to go on', () => {
    const w = waiver({ expiry: '2026-12-10' })
    const r = conclude([page(basicsFindings([basic()]))], [w], today)
    expect(r.ok).toBe(false)
    expect(r.counts).toEqual({ errors: 1, warnings: 0, review: 0, waived: 0 })
    expect(r.waivers.applied).toEqual([])
    expect(r.waivers.expired).toEqual([w])
    expect(formatText(r)).toContain(
      `expired waiver hit-area ${URL_} main > button.mine (owner kit-team, tick kw133): fix the cause or ask lead-brand to renew it`,
    )
  })

  test('the date is read from the allow file; a bad one is refused', () => {
    const good = allowFile('expiry.json', [waiver({ expiry: '2027-01-31' })])
    expect(readWaivers(good).waivers).toEqual([waiver({ expiry: '2027-01-31' })])
    for (const expiry of ['31/01/2027', '2027-1-31', '2027-02-30', 'soon', 20270131]) {
      const p = allowFile('bad-expiry.json', [{ ...waiver(), expiry }])
      expect(readWaivers(p).problems).toEqual([expect.stringMatching(/expiry must be YYYY-MM-DD/)])
      expect(parse('http://127.0.0.1:1/', '--allow', p)).toMatchObject({
        exit: 2,
        refusal: { reason: 'invalid_waiver' },
      })
    }
  })
})

describe('no option drops a basics rule', () => {
  test.each([
    ['--skip', 'hit-area'],
    ['--rules', 'contrast,measure'],
    ['--exclude=one-sided-border'],
    ['--ignore', 'kit-class'],
  ])('%s naming a basics rule is refused (exit 2)', (...argv) => {
    expect(parse('http://127.0.0.1:1/', ...argv)).toMatchObject({
      exit: 2,
      refusal: { reason: 'basics_rule_kept' },
    })
  })

  test('--skip of another rule is still no option (usage, exit 64)', () => {
    expect(parse('http://127.0.0.1:1/', '--skip', 'contrast')).toMatchObject({ exit: 64 })
  })
})

describe('the headline', () => {
  test('"0 findings" only when all four are 0', () => {
    expect(headline({ errors: 0, warnings: 0, review: 0, waived: 0 })).toBe('0 findings')
    for (const k of ['errors', 'warnings', 'review', 'waived'] as const) {
      const t = { errors: 0, warnings: 0, review: 0, waived: 0, [k]: 1 }
      expect(headline(t)).not.toContain('0 findings')
      expect(headline(t)).toMatch(/^errors \d, warnings \d, for review \d, waived \d$/)
    }
  })

  test('the counts match the findings: every rule family, every severity', () => {
    const f = (rule: Finding['rule'], severity: Finding['severity'], selector = 'p'): Finding => ({
      rule,
      severity,
      selector,
      value: 'v',
      expected: 'e',
      note: '',
    })
    const r = conclude(
      [
        page([
          f('alignment-shared-edge', 'error'),
          f('alignment-even-gaps', 'review'),
          f('contrast', 'error'),
          f('palette', 'warning'),
          ...basicsFindings([basic(), basic({ rule: 'kit-class', advisory: true })]),
        ]),
        page([f('spacing', 'warning')], 'http://127.0.0.1:4319/b.html'),
      ],
      [waiver()],
    )
    expect(r.counts).toEqual({ errors: 2, warnings: 2, review: 2, waived: 1 })
    expect(r.headline).toBe('errors 2, warnings 2, for review 2, waived 1')
    expect(formatText(r)).toContain('\nerrors 2, warnings 2, for review 2, waived 1\n')
    expect(conclude([page([])]).headline).toBe('0 findings')
  })
})

describe('the report lists every finding', () => {
  test('alignment, basics and kit rules, with the headline; a waived finding greyed with its reason', () => {
    const r = conclude(
      [
        page([
          {
            rule: 'alignment-shared-edge',
            severity: 'error',
            selector: 'main > p.off',
            value: 'off by 3 px',
            expected: 'one edge',
            note: '',
          },
          {
            rule: 'contrast',
            severity: 'error',
            selector: 'p.faint',
            value: '3.1:1',
            expected: '4.5:1',
            note: '',
          },
          ...basicsFindings([basic(), basic({ rule: 'measure', selector: 'main > p.long' })]),
        ]),
      ],
      [waiver(), waiver({ selector: 'main > button.gone' })],
    )
    const { html } = redlineReport([], '2026-12-11 10:00 UTC', [], r)
    expect(html).toContain('<p class="headline">errors 3, warnings 0, for review 0, waived 1</p>')
    for (const rule of ['alignment-shared-edge', 'contrast', 'measure', 'hit-area'])
      expect(html).toContain(`<td>${rule}</td>`)
    expect(html).toMatch(
      /<tr class="waived"><td>waived \(was error\)<\/td><td>hit-area<\/td>.*waived: the dot is a decoration; its row is the control and is 48 px tall \(owner kit-team, tick kw133\)/,
    )
    expect(html).toContain('Stale (a warning): hit-area')
    expect(html).not.toContain('0 findings')
  })
})

// ui-audit --help lists the site profile's rules from one list; audit.ts runs its measures from two arrays. No browser: the
// arrays are values, so no source text is read.
describe('--profile site help (SITE_PROFILE_RULES)', () => {
  const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
  const listed = (how: 'measure' | 'marketing' | 'page') =>
    SITE_PROFILE_RULES.filter((r) => r.how === how).map((r) => r.rule)

  test('--help names every site-profile rule with its help line', () => {
    expect(SITE_PROFILE_RULES.length).toBeGreaterThan(0)
    for (const { rule, help } of SITE_PROFILE_RULES)
      expect(USAGE, rule).toContain(`${rule}: ${help}`)
  })

  test('the measures audit.ts gates on the site profile are exactly the listed ones, in order', () => {
    expect(SITE_MEASURES.map((f) => kebab(f.name))).toEqual(listed('measure'))
    expect(SITE_MARKETING_MEASURES.map((f) => kebab(f.name))).toEqual(listed('marketing'))
  })

  test('a rule is listed once', () => {
    const names = SITE_PROFILE_RULES.map((r) => r.rule)
    expect(new Set(names).size).toBe(names.length)
  })
})
