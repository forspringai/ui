// D-155: one control radius. The built tokens carry --radius-control at 3 px, and the deprecated aliases --radius-button and
// --radius-input (kept one release for products that name them) equal it, in tokens.css, theme.css and tokens.js.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const read = (f: string) => readFileSync(join(root, 'dist', f), 'utf8')
const value = (css: string, name: string) =>
  new RegExp(`${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim()

test('dist/tokens.css has --radius-control: 3px and the two aliases equal to it', () => {
  const css = read('tokens.css')
  expect(css).toContain('--radius-control: 3px;')
  expect(value(css, '--radius-button')).toBe(value(css, '--radius-control'))
  expect(value(css, '--radius-input')).toBe(value(css, '--radius-control'))
  // the surfaces keep theirs
  expect(value(css, '--radius-card')).toBe('6px')
  expect(value(css, '--radius-panel')).toBe('10px')
})

test("dist/theme.css (Tailwind's rounded-control) and tokens.js carry the same", async () => {
  const theme = read('theme.css')
  expect(value(theme, '--radius-control')).toBe('3px')
  expect(value(theme, '--radius-button')).toBe('3px')
  expect(value(theme, '--radius-input')).toBe('3px')
  const { radius } = (await import('../dist/tokens.js')) as unknown as {
    radius: Record<string, number>
  }
  expect(radius).toEqual({ control: 3, tile: 8, button: 3, input: 3, card: 6, panel: 10 })
})

test('tokens/geometry.json: radius.button and radius.input are aliases of radius.control, marked deprecated', () => {
  const g = JSON.parse(readFileSync(join(root, 'tokens/geometry.json'), 'utf8')) as {
    radius: Record<string, { $value: unknown; $description?: string }>
  }
  for (const alias of ['button', 'input']) {
    expect(g.radius[alias]!.$value).toBe('{radius.control}')
    expect(g.radius[alias]!.$description).toMatch(/^Deprecated \(D-155\)/)
  }
})
