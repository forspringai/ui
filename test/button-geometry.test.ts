// D-109: the button box (min-height, padding, border) belongs to a class-less button and to the classes ui puts on its own
// buttons. This keeps that list in components.css complete: every class on a <button> that ui draws is in it.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const css = readFileSync(join(root, 'css/components.css'), 'utf8')
const lists = [...css.matchAll(/button:is\(:not\(\[class\]\), ([^)]*)\)/g)].map((m) =>
  m[1]!.split(',').map((c) => c.trim().replace(/^\./, '')),
)
const listed = new Set(lists[0] ?? [])

/** Every class on a <button> in the built demo (every component, every standard page, the button inventory). */
const demoClasses = () => {
  const dir = join(root, 'dist/demo')
  const files = [
    ...readdirSync(dir)
      .filter((f) => f.endsWith('.html'))
      .map((f) => join(dir, f)),
    ...readdirSync(join(dir, 'pages')).map((f) => join(dir, 'pages', f)),
  ]
  const out = new Set<string>()
  for (const f of files)
    for (const m of readFileSync(f, 'utf8').matchAll(/<button\b[^>]*?\sclass="([^"]*)"/g))
      for (const c of m[1]!.split(/\s+/)) if (c) out.add(c)
  return out
}

describe('the button box list (D-109)', () => {
  test("the base layer's box and the phone's touch floor name the same list", () => {
    expect(lists).toHaveLength(2)
    expect(lists[1]).toEqual(lists[0])
  })
  test("every class ui puts on a button is in components.css's list", () => {
    const missing = [...demoClasses()].filter((c) => !listed.has(c))
    expect(missing).toEqual([])
  })
  test('the list holds no class ui draws on no button', () => {
    const used = demoClasses()
    // not every class shows in the demo (strip-action: a table's action strip); these are the ones the source draws by helper
    const source = readdirSync(join(root, 'src'))
      .filter((f) => f.endsWith('.ts'))
      .map((f) => readFileSync(join(root, 'src', f), 'utf8'))
      .join('\n')
    for (const c of listed) expect(used.has(c) || source.includes(c), c).toBe(true)
  })
  test('a class-less button and a ui class get the box in the base layer; the rule sits in forspring.base', () => {
    const base = css.slice(
      css.indexOf('@layer forspring.base {'),
      css.indexOf('@layer forspring.components {'),
    )
    expect(base).toContain('button:is(:not([class])')
    expect(base).not.toMatch(/\n {2}button \{[^}]*min-height/)
  })
})
