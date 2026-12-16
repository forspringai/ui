// setUi() and the per-call `ui` option (D-239): the buttons draw barecn/Basecoat markup (`class="btn" data-variant data-size`)
// instead of the kit's classes. Default stays 'kit'.

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, test } from 'vitest'
import {
  button,
  dialogTrigger,
  errorState,
  getUi,
  notice,
  pagination,
  setUi,
  toast,
} from '../src/html.ts'
import { ActionButton, LinkButton } from '../src/react.ts'

afterEach(() => setUi('kit'))

const VARIANTS = [
  [undefined, undefined],
  ['primary', undefined],
  ['ghost', 'ghost'],
  ['danger', 'destructive'],
  ['critical', 'destructive'],
  ['success', 'success'],
  ['warning', 'warning'],
] as const

const dv = (v: string | undefined) => (v ? ` data-variant="${v}"` : '')

describe('button() in barecn mode', () => {
  for (const [variant, mapped] of VARIANTS) {
    for (const small of [false, true]) {
      for (const wide of [false, true]) {
        test(`${variant ?? 'bare'} small=${small} wide=${wide}`, () => {
          const cls = wide ? 'btn wide' : 'btn'
          const size = small ? ' data-size="sm"' : ''
          expect(
            String(button({ label: 'Gem', variant, small, wide, type: 'button', ui: 'barecn' })),
          ).toBe(`<button class="${cls}"${dv(mapped)}${size} type="button">Gem</button>`)
          expect(
            String(button({ label: 'Gem', variant, small, wide, href: '/x', ui: 'barecn' })),
          ).toBe(`<a class="${cls}"${dv(mapped)}${size} href="/x">Gem</a>`)
        })
      }
    }
  }

  test('icon-only is a ghost icon button and keeps its aria-label', () => {
    expect(
      String(button({ label: '', icon: 'x', ariaLabel: 'Luk', type: 'button', ui: 'barecn' })),
    ).toMatch(
      /^<button class="btn" data-variant="ghost" data-size="icon" type="button" aria-label="Luk">/,
    )
    expect(
      String(button({ label: '', icon: 'x', ariaLabel: 'Luk', href: '/x', ui: 'barecn' })),
    ).toMatch(/^<a class="btn" data-variant="ghost" data-size="icon" href="\/x" aria-label="Luk">/)
  })

  test('bare, rowMenu, pageMenu, bar keep their classes next to btn', () => {
    const o = {
      label: '',
      icon: 'more-horizontal',
      ariaLabel: 'Mere',
      type: 'button',
      ui: 'barecn',
    } as const
    expect(String(button({ ...o, rowMenu: true }))).toContain('class="btn row-menu"')
    expect(String(button({ ...o, bare: true }))).toContain(
      'class="btn bare" data-variant="ghost" data-size="icon"',
    )
    expect(String(button({ ...o, bar: true }))).toContain('class="btn bare bar-item"')
    expect(String(button({ ...o, pageMenu: true }))).toContain('class="btn row-menu page-menu"')
  })

  test('every other attribute is the kit mode one', () => {
    const o = {
      label: 'Gem',
      name: 'n',
      value: 'v',
      ariaLabel: 'A',
      describedBy: 'd',
      disabled: true,
      variant: 'ghost',
    } as const
    const attrsOf = (s: string) =>
      s.replace(/ class="[^"]*"/, '').replace(/ data-(variant|size)="[^"]*"/g, '')
    expect(attrsOf(String(button({ ...o, ui: 'barecn' })))).toBe(
      attrsOf(String(button({ ...o, ui: 'kit' }))),
    )
  })

  test('the progress button follows the mode, inside its span', () => {
    const h = String(
      button({
        label: 'Gem',
        variant: 'danger',
        small: true,
        progress: { lang: 'en' },
        ui: 'barecn',
      }),
    )
    expect(h).toContain(
      '<button class="btn" data-variant="destructive" data-size="sm" type="submit"',
    )
    expect(h.startsWith('<span class="button-progress">')).toBe(true)
  })

  test('escaping and the Html type are kept', () => {
    const h = button({ label: '<b>', href: 'javascript:alert(1)', ui: 'barecn' })
    expect(String(h)).toBe('<a class="btn" href="#">&lt;b&gt;</a>')
  })
})

describe('kit mode is unchanged', () => {
  test('default output', () => {
    expect(getUi()).toBe('kit')
    expect(String(button({ label: 'Gem', variant: 'ghost', small: true, type: 'button' }))).toBe(
      '<button class="ghost small" type="button">Gem</button>',
    )
    expect(String(button({ label: 'Gem', variant: 'danger', wide: true, href: '/x' }))).toBe(
      '<a class="button danger wide" href="/x">Gem</a>',
    )
    expect(
      String(notice({ text: 'x', tone: 'error', action: { href: '/a', label: 'Go' } })),
    ).toContain('<a class="button small critical" href="/a">')
    expect(
      String(
        dialogTrigger({ dialog: 'd', href: '/h', label: 'Open', variant: 'danger', small: true }),
      ),
    ).toContain('class="button danger small"')
  })
  test('ui: kit equals the default', () => {
    expect(String(button({ label: 'G', variant: 'ghost', ui: 'kit' }))).toBe(
      String(button({ label: 'G', variant: 'ghost' })),
    )
  })
})

