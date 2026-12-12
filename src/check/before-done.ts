#!/usr/bin/env node
// forspring-ui-before-done (D-190): the design check an agent's Stop hook runs. Subcommands: note (PostToolUse: records a
// touched UI file), run (Stop: audits what was noted), settings (prints the hooks block a product pastes into
// .claude/settings.json). Hook JSON arrives on stdin. This tick has note, settings, --help and the shell of run (the host
// refusal and the top-level guard); the audit run itself is tick bd-observe.
//
// Exit codes: 0 is a pass or nothing to do; 2 blocks in Claude Code (exit 1 does not), so a failure of `run` is always 2.
// `note` never blocks: any error exits 0 with one stderr line (a broken note must not stop editing; the Stop hook catches
// an unreadable .pending).

import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { redactor } from '../audit/args.js'
import { ALLOW_FILE } from '../audit/policy.js'
import type { AuditResult } from '../audit/types.js'
import {
  type CheckConfig,
  choosePages,
  isUiFile,
  readCheckConfig,
  resolvePages,
} from './before-done-config.js'
import { formatReport, type PageRun } from './before-done-report.js'

const PENDING = '.forspring-ui-check.pending'
/** Spec section 3 (cost): 90 s for the whole run, 60 s for one page, by this process's own clock. */
export const BUDGET_MS = 90_000
export const PAGE_MS = 60_000

const HELP = `forspring-ui-before-done <note|run|settings> (D-190)

  note       PostToolUse hook: reads the hook JSON on stdin, and if the edited file is a UI file adds it to
             ${PENDING} in the repo root. Never opens a browser, never blocks.
  run        Stop hook: audits the pages for the noted files. Exit 2 blocks the agent; exit 0 passes.
             Observe mode: every audit outcome is printed on stderr and exits 0, and one JSON line is logged
             (UI_CHECK_LOG, default <git common dir>/forspring-ui-check.log).
             Refuses on a host named in UI_CHECK_REFUSE_HOSTS (comma list, default "ralph").
  settings   Prints the .claude/settings.json block that wires both hooks.

Page list and options: .forspring-ui-check.json in the repo root (schema/forspring-ui-check.schema.json).
`

/** What `settings` prints; docs/usage.md holds the same block and a test compares them. */
const SETTINGS = {
  permissions: {
    deny: ['Edit(**/.forspring-ui-allow.json)', 'Write(**/.forspring-ui-allow.json)'],
  },
  hooks: {
    PostToolUse: [
      {
        matcher: 'Edit|Write|MultiEdit',
        hooks: [{ type: 'command', command: 'pnpm exec forspring-ui-before-done note' }],
      },
    ],
    Stop: [
      {
        hooks: [
          { type: 'command', command: 'pnpm exec forspring-ui-before-done run', timeout: 120 },
        ],
      },
    ],
  },
}

function readStdin(): string {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function parseHook(text: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(text)
    return typeof v === 'object' && v !== null && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

const firstLine = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).split('\n')[0] || 'unknown error'

const outside = (rel: string) => rel === '..' || rel.startsWith(`..${sep}`)

function note(): void {
  try {
    const hook = parseHook(readStdin())
    const input = hook.tool_input as { file_path?: unknown } | undefined
    const file = input?.file_path
    const cwd = typeof hook.cwd === 'string' ? hook.cwd : process.cwd()
    if (typeof file !== 'string' || file === '') return
    const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    const abs = isAbsolute(file) ? file : join(cwd, file)
    let rel = relative(root, abs)
    if (outside(rel)) {
      // The root git reports is a real path; the file may sit behind a symlink.
      rel = relative(root, join(realpathSync(dirname(abs)), abs.slice(dirname(abs).length + 1)))
    }
    if (outside(rel) || isAbsolute(rel)) return
    // A broken page list file is the Stop hook's to report; note falls back to the default globs.
    const read = readCheckConfig(root)
    const fallback = readCheckConfig(join(root, '.none'))
    const config =
      'config' in read ? read.config : 'config' in fallback ? fallback.config : undefined
    if (!config) return
    if (!isUiFile(rel, config)) return
    const pendingPath = join(root, PENDING)
    const have = existsSync(pendingPath)
      ? readFileSync(pendingPath, 'utf8').split('\n').filter(Boolean)
      : []
    if (!have.includes(rel)) appendFileSync(pendingPath, `${rel}\n`)
    process.stdout.write(
      `${JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext: `before-done: ${rel} noted; the design check runs when you finish`,
        },
      })}\n`,
    )
  } catch (e) {
    process.stderr.write(`before-done: note skipped (${firstLine(e)})\n`)
  }
}

// ---- the audit run (tick bd-observe) ----

export type SpawnResult = {
  code: number | null
  stdout: string
  timedOut: boolean
  /** First line of ui-audit's stderr, for the could-not-run message. */
  stderr?: string
}
/** Runs one ui-audit with these arguments; kills it after timeoutMs. A parameter so tests need no Chromium. */
export type Spawner = (args: string[], timeoutMs: number) => Promise<SpawnResult>

const AUDIT_CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'audit', 'cli.js')

