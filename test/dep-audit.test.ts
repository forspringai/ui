// D-266: the dependency gate (scripts/dep-audit.ts) and the SBOM (scripts/sbom.ts).
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  AuditToolError,
  type BaselineEntry,
  compare,
  parseAudit,
  parseBaseline,
  report,
} from '../scripts/dep-audit.ts'
import { buildSbom, lockComponents } from '../scripts/sbom.ts'

const root = join(import.meta.dirname, '..')
const baseline = parseBaseline(readFileSync(join(root, 'security/audit-baseline.json'), 'utf8'))

const advisory = (id: string, pkg: string, severity: string) => ({
  id: 1,
  github_advisory_id: id,
  module_name: pkg,
  severity,
  title: `made-up ${severity} advisory`,
})
const audit = (...a: ReturnType<typeof advisory>[]) =>
  JSON.stringify({ advisories: Object.fromEntries(a.map((x, i) => [String(i), x])) })

// The compare tests own their baseline and their "today": the committed baseline shrinks as advisories are fixed
// (it is empty once nothing is accepted), and no test reads the real clock.
const TODAY = '2027-01-01'
const entry: BaselineEntry = {
  id: 'GHSA-made-up-9000',
  package: 'some-dev-tool',
  severity: 'critical',
  reason: 'a made-up accepted advisory for the test, reachable only in a dev dependency',
  expires: '2027-01-08',
}

describe('dep-audit compare', () => {
  test('green: exactly the baselined set passes and is only reported', () => {
    const c = compare(
      parseAudit(audit(advisory(entry.id, entry.package, entry.severity))),
      [entry],
      TODAY,
    )
    expect(c.newBlocking).toEqual([])
    expect(c.baselined).toHaveLength(1)
    expect(report(c, 1)).toContain('audit: 0 new critical/high, baseline 1')
  })

  test('red: a made-up critical or high advisory not in the baseline fails', () => {
    for (const severity of ['critical', 'high']) {
      const c = compare(
        parseAudit(audit(advisory('GHSA-made-up-0001', 'left-pad', severity))),
        [entry],
        TODAY,
      )
      expect(c.newBlocking.map((f) => f.id)).toEqual(['GHSA-made-up-0001'])
      expect(report(c, 1)).toContain('audit: 1 new critical/high, baseline 1')
    }
  })

  test('a baselined id that came back at a higher severity is new', () => {
    const lower: BaselineEntry = { ...entry, severity: 'moderate' }
    const c = compare(
      parseAudit(audit(advisory(entry.id, entry.package, 'critical'))),
      [lower],
      TODAY,
    )
    expect(c.newBlocking).toHaveLength(1)
  })

  test('a new moderate or low advisory only reports', () => {
    const c = compare(
      parseAudit(
        audit(
          advisory('GHSA-made-up-0002', 'a', 'moderate'),
          advisory('GHSA-made-up-0003', 'b', 'low'),
        ),
      ),
      [],
      TODAY,
    )
    expect(c.newBlocking).toEqual([])
    expect(c.newOther).toHaveLength(2)
  })

  test('a baseline entry that is no longer found is reported as stale', () => {
    expect(compare([], [entry], TODAY).stale).toHaveLength(1)
  })

  test('green: an entry is still valid on its last day (expires is inclusive)', () => {
    const found = parseAudit(audit(advisory(entry.id, entry.package, entry.severity)))
    const c = compare(found, [entry], entry.expires)
    expect(c.newBlocking).toEqual([])
    expect(c.expired).toEqual([])
  })

  test('red: an entry past its date is NEW again, whatever its severity, with a clear line', () => {
    for (const severity of ['critical', 'moderate'] as const) {
      const old: BaselineEntry = { ...entry, severity }
      const found = parseAudit(audit(advisory(entry.id, entry.package, severity)))
      const c = compare(found, [old], '2027-01-09')
      expect(c.baselined).toEqual([])
      expect(c.newBlocking.map((f) => f.id)).toEqual([entry.id])
      expect(c.expired).toHaveLength(1)
      const text = report(c, 1)
      expect(text).toContain(`NEW (baseline entry EXPIRED, fix it or renew with a reason)`)
      expect(text).toContain('audit: 1 new critical/high, baseline 1')
    }
  })

  test('an expired entry whose advisory is gone is only stale, not a failure', () => {
    const c = compare([], [entry], '2027-02-01')
    expect(c.newBlocking).toEqual([])
    expect(c.stale).toHaveLength(1)
  })

  test('the committed baseline is well formed: a reason and a YYYY-MM-DD expires on every entry', () => {
    for (const b of baseline) {
      expect(b.reason.length).toBeGreaterThan(20)
      expect(b.expires).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  test('a baseline entry without a valid expires is refused when read', () => {
    const { expires: _e, ...bare } = entry
    for (const bad of [
      bare,
      { ...entry, expires: '8 Jan 2027' },
      { ...entry, expires: 20270108 },
    ]) {
      expect(() => parseBaseline(JSON.stringify({ advisories: [bad] }))).toThrow(AuditToolError)
    }
  })
})

describe('dep-audit fails closed on a tool error', () => {
  test.each([
    ['not JSON', 'ECONNREFUSED'],
    [
      'an error object',
      JSON.stringify({ error: { code: 'ENOTFOUND', summary: 'registry unreachable' } }),
    ],
    ['an object without advisories', '{}'],
    ['an empty string', ''],
    ['an unknown severity', audit(advisory('GHSA-x', 'p', 'catastrophic'))],
  ])('%s is an AuditToolError, never a clean result', (_name, text) => {
    expect(() => parseAudit(text)).toThrow(AuditToolError)
  })

  test('the script exits 2 and says it failed closed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dep-audit-'))
    const input = join(dir, 'audit.json')
    writeFileSync(input, 'registry unreachable')
    const r = spawnSync('node', [join(root, 'scripts/dep-audit.ts'), '--input', input], {
      encoding: 'utf8',
    })
    expect(r.status).toBe(2)
    expect(r.stderr).toContain('failing closed')
  })

  test('the script exits 1 on a new critical and 0 when nothing is new', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dep-audit-'))
    const run = (text: string) => {
      const input = join(dir, 'a.json')
      writeFileSync(input, text)
      return spawnSync('node', [join(root, 'scripts/dep-audit.ts'), '--input', input], {
        encoding: 'utf8',
      })
    }
    const green = run(audit())
    expect(green.status).toBe(0)
    expect(green.stdout).toContain('audit: 0 new critical/high')
    const red = run(audit(advisory('GHSA-made-up-0001', 'left-pad', 'critical')))
    expect(red.status).toBe(1)
    expect(red.stdout).toContain('NEW critical left-pad GHSA-made-up-0001')
  })
})