describe('setUi', () => {
  test('round trip and per-call override', () => {
    setUi('barecn')
    expect(getUi()).toBe('barecn')
    expect(String(button({ label: 'G', variant: 'ghost', small: true, type: 'button' }))).toBe(
      '<button class="btn" data-variant="ghost" data-size="sm" type="button">G</button>',
    )
    expect(String(button({ label: 'G', variant: 'ghost', ui: 'kit', type: 'button' }))).toBe(
      '<button class="ghost" type="button">G</button>',
    )
    setUi('kit')
    expect(String(button({ label: 'G', type: 'button' }))).toBe('<button type="button">G</button>')
    expect(String(button({ label: 'G', type: 'button', ui: 'barecn' }))).toBe(
      '<button class="btn" type="button">G</button>',
    )
  })
  test('refuses an unknown mode', () => {
    expect(() => setUi('x' as never)).toThrow()
  })
  test('the helpers that draw buttons follow the mode', () => {
    setUi('barecn')
    expect(
      String(notice({ text: 'x', tone: 'error', action: { href: '/a', label: 'Go' } })),
    ).toContain('<a class="btn" data-variant="destructive" data-size="sm" href="/a">')
    expect(
      String(
        errorState({ lang: 'en', text: 't', trace: 'abc', retry: { href: '/r', safe: true } }),
      ),
    ).toContain('class="btn" data-variant="destructive" data-size="sm"')
    expect(String(pagination({ lang: 'en', from: 1, to: 5, total: 9, nextHref: '/n' }))).toContain(
      '<a class="btn" data-variant="ghost" data-size="sm" href="/n"',
    )
    expect(
      String(dialogTrigger({ dialog: 'd', href: '/h', label: 'O', variant: 'danger' })),
    ).toContain('class="btn" data-variant="destructive"')
    expect(String(dialogTrigger({ dialog: 'd', href: '/h', label: 'O', ui: 'kit' }))).toContain(
      'class="button"',
    )
    expect(String(toast({ lang: 'en', id: 't', text: 'x', dismissHref: '/d' }))).toContain(
      'class="btn toast-dismiss" data-variant="ghost" data-size="icon"',
    )
  })
})

describe('React wrappers', () => {
  const r = (el: unknown) => renderToStaticMarkup(el as never)
  test('ActionButton barecn', () => {
    expect(
      r(
        createElement(ActionButton, {
          variant: 'danger',
          size: 'small',
          ui: 'barecn',
          children: 'Slet',
        }),
      ),
    ).toBe(
      '<button data-variant="destructive" data-size="sm" class="btn" type="button">Slet</button>',
    )
    expect(
      r(
        createElement(ActionButton, {
          variant: 'secondary',
          ui: 'barecn',
          className: 'mine',
          children: 'x',
        }),
      ),
    ).toBe('<button data-variant="secondary" class="btn mine" type="button">x</button>')
    expect(
      r(
        createElement(ActionButton, {
          iconOnly: true,
          'aria-label': 'Luk',
          ui: 'barecn',
          children: 'x',
        }),
      ),
    ).toContain('data-variant="ghost" data-size="icon" class="btn"')
  })
  test('ActionButton kit stays, secondary is ghost', () => {
    expect(
      r(createElement(ActionButton, { variant: 'secondary', size: 'small', children: 'x' })),
    ).toBe('<button class="ghost small" type="button">x</button>')
  })
  test('LinkButton barecn and setUi default', () => {
    expect(
      r(
        createElement(LinkButton, {
          href: '/x',
          variant: 'ghost',
          size: 'small',
          ui: 'barecn',
          children: 'Go',
        }),
      ),
    ).toBe('<a data-variant="ghost" data-size="sm" class="btn" href="/x">Go</a>')
    expect(r(createElement(LinkButton, { href: '/x', children: 'Go' }))).toBe(
      '<a class="button" href="/x">Go</a>',
    )
    setUi('barecn')
    expect(r(createElement(LinkButton, { href: '/x', children: 'Go' }))).toBe(
      '<a class="btn" href="/x">Go</a>',
    )
    expect(r(createElement(LinkButton, { href: '/x', ui: 'kit', children: 'Go' }))).toBe(
      '<a class="button" href="/x">Go</a>',
    )
  })
  test('asChild with an <a> takes btn, not button', () => {
    const h = r(
      createElement(ActionButton, {
        asChild: true,
        ui: 'barecn',
        variant: 'ghost',
        children: createElement('a', { href: '/y' }, 'Y'),
      }),
    )
    expect(h).toContain('class="btn"')
    expect(h).not.toContain('class="button')
  })
})
