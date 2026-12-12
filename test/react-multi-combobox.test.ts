// @vitest-environment happy-dom
// The React ControlledMultiCombobox (D-154's model in a controlled component): the same static markup as multiCombobox(), and
// the model's laws in a DOM: typing filters, Enter picks, Backspace in the empty field takes the last chip off, max disables
// the rest with its reason, the status words, one hidden input per chosen value in order.

import { act, createElement as h, type ReactElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { multiCombobox } from '../src/html.ts'
import { ControlledMultiCombobox } from '../src/react.ts'
import { createModel } from '../src/scripts/multi-combobox.ts'

// createModel is wrapped (still the real one) so a test can count how often the component rebuilds the model.
vi.mock('../src/scripts/multi-combobox.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/scripts/multi-combobox.ts')>()
  return { ...actual, createModel: vi.fn(actual.createModel) }
})

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const OPTIONS = [
  { value: 'anna', label: 'Anna Andersen', hint: 'Sales' },
  { value: 'bo', label: 'Bo Berg' },
  { value: 'carl', label: 'Carl Clausen', disabled: true },
  { value: 'dina', label: 'Dina Dam' },
  { value: 'ea', label: '' },
  { value: 'aero', label: 'Ærø Øst' },
]

// React writes an attribute with no value as =""; multiCombobox() writes it bare; React closes an input with "/>", spells
// autoComplete in camel case and puts a hidden input's `disabled` before its name. The same HTML (attribute names are
// case-free, their order is not meaningful), so compared without those four.
const plain = (s: string) =>
  s
    .replace(/=""/g, '')
    .replace(/ autoComplete=/g, ' autocomplete=')
    .replace(/(<input[^>]*?)\/>/g, '$1>')
    .replace(/<input type="hidden"([^>]*)>/g, (_m, a: string) => {
      const parts = a.match(/ [a-z]+(?:="[^"]*")?/g) ?? []
      return `<input type="hidden"${parts.sort().join('')}>`
    })
const reactHtml = (p: Record<string, unknown>) => {
  const { selected, help, ...rest } = p
  return renderToStaticMarkup(
    h(ControlledMultiCombobox, {
      value: (selected as string[] | undefined) ?? [],
      onValueChange: () => {},
      ...(help === undefined ? {} : { hint: help as string }),
      ...rest,
    } as never),
  )
}

describe('markup', () => {
  const cases: [string, Record<string, unknown>][] = [
    ['plain', { name: 'people', label: 'People', options: OPTIONS, lang: 'en' }],
    [
      'chosen, help, placeholder, danish',
      {
        name: 'people',
        label: 'Folk',
        options: OPTIONS,
        selected: ['bo', 'anna', 'nobody', 'bo', 'ea'],
        help: 'Who is on it',
        placeholder: 'Find',
      },
    ],
    [
      'max reached and required',
      {
        name: 'p[]',
        label: 'People',
        options: OPTIONS,
        selected: ['bo', 'dina'],
        max: 2,
        required: true,
        lang: 'en',
      },
    ],
    [
      'required, none chosen',
      { name: 'people', label: 'People', options: OPTIONS, required: true },
    ],
    [
      'disabled',
      { name: 'people', label: 'People', options: OPTIONS, selected: ['bo'], disabled: true },
    ],
    ['own id, no options', { name: 'people', id: 'who', label: 'People', options: [], lang: 'en' }],
    [
      'more than shown at once',
      {
        name: 'many',
        label: 'Many',
        options: Array.from({ length: 130 }, (_, i) => ({ value: `v${i}`, label: `Item ${i}` })),
        lang: 'en',
      },
    ],
  ]
  for (const [name, p] of cases) {
    test(`equals multiCombobox(): ${name}`, () => {
      const { help, ...rest } = p
      expect(plain(reactHtml(p))).toBe(
        plain(String(multiCombobox({ ...rest, ...(help === undefined ? {} : { help }) } as never))),
      )
    })
  }

  test('a blank label is refused, as the helper does', () => {
    expect(() => reactHtml({ name: 'x', label: ' ', options: [] })).toThrow(/label/)
  })
})

function Harness(props: {
  initial?: string[]
  max?: number
  onValueChange?: (v: string[]) => void
}): ReactElement {
  const [value, setValue] = useState<string[]>(props.initial ?? [])
  return h(ControlledMultiCombobox, {
    name: 'people',
    label: 'People',
    options: OPTIONS,
    lang: 'en',
    value,
    ...(props.max === undefined ? {} : { max: props.max }),
    onValueChange: (v: string[]) => {
      props.onValueChange?.(v)
      setValue(v)
    },
  })
}

let root: Root
let host: HTMLElement
let mounted = false
const input = () => host.querySelector<HTMLInputElement>('.mc-input')!
const listbox = () => host.querySelector<HTMLElement>('.mc-listbox')!
const visible = () =>
  [...host.querySelectorAll<HTMLElement>('.mc-option')]
    .filter((o) => !o.hasAttribute('hidden'))
    .map((o) => o.getAttribute('data-value'))
const chips = () =>
  [...host.querySelectorAll('.mc-chips .mc-chip')].map((c) => c.getAttribute('data-value'))
const hiddenValues = () =>
  [...host.querySelectorAll<HTMLInputElement>('input[type="hidden"]')].map(
    (i) => `${i.name}=${i.value}`,
  )
const status = () => host.querySelector('.mc-status')!.textContent

async function mount(props: Parameters<typeof Harness>[0] = {}) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  mounted = true
  await act(async () => root.render(h(Harness, props)))
}
async function type(text: string) {
  await act(async () => {
    input().focus()
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    set.call(input(), text)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function key(k: string) {
  await act(async () => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
  })
}
async function click(el: Element) {
  await act(async () => (el as HTMLElement).click())
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(async () => {
  if (mounted) {
    await act(async () => root.unmount())
    host.remove()
    mounted = false
  }
  vi.useRealTimers()
})

describe('the model in a DOM', () => {
  test('typing filters the list and opens it; a word inside a label and a folded letter match', async () => {
    await mount()
    expect(listbox().hasAttribute('hidden')).toBe(true)
    await type('b')
    expect(listbox().hasAttribute('hidden')).toBe(false)
    expect(input().getAttribute('aria-expanded')).toBe('true')
    expect(visible()).toEqual(['bo'])
    await type('aero')
    expect(visible()).toEqual(['aero'])
    await type('zz')
    expect(visible()).toEqual([])
    expect(host.querySelector('.mc-empty')!.hasAttribute('hidden')).toBe(false)
  })

  test('the arrows move the active option, Enter picks it and clears the text', async () => {
    const seen: string[][] = []
    await mount({ onValueChange: (v) => seen.push(v) })
    await type('d')
    await key('ArrowDown')
    expect(input().getAttribute('aria-activedescendant')).toBe('people-opt-dina')
    await key('Enter')
    expect(seen).toEqual([['dina']])
    expect(chips()).toEqual(['dina'])
    expect(input().value).toBe('')
    expect(listbox().hasAttribute('hidden')).toBe(false)
  })

  test('a disabled option is never picked; a tap on an option picks it', async () => {
    await mount()
    await click(input())
    await click(host.querySelector('[data-value="carl"]')!)
    expect(chips()).toEqual([])
    await click(host.querySelector('[data-value="bo"]')!)
    expect(chips()).toEqual(['bo'])
    expect(host.querySelector('[data-value="bo"].mc-option')!.getAttribute('aria-selected')).toBe(
      'true',
    )
  })

  test('Backspace in the empty field removes the last chip; with text it only edits', async () => {
    const seen: string[][] = []
    await mount({ initial: ['anna', 'bo'], onValueChange: (v) => seen.push(v) })
    await key('Backspace')
    expect(seen).toEqual([['anna']])
    expect(chips()).toEqual(['anna'])
    await type('x')
    await key('Backspace')
    expect(chips()).toEqual(['anna'])
  })

  test('the remove button of a chip removes that one', async () => {
    await mount({ initial: ['anna', 'bo', 'dina'] })
    await click(host.querySelector('.mc-chip[data-value="bo"] .mc-chip-remove')!)
    expect(chips()).toEqual(['anna', 'dina'])
  })

  test('max disables the rest and says why', async () => {
    await mount({ initial: ['anna'], max: 2 })
    const limit = () => host.querySelector('.mc-limit')!
    expect(limit().hasAttribute('hidden')).toBe(true)
    await click(input())
    await click(host.querySelector('[data-value="bo"]')!)
    expect(chips()).toEqual(['anna', 'bo'])
    expect(limit().hasAttribute('hidden')).toBe(false)
    expect(limit().textContent).toBe('At most 2')
    const dina = host.querySelector('[data-value="dina"]')!
    expect(dina.getAttribute('aria-disabled')).toBe('true')
    expect(host.querySelector('[data-value="bo"]')!.getAttribute('aria-disabled')).toBeNull()
    await click(dina)
    expect(chips()).toEqual(['anna', 'bo'])
    expect(status()).toBe('At most 2')
  })

  test('the status region: a pick and a removal at once, results once typing pauses', async () => {
    await mount()
    await click(input())
    await click(host.querySelector('[data-value="anna"]')!)
    expect(status()).toBe('Anna Andersen selected, 1 selected')
    await click(host.querySelector('.mc-chip .mc-chip-remove')!)
    expect(status()).toBe('Anna Andersen removed, 0 selected')
    await type('d')
    expect(status()).toBe('Anna Andersen removed, 0 selected')
    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(status()).toBe('1 result')
  })

  test('one hidden input per chosen value, in order of choice, with the field name', async () => {
    await mount({ initial: ['dina'] })
    await click(input())
    await click(host.querySelector('[data-value="anna"]')!)
    await click(host.querySelector('[data-value="bo"]')!)
    expect(hiddenValues()).toEqual(['people=dina', 'people=anna', 'people=bo'])
    await click(host.querySelector('.mc-chip[data-value="anna"] .mc-chip-remove')!)
    expect(hiddenValues()).toEqual(['people=dina', 'people=bo'])
  })

  test('it draws what value says: an outside change shows, unknown values are dropped', async () => {
    await mount({ initial: ['nobody', 'bo'] })
    expect(chips()).toEqual(['bo'])
    expect(hiddenValues()).toEqual(['people=bo'])
  })

  test('Escape closes the list, then clears the text; Tab closes', async () => {
    await mount()
    await type('b')
    await key('Escape')
    expect(listbox().hasAttribute('hidden')).toBe(true)
    expect(input().value).toBe('b')
    await key('Escape')
    expect(input().value).toBe('')
    await key('ArrowDown')
    expect(listbox().hasAttribute('hidden')).toBe(false)
    await key('Tab')
    expect(listbox().hasAttribute('hidden')).toBe(true)
  })

  test('the page script does not also act: a document listener never sees the events', async () => {
    await mount()
    const heard = vi.fn()
    document.addEventListener('click', heard)
    document.addEventListener('input', heard)
    await click(input())
    await type('b')
    document.removeEventListener('click', heard)
    document.removeEventListener('input', heard)
    expect(heard).not.toHaveBeenCalled()
  })

  test('keydown, mousedown and focusout stop at the React root too', async () => {
    await mount()
    const heard = vi.fn()
    const types = ['keydown', 'mousedown', 'focusout']
    for (const t of types) document.addEventListener(t, heard)
    await type('b')
    await key('ArrowDown')
    await key('Tab')
    await act(async () => {
      host
        .querySelector('.mc-option')!
        .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      input().dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    for (const t of types) document.removeEventListener(t, heard)
    expect(heard).not.toHaveBeenCalled()
  })

  test('the model is built once over renders with the same lang, again when lang changes', async () => {
    const make = vi.mocked(createModel)
    make.mockClear()
    await mount()
    await type('b')
    await key('ArrowDown')
    expect(make).toHaveBeenCalledTimes(1)
    const props = { name: 'people', label: 'People', options: OPTIONS, value: [] as string[] }
    await act(async () =>
      root.render(h(ControlledMultiCombobox, { ...props, lang: 'da', onValueChange: () => {} })),
    )
    expect(make).toHaveBeenCalledTimes(2)
  })
})
