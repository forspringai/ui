// @vitest-environment happy-dom
// ActionButton and LinkButton with asChild (D-169) in a DOM: the child element is the button, so its handlers and ours
// both run on it (the child's first, ours unless it prevented the default), both refs get it, and a busy or disabled
// link does nothing and does not navigate. test/react-button.test.ts holds the markup.

import { act, createRef, createElement as h, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'
import { ActionButton, LinkButton } from '../src/react.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let host: HTMLElement
async function mount(el: ReactElement) {
  document.body.innerHTML = ''
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(el))
}
/** A click on the one element drawn, as a fresh cancelable event; returns it to read defaultPrevented. */
async function press(): Promise<MouseEvent> {
  const e = new MouseEvent('click', { bubbles: true, cancelable: true })
  await act(async () => host.firstElementChild!.dispatchEvent(e))
  return e
}
afterEach(async () => {
  await act(async () => root.unmount())
})

test('no wrapper: the child is the only element, and it is the one clicked', async () => {
  await mount(h(ActionButton, { asChild: true, variant: 'ghost' }, h('a', { href: '#x' }, 'Åbn')))
  expect(host.children).toHaveLength(1)
  const a = host.firstElementChild!
  expect(a.tagName).toBe('A')
  expect(a.className).toBe('button ghost')
  expect(a.getAttribute('href')).toBe('#x')
  expect(a.children).toHaveLength(0)
})

test("the child's onClick runs, then ours", async () => {
  const order: string[] = []
  await mount(
    h(
      ActionButton,
      { asChild: true, onClick: () => order.push('ours') },
      h('a', { href: '#x', onClick: () => order.push('child') }, 'Åbn'),
    ),
  )
  await press()
  expect(order).toEqual(['child', 'ours'])
})

test("a child that prevents the default stops ours (Radix Slot's rule)", async () => {
  const ours = vi.fn()
  await mount(
    h(
      LinkButton,
      { asChild: true, onClick: ours },
      h('a', { href: '#x', onClick: (e: { preventDefault(): void }) => e.preventDefault() }, 'Åbn'),
    ),
  )
  await press()
  expect(ours).not.toHaveBeenCalled()
})

test('busy and disabled links do nothing and do not navigate; the link stays focusable', async () => {
  for (const p of [{ busy: true }, { disabled: true }]) {
    const ours = vi.fn()
    const child = vi.fn()
    await mount(
      h(
        ActionButton,
        { asChild: true, onClick: ours, ...p },
        h('a', { href: '#x', onClick: child }, 'Åbn'),
      ),
    )
    const e = await press()
    expect(e.defaultPrevented).toBe(true)
    expect(ours).not.toHaveBeenCalled()
    expect(child).not.toHaveBeenCalled()
    expect(host.querySelector('a')!.hasAttribute('tabindex')).toBe(false)
  }
})

test('both refs get the element: the component’s and the child’s', async () => {
  const mine = createRef<HTMLAnchorElement>()
  const theirs = createRef<HTMLAnchorElement>()
  await mount(
    h(LinkButton, { asChild: true, ref: mine }, h('a', { href: '#x', ref: theirs }, 'Åbn')),
  )
  expect(mine.current).toBe(host.querySelector('a'))
  expect(theirs.current).toBe(host.querySelector('a'))
})

test('a router Link: our onClick reaches the component, which runs it before it navigates', async () => {
  const navigated: string[] = []
  // As react-router's Link: it calls the onClick it is given, then navigates unless the default was prevented.
  type Ev = { preventDefault(): void; defaultPrevented: boolean }
  const Link = (p: {
    to: string
    onClick?: (e: Ev) => void
    className?: string
    children?: unknown
  }) =>
    h(
      'a',
      {
        href: p.to,
        className: p.className,
        onClick: (e: Ev) => {
          p.onClick?.(e)
          if (!e.defaultPrevented) {
            e.preventDefault()
            navigated.push(p.to)
          }
        },
      },
      p.children as never,
    )
  const ours = vi.fn()
  await mount(
    h(
      LinkButton,
      { asChild: true, variant: 'ghost', onClick: ours },
      h(Link, { to: '/sites' }, 'Åbn'),
    ),
  )
  expect(host.innerHTML).toBe('<a href="/sites" class="button ghost">Åbn</a>')
  await press()
  expect(ours).toHaveBeenCalledTimes(1)
  expect(navigated).toEqual(['/sites'])
})
