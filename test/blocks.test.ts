// @vitest-environment happy-dom
// The AppSpring blocks (epic doz): AppShell and PageHeader. The names @forspring/ui/blocks exports are a recorded list (add, never
// rename, as D-206's); AppShell draws the bar() markup of the HTML helpers; PageHeader's parts and its phone classes.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { UTILITIES } from '../demo/blocks.ts'
import * as blocks from '../src/blocks/index.ts'
import {
  AppShell,
  type AppShellProps,
  Badge,
  Button,
  barOptionsOf,
  PageHeader,
} from '../src/blocks/index.ts'
import { bar } from '../src/html.ts'

const BLOCK_EXPORTS = [
  'ActionButton',
  'AppShell',
  'ApprovalCard',
  'Badge',
  'BoardLanes',
  'Bubble',
  'BubbleContent',
  'BubbleGroup',
  'Button',
  'CalendarGrid',
  'Checkbox',
  'ConfirmDestructive',
  'DataTable',
  'EmptyState',
  'FilterBar',
  'FormBlock',
  'FormField',
  'HoldToConfirm',
  'Input',
  'Label',
  'Marker',
  'MarkerContent',
  'MarkerIcon',
  'Message',
  'MessageAvatar',
  'MessageContent',
  'MessageFooter',
  'MessageGroup',
  'MessageHeader',
  'NavBar',
  'NavTabs',
  'PageHeader',
  'RecordView',
  'RefusedState',
  'Select',
  'SideNav',
  'SpringChatPanel',
  'StatStrip',
  'Textarea',
  'ToastRegion',
  'TypedValue',
  'barOptionsOf',
  'buttonVariants',
]

const evil = `<script>alert("x")</script>`

const shell: Omit<AppShellProps, 'children'> = {
  lang: 'en',
  product: { key: 'appspring', name: 'AppSpring' },
  orgs: [
    { name: 'Acme Energi', role: 'admin', href: '/o/acme/' },
    { name: 'Globex Foods', role: 'owner', href: '/o/globex/', current: true },
  ],
  user: {
    name: 'Petra Example',
    email: 'petra@example.com',
    accountHref: '/account',
    signOut: { action: '/sign-out' },
  },
  help: { href: '/help' },
}

const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
const dom = (markup: string) => {
  document.body.innerHTML = markup
  return document.body
}

test('the export names are a recorded list', () => {
  expect(Object.keys(blocks).sort()).toEqual(BLOCK_EXPORTS)
})

