/*
This oracle owns the customer theme's promise: `validateTheme(file)` refuses a colour exactly when it fails its contrast
rule on the surfaces the theme makes, each refusal's `fix` passes where it is given and keeps the hue, and a valid file's
values land on the roles `customerTheme(file)` returns. It owns `src/theme.ts#validateTheme` and
`src/theme.ts#customerTheme`, with the colour code they call.

```ts
validateTheme({ level: "brand", brand: { accent: { light: "#3d8bfd" } } }) // → ok false: theme.accent.contrast at brand.accent.light, with a fix
validateTheme(withValue(file, e.path, e.fix)).errors.filter((x) => x.path === e.path) // → []
customerTheme(file) // → throws ThemeRefused carrying validateTheme(file).errors, when not ok
customerTheme(okFile).roles.dark.primary // → the file's dark accent, or the dark_derived warning's fix
validateTheme(JSON.stringify(file)) // → the same result as validateTheme(file)
```

The accent is not checked against the family's grey page but against the page the tint makes. A tint `#e7efe9` gives a
soft surface of that colour and a page one step lighter at the same hue (the family's own step from soft to page), so an
accent that passes on Forspring's look can fail on the customer's, and the fix it gets is measured on the tinted page.

Three parts decide every refusal: the surfaces (per mode: the page, the card and the soft surface, the page and the
soft one moved to the tint when there is one), the rule table (which role is checked on which surfaces at which floor),
and the write-back (a value written at a problem's path, then the file checked again).

The laws, each its own property:
- L1 fix passes: for every theme file and every error with a fix, writing the fix at the error's path leaves no error at
  that path (src/theme.ts:102 "fix, when given, is a value that passes there"; README.md:873-874; brand/appspring-apps.md:235).
- L2 same hue: for every colour error whose original and fix both have OKLCH chroma above 0.03, their hues differ by less
  than 3 degrees (README.md:873 "the nearest value at the same hue"; test/theme.test.ts:199-202).
- L3 refusal rule: for every colour at a checked role and mode, its refusal code is at its path exactly when the WCAG 2.2
  contrast on the theme's surfaces is under the floor: the accent 4.5:1 on page, card and soft, and a 4.5:1 label (the
  family's label or the ink); the tint's text roles 4.5:1 and signal marks 3:1 on the tinted page and the tint, and in
  the card at least 0.025 (light) or 0.035 (dark) OKLab L over the page; a state 3:1 on page, card and soft with a 4.5:1 label; a chart slot
  3:1 on page and card (README.md:816-818 and 877-893).
- L4 values land: for every valid file, customerTheme puts each colour on its roles (accent on primary, ring and mark with
  the label that passed; tint on muted, secondary, accent and the table's two grounds (D-292), the tinted page on background; chart-N and its tint at 0.2 on
  the card; each state's hue, label and soft fill at 0.14/0.09 on the card), a missing dark is the dark_derived warning's
  fix, and every other role stays the family's (README.md:816-828 and 842-847).
- L5 derived dark passes: for every omitted dark, writing the dark_derived warning's fix at its path leaves no error there
  (README.md:826-828: "derived (the nearest to the light one that passes in dark), checked").
- L8 fixes converge: for every theme file, writing every suggested colour fix of one call at its path gives a file
  validateTheme accepts: the tint is fixed first, and every other fix is measured on the fixed tint's surfaces as well
  as the file's own (decision by cos, relayed by lead-ui, 2026-12-04).
- L6 no throw: for every JSON value or JSON text, validateTheme returns with ok exactly when errors is empty, and
  customerTheme returns or throws ThemeRefused carrying exactly those errors (src/theme.ts:643, 653; README.md:842).
- L7 one result per file: the parsed file, its JSON text and the file with each colour written as a DTCG srgb value give
  the same result, every time (src/theme.ts:50 and 643; README.md:819).
Laws approved by decision of lead-ui (GitHub pengelbrecht), 2026-12-04, on behalf of pengelbrecht.

How the oracle knows: the model has its own sRGB, WCAG and OKLab arithmetic (the published formulas) and reads the family's
role colours from src/family.ts as data, the generated copy of tokens/*.json. It predicts every colour refusal of L3,
every hue of L2 and every role of L4 from the file alone; for L1, L5, L6 and L7 the owed observation is a relation
between two of production's own answers (an empty error list at a path, two equal results). The tinted page is the tint
moved by the family's soft-to-page OKLab L step, its chroma lowered in 50 steps until it is inside sRGB: that gamut step is
a rule the model adds, as README.md:817 names the step but not the gamut. Histories are small files (an accent, a tint, up
to two states and two chart slots) so that one call stays near 50 ms.

Limits:
- The domain is JSON: a BigInt or a cyclic value throws a TypeError from a message's JSON.stringify.
- No time bound: a file at the limits (8 charts, 24 failing states) takes about 1.7 s.
- L3's dark surfaces are checked only where the file gives the dark tint; a derived dark tint is held by L5.
- A bare state or chart colour's problem path ends in `.light`/`.dark`, which is not a key in the file; L1 and L5 write
  fixes into the `{ light, dark }` form only.
- "Nearest" is not checked: a fix passes and keeps the hue, but a nearer passing colour may exist.
- The comment at src/color.ts:68 says a grey's hue is 0; it is 89.9 from float noise, with no effect on a result.
- The gap check over src/theme.ts was not completed: each mutant re-runs this file for about 90 s. The one gap it judged,
  GUIDELINE_AVAILABLE false to true (no history has a guideline block), is a limit (decision by lead-ui, 2026-12-04, on
  behalf of pengelbrecht).
- A state or chart dark that is left out and already passes in dark gets no dark_derived warning (README.md:826-828 says
  every derived dark is reported); L4 then owes the light value itself as the dark.
*/

