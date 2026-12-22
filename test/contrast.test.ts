// WCAG 2.2 AA on every background (hub ui-standard §3): text roles at least 4.5:1 wherever they can
// sit, every product's accent at least 4.5:1 on the page in both themes (D-90), and the label on a
// filled accent too. The numbers are printed in the test names, so a failing run says by how much.

import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { contrast, distance, oklab } from '../src/color.ts'
import { MODES, model } from '../src/emit.ts'
import { primaryHover } from './helpers/primary-hover.ts'

const m = model(join(import.meta.dirname, '..', 'tokens'))
const SURFACES = ['background', 'card', 'muted'] as const
const AA = 4.5
// Accent pairs known to clash while a hub decision is pending; each must still be too close, so the
// entry goes with the fix. Empty since 0.10.2: AppSpring's plum, 8.8 and 7.7 from PulseSpring's magenta,
// became violet (hub D-116, D-21).
const PENDING = new Set<string>([])

describe.each(MODES)('%s theme', (mode) => {
  const c = (role: string) => m.colors[role]![mode]

  // Every surface the accent can sit on, the soft grey (muted) included: until 0.10.1 only the page
  // and the card were tested, and DataSpring's teal was 4.39:1 on soft (brand review 2026-11-11, D-20).
  describe.each(m.products)('%s accent', (p) => {
    const accent = m.product[p]!.primary[mode]
    for (const s of SURFACES) {
      const r = contrast(accent, c(s))
      test(`on ${s}: ${r.toFixed(2)}:1`, () => expect(r).toBeGreaterThanOrEqual(AA))
    }
    const fg = m.product[p]!['primary-foreground'][mode]
    const r = contrast(fg, accent)
    test(`primary-foreground ${fg} on it: ${r.toFixed(2)}:1`, () =>
      expect(r).toBeGreaterThanOrEqual(AA))
    // under the pointer the fill moves away from its label, never towards it (D-296)
    const under = primaryHover((role) => (role === 'primary' ? accent : c(role)), mode)
    const h = contrast(fg, under)
    test(`primary-foreground ${fg} on it under the pointer, ${under}: ${h.toFixed(2)}:1`, () =>
      expect(h).toBeGreaterThanOrEqual(AA))
  })

  describe.each([
    'foreground',
    'body-foreground',
    'muted-foreground',
    'card-foreground',
    'success',
    'warning',
    'danger',
  ])('%s as text', (role) => {
    for (const s of SURFACES) {
      const r = contrast(c(role), c(s))
      test(`on ${s}: ${r.toFixed(2)}:1`, () => expect(r).toBeGreaterThanOrEqual(AA))
    }
  })

  // A status colour must never be mistaken for a product's accent: danger beside SiteSpring's
  // terracotta, success beside DataSpring's teal. OKLab distance x100; 10 is clearly apart.
  describe.each(['success', 'warning', 'danger'])('%s apart from every accent', (role) => {
    for (const p of m.products) {
      const d = distance(c(role), m.product[p]!.primary[mode])
      test(`${p}: ${d.toFixed(1)}`, () => expect(d).toBeGreaterThanOrEqual(10))
    }
  })

  // FlowSpring's moss sits near the status greens and yellows, so hub D-120 (cos's requirement) fixes
  // it at 10 or more from every status and signal in both themes, by name, so a later change to
  // either side cannot lose it silently. The same checks are in the loops above and below; this one
  // cannot be deleted with them.
  test("FlowSpring's moss stays 10 from every status and signal", () => {
    const moss = m.product['flowspring']!.primary[mode]
    for (const role of [
      'success',
      'warning',
      'danger',
      'signal-ok',
      'signal-warn',
      'signal-down',
      'signal-off',
    ]) {
      expect(distance(c(role), moss), `${role} in ${mode}`).toBeGreaterThanOrEqual(10)
    }
  })

  // Two products must never look alike: every pair of distinct accents at least 10 apart (OKLab x100),
  // the same bar as status against accent (D-20). Spring and Forspring share one blue on purpose (hub
  // D-101), so equal values are one accent, not a pair.
  describe('every pair of product accents apart', () => {
    const accents = [...new Map(m.products.map((p) => [m.product[p]!.primary[mode], p])).entries()]
    for (let i = 0; i < accents.length; i++) {
      for (let j = i + 1; j < accents.length; j++) {
        const [[a, p], [b, q]] = [accents[i]!, accents[j]!]
        const d = distance(a, b)
        const pending = PENDING.has(`${p}/${q}`) || PENDING.has(`${q}/${p}`)
        // A pending pair must still be too close: once Peter's choice lands, this fails until the
        // entry is removed, so the exception cannot outlive the clash.
        if (pending)
          test(`${p} / ${q}: ${d.toFixed(1)} (pending a hub decision)`, () =>
            expect(d).toBeLessThan(10))
        else test(`${p} / ${q}: ${d.toFixed(1)}`, () => expect(d).toBeGreaterThanOrEqual(10))
      }
    }
  })

  // A signal mark is a non-text graphic beside its word (WCAG 1.4.11, 3:1 wherever it can sit), and
  // must never read as a product's brand: down beside PulseSpring's magenta, ok beside DataSpring's teal (D-13).
  describe.each(['signal-ok', 'signal-warn', 'signal-down', 'signal-off'])('%s', (role) => {
    for (const s of SURFACES) {
      const r = contrast(c(role), c(s))
      test(`mark on ${s}: ${r.toFixed(2)}:1`, () => expect(r).toBeGreaterThanOrEqual(3))
    }
    for (const p of m.products) {
      const d = distance(c(role), m.product[p]!.primary[mode])
      test(`apart from ${p}: ${d.toFixed(1)}`, () => expect(d).toBeGreaterThanOrEqual(10))
    }
  })

  // The platform's loud strip (D-48): its text and its button's border on the amber, 4.5:1; the strip
  // itself must stand out from the page it sits above (3:1), and never read as a product's accent.
  test("the strip's ink on strip-warn is 4.5:1, and the strip stands out from the page", () => {
    expect(contrast(c('strip-warn-foreground'), c('strip-warn'))).toBeGreaterThanOrEqual(AA)
    expect(contrast(c('strip-warn'), c('background'))).toBeGreaterThanOrEqual(3)
    for (const p of m.products)
      expect(distance(c('strip-warn'), m.product[p]!.primary[mode]), p).toBeGreaterThanOrEqual(10)
  })

  // The doll is a non-text graphic (WCAG 1.4.11): 3:1 on every surface, in every product.
  test("every product's doll is visible on every surface (non-text, 3:1)", () => {
    for (const p of m.products)
      for (const s of SURFACES)
        expect(contrast(m.product[p]!.mark[mode], c(s)), p).toBeGreaterThanOrEqual(3)
  })

  // A field's border is the only thing that says "type here" (WCAG 1.4.11, 3:1 against what it sits
  // on). Until D-265 the input role was line-strong: 1.9:1 on the card and 1.7:1 on the light page.
  describe('the field border (role input)', () => {
    for (const s of ['card', 'background'] as const) {
      const r = contrast(c('input'), c(s))
      test(`on ${s}: ${r.toFixed(2)}:1 (non-text, 3:1)`, () => expect(r).toBeGreaterThanOrEqual(3))
    }
  })

  test('the focus ring is visible on the page (non-text, 3:1)', () => {
    for (const p of m.products)
      expect(contrast(m.product[p]!.ring[mode], c('background'))).toBeGreaterThanOrEqual(3)
  })

  // The soft grey is a surface you can see: a table head or a disabled field on a card, a hover row on
  // the page. Until 0.22.0 dark soft was 0.013 from the card, a box on a card read as nothing (D-36).
  // Since D-41 the light page is grey, so soft moved down with it to stay 0.03 under the page, and
  // DataSpring's teal and the ok signal were darkened by the least that keeps their contrast on it.
  test('muted is a visible step on the card (OKLab L at least 0.03)', () => {
    expect(Math.abs(oklab(c('muted'))[0] - oklab(c('card'))[0])).toBeGreaterThanOrEqual(0.03)
  })

  test('muted is a visible step on the page (OKLab L at least 0.03)', () => {
    expect(Math.abs(oklab(c('background'))[0] - oklab(c('muted'))[0])).toBeGreaterThanOrEqual(0.03)
  })

  // Panes read as panes (D-41, Peter: "areas floating together"): the card a visible step off the page.
  test('the card is a visible step off the page (OKLab L at least 0.025 light, 0.035 dark)', () => {
    expect(Math.abs(oklab(c('card'))[0] - oklab(c('background'))[0])).toBeGreaterThanOrEqual(
      mode === 'dark' ? 0.035 : 0.025,
    )
  })

  test('a border shows against soft and the page (OKLab L at least 0.02 and 0.04)', () => {
    expect(Math.abs(oklab(c('border'))[0] - oklab(c('muted'))[0])).toBeGreaterThanOrEqual(0.02)
    expect(Math.abs(oklab(c('border'))[0] - oklab(c('background'))[0])).toBeGreaterThanOrEqual(0.04)
  })
})

// D-118 (palette v2): Forspring and Spring on Indigo; SiteSpring, DataSpring and AppSpring moved by the least that keeps
// them 4.5:1 on the new soft surface and 10 apart from Indigo and the status colours.
test("the D-90 accents, exactly, and Spring on Forspring's blue (hub D-101)", () => {
  const got = Object.fromEntries(m.products.map((p) => [p, m.product[p]!.primary]))
  expect(got).toEqual({
    forspring: { light: '#3a4fd1', dark: '#7e9aff' },
    spring: { light: '#3a4fd1', dark: '#7e9aff' },
    sitespring: { light: '#b04616', dark: '#e0714f' },
    dataspring: { light: '#047379', dark: '#2ba7ad' }, // #0b7a7f until 0.27.0 (D-41)
    appspring: { light: '#6222b6', dark: '#c89af1' },
    pulsespring: { light: '#a3237a', dark: '#e06dba' },
    flowspring: { light: '#3d4900', dark: '#9fab02' },
  })
})
