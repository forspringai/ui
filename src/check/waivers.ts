// forspring-ui-check waivers (D-195): reads each directory's .forspring-ui-allow.json and says which entries are named lines
// (D-157, D-194: rule, page or file, selector, reason, owner, tick, expiry) and which are legacy, with the gaps and a proposal
// where a person must decide. Read-only: it never writes, formats or rewrites an allow file. --review is the weekly review as
// a script: markdown on stdout, exit 0.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { ALLOW_FILE, BASICS_RULES, isDate, REASON_MIN, REFUSED_PHRASES } from '../audit/policy.js'
import { ORG_LIST_RULES } from './org-lists.js'
import { OVERRIDE_RULES } from './overrides.js'
import { TOKEN_RULES } from './tokens.js'

export const WAIVERS_USAGE = `forspring-ui-check waivers [--json] [--review] [<dir>...]

Reads <dir>/.forspring-ui-allow.json for each dir (default .; a missing file is "no file", not an error) and
classifies every entry: "named audit waiver" (has a page; rule, page, selector, reason of ${REASON_MIN}+ characters, owner,
tick and expiry), "named check entry" (has a file and a rule of org-lists, overrides or tokens; reason, owner, tick,
expiry), else "legacy". For each entry that is not complete it prints the gaps and a proposal: the entry with its fields
kept and each missing one as "<fill>". An entry with no file and no page gets both shapes ("a person decides"). It never
writes a file (D-195).
--json    { dirs: [{ dir, entries: [{ index, kind, gaps, proposal }] }] } on stdout
--review  the weekly review as markdown on stdout: per dir the counts, expired and soon-expiring waivers, reasons with a
          refused phrase, audit waivers on a basics rule (more than one across dirs: "kit bug candidate"), and the entries
          added in the last 7 days with their commit author when the dir is a git repo. Exit 0 always.
Exit: 0 when every entry is complete, 1 otherwise, 64 on a usage error.`

export type Kind = 'named audit waiver' | 'named check entry' | 'legacy'
export type EntryReport = {
  index: number
  kind: Kind
  gaps: string[]
  /** The entry with its fields kept and each missing one "<fill>": one shape, or two (a file entry, a page entry) when a person decides. */
  proposal: Record<string, unknown>[]
  decision?: string
}
export type DirReport = {
  dir: string
  file: string
  missing?: true
  problem?: string
  entries: EntryReport[]
}

type Entry = Record<string, unknown>
type Shape = 'page' | 'file' | 'none'

const FILL = '<fill>'
const CHECK_RULES: readonly string[] = [...ORG_LIST_RULES, ...OVERRIDE_RULES, ...TOKEN_RULES]
const DECISION =
  'a person decides: a file entry for forspring-ui-check or a page entry for ui-audit'

const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isEntry = (e: unknown): e is Entry => !!e && typeof e === 'object' && !Array.isArray(e)

function shapeOf(e: Entry): Shape {
  return 'page' in e ? 'page' : 'file' in e ? 'file' : 'none'
}

function refusedPhrase(reason: unknown): string | undefined {
  return typeof reason === 'string'
    ? REFUSED_PHRASES.find((p) => reason.toLowerCase().includes(p))
    : undefined
}

function gapsOf(e: Entry, shape: Shape): string[] {
  const gaps: string[] = []
  if (shape === 'none') gaps.push('no file or page')
  if (shape === 'page') {
    if (!text(e.page)) gaps.push('no page')
    if (!text(e.selector)) gaps.push('no selector')
  }
  if (shape === 'file' && !text(e.file)) gaps.push('no file')
  if (!text(e.rule)) gaps.push('no rule')
  else if (
    (shape === 'file' && !CHECK_RULES.includes(e.rule)) ||
    (shape === 'none' && !CHECK_RULES.includes(e.rule) && !BASICS_RULES.some((r) => r === e.rule))
  )
    gaps.push(`unknown rule ${e.rule}`)
  if (!text(e.reason)) gaps.push('no reason')
  else if (e.reason.trim().length < REASON_MIN)
    gaps.push(`short reason (${e.reason.trim().length} of ${REASON_MIN} characters)`)
  else {
    const said = refusedPhrase(e.reason)
    if (said) gaps.push(`refused reason ("${said}")`)
  }
  if (!text(e.owner)) gaps.push('no owner')
  if (!text(e.tick)) gaps.push('no tick')
  if (!text(e.expiry)) gaps.push('no expiry')
  else if (!isDate(e.expiry)) gaps.push('expiry must be YYYY-MM-DD')
  return gaps
}