import { differs, oracleProperty, pass, violation } from '@tanstack/oracles'
import fc from 'fast-check'
import { ROLES } from '../src/family.ts'
import { customerTheme, type Problem, ThemeRefused, validateTheme } from '../src/theme.ts'

// ── The model's arithmetic: sRGB (IEC 61966-2-1), WCAG 2.2 relative luminance and contrast, OKLab (Ottosson 2020) ──
type Mode = 'light' | 'dark'
const MODES: Mode[] = ['light', 'dark']
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const lum = (hex: string) => {
  const [r, g, b] = channels(hex).map(toLinear) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const wcag = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const lab = (hex: string) => {
  const [r, g, b] = channels(hex).map(toLinear) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ] as const
}
const lch = (hex: string) => {
  const [L, a, b] = lab(hex)
  const h = (Math.atan2(b, a) * 180) / Math.PI
  return [L, Math.hypot(a, b), h < 0 ? h + 360 : h] as const
}
// OKLCH back to #rrggbb, or null outside sRGB (with the same 1e-4 tolerance a colour picker uses at the gamut edge).
const fromLch = (L: number, C: number, H: number): string | null => {
  const [a, b] = [C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)]
  const [l, m, s] = [
    L + 0.3963377774 * a + 0.2158037573 * b,
    L - 0.1055613458 * a - 0.0638541728 * b,
    L - 0.0894841775 * a - 1.291485548 * b,
  ].map((x) => x ** 3) as [number, number, number]
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  if (lin.some((x) => x < -1e-4 || x > 1 + 1e-4)) return null
  const enc = (x: number) => {
    const v = Math.min(1, Math.max(0, x))
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
  }
  return `#${lin
    .map((x) =>
      Math.round(enc(x) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
// CSS color-mix(in srgb, a p, b): gamma-encoded channels, rounded to #rrggbb.
const cssMix = (a: string, b: string, p: number) => {
  const [x, y] = [channels(a), channels(b)]
  return `#${x
    .map((c, i) =>
      Math.round((c * p + y[i]! * (1 - p)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
const hueGap = (h0: number, h1: number) => Math.abs(((h1 - h0 + 540) % 360) - 180)

// ── The model's surfaces and rule table (README.md:816-818, 877-893) ───────────────────────────────────────────────
const TEXT = [
  'foreground',
  'body-foreground',
  'muted-foreground',
  'success',
  'warning',
  'danger',
] as const
const MARKS = ['signal-ok', 'signal-warn', 'signal-down', 'signal-off'] as const
const LABELS = (mode: Mode) => [ROLES[mode]['primary-foreground'], ROLES[mode].foreground]
const tintedPage = (tint: string, mode: Mode) => {
  const step = lch(ROLES[mode].background)[0] - lch(ROLES[mode].muted)[0]
  const [L, C, H] = lch(tint)
  const target = Math.min(1, Math.max(0, L + step))
  for (let k = 0; k <= 50; k++) {
    const hex = fromLch(target, (C * (50 - k)) / 50, H)
    if (hex) return hex
  }
  return ROLES[mode].background
}
type Surfaces = { page: string; card: string; soft: string }
const surfacesOf = (mode: Mode, tint: string | undefined): Surfaces => ({
  page: tint ? tintedPage(tint, mode) : ROLES[mode].background,
  card: ROLES[mode].card,
  soft: tint ?? ROLES[mode].muted,
})
const labelFor = (hue: string, mode: Mode) => LABELS(mode).find((l) => wcag(l, hue) >= 4.5) ?? null
const under = (hex: string, on: string[], floor: number) => on.some((s) => wcag(hex, s) < floor)

// ── Histories: small files ─────────────────────────────────────────────────────────────────────────────────────────
const hexOf = (n: number) => `#${n.toString(16).padStart(6, '0')}`
const colour = fc.integer({ min: 0, max: 0xffffff })
const lightTint = fc.tuple(
  fc.integer({ min: 170, max: 255 }),
  fc.integer({ min: 170, max: 255 }),
  fc.integer({ min: 170, max: 255 }),
)
const darkTint = fc.tuple(
  fc.integer({ min: 0, max: 70 }),
  fc.integer({ min: 0, max: 70 }),
  fc.integer({ min: 0, max: 70 }),
)
const rgbHex = ([r, g, b]: readonly [number, number, number]) => hexOf((r << 16) | (g << 8) | b)
const KEYS = ['open', 'done', 'late_2'] as const
type Pairish = { light: number; dark: number | null }
type History = {
  accent: Pairish | null
  tint: {
    light: readonly [number, number, number]
    dark: readonly [number, number, number] | null
  } | null
  states: { key: (typeof KEYS)[number]; light: number; dark: number | null }[]
  charts: Pairish[]
}
const pairArb = fc.record({ light: colour, dark: fc.option(colour, { nil: null }) })
const fileArb = (o: { darkTint: 'given' | 'maybe'; maxStates: number; maxCharts: number }) =>
  fc.record({
    accent: fc.option(pairArb, { nil: null }),
    tint: fc.option(
      fc.record({
        light: lightTint,
        dark: o.darkTint === 'given' ? darkTint : fc.option(darkTint, { nil: null }),
      }),
      { nil: null, freq: 2 },
    ),
    states: fc.array(
      fc.record({
        key: fc.constantFrom(...KEYS),
        light: colour,
        dark: fc.option(colour, { nil: null }),
      }),
      { maxLength: o.maxStates },
    ),
    charts: fc.array(pairArb, { maxLength: o.maxCharts }),
  })

// The file a history stands for: every colour as #rrggbb, states and charts in the { light, dark? } form.
type File = { level: 'brand'; brand: Record<string, unknown> }
function fileOf(h: History): File {
  const p = (x: Pairish) =>
    x.dark === null ? { light: hexOf(x.light) } : { light: hexOf(x.light), dark: hexOf(x.dark) }
  const brand: Record<string, unknown> = {}
  if (h.accent) brand.accent = p(h.accent)
  if (h.tint)
    brand.tint =
      h.tint.dark === null
        ? { light: rgbHex(h.tint.light) }
        : { light: rgbHex(h.tint.light), dark: rgbHex(h.tint.dark) }
  if (h.states.length) brand.states = Object.fromEntries(h.states.map((s) => [s.key, p(s)]))
  if (h.charts.length) brand.charts = h.charts.map(p)
  if (!Object.keys(brand).length) brand.accent = { light: '#0f5132', dark: '#5f9c78' }
  return { level: 'brand', brand }
}
const withValue = (file: unknown, path: string, value: unknown) => {
  const copy = structuredClone(file) as Record<string, unknown>
  const keys = path.split('.')
  let o = copy
  for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>
  o[keys.at(-1)!] = value
  return copy
}
const read = (file: unknown, path: string) =>
  path.split('.').reduce((o: any, k) => o?.[k], file) as string
const COLOUR_CODE = /^theme\.(accent|tint|state|chart)\./
const errorKeys = (ps: Problem[]) =>
  ps
    .filter((p) => COLOUR_CODE.test(p.code))
    .map((p) => `${p.path} ${p.code}`)
    .sort()

// ── L3's model: the colour refusals a file owes, from the file alone ───────────────────────────────────────────────
function refusals(file: File): string[] {
  const b = file.brand as any
  const out: string[] = []
  const tints: Partial<Record<Mode, string>> = {}
  if (b.tint) {
    for (const mode of MODES) {
      const t: string | undefined = b.tint[mode]
      if (!t) continue
      tints[mode] = t
      const ground = [tintedPage(t, mode), t]
      const path = `brand.tint.${mode}`
      if (TEXT.some((r) => under(ROLES[mode][r], ground, 4.5)))
        out.push(`${path} theme.tint.text_contrast`)
      if (MARKS.some((r) => under(ROLES[mode][r], ground, 3)))
        out.push(`${path} theme.tint.mark_contrast`)
      if (
        lab(ROLES[mode].card)[0] - lab(tintedPage(t, mode))[0] <
        (mode === 'light' ? 0.025 : 0.035)
      )
        out.push(`${path} theme.tint.page_delineation`)
    }
  }
  // Dark surfaces are owed only where the dark tint is known: given in the file, or no tint at all.
  const known = (mode: Mode) => !b.tint || tints[mode] !== undefined
  const colourAt = (mode: Mode, x: any) => x?.[mode] as string | undefined
  for (const mode of MODES) {
    if (!known(mode)) continue
    const s = surfacesOf(mode, tints[mode])
    const a = colourAt(mode, b.accent)
    if (a) {
      if (under(a, [s.page, s.card, s.soft], 4.5))
        out.push(`brand.accent.${mode} theme.accent.contrast`)
      if (!labelFor(a, mode)) out.push(`brand.accent.${mode} theme.accent.label_contrast`)
    }
    for (const [key, v] of Object.entries(b.states ?? {})) {
      const c = colourAt(mode, v)
      if (!c) continue
      if (under(c, [s.page, s.card, s.soft], 3))
        out.push(`brand.states.${key}.${mode} theme.state.mark_contrast`)
      if (!labelFor(c, mode)) out.push(`brand.states.${key}.${mode} theme.state.label_contrast`)
    }
    ;(b.charts ?? []).forEach((v: any, i: number) => {
      const c = colourAt(mode, v)
      if (c && under(c, [s.page, s.card], 3))
        out.push(`brand.charts.${i}.${mode} theme.chart.mark_contrast`)
    })
  }
  return out.sort()
}

type Obs = readonly { checkpoint: string; value: unknown }[]
const get = (o: Obs, c: string) => o.filter((x) => x.checkpoint === c).map((x) => x.value)
const DECISION =
  'Decision by lead-ui (GitHub pengelbrecht), 2026-12-04, on behalf of pengelbrecht: law approved'
const LIMITS =
  'Small files (an accent, a tint, up to two states and two charts); each fix is checked alone here (L8 takes them all at once); JSON input only; bare state and chart colours not written back.'

// ── L1 and L2: every fix, written back alone ───────────────────────────────────────────────────────────────────────
// One block per history keeps the number of fix searches, and so the run time, small.
const none = fc.array(
  fc.record({
    key: fc.constantFrom(...KEYS),
    light: colour,
    dark: fc.option(colour, { nil: null }),
  }),
  { maxLength: 0 },
)
const noCharts = fc.array(pairArb, { maxLength: 0 })
const oneBlock = fc.oneof(
  fc.record({ accent: pairArb, tint: fc.constant(null), states: none, charts: noCharts }),
  fc.record({
    accent: fc.constant(null),
    tint: fc.record({ light: lightTint, dark: fc.option(darkTint, { nil: null }) }),
    states: none,
    charts: noCharts,
  }),
  fc.record({
    accent: fc.constant(null),
    tint: fc.constant(null),
    states: fc.array(
      fc.record({
        key: fc.constantFrom(...KEYS),
        light: colour,
        dark: fc.option(colour, { nil: null }),
      }),
      { minLength: 1, maxLength: 1 },
    ),
    charts: noCharts,
  }),
  fc.record({
    accent: fc.constant(null),
    tint: fc.constant(null),
    states: none,
    charts: fc.array(pairArb, { minLength: 1, maxLength: 1 }),
  }),
) as fc.Arbitrary<History>
const fixDriver = (h: History, observe: (c: string, v: unknown) => void) => {
  const file = fileOf(h)
  for (const e of validateTheme(file).errors) {
    if (!e.fix || !e.fix.startsWith('#')) continue
    observe('reach', e.code.startsWith('theme.tint.') ? 'tint fix' : 'colour fix')
    const left = validateTheme(withValue(file, e.path, e.fix))
      .errors.filter((x) => x.path === e.path)
      .map((x) => x.code)
    observe('fix', { path: e.path, code: e.code, original: read(file, e.path), fix: e.fix, left })
  }
}
const fixHistories = {
  arbitrary: oneBlock,
  runs: 12,
  fixedSeeds: [20261204],
  bases: 1,
  states: ['colour fix', 'tint fix'],
  measured: [],
  constructed: [
    {
      name: 'a light accent too light',
      enters: ['colour fix'],
      build: (h: History): History => ({
        ...h,
        accent: { light: 0x3d8bfd, dark: 0x5f9c78 },
        tint: null,
        states: [],
        charts: [],
      }),
    },
    {
      name: 'a tint too dark',
      enters: ['tint fix'],
      build: (h: History): History => ({
        ...h,
        accent: null,
        tint: { light: [176, 184, 200], dark: null },
        states: [],
        charts: [],
      }),
    },
  ],
}
oracleProperty({
  id: 'theme-fix-passes',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      "L1 fix passes: for every theme file and every error with a fix, writing the fix at the error's path leaves no error at that path.",
    authority: `src/theme.ts:102; README.md:873-874; brand/appspring-apps.md:235. ${DECISION}.`,
    limits: LIMITS,
  },
  histories: fixHistories,
  model: () => [] as string[],
  driver: fixDriver,
  check: (_h, o, expected) => {
    for (const f of get(o, 'fix') as { path: string; code: string; left: string[] }[]) {
      const d = differs(`fix ${f.code} at ${f.path}`, 'L1 fix passes', f.left, expected)
      if (d) return d
    }
    return pass
  },
  calibrations: [
    {
      name: 'a fix that leaves its error',
      law: 'L1 fix passes',
      history: { constructed: 'a light accent too light' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'fix'
            ? { ...x, value: { ...(x.value as object), left: ['theme.accent.contrast'] } }
            : x,
        ),
    },
  ],
})
oracleProperty({
  id: 'theme-fix-hue',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      'L2 same hue: for every colour error whose original and fix both have OKLCH chroma above 0.03, their hues differ by less than 3 degrees.',
    authority: `README.md:873 ("the nearest value at the same hue"); test/theme.test.ts:199-202. ${DECISION}.`,
    limits: LIMITS,
  },
  histories: fixHistories,
  model: () => 3,
  driver: fixDriver,
  check: (_h, o, limit) => {
    for (const f of get(o, 'fix') as {
      path: string
      code: string
      original: string
      fix: string
    }[]) {
      const [[, c0, h0], [, c1, h1]] = [lch(f.original), lch(f.fix)]
      if (c0 > 0.03 && c1 > 0.03 && !(hueGap(h0, h1) < limit))
        return violation(
          `fix ${f.code} at ${f.path}`,
          `hue ${h0.toFixed(1)} became ${h1.toFixed(1)}`,
          'L2 same hue',
          { actual: f.fix, expected: `a colour within ${limit} degrees of ${f.original}'s hue` },
        )
    }
    return pass
  },
  calibrations: [
    {
      name: 'a fix at the opposite hue',
      law: 'L2 same hue',
      history: { constructed: 'a light accent too light' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'fix' ? { ...x, value: { ...(x.value as object), fix: '#b06a00' } } : x,
        ),
    },
  ],
})

// ── L3: the colour refusals, against the model ─────────────────────────────────────────────────────────────────────
oracleProperty({
  id: 'theme-refusal-rule',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      "L3 refusal rule: for every colour at a checked role and mode, its refusal code is at its path exactly when its WCAG contrast on the theme's surfaces is under the floor (accent 4.5 and a 4.5 label; tint text 4.5, marks 3, delineation 0.025 light, 0.035 dark OKLab L; state 3 and a 4.5 label; chart 3 on page and card).",
    authority: `README.md:816-818 and 877-893. ${DECISION}.`,
    limits: `${LIMITS} Dark surfaces are owed only where the dark tint is given.`,
  },
  histories: {
    arbitrary: fileArb({ darkTint: 'given', maxStates: 2, maxCharts: 2 }),
    runs: 12,
    fixedSeeds: [20261204],
    bases: 1,
    states: ['tinted', 'refused', 'passed'],
    measured: [],
    constructed: [
      // A file that passes on the 0.87 palette (probes/p12-tinted-passing.mjs): a green tint, a dark slate tint, a green accent.
      {
        name: 'a tinted page under an accent',
        enters: ['tinted', 'passed'],
        build: (h: History): History => ({
          ...h,
          accent: { light: 0x0f5132, dark: 0x5f9c78 },
          tint: { light: [231, 239, 233], dark: [21, 25, 33] },
          states: [],
          charts: [],
        }),
      },
      {
        name: 'a yellow state and a pale chart',
        enters: ['refused'],
        build: (h: History): History => ({
          ...h,
          accent: null,
          tint: null,
          states: [{ key: 'open', light: 0xf0f0a0, dark: 0x8a5a00 }],
          charts: [{ light: 0xf0f0a0, dark: 0x5f9c78 }],
        }),
      },
    ],
  },
  resolve: fileOf,
  model: (file) => refusals(file),
  driver: (file, observe) => {
    const v = validateTheme(file)
    if (file.brand.tint) observe('reach', 'tinted')
    observe('reach', v.ok ? 'passed' : 'refused')
    observe('refusals', errorKeys(v.errors))
  },
  check: (_f, o, expected) =>
    differs('refusals', 'L3 refusal rule', get(o, 'refusals')[0], expected) ?? pass,
  calibrations: [
    {
      name: 'a refusal dropped',
      law: 'L3 refusal rule',
      history: { constructed: 'a yellow state and a pale chart' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'refusals' ? { ...x, value: (x.value as string[]).slice(1) } : x,
        ),
    },
  ],
})

