// @vitest-environment happy-dom
// The React Menu (D-165) in a DOM: its aria wiring and its keyboard laws (the WAI-ARIA menu button pattern). happy-dom has
// no layout and no popover API, so the panel's place and the top layer are the browser's to show: the demo's menus are
// opened and measured by ui-audit (popover-anchor, menu-row-inset, hit-area), and test/roving.test.ts holds placePanel.

import { act, createElement as h, type ReactElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Menu, MenuItem, MenuSeparator, MenuTrigger } from '../src/react.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Harness(props: {
  onSelect?: (v: string) => void
  onOpenChange?: (o: boolean) => void
}): ReactElement {
  const [open, setOpen] = useState(false)
  return h(
    'div',
    null,
    h('button', { id: 'before', type: 'button' }, 'Before'),
    h(
      Menu,
      {
        open,
        onOpenChange: (o: boolean) => {
          props.onOpenChange?.(o)
          setOpen(o)
        },
        ...(props.onSelect ? { onSelect: props.onSelect } : {}),
      },
      h(
        MenuTrigger,
        { className: 'ghost small icon-only row-menu', 'aria-label': 'More about Acme' },
        '...',
      ),
      h(MenuItem, { value: 'open', href: '#acme' }, 'Open'),
      h(MenuItem, { value: 'rename' }, 'Rename'),
      h(MenuItem, { value: 'report' }, 'Report'),
      h(MenuItem, { value: 'remind', disabled: true }, 'Remind'),
      h(MenuSeparator),
      h(MenuItem, { value: 'delete', destructive: true }, 'Delete'),
    ),
    h('button', { id: 'after', type: 'button' }, 'After'),
    h('p', { id: 'outside' }, 'Outside'),
  )
}

let root: Root
let host: HTMLElement
const trigger = () => host.querySelector<HTMLButtonElement>('[aria-haspopup]')!
const panel = () => host.querySelector<HTMLElement>('[role="menu"]')!
const items = () => [...host.querySelectorAll<HTMLElement>('[role="menuitem"]')]
const active = () => document.activeElement as HTMLElement | null
const label = () => active()?.textContent ?? null

async function key(k: string, extra: KeyboardEventInit = {}) {
  await act(async () => {
    active()!.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }),
    )
  })
}
async function click(el: HTMLElement) {
  await act(async () => el.click())
}

async function mount(props: Parameters<typeof Harness>[0] = {}) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(h(Harness, props)))
}

beforeEach(() => {
  document.body.innerHTML = ''
})
afterEach(async () => {
  await act(async () => root.unmount())
})

describe('aria wiring', () => {
  test('the trigger names the menu it opens, the menu is named by the trigger, the items are real buttons and links', async () => {
    await mount()
    const t = trigger()
    const m = panel()
    expect(t.tagName).toBe('BUTTON')
    expect(t.type).toBe('button')
    expect(t.getAttribute('aria-haspopup')).toBe('menu')
    expect(t.getAttribute('aria-expanded')).toBe('false')
    expect(t.getAttribute('aria-controls')).toBe(m.id)
    expect(m.getAttribute('aria-labelledby')).toBe(t.id)
    expect(m.className).toBe('menu-panel')
    expect(m.getAttribute('popover')).toBe('manual')
    expect(m.hidden).toBe(true)
    expect(items().map((i) => i.tagName)).toEqual(['A', 'BUTTON', 'BUTTON', 'BUTTON', 'BUTTON'])
    expect(items().every((i) => i.tabIndex === -1)).toBe(true)
    expect(items()[0]!.getAttribute('href')).toBe('#acme')
    expect(items()[3]!.getAttribute('aria-disabled')).toBe('true')
    expect(items()[4]!.className).toBe('menu-item menu-item-danger')
    expect(host.querySelector('[role="separator"]')!.className).toBe('menu-separator')
  })

  test('two menus on one page never share an id', () => {
    const one = () =>
      h(
        Menu,
        { open: false, onOpenChange: () => {} },
        h(MenuTrigger, null, 'A'),
        h(MenuItem, { value: 'a' }, 'a'),
      )
    const html = renderToStaticMarkup(h('div', null, h(one), h(one)))
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
    expect(ids).toHaveLength(4)
    expect(new Set(ids).size).toBe(4)
  })

  test('a part outside a Menu says so', () => {
    expect(() => renderToStaticMarkup(h(MenuItem, { value: 'x' }, 'x'))).toThrow(/inside a Menu/)
  })
})

