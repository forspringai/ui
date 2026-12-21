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

describe('dep-audit compare', () => {
  test('green: exactly the baselined set passes and is only reported', () => {
    const b = baseline[0] as BaselineEntry
    const c = compare(parseAudit(audit(advisory(b.id, b.package, b.severity))), baseline)
    expect(c.newBlocking).toEqual([])
    expect(c.baselined).toHaveLength(1)
    expect(report(c, baseline.length)).toContain(
      `audit: 0 new critical/high, baseline ${baseline.length}`,
    )
  })

  test('red: a made-up critical or high advisory not in the baseline fails', () => {
    for (const severity of ['critical', 'high']) {
      const c = compare(
        parseAudit(audit(advisory('GHSA-made-up-0001', 'left-pad', severity))),
        baseline,
      )
      expect(c.newBlocking.map((f) => f.id)).toEqual(['GHSA-made-up-0001'])
      expect(report(c, baseline.length)).toContain(
        `audit: 1 new critical/high, baseline ${baseline.length}`,
      )
    }
  })

  test('a baselined id that came back at a higher severity is new', () => {
    const b = baseline[0] as BaselineEntry
    const lower: BaselineEntry = { ...b, severity: 'moderate' }
    const c = compare(parseAudit(audit(advisory(b.id, b.package, 'critical'))), [lower])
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
    )
    expect(c.newBlocking).toEqual([])
    expect(c.newOther).toHaveLength(2)
  })

  test('a baseline entry that is no longer found is reported as stale', () => {
    expect(compare([], baseline).stale).toHaveLength(baseline.length)
  })

  test('the committed baseline is well formed and every entry has a reason', () => {
    expect(baseline.length).toBeGreaterThan(0)
    for (const b of baseline) expect(b.reason.length).toBeGreaterThan(20)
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

  test('the script exits 1 on a new critical and 0 on the baselined set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dep-audit-'))
    const run = (text: string) => {
      const input = join(dir, 'a.json')
      writeFileSync(input, text)
      return spawnSync('node', [join(root, 'scripts/dep-audit.ts'), '--input', input], {
        encoding: 'utf8',
      })
    }
    const b = baseline[0] as BaselineEntry
    const green = run(audit(advisory(b.id, b.package, b.severity)))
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