// ── L4 and L5: a valid file's values on the roles; derived darks written back ─────────────────────────────────────
// Files built from colours that usually pass, so that most histories are valid.
const passing = fc.constantFrom(0x0f5132, 0x1d4ed8, 0x7a2e8a, 0x8a3b12, 0x0b5f6b, 0x5b4636)
const passingDark = fc.constantFrom(0x5f9c78, 0x8fb2ff, 0xd29ae0, 0xe3a07a, 0x6cc4d0, 0xc9b8a8)
type Rgb = readonly [number, number, number]
const LIGHT_TINTS: Rgb[] = [
  [231, 239, 233],
  [230, 236, 245],
  [241, 236, 228],
]
const DARK_TINTS: Rgb[] = [
  [30, 36, 32],
  [21, 25, 33],
]
// A choice among fixed tints that takes a constructed history's tint back by value.
const oneOf = (xs: Rgb[]) =>
  fc.nat(xs.length - 1).map(
    (i) => xs[i]!,
    (v) => {
      const i = xs.findIndex((x) => Array.isArray(v) && x.join() === v.join())
      if (i < 0) throw new Error('not one of the tints')
      return i
    },
  )
const validArb: fc.Arbitrary<History> = fc.record({
  accent: fc.option(fc.record({ light: passing, dark: fc.option(passingDark, { nil: null }) }), {
    nil: null,
  }),
  tint: fc.option(
    fc.record({ light: oneOf(LIGHT_TINTS), dark: fc.option(oneOf(DARK_TINTS), { nil: null }) }),
    { nil: null },
  ),
  states: fc.array(
    fc.record({
      key: fc.constantFrom(...KEYS),
      light: passing,
      dark: fc.option(passingDark, { nil: null }),
    }),
    { maxLength: 2 },
  ),
  charts: fc.array(fc.record({ light: passing, dark: fc.option(passingDark, { nil: null }) }), {
    maxLength: 2,
  }),
}) as fc.Arbitrary<History>
type Landed = {
  ok: boolean
  roles?: { light: Record<string, string>; dark: Record<string, string> }
  states?: Record<string, unknown>
  derived: Record<string, string>
}
oracleProperty({
  id: 'theme-values-land',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      "L4 values land: for every valid file, customerTheme puts each colour on its roles (accent, its label, tint and tinted page, chart slots and their tints, state hue, label and soft fill), a missing dark is the dark_derived warning's fix, and every other role stays the family's.",
    authority: `README.md:816-828 and 842-847. ${DECISION}.`,
    limits: LIMITS,
  },
  histories: {
    arbitrary: validArb,
    runs: 12,
    fixedSeeds: [20261204],
    bases: 1,
    states: ['valid', 'dark derived'],
    measured: [],
    constructed: [
      {
        name: 'every block, darks derived',
        enters: ['valid', 'dark derived'],
        build: (h: History): History => ({
          ...h,
          accent: { light: 0x0f5132, dark: null },
          tint: { light: [231, 239, 233], dark: null },
          states: [{ key: 'open', light: 0x1d4ed8, dark: null }],
          charts: [{ light: 0x7a2e8a, dark: null }],
        }),
      },
    ],
  },
  resolve: fileOf,
  // The roles owed, with each missing dark left to the trace's dark_derived fix (the law names that warning as the value).
  model: (file) => file,
  driver: (file, observe) => {
    const v = validateTheme(file)
    const derived = Object.fromEntries(
      v.warnings.filter((w) => w.code.endsWith('dark_derived')).map((w) => [w.path, w.fix!]),
    )
    if (Object.keys(derived).length) observe('reach', 'dark derived')
    if (!v.ok) return observe('landed', { ok: false, derived })
    observe('reach', 'valid')
    const t = customerTheme(file)
    observe('landed', { ok: true, roles: t.roles, states: t.states, derived })
  },
  check: (_f, o, file) => {
    const got = get(o, 'landed')[0] as Landed
    if (!got.ok) return pass
    const b = file.brand as any
    // A missing dark is the dark_derived warning's fix; with no warning, the light value itself when it already passes
    // in dark (README.md:826: "the nearest to the light one that passes in dark"); otherwise nothing is owed and the
    // comparison below fails.
    const val = (path: string, x: any, mode: Mode, passesAsIs?: (hex: string) => boolean) => {
      const given = (x?.[mode] as string | undefined) ?? got.derived[`${path}.${mode}`]
      return given ?? (passesAsIs?.(x.light) ? (x.light as string) : undefined)
    }
    const owed: Record<Mode, Record<string, string>> = {
      light: { ...ROLES.light },
      dark: { ...ROLES.dark },
    }
    const owedStates: Record<string, unknown> = {}
    for (const mode of MODES) {
      const roles = owed[mode]
      const t = b.tint ? val('brand.tint', b.tint, mode) : undefined
      if (t)
        Object.assign(roles, {
          background: tintedPage(t, mode),
          muted: t,
          secondary: t,
          accent: t,
          'table-head': t,
          'table-hover': t,
        })
      const s = surfacesOf(mode, t)
      const a = b.accent ? val('brand.accent', b.accent, mode) : undefined
      if (a)
        Object.assign(roles, {
          primary: a,
          ring: a,
          mark: a,
          'primary-foreground': labelFor(a, mode)!,
        })
      ;(b.charts ?? []).forEach((c: any, i: number) => {
        const x = val(`brand.charts.${i}`, c, mode, (h) => !under(h, [s.page, s.card], 3))!
        Object.assign(roles, {
          [`chart-${i + 1}`]: x,
          [`chart-${i + 1}-tint`]: cssMix(x, roles.card!, 0.2),
        })
      })
      for (const [key, sv] of Object.entries(b.states ?? {})) {
        const x = val(
          `brand.states.${key}`,
          sv,
          mode,
          (h) => !under(h, [s.page, s.card, s.soft], 3) && labelFor(h, mode) !== null,
        )!
        const entry = ((owedStates[key] as any) ??= {})
        entry[mode] = {
          hue: x,
          foreground: labelFor(x, mode),
          soft: cssMix(x, roles.card!, mode === 'light' ? 0.14 : 0.09),
        }
      }
    }
    // Without an accent the product roles stay Forspring's own (ROLES carries them).
    for (const mode of MODES)
      if (!b.accent)
        for (const r of ['primary', 'ring', 'mark', 'primary-foreground'])
          owed[mode][r] = (ROLES[mode] as any)[r]
    return (
      differs('roles', 'L4 values land', got.roles, owed) ??
      differs('states', 'L4 values land', got.states, owedStates) ??
      pass
    )
  },
  calibrations: [
    {
      name: "a chart slot left at the family's",
      law: 'L4 values land',
      history: { constructed: 'every block, darks derived' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'landed'
            ? {
                ...x,
                value: {
                  ...(x.value as Landed),
                  roles: {
                    ...(x.value as Landed).roles!,
                    light: {
                      ...(x.value as Landed).roles!.light,
                      'chart-1': ROLES.light['chart-1'],
                    },
                  },
                },
              }
            : x,
        ),
    },
  ],
})
oracleProperty({
  id: 'theme-derived-dark-passes',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      "L5 derived dark passes: for every omitted dark, writing the dark_derived warning's fix at its path leaves no error there.",
    authority: `README.md:826-828. ${DECISION}.`,
    limits: LIMITS,
  },
  histories: {
    arbitrary: fileArb({ darkTint: 'maybe', maxStates: 1, maxCharts: 1 }),
    runs: 12,
    fixedSeeds: [20261204],
    bases: 1,
    states: ['dark derived'],
    measured: [],
    constructed: [
      {
        name: 'darks omitted',
        enters: ['dark derived'],
        build: (h: History): History => ({
          ...h,
          accent: { light: 0x0f5132, dark: null },
          tint: { light: [231, 239, 233], dark: null },
          states: [],
          charts: [{ light: 0x1d4ed8, dark: null }],
        }),
      },
    ],
  },
  resolve: fileOf,
  model: () => [] as string[],
  driver: (file, observe) => {
    for (const w of validateTheme(file).warnings.filter((x) => x.code.endsWith('dark_derived'))) {
      observe('reach', 'dark derived')
      observe('derived', {
        path: w.path,
        left: validateTheme(withValue(file, w.path, w.fix))
          .errors.filter((x) => x.path === w.path)
          .map((x) => x.code),
      })
    }
  },
  check: (_f, o, expected) => {
    for (const d of get(o, 'derived') as { path: string; left: string[] }[]) {
      const v = differs(`derived ${d.path}`, 'L5 derived dark passes', d.left, expected)
      if (v) return v
    }
    return pass
  },
  calibrations: [
    {
      name: 'a derived dark that fails',
      law: 'L5 derived dark passes',
      history: { constructed: 'darks omitted' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'derived'
            ? { ...x, value: { ...(x.value as object), left: ['theme.accent.contrast'] } }
            : x,
        ),
    },
  ],
})

