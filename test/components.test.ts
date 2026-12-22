// The component layer stays on the roles: no colour literal outside the tokens (the Google button's
// colours are Google's and live in google-button.css), no type size off the ladders, no duration,
// shadow or line-height that is not a token (D-27), media queries at the breakpoints, and every class
// the HTML helpers write has a rule.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { brandGuidePage } from '../demo/brand-guide.ts'
import { brandOnePage } from '../demo/brand-onepage.ts'
import { demoPage, standardPages } from '../demo/index.ts'
import { PHONE_WIDTH, RICH_SLOTS, SMALL_SIZES } from '../src/audit/audit.ts'
import { model } from '../src/emit.ts'

const root = join(import.meta.dirname, '..')
const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '')
const css = readFileSync(join(root, 'css/components.css'), 'utf8')
const code = strip(css)
// The shadcn preset (D-33) is held to the same rules as the component layer.
const shadcn = strip(readFileSync(join(root, 'css/shadcn.css'), 'utf8'))
// So are the marketing and slide classes (D-295); what holds for that file alone is in marketing-css.test.ts.
const sheets: [string, string][] = [
  ['css/components.css', code],
  ['css/shadcn.css', shadcn],
  ['css/marketing.css', strip(readFileSync(join(root, 'css/marketing.css'), 'utf8'))],
]

