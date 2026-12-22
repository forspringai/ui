// The audit's rules on motion.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import type { AuditResult } from '../src/audit/types.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// D-209: marketing-motion, the site profile with --marketing: animation duration, easing and off-screen infinite loops
describe('marketing-motion (D-209)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'marketing-motion')
  const both = {
    widths: [1280],
    themes: ['light' as const],
    profile: 'site' as const,
    marketing: true,
  }

  test('D-209 red: four check-1 faults, the loop at 2600 px, and nothing for the spinner, the button or the ok heading', async () => {
    const r = await audit(options([fx('marketing-motion-red')], both), browser)
    const f = of(r).map((x) => `${x.severity} ${x.selector.split(' > ').pop()}: ${x.value}`)
    expect(f).toContain(
      'error h2.f1-short: h2.f1-short animates 200 ms; marketing motion is 400 to 1200 ms (brand/marketing.md)',
    )
    expect(f).toContain(
      'error h2.f1-long: h2.f1-long animates 2000 ms; marketing motion is 400 to 1200 ms (brand/marketing.md)',
    )
    expect(f).toContain(
      'error h2.f1-linear: h2.f1-linear eases linear; marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-easein: h2.f1-easein eases ease-in; marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-easein-bz: h2.f1-easein-bz eases cubic-bezier(0.42, 0, 1, 1); marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-inout-bz: h2.f1-inout-bz eases cubic-bezier(0.42, 0, 0.58, 1); marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
    )
    expect(f).toContain(
      'error h2.f1-nofill: h2.f1-nofill animates 200 ms; marketing motion is 400 to 1200 ms (brand/marketing.md)',
    )
    // div#f2: 3000 ms linear (check 1, twice) and an infinite loop far down (check 2, review)
    const f2 = of(r).filter((x) => x.selector.endsWith('div#f2'))
    expect(f2.map((x) => x.severity).sort()).toEqual(['error', 'error', 'review'])
    expect(f2.find((x) => x.severity === 'review')!.value).toMatch(
      /^div#f2 loops forever 2\d{3} px down the page \(more than one screen below the fold\); stop a loop that is off screen or run it once$/,
    )
    expect(of(r)).toHaveLength(12)
    // a card wrapped in a link is not chrome (2 findings); a bounce curve is bounce-easing's (none here)
    expect(of(r).filter((x) => x.selector.endsWith('div#inlink'))).toHaveLength(2)
    expect(of(r).filter((x) => /bounce/.test(x.selector))).toEqual([])
    // a card wrapped in a link is not chrome (2 findings); a bounce curve is bounce-easing's (none here)
    expect(of(r).filter((x) => x.selector.endsWith('div#inlink'))).toHaveLength(2)
    expect(of(r).filter((x) => /bounce/.test(x.selector))).toEqual([])
    expect(of(r).filter((x) => /spinner|button|\.ok|h1/.test(x.selector))).toEqual([])
  }, 60_000)

  test('D-209 green: one ease-out heading and the chrome give nothing', async () => {
    const r = await audit(options([fx('marketing-motion-green')], both), browser)
    expect(of(r)).toEqual([])
  }, 60_000)

  test('D-209 off without both flags: the red page gives nothing under --profile site alone, or --marketing alone, or the default', async () => {
    for (const o of [
      { ...both, marketing: undefined },
      { ...both, profile: undefined },
      { widths: [1280], themes: ['light' as const] },
    ]) {
      const r = await audit(options([fx('marketing-motion-red')], o), browser)
      expect(of(r)).toEqual([])
    }
  }, 120_000)

  test("D-209 the kit's demo, buttons, org-picker and the marketing fixture give no marketing-motion finding", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          `${base}/dist/demo/pages/org-picker.da.html`,
          fx('marketing'),
        ],
        both,
      ),
      browser,
    )
    expect(of(r).map((f) => `${f.rule} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// D-210 and D-211: canvas-motion and reduced-motion, the site profile with --marketing
describe('canvas-motion and reduced-motion (D-210, D-211)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const both = {
    widths: [1280],
    themes: ['light' as const],
    profile: 'site' as const,
    marketing: true,
  }
  const tail = (f: { selector: string }) => f.selector.split(' > ').pop()

  test('D-210 red: the canvas without aria-hidden, the webgl context and the per-frame resize (one finding)', async () => {
    const r = await audit(options([fx('canvas-motion-red')], both), browser)
    const f = of(r, 'canvas-motion').map((x) => `${x.severity} ${tail(x)}: ${x.value}`)
    expect(f).toContain(
      'error canvas#c3: canvas#c3 is not hidden from screen readers; a decorative canvas takes aria-hidden="true"',
    )
    expect(f).toContain(
      'error canvas#c4: canvas#c4 asks for a webgl context; marketing pages draw no 3D (brand/README.md section 10)',
    )
    const c5 = f.filter((x) => x.includes('canvas#c5'))
    expect(c5).toHaveLength(1)
    expect(c5[0]).toMatch(
      /^error canvas#c5: canvas#c5 is redrawn at its size \d+ times in 3 s with no resize; set its size on resize only \(brand README section 10\)$/,
    )
    expect(of(r, 'canvas-motion')).toHaveLength(3)
  }, 60_000)

  test('D-211 red: two animations still run under reduce; the chrome spinner and the steps() timer are not reported', async () => {
    const r = await audit(options([fx('canvas-motion-red')], both), browser)
    const f = of(r, 'reduced-motion').map((x) => `${x.severity} ${tail(x)}: ${x.value}`)
    expect(f.sort()).toEqual([
      'error div#f2: div#f2 animates under prefers-reduced-motion: reduce; stop it or make it instant there (D-27)',
      'error h2.hero: h2.hero animates under prefers-reduced-motion: reduce; stop it or make it instant there (D-27)',
    ])
  }, 60_000)

  test('D-210 and D-211 green: an aria-hidden 2d canvas drawn once and an animation with a reduce rule give nothing', async () => {
    const r = await audit(options([fx('canvas-motion-green')], both), browser)
    expect(of(r, 'canvas-motion')).toEqual([])
    expect(of(r, 'reduced-motion')).toEqual([])
  }, 60_000)

  test('D-210 and D-211 off without both flags: the red page gives nothing under --profile site alone, --marketing alone, or the default', async () => {
    for (const o of [
      { ...both, marketing: undefined },
      { ...both, profile: undefined },
      { widths: [1280], themes: ['light' as const] },
    ]) {
      const r = await audit(options([fx('canvas-motion-red')], o), browser)
      expect(of(r, 'canvas-motion')).toEqual([])
      expect(of(r, 'reduced-motion')).toEqual([])
    }
  }, 120_000)

  test("D-210 and D-211 the kit's demo, buttons, org-picker and the marketing fixture give none", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          `${base}/dist/demo/pages/org-picker.da.html`,
          fx('marketing'),
        ],
        both,
      ),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'canvas-motion' || f.rule === 'reduced-motion')
        .map((f) => `${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 180_000)

  test('D-211 the chrome bucket of reducedMotion is the one of marketingMotion', () => {
    const src = readFileSync(new URL('../src/audit/basics-measures.ts', import.meta.url), 'utf8')
    const lists = [...src.matchAll(/const CHROME =\s*\n?\s*'([^']+)'/g)].map((m) => m[1])
    expect(lists.length).toBeGreaterThanOrEqual(2)
    expect(new Set(lists).size).toBe(1)
  })
})