/**
 * Runs one child with stdout and stderr captured and kills it after timeoutMs. The child leads its own process group, and a
 * timeout kills the whole group: ui-audit's Chromium children would outlive a plain kill of the node process.
 */
export function runChild(
  file: string,
  args: string[],
  timeoutMs: number,
  cwd?: string,
): Promise<SpawnResult> {
  return new Promise((done) => {
    const child = spawn(file, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
      ...(cwd ? { cwd } : {}),
    })
    const chunks: Buffer[] = []
    const errChunks: Buffer[] = []
    let timedOut = false
    child.stdout.on('data', (c: Buffer) => chunks.push(c))
    child.stderr.on('data', (c: Buffer) => errChunks.push(c))
    const timer = setTimeout(() => {
      timedOut = true
      try {
        if (child.pid === undefined) child.kill('SIGKILL')
        else process.kill(-child.pid, 'SIGKILL')
      } catch {
        child.kill('SIGKILL')
      }
    }, timeoutMs)
    const end = (code: number | null) => {
      clearTimeout(timer)
      done({
        code,
        stdout: Buffer.concat(chunks).toString('utf8'),
        timedOut,
        stderr: Buffer.concat(errChunks).toString('utf8').trim().split('\n')[0]?.slice(0, 200),
      })
    }
    child.once('error', () => end(null))
    child.once('close', end)
  })
}

/** ui-audit run from the repo root, so a relative path in its output or options means the repo's. */
export const spawnerFor =
  (root: string): Spawner =>
  (args, timeoutMs) =>
    runChild(process.execPath, [AUDIT_CLI, ...args], timeoutMs, root)

export type Outcome =
  | 'clean'
  | 'findings'
  | 'skip-budget'
  | 'could-not-run'
  | 'no-page'
  | 'refused-host'
  | 'invalid-input'

/** The ui-audit arguments for one page, from the page list file's options. */
export function auditArgs(url: string, c: CheckConfig, root?: string): string[] {
  const a = [url, '--format', 'json', '--profile', c.profile]
  // The waivers file is the repo's, wherever the hook process happens to sit.
  if (root) a.push('--allow', join(root, ALLOW_FILE))
  if (c.cookieEnv) a.push('--cookie-env', c.cookieEnv)
  for (const o of c.allowOrigins) a.push('--allow-origin', o)
  if (c.waitFor) a.push('--wait-for', c.waitFor)
  if (c.budgetJs) a.push('--budget-js', c.budgetJs)
  if (c.product) a.push('--product', c.product)
  if (c.marketing) a.push('--marketing')
  if (c.richApp) a.push('--rich-app')
  if (c.allowStatus.length) a.push('--allow-status', c.allowStatus.join(','))
  return a
}

export type RunPagesResult = {
  outcome: Outcome
  runs: PageRun[]
  /** Pages that were chosen, and the paths audited to the end. */
  chosen: string[]
  /** Lines to print before the report: why the run stopped (could not run, invalid input, cut by the budget). */
  messages: string[]
}