describe('AppShell', () => {
  test('draws the bar() of the HTML helpers inside a data-forspring-ui island, then main', () => {
    const out = render(h(AppShell, shell, h('p', null, 'Page')))
    // The bar's header is the same bytes as the helper's (React writes attribute order and entities as the helper does).
    const header = dom(out).querySelector('header.bar')!.outerHTML
    const helper = dom(String(bar(barOptionsOf(shell)))).querySelector('header.bar')!.outerHTML
    expect(header).toBe(helper)
    const body = dom(out)
    expect(body.querySelector('[data-forspring-ui] > header.bar')).not.toBeNull()
    expect(body.querySelector('main#main.wrap > p')?.textContent).toBe('Page')
  })

  test('the skip link leads to main, in the bar language', () => {
    expect(
      dom(render(h(AppShell, shell)))
        .querySelector('a.skip')
        ?.getAttribute('href'),
    ).toBe('#main')
    expect(
      dom(render(h(AppShell, { ...shell, lang: 'da' }))).querySelector('a.skip')?.textContent,
    ).toBe('Gå til indhold')
  })

  test('org list: names and access levels in the switcher, the flagged org is current, the first when none is', () => {
    const b = dom(render(h(AppShell, shell)))
    expect(b.querySelector('.org-switcher summary .bar-menu-name')?.textContent).toBe(
      'Globex Foods',
    )
    const rows = [...b.querySelectorAll('.org-switcher a.org-picker-row')]
    expect(rows.map((r) => r.getAttribute('href'))).toEqual(['/o/acme/', '/o/globex/'])
    expect(rows.map((r) => r.querySelector('.meta')?.textContent)).toEqual(['admin', 'owner'])
    expect(rows[1]!.getAttribute('aria-current')).toBe('true')
    const first = dom(
      render(
        h(AppShell, {
          ...shell,
          orgs: shell.orgs.map((o) => ({ name: o.name, role: o.role, href: o.href })),
        }),
      ),
    )
    expect(first.querySelector('.org-switcher summary .bar-menu-name')?.textContent).toBe(
      'Acme Energi',
    )
  })

  test('a single org draws no switcher; the product switcher draws when products are given', () => {
    const one = dom(render(h(AppShell, { ...shell, orgs: [shell.orgs[0]!] })))
    expect(one.querySelector('.org-switcher')).toBeNull()
    expect(one.querySelector('.product-switcher')).toBeNull()
    const two = dom(
      render(
        h(AppShell, {
          ...shell,
          products: {
            items: [{ name: 'AppSpring', href: '/', current: true }],
            accountHref: '/all',
          },
        }),
      ),
    )
    expect(two.querySelector('.product-switcher')).not.toBeNull()
  })

  test('the user menu and the help link; no help when none is given', () => {
    const b = dom(render(h(AppShell, shell)))
    expect(
      b.querySelector('details.bar-menu:not(.org-switcher) .bar-panel')?.textContent,
    ).toContain('petra@example.com')
    expect(b.querySelector('.help-trigger, [href="/help"]')?.getAttribute('href')).toBe('/help')
    const { help: _help, ...noHelp } = shell
    expect(dom(render(h(AppShell, noHelp))).querySelector('[href="/help"]')).toBeNull()
  })

  test('the product name and Danish words', () => {
    const b = dom(render(h(AppShell, { ...shell, lang: 'da' })))
    expect(b.querySelector('a.brand .word')?.textContent).toBe('AppSpring')
    expect(b.querySelector('.bar-panel-label')?.textContent).toBe('Dine organisationer')
  })

  test('what a person wrote is text, never markup', () => {
    const out = render(
      h(AppShell, {
        ...shell,
        orgs: [
          { name: evil, role: 'admin', href: '/a', current: true },
          { name: 'B', role: 'member', href: '/b' },
        ],
        user: { ...shell.user, name: evil },
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

describe('PageHeader', () => {
  const full = () =>
    dom(
      render(
        h(PageHeader, {
          title: 'Orders',
          lede: 'The orders.',
          back: { label: 'Procurement', href: '/p' },
          status: { label: 'Needs review', tone: 'warning' },
          primary: { label: 'New order' },
          secondary: [{ label: 'Import' }, { label: 'Export', href: '/export', variant: 'ghost' }],
        }),
      ),
    )

  test('one h1, the lede after it, the kit .back before it', () => {
    const b = full()
    expect(b.querySelectorAll('h1')).toHaveLength(1)
    expect(b.querySelector('h1')?.textContent).toBe('Orders')
    expect(b.querySelector('p.lede')?.textContent).toBe('The orders.')
    const back = b.querySelector('a.back')!
    expect(back.getAttribute('href')).toBe('/p')
    expect(back.compareDocumentPosition(b.querySelector('h1')!) & 4).toBeTruthy()
  })

  test("the status badge is shadcn's, with its word", () => {
    const badge = full().querySelector('[data-slot="badge"]')!
    expect(badge.textContent).toBe('Needs review')
    expect(badge.getAttribute('data-variant')).toBe('warning')
  })

  test("the primary is first and shadcn's default; a secondary is outline by default; href draws a link", () => {
    const items = [...full().querySelectorAll('[data-slot="page-header-actions"] > *')]
    expect(items.map((e) => e.textContent)).toEqual(['New order', 'Import', 'Export'])
    expect(items.map((e) => e.tagName)).toEqual(['BUTTON', 'BUTTON', 'A'])
    expect(items.map((e) => e.getAttribute('data-variant'))).toEqual([
      'default',
      'outline',
      'ghost',
    ])
    expect(
      items.every(
        (e) =>
          e.getAttribute('data-slot') === 'button' && e.getAttribute('data-size') === 'default',
      ),
    ).toBe(true)
    expect(items[2]!.getAttribute('href')).toBe('/export')
    expect(items[0]!.getAttribute('type')).toBe('button')
  })

  test('on a phone the actions stack and each is full width; the row is a row from 561 px', () => {
    const b = full()
    const actions = b.querySelector('[data-slot="page-header-actions"]')!
    expect(actions.className).toContain('max-[560px]:flex-col')
    expect(actions.className).toContain('max-[560px]:items-stretch')
    for (const a of actions.children) expect(a.className).toContain('max-[560px]:w-full')
    expect(b.querySelector('[data-slot="page-header"] > div')!.className).toContain(
      'min-[561px]:flex-row',
    )
  })

  test('a title alone draws no back, no badge, no lede and no actions row', () => {
    const b = dom(render(h(PageHeader, { title: 'Settings' })))
    expect(
      b.querySelector('a.back, [data-slot="badge"], .lede, [data-slot="page-header-actions"]'),
    ).toBeNull()
  })

  test('the title and the words are text, never markup', () => {
    const b = dom(
      render(
        h(PageHeader, {
          title: evil,
          lede: evil,
          status: { label: evil },
          primary: { label: evil },
        }),
      ),
    )
    expect(b.querySelector('script')).toBeNull()
    expect(b.querySelector('h1')?.textContent).toBe(evil)
  })

  test('compact (D-268): one wrapping row of back link, title and actions; still one h1; the actions never stack or go full width', () => {
    const b = dom(
      render(
        h(PageHeader, {
          title: 'Review',
          back: { label: 'Sites', href: '/s' },
          primary: { label: 'Invite' },
          secondary: [{ label: 'Export', href: '/x' }],
          compact: true,
        }),
      ),
    )
    const header = b.querySelector('header[data-slot="page-header"]')!
    expect(header.hasAttribute('data-compact')).toBe(true)
    expect(header.className).toBe('flex flex-wrap items-baseline gap-x-4 gap-y-2')
    expect(b.querySelectorAll('h1')).toHaveLength(1)
    expect(header.firstElementChild!.className).toBe('back block w-fit shrink-0')
    const actions = b.querySelector('[data-slot="page-header-actions"]')!
    expect(actions.className).not.toMatch(/max-\[560px\]/)
    for (const a of actions.children) {
      expect(a.className).not.toContain('w-full')
      expect(a.getAttribute('data-size')).toBe('default')
    }
    expect(b.querySelector('[data-slot="page-header"] > div')!.className).toBe('contents')
  })

  test('without compact the header has no data-compact and no class of its own (the markup before D-268)', () => {
    const header = full().querySelector('header[data-slot="page-header"]')!
    expect(header.hasAttribute('data-compact')).toBe(false)
    expect(header.hasAttribute('class')).toBe(false)
  })

  test('the header is a data-forspring-ui island, so a [data-kit] app keeps the kit on its h1', () => {
    expect(
      full().querySelector('header[data-slot="page-header"]')?.hasAttribute('data-forspring-ui'),
    ).toBe(true)
  })
})

describe('Button', () => {
  test('data-variant and data-size are what shadcn-theme.css reads; no height, radius or ring class', () => {
    const b = dom(render(h(Button, { variant: 'destructive', size: 'sm' }, 'Delete')))
    const el = b.querySelector('button')!
    expect(el.getAttribute('data-slot')).toBe('button')
    expect(el.getAttribute('data-variant')).toBe('destructive')
    expect(el.getAttribute('data-size')).toBe('sm')
    expect(el.className).not.toMatch(/(^| )(h-\d|size-\d|rounded|ring|shadow)/)
  })

  test('asChild makes the child the button', () => {
    const b = dom(render(h(Button, { asChild: true }, h('a', { href: '/x' }, 'Go'))))
    expect(b.children).toHaveLength(1)
    expect(b.firstElementChild!.tagName).toBe('A')
    expect(b.firstElementChild!.getAttribute('data-slot')).toBe('button')
  })

  test('no raw colour in a class', () => {
    const all = (['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const).map(
      (v) => render(h(Button, { variant: v })),
    )
    expect(all.join(' ')).not.toMatch(/(\b(text|bg|border)-(white|black)\b|\[#)/)
  })
})

// The demo page has no Tailwind build: every class the blocks write is the kit's own or is in its stand-in list, so what the
// pictures show is what the classes ask for.
test('every utility class the blocks write is in the demo stand-in', () => {
  const kit = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')
  const markup = [
    render(
      h(PageHeader, {
        title: 't',
        lede: 'l',
        back: { label: 'b', href: '/' },
        status: { label: 's' },
        primary: { label: 'p' },
        secondary: [{ label: 'x', href: '/' }],
      }),
    ),
    render(
      h(PageHeader, {
        title: 't',
        lede: 'l',
        back: { label: 'b', href: '/' },
        status: { label: 's' },
        primary: { label: 'p' },
        secondary: [{ label: 'x', href: '/' }],
        compact: true,
      }),
    ),
    ...(['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const).flatMap((v) =>
      (['default', 'sm', 'lg', 'icon'] as const).map((s) =>
        render(h(Button, { variant: v, size: s })),
      ),
    ),
    ...(['default', 'secondary', 'outline', 'success', 'warning', 'destructive'] as const).map(
      (v) => render(h(Badge, { variant: v })),
    ),
  ].join('')
  const classes = new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(' ')))
  const esc = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
  const missing = [...classes].filter(
    (c) =>
      c &&
      !/^\[&(amp;)?_svg\]/.test(c) &&
      !UTILITIES.includes(`.${esc(c)}`) &&
      !kit.includes(`.${c}`),
  )
  expect(missing).toEqual([])
})
