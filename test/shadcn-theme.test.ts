// css/shadcn-theme.css: one theme for shadcn/ui and Basecoat/barecn. It imports shadcn.css (the geometry on shadcn's slots), maps Tailwind v4's colour names
// and radius steps onto the family's roles, and gives Basecoat's classes the same box in the same layer.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const theme = readFileSync(join(root, 'css/shadcn-theme.css'), 'utf8')
const tokens = readFileSync(join(root, 'dist/tokens.css'), 'utf8')
const body = theme.replace(/\/\*[\s\S]*?\*\//g, '')

describe('css/shadcn-theme.css', () => {
  test('imports shadcn.css first', () => {
    expect(body.trimStart().startsWith('@import "./shadcn.css";')).toBe(true)
  })

  test('every colour name in @theme maps to a role that tokens.css defines', () => {
    const block = /@theme inline \{([\s\S]*?)\n\}/.exec(body)?.[1] ?? ''
    const colours = [...block.matchAll(/--color-([a-z0-9-]+): var\(--([a-z0-9-]+)\);/g)]
    expect(colours.length).toBeGreaterThanOrEqual(31)
    for (const [, name, role] of colours) {
      if (!name?.startsWith('sidebar')) expect(role, `--color-${name}`).toBe(name)
      expect(tokens, `role --${role}`).toMatch(new RegExp(`--${role}:`))
    }
  })

  test('radius steps map onto the family radii, never a length', () => {
    const block = /@theme inline \{([\s\S]*?)\n\}/.exec(body)?.[1] ?? ''
    for (const [, v] of block.matchAll(/--radius-[a-z0-9]+: ([^;]+);/g)) {
      expect(v).toMatch(/^var\(--radius-(button|control|card|panel)\)$/)
    }
  })

  test('roles and tokens only: no colour literal', () => {
    expect(body).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/)
  })

  test('every rule outside @theme sits in the one layer forspring-shadcn', () => {
    const rest = body.replace(/@import[^;]*;/, '').replace(/@theme inline \{[\s\S]*?\n\}/, '')
    expect(rest.trim().startsWith('@layer forspring-shadcn {')).toBe(true)
    expect(rest.match(/@layer /g)?.length).toBe(1)
  })

  test("Basecoat's button, field, card and badge get the same box as shadcn's slots", () => {
    for (const sel of ['.btn', '.input', '.textarea', '.card', '.badge', '.alert']) {
      expect(body, sel).toContain(sel)
    }
    expect(body).toContain('min-height: var(--control-height);')
    expect(body).toContain('border-radius: var(--radius-control);')
    expect(body).toContain('outline: 2px solid var(--ring);')
    expect(body).toContain('min-height: var(--control-touch);')
  })

  test('Basecoat button gets the success and warning tones the kit button has (fvm)', () => {
    for (const tone of ['success', 'warning']) {
      expect(body, tone).toContain(`.btn[data-variant="${tone}"] {`)
      expect(body, tone).toContain(`background: var(--${tone});`)
      expect(tokens, `--${tone}`).toContain(`--${tone}:`)
    }
    expect(body).toContain('color: var(--primary-foreground);')
  })

  test('Basecoat button: 8 px gap at every size, destructive in the kit danger colours (audit, 16 Dec)', () => {
    expect(body).toMatch(/\n  \.btn \{\n    gap: var\(--space-2\);/)
    expect(body).toContain('.btn[data-variant="destructive"] {')
    expect(body).toContain('border-color: var(--danger);')
  })

  test('Basecoat alert gets the success and warning tones the kit notice has (t5r, FlowSpring slice 1)', () => {
    expect(body).toContain('.alert[data-variant="success"] {')
    expect(body).toContain('.alert[data-variant="warning"] {')
    expect(body).toContain('background: var(--strip-warn);')
  })

  test('the layer order is one statement in shadcn.css and components.css, the kit layers last', () => {
    const order =
      '@layer theme, base, components, utilities, forspring-shadcn, forspring.base, forspring.components;'
    expect(readFileSync(join(root, 'css/shadcn.css'), 'utf8')).toContain(order)
    expect(readFileSync(join(root, 'css/components.css'), 'utf8')).toContain(order)
  })
})