/** The entry in one shape: its fields kept, in the shape's order, each missing one "<fill>", any other key after them. */
function propose(e: Entry, shape: 'page' | 'file'): Entry {
  const order =
    shape === 'page'
      ? ['rule', 'page', 'selector', 'reason', 'owner', 'tick', 'expiry']
      : ['file', 'rule', 'selector', 'reason', 'owner', 'tick', 'expiry']
  const out: Entry = {}
  for (const k of order) {
    const v = e[k]
    const ok = k === 'expiry' ? isDate(v) : text(v)
    if (ok) out[k] = v
    else if (k === 'selector' && shape === 'file')
      continue // optional for a check entry
    else out[k] = FILL
  }
  for (const [k, v] of Object.entries(e))
    if (!(k in out) && !(k === 'page' || k === 'file')) out[k] = v
  return out
}

function classify(e: unknown, index: number): EntryReport {
  if (!isEntry(e)) return { index, kind: 'legacy', gaps: ['not an object'], proposal: [] }
  const shape = shapeOf(e)
  const gaps = gapsOf(e, shape)
  if (!gaps.length)
    return {
      index,
      kind: shape === 'page' ? 'named audit waiver' : 'named check entry',
      gaps,
      proposal: [],
    }
  if (shape === 'none')
    return {
      index,
      kind: 'legacy',
      gaps,
      proposal: [propose(e, 'file'), propose(e, 'page')],
      decision: DECISION,
    }
  return { index, kind: 'legacy', gaps, proposal: [propose(e, shape)] }
}

type Read = { report: DirReport; raw: unknown[] }

/** Reads one directory's allow file: a missing file is "no file"; a file that is not a JSON array is a problem. */
export function readDir(dir: string): Read {
  const file = join(dir, ALLOW_FILE)
  if (!existsSync(file)) return { report: { dir, file, missing: true, entries: [] }, raw: [] }
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    return {
      report: { dir, file, problem: `not JSON (${(e as Error).message})`, entries: [] },
      raw: [],
    }
  }
  if (!Array.isArray(raw))
    return { report: { dir, file, problem: 'must be an array', entries: [] }, raw: [] }
  return { report: { dir, file, entries: raw.map(classify) }, raw }
}

const complete = (r: DirReport) => !r.problem && r.entries.every((e) => e.gaps.length === 0)

function printDir(r: DirReport): void {
  if (r.missing) return void console.log(`${r.file}: no file`)
  if (r.problem) return void console.log(`${r.file}: ${r.problem}`)
  const n = (k: Kind) => r.entries.filter((e) => e.kind === k).length
  console.log(
    `${r.file}: ${r.entries.length} entr${r.entries.length === 1 ? 'y' : 'ies'} (named audit ${n('named audit waiver')}, named check ${n('named check entry')}, legacy ${n('legacy')})`,
  )
  for (const e of r.entries) {
    if (!e.gaps.length) continue
    console.log(`  [${e.index}] ${e.kind}: ${e.gaps.join(', ')}`)
    if (e.proposal.length === 1) console.log(`      proposal: ${JSON.stringify(e.proposal[0])}`)
    else if (e.proposal.length === 2) {
      console.log(`      proposal, file entry: ${JSON.stringify(e.proposal[0])}`)
      console.log(`      proposal, page entry: ${JSON.stringify(e.proposal[1])}`)
    }
    if (e.decision) console.log(`      ${e.decision}`)
  }
}

const ymd = (d: Date) => d.toISOString().slice(0, 10)
const label = (e: Entry) =>
  `${text(e.rule) ? e.rule : '?'} ${text(e.page) ? e.page : text(e.file) ? e.file : '?'}${text(e.selector) ? ` ${e.selector}` : ''} (owner ${text(e.owner) ? e.owner : 'none'}, tick ${text(e.tick) ? e.tick : 'none'})`

function git(dir: string, args: string[]): string | undefined {
  try {
    return execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return undefined
  }
}

const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x,
  )

