// D-264: kit-class (D-117) leaves alone the parts of ui's own blocks that wear ui's class outside an island on purpose. The list is
// closed and lives in kitLeak's body (src/audit/basics-measures.ts, BLOCK_PARTS), which runs inside Chromium as source text, so this
// test reads it from the function's text. It holds the list to exactly what the blocks render: every element that wears one of ui's
// classes outside an island in a [data-kit] app, drawn by a block, is one of the list's parts, and every part is drawn by a block.
// The blocks are drawn from their demo pages (dist/demo/blocks/, every block in every state the demo shows, each page read as a
// [data-kit] app) and the recipe's page, minus the demo's own frame (the `section.card` each demo section sits in).

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window } from 'happy-dom'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { kitLeak } from '../src/audit/basics-measures.ts'
import { RefusedState } from '../src/blocks/refused-state.ts'

const root = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

/** BLOCK_PARTS as kitLeak's text has it: one selector per string. */
function blockParts(): string[] {
  const src = kitLeak.toString()
  const start = src.indexOf('BLOCK_PARTS = [')
  const end = src.indexOf('].join(', start)
  expect(start, 'kitLeak declares BLOCK_PARTS').toBeGreaterThan(-1)
  expect(end).toBeGreaterThan(start)
  return [...src.slice(start + 'BLOCK_PARTS = ['.length, end).matchAll(/['"]([^'"]+)['"]/g)].map(
    (m) => m[1]!,
  )
}

/** ui's class names: every class selector in components.css (its two layers are all class and element rules). */
const KIT = new Set(
  [...read('dist/components.css').matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]!),
)

type Worn = { page: string; el: Element; cls: string }

/** The elements outside an island, in the kit, that wear one of ui's classes, with the page they are on. */
function worn(page: string, html: string): Worn[] {
  const w = new Window()
  w.document.write(html)
  // a demo page that is not a [data-kit] app is read as one: the blocks are the same
  if (!w.document.querySelector('[data-kit]')) w.document.body.setAttribute('data-kit', '')
  const out: Worn[] = []
  for (const el of w.document.querySelectorAll('[data-kit] *')) {
    if (!el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit')) continue
    // the demo's own frame around each section (demo/blocks.ts, blocks-3a.ts, blocks-4a.ts, blocks-4b.ts), not a block
    if (el.matches('main > section.card')) continue
    for (const cls of el.classList)
      if (KIT.has(cls)) out.push({ page, el: el as unknown as Element, cls })
  }
  return out
}

describe("kit-class leaves the blocks' own parts alone (D-264)", () => {
  const parts = blockParts()
  const pages = readdirSync(join(root, 'dist/demo/blocks')).map((f) => `dist/demo/blocks/${f}`)
  const all = [
    ...pages.flatMap((p) => worn(p, read(p))),
    ...worn('test/fixtures/recipe-app.html', read('test/fixtures/recipe-app.html')),
    // RefusedState with an icon of the app's own: the block puts it in the kit's span.icon
    ...worn(
      'RefusedState with icon',
      `<div data-kit="">${renderToStaticMarkup(h(RefusedState, { reason: 'role_too_low', lang: 'en', icon: '!' }))}</div>`,
    ),
  ]

  test('the list is the ten parts the blocks draw: AppShell, the hidden words, the icons, the spinner and RefusedState', () => {
    expect(parts).toEqual([
      'a.skip',
      'main#main.wrap',
      'caption.visually-hidden',
      'span.visually-hidden',
      'svg.icon',
      'span.spinner',
      '[data-slot=refused-state].notice.warning',
      '[data-slot=refused-state] > span.icon',
      '[data-slot=refused-state] > .notice-body',
      '[data-slot=refused-state] > .notice-body > .notice-title',
    ])
  })

  test("every element a block draws with ui's class outside an island is one of the list's parts", () => {
    const selector = parts.join(', ')
    const outside = all.filter((x) => !x.el.matches(selector))
    expect(outside.map((x) => `${x.page}: ${x.el.tagName.toLowerCase()}.${x.cls}`)).toEqual([])
    // and the walk saw the blocks at all
    expect(all.length).toBeGreaterThan(20)
  })

  test('every part on the list is drawn by a block', () => {
    const unused = parts.filter((p) => !all.some((x) => x.el.matches(p)))
    expect(unused).toEqual([])
  })
})
