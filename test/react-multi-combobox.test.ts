// @vitest-environment happy-dom
// The React MultiCombobox's onValuesChange (D-176): the same arrays as the ui:multi-combobox-change event, removed on unmount.

import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, test, vi } from 'vitest'
import { MultiCombobox } from '../src/react.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const options = [
  { value: 'ines', label: 'Ines Holm' },
  { value: 'ole', label: 'Ole' },
]
const change = (el: Element, values: string[]) =>
  el.dispatchEvent(
    new CustomEvent('ui:multi-combobox-change', { bubbles: true, detail: { name: 'p', values } }),
  )

describe('MultiCombobox onValuesChange', () => {
  test('receives the event arrays, the latest callback is used, and unmount stops it', () => {
    const first = vi.fn()
    const second = vi.fn()
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const draw = (f: (v: string[]) => void) =>
      act(() =>
        root.render(h(MultiCombobox, { name: 'p', label: 'People', options, onValuesChange: f })),
      )
    draw(first)
    const el = host.querySelector('[data-multi-combobox]')!
    change(el, ['ines', 'ole'])
    expect(first).toHaveBeenCalledWith(['ines', 'ole'])
    draw(second)
    change(host.querySelector('[data-multi-combobox]')!, ['ole'])
    expect(second).toHaveBeenCalledWith(['ole'])
    expect(first).toHaveBeenCalledTimes(1)
    act(() => root.unmount())
    change(el, [])
    expect(second).toHaveBeenCalledTimes(1)
  })
  test('works without a callback', () => {
    const host = document.createElement('div')
    const root = createRoot(host)
    act(() => root.render(h(MultiCombobox, { name: 'p', label: 'People', options })))
    expect(() => change(host.querySelector('[data-multi-combobox]')!, ['ines'])).not.toThrow()
    act(() => root.unmount())
  })
})