function entriesAt(dir: string, rev: string): unknown[] {
  const out = git(dir, ['show', `${rev}:./${ALLOW_FILE}`])
  if (out === undefined) return []
  try {
    const v: unknown = JSON.parse(out)
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** The entries each commit of the last 7 days added to the allow file, with the commit's author; undefined when dir is no git repo. */
function addedRecently(
  dir: string,
  today: Date,
): { sha: string; author: string; date: string; entry: unknown }[] | undefined {
  if (git(dir, ['rev-parse', '--is-inside-work-tree'])?.trim() !== 'true') return undefined
  const log = git(dir, [
    'log',
    `--since=${ymd(new Date(today.getTime() - 7 * 86_400_000))}`,
    '--reverse',
    '--date=short',
    '--format=%H%x09%an%x09%ad',
    '--',
    ALLOW_FILE,
  ])
  const out: { sha: string; author: string; date: string; entry: unknown }[] = []
  for (const line of (log ?? '').split('\n').filter(Boolean)) {
    const [sha = '', author = '', date = ''] = line.split('\t')
    const before = new Set(entriesAt(dir, `${sha}^`).map(stable))
    for (const entry of entriesAt(dir, sha))
      if (!before.has(stable(entry))) out.push({ sha: sha.slice(0, 8), author, date, entry })
  }
  return out
}

/** The weekly review as markdown (D-195): never fails; a dir without a file or with a bad one says so. */
export function review(dirs: string[], today: Date = new Date()): string {
  const day = ymd(today)
  const soon = ymd(new Date(today.getTime() + 7 * 86_400_000))
  const reads = dirs.map((d) => readDir(d))
  // Audit waivers on a basics rule, counted by dirs: a rule waived in more than one dir is a kit bug candidate (D-166 case).
  const perRule = new Map<string, Set<number>>()
  reads.forEach(({ raw }, i) => {
    for (const e of raw)
      if (isEntry(e) && 'page' in e && BASICS_RULES.some((r) => r === e.rule))
        perRule.set(String(e.rule), (perRule.get(String(e.rule)) ?? new Set<number>()).add(i))
  })
  const out: string[] = [`# Waivers review, ${day}`, '']
  for (const { report, raw } of reads) {
    out.push(`## ${report.dir}`, '')
    if (report.missing) {
      out.push(`No ${ALLOW_FILE}.`, '')
      continue
    }
    if (report.problem) {
      out.push(`${ALLOW_FILE}: ${report.problem}.`, '')
      continue
    }
    const n = (k: Kind) => report.entries.filter((e) => e.kind === k).length
    const incomplete = report.entries.filter((e) => e.gaps.length).length
    out.push(
      `Entries ${report.entries.length}: named audit ${n('named audit waiver')}, named check ${n('named check entry')}, legacy ${n('legacy')}, incomplete ${incomplete}.`,
      '',
    )
    const objs = raw.filter(isEntry)
    const section = (title: string, lines: string[]) =>
      out.push(`### ${title}`, '', ...(lines.length ? lines : ['- none']), '')
    section(
      'Expired or expiring within 7 days',
      objs.flatMap((e) =>
        isDate(e.expiry) && e.expiry <= soon
          ? [`- ${e.expiry < day ? 'expired' : 'expires'} ${e.expiry}: ${label(e)}`]
          : [],
      ),
    )
    section(
      'Reasons with a refused phrase',
      objs.flatMap((e) => {
        const said = refusedPhrase(e.reason)
        return said ? [`- "${said}": ${label(e)}`] : []
      }),
    )
    section(
      'Audit waivers on a basics rule',
      objs.flatMap((e) => {
        if (!('page' in e) || !BASICS_RULES.some((r) => r === e.rule)) return []
        const flag =
          (perRule.get(String(e.rule))?.size ?? 0) > 1 ? ' **kit bug candidate (D-166 case)**' : ''
        return [`- ${label(e)}${flag}`]
      }),
    )
    const added = addedRecently(report.dir, today)
    section(
      'Added in the last 7 days',
      added === undefined
        ? ['- not a git repo']
        : added.map(
            (a) =>
              `- ${a.date} ${a.sha} by ${a.author}: ${isEntry(a.entry) ? label(a.entry) : JSON.stringify(a.entry)}`,
          ),
    )
  }
  return out.join('\n')
}

/** The check's entry: argv after `waivers`. `today` is injectable for tests. */
export function waiversMain(argv: string[], today: Date = new Date()): number {
  let json = false
  let reviewing = false
  const dirs: string[] = []
  for (const a of argv) {
    if (a === '--json') json = true
    else if (a === '--review') reviewing = true
    else if (a.startsWith('-')) {
      console.error(`forspring-ui-check: unknown option ${a}\n\n${WAIVERS_USAGE}`)
      return 64
    } else dirs.push(a)
  }
  if (json && reviewing) {
    console.error(
      `forspring-ui-check: --json and --review are two outputs; pick one\n\n${WAIVERS_USAGE}`,
    )
    return 64
  }
  if (dirs.length === 0) dirs.push('.')
  for (const d of dirs)
    if (!existsSync(d) || !statSync(d).isDirectory()) {
      console.error(`forspring-ui-check: ${d} is not a directory`)
      return 64
    }
  if (reviewing) {
    console.log(review(dirs, today))
    return 0
  }
  const reports = dirs.map((d) => readDir(d).report)
  if (json) console.log(JSON.stringify({ dirs: reports }, null, 2))
  else {
    for (const r of reports) printDir(r)
    const bad = reports.reduce((n, r) => n + r.entries.filter((e) => e.gaps.length).length, 0)
    const problems = reports.filter((r) => r.problem).length
    console.log(
      bad + problems === 0
        ? 'waivers: every entry is complete'
        : `waivers: ${bad} entr${bad === 1 ? 'y' : 'ies'} incomplete${problems ? `, ${problems} file${problems === 1 ? '' : 's'} unreadable` : ''}: a person fills the proposals in (D-195; nothing was written)`,
    )
  }
  return reports.every(complete) ? 0 : 1
}
