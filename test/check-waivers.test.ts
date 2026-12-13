// D-195, forspring-ui-check waivers, with no browser: each entry of a repo's .forspring-ui-allow.json is a named audit waiver, a
// named check entry or legacy; a legacy one gets its gaps and a proposal with "<fill>" where a person decides; --review is the
// weekly review as markdown. Read-only: nothing is written.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, describe, expect, test, vi } from 'vitest'
import { readDir, review, waiversMain } from '../src/check/waivers.ts'

const fixtures = join(import.meta.dirname, 'fixtures/waivers')
const today = new Date('2026-12-11T10:00:00Z')
const tmp = mkdtempSync(join(tmpdir(), 'check-waivers-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))
afterEach(() => vi.restoreAllMocks())

function run(...argv: string[]): { code: number; out: string; err: string } {
  const out: string[] = []
  const err: string[] = []
  vi.spyOn(console, 'log').mockImplementation((s: string) => void out.push(s))
  vi.spyOn(console, 'error').mockImplementation((s: string) => void err.push(s))
  const code = waiversMain(argv, today)
  return { code, out: out.join('\n'), err: err.join('\n') }
}

describe('classify', () => {
  const legacy = readDir(fixtures).report.entries
  const named = readDir(join(fixtures, 'named')).report.entries

  test('named entries are complete: an audit waiver (page) and a check entry (file)', () => {
    expect(named.map((e) => [e.kind, e.gaps, e.proposal])).toEqual([
      ['named audit waiver', [], []],
      ['named audit waiver', [], []],
      ['named check entry', [], []],
      ['named check entry', [], []],
    ])
  })

  test('legacy entries are listed with their gaps; entries with a tick and without are both there', () => {
    expect(legacy.every((e) => e.kind === 'legacy')).toBe(true)
    expect(legacy[0]!.gaps).toEqual(['no owner', 'no tick', 'no expiry'])
    expect(legacy[1]!.gaps).toEqual(['no owner', 'no expiry']) // has a tick: its reader accepts it today
    expect(legacy[4]!.gaps).toContain('no tick')
    expect(legacy[6]!.gaps).toEqual(['unknown rule frobnicate'])
    expect(legacy[8]!.gaps).toEqual(['refused reason ("by design")', 'no tick', 'no expiry'])
  })

  test('a proposal keeps the entry’s fields and fills each missing one with "<fill>"', () => {
    expect(legacy[0]!.proposal).toEqual([
      {
        file: 'src/styles/orbit.css',
        rule: 'important',
        reason: 'the vendor widget sets its own inline sizes',
        owner: '<fill>',
        tick: '<fill>',
        expiry: '<fill>',
      },
    ])
    expect(legacy[2]!.proposal[0]).toMatchObject({ selector: '.tile-grid .card', tick: 'ob13' })
    expect(legacy[8]!.proposal[0]).toMatchObject({
      page: '/demo/members',
      selector: 'main > button.dot',
      owner: 'mira',
      tick: '<fill>',
    })
  })

  test('an entry with no file and no page gets both shapes and a person decides', () => {
    expect(legacy[7]!.gaps[0]).toBe('no file or page')
    expect(legacy[7]!.proposal).toEqual([
      expect.objectContaining({ file: '<fill>', rule: 'card-flat' }),
      expect.objectContaining({ page: '<fill>', selector: '<fill>', rule: 'card-flat' }),
    ])
    expect(legacy[7]!.decision).toBe(
      'a person decides: a file entry for forspring-ui-check or a page entry for ui-audit',
    )
  })

  test('a missing file is "no file", not an error', () => {
    expect(readDir(tmp).report).toMatchObject({ missing: true, entries: [] })
    const r = run(tmp)
    expect(r.code).toBe(0)
    expect(r.out).toContain('no file')
  })
})

describe('the command', () => {
  test('prints one proposal per legacy entry and exits 1', () => {
    const r = run(fixtures)
    expect(r.code).toBe(1)
    expect(r.out.match(/^ {6}proposal(, file entry)?:/gm)).toHaveLength(9) // 8 single-shape + the file half of the pair
    expect(r.out).toContain('proposal, page entry:')
    expect(r.out).toContain('a person decides')
    expect(r.out).toContain('waivers: 9 entries incomplete')
  })

  test('exits 0 when every entry is complete', () => {
    const dir = join(tmp, 'ok')
    mkdirSync(dir)
    writeFileSync(join(dir, '.forspring-ui-allow.json'), JSON.stringify([]))
    expect(run(dir).code).toBe(0)
    expect(run(dir).out).toMatch(/: 0 entries[^\n]*\nwaivers: every entry is complete$/)
  })

  test('named entries alone: exit 0', () => {
    expect(run(join(fixtures, 'named')).code).toBe(0)
  })

  test('--json: { dirs: [{ dir, entries: [{ index, kind, gaps, proposal }] }] }', () => {
    const r = run('--json', join(fixtures, 'named'), fixtures)
    const j = JSON.parse(r.out) as { dirs: { dir: string; entries: Record<string, unknown>[] }[] }
    expect(r.code).toBe(1)
    expect(j.dirs.map((d) => d.dir)).toEqual([join(fixtures, 'named'), fixtures])
    expect(Object.keys(j.dirs[1]!.entries[0]!)).toEqual(['index', 'kind', 'gaps', 'proposal'])
  })

  test('it never writes: the fixture is the same after a run', () => {
    const before = readFileSync(join(fixtures, '.forspring-ui-allow.json'), 'utf8')
    run(fixtures)
    run('--review', fixtures)
    expect(readFileSync(join(fixtures, '.forspring-ui-allow.json'), 'utf8')).toBe(before)
  })

  test.each([['--nope'], ['--json', '--review'], [join(tmp, 'absent')]])(
    'usage error (64): %s',
    (...argv) => {
      expect(run(...argv).code).toBe(64)
    },
  )
})

describe('--review', () => {
  const git = (dir: string, ...a: string[]) =>
    execFileSync('git', [
      '-C',
      dir,
      '-c',
      'user.name=Ada Quill',
      '-c',
      'user.email=ada@example.test',
      ...a,
    ])

  test('counts, expiries, refused phrases, basics-rule waivers, and a rule waived twice is a kit bug candidate', () => {
    const md = review([fixtures, join(fixtures, 'named')], today)
    expect(md).toContain('# Waivers review, 2026-12-11')
    expect(md).toContain('Entries 9: named audit 0, named check 0, legacy 9, incomplete 9.')
    expect(md).toContain('Entries 4: named audit 2, named check 2, legacy 0, incomplete 0.')
    expect(md).toContain('- expired 2026-12-01: raw-colour src/styles/lantern.css')
    expect(md).toContain('- expires 2026-12-14: control-gap /demo/billing')
    expect(md).not.toContain('2027-03-01')
    expect(md).toContain('- "by design": hit-area /demo/members main > button.dot')
    // hit-area is waived in both dirs: flagged on both lines
    expect(md.match(/kit bug candidate \(D-166 case\)/g)).toHaveLength(2)
    expect(md).not.toMatch(/control-gap[^\n]*kit bug candidate/) // control-gap is not a basics rule
  })

  test('exits 0 always, even for a bad file or a missing one', () => {
    const bad = join(tmp, 'bad')
    mkdirSync(bad)
    writeFileSync(join(bad, '.forspring-ui-allow.json'), '{ nope')
    const r = run('--review', bad, join(tmp, 'ok'), fixtures)
    expect(r.code).toBe(0)
    expect(r.out).toContain('not JSON')
  })

  test('in a git repo: the entries added in the last 7 days with their commit author', () => {
    const repo = join(tmp, 'repo')
    mkdirSync(repo)
    const file = join(repo, '.forspring-ui-allow.json')
    const first = {
      rule: 'hit-area',
      page: '/a',
      selector: 'b',
      reason: 'a reason of more than twenty characters',
      owner: 'mira',
      tick: 't1',
      expiry: '2027-06-01',
    }
    git(repo, 'init', '-q')
    writeFileSync(file, JSON.stringify([first]))
    git(repo, 'add', '.')
    git(repo, 'commit', '-q', '-m', 'one')
    writeFileSync(file, JSON.stringify([first, { ...first, rule: 'measure', page: '/c' }], null, 2))
    git(repo, 'commit', '-q', '-am', 'two')
    const md = review([repo], new Date())
    const added = md.split('### Added in the last 7 days')[1]!
    expect(added).toContain('by Ada Quill: hit-area /a b')
    expect(added).toContain('by Ada Quill: measure /c b')
    expect(added.match(/by Ada Quill/g)).toHaveLength(2) // the second commit adds one, not both
  })

  test('outside a git repo the section says so', () => {
    const dir = join(tmp, 'plain')
    mkdirSync(dir)
    process.env.GIT_CEILING_DIRECTORIES = tmp
    writeFileSync(join(dir, '.forspring-ui-allow.json'), '[]')
    try {
      expect(review([dir], today)).toContain('- not a git repo')
    } finally {
      delete process.env.GIT_CEILING_DIRECTORIES
    }
  })
})
