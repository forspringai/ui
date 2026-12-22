// dep-audit (D-266): the dependency vulnerability gate of ui-ci.
//
//   node scripts/dep-audit.ts [--input <audit.json>]   run `pnpm audit --json` (or read a saved one), compare with
//                                                      security/audit-baseline.json
//
// The alerts that existed when the gate began are a committed BASELINE (advisory id + package + severity, with a
// reason). A NEW critical or high advisory fails the build (exit 1); a new lower one, and every baselined one, only
// print. A tool error (no registry, rate limit, output that is not an audit) FAILS CLOSED (exit 2): a build that could
// not ask must not say "no new advisories".
//
// Fixing an advisory = upgrade the package and delete its baseline line. Adding a line needs a reason a reviewer accepts
// and an `expires` date (YYYY-MM-DD, D-267): a baseline entry past its date counts as NEW again, so no alert stays
// accepted without somebody looking at it again.

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type Severity = 'critical' | 'high' | 'moderate' | 'low' | 'info'
export type Finding = { id: string; package: string; severity: Severity; title: string }
export type BaselineEntry = {
  id: string
  package: string
  severity: Severity
  reason: string
  expires: string
}
export type Comparison = {
  newBlocking: Finding[]
  newOther: Finding[]
  baselined: Finding[]
  expired: Finding[]
  stale: BaselineEntry[]
}

export class AuditToolError extends Error {}

const SEVERITIES: readonly string[] = ['critical', 'high', 'moderate', 'low', 'info']

/** Read the output of `pnpm audit --json`. Anything that is not an audit result is a tool error, never "clean". */
export function parseAudit(text: string): Finding[] {
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    throw new AuditToolError(
      `the audit output is not JSON (first 200 chars: ${JSON.stringify(text.slice(0, 200))})`,
    )
  }
  const o = doc as { error?: unknown; advisories?: unknown } | null
  if (!o || typeof o !== 'object') throw new AuditToolError('the audit output is not an object')
  if (o.error)
    throw new AuditToolError(
      `the registry answered with an error: ${JSON.stringify(o.error).slice(0, 300)}`,
    )
  if (!o.advisories || typeof o.advisories !== 'object') {
    throw new AuditToolError('the audit output has no "advisories" object')
  }
  return Object.values(o.advisories as Record<string, Record<string, unknown>>).map((a) => {
    const severity = String(a.severity)
    if (!SEVERITIES.includes(severity))
      throw new AuditToolError(`an advisory has the unknown severity ${severity}`)
    return {
      id: String(a.github_advisory_id ?? a.id),
      package: String(a.module_name),
      severity: severity as Severity,
      title: String(a.title ?? ''),
    }
  })
}

const blocks = (s: Severity): boolean => s === 'critical' || s === 'high'

/**
 * The pure comparison: a finding is baselined when its id, package AND severity are in the baseline and the entry has
 * not expired. `today` is a YYYY-MM-DD string given by the caller (no clock in here); an entry is valid through its
 * `expires` day, and past it the finding is NEW (blocking, whatever its severity).
 */
export function compare(found: Finding[], baseline: BaselineEntry[], today: string): Comparison {
  const key = (x: { id: string; package: string; severity: string }) =>
    `${x.id}\0${x.package}\0${x.severity}`
  const known = new Set(baseline.filter((b) => b.expires >= today).map(key))
  const lapsed = new Set(baseline.filter((b) => b.expires < today).map(key))
  const seen = new Set(found.map(key))
  const out: Comparison = {
    newBlocking: [],
    newOther: [],
    baselined: [],
    expired: [],
    stale: baseline.filter((b) => !seen.has(key(b))),
  }
  for (const f of found) {
    if (known.has(key(f))) out.baselined.push(f)
    else if (lapsed.has(key(f))) {
      out.expired.push(f)
      out.newBlocking.push(f)
    } else if (blocks(f.severity)) out.newBlocking.push(f)
    else out.newOther.push(f)
  }
  return out
}

export function parseBaseline(text: string): BaselineEntry[] {
  const doc = JSON.parse(text) as { advisories?: BaselineEntry[] }
  if (!Array.isArray(doc.advisories))
    throw new AuditToolError('security/audit-baseline.json has no "advisories" array')
  for (const b of doc.advisories) {
    if (!b.id || !b.package || !SEVERITIES.includes(b.severity) || !b.reason) {
      throw new AuditToolError(
        `a baseline entry needs id, package, severity, reason and expires: ${JSON.stringify(b)}`,
      )
    }
    if (typeof b.expires !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.expires)) {
      throw new AuditToolError(
        `a baseline entry needs "expires" as YYYY-MM-DD: ${JSON.stringify(b)}`,
      )
    }
  }
  return doc.advisories
}

const line = (f: Finding) => `${f.severity} ${f.package} ${f.id} ${f.title}`

export function report(c: Comparison, baselineSize: number): string {
  const out: string[] = []
  const lapsed = new Set(c.expired)
  for (const f of c.newBlocking) {
    out.push(
      lapsed.has(f)
        ? `NEW (baseline entry EXPIRED, fix it or renew with a reason) ${line(f)}`
        : `NEW ${line(f)}`,
    )
  }
  for (const f of c.newOther) out.push(`new (report only): ${line(f)}`)
  for (const f of c.baselined) out.push(`baselined (report only): ${line(f)}`)
  for (const b of c.stale) {
    out.push(`stale baseline entry (fixed? delete it): ${b.severity} ${b.package} ${b.id}`)
  }
  out.push(`audit: ${c.newBlocking.length} new critical/high, baseline ${baselineSize}`)
  return out.join('\n')
}

function main(): number {
  const args = process.argv.slice(2)
  const i = args.indexOf('--input')
  try {
    let text: string
    if (i >= 0) text = readFileSync(args[i + 1] ?? '', 'utf8')
    else {
      // pnpm audit exits 1 when it finds anything: the exit code says nothing, the JSON does.
      const r = spawnSync('pnpm', ['audit', '--json'], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      })
      if (r.error) throw new AuditToolError(`could not run pnpm audit: ${r.error.message}`)
      text = r.stdout
      if (!text.trim())
        throw new AuditToolError(
          `pnpm audit printed nothing (exit ${r.status}): ${r.stderr.slice(0, 300)}`,
        )
    }
    const baseline = parseBaseline(
      readFileSync(join(import.meta.dirname, '../security/audit-baseline.json'), 'utf8'),
    )
    const c = compare(parseAudit(text), baseline, new Date().toISOString().slice(0, 10))
    console.log(report(c, baseline.length))
    return c.newBlocking.length > 0 ? 1 : 0
  } catch (e) {
    if (!(e instanceof AuditToolError)) throw e
    console.error(`audit: TOOL ERROR, failing closed: ${e.message}`)
    return 2
  }
}

if (process.argv[1] === import.meta.filename) process.exit(main())