// ── L6: any JSON, no throw; ok and refusal agree ───────────────────────────────────────────────────────────────────
const VOCAB = [
  'level',
  'brand',
  'accent',
  'tint',
  'light',
  'dark',
  'charts',
  'states',
  'logo',
  'alt',
  'colorSpace',
  'components',
  'alpha',
  'hex',
  'guideline',
  'font',
  'radius',
  '$schema',
  '__proto__',
  'constructor',
  'open',
]
const leaf = fc.oneof(
  fc.constantFrom(
    'brand',
    'default',
    'guideline',
    'srgb',
    '#0f5132',
    '#FFFFFF',
    'logo.svg',
    'javascript:alert(1)',
    '',
    'round',
    null,
    true,
    0,
    1,
    0.5,
    -1,
  ),
  fc.integer({ min: 0, max: 0xffffff }).map(hexOf, (v) => parseInt(String(v).slice(1), 16)),
)
const jsonish = fc.letrec((tie) => ({
  node: fc.oneof(
    { depthSize: 'small' },
    leaf,
    fc.array(tie('node'), { maxLength: 3 }),
    fc.dictionary(fc.constantFrom(...VOCAB), tie('node'), { maxKeys: 4 }),
  ),
})).node as fc.Arbitrary<unknown>
type Total = { input: unknown; text: boolean }
oracleProperty({
  id: 'theme-no-throw',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      'L6 no throw: for every JSON value or JSON text, validateTheme returns with ok exactly when errors is empty, and customerTheme returns or throws ThemeRefused carrying exactly those errors.',
    authority: `src/theme.ts:643 and 653; README.md:842. ${DECISION}.`,
    limits:
      'JSON values only (a BigInt or a cycle throws, by decision); a vocabulary of theme keys and leaves, up to depth 4.',
  },
  histories: {
    arbitrary: fc.record({
      input: fc.oneof(jsonish, fc.record({ level: fc.constant('brand'), brand: jsonish })),
      text: fc.boolean(),
    }),
    runs: 60,
    fixedSeeds: [20261204],
    bases: 1,
    states: ['refused', 'valid'],
    measured: [],
    constructed: [
      {
        name: 'a valid file',
        enters: ['valid'],
        build: (h: Total): Total => ({
          ...h,
          input: { level: 'brand', brand: { accent: { light: '#0f5132', dark: '#5f9c78' } } },
        }),
      },
      {
        name: 'a refused file',
        enters: ['refused'],
        build: (h: Total): Total => ({
          ...h,
          input: { level: 'brand', brand: { accent: { light: '#ffff00', dark: '#5f9c78' } } },
        }),
      },
    ],
  },
  model: () => ({ threw: false }),
  driver: (h, observe) => {
    const input = h.text ? (JSON.stringify(h.input) ?? 'null') : h.input
    let v
    try {
      v = validateTheme(input)
    } catch (e) {
      return observe('validate', { threw: true, error: String(e) })
    }
    observe('reach', v.ok ? 'valid' : 'refused')
    observe('validate', { threw: false, okMatchesErrors: v.ok === (v.errors.length === 0) })
    try {
      customerTheme(input)
      observe('theme', { refused: false, ok: v.ok })
    } catch (e) {
      observe(
        'theme',
        e instanceof ThemeRefused
          ? { refused: true, ok: v.ok, same: JSON.stringify(e.errors) === JSON.stringify(v.errors) }
          : { other: String(e) },
      )
    }
  },
  check: (_h, o, expected) => {
    const v = get(o, 'validate')[0] as { threw: boolean; okMatchesErrors?: boolean }
    const t = get(o, 'theme')[0] as
      | { refused?: boolean; ok?: boolean; same?: boolean; other?: string }
      | undefined
    return (
      differs('validate', 'L6 no throw', v.threw, expected.threw) ??
      differs('validate ok', 'L6 no throw', v.okMatchesErrors, true) ??
      differs('customerTheme', 'L6 no throw', t && { refused: t.refused, other: t.other }, {
        refused: !t?.ok,
        other: undefined,
      }) ??
      (t?.refused ? differs('customerTheme errors', 'L6 no throw', t.same, true) : undefined) ??
      pass
    )
  },
  calibrations: [
    {
      name: 'validateTheme threw',
      law: 'L6 no throw',
      history: { constructed: 'a valid file' },
      corrupt: (t) =>
        t.map((x) => (x.checkpoint === 'validate' ? { ...x, value: { threw: true } } : x)),
    },
  ],
})