describe('the keyboard laws', () => {
  test('a click opens the menu on its first item and sets aria-expanded', async () => {
    await mount()
    await click(trigger())
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(panel().hidden).toBe(false)
    expect(label()).toBe('Open')
  })

  test('ArrowDown on the trigger opens on the first item, ArrowUp on the last', async () => {
    await mount()
    trigger().focus()
    await key('ArrowDown')
    expect(label()).toBe('Open')
    await key('Escape')
    await key('ArrowUp')
    expect(label()).toBe('Delete')
  })

  test('ArrowDown and ArrowUp move and wrap; a disabled item is reached; Home and End go to the ends', async () => {
    await mount()
    await click(trigger())
    const seen = []
    for (let i = 0; i < 6; i++) {
      await key('ArrowDown')
      seen.push(label())
    }
    expect(seen).toEqual(['Rename', 'Report', 'Remind', 'Delete', 'Open', 'Rename'])
    await key('ArrowUp')
    await key('ArrowUp')
    expect(label()).toBe('Delete')
    await key('Home')
    expect(label()).toBe('Open')
    await key('End')
    expect(label()).toBe('Delete')
  })

  test('type-ahead: a letter goes to the next item that starts with it', async () => {
    await mount()
    await click(trigger())
    await key('r')
    expect(label()).toBe('Rename')
    await key('r')
    expect(label()).toBe('Report')
    await key('d')
    // "rrd" typed within half a second is one word that matches nothing: focus stays
    expect(label()).toBe('Report')
  })

  test('Escape closes, puts focus back on the trigger, and does not reach a dialog around the menu', async () => {
    await mount()
    // React listens on the root (host): a listener above it stands for a dialog's own Escape handling
    const outer = vi.fn()
    document.addEventListener('keydown', outer)
    await click(trigger())
    await key('Escape')
    document.removeEventListener('keydown', outer)
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    expect(panel().hidden).toBe(true)
    expect(active()).toBe(trigger())
    expect(outer).not.toHaveBeenCalled()
  })

  test('choosing an item (click, Enter on a button) calls onSelect with its value, closes, and focuses the trigger', async () => {
    const onSelect = vi.fn()
    await mount({ onSelect })
    await click(trigger())
    await key('ArrowDown')
    // a button chooses on Enter by itself: the browser turns Enter into a click
    await click(active()!)
    expect(onSelect).toHaveBeenCalledWith('rename')
    expect(panel().hidden).toBe(true)
    expect(active()).toBe(trigger())
  })

  test('Space on a link item chooses it too', async () => {
    const onSelect = vi.fn()
    await mount({ onSelect })
    await click(trigger())
    expect(label()).toBe('Open')
    await key(' ')
    expect(onSelect).toHaveBeenCalledWith('open')
    expect(panel().hidden).toBe(true)
  })

  test('a disabled item does nothing when chosen; the menu stays open', async () => {
    const onSelect = vi.fn()
    await mount({ onSelect })
    await click(trigger())
    await click(items()[3]!)
    expect(onSelect).not.toHaveBeenCalled()
    expect(panel().hidden).toBe(false)
  })

  test('Tab closes the menu and moves on from the trigger', async () => {
    await mount()
    await click(trigger())
    await key('Tab')
    expect(panel().hidden).toBe(true)
    // focus is on the trigger as the browser's Tab runs, so Tab lands on what follows the trigger
    expect(active()).toBe(trigger())
  })

  test('a press outside closes it and leaves focus alone; a press on the trigger toggles it shut', async () => {
    const onOpenChange = vi.fn()
    await mount({ onOpenChange })
    await click(trigger())
    await act(async () => {
      document
        .getElementById('outside')!
        .dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }))
    })
    expect(panel().hidden).toBe(true)
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    await click(trigger())
    expect(panel().hidden).toBe(false)
    await act(async () => {
      trigger().dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }))
    })
    expect(panel().hidden).toBe(false)
    await click(trigger())
    expect(panel().hidden).toBe(true)
    expect(active()).toBe(trigger())
  })
})
