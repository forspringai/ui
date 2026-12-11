// Properties of the pure colour and theme functions (src/color.ts, src/theme.ts). The example tests
// (contrast.test.ts, theme.test.ts) pin chosen colours; these hold for every colour fast-check draws:
// contrast is symmetric and within 1..21, hex round-trips, and a generated accent, once the theme's own
// fix is applied, keeps AA for its text in both themes.

import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { contrast, fromOklch, luminance, mix, oklch, rgb } from '../src/color.ts'
import { customerTheme, type Mode, validateTheme } from '../src/theme.ts'

const MODES: Mode[] = ['light', 'dark']
const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, '0')}`)
const upper = hex.map((h) => h.toUpperCase())
const RUNS = { numRuns: 300 }

describe('contrast', () => {
  test('is symmetric', () =>
    fc.assert(
      fc.property(hex, hex, (a, b) => contrast(a, b) === contrast(b, a)),
      RUNS,
    ))
  test('is within 1 and 21', () =>
    fc.assert(
      fc.property(hex, hex, (a, b) => {
        const r = contrast(a, b)
        return r >= 1 && r <= 21 + 1e-9
      }),
      RUNS,
    ))
  test('a colour on itself is 1, black on white is 21', () => {
    fc.assert(
      fc.property(hex, (a) => contrast(a, a) === 1),
      RUNS,
    )
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 10)
  })
  test('luminance is within 0 and 1', () =>
    fc.assert(
      fc.property(hex, (a) => luminance(a) >= 0 && luminance(a) <= 1 + 1e-12),
      RUNS,
    ))
})

describe('hex round-trips', () => {
  test('rgb to #rrggbb gives the colour back (case-insensitive input)', () =>
    fc.assert(
      fc.property(upper, (h) => {
        const back = `#${rgb(h)
          .map((c) =>
            Math.round(c * 255)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')}`
        return back === h.toLowerCase()
      }),
      RUNS,
    ))
  test('mix at share 1 is the first colour, at 0 the second', () =>
    fc.assert(
      fc.property(hex, hex, (a, b) => mix(a, b, 1) === a && mix(a, b, 0) === b),
      RUNS,
    ))
  test('OKLCH and back is the same hex', () =>
    fc.assert(
      fc.property(hex, (h) => {
        const [l, c, hue] = oklch(h)
        return fromOklch(l, c, hue) === h
      }),
      RUNS,
    ))
  test('a non-colour is refused', () =>
    fc.assert(
      fc.property(
        fc.string().filter((s) => !/^#[0-9a-f]{6}$/i.test(s)),
        (s) => {
          expect(() => rgb(s)).toThrow()
        },
      ),
      RUNS,
    ))
})

describe('a generated accent keeps AA for text in both themes', () => {
  test(
    "after the theme's own fix, the accent and its label pass on every surface",
    () =>
      fc.assert(
        fc.property(hex, fc.option(hex, { nil: undefined }), (light, dark) => {
          const accent = dark ? { light, dark } : { light }
          let file: { level: string; brand: { accent: { light: string; dark?: string } } } = {
            level: 'brand',
            brand: { accent },
          }
          for (const e of validateTheme(file).errors) {
            if (e.fix && e.path === 'brand.accent.light')
              file = {
                level: 'brand',
                brand: { accent: { ...file.brand.accent, light: e.fix as string } },
              }
            if (e.fix && e.path === 'brand.accent.dark')
              file = {
                level: 'brand',
                brand: { accent: { ...file.brand.accent, dark: e.fix as string } },
              }
          }
          expect(validateTheme(file).errors).toEqual([])
          const roles = customerTheme(file).roles
          for (const mode of MODES) {
            const c = roles[mode]
            for (const s of ['background', 'card', 'muted'] as const)
              expect(contrast(c.primary, c[s]), `${mode} primary on ${s}`).toBeGreaterThanOrEqual(
                4.5,
              )
            expect(
              contrast(c['primary-foreground'], c.primary),
              `${mode} label`,
            ).toBeGreaterThanOrEqual(4.5)
          }
        }),
        { numRuns: 60 },
      ),
    60_000,
  )
})