// ── L7: parsed, JSON text and DTCG colours give one result ─────────────────────────────────────────────────────────
const dtcg = (file: unknown): unknown => {
  if (typeof file === 'string' && /^#[0-9a-f]{6}$/.test(file))
    return { colorSpace: 'srgb', components: channels(file) }
  if (Array.isArray(file)) return file.map(dtcg)
  if (file && typeof file === 'object')
    return Object.fromEntries(Object.entries(file).map(([k, v]) => [k, dtcg(v)]))
  return file
}
oracleProperty({
  id: 'theme-one-result',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      'L7 one result per file: the parsed file, its JSON text and the file with each colour as a DTCG srgb value give the same validateTheme result, every time.',
    authority: `src/theme.ts:50 and 643; README.md:819. ${DECISION}.`,
    limits: LIMITS,
  },
  histories: {
    arbitrary: fileArb({ darkTint: 'given', maxStates: 1, maxCharts: 1 }),
    runs: 10,
    fixedSeeds: [20261204],
    bases: 1,
    states: ['refused'],
    measured: ['passed'],
    constructed: [
      {
        name: 'a refused accent',
        enters: ['refused'],
        build: (h: History): History => ({
          ...h,
          accent: { light: 0xffff00, dark: 0x5f9c78 },
          tint: null,
          states: [],
          charts: [],
        }),
      },
    ],
  },
  resolve: fileOf,
  model: () => true,
  driver: (file, observe) => {
    const once = validateTheme(file)
    observe('reach', once.ok ? 'passed' : 'refused')
    observe('parsed', once)
    observe('again', validateTheme(file))
    observe('text', validateTheme(JSON.stringify(file)))
    observe('dtcg', validateTheme(dtcg(file)))
  },
  check: (_f, o) => {
    const p = get(o, 'parsed')[0]
    return (
      differs('again', 'L7 one result', get(o, 'again')[0], p) ??
      differs('text', 'L7 one result', get(o, 'text')[0], p) ??
      differs('dtcg', 'L7 one result', get(o, 'dtcg')[0], p) ??
      pass
    )
  },
  calibrations: [
    {
      name: 'the text form differs',
      law: 'L7 one result',
      history: { constructed: 'a refused accent' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'text' ? { ...x, value: { ok: true, errors: [], warnings: [] } } : x,
        ),
    },
  ],
})