test.each(sheets)('%s: no hex, rgb(), hsl() or named colour literals', (_file, code) => {
  expect(code.match(/#[0-9a-f]{3,8}\b/gi)).toBeNull()
  expect(code.match(/\b(rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/gi)).toBeNull()
  // Keywords that are colours (transparent and currentColor are not a palette).
  expect(code.match(/:\s*(white|black|red|blue|green|gray|grey)\b/gi)).toBeNull()
})

test.each(sheets)('%s: type sizes come from the two ladders', (_file, code) => {
  const sizes = [...code.matchAll(/font(?:-size)?:[^;]*?\b(\d+(?:\.\d+)?)px/g)].map((m) => m[1])
  expect(sizes).toEqual([])
})

test.each(sheets)('%s: radii come from the tokens, or are a pill', (_file, code) => {
  for (const m of code.matchAll(/border-radius:\s*([^;]+);/g))
    expect(m[1]).toMatch(/^(var\(--radius-(control|button|card|input|panel|tile)\)|999px)$/)
})

// D-155: one control radius. The control rules take --radius-control, never the deprecated aliases (--radius-button and
// --radius-input are 3 px too, kept one release for products); a read-only tag and a badge stay pills, a pressable chip does not.
test('every control rule takes --radius-control (D-155)', () => {
  const radiusOf = (selector: RegExp) => {
    const m = new RegExp(`${selector.source}\\s*\\{[^}]*?border-radius:\\s*([^;]+);`).exec(code)
    expect(m, selector.source).not.toBeNull()
    return m![1]
  }
  for (const s of [
    // D-264: the bare button rule skips a shadcn part in an island\n    /\n {2}button:where\(:not\(\[data-forspring-ui\] \[data-slot\]\)\):where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\)/,
    /textarea:where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\)/,
    /\n {2}\.button/,
    /::file-selector-button/,
    /\n {2}\.chip/,
    /\n {2}\.segmented-options/,
    /\n {2}\.switcher > summary/,
    /\n {2}\.strip-action/,
    /\n {2}\.mc-field/,
  ])
    expect(radiusOf(s), s.source).toBe('var(--radius-control)')
  expect(code).toContain('--lang-switch-radius: var(--radius-control);')
  expect(radiusOf(/\n {2}\.tag/)).toBe('999px')
  expect(radiusOf(/\n {2}\.badge/)).toBe('999px')
  // the alias names only on surfaces that are no control, never on a field's or a button's rule
  expect(code).not.toMatch(/var\(--radius-input\)/)
  const gsi = readFileSync(join(root, 'css/google-button.css'), 'utf8')
  expect(gsi).toMatch(/\.gsi \{[^}]*border-radius: var\(--radius-control\);/)
  expect(gsi).toMatch(
    /\.gsi \{[^}]*\bheight: var\(--control-height\);[^}]*min-height: var\(--control-height\);/,
  )
})

test('both layers are declared in order, and every rule sits in one', () => {
  expect(
    code
      .trimStart()
      .startsWith(
        '@layer theme, base, components, utilities, forspring-shadcn, forspring.base, forspring.components;',
      ),
  ).toBe(true)
  const outside = code
    .replace(/@layer forspring\.(base|components) \{[\s\S]*$/, '')
    .replace(
      '@layer theme, base, components, utilities, forspring-shadcn, forspring.base, forspring.components;',
      '',
    )
  expect(outside.trim()).toBe('')
})

test('every class in the demo page and the standard pages has a rule', () => {
  const html = demoPage() + Object.values(standardPages()).join('')
  const used = new Set([...html.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1]!.split(/\s+/)))
  const gsi = readFileSync(join(root, 'css/google-button.css'), 'utf8')
  // The demo's own layout, the mark's parts (styled as .brand .mark .fill), and data-state's "empty",
  // which is the plain state and only names the kind for a product's own rules; likewise the bar menus'
  // and standard pages' kinds (D-17), hooks for a product's own rules.
  const demoOnly = [
    'demo-controls',
    'demo-row',
    'demo-head',
    'demo-grid',
    'demo-two',
    'demo-toasts',
    'demo-phone',
    'demo-icons',
    'mark',
    'fill',
    'coil',
    'empty',
    'org-switcher',
    'product-switcher',
    'choose-org',
    'org-picker',
    'no-org',
    'refused',
  ]
  // The button inventory's own table (inv-*, demo/buttons.ts) is styled on its page; so is the brand guide's layout (bg-*,
  // demo/brand-guide.ts, D-120), and its one-page summary's (op-*, demo/brand-onepage.ts, D-131), each class with a rule in
  // its page's own <style>.
  const ownStyle = (page: string) =>
    [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('')
  const guideStyle = ownStyle(brandGuidePage())
  const sheetStyle = ownStyle(brandOnePage())
  const styledHere = (c: string) =>
    (c.startsWith('bg-') && new RegExp(`\\.${c}\\b`).test(guideStyle)) ||
    (c.startsWith('op-') || c === 'op' ? new RegExp(`\\.${c}(?![\\w-])`).test(sheetStyle) : false)
  const missing = [...used].filter(
    (c) =>
      !demoOnly.includes(c) &&
      !c.startsWith('inv-') &&
      !styledHere(c) &&
      !new RegExp(`\\.${c}\\b`).test(css + gsi),
  )
  expect(missing).toEqual([])
})

// D-14: every margin, padding, gap and inset is a space token, 0 or auto. The audit checks the
// rendered page; this checks the rules a page may not happen to show.
test.each(sheets)(
  '%s: spacing comes from the 4px scale: no px literal in a margin, padding, gap or inset',
  (_file, code) => {
    const props =
      /^\s*(margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left)(-[a-z-]+)?:\s*([^;]+);/gm
    const off: string[] = []
    for (const m of code.matchAll(props)) {
      // A negative space step (-4px) is on the grid; the skip link's -9999px parks it off screen.
      for (const px of m[3]!.matchAll(/(-?\d+(?:\.\d+)?)px/g)) {
        const v = Number(px[1])
        if (v !== -9999 && v % 4 !== 0) off.push(`${m[1]}${m[2] ?? ''}: ${m[3]}`)
      }
    }
    expect(off).toEqual([])
  },
)

test('inputs, selects and buttons take their height from the control tokens', () => {
  const rule = (sel: string) => {
    const i = code.indexOf(`${sel} {`)
    expect(i, sel).toBeGreaterThan(-1)
    return code.slice(i, code.indexOf('}', i))
  }
  // D-109: the box is for a class-less button and ui's own classes, not for every button
  expect(code).toMatch(
    /button:is\(:not\(\[class\]\), [^)]*\)(?::where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\))? \{\s*min-height: var\(--control-height\);/,
  )
  expect(
    rule(
      '  button:where(:not([data-forspring-ui] [data-slot])):where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)',
    ),
  ).not.toContain('min-height')
  expect(rule('  .button')).toContain('min-height: var(--control-height);')
  // D-111: a field's box is for a class-less field and ui's .small, not for every input
  expect(code).toMatch(
    /:is\(input, select, textarea\):where\(:not\(\[class\]\), \.small\)(?::where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\))? \{\s*min-height: var\(--control-height\);/,
  )
  expect(
    rule(
      '  input:where(:not([role="switch"])):where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *),\n  select:where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *),\n  textarea:where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)',
    ),
  ).not.toContain('min-height')
  expect(rule('  :is(button, .button).small')).toContain('min-height: var(--control-height-small);')
  expect(rule('  :is(input, select).small')).toContain('min-height: var(--control-height-small);')
  expect(code).toContain('min-height: var(--control-touch);')
})

test('the select draws its chevron without an image request', () => {
  const i = code.indexOf(
    '  select:where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *) {',
  )
  const select = code.slice(i, code.indexOf('}', i))
  expect(select).toContain('appearance: none;')
  expect(code).toMatch(
    /select:where\(:not\(\[class\]\), \.small\)(?::where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\))? \{\s*padding-inline-end: var\(--space-8\);/,
  )
  expect(select).toMatch(/linear-gradient\([^;]*var\(--muted-foreground\)/)
  expect(code).not.toMatch(/url\(/)
})

// D-27: motion, elevation and leading are tokens, as spacing is (D-14).
test.each(sheets)(
  '%s: durations come from the motion tokens: no bare 0.15s or 1.4s',
  (file, sheet) => {
    // The one exception (D-75): the org list's arming second is not motion. It moves nothing and must hold
    // under reduced motion, where every motion token is 0s, so it is written out, in exactly these two places.
    const code = sheet.replace(/animation: forspring-arm 1s step-end both( !important)?;/g, '')
    expect(
      sheet.match(/animation: forspring-arm 1s step-end both( !important)?;/g)?.length ?? 0,
    ).toBe(file.endsWith('components.css') ? 2 : 0)
    expect(code.match(/(?<![\w-])\d*\.?\d+m?s\b/g)).toBeNull()
    // Easing is a token or a keyword; a cubic-bezier() written here would be a curve no token names.
    expect(code).not.toMatch(/cubic-bezier\(/)
    for (const m of code.matchAll(/(?:transition|animation)(?:-duration)?:\s*([^;]+);/g)) {
      if (/^none\b/.test(m[1]!)) continue
      expect(m[1], m[0]).toMatch(/var\(--motion-duration-[a-z]+\)/)
    }
  },
)

test('reduced motion stops everything', () => {
  const i = code.indexOf('@media (prefers-reduced-motion: reduce)')
  expect(i).toBeGreaterThan(-1)
  const block = code.slice(i, code.indexOf('}\n  }', i))
  expect(block).toContain('transition: none !important;')
  expect(block).toContain('animation: none !important;')
})

test.each(sheets)(
  "%s: a box-shadow is an elevation token, none, or a 2 to 3px rule along an item's foot",
  (_file, code) => {
    const off: string[] = []
    for (const m of code.matchAll(/box-shadow:\s*([^;]+);/g)) {
      const v = m[1]!.trim()
      if (/^var\(--shadow-(raised|overlay)\)$/.test(v) || v === 'none') continue
      // The accent's rule under a chosen tab or bar-nav page: a solid inset line along the foot, no blur.
      // Never at an item's side (D-46: no inline-start active bar), so the x offset is 0.
      const edge = /^inset (-?\d+)(?:px)? (-?\d+)(?:px)? 0 var\(--[a-z-]+\)$/.exec(v)
      if (edge && Number(edge[1]) === 0 && Math.abs(Number(edge[2])) <= 3) continue
      off.push(v)
    }
    expect(off).toEqual([])
  },
)

test.each(sheets)(
  "%s: no coloured edge at an item's side (D-46): an inline-start border is a 1px divider in --input or --border",
  (_file, code) => {
    const off = [...code.matchAll(/border-(?:inline-start|left)(?:-width|-color)?:\s*([^;]+);/g)]
      .map((m) => m[1]!.trim())
      .filter((v) => !/^(0|none|1px solid var\(--(input|border)\))$/.test(v))
    expect(off).toEqual([])
  },
)

test.each(sheets)(
  "%s: every line-height is a leading token or a control's line box, never a bare number",
  (_file, code) => {
    const values = [
      ...[...code.matchAll(/line-height:\s*([^;]+);/g)].map((m) => m[1]!.trim()),
      // The font shorthand's size/line-height.
      ...[...code.matchAll(/\bfont:[^;]*?\)\s*\/\s*([^\s;]+(?:\([^;]*?\))?)/g)].map((m) =>
        m[1]!.trim(),
      ),
    ]
    expect(values.length).toBeGreaterThan(_file === 'css/components.css' ? 40 : 10)
    const off = values.filter(
      (v) =>
        !/^(var\(--(leading-[a-z0-9-]+|_control-line(-small)?|space-\d+)\)|calc\(.*\))$/.test(v),
    )
    expect(off).toEqual([])
    // A leading named here is one the tokens define.
    const m = model(join(root, 'tokens'))
    const names = new Set([
      'solid',
      ...Object.entries(m.leading).flatMap(([ladder, steps]) =>
        typeof steps === 'number' ? [] : Object.keys(steps).map((k) => `${ladder}-${k}`),
      ),
    ])
    for (const v of values) {
      const lead = /^var\(--leading-([a-z0-9-]+)\)$/.exec(v)
      if (lead) expect(names, v).toContain(lead[1])
    }
  },
)

// A media query cannot read a custom property, so the widths are px here, held to the tokens.
test.each(sheets)(
  "%s: every media query width is a breakpoint token, and the audit's phone is the phone",
  (_file, code) => {
    const m = model(join(root, 'tokens'))
    const widths = [...code.matchAll(/@media[^{]*\((?:max|min)-width:\s*(\d+)px\)/g)].map((x) =>
      Number(x[1]),
    )
    expect(widths.length).toBeGreaterThan(0)
    for (const w of widths) expect(Object.values(m.breakpoint), `${w}px`).toContain(w)
    expect(widths).toContain(m.breakpoint.phone)
    expect(PHONE_WIDTH).toBe(m.breakpoint.phone)
  },
)

// --- The shadcn preset (D-33) --------------------------------------------------------------------

// Each rule block of shadcn.css: its selectors, its declarations, and whether it sits in @media.
function rules(
  text: string,
): { selectors: string[]; decls: Map<string, string>; media: boolean }[] {
  const out: { selectors: string[]; decls: Map<string, string>; media: boolean }[] = []
  const m = text.indexOf('@media')
  const mediaEnd =
    m === -1
      ? -1
      : (() => {
          let depth = 0
          for (let i = text.indexOf('{', m); i < text.length; i++) {
            if (text[i] === '{') depth++
            else if (text[i] === '}' && --depth === 0) return i
          }
          return text.length
        })()
  for (const b of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decls = new Map(
      [...b[2]!.matchAll(/([a-z-]+):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()]),
    )
    // Split the selector list on its top-level commas, not those inside :is().
    const selectors: string[] = []
    let depth = 0
    let cur = ''
    for (const ch of b[1]!) {
      if (ch === '(') depth++
      else if (ch === ')') depth--
      if (ch === ',' && depth === 0) selectors.push(cur.trim()), (cur = '')
      else cur += ch
    }
    selectors.push(cur.trim())
    out.push({ selectors, decls, media: m !== -1 && b.index! > m && b.index! < mediaEnd })
  }
  return out
}

test("shadcn.css: one layer, declared after Tailwind's four, and every rule sits in it", () => {
  expect(
    shadcn
      .trimStart()
      .startsWith(
        '@layer theme, base, components, utilities, forspring-shadcn, forspring.base, forspring.components;',
      ),
  ).toBe(true)
  const outside = shadcn
    .replace(/@layer forspring-shadcn \{[\s\S]*$/, '')
    .replace(
      '@layer theme, base, components, utilities, forspring-shadcn, forspring.base, forspring.components;',
      '',
    )
  expect(outside.trim()).toBe('')
})

test("shadcn.css sets on each slot exactly what the audit's RICH_SLOTS checks", () => {
  const all = rules(shadcn)
  const on = (sel: string, media = false) => {
    const decls = new Map<string, string>()
    for (const r of all)
      if (r.media === media && r.selectors.includes(sel))
        for (const [k, v] of r.decls) decls.set(k, v)
    return decls
  }
  const textVar = (step: string) => `var(--text-${step.replace('.', '-')})`
  const smallSel = (slot: string) =>
    all.find(
      (r) =>
        !r.media &&
        r.selectors.some(
          (x) =>
            x.startsWith(`[data-slot="${slot}"]:is(`) &&
            SMALL_SIZES.slice(0, 2).every((z) => x.includes(`[data-size="${z}"]`)),
        ),
    )
  for (const [slot, spec] of Object.entries(RICH_SLOTS)) {
    const d = on(`[data-slot="${slot}"]`)
    expect(d.get('border-radius'), slot).toBe(
      spec.radius === undefined
        ? undefined
        : spec.radius === 'pill'
          ? '999px'
          : `var(--radius-${spec.radius})`,
    )
    expect(d.get('min-height'), slot).toBe(
      spec.height === undefined
        ? undefined
        : spec.height === 'control'
          ? 'var(--control-height)'
          : `var(--${spec.height.replace('.', '-')})`,
    )
    expect(d.get('font-size'), slot).toBe(spec.text === undefined ? undefined : textVar(spec.text))
    if (spec.height === 'control') {
      // Under the phone breakpoint every size reaches the touch floor.
      expect(on(`[data-slot="${slot}"]`, true).get('min-height'), slot).toBe('var(--control-touch)')
    }
    if (spec.small) {
      const r = smallSel(slot)
      expect(r, `${slot} small`).toBeDefined()
      expect(r!.decls.get('min-height')).toBe('var(--control-height-small)')
      expect(r!.decls.get('font-size')).toBe(textVar(spec.small))
    }
  }
  // And the other way: a slot shadcn.css gives a radius, height or size is one the audit checks.
  const set = all
    .filter((r) => ['border-radius', 'min-height', 'font-size'].some((k) => r.decls.has(k)))
    .flatMap((r) => r.selectors.map((x) => /^\[data-slot="([^"]+)"\]/.exec(x)?.[1]))
  expect(set.filter((x) => x !== undefined && !(x in RICH_SLOTS))).toEqual([])
})

// The anchored menus and their fallback key on one exact condition (D-41), which the audit's
// withoutAnchorPositioning() rewrites to show the fallback in a Chromium. If the CSS's wording drifts,
// the rewrite would silently miss and the fallback test would audit the anchored menus instead.
test('the anchor condition appears exactly twice in components.css, and the rewrite removes both', async () => {
  const { ANCHOR_SUPPORTS, withoutAnchorPositioning } = await import('../src/audit/audit.ts')
  const css = readFileSync(new URL('../css/components.css', import.meta.url), 'utf8')
  expect(css.split(ANCHOR_SUPPORTS).length - 1).toBe(2)
  expect(css).toContain(`@supports not (${ANCHOR_SUPPORTS})`)
  const without = withoutAnchorPositioning(css)
  expect(without).not.toContain(ANCHOR_SUPPORTS)
  expect(without).toContain('@supports not ((forspring-no-anchor: 1))')
  // A minified build drops the spaces; the rewrite still finds both (lead-bench, apps/shell's client.css).
  const min =
    '@supports (position-area:block-end) and (anchor-scope:all){a{b:c}}@supports not ((position-area:block-end)and (anchor-scope:all)){d{e:f}}'
  expect(withoutAnchorPositioning(min)).toBe(
    '@supports (forspring-no-anchor: 1){a{b:c}}@supports not ((forspring-no-anchor: 1)){d{e:f}}',
  )
})

// D-48: the strip's words are its own ink on the amber; the page's strong colour (light in the dark
// theme) must not reach them.
test("the strip's bold lead inherits the strip's ink", () => {
  const i = code.indexOf('.strip strong {')
  expect(i).toBeGreaterThan(-1)
  expect(code.slice(i, code.indexOf('}', i))).toContain('color: inherit;')
})

// D-52: the removable tag's x is a 24 px target. D-65: on a phone the touch floor's box overhangs by
// negative margins, so the pill keeps a tag's size.
test("the removable tag's x is 24 px, and the touch floor on a phone without growing the pill", () => {
  const block = (from: number, sel: string) => {
    const i = code.indexOf(`${sel} {`, from)
    expect(i, sel).toBeGreaterThan(-1)
    return code.slice(i, code.indexOf('}', i))
  }
  expect(block(0, '.tag-remove')).toContain('width: var(--space-6);')
  expect(block(0, '.tag-remove')).toContain('min-height: var(--space-6);')
  const phone = code.indexOf('@media (max-width: 560px) {\n    .wrap')
  expect(block(phone, '.tag-remove')).toContain('width: var(--control-touch);')
  expect(block(phone, '.tag-remove')).toContain('margin: calc(-1 * var(--space-2));')
})

// D-134: running text sets at most the measure, and wraps without a lone last word. A bare paragraph takes both (with the data-kit
// guard, D-112), so every page's paragraphs are right with no class; .prose holds a block of running text (lists, quotes, a
// description list, a rendered document) to the same measure.
test('a paragraph sets at most --layout-measure and wraps pretty; .prose holds a block to the measure', () => {
  const block = (sel: string) => {
    const i = code.indexOf(`${sel} {`)
    expect(i, sel).toBeGreaterThan(-1)
    return code.slice(i, code.indexOf('}', i))
  }
  const p = block('p:where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)')
  expect(p).toContain('max-inline-size: var(--layout-measure);')
  expect(p).toContain('text-wrap: pretty;')
  expect(block('.prose')).toContain('max-inline-size: var(--layout-measure);')
})

// D-162: the kit sets where lines break: headings balance, running text pretty. The audit's text-wrap rule reads the computed value on
// the demo; here the source says which elements and classes carry it.
test('headings and the kit title classes balance; running text, descriptions and quotes set pretty (D-162)', () => {
  const guard = ':where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *)'
  const rule = (sel: string) => {
    const i = code.indexOf(`${sel} {`)
    expect(i, sel).toBeGreaterThan(-1)
    return code.slice(i, code.indexOf('}', i))
  }
  expect(rule(`h1${guard},\n  h2${guard},\n  h3${guard}`)).toContain('text-wrap: balance;')
  expect(rule(`h4${guard},\n  h5${guard},\n  h6${guard}`)).toContain('text-wrap: balance;')
  expect(rule(`li${guard},\n  dd${guard},\n  figcaption${guard},\n  blockquote${guard}`)).toContain(
    'text-wrap: pretty;',
  )
  // the classed ones sit in the components layer (the base layer holds bare elements only, test/data-kit.test.ts)
  expect(
    rule(
      '.notice-title,\n  .data-state-title,\n  .dialog-title,\n  .sheet-title,\n  .approval-title',
    ),
  ).toContain('text-wrap: balance;')
  expect(rule('.hint,\n  .notice-body,\n  .approval-summary')).toContain('text-wrap: pretty;')
})

// D-162: a rich app loads theme.css and shadcn.css, never components.css, so shadcn.css carries the same two base lines, in the base layer.
test('shadcn.css balances headings and sets running text pretty, in the base layer (D-162)', () => {
  const shadcn = readFileSync(join(import.meta.dirname, '..', 'css/shadcn.css'), 'utf8')
  const base = shadcn.slice(shadcn.indexOf('@layer base {'))
  expect(base.startsWith('@layer base {')).toBe(true)
  const rule = (sel: string) => {
    const i = base.indexOf(`${sel} {`)
    expect(i, sel).toBeGreaterThan(-1)
    return base.slice(i, base.indexOf('}', i))
  }
  expect(rule(':where(h1, h2, h3, h4, h5, h6)')).toContain('text-wrap: balance;')
  expect(rule(':where(p, li, dd, figcaption, blockquote)')).toContain('text-wrap: pretty;')
})

describe('the touch floor is the hit area (D-138)', () => {
  const css = readFileSync(join(import.meta.dirname, '..', 'css/components.css'), 'utf8')
  test("the phone's drawn 44px box excludes small, ghost and icon-only buttons; their hit area is an out-of-flow ::after", () => {
    const phone = css.slice(css.indexOf('@media (max-width: 560px) {\n    .wrap'))
    expect(phone).toContain(
      '.row-menu, .bare):not(.small, .ghost, .icon-only, .row-menu, .tooltip-trigger):where(',
    )
    expect(phone).toContain(
      '.button:not(.small, .ghost, .icon-only, .row-menu)):not(.switch, .gsi)',
    )
    expect(phone).not.toMatch(
      /:is\(button, \.button\)\.icon-only\.small \{\s*min-inline-size: var\(--control-touch\)/,
    )
    expect(css).toMatch(
      /@media \(pointer: coarse\), \(max-width: 560px\) \{[\s\S]*?::after,\s*button:is\(\.switch, \.gsi, \.tooltip-trigger\)::after,\s*\.chip::after,\s*\.back::after,\s*footer a[^{]*::after \{\s*content: "";\s*position: absolute;\s*inset-block: min\(0%, calc\(\(100% - var\(--control-touch\)\) \/ 2\)\);\s*[\s\S]*?inset-inline: max\(calc\(-0\.5 \* var\(--rhythm-actions\)\), min\(0%, calc\(\(100% - var\(--control-touch\)\) \/ 2\)\)\);/,
    )
  })
  test("a row's folded actions has no border on touch", () => {
    expect(css).toMatch(
      /:is\(button, \.button\)\.row-menu \{\s*border-color: transparent;\s*background: transparent;/,
    )
  })
})

// D-197: the single-choice listbox for an app that draws its own Select. The trigger takes the native select's field look, the
// panel the menu's surface, the rows the menu's row box; the chosen row is never colour alone.
describe('the select trigger and listbox (D-197)', () => {
  const block = (sel: string) => {
    const i = code.indexOf(`  ${sel} {`)
    expect(i, sel).toBeGreaterThan(-1)
    return code.slice(i, code.indexOf('\n  }', i))
  }

  test('the trigger has the field box, the chevron and the control corner', () => {
    const t = block('button.select-trigger')
    expect(t).toContain('min-height: var(--control-height);')
    expect(t).toContain('border: 1px solid var(--input);')
    expect(t).toContain('border-radius: var(--radius-control);')
    expect(t).toMatch(/linear-gradient\([^;]*var\(--muted-foreground\)/)
    expect(block('button.select-trigger.small')).toContain(
      'min-height: var(--control-height-small);',
    )
  })

  test('invalid is the danger border, disabled and the placeholder are muted', () => {
    expect(code).toMatch(
      /button\.select-trigger\[aria-invalid="true"\][^{]*\{\s*border-color: var\(--danger\);/,
    )
    expect(block('button.select-trigger:disabled')).toContain('color: var(--muted-foreground);')
    expect(code).toMatch(
      /button\.select-trigger\[data-placeholder\][^{]*\{\s*color: var\(--muted-foreground\);/,
    )
  })

  test('the listbox is the menu panel surface and scrolls past eight rows', () => {
    const p = block('.select-listbox')
    for (const d of [
      'background: var(--popover);',
      'border-radius: var(--radius-card);',
      'box-shadow: var(--shadow-overlay);',
      'padding: var(--space-1);',
      'overflow-y: auto;',
    ])
      expect(p, d).toContain(d)
    expect(p).toContain('max-block-size: calc(8 * var(--control-height-small)')
    expect(code).toMatch(/\.select-listbox \{\s*max-block-size: calc\(8 \* var\(--control-touch\)/)
  })

  test('a row has the menu row box; chosen is a check mark and weight, disabled is muted, active is the wash', () => {
    const o = block('.select-option')
    expect(o).toContain('min-height: var(--control-height-small);')
    expect(o).toContain('border-radius: var(--radius-control);')
    expect(code).toMatch(/\.select-option\[aria-selected="true"\]::before \{\s*content: "✓";/)
    expect(code).toMatch(/\.select-option\[aria-selected="true"\] \{\s*font-weight: 600;/)
    expect(code).toMatch(
      /\.select-option\[aria-disabled="true"\] \{\s*color: var\(--muted-foreground\);/,
    )
    expect(code).toMatch(/\.select-option\[data-active\],[^{]*\{\s*background: var\(--muted\);/)
    expect(code).toMatch(
      /\.menu-item:is\(:hover, :focus-visible\) \{\s*background: var\(--muted\);/,
    )
  })

  test('the demo draws every state, in its own section', () => {
    const page = demoPage()
    for (const s of [
      'class="select-trigger"',
      'class="select-trigger small"',
      'aria-expanded="true"',
      'aria-invalid="true"',
      'role="listbox"',
      'role="option"',
      'aria-selected="true"',
      'aria-disabled="true"',
      'data-active',
    ])
      expect(page, s).toContain(s)
    const heads = [...page.matchAll(/<section id="([^"]+)"><h2>/g)].map((m) => m[1])
    // Where it sits is test/demo-order.test.ts's (D-199): later sections follow it (D-236's bar on a phone).
    expect(heads).toContain('select-listbox')
  })
})

describe('D-237: footer links and .back take the touch floor through a hit area', () => {
  test('lists footer a and .back in the hit-area block of D-138', () => {
    const block = css.slice(css.indexOf('The hit area (D-138)'))
    expect(block).toMatch(/\.back::after/)
    expect(block).toMatch(/footer a:where\([^)]*\)[^{]*::after/)
  })
})