const parseJson = (text: string): Record<string, unknown> | undefined => {
  try {
    const v: unknown = JSON.parse(text)
    return typeof v === 'object' && v !== null && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

/**
 * One ui-audit per page, in order, so a cut knows which pages ran. A page is killed at PAGE_MS (or when the run's 90 s are
 * used up, whichever is first); no page starts once BUDGET_MS have passed. A refused input, a missing browser or an
 * audit that cannot run ends the run: it is not a pass.
 */
export async function runPages(
  urls: { path: string; url: string }[],
  config: CheckConfig,
  spawner: Spawner,
  now: () => number = Date.now,
  /** When the run's 90 s started (before the server wait); defaults to now. */
  startedAt: number = now(),
  /** The repo root: ui-audit is told its waivers file. */
  root?: string,
): Promise<RunPagesResult> {
  const t0 = startedAt
  const runs: PageRun[] = []
  const chosen = urls.map((u) => u.path)
  const stop = (outcome: Outcome, ...messages: string[]): RunPagesResult => ({
    outcome,
    runs,
    chosen,
    messages,
  })
  let cut: string | undefined
  for (const { path, url } of urls) {
    const left = BUDGET_MS - (now() - t0)
    if (left <= 0) {
      cut = 'skipped, over 90 s'
      break
    }
    const res = await spawner(auditArgs(url, config, root), Math.min(PAGE_MS, left))
    if (res.timedOut) {
      cut = left < PAGE_MS ? 'skipped, over 90 s' : `${path} did not finish in ${PAGE_MS / 1000} s`
      break
    }
    const json = parseJson(res.stdout)
    if (res.code === 0 || res.code === 1) {
      if (json && Array.isArray(json.pages) && json.counts && typeof json.headline === 'string') {
        runs.push({ path, result: json as unknown as AuditResult })
        continue
      }
    } else if (res.code === 2) {
      const note = typeof json?.note === 'string' ? json.note : 'ui-audit refused the input'
      const reason = typeof json?.reason === 'string' ? `${json.reason}: ` : ''
      return stop('invalid-input', `before-done: ui-audit refused the input (${reason}${note})`)
    } else if (res.code === 5) {
      return stop(
        'could-not-run',
        'before-done: Playwright or Chromium is missing: pnpm exec playwright install chromium. This is not a pass.',
      )
    }
    return stop(
      'could-not-run',
      `before-done: audit could not run (ui-audit ${res.code === null ? 'did not start' : `exit ${res.code}`} on ${path}${res.stderr ? `: ${res.stderr}` : ''}). This is not a pass.`,
    )
  }
  if (cut) {
    const done = runs.map((r) => r.path)
    return stop(
      'skip-budget',
      `before-done: ${cut} (audited ${done.length} of ${chosen.length} pages${done.length ? `: ${done.join(', ')}` : ''}). Not a pass.`,
    )
  }
  const errors = runs.some((r) =>
    r.result.pages.some((p) => p.findings.some((f) => f.severity === 'error' && !f.waived)),
  )
  return stop(errors ? 'findings' : 'clean')
}

export type LogLine = {
  time: string
  repo: string
  host: string
  session: string
  mode: 'observe' | 'block'
  pages: number
  audited: number
  counts: { errors: number; warnings: number; review: number; waived: number }
  rules: Record<string, number>
  ms: number
  outcome: Outcome
  blocked: boolean
  retry: number
  waiversApplied: number
}

/** Where the log goes: UI_CHECK_LOG, else forspring-ui-check.log in the git common dir (shared by every worktree). */
export function logPath(root: string, env: NodeJS.ProcessEnv = process.env): string {
  if (env.UI_CHECK_LOG) return env.UI_CHECK_LOG
  const common = execFileSync('git', ['rev-parse', '--git-common-dir'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
  return join(resolve(root, common), 'forspring-ui-check.log')
}

const shortHost = () => hostname().toLowerCase().split('.')[0] ?? ''

function writeLog(root: string, line: LogLine, redact: (t: string) => string): void {
  try {
    appendFileSync(logPath(root), `${redact(JSON.stringify(line))}\n`)
  } catch (e) {
    process.stderr.write(`before-done: log not written (${firstLine(e)})\n`)
  }
}

async function runAudit(root: string, files: string[], session: string): Promise<number> {
  const t0 = Date.now()
  const base: Omit<
    LogLine,
    'outcome' | 'pages' | 'audited' | 'counts' | 'rules' | 'waiversApplied'
  > = {
    time: new Date().toISOString(),
    repo: basename(root),
    host: shortHost(),
    session,
    mode: 'observe',
    ms: 0,
    blocked: false,
    retry: 0,
  }
  const empty = { errors: 0, warnings: 0, review: 0, waived: 0 }
  let redact = (t: string) => t
  const finish = (
    outcome: Outcome,
    extra: {
      pages?: number
      audited?: number
      counts?: LogLine['counts']
      rules?: Record<string, number>
      waiversApplied?: number
    } = {},
  ) =>
    writeLog(
      root,
      {
        ...base,
        ms: Date.now() - t0,
        outcome,
        pages: extra.pages ?? 0,
        audited: extra.audited ?? 0,
        counts: extra.counts ?? empty,
        rules: extra.rules ?? {},
        waiversApplied: extra.waiversApplied ?? 0,
      },
      redact,
    )
  const say = (...lines: string[]) => {
    for (const l of lines) process.stderr.write(`${redact(l)}\n`)
  }

  const read = readCheckConfig(root)
  if ('problem' in read) {
    say(read.problem)
    finish('invalid-input')
    return 0
  }
  const config = read.config
  redact = redactor(config.cookieEnv ? process.env[config.cookieEnv] : undefined)
  const picked = choosePages(config, files)
  const resolved = await resolvePages(config, root, { changedPaths: files })
  if ('problem' in resolved) {
    say(resolved.problem)
    finish('no-page', { pages: picked.pages.length })
    return 0
  }
  try {
    const origin = resolved.base.replace(/\/+$/, '')
    const urls = picked.pages.map((p) => ({ path: p, url: origin + p }))
    const out = await runPages(urls, config, spawnerFor(root), Date.now, t0, root)
    const seconds = (Date.now() - t0) / 1000
    const notes = [
      ...(picked.skipped
        ? [`before-done: skipped ${picked.skipped} pages, run pnpm exec ui-audit for the rest`]
        : []),
      ...(resolved.note ? [`before-done: ${resolved.note}`] : []),
    ]
    const cookie = config.cookieEnv ? process.env[config.cookieEnv] : undefined
    const report = formatReport(out.runs, { cookie, seconds, notes })
    say(...out.messages)
    if (out.runs.length) say(...report.lines)
    else if (!out.messages.length) say(...report.lines)
    finish(out.outcome, {
      pages: picked.pages.length,
      audited: out.runs.length,
      counts: {
        errors: report.summary.errors,
        warnings: report.summary.warnings,
        review: report.summary.review,
        waived: report.summary.waived,
      },
      rules: report.summary.rules,
      waiversApplied: report.summary.waiversApplied,
    })
    // After a clean run nothing is pending; after anything else the files stay noted.
    if (out.outcome === 'clean') writeFileSync(join(root, PENDING), '')
    return 0
  } finally {
    await resolved.stop()
  }
}

async function run(): Promise<number> {
  try {
    // Test only: forces the top-level guard (BEFORE_DONE_TEST_THROW=1).
    if (process.env.BEFORE_DONE_TEST_THROW === '1') throw new Error('forced test failure')
    const refuse = (process.env.UI_CHECK_REFUSE_HOSTS ?? 'ralph')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
    const hook = parseHook(readStdin())
    const session = typeof hook.session_id === 'string' ? hook.session_id : ''
    const cwd = typeof hook.cwd === 'string' ? hook.cwd : process.cwd()
    const host = shortHost()
    if (refuse.includes(host)) {
      process.stderr.write(`before-done: not on ${host}; run this agent on a worker box\n`)
      try {
        const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
          cwd,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim()
        writeLog(
          root,
          {
            time: new Date().toISOString(),
            repo: basename(root),
            host,
            session,
            mode: 'observe',
            pages: 0,
            audited: 0,
            counts: { errors: 0, warnings: 0, review: 0, waived: 0 },
            rules: {},
            ms: 0,
            outcome: 'refused-host',
            blocked: true,
            retry: 0,
            waiversApplied: 0,
          },
          (t) => t,
        )
      } catch {}
      return 2
    }
    const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    const pendingPath = join(root, PENDING)
    if (!existsSync(pendingPath)) return 0
    let files: string[]
    try {
      files = readFileSync(pendingPath, 'utf8').split('\n').filter(Boolean)
    } catch (e) {
      process.stderr.write(
        `before-done: ${PENDING} is unreadable (${firstLine(e)}). This is not a pass.\n`,
      )
      return 2
    }
    if (files.length === 0) return 0
    return await runAudit(root, files, session)
  } catch (e) {
    process.stderr.write(
      `before-done: audit could not run (${firstLine(e)}). This is not a pass.\n`,
    )
    return 2
  }
}

const cmd = process.argv[2]
const isMain =
  process.argv[1] !== undefined &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
if (!isMain) {
  // Imported by a test: nothing runs.
} else if (cmd === 'note') note()
else if (cmd === 'settings') process.stdout.write(`${JSON.stringify(SETTINGS, null, 2)}\n`)
else if (cmd === 'run') process.exitCode = await run()
else if (cmd === '--help' || cmd === '-h' || cmd === 'help') process.stdout.write(HELP)
else {
  process.stderr.write(HELP)
  process.exitCode = 64
}
