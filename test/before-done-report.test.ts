// forspring-ui-before-done, tick bd-observe: the report (pure), the budget logic (injected clock and spawner) and the log line.
// No browser: the spawner is a parameter.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import type { AuditResult } from '../src/audit/types.js'
import {
  auditArgs,
  blocksIn,
  type Outcome,
  runChild,
  runPages,
  type Spawner,
  spawnerFor,
} from '../src/check/before-done.js'
import { type CheckConfig, readCheckConfig } from '../src/check/before-done-config.js'
import { formatReport } from '../src/check/before-done-report.js'
import { readDir } from '../src/check/waivers.js'

const root = join(import.meta.dirname, '..')
const fx = (n: string) =>
  JSON.parse(readFileSync(join(root, 'test/fixtures/before-done', n), 'utf8')) as AuditResult
const errors = fx('audit-result-errors.json')
const clean = fx('audit-result-clean.json')

describe('formatReport', () => {
  test('clean run: one line', () => {
    const r = formatReport(
      [
        { path: '/', result: clean },
        { path: '/priser', result: clean },
      ],
      { seconds: 41.2 },
    )
    expect(r.lines).toEqual(['before-done: 0 findings on /, /priser (41 s)'])
    expect(r.summary.clean).toBe(true)
  })

  test('findings for review: not "0 findings" (D-157)', () => {
    const review: AuditResult = {
      ...clean,
      counts: { errors: 0, warnings: 0, review: 2, waived: 0 },
      headline: 'errors 0, warnings 0, for review 2, waived 0',
    }
    const { lines, summary } = formatReport([{ path: '/', result: review }], { seconds: 5 })
    expect(lines.join('\n')).not.toContain('0 findings')
    expect(lines[0]).toContain('for review 2')
    expect(summary.review).toBe(2)
    expect(summary.clean).toBe(true)
  })

  test('the paste-ready waiver, filled in, passes the waivers validator', () => {
    const { lines } = formatReport([{ path: '/priser', result: errors }], { seconds: 3 })
    const tail = lines.at(-1) ?? ''
    const entry = JSON.parse(tail.slice(tail.indexOf('{"rule"'))) as Record<string, string>
    expect(entry.expiry).toBe('<fill: YYYY-MM-DD, at most 90 days ahead>')
    const dir = mkdtempSync(join(tmpdir(), 'bd-waiver-'))
    try {
      const filled = {
        ...entry,
        reason: 'the rule reads the placeholder text as body copy, which it is not',
        owner: 'lead-brand',
        tick: 'kw000',
        expiry: '2027-03-01',
      }
      writeFileSync(join(dir, '.forspring-ui-allow.json'), JSON.stringify([filled]))
      const r = readDir(dir).report.entries[0]
      expect(r?.gaps).toEqual([])
      expect(r?.kind).toBe('named audit waiver')
      // as printed, only the placeholders are gaps; the expiry is one of them
      writeFileSync(join(dir, '.forspring-ui-allow.json'), JSON.stringify([entry]))
      expect(readDir(dir).report.entries[0]?.gaps).toContain('expiry must be YYYY-MM-DD')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('3 errors and 25 applied waivers: every error line stays', () => {
    const base = errors.pages[0]
    const mk = (i: number) => ({
      ...errors.pages[0]?.findings.find((f) => f.severity === 'error'),
      selector: `.e${i}`,
    })
    const waivers = Array.from({ length: 25 }, (_, i) => ({
      rule: 'palette',
      page: '/',
      selector: `.w${i}`,
      reason: 'r',
      owner: 'o',
      tick: 't',
    }))
    const result = {
      ...errors,
      counts: { errors: 3, warnings: 0, review: 0, waived: 25 },
      pages: [{ ...base, findings: [0, 1, 2].map(mk) }],
      waivers: { applied: waivers, stale: [] },
    } as unknown as AuditResult
    const { lines } = formatReport([{ path: '/', result }], { seconds: 1 })
    expect(lines.length).toBeLessThanOrEqual(20)
    expect(lines.filter((l) => l.startsWith('error  ')).length).toBe(3)
    expect(lines.some((l) => l.startsWith('... '))).toBe(false)
    expect(lines).toContain('waived 25 (see ui-audit --format text)')
  })

  test('errors: merged across widths, at most 20 lines, errors cut with a count', () => {
    const { lines, summary } = formatReport([{ path: '/', result: errors }], { seconds: 10 })
    expect(lines.length).toBe(20)
    expect(lines[0]).toBe(
      'before-done: 12 errors, 7 warnings (errors 15, warnings 7, for review 1, waived 1) on /',
    )
    // the width-380 repeat of contrast and text-min is merged, not listed
    expect(lines.filter((l) => l.startsWith('error  contrast')).length).toBe(1)
    expect(lines[1]).toBe('error  contrast  main > .c0 (+2)  v0: note 0')
    // an empty note falls back to expected
    expect(lines.some((l) => l === 'error  radius  main > .c3  v3: e3')).toBe(true)
    // all 12 errors fit: errors are the last thing cut
    expect(lines.filter((l) => l.startsWith('error  ')).length).toBe(12)
    expect(lines.filter((l) => l.startsWith('warn  ')).length).toBe(5)
    // what does not fit after the errors and warnings becomes a count line
    expect(lines.some((l) => /^\.\.\. \d+ more lines$/.test(l))).toBe(true)
    expect(lines.at(-1)).toBe(
      'Fix the source, then finish again. A false alarm is waived by a person (lead-brand), never by you: put this entry in your report: {"rule":"contrast","page":"/","selector":"main > .c0","reason":"<fill>","owner":"<fill>","tick":"<fill>","expiry":"<fill: YYYY-MM-DD, at most 90 days ahead>"}',
    )
    expect(summary.errors).toBe(15)
    expect(summary.rules.contrast).toBe(1)
    expect(summary.clean).toBe(false)
  })

  test('few errors: nothing is cut', () => {
    const small: AuditResult = {
      ...errors,
      pages: [{ ...errors.pages[2]! }],
      counts: { errors: 1, warnings: 0, review: 0, waived: 0 },
      headline: 'errors 1, warnings 0, for review 0, waived 0',
      waivers: { applied: [], stale: [] },
    }
    const { lines } = formatReport([{ path: '/priser', result: small }], { seconds: 3 })
    expect(lines).toEqual([
      'before-done: 1 error, 0 warnings (errors 1, warnings 0, for review 0, waived 0) on /priser',
      'error  contrast  main > .c0  v0: note 0',
      lines[2],
    ])
    expect(lines[2]).toContain('"page":"/priser"')
  })

  test('a line is cut to 200 characters', () => {
    const long: AuditResult = structuredClone(errors)
    long.pages = [
      {
        ...errors.pages[2]!,
        findings: [{ ...errors.pages[2]!.findings[0]!, note: 'x'.repeat(500) }],
      },
    ]
    const { lines } = formatReport([{ path: '/priser', result: long }], { seconds: 1 })
    expect(lines[1]?.length).toBe(200)
  })

  test('a cookie value never reaches a line', () => {
    const secret = 'sess=abcdef123456'
    const leaky: AuditResult = structuredClone(errors)
    leaky.pages[0]!.findings[0]!.note = `header Cookie: ${secret} echoed`
    leaky.pages[0]!.findings[0]!.selector = 'a[href="?t=abcdef123456"]'
    const { lines } = formatReport([{ path: '/', result: leaky }], { seconds: 1, cookie: secret })
    const all = lines.join('\n')
    expect(all).not.toContain('abcdef123456')
    expect(all).toContain('[redacted]')
  })
})

const config = (over: Partial<CheckConfig> = {}): CheckConfig => {
  const read = readCheckConfig(mkdtempSync(join(tmpdir(), 'bd-cfg-')))
  if (!('config' in read)) throw new Error(read.problem)
  return { ...read.config, ...over }
}
const urls = ['/', '/a', '/b', '/c'].map((p) => ({ path: p, url: `http://127.0.0.1:1${p}` }))
const ok = (r: AuditResult, code = r.ok ? 0 : 1) => ({
  code,
  stdout: JSON.stringify(r),
  timedOut: false,
})

describe('auditArgs', () => {
  test('passes the file options on', () => {
    const a = auditArgs(
      'http://x/',
      config({
        profile: 'site',
        cookieEnv: 'SESS',
        allowOrigins: ['http://a', 'http://b'],
        waitFor: '#root',
        budgetJs: '20kb',
        product: 'sitespring',
        marketing: true,
        richApp: true,
        allowStatus: [403, 503],
      }),
    )
    expect(a).toEqual([
      'http://x/',
      '--format',
      'json',
      '--profile',
      'site',
      '--cookie-env',
      'SESS',
      '--allow-origin',
      'http://a',
      '--allow-origin',
      'http://b',
      '--wait-for',
      '#root',
      '--budget-js',
      '20kb',
      '--product',
      'sitespring',
      '--marketing',
      '--rich-app',
      '--allow-status',
      '403,503',
    ])
  })
})

describe('the waivers file and the process group', () => {
  test("auditArgs points ui-audit at the repo root's waivers file", () => {
    expect(auditArgs('http://x/', config(), '/repo/r')).toContain(
      '/repo/r/.forspring-ui-allow.json',
    )
    const a = auditArgs('http://x/', config(), '/repo/r')
    expect(a[a.indexOf('--allow') + 1]).toBe('/repo/r/.forspring-ui-allow.json')
    expect(auditArgs('http://x/', config())).not.toContain('--allow')
  })

  test('runPages passes the root on to every page', async () => {
    const calls: string[][] = []
    await runPages(
      urls.slice(0, 2),
      config(),
      async (a) => (calls.push(a), ok(clean)),
      undefined,
      undefined,
      '/repo/r',
    )
    expect(calls.every((c) => c.includes('/repo/r/.forspring-ui-allow.json'))).toBe(true)
  })

  test('the child runs in the root given', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bd-cwd-'))
    try {
      const r = await runChild(process.execPath, ['-p', 'process.cwd()'], 10000, dir)
      expect(r.stdout.trim()).toBe(realpathSync(dir))
      expect(typeof spawnerFor(dir)).toBe('function')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('a timeout kills the whole group, grandchildren too', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bd-kill-'))
    const pidFile = join(dir, 'grandchild.pid')
    // the child starts a grandchild (a stand-in for Chromium) and both sleep
    const script = `const {spawn}=require('node:child_process');const g=spawn(process.execPath,['-e','setTimeout(()=>{},60000)'],{stdio:'ignore'});require('node:fs').writeFileSync(${JSON.stringify(pidFile)},String(g.pid));setTimeout(()=>{},60000)`
    try {
      const r = await runChild(process.execPath, ['-e', script], 1000)
      expect(r.timedOut).toBe(true)
      const pid = Number(readFileSync(pidFile, 'utf8'))
      expect(pid).toBeGreaterThan(0)
      expect(await diesWithin(pid, 3000)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

/**
 * True when the process is gone, or a zombie. In a container where nothing reaps orphans a killed grandchild stays a zombie,
 * and kill(pid, 0) still succeeds on it, so /proc/<pid>/stat state Z counts as dead (without /proc only the kill check is left).
 */
function isDead(pid: number): boolean {
  try {
    process.kill(pid, 0)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ESRCH') return true
  }
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
    // the state follows the last ")" (the command name may hold parentheses or spaces)
    return stat.slice(stat.lastIndexOf(')') + 2, stat.lastIndexOf(')') + 3) === 'Z'
  } catch {
    return false
  }
}

async function diesWithin(pid: number, ms: number): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (isDead(pid)) return true
    await new Promise((res) => setTimeout(res, 50))
  }
  return isDead(pid)
}

describe('runPages: the budget and the exit codes', () => {
  test('all pages clean', async () => {
    const calls: string[][] = []
    const spawner: Spawner = async (args) => (calls.push(args), ok(clean))
    const out = await runPages(urls, config(), spawner)
    expect(out.outcome).toBe('clean')
    expect(out.runs.map((r) => r.path)).toEqual(['/', '/a', '/b', '/c'])
    expect(calls.map((c) => c[0])).toEqual(urls.map((u) => u.url))
  })

  test('a finding is the findings outcome', async () => {
    const out = await runPages(urls.slice(0, 1), config(), async () => ok(errors))
    expect(out.outcome).toBe('findings')
  })

  test('no page starts after 90 s; the cut names what ran', async () => {
    let t = 0
    const spawner: Spawner = async () => {
      t += 50_000
      return ok(clean)
    }
    const out = await runPages(urls, config(), spawner, () => t)
    expect(out.outcome).toBe('skip-budget')
    expect(out.runs.map((r) => r.path)).toEqual(['/', '/a'])
    expect(out.messages).toEqual([
      'before-done: skipped, over 90 s (audited 2 of 4 pages: /, /a). Not a pass.',
    ])
  })

  test('a page gets 60 s, and less when the run is nearly out', async () => {
    let t = 0
    const limits: number[] = []
    const spawner: Spawner = async (_a, limit) => {
      limits.push(limit)
      t += 45_000
      return ok(clean)
    }
    await runPages(urls, config(), spawner, () => t)
    expect(limits).toEqual([60_000, 45_000])
  })

  test('a page that hits its 60 s is could-not-run, not a budget cut (D-231)', async () => {
    const spawner: Spawner = async () => ({ code: null, stdout: '', timedOut: true })
    const out = await runPages(urls.slice(0, 1), config(), spawner)
    expect(out.outcome).toBe('could-not-run')
    expect(out.runs).toEqual([])
    expect(out.messages).toEqual(['before-done: / did not finish in 60 s. This is not a pass.'])
    expect(blocksIn('block', out.outcome, false)).toBe(true)
  })

  test('a page killed because the 90 s are nearly used up is a budget cut', async () => {
    let t = 0
    const spawner: Spawner = async (_a, limit) => {
      t += limit === 60_000 ? 50_000 : limit
      return limit === 60_000 ? ok(clean) : { code: null, stdout: '', timedOut: true }
    }
    const out = await runPages(urls, config(), spawner, () => t)
    expect(out.outcome).toBe('skip-budget')
    expect(out.messages[0]).toContain('audited 1 of 4 pages')
  })

  test('exit 2 passes the note on (a refused waiver)', async () => {
    const stdout = JSON.stringify({ ok: false, reason: 'invalid_waiver', note: 'reason too short' })
    const out = await runPages(urls, config(), async () => ({ code: 2, stdout, timedOut: false }))
    expect(out.outcome).toBe('invalid-input')
    expect(out.messages[0]).toContain('invalid_waiver')
    expect(out.messages[0]).toContain('reason too short')
  })

  test('exit 5 says how to install Chromium', async () => {
    const out = await runPages(urls, config(), async () => ({
      code: 5,
      stdout: '',
      timedOut: false,
    }))
    expect(out.outcome).toBe('could-not-run')
    expect(out.messages[0]).toContain('pnpm exec playwright install chromium')
  })

  test.each([64, 3, 0])('exit %i with unusable output is could not run', async (code) => {
    const out = await runPages(urls, config(), async () => ({
      code,
      stdout: 'not json',
      timedOut: false,
    }))
    expect(out.outcome).toBe('could-not-run')
    expect(out.messages[0]).toContain('This is not a pass.')
  })
})

describe('blocksIn: which outcomes block in which mode (D-231)', () => {
  const all: Outcome[] = [
    'clean',
    'findings',
    'skip-budget',
    'could-not-run',
    'no-page',
    'invalid-input',
  ]
  test('observe never blocks an audit outcome', () => {
    for (const o of all) expect(blocksIn('observe', o, true)).toBe(false)
  })
  test('block: everything but clean blocks; skip-budget only with an error found', () => {
    expect(blocksIn('block', 'clean', false)).toBe(false)
    for (const o of ['findings', 'could-not-run', 'no-page', 'invalid-input'] as Outcome[])
      expect(blocksIn('block', o, false)).toBe(true)
    expect(blocksIn('block', 'skip-budget', false)).toBe(false)
    expect(blocksIn('block', 'skip-budget', true)).toBe(true)
  })
})

describe('the bin run: log line, pending, stderr', () => {
  test('a run that cannot get a browser still logs one parseable line and blocks (exit 2, no observeUntil)', () => {
    // A fake ui-audit is not injectable through the bin, so make the page unreachable instead: a repo with no dist.
    const bare = mkdtempSync(join(tmpdir(), 'bd-bare-'))
    execFileSync('git', ['init', '-q', bare])
    writeFileSync(join(bare, '.forspring-ui-check.pending'), 'src/a.css\n')
    // a port nothing serves, so a server on 4321 elsewhere on the box cannot change the outcome
    writeFileSync(join(bare, '.forspring-ui-check.json'), '{"base":"http://127.0.0.1:1"}')
    const log = join(bare, 'x.log')
    try {
      let code = 0
      try {
        execFileSync(process.execPath, [join(root, 'dist/check/before-done.js'), 'run'], {
          input: JSON.stringify({ cwd: bare, session_id: 's-1' }),
          env: { ...process.env, UI_CHECK_LOG: log, UI_CHECK_REFUSE_HOSTS: 'nowhere-xyz' },
          stdio: ['pipe', 'pipe', 'pipe'],
        })
      } catch (e) {
        code = (e as { status: number }).status
      }
      expect(code).toBe(2)
      const line = JSON.parse(readFileSync(log, 'utf8').trim()) as Record<string, unknown>
      expect(Object.keys(line).sort()).toEqual(
        [
          'audited',
          'blocked',
          'counts',
          'host',
          'mode',
          'ms',
          'outcome',
          'pages',
          'repo',
          'retry',
          'rules',
          'session',
          'time',
          'waiversApplied',
        ].sort(),
      )
      expect(line.outcome).toBe('no-page')
      expect(line.mode).toBe('block')
      expect(line.session).toBe('s-1')
      expect(line.blocked).toBe(true)
      expect(line.retry).toBe(0)
      expect(Number.isNaN(Date.parse(String(line.time)))).toBe(false)
      // findings or not-a-pass keep the pending list
      expect(existsSync(join(bare, '.forspring-ui-check.pending'))).toBe(true)
      expect(readFileSync(join(bare, '.forspring-ui-check.pending'), 'utf8')).toBe('src/a.css\n')
    } finally {
      rmSync(bare, { recursive: true, force: true })
    }
  })
})

describe('the bin run: retry bounds without a browser (D-231)', () => {
  test('the third no-page block in a session says ask a person; a clean state is per session', () => {
    const bare = mkdtempSync(join(tmpdir(), 'bd-ask-'))
    execFileSync('git', ['init', '-q', bare])
    writeFileSync(join(bare, '.forspring-ui-check.pending'), 'src/a.css\n')
    writeFileSync(join(bare, '.forspring-ui-check.json'), '{"base":"http://127.0.0.1:1"}')
    const log = join(bare, 'x.log')
    const stop = (session: string, active: boolean) => {
      try {
        execFileSync(process.execPath, [join(root, 'dist/check/before-done.js'), 'run'], {
          input: JSON.stringify({ cwd: bare, session_id: session, stop_hook_active: active }),
          env: { ...process.env, UI_CHECK_LOG: log, UI_CHECK_REFUSE_HOSTS: 'nowhere-xyz' },
          stdio: ['pipe', 'pipe', 'pipe'],
        })
        return { code: 0, stderr: '' }
      } catch (e) {
        const err = e as { status: number; stderr: Buffer }
        return { code: err.status, stderr: err.stderr.toString('utf8') }
      }
    }
    try {
      const first = stop('a', false)
      const second = stop('a', true)
      const other = stop('b', true)
      const third = stop('a', true)
      expect([first.code, second.code, other.code, third.code]).toEqual([2, 2, 2, 2])
      expect(first.stderr).not.toContain('second block')
      expect(second.stderr).toContain('second block: fix or waive, do not retry unchanged')
      expect(second.stderr).not.toContain('ask a person')
      // session b's block did not drop a's entry (the state is re-read before it is written)
      expect(other.stderr).not.toContain('second block')
      expect(third.stderr).toContain('ask a person')
      const retries = readFileSync(log, 'utf8')
        .trim()
        .split('\n')
        .map((l) => (JSON.parse(l) as { retry: number }).retry)
      expect(retries).toEqual([0, 1, 0, 2])
    } finally {
      rmSync(bare, { recursive: true, force: true })
    }
  })
})
