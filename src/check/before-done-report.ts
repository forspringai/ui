// The report of forspring-ui-before-done (D-190, tick bd-observe): ui-audit's AuditResult JSON in, at most 20 stderr lines out.
// Pure: no I/O. Errors first, at most 5 warnings, review findings counted and never printed (spec section 4). Every line passes
// the audit's own redactor with the cookie value (D-10), so a session cookie cannot reach a log or the agent's context.

import { redactor } from '../audit/args.js'
import type { AuditResult, Finding } from '../audit/types.js'

/** One audited page: the path as the run names it and the audit's result for it. */
export type PageRun = { path: string; result: AuditResult }

export type ReportMeta = {
  /** The --cookie-env value, only to redact it from what is printed. */
  cookie?: string
  /** Wall-clock seconds the run took (clean line). */
  seconds: number
  /** Extra lines (skipped pages, a dist note) shown after the first line, inside the 20-line cap. */
  notes?: string[]
}

export type ReportSummary = {
  errors: number
  warnings: number
  review: number
  waived: number
  headline: string
  /** Unwaived errors per rule, after merging (the log's `rules`). */
  rules: Record<string, number>
  waiversApplied: number
  clean: boolean
}

const LINE_CAP = 20
const TEXT_CAP = 200
const WARN_MAX = 5

type Merged = { f: Finding; page: string; more: number }

/** Merges the findings of one run by page, rule and selector (widths and themes repeat them): keep the first, count the rest. */
function merge(results: PageRun[], severity: 'error' | 'warning'): Merged[] {
  const seen = new Map<string, Merged>()
  for (const { path, result } of results) {
    for (const p of result.pages) {
      for (const f of p.findings) {
        if (f.severity !== severity || f.waived) continue
        const key = JSON.stringify([path, f.rule, f.selector])
        const hit = seen.get(key)
        if (hit) hit.more += 1
        else seen.set(key, { f, page: path, more: 0 })
      }
    }
  }
  return [...seen.values()]
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()
const cut = (s: string, n = TEXT_CAP) => (s.length > n ? `${s.slice(0, n - 3)}...` : s)

function findingLine(label: 'error' | 'warn', m: Merged): string {
  const { f } = m
  const why = oneLine(f.note) || oneLine(f.expected)
  const more = m.more ? ` (+${m.more})` : ''
  return cut(`${label}  ${f.rule}  ${oneLine(f.selector)}${more}  ${oneLine(f.value)}: ${why}`)
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "errors E, warnings W, for review R, waived V" (the audit's own wording, D-157), or "0 findings". */
function headlineOf(
  results: PageRun[],
  c: { errors: number; warnings: number; review: number; waived: number },
): string {
  if (results.length === 1 && results[0]) return results[0].result.headline
  if (!c.errors && !c.warnings && !c.review && !c.waived) return '0 findings'
  return `errors ${c.errors}, warnings ${c.warnings}, for review ${c.review}, waived ${c.waived}`
}

export function formatReport(
  results: PageRun[],
  meta: ReportMeta,
): { lines: string[]; summary: ReportSummary } {
  const redact = redactor(meta.cookie)
  const errors = merge(results, 'error')
  const warnings = merge(results, 'warning')
  const counts = { errors: 0, warnings: 0, review: 0, waived: 0 }
  for (const { result } of results) {
    counts.errors += result.counts.errors
    counts.warnings += result.counts.warnings
    counts.review += result.counts.review
    counts.waived += result.counts.waived
  }
  const headline = headlineOf(results, counts)
  const paths = results.map((r) => r.path).join(', ')

  const applied = new Map<string, NonNullable<AuditResult['waivers']>['applied'][number]>()
  const stale = new Map<string, NonNullable<AuditResult['waivers']>['stale'][number]>()
  for (const { result } of results) {
    for (const w of result.waivers?.applied ?? [])
      applied.set(JSON.stringify([w.rule, w.page, w.selector]), w)
    for (const w of result.waivers?.stale ?? [])
      stale.set(JSON.stringify([w.rule, w.page, w.selector]), w)
  }
  const summary: ReportSummary = {
    errors: counts.errors,
    warnings: counts.warnings,
    review: counts.review,
    waived: counts.waived,
    headline,
    rules: {},
    waiversApplied: applied.size,
    clean: errors.length === 0,
  }
  for (const m of errors) summary.rules[m.f.rule] = (summary.rules[m.f.rule] ?? 0) + 1

  const quiet = !errors.length && !warnings.length && !applied.size && !stale.size
  // "0 findings" only when errors, warnings, review and waived are all 0 (D-157).
  if (
    quiet &&
    counts.errors === 0 &&
    counts.warnings === 0 &&
    counts.review === 0 &&
    counts.waived === 0
  ) {
    const lines = [
      `before-done: 0 findings on ${paths} (${Math.round(meta.seconds)} s)`,
      ...(meta.notes ?? []),
    ]
    return { lines: lines.map(redact), summary }
  }

  const head = `before-done: ${plural(errors.length, 'error', 'errors')}, ${plural(warnings.length, 'warning', 'warnings')} (${headline}) on ${paths}`
  const errLines = errors.map((m) => findingLine('error', m))
  const warnLines = warnings.slice(0, WARN_MAX).map((m) => findingLine('warn', m))
  const waivedLines = [...applied.values()].map((w) =>
    cut(
      `waived ${w.rule} ${w.page} ${oneLine(w.selector)}: ${oneLine(w.reason)} (owner ${w.owner}, tick ${w.tick})`,
    ),
  )
  const staleLines = [...stale.values()].map((w) =>
    cut(`stale waiver ${w.rule} ${w.page} ${oneLine(w.selector)}: remove it`),
  )
  const first = errors[0]
  const tail = first
    ? [
        `Fix the source, then finish again. A false alarm is waived by a person (lead-brand), never by you: put this entry in your report: ${JSON.stringify({ rule: first.f.rule, page: first.page, selector: first.f.selector }).slice(0, -1)},"reason":"<fill>","owner":"<fill>","tick":"<fill>","expiry":"<fill: YYYY-MM-DD, at most 90 days ahead>"}`,
      ]
    : []
  const notes = meta.notes ?? []

  // The cap: errors are the last thing cut. They keep the room (one line left for "... N more errors" when they overflow);
  // warnings come next; the waived and stale lists fold into one count line each when they do not fit.
  const fixed = 1 + notes.length + tail.length
  const room = Math.max(1, LINE_CAP - fixed)
  let shownErr = errLines
  if (errLines.length > room) {
    const keep = room - 1
    shownErr = [
      ...errLines.slice(0, keep),
      `... ${plural(errLines.length - keep, 'more error', 'more errors')}`,
    ]
  }
  const left = room - shownErr.length
  let rest = [...warnLines, ...waivedLines, ...staleLines]
  if (rest.length > left) {
    rest = [
      ...warnLines,
      ...(waivedLines.length ? [`waived ${waivedLines.length} (see ui-audit --format text)`] : []),
      ...(staleLines.length ? [`stale waivers ${staleLines.length}: remove them`] : []),
    ]
  }
  if (rest.length > left) {
    const keep = Math.max(0, left - 1)
    rest = left > 0 ? [...rest.slice(0, keep), `... ${rest.length - keep} more lines`] : []
  }
  const lines = [head, ...notes, ...shownErr, ...rest, ...tail].slice(0, LINE_CAP)
  return { lines: lines.map(redact), summary }
}
