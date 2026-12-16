// @vitest-environment happy-dom
// AppSpring blocks batch 3, group 3a (epic doz): NavTabs, SideNav, NavBar, RefusedState, EmptyState, StatStrip.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement as h, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { UTILITIES } from '../demo/blocks.ts'
import { sections_3a, UTILITIES_3A } from '../demo/blocks-3a.ts'
import { EmptyState } from '../src/blocks/empty-state.ts'
import { NavBar, type NavItem, NavTabs, SideNav } from '../src/blocks/nav.ts'
import { RefusedState } from '../src/blocks/refused-state.ts'
import { StatStrip } from '../src/blocks/stat-strip.ts'
import { REFUSAL_REASONS, REFUSALS } from '../src/refusals.ts'

const evil = `<script>alert("x")</script>`
const render = (el: ReactElement) => renderToStaticMarkup(el)
const dom = (el: ReactElement | string) => {
  document.body.innerHTML = typeof el === 'string' ? el : render(el)
  return document.body
}

const items: NavItem[] = [
  { label: 'Overview', href: '/o' },
  { label: 'Orders', href: '/orders', current: true, count: 12 },
  { label: 'Reports', href: '/reports', disabled: true },
]

describe('NavTabs, NavBar, SideNav', () => {
  for (const [name, Block] of [
    ['NavTabs', NavTabs],
    ['NavBar', NavBar],
  ] as const) {
    test(`${name}: a named nav of real links; only the current one is aria-current="page"`, () => {
      const b = dom(h(Block, { label: 'Sections', items }))
      const nav = b.querySelector('nav')!
      expect(nav.getAttribute('aria-label')).toBe('Sections')
      const links = [...nav.querySelectorAll('a')]
      expect(links.map((a) => a.getAttribute('href'))).toEqual(['/o', '/orders'])
      expect(links.map((a) => a.getAttribute('aria-current'))).toEqual([null, 'page'])
      expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    test(`${name}: a count is a badge; a disabled item is a span, not a link`, () => {
      const b = dom(h(Block, { label: 'S', items }))
      expect(b.querySelector('a[href="/orders"] [data-slot="badge"]')?.textContent).toBe('12')
      const off = b.querySelector('[aria-disabled="true"]')!
      expect(off.tagName).toBe('SPAN')
      expect(off.textContent).toBe('Reports')
      expect(off.hasAttribute('href')).toBe(false)
    })

    test(`${name}: 44 px targets on a phone`, () => {
      const b = dom(h(Block, { label: 'S', items }))
      for (const a of b.querySelectorAll('a')) expect(a.className).toContain('max-[560px]:min-h-11')
    })
  }

  test('NavTabs scrolls sideways on a phone and its padding keeps the focus ring whole', () => {
    const ul = dom(h(NavTabs, { label: 'S', items })).querySelector('ul')!
    expect(ul.className).toContain('overflow-x-auto')
    expect(ul.className).toContain('flex-nowrap')
    expect(ul.className).toContain('p-1')
    expect(
      dom(h(NavTabs, { label: 'S', items })).querySelector('a[aria-current]')!.className,
    ).toContain('aria-[current=page]:border-primary')
  })

  test('NavBar draws its actions slot after the links, and none when there are none', () => {
    const b = dom(
      h(NavBar, { label: 'S', items, actions: h('button', { type: 'button' }, 'Export') }),
    )
    expect(b.querySelector('[data-slot="nav-bar-actions"] button')?.textContent).toBe('Export')
    expect(
      dom(h(NavBar, { label: 'S', items })).querySelector('[data-slot="nav-bar-actions"]'),
    ).toBeNull()
  })

  test('SideNav: a disclosure (details/summary) labelled by the prop, groups named by their heading, optional icons', () => {
    const b = dom(
      h(SideNav, {
        label: 'Settings',
        menuLabel: 'Menu',
        items: [{ label: 'Overview', href: '/s' }],
        groups: [
          {
            label: 'Organisation',
            items: [{ label: 'People', href: '/p', icon: h('svg'), count: 3, current: true }],
          },
          { items: [{ label: 'Help', href: '/h' }] },
        ],
      }),
    )
    expect(b.querySelector('nav')?.getAttribute('aria-label')).toBe('Settings')
    const d = b.querySelector('details')!
    expect(d.hasAttribute('open')).toBe(false)
    expect(d.querySelector('summary')?.textContent).toContain('Menu')
    expect(d.querySelector('summary')!.className).toContain('min-h-11')
    expect(d.querySelector('summary')!.className).toContain('min-[561px]:hidden')
    const group = b.querySelector('[role="group"]')!
    expect(
      b.querySelector(`#${CSS.escape(group.getAttribute('aria-labelledby')!)}`)?.textContent,
    ).toBe('Organisation')
    expect(b.querySelectorAll('[role="group"]')).toHaveLength(1)
    expect(b.querySelector('a[aria-current="page"] [aria-hidden="true"] svg')).not.toBeNull()
    expect(b.querySelectorAll('a')).toHaveLength(3)
  })

  test('what a person wrote is text, never markup', () => {
    const out = [
      render(h(NavTabs, { label: evil, items: [{ label: evil, href: '/x' }] })),
      render(h(NavBar, { label: evil, items: [{ label: evil, href: '/x' }] })),
      render(
        h(SideNav, {
          label: evil,
          menuLabel: evil,
          groups: [{ label: evil, items: [{ label: evil, href: '/x' }] }],
        }),
      ),
    ].join('')
    expect(out).not.toContain('<script>')
  })
})

describe('RefusedState', () => {
  test('takes the kit words for every reason, in Danish and English', () => {
    for (const reason of REFUSAL_REASONS) {
      for (const lang of ['da', 'en'] as const) {
        const b = dom(h(RefusedState, { reason, lang }))
        expect(b.querySelector('.notice-title')?.textContent).toBe(REFUSALS[reason][lang].title)
        expect(b.querySelector('.notice-body')?.textContent).toContain(REFUSALS[reason][lang].text)
      }
    }
  })

  test('title, text and fix can be overridden', () => {
    const b = dom(
      h(RefusedState, { reason: 'role_too_low', lang: 'en', title: 'T', text: 'X', fix: 'F' }),
    )
    expect(b.querySelector('.notice-body')?.textContent).toBe('TXF')
  })

  test('a status by default, an alert only when assertive; always an icon beside the words', () => {
    expect(
      dom(h(RefusedState, { reason: 'product_off', lang: 'en' })).firstElementChild!.getAttribute(
        'role',
      ),
    ).toBe('status')
    const a = dom(h(RefusedState, { reason: 'product_off', lang: 'en', assertive: true }))
      .firstElementChild!
    expect(a.getAttribute('role')).toBe('alert')
    expect(a.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    const own = dom(
      h(RefusedState, { reason: 'product_off', lang: 'en', icon: h('svg', { id: 'mine' }) }),
    )
    expect(own.querySelector('.icon[aria-hidden="true"] #mine')).not.toBeNull()
  })

  test('the way forward is a link drawn as a Button', () => {
    const a = dom(
      h(RefusedState, {
        reason: 'role_too_low',
        lang: 'en',
        action: { label: 'Ask', href: '/ask' },
      }),
    ).querySelector('a')!
    expect(a.getAttribute('href')).toBe('/ask')
    expect(a.getAttribute('data-slot')).toBe('button')
    expect(
      dom(h(RefusedState, { reason: 'role_too_low', lang: 'en' })).querySelector('a'),
    ).toBeNull()
  })

  test('text is text', () => {
    expect(
      render(
        h(RefusedState, {
          reason: 'role_too_low',
          lang: 'en',
          title: evil,
          text: evil,
          action: { label: evil, href: '/x' },
        }),
      ),
    ).not.toContain('<script>')
  })
})

describe('EmptyState', () => {
  test('a heading, text, an icon and two links as Buttons', () => {
    const b = dom(
      h(EmptyState, {
        title: 'None',
        text: 'Nothing yet.',
        icon: h('svg'),
        primary: { label: 'Add', href: '/a' },
        secondary: { label: 'Import', href: '/i' },
      }),
    )
    expect(b.querySelector('h2')?.textContent).toBe('None')
    expect(b.querySelector('p')?.textContent).toBe('Nothing yet.')
    expect(b.querySelector('[aria-hidden="true"] svg')).not.toBeNull()
    const links = [...b.querySelectorAll('a')]
    expect(
      links.map((a) => [a.textContent, a.getAttribute('data-variant'), a.getAttribute('href')]),
    ).toEqual([
      ['Add', 'default', '/a'],
      ['Import', 'outline', '/i'],
    ])
    for (const a of links) expect(a.className).toContain('max-[560px]:w-full')
  })

  test('a title alone draws no text, icon or actions; level picks the heading; compact has no border', () => {
    const b = dom(h(EmptyState, { title: 'None', level: 3, compact: true }))
    expect(b.querySelector('h3')?.textContent).toBe('None')
    expect(b.querySelector('p, svg, a')).toBeNull()
    const root = b.firstElementChild!
    expect(root.hasAttribute('data-compact')).toBe(true)
    expect(root.className).not.toMatch(/(^| )border( |$)/)
    expect(dom(h(EmptyState, { title: 'x' })).firstElementChild!.className).toMatch(
      /(^| )border( |$)/,
    )
  })

  test('text is text', () => {
    expect(
      render(h(EmptyState, { title: evil, text: evil, primary: { label: evil, href: '/x' } })),
    ).not.toContain('<script>')
  })
})

describe('StatStrip', () => {
  const stats = [
    {
      label: 'Open',
      value: '48',
      delta: { text: '6 more', tone: 'up' as const },
      hint: 'Last 7 days',
    },
    { label: 'Spend', value: '1.248 kr.', delta: { text: '3 % less', tone: 'down' as const } },
    {
      label: 'Same',
      value: '31',
      delta: { text: 'no change', tone: 'flat' as const },
      status: { label: 'On target', tone: 'success' as const },
    },
  ]

  test('a definition list: the label is the dt, the value the dd, as the caller wrote it', () => {
    const dl = dom(h(StatStrip, { stats })).querySelector('dl')!
    const first = dl.children[0]!
    expect(first.querySelector('dt')?.textContent).toBe('Open')
    expect(first.querySelector('dd')?.textContent).toBe('48')
    expect(dl.children[1]!.querySelectorAll('dd')[0]?.textContent).toBe('1.248 kr.')
    expect(dl.children).toHaveLength(3)
  })

  test('a delta says its direction in a hidden word as well as an arrow; the words follow lang', () => {
    const words = (lang: 'da' | 'en') =>
      [...dom(h(StatStrip, { stats, lang })).querySelectorAll('.visually-hidden')].map(
        (e) => e.textContent,
      )
    expect(words('en')).toEqual(['Up: ', 'Down: ', 'Unchanged: '])
    expect(words('da')).toEqual(['Op: ', 'Ned: ', 'Uændret: '])
    const d = dom(h(StatStrip, { stats })).querySelector('[data-tone="up"]')!
    expect(d.querySelector('[aria-hidden="true"]')?.textContent).toBe('↑')
    expect(dom(h(StatStrip, { stats })).querySelector('[data-slot="badge"]')?.textContent).toBe(
      'On target',
    )
  })

  test('one column on a phone, two from 561 px, one row from 961 px with the stat count', () => {
    const dl = dom(h(StatStrip, { stats })).querySelector('dl')!
    expect(dl.className).toContain('grid-cols-1')
    expect(dl.className).toContain('min-[561px]:grid-cols-2')
    expect(dl.getAttribute('style')).toContain('--stat-columns:3')
  })

  test('text is text', () => {
    expect(
      render(
        h(StatStrip, {
          stats: [{ label: evil, value: evil, hint: evil, delta: { text: evil, tone: 'up' } }],
        }),
      ),
    ).not.toContain('<script>')
  })
})

// The demo page has no Tailwind build: every class the blocks write is the kit's own or is in a stand-in list.
test('every utility class these blocks write is in the stand-in lists or is the kit own', () => {
  const kit = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')
  const markup = (
    sections_3a() + render(h(NavBar, { label: 's', items, actions: 'x' }))
  ).replaceAll('&amp;', '&')
  const classes = new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(' ')))
  const esc = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
  const missing = [...classes].filter(
    (c) =>
      c &&
      !/^\[&(amp;)?_svg\]/.test(c) &&
      !UTILITIES.includes(`.${esc(c)}`) &&
      !UTILITIES_3A.includes(`.${esc(c)}`) &&
      !kit.includes(`.${c}`),
  )
  expect(missing).toEqual([])
})
