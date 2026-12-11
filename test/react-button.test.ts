// ActionButton and LinkButton (D-161) draw the markup of button() in html.ts: the same classes and attributes for the
// same options. renderToStaticMarkup cannot click; test/react-button-browser.test.ts does.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { type ButtonOptions, button } from '../src/html.ts'
import { ActionButton, LinkButton } from '../src/react.ts'

/** The first tag as a tag name and a sorted attribute map; `disabled` and `disabled=""` are the same. */
function tag(markup: string): { name: string; attrs: Record<string, string> } {
  const m = /^<([a-z]+)((?:\s[^\s=>]+(?:="[^"]*")?)*)\s*>/.exec(markup)
  if (!m) throw new Error(`no tag in ${markup}`)
  const attrs: Record<string, string> = {}
  for (const a of m[2]!.matchAll(/\s([^\s=>]+)(?:="([^"]*)")?/g)) attrs[a[1]!] = a[2] ?? ''
  return { name: m[1]!, attrs: Object.fromEntries(Object.entries(attrs).sort()) }
}
const react = (p: Record<string, unknown>) =>
  tag(renderToStaticMarkup(createElement(ActionButton, p as never)))
const kit = (o: Partial<ButtonOptions>) =>
  tag(String(button({ label: 'Gem', type: 'button', ...o })))

const VARIANTS = ['primary', 'ghost', 'danger', 'success', 'warning', 'critical'] as const

describe('ActionButton draws button()', () => {
  for (const variant of VARIANTS)
    for (const size of ['default', 'small'] as const)
      test(`${variant} ${size}`, () => {
        expect(react({ variant, size, children: 'Gem' })).toEqual(
          kit({ variant, small: size === 'small' }),
        )
      })

  test('no props: the primary, type button, no class', () => {
    expect(react({ children: 'Gem' })).toEqual({ name: 'button', attrs: { type: 'button' } })
    expect(react({ children: 'Gem' })).toEqual(kit({}))
  })

  test('type submit and reset', () => {
    for (const type of ['submit', 'reset'] as const)
      expect(react({ type, children: 'Gem' })).toEqual(kit({ type }))
  })

  test('icon-only is the kit icon-only class with its name', () => {
    const r = react({ iconOnly: true, 'aria-label': 'Tilføj', size: 'small', variant: 'ghost' })
    const k = kit({ icon: 'plus', label: '', ariaLabel: 'Tilføj', small: true, variant: 'ghost' })
    expect(r).toEqual(k)
  })

  test('secondary is the ghost look, the only quiet bordered one in the CSS', () => {
    expect(react({ variant: 'secondary', children: 'Annuller' })).toEqual(kit({ variant: 'ghost' }))
    const css = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')
    expect(css).not.toMatch(/\.(secondary|outline)\b/)
  })

  test('disabled sets the attribute', () => {
    expect(react({ disabled: true, children: 'Gem' })).toEqual(kit({ disabled: true }))
  })

  test('busy sets aria-busy and draws the kit spinner before the words, and stays enabled', () => {
    const html = renderToStaticMarkup(createElement(ActionButton, { busy: true, children: 'Gem' }))
    expect(html).toContain('<span class="spinner" aria-hidden="true"></span>Gem</button>')
    const r = tag(html)
    // button() with progress wraps the button in .button-progress; the button inside carries the same aria-busy
    const working = button({
      label: 'Gem',
      type: 'button',
      progress: { lang: 'da', state: 'working' },
    })
    const k = tag(String(working).replace(/^<span[^>]*>/, ''))
    expect(r.attrs['aria-busy']).toBe(k.attrs['aria-busy'])
    expect(r.attrs.type).toBe(k.attrs.type)
    expect(r.attrs.class).toBe(k.attrs.class)
    expect(r.attrs.disabled).toBeUndefined()
  })

  test('className goes after the kit classes; data-* and aria-* pass through; ref is a prop', () => {
    const ref = createRef<HTMLButtonElement>()
    const r = react({
      variant: 'danger',
      size: 'small',
      className: 'mine',
      'data-testid': 'x',
      'aria-describedby': 'why',
      id: 'b',
      name: 'n',
      value: 'v',
      ref,
      children: 'Slet',
    })
    expect(r.attrs).toEqual({
      'aria-describedby': 'why',
      class: 'danger small mine',
      'data-testid': 'x',
      id: 'b',
      name: 'n',
      type: 'button',
      value: 'v',
    })
    expect(
      kit({ variant: 'danger', small: true, name: 'n', value: 'v', describedBy: 'why' }).attrs
        .class,
    ).toBe('danger small')
  })
})

describe('LinkButton draws button() with href', () => {
  const link = (p: Record<string, unknown>) =>
    tag(renderToStaticMarkup(createElement(LinkButton, p as never)))
  for (const variant of VARIANTS)
    for (const size of ['default', 'small'] as const)
      test(`${variant} ${size}`, () => {
        expect(link({ href: '/a?b=1&c=2', variant, size, children: 'Åbn' })).toEqual(
          tag(
            String(button({ label: 'Åbn', href: '/a?b=1&c=2', variant, small: size === 'small' })),
          ),
        )
      })

  test('icon-only, className and passthrough', () => {
    expect(link({ href: '/x', iconOnly: true, 'aria-label': 'Hjælp', size: 'small' })).toEqual(
      tag(String(button({ label: '', icon: 'plus', href: '/x', ariaLabel: 'Hjælp', small: true }))),
    )
    expect(link({ href: '/x', className: 'mine', 'data-n': '1', children: 'x' }).attrs).toEqual({
      class: 'button mine',
      'data-n': '1',
      href: '/x',
    })
  })

  test('a javascript: href becomes #, as button() does', () => {
    expect(link({ href: 'javascript:alert(1)', children: 'x' }).attrs.href).toBe('#')
  })
})

describe('the new exports are in the docs', () => {
  const usage = readFileSync(join(import.meta.dirname, '..', 'docs', 'usage.md'), 'utf8')
  test.each(['ActionButton', 'LinkButton'])('%s', (n) => {
    expect(usage).toMatch(new RegExp('`' + n + '[`(<]'))
  })
})
