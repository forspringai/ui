// A portal's small bar (D-293): the kit's bar in a small form for a person from outside. It holds the portal's name, its
// pages, the person's name and a sign-out that is a real POST button, and nothing of the platform. How it looks on a phone
// is test/portal-browser.test.ts. Invented names.
import { Window } from 'happy-dom'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { type BarOptions, bar, shell } from '../src/html.ts'
import { Bar } from '../src/react.ts'

const PORTAL = {
  lang: 'da',
  productLabel: 'Partnerportal',
  home: '/',
  portal: {
    person: 'Karin Hexample',
    signOut: { action: '/sign-out', fields: { csrf: 't1' } },
    pages: [
      { label: 'Overblik', href: '/', current: true },
      { label: 'Ordrer', href: '/orders' },
    ],
  },
} satisfies BarOptions

const dom = (html: string) => {
  const w = new Window()
  w.document.body.innerHTML = html
  return w.document
}

describe('the bar of a portal', () => {
  test("the name, the pages, the person and sign out, in that order, in the kit's own bar", () => {
    const d = dom(String(bar(PORTAL)))
    const header = d.querySelector('header.bar')!
    expect(header.querySelector('.brand .word')!.textContent).toBe('Partnerportal')
    expect(header.querySelector('.brand')!.getAttribute('href')).toBe('/')
    expect([...header.querySelectorAll('nav.bar-nav a')].map((a) => a.textContent)).toEqual([
      'Overblik',
      'Ordrer',
    ])
    expect(header.querySelector('nav')!.getAttribute('aria-label')).toBe('Sider')
    expect(header.querySelector('.who')!.textContent).toBe('Logget ind som Karin Hexample')
    const form = header.querySelector('form')!
    expect(form.getAttribute('method')).toBe('post')
    expect(form.getAttribute('action')).toBe('/sign-out')
    expect(form.querySelector('input[type=hidden]')!.getAttribute('value')).toBe('t1')
    const button = form.querySelector('button')!
    expect(button.getAttribute('type')).toBe('submit')
    expect(button.textContent).toBe('Log ud')
    const order = [...header.querySelectorAll('a, button')].map((e) => e.textContent)
    expect(order).toEqual(['Partnerportal', 'Overblik', 'Ordrer', 'Log ud'])
  })

  test('English and Spanish say it in their own words, never "Forspring"', () => {
    for (const [lang, out, as] of [
      ['en', 'Sign out', 'Signed in as Karin Hexample'],
      ['es', 'Cerrar sesión', 'Con la sesión de Karin Hexample'],
    ] as const) {
      const html = String(bar({ ...PORTAL, lang }))
      expect(dom(html).querySelector('form button')!.textContent).toBe(out)
      expect(dom(html).querySelector('.who')!.textContent).toBe(as)
      expect(html).not.toMatch(/forspring/i)
    }
  })

  test('nothing of the platform is drawn, also when a caller passes it', () => {
    const org = { slug: 'acme', name: 'Acme', role: 'member' } as const
    const full = bar({
      ...PORTAL,
      product: 'appspring',
      app: { name: 'Another name', icon: 'box' },
      org: { current: org, orgs: [org, { ...org, slug: 'globex', name: 'Globex' }] },
      products: { items: [{ name: 'DataSpring', href: '#' }], accountHref: '#' },
      userMenu: { name: 'X', email: 'x@acme.example', accountHref: '#', signOut: { action: '#' } },
      help: { lang: 'da', product: 'AppSpring' },
      tasks: { count: 3, href: '#' },
      nav: {
        label: 'X',
        toggle: 'Y',
        items: [
          { label: 'a', href: '#' },
          { label: 'b', href: '#' },
        ],
      },
      controls: 'controls',
      user: { email: 'x@acme.example' },
    })
    expect(String(full)).toBe(String(bar(PORTAL)))
  })

  test('one page needs no row of pages', () => {
    const portal = { ...PORTAL.portal, pages: [{ label: 'Overblik', href: '/' }] }
    expect(String(bar({ ...PORTAL, portal }))).not.toContain('<nav')
  })

  test('names and hidden values are text', () => {
    const evil = `<img src=x onerror="alert(1)">`
    const out = bar({
      ...PORTAL,
      productLabel: evil,
      portal: {
        person: evil,
        signOut: { action: 'javascript:alert(1)', fields: { [evil]: evil } },
        pages: [
          { label: evil, href: 'javascript:alert(1)' },
          { label: 'b', href: '/b' },
        ],
      },
    })
    const d = dom(String(out))
    expect(d.querySelectorAll('img').length).toBe(0)
    expect(d.querySelector('form')!.getAttribute('action')).toBe('#')
    expect(d.querySelector('nav a')!.getAttribute('href')).toBe('#')
  })

  test('the React Bar draws the same', () => {
    expect(renderToStaticMarkup(createElement(Bar, PORTAL))).toBe(String(bar(PORTAL)))
  })
})

describe('shell() around it', () => {
  const page = String(shell({ ...PORTAL, title: 'Ordrer', body: 'x' }))

  test('the tab says the portal, and there is no Forspring name or icon on the page', () => {
    expect(page).toContain('<title>Ordrer · Partnerportal</title>')
    expect(page).not.toMatch(/forspring|rel="icon"/i)
  })

  test('on a phone the pages fold under "Menu", as the pages of every bar do (D-46)', () => {
    const fold = dom(page).querySelector('nav.menu-fold-nav')!
    expect(fold.querySelector('summary')!.textContent).toContain('Menu')
    expect(fold.querySelectorAll('a').length).toBe(2)
  })
})