// ── L8: every suggested fix written at once gives an accepted file ─────────────────────────────────────────────────
// A bare state or chart colour (no dark) is written bare here when its light value is even, so the write-back has to
// turn it into the { light, dark } form, as an author following a problem's path does.
function fileWithBare(h: History): File {
  const file = fileOf(h)
  const b = file.brand as any
  const bare = (x: { light: string; dark?: string }) =>
    x.dark === undefined && parseInt(x.light.slice(1), 16) % 2 === 0 ? x.light : x
  if (b.states)
    b.states = Object.fromEntries(Object.entries(b.states).map(([k, v]) => [k, bare(v as any)]))
  if (b.charts) b.charts = b.charts.map(bare)
  return file
}
// Write a value at a problem's path; a bare colour on the way becomes { light: <it> } first.
const writeAt = (file: unknown, path: string, value: unknown) => {
  const copy = structuredClone(file) as Record<string, unknown>
  const keys = path.split('.')
  let o = copy
  for (const k of keys.slice(0, -1)) {
    if (typeof o[k] === 'string') o[k] = { light: o[k] }
    o = o[k] as Record<string, unknown>
  }
  o[keys.at(-1)!] = value
  return copy
}
oracleProperty({
  id: 'theme-fixes-converge',
  owns: ['src/theme.ts#validateTheme', 'src/theme.ts#customerTheme'],
  law: {
    statement:
      'L8 fixes converge: for every theme file, writing every suggested colour fix of one validateTheme call at its path (errors and warnings alike; a bare state or chart colour in the { light, dark } form) gives a file validateTheme accepts.',
    authority: `brand/appspring-apps.md:246 (the agent "takes the fix values"); README.md:873-874. Decision by cos, relayed by lead-ui (GitHub pengelbrecht), 2026-12-04: fixes converge, the tint fixed first and every other fix measured on the fixed tint's surfaces.`,
    limits:
      'Small files (an accent, a tint, one state, one chart); colour fixes only (no level or guideline fixes in these files).',
  },
  histories: {
    arbitrary: fileArb({ darkTint: 'maybe', maxStates: 1, maxCharts: 1 }),
    runs: 12,
    fixedSeeds: [20261204],
    bases: 1,
    states: ['refused tint and another fix', 'refused tint, another colour passing'],
    measured: ['refused', 'valid'],
    constructed: [
      {
        name: 'a refused tint under a refused accent',
        enters: ['refused tint and another fix'],
        build: (h: History): History => ({
          ...h,
          accent: { light: 0xa8c57a, dark: 0xa3ac37 },
          tint: { light: [241, 253, 238], dark: [30, 36, 32] },
          states: [],
          charts: [],
        }),
      },
      // A random run (seed -1087669541): the tint is refused (too light for the panes) and its fix, a hair darker, moves the
      // page under a chart slot that passed on the file's own page to 2.99:1. The slot had no error, so no fix of its own.
      {
        name: 'a tint fix that would break a passing chart',
        enters: ['refused tint, another colour passing'],
        build: (h: History): History => ({
          ...h,
          accent: null,
          tint: { light: [178, 253, 249], dark: null },
          states: [],
          charts: [{ light: 0x14a469, dark: null }],
        }),
      },
      // A random run on 0.95.1 (seed -609047880): no tint at #befaf9's hue both clears the panes and keeps the bare state
      // #e66100 at 3:1 on the soft surface, so the tint's fix has to move the state under 3:1 and the state needs a fix too.
      {
        name: 'a tint fix that has to break a passing state',
        enters: ['refused tint, another colour passing'],
        build: (h: History): History => ({
          ...h,
          accent: null,
          tint: { light: [190, 250, 249], dark: null },
          states: [{ key: 'open', light: 0xe66100, dark: null }],
          charts: [],
        }),
      },
    ],
  },
  resolve: fileWithBare,
  model: () => [] as string[],
  driver: (file, observe) => {
    const v = validateTheme(file)
    observe('reach', v.ok ? 'valid' : 'refused')
    const fixes = [...v.errors, ...v.warnings].filter((p) => p.fix?.startsWith('#'))
    if (
      v.errors.some((e) => e.path.startsWith('brand.tint.') && e.fix) &&
      v.errors.some((e) => !e.path.startsWith('brand.tint.') && e.fix)
    )
      observe('reach', 'refused tint and another fix')
    const others = ['accent', 'states', 'charts'].some((k) => (file.brand as any)[k] !== undefined)
    if (
      v.errors.some((e) => e.path.startsWith('brand.tint.') && e.fix) &&
      others &&
      !v.errors.some((e) => !e.path.startsWith('brand.tint.'))
    )
      observe('reach', 'refused tint, another colour passing')
    let fixed: unknown = file
    for (const p of fixes) fixed = writeAt(fixed, p.path, p.fix)
    observe(
      'after',
      validateTheme(fixed)
        .errors.map((e) => `${e.path} ${e.code}`)
        .sort(),
    )
  },
  check: (_f, o, expected) =>
    differs('after', 'L8 fixes converge', get(o, 'after')[0], expected) ?? pass,
  calibrations: [
    {
      name: 'a fix that still fails',
      law: 'L8 fixes converge',
      history: { constructed: 'a refused tint under a refused accent' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'after'
            ? { ...x, value: ['brand.accent.light theme.accent.contrast'] }
            : x,
        ),
    },
  ],
})
