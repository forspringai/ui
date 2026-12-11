// D-111: a field's box (min-height, padding, border), a section's rhythm margin and the .go link belong to class-less elements and to the
// classes ui puts on its own. This keeps those lists in components.css complete: every class on an <input>, <select>, <textarea> or <section>
// that ui draws is in them, and none is listed that ui never draws.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const css = readFileSync(join(root, 'css/components.css'), 'utf8')
const list = (re: RegExp, what: string) => {
  const m = css.match(re)
  expect(m, what).not.toBeNull()
  return new Set(
    m![1]!
      .split(',')
      .map((c) => c.trim().replace(/^\./, ''))
      .filter(Boolean),
  )
}
const fieldList = list(
  /:is\(input, select, textarea\):where\(:not\(\[class\]\), ([^)]*)\)(?::where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\))? \{/,
  'the field box rule',
)
const sectionList = list(
  /:is\(section\):where\(:not\(\[class\]\), ([^)]*)\)(?::where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\))? \{/,
  'the section rhythm rule',
)

const files = () => {
  const dir = join(root, 'dist/demo')
  return [
    ...readdirSync(dir)
      .filter((f) => f.endsWith('.html'))
      .map((f) => join(dir, f)),
    ...readdirSync(join(dir, 'pages')).map((f) => join(dir, 'pages', f)),
  ]
}
const classesOn = (tags: string[]) => {
  const out = new Set<string>()
  const re = new RegExp(`<(?:${tags.join('|')})\\b[^>]*?\\sclass="([^"]*)"`, 'g')
  for (const f of files())
    for (const m of readFileSync(f, 'utf8').matchAll(re))
      for (const c of m[1]!.split(/\s+/)) if (c) out.add(c)
  return out
}
const source = readdirSync(join(root, 'src'))
  .filter((f) => f.endsWith('.ts'))
  .map((f) => readFileSync(join(root, 'src', f), 'utf8'))
  .join('\n')

describe('the field and section lists (D-111)', () => {
  test("every class ui puts on a field is in the field box list, except the visually hidden radios the connect panel and segmented() draw, and the input inside multiCombobox()'s box (D-154)", () => {
    expect(
      [...classesOn(['input', 'select', 'textarea'])].filter(
        (c) =>
          !fieldList.has(c) &&
          c !== 'visually-hidden' &&
          c !== 'segmented-input' &&
          c !== 'mc-input',
      ),
    ).toEqual([])
  })
  test('every class ui puts on a section is in the section list', () => {
    expect([...classesOn(['section'])].filter((c) => !sectionList.has(c))).toEqual([])
  })
  test('nothing is listed that ui draws on no such element', () => {
    for (const c of [...fieldList, ...sectionList]) expect(source.includes(c), c).toBe(true)
  })
  test("ui's .card is a section class too: a product's section.card keeps ui's rhythm (SiteSpring's device and OAuth pages)", () => {
    expect(sectionList.has('card')).toBe(true)
  })
  test("a section's rhythm and the later-sibling rhythm name the same sections", () => {
    const lists = [
      ...css.matchAll(
        /section\)?(?::where\(\* ~ section\))?:where\(:not\(\[class\]\), ([^)]*)\)(?::where\(:not\(\[data-kit\] \*\), \[data-forspring-ui\], \[data-forspring-ui\] \*\))? \{/g,
      ),
    ].map((m) => m[1])
    expect(lists).toHaveLength(2)
    expect(lists[1]).toBe(lists[0])
  })
  test("the phone's touch floor for fields names the same scope; .go is a link's rule only", () => {
    expect(css).toMatch(
      /:is\(input, select\):where\(:not\(\[class\]\), \.small\):not\(\[type="checkbox"\], \[type="radio"\]\)/,
    )
    expect(css).toMatch(/\n {2}a\.go \{/)
    expect(css).not.toMatch(/\n {2}\.go \{/)
  })
})
