// forspring-ui-before-done run, end to end in Chromium (D-190, D-191, D-193, tick bd-block). Each case makes a temp git repo
// holding a copy of test/fixtures/before-done/red or green as dist/, runs the built bin as a child process with the Stop hook's
// JSON on stdin, and reads its stderr, exit code and log line. Run on its own: pnpm exec vitest run test/before-done-browser.test.ts
//
// How the page gets its CSS: the page list file has pages ['/'] and no start, so the bin serves the repo's dist/ itself (a static
// server whose root IS dist/). The fixtures therefore link /tokens.css, /fonts.css and /components.css, and the test copies the
// kit's built files and fonts/ into that dist/ (fonts.css points at ../fonts/, which from /fonts.css is /fonts/).
import { execFile, execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const bin = join(root, 'dist/check/before-done.js')
const fixtures = join(root, 'test/fixtures/before-done')

const repos: string[] = []
afterAll(() => {
  for (const r of repos) rmSync(r, { recursive: true, force: true })
})

/** A temp git repo with fixture `page` as dist/, the page list file and a pending file. */
function makeRepo(page: 'red' | 'green', check: Record<string, unknown> = {}): string {
  const repo = mkdtempSync(join(tmpdir(), 'before-done-browser-'))
  repos.push(repo)
  execFileSync('git', ['init', '-q', repo])
  const dist = join(repo, 'dist')
  mkdirSync(dist)
  cpSync(join(fixtures, page, 'index.html'), join(dist, 'index.html'))
  for (const f of ['tokens.css', 'fonts.css', 'components.css'])
    cpSync(join(root, 'dist', f), join(dist, f))
  cpSync(join(root, 'fonts'), join(dist, 'fonts'), { recursive: true })
  writeFileSync(join(repo, '.forspring-ui-check.json'), JSON.stringify({ pages: ['/'], ...check }))
  writeFileSync(join(repo, '.forspring-ui-check.pending'), 'src/page.html\n')
  return repo
}

type Result = { code: number; stderr: string }
const stop = (repo: string, over: Record<string, unknown> = {}) =>
  new Promise<Result>((resolve) => {
    const child = execFile(
      process.execPath,
      [bin, 'run'],
      { cwd: repo, env: { ...process.env, UI_CHECK_REFUSE_HOSTS: 'no-such-host' } },
      (e, _out, stderr) => resolve({ code: e ? ((e as { code?: number }).code ?? 1) : 0, stderr }),
    )
    child.stdin?.end(
      JSON.stringify({ cwd: repo, session_id: 's1', stop_hook_active: false, ...over }),
    )
  })

const logLines = (repo: string) =>
  readFileSync(join(repo, '.git', 'forspring-ui-check.log'), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as Record<string, unknown>)

/** A local date as YYYY-MM-DD, `days` from today (the bin compares observeUntil with the local date). */
const localDay = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const T = 120_000

describe('before-done run in Chromium', () => {
  test(
    'red, observe mode until tomorrow: exit 0, the report and the observe line on stderr, logged as observe',
    async () => {
      const until = localDay(1)
      const repo = makeRepo('red', { observeUntil: until })
      const r = await stop(repo)
      expect(r.code).toBe(0)
      expect(r.stderr).toContain('card-flat')
      expect(r.stderr).toContain('observe mode')
      const lines = r.stderr.trim().split('\n')
      expect(lines.at(-1)).toMatch(
        new RegExp(
          `^before-done: observe mode until ${until}; from \\d{4}-\\d{2}-\\d{2} this blocks$`,
        ),
      )
      expect(logLines(repo)).toMatchObject([
        { mode: 'observe', blocked: false, outcome: 'findings' },
      ])
    },
    T,
  )

  test(
    'red, no observeUntil: exit 2, "before-done: N errors" first, logged blocked true, the files stay noted',
    async () => {
      const repo = makeRepo('red')
      const r = await stop(repo)
      expect(r.code).toBe(2)
      expect(r.stderr.split('\n')[0]).toMatch(/^before-done: [1-9]\d* errors?,/)
      expect(r.stderr).toContain('card-flat')
      expect(r.stderr).not.toContain('observe mode')
      expect(logLines(repo)).toMatchObject([
        { mode: 'block', blocked: true, outcome: 'findings', retry: 0 },
      ])
      expect(readFileSync(join(repo, '.forspring-ui-check.pending'), 'utf8')).toBe(
        'src/page.html\n',
      )
    },
    T,
  )

  test(
    'observeUntil yesterday blocks',
    async () => {
      const repo = makeRepo('red', { observeUntil: localDay(-1) })
      expect((await stop(repo)).code).toBe(2)
    },
    T,
  )

  test(
    'red twice with stop_hook_active true: the second stderr says "second block"; a Stop that is not a retry starts again',
    async () => {
      const repo = makeRepo('red')
      const first = await stop(repo, { stop_hook_active: true })
      expect(first.code).toBe(2)
      expect(first.stderr).not.toContain('second block')
      const second = await stop(repo, { stop_hook_active: true })
      expect(second.code).toBe(2)
      expect(second.stderr).toContain('second block: fix or waive, do not retry unchanged')
      expect(logLines(repo).map((l) => l.retry)).toEqual([0, 1])
      const state = JSON.parse(readFileSync(join(repo, '.git', 'forspring-ui-check.state'), 'utf8'))
      expect(state.s1).toMatchObject({ blocks: 2 })
      // stop_hook_active false: a new turn, the counts start again.
      const fresh = await stop(repo)
      expect(fresh.stderr).not.toContain('second block')
      expect(logLines(repo).at(-1)?.retry).toBe(0)
    },
    3 * T,
  )

  test(
    'green: exit 0, one line "0 findings", .pending emptied',
    async () => {
      const repo = makeRepo('green')
      const r = await stop(repo)
      expect(r.code).toBe(0)
      const lines = r.stderr.trim().split('\n')
      expect(lines).toHaveLength(1)
      expect(lines[0]).toContain('0 findings')
      expect(readFileSync(join(repo, '.forspring-ui-check.pending'), 'utf8')).toBe('')
      expect(logLines(repo)).toMatchObject([{ mode: 'block', blocked: false, outcome: 'clean' }])
    },
    T,
  )

  test(
    'red plus a correct waiver: exit 0 and a "waived" line',
    async () => {
      const repo = makeRepo('red')
      // The report prints a paste-ready entry for the first error: take rule, page and selector from it.
      const first = await stop(repo)
      const entry = first.stderr.split('\n').find((l) => l.includes('"reason":"<fill>"'))
      expect(entry).toBeDefined()
      const found = JSON.parse(entry?.slice(entry.indexOf('{')) ?? '{}') as {
        rule: string
        page: string
        selector: string
      }
      expect(found.rule).toBe('card-flat')
      // One waiver per distinct finding: the page has one card, so one entry covers it.
      writeFileSync(
        join(repo, '.forspring-ui-allow.json'),
        JSON.stringify([
          {
            ...found,
            reason: 'the shadow is a fixture for this test, the rule reads it correctly',
            owner: 'lead-brand',
            tick: 'bd-block',
            expiry: localDay(30),
          },
        ]),
      )
      const r = await stop(repo)
      expect(r.stderr).toMatch(/^waived card-flat \/ /m)
      expect(r.code).toBe(0)
    },
    2 * T,
  )

  test(
    'a waiver with the reason "false alarm": exit 2, invalid_waiver passed on',
    async () => {
      const repo = makeRepo('red')
      writeFileSync(
        join(repo, '.forspring-ui-allow.json'),
        JSON.stringify([
          {
            rule: 'card-flat',
            page: '/',
            selector: 'section#shadow',
            reason: 'false alarm',
            owner: 'lead-brand',
            tick: 'bd-block',
            expiry: localDay(30),
          },
        ]),
      )
      const r = await stop(repo)
      expect(r.code).toBe(2)
      expect(r.stderr).toContain('invalid_waiver')
      expect(logLines(repo)).toMatchObject([{ outcome: 'invalid-input', blocked: true }])
    },
    T,
  )

  test(
    'a page list file with allowSpacing: exit 2 naming it',
    async () => {
      const repo = makeRepo('green', { allowSpacing: '2,6' })
      const r = await stop(repo)
      expect(r.code).toBe(2)
      expect(r.stderr).toContain('allowSpacing')
    },
    T,
  )
})
