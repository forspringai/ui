// @vitest-environment happy-dom
// The React Tabs (D-165) in a DOM: the aria wiring and the keyboard laws of the WAI-ARIA tabs pattern with automatic
// activation. The row's sideways scroll on a phone is the browser's: ui-audit measures the demo's six tabs at 380 px.

import { act, createElement as h, type ReactElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Tab, TabList, TabPanel, Tabs } from '../src/react.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const NAMES = ['Overview', 'Contacts', 'Invoices', 'Integrations', 'Settings', 'History']

function Harness(props: { onValueChange?: (v: string) => void; first?: string }): ReactElement {
  const [value, setValue] = useState(props.first ?? 'overview')
  return h(
    Tabs,
    {
      value,
      onValueChange: (v: string) => {
        props.onValueChange?.(v)
        setValue(v)
      },
    },
    h(
      TabList,
      { 'aria-label': 'Customer' },
      NAMES.map((n) => h(Tab, { key: n, value: n.toLowerCase() }, n)),
    ),
    NAMES.map((n) => h(TabPanel, { key: n, value: n.toLowerCase() }, h('p', null, `${n} panel`))),
  )
}

let root: Root
let host: HTMLElement
const tabs = () => [...host.querySelectorAll<HTMLElement>('[role="tab"]')]
const panels = () => [...host.querySelectorAll<HTMLElement>('[role="tabpanel"]')]
const active = () => document.activeElement as HTMLElement | null
const selected = () => tabs().find((t) => t.getAttribute('aria-selected') === 'true')!.textContent

async function key(k: string) {
  await act(async () => {
    active()!.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
    )
  })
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
  test('tablist, tabs and panels name each other; only the chosen tab is selected, in the Tab order and shown', async () => {
    await mount()
    const list = host.querySelector('[role="tablist"]')!
    expect(list.getAttribute('aria-label')).toBe('Customer')
    expect(list.className).toBe('tab-list')
    expect(tabs()).toHaveLength(6)
    expect(panels()).toHaveLength(6)
    tabs().forEach((t, i) => {
      const p = panels()[i]!
      expect(t.tagName).toBe('BUTTON')
      expect(t.className).toBe('tab')
      expect(t.getAttribute('aria-controls')).toBe(p.id)
      expect(p.getAttribute('aria-labelledby')).toBe(t.id)
      expect(t.getAttribute('aria-selected')).toBe(String(i === 0))
      expect(t.tabIndex).toBe(i === 0 ? 0 : -1)
      expect(p.hidden).toBe(i !== 0)
      expect(p.tabIndex).toBe(0)
    })
    expect(host.firstElementChild!.className).toBe('tabs')
  })

  test('a value with a space still makes a valid id list; two Tabs on a page never share an id', () => {
    const one = () =>
      h(
        Tabs,
        { value: 'a b', onValueChange: () => {} },
        h(TabList, { 'aria-label': 'x' }, h(Tab, { value: 'a b' }, 'A')),
        h(TabPanel, { value: 'a b' }, 'A'),
      )
    const html = renderToStaticMarkup(h('div', null, h(one), h(one)))
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!)
    expect(new Set(ids).size).toBe(4)
    for (const id of ids) expect(id).not.toMatch(/\s/)
  })
})

describe('the keyboard laws (automatic activation)', () => {
  test('ArrowRight and ArrowLeft move AND choose, wrapping at the ends', async () => {
    const onValueChange = vi.fn()
    await mount({ onValueChange })
    tabs()[0]!.focus()
    await key('ArrowRight')
    expect(active()!.textContent).toBe('Contacts')
    expect(selected()).toBe('Contacts')
    expect(onValueChange).toHaveBeenLastCalledWith('contacts')
    await key('ArrowLeft')
    await key('ArrowLeft')
    expect(selected()).toBe('History')
    expect(active()!.textContent).toBe('History')
    await key('ArrowRight')
    expect(selected()).toBe('Overview')
  })

  test('Home and End choose the first and the last', async () => {
    await mount({ first: 'invoices' })
    tabs()[2]!.focus()
    await key('End')
    expect(selected()).toBe('History')
    await key('Home')
    expect(selected()).toBe('Overview')
    expect(active()).toBe(tabs()[0])
  })

  test('roving tabindex: after a move only the new tab is in the Tab order, and its panel alone shows', async () => {
    await mount()
    tabs()[0]!.focus()
    await key('ArrowRight')
    await key('ArrowRight')
    expect(tabs().map((t) => t.tabIndex)).toEqual([-1, -1, 0, -1, -1, -1])
    expect(panels().map((p) => p.hidden)).toEqual([true, true, false, true, true, true])
    expect(panels()[2]!.textContent).toBe('Invoices panel')
  })

  test('up and down, letters and Enter are not moves; a click chooses', async () => {
    const onValueChange = vi.fn()
    await mount({ onValueChange })
    tabs()[0]!.focus()
    for (const k of ['ArrowDown', 'ArrowUp', 'i', 'Enter']) await key(k)
    expect(onValueChange).not.toHaveBeenCalled()
    await act(async () => tabs()[3]!.click())
    expect(selected()).toBe('Integrations')
    expect(onValueChange).toHaveBeenCalledWith('integrations')
  })

  test('right to left: ArrowLeft is the next tab', async () => {
    await mount()
    host.setAttribute('dir', 'rtl')
    ;(host.firstElementChild as HTMLElement).style.direction = 'rtl'
    host.querySelector<HTMLElement>('[role="tablist"]')!.style.direction = 'rtl'
    tabs()[0]!.focus()
    await key('ArrowLeft')
    expect(selected()).toBe('Contacts')
  })
})