describe('sbom', () => {
  const lock = readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8')

  // An independent reading of the lock: the keys of `snapshots:` (name@version, peer suffix cut off).
  const snapshotKeys = (): Set<string> => {
    const body = lock.slice(lock.indexOf('\nsnapshots:\n'))
    const keys = new Set<string>()
    for (const l of body.split('\n')) {
      const m = /^ {2}'?((?:@[^/]+\/)?[^@\s]+@\d.*?)'?:(?: \{\})?$/.exec(l)
      if (m) keys.add(m[1]!.replace(/\(.*$/, ''))
    }
    return keys
  }

  test('names every package the lock resolves, with a purl, in CycloneDX 1.5', () => {
    const sbom = buildSbom(lockComponents(lock), 'x', '0.0.0')
    expect(sbom.bomFormat).toBe('CycloneDX')
    expect(sbom.specVersion).toBe('1.5')
    const named = new Set(sbom.components.map((c) => `${c.name}@${c.version}`))
    const wanted = snapshotKeys()
    expect(wanted.size).toBeGreaterThan(100)
    expect([...wanted].filter((k) => !named.has(k))).toEqual([])
    expect([...named].filter((k) => !wanted.has(k))).toEqual([])
    const axe = sbom.components.find((c) => c.name === 'axe-core')
    expect(axe?.purl).toBe('pkg:npm/axe-core@4.14.0')
    expect(sbom.components.find((c) => c.name === '@biomejs/biome')?.purl).toMatch(
      /^pkg:npm\/%40biomejs\/biome@/,
    )
    expect(sbom.components.every((c) => c.hashes?.[0]?.content.match(/^[0-9a-f]+$/))).toBe(true)
  })

  test('an empty or foreign lock is refused, not turned into an empty SBOM', () => {
    expect(() => lockComponents('lockfileVersion: 9\n')).toThrow()
  })
})
