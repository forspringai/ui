// @vitest-environment happy-dom
// The AppSpring blocks, batch 2 (epic doz): TypedValue, DataTable, FormBlock and ActionButton, with the shadcn field parts they
// stand on. Static markup for the structure (semantics, words, classes), a DOM for what a person does (sort, page, press, type).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement as h, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  actionButtonPage,
  dataTablePage,
  formPage,
  typedValuePage,
  UTILITIES_2,
} from '../demo/blocks/batch2.ts'
import { UTILITIES } from '../demo/blocks.ts'
import {
  ActionButton,
  Badge,
  Checkbox,
  DataTable,
  type DataTableColumn,
  FormBlock,
  FormField,
  Input,
  Select,
  Textarea,
  TypedValue,
} from '../src/blocks/index.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const render = (el: ReactElement) => renderToStaticMarkup(el)
const dom = (markup: string) => {
  document.body.innerHTML = markup
  return document.body
}
const evil = `<script>alert("x")</script>`
const text = (el: ReactElement) => dom(render(el)).textContent

// -- TypedValue ---------------------------------------------------------------------------------------------------------

describe('TypedValue', () => {
  test('money: the amount with its currency in the reader’s locale, at the end of the cell, in tabular figures', () => {
    const en = dom(
      render(
        h(TypedValue, { kind: 'money', value: { amount: 1234567.5, currency: 'DKK' }, lang: 'en' }),
      ),
    ).firstElementChild!
    const da = dom(
      render(
        h(TypedValue, { kind: 'money', value: { amount: 1234567.5, currency: 'DKK' }, lang: 'da' }),
      ),
    ).firstElementChild!
    expect(en.textContent).toMatch(/DKK\s?1,234,567\.50/)
    expect(da.textContent?.replace(/\s/g, ' ')).toBe('1.234.567,50 kr.')
    expect(en.className).toContain('text-end')
    expect(en.className).toContain('tabular-nums')
  })

  test('money: a currency the platform does not know is shown as given, never guessed; a non-number is empty', () => {
    expect(text(h(TypedValue, { kind: 'money', value: { amount: 5, currency: 'XX' } }))).toBe(
      '5 XX',
    )
    expect(
      dom(
        render(h(TypedValue, { kind: 'money', value: { amount: 'abc', currency: 'DKK' } })),
      ).querySelector('[data-empty]'),
    ).not.toBeNull()
  })

  test('number: grouped by the language; fraction digits are asked for', () => {
    expect(text(h(TypedValue, { kind: 'number', value: 1234567.891, lang: 'en' }))).toBe(
      '1,234,567.891',
    )
    expect(text(h(TypedValue, { kind: 'number', value: 1234567.891, lang: 'da' }))).toBe(
      '1.234.567,891',
    )
    expect(text(h(TypedValue, { kind: 'number', value: 1.256, maximumFractionDigits: 1 }))).toBe(
      '1.3',
    )
  })

  test('date: a calendar day is the same day in every time zone; datetime names its zone', () => {
    const d = dom(
      render(h(TypedValue, { kind: 'date', value: '2026-12-16', lang: 'en' })),
    ).querySelector('time')!
    expect(d.textContent).toBe('16 Dec 2026')
    expect(d.getAttribute('datetime')).toBe('2026-12-16')
    const t = dom(
      render(h(TypedValue, { kind: 'datetime', value: '2026-12-16T14:30:00Z', lang: 'en' })),
    ).querySelector('time')!
    expect(t.textContent).toMatch(/16 Dec 2026.*14:30.*UTC/)
    const cph = dom(
      render(
        h(TypedValue, {
          kind: 'datetime',
          value: '2026-12-16T14:30:00Z',
          lang: 'da',
          timeZone: 'Europe/Copenhagen',
        }),
      ),
    ).querySelector('time')!
    expect(cph.textContent).toMatch(/15[.:]30/)
    expect(text(h(TypedValue, { kind: 'date', value: 'next week' }))).toBe('next week')
  })

  test('file: a link by its name with the size beside it; no href is plain text; a javascript: link is not followed', () => {
    const b = dom(
      render(
        h(TypedValue, {
          kind: 'file',
          value: { name: 'report.pdf', size: 2480000, href: '/f/1' },
          lang: 'da',
        }),
      ),
    )
    expect(b.querySelector('a')?.getAttribute('href')).toBe('/f/1')
    expect(b.querySelector('a')?.textContent).toBe('report.pdf')
    expect(b.textContent).toContain('(2,5 MB)')
    expect(
      dom(
        render(h(TypedValue, { kind: 'file', value: { name: 'x', href: 'javascript:alert(1)' } })),
      )
        .querySelector('a')
        ?.getAttribute('href'),
    ).toBe('#')
    expect(
      dom(render(h(TypedValue, { kind: 'file', value: { name: 'x', size: 12 } }))).querySelector(
        'a',
      ),
    ).toBeNull()
  })

  test('boolean is a word, in the language, never a colour', () => {
    expect(text(h(TypedValue, { kind: 'boolean', value: true, lang: 'en' }))).toBe('Yes')
    expect(text(h(TypedValue, { kind: 'boolean', value: false, lang: 'en' }))).toBe('No')
    expect(text(h(TypedValue, { kind: 'boolean', value: true, lang: 'da' }))).toBe('Ja')
    expect(text(h(TypedValue, { kind: 'boolean', value: false, lang: 'da' }))).toBe('Nej')
  })

  test('withheld: the word and a lock, no value, and nothing of its length', () => {
    const el = dom(render(h(TypedValue, { kind: 'withheld', lang: 'en' }))).firstElementChild!
    expect(el.textContent).toBe('Withheld')
    expect(el.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(el.getAttribute('data-slot')).toBe('badge')
    expect(text(h(TypedValue, { kind: 'withheld', lang: 'da' }))).toBe('Tilbageholdt')
    // Even a caller that passes the value (a loose cast) gets the same bytes: the value is not read.
    const loose = render(h(TypedValue, { kind: 'withheld', value: 'secret-1234567890' } as never))
    expect(loose).toBe(render(h(TypedValue, { kind: 'withheld' })))
    expect(loose).not.toContain('secret')
  })

  test('an empty value of any kind is an en dash with "no value" for a screen reader; Danish says its own', () => {
    for (const p of [
      { kind: 'money', value: null },
      { kind: 'date', value: undefined },
      { kind: 'file', value: null },
      { kind: 'text', value: '   ' },
      { kind: 'number', value: null },
      { kind: 'boolean', value: null },
    ] as const) {
      const el = dom(render(h(TypedValue, p))).firstElementChild!
      expect(el.querySelector('[aria-hidden="true"]')?.textContent).toBe('–')
      expect(el.querySelector('.visually-hidden')?.textContent).toBe('no value')
    }
    expect(
      dom(render(h(TypedValue, { kind: 'text', value: '', lang: 'da' }))).querySelector(
        '.visually-hidden',
      )?.textContent,
    ).toBe('ingen værdi')
    // zero is a value
    expect(text(h(TypedValue, { kind: 'number', value: 0 }))).toBe('0')
  })

  test('what a person wrote is text, never markup', () => {
    expect(render(h(TypedValue, { kind: 'text', value: evil }))).not.toContain('<script>')
    expect(
      render(h(TypedValue, { kind: 'file', value: { name: evil, href: '/x' } })),
    ).not.toContain('<script>')
  })
})

// -- DataTable ----------------------------------------------------------------------------------------------------------

type Row = { id: string; name: string; qty: number }
const rows: Row[] = [
  { id: 'a', name: 'Acme Energi', qty: 3 },
  { id: 'b', name: 'Globex Foods', qty: 12 },
  { id: 'c', name: 'Holm Snedkeri', qty: 7 },
]
const columns: DataTableColumn<Row>[] = [
  { key: 'name', header: 'Name', rowHeader: true, sortable: true },
  { key: 'qty', header: 'Quantity', align: 'end', sortable: true },
]
const table = (extra: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) =>
  h(DataTable<Row>, { columns, rows, rowKey: (r) => r.id, label: 'Stock', ...extra })

describe('DataTable markup', () => {
  test('a labelled region a keyboard can reach holds the table; the caption names it', () => {
    const b = dom(render(table({ caption: 'Stock on hand' })))
    const region = b.querySelector('[role="region"]')!
    expect(region.getAttribute('aria-label')).toBe('Stock')
    expect(region.getAttribute('tabindex')).toBe('0')
    expect(region.className).toContain('overflow-x-auto')
    expect(region.className).toContain('focus-visible:outline-2')
    expect(b.querySelector('caption')?.textContent).toBe('Stock on hand')
    expect(b.querySelector('caption')?.className).not.toContain('visually-hidden')
    // no caption: the label is still the table's name, for a screen reader only
    const bare = dom(render(table()))
    expect(bare.querySelector('caption')?.textContent).toBe('Stock')
    expect(bare.querySelector('caption')?.className).toBe('visually-hidden')
  })

  test('a column with an empty header is drawn, never thrown on: the audit names it (table-header-cells, D-273)', () => {
    const b = dom(
      render(table({ columns: [...columns, { key: 'a', header: '' }] as typeof columns })),
    )
    expect([...b.querySelectorAll('thead th')].map((t) => t.textContent)).toEqual([
      'Name',
      'Quantity',
      '',
    ])
    expect(b.querySelectorAll('tbody tr:first-child > :is(td, th)')).toHaveLength(3)
  })

  test('headers are scoped; the row header is a th scope=row; cells follow the columns', () => {
    const b = dom(render(table()))
    expect([...b.querySelectorAll('thead th')].map((t) => t.getAttribute('scope'))).toEqual([
      'col',
      'col',
    ])
    expect(
      [...b.querySelectorAll('tbody tr')].map((r) => r.querySelector('th')?.getAttribute('scope')),
    ).toEqual(['row', 'row', 'row'])
    expect([...b.querySelectorAll('tbody tr:first-child td')].map((c) => c.textContent)).toEqual([
      '3',
    ])
  })

  test('numbers sit at the end of the cell in tabular figures, the header with them', () => {
    const b = dom(render(table()))
    expect(b.querySelectorAll('thead th')[1]!.className).toContain('text-end')
    expect(b.querySelector('tbody td')!.className).toContain('text-end')
    expect(b.querySelector('tbody td')!.className).toContain('tabular-nums')
    expect(b.querySelector('tbody th')!.className).toContain('text-start')
  })

  test('the sorted header says its order twice: aria-sort and an arrow that is hidden from a screen reader', () => {
    const b = dom(render(table({ sort: { key: 'qty', dir: 'desc' }, onSortChange: () => {} })))
    const ths = [...b.querySelectorAll('thead th')]
    expect(ths[0]!.getAttribute('aria-sort')).toBeNull()
    expect(ths[1]!.getAttribute('aria-sort')).toBe('descending')
    expect(ths[1]!.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(
      dom(render(table({ sort: { key: 'qty', dir: 'asc' } })))
        .querySelectorAll('thead th')[1]!
        .getAttribute('aria-sort'),
    ).toBe('ascending')
  })

  test('a sortable header is a button only when the app can sort; a plain header is text', () => {
    expect(
      dom(render(table({ onSortChange: () => {} }))).querySelectorAll('thead button'),
    ).toHaveLength(2)
    expect(dom(render(table())).querySelectorAll('thead button')).toHaveLength(0)
    const plain = render(
      h(DataTable<Row>, {
        columns: [{ key: 'name', header: 'Name' }],
        rows,
        rowKey: (r) => r.id,
        label: 'x',
        onSortChange: () => {},
      }),
    )
    expect(dom(plain).querySelector('thead button')).toBeNull()
  })

  test('the default cell reads the row’s field; an empty one is an en dash', () => {
    const b = dom(
      render(
        h(DataTable<{ id: string; v: string | null }>, {
          columns: [{ key: 'v', header: 'V' }],
          rows: [
            { id: '1', v: 'x' },
            { id: '2', v: null },
          ],
          rowKey: (r) => r.id,
          label: 'x',
        }),
      ),
    )
    expect([...b.querySelectorAll('tbody td')].map((c) => c.textContent)).toEqual(['x', '–'])
  })

  test('empty and loading say so in one cell as wide as the table; the region is busy while loading', () => {
    const e = dom(render(table({ rows: [], empty: 'No stock.', rowActions: () => [] })))
    expect(e.querySelector('tbody td')?.getAttribute('colspan')).toBe('3')
    expect(e.querySelector('tbody')?.textContent).toBe('No stock.')
    const l = dom(render(table({ loading: true, lang: 'da' })))
    expect(l.querySelector('[role="region"]')?.getAttribute('aria-busy')).toBe('true')
    expect(l.querySelector('tbody [role="status"]')?.textContent).toBe('Indlæser')
    expect(l.querySelectorAll('tbody tr')).toHaveLength(1)
  })

  test('the filter slot sits above the table; the words and cells are text, never markup', () => {
    const b = dom(
      render(
        table({
          filters: h('input', { id: 'f' }),
          rows: [{ id: '1', name: evil, qty: 1 }],
          label: evil,
        }),
      ),
    )
    expect(
      b.querySelector('[data-slot="data-table"]')!.firstElementChild!.querySelector('#f'),
    ).not.toBeNull()
    expect(b.querySelector('script')).toBeNull()
  })
})

describe('DataTable row actions', () => {
  const actions = (n: number) => () =>
    [
      { value: 'open', label: 'Open', href: '/o' },
      { value: 'edit', label: 'Edit' },
      { value: 'delete', label: 'Delete', destructive: true },
    ].slice(0, n)

  test('none: no cell content; one: a small button with the name of the row; a link when it goes somewhere', () => {
    const none = dom(render(table({ rowActions: () => [] })))
    expect(none.querySelector('thead th:last-child .visually-hidden')?.textContent).toBe('Actions')
    expect(none.querySelector('tbody td:last-child')?.textContent).toBe('')
    const one = dom(render(table({ rowActions: actions(1), rowName: (r) => r.name })))
    const a = one.querySelector('tbody td:last-child a')!
    expect(a.getAttribute('data-slot')).toBe('button')
    expect(a.getAttribute('data-size')).toBe('sm')
    expect(a.getAttribute('href')).toBe('/o')
  })

  test('two or more: the kit’s row menu, its trigger named by the row, the destructive item last after a separator', () => {
    const b = dom(render(table({ rowActions: actions(3), rowName: (r) => r.name, lang: 'da' })))
    const t = b.querySelector('tbody tr:first-child [aria-haspopup="menu"]')!
    expect(t.getAttribute('aria-label')).toBe('Handlinger for Acme Energi')
    expect(t.className).toContain('row-menu')
    const items = [...b.querySelectorAll('tbody tr:first-child [role="menuitem"]')]
    expect(items.map((i) => i.textContent)).toEqual(['Open', 'Edit', 'Delete'])
    expect(items[2]!.className).toContain('menu-item-danger')
    expect(b.querySelector('tbody tr:first-child [role="separator"]')).not.toBeNull()
  })
})

describe('DataTable in a DOM', () => {
  let root: Root
  let host: HTMLElement
  const mount = async (el: ReactElement) => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => root.render(el))
  }
  beforeEach(() => {
    document.body.innerHTML = ''
  })
  afterEach(async () => {
    await act(async () => root.unmount())
  })
  const click = (el: Element | null) => act(async () => (el as HTMLElement).click())

  test('a sort press asks for asc, then desc, then none; another column starts at asc', async () => {
    const seen: unknown[] = []
    const Harness = () =>
      table({ sort: { key: 'name', dir: 'asc' }, onSortChange: (s) => seen.push(s) })
    await mount(h(Harness))
    const [name, qty] = [...host.querySelectorAll('thead button')]
    await click(name!)
    await click(qty!)
    expect(seen).toEqual([
      { key: 'name', dir: 'desc' },
      { key: 'qty', dir: 'asc' },
    ])
    seen.length = 0
    await act(async () =>
      root.render(table({ sort: { key: 'name', dir: 'desc' }, onSortChange: (s) => seen.push(s) })),
    )
    await click(host.querySelector('thead button'))
    expect(seen).toEqual([null])
  })

  test('paging: the range in words, Previous and Next ask for their page, and an end is disabled', async () => {
    const go = vi.fn()
    await mount(table({ paging: { page: 2, pageSize: 10, total: 25, onPageChange: go } }))
    const nav = host.querySelector('nav')!
    expect(nav.getAttribute('aria-label')).toBe('Pages')
    expect(nav.querySelector('p')?.textContent).toBe('Showing 11–20 of 25')
    const [prev, next] = [...nav.querySelectorAll('button')]
    await click(prev!)
    await click(next!)
    expect(go.mock.calls).toEqual([[1], [3]])
    await act(async () =>
      root.render(
        table({ lang: 'da', paging: { page: 3, pageSize: 10, total: 25, onPageChange: go } }),
      ),
    )
    expect(host.querySelector('nav p')?.textContent).toBe('Viser 21–25 af 25')
    expect(host.querySelectorAll<HTMLButtonElement>('nav button')[1]!.disabled).toBe(true)
    await act(async () =>
      root.render(table({ paging: { page: 1, pageSize: 10, total: 0, onPageChange: go } })),
    )
    expect(host.querySelector('nav p')?.textContent).toBe('Showing 0 of 0')
  })

  test('a row action runs; a one-action row’s button too', async () => {
    const edit = vi.fn()
    const only = vi.fn()
    await mount(
      table({
        rowActions: (r) => (r.id === 'a' ? [{ value: 'x', label: 'Do it', onSelect: only }] : []),
      }),
    )
    await click(host.querySelector('tbody td:last-child button'))
    expect(only).toHaveBeenCalledTimes(1)
    await act(async () =>
      root.render(
        table({
          rowActions: () => [
            { value: 'open', label: 'Open' },
            { value: 'edit', label: 'Edit', onSelect: edit },
          ],
        }),
      ),
    )
    await click(host.querySelector('tbody tr [aria-haspopup]'))
    await click(
      [...host.querySelectorAll('tbody tr:first-child [role="menuitem"]')].find(
        (i) => i.textContent === 'Edit',
      )!,
    )
    expect(edit).toHaveBeenCalledTimes(1)
  })
})

// -- FormBlock ----------------------------------------------------------------------------------------------------------

describe('FormBlock and its fields', () => {
  const form = (extra: Partial<Parameters<typeof FormBlock>[0]> = {}) =>
    h(
      FormBlock,
      { id: 'f', ...extra },
      h(FormField, {
        name: 'email',
        label: 'E-mail',
        hint: 'Work address.',
        error: 'Needs an @',
        required: true,
        children: h(Input, { type: 'email' }),
      }),
      h(FormField, { name: 'bio', label: 'Bio', optional: true, children: h(Textarea) }),
      h(FormField, {
        name: 'country',
        label: 'Country',
        children: h(Select, null, h('option', { value: 'dk' }, 'Denmark')),
      }),
      h(FormField, { name: 'copy', label: 'Send a copy', children: h(Checkbox) }),
    )

  test('a field wires its label, hint and error: for/id, aria-describedby in order, aria-invalid, aria-required', () => {
    const b = dom(render(form()))
    const input = b.querySelector<HTMLInputElement>('#email')!
    expect(b.querySelector('label[for="email"]')?.textContent).toContain('E-mail')
    expect(input.getAttribute('name')).toBe('email')
    expect(input.getAttribute('aria-describedby')).toBe('email-hint email-error')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-required')).toBe('true')
    expect(b.querySelector('#email-hint')?.textContent).toBe('Work address.')
    expect(b.querySelector('#email-error')?.textContent).toBe('Needs an @')
    // the error is words and an icon, and the other fields carry no aria for what they lack
    expect(b.querySelector('#email-error svg')).not.toBeNull()
    expect(b.querySelector('#bio')?.getAttribute('aria-invalid')).toBeNull()
    expect(b.querySelector('#bio')?.getAttribute('aria-describedby')).toBeNull()
  })

  test('required and optional are said in words, in the form’s language', () => {
    expect(dom(render(form())).querySelector('label[for="email"]')?.textContent).toBe(
      'E-mailRequired',
    )
    expect(dom(render(form())).querySelector('label[for="bio"]')?.textContent).toBe('BioOptional')
    expect(
      dom(
        render(
          h(FormField, { name: 'a', label: 'A', optional: true, lang: 'da', children: h(Input) }),
        ),
      ).querySelector('label')?.textContent,
    ).toBe('AValgfri')
  })

  test('the parts are shadcn’s, by data-slot; the geometry is the theme’s, so no height, radius or ring class', () => {
    const b = dom(render(form()))
    expect(b.querySelector('#email')?.getAttribute('data-slot')).toBe('input')
    expect(b.querySelector('#bio')?.getAttribute('data-slot')).toBe('textarea')
    expect(b.querySelector('#country')?.getAttribute('data-slot')).toBe('select-trigger')
    expect(b.querySelector('#country')?.tagName).toBe('SELECT')
    expect(b.querySelector('#copy')?.getAttribute('data-slot')).toBe('checkbox')
    expect(b.querySelector('label')?.getAttribute('data-slot')).toBe('label')
    for (const sel of ['#email', '#bio', '#country']) {
      expect(b.querySelector(sel)!.className).not.toMatch(/(^| )(h-\d|size-\d|rounded|ring|shadow)/)
    }
  })

  test('the rhythm is the kit’s tokens: 16 px between fields, 8 px label to control, 4 px control to hint', () => {
    const b = dom(render(form()))
    expect(b.querySelector('form')!.className).toContain('gap-4')
    expect(b.querySelector('[data-slot="form-field"] > div')!.className).toContain('mb-2')
    expect(b.querySelector('#email-hint')!.className).toContain('mt-1')
  })

  test('a checkbox is beside its label, and the label is the 44 px target', () => {
    const b = dom(render(form()))
    const field = b.querySelector('#copy')!.closest('[data-slot="form-field"]')!
    expect(field.querySelector('label')!.className).toContain('min-h-11')
    expect(field.querySelector('div')!.className).toContain('flex')
  })

  test('the error summary is an alert at the top with a link to each field; none without errors', () => {
    const b = dom(
      render(
        form({
          errors: [
            { field: 'email', message: 'E-mail: needs an @' },
            { field: 'bio', message: 'Bio: too long' },
          ],
        }),
      ),
    )
    const summary = b.querySelector('[role="alert"]')!
    expect(b.querySelector('form')!.firstElementChild!.contains(summary)).toBe(true)
    expect([...summary.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '#email',
      '#bio',
    ])
    expect(dom(render(form())).querySelector('[role="alert"]')).toBeNull()
  })

  test('the save bar is the form’s last element, plain (not sticky): Save submits, Cancel only when asked for', () => {
    const b = dom(render(form({ onCancel: () => {} })))
    const bar = b.querySelector('form')!.lastElementChild!
    expect(bar.getAttribute('data-slot')).toBe('form-actions')
    expect(bar.className).not.toMatch(/sticky|fixed/)
    expect([...bar.querySelectorAll('button')].map((x) => x.getAttribute('type'))).toEqual([
      'submit',
      'button',
    ])
    expect(bar.querySelector('button')!.getAttribute('data-variant')).toBe('default')
    expect(bar.querySelectorAll('button')[1]!.getAttribute('data-variant')).toBe('outline')
    expect(dom(render(form())).querySelectorAll('[data-slot="form-actions"] button')).toHaveLength(
      1,
    )
    expect(
      dom(render(form({ lang: 'da', onCancel: () => {} }))).querySelector(
        '[data-slot="form-actions"]',
      )?.textContent,
    ).toContain('Annuller')
  })

  test('pending: both buttons are disabled, Save shows a spinner with its working words in the idle width, the form is busy', () => {
    const b = dom(render(form({ pending: true, onCancel: () => {} })))
    const [save, cancel] = [
      ...b.querySelectorAll<HTMLButtonElement>('[data-slot="form-actions"] button'),
    ]
    expect(save!.disabled).toBe(true)
    expect(cancel!.disabled).toBe(true)
    expect(save!.querySelector('.spinner')).not.toBeNull()
    // the idle words stay in the layout (hidden from reading) so the button does not change width
    expect(save!.textContent).toContain('Save')
    expect(save!.querySelector('[aria-hidden="true"]')?.textContent).toBe('Save')
    expect(save!.textContent).toContain('Saving…')
    expect(b.querySelector('form')!.getAttribute('aria-busy')).toBe('true')
    // idle: the same cell is the same width, with the working words hidden instead
    const idle = dom(render(form())).querySelector<HTMLButtonElement>(
      '[data-slot="form-actions"] button',
    )!
    expect(idle.disabled).toBe(false)
    expect(idle.querySelector('.invisible')?.textContent).toBe('Saving…')
    expect(idle.querySelector('[aria-hidden="true"]')?.textContent).toBe('Saving…')
  })

  test('words are text, never markup', () => {
    const b = dom(
      render(
        h(
          FormBlock,
          { legend: evil, errors: [{ field: 'a', message: evil }] },
          h(FormField, { name: 'a', label: evil, hint: evil, error: evil, children: h(Input) }),
        ),
      ),
    )
    expect(b.querySelector('script')).toBeNull()
  })

  describe('in a DOM', () => {
    let root: Root
    let host: HTMLElement
    beforeEach(() => {
      document.body.innerHTML = ''
      host = document.createElement('div')
      document.body.append(host)
      root = createRoot(host)
    })
    afterEach(async () => {
      await act(async () => root.unmount())
    })

    test('Save calls onSubmit once and not while pending; Cancel calls onCancel', async () => {
      const onSubmit = vi.fn()
      const onCancel = vi.fn()
      await act(async () => root.render(form({ onSubmit, onCancel })))
      const f = host.querySelector('form')!
      await act(async () =>
        f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
      )
      expect(onSubmit).toHaveBeenCalledTimes(1)
      await act(async () =>
        host.querySelectorAll<HTMLElement>('[data-slot="form-actions"] button')[1]!.click(),
      )
      expect(onCancel).toHaveBeenCalledTimes(1)
      await act(async () => root.render(form({ onSubmit, pending: true })))
      await act(async () =>
        f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
      )
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    test('a new list of errors puts focus on the summary', async () => {
      await act(async () => root.render(form()))
      expect(document.activeElement?.id).not.toBe('f-errors')
      await act(async () =>
        root.render(form({ errors: [{ field: 'email', message: 'Needs an @' }] })),
      )
      expect(document.activeElement?.id).toBe('f-errors')
    })
  })
})

// -- ActionButton -------------------------------------------------------------------------------------------------------

describe('ActionButton', () => {
  let root: Root
  let host: HTMLElement
  const mount = (el: ReactElement) => act(async () => root.render(el))
  const main = () => host.querySelector<HTMLButtonElement>('[data-slot="action-button"] > button')!
  const buttons = () => [...host.querySelectorAll<HTMLButtonElement>('button')]
  const byName = (name: string) =>
    buttons().find(
      (b) =>
        (b.getAttribute('aria-hidden') !== 'true' &&
          [...b.querySelectorAll(':scope > span > span:not([aria-hidden="true"])')]
            .map((s) => s.textContent)
            .join('') === name) ||
        b.textContent === name,
    )!
  const click = (el: Element) => act(async () => (el as HTMLElement).click())
  beforeEach(() => {
    document.body.innerHTML = ''
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
  })

  test('hidden draws nothing', () => {
    expect(render(h(ActionButton, { label: 'Approve', offer: 'hidden', reason: 'x' }))).toBe('')
  })

  test('refused: looks disabled, still takes focus, and the reason is on the page, tied to the button, not in a tooltip', () => {
    const b = dom(
      render(
        h(ActionButton, {
          label: 'Approve',
          offer: 'refused',
          reason: 'Only finance may approve.',
        }),
      ),
    )
    const btn = b.querySelector('button')!
    expect(btn.getAttribute('aria-disabled')).toBe('true')
    expect(btn.disabled).toBe(false)
    expect(btn.tabIndex).toBe(0)
    expect(btn.className).toContain('aria-disabled:opacity-50')
    const hint = b.querySelector(`#${CSS.escape(btn.getAttribute('aria-describedby')!)}`)!
    expect(hint.textContent).toBe('Only finance may approve.')
    expect(hint.tagName).toBe('P')
    expect(b.querySelector('[role="tooltip"], [title]')).toBeNull()
    // a refusal with no words still says something
    expect(text(h(ActionButton, { label: 'Approve', offer: 'refused' }))).toContain(
      'Not available now.',
    )
    expect(text(h(ActionButton, { label: 'Godkend', offer: 'refused', lang: 'da' }))).toContain(
      'Ikke muligt lige nu.',
    )
  })

  test('refused: pressing it runs nothing', async () => {
    const onDry = vi.fn()
    const onCommit = vi.fn()
    await mount(
      h(ActionButton, { label: 'Approve', offer: 'refused', reason: 'No.', onDry, onCommit }),
    )
    await click(host.querySelector('button')!)
    expect(onDry).not.toHaveBeenCalled()
    expect(onCommit).not.toHaveBeenCalled()
  })

  test('legal: a press runs the dry run, shows its preview with Commit and Cancel, and commits only on Commit', async () => {
    const onDry = vi.fn(() => 'Sends 3 emails.')
    const onCommit = vi.fn()
    await mount(h(ActionButton, { label: 'Approve', offer: 'legal', onDry, onCommit }))
    expect(onDry).not.toHaveBeenCalled()
    await click(main())
    expect(onDry).toHaveBeenCalledTimes(1)
    expect(onCommit).not.toHaveBeenCalled()
    const panel = host.querySelector<HTMLElement>('[data-slot="action-confirm"]')!
    expect(panel.getAttribute('role')).toBe('group')
    expect(host.querySelector('[data-slot="action-preview"]')?.textContent).toBe('Sends 3 emails.')
    expect(document.activeElement).toBe(panel)
    await click(byName('Commit'))
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Done')
    expect(document.activeElement).toBe(main())
  })

  test('legal: Cancel commits nothing and returns to the button, with focus on it', async () => {
    const onCommit = vi.fn()
    await mount(h(ActionButton, { label: 'Approve', offer: 'legal', onDry: () => 'p', onCommit }))
    await click(main())
    await click(byName('Cancel'))
    expect(onCommit).not.toHaveBeenCalled()
    expect(host.querySelector('[data-slot="action-confirm"]')).toBeNull()
    expect(document.activeElement).toBe(main())
  })

  test('legal: both steps show a spinner while they work and ignore a second press', async () => {
    let finishDry!: (v: string) => void
    let finishCommit!: () => void
    const onDry = vi.fn(() => new Promise<string>((r) => (finishDry = r)))
    const onCommit = vi.fn(() => new Promise<void>((r) => (finishCommit = r)))
    await mount(h(ActionButton, { label: 'Approve', offer: 'legal', onDry, onCommit }))
    await click(main())
    await click(main())
    expect(onDry).toHaveBeenCalledTimes(1)
    expect(main().getAttribute('aria-busy')).toBe('true')
    expect(main().querySelector('.spinner')).not.toBeNull()
    expect(main().disabled).toBe(false) // busy buttons stay focusable
    await act(async () => finishDry('Preview'))
    await click(byName('Commit'))
    await click(byName('Committing…'))
    expect(onCommit).toHaveBeenCalledTimes(1)
    const [commit, cancel] = buttons()
    expect(commit!.getAttribute('aria-busy')).toBe('true')
    expect(commit!.querySelector('.spinner')).not.toBeNull()
    expect(cancel!.disabled).toBe(true)
    await act(async () => finishCommit())
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Done')
  })

  test('legal: a failed dry run says why and offers Retry, which runs it again; nothing was committed', async () => {
    const onDry = vi
      .fn()
      .mockRejectedValueOnce(new Error('Could not check.'))
      .mockResolvedValueOnce('Now fine')
    const onCommit = vi.fn()
    await mount(h(ActionButton, { label: 'Approve', offer: 'legal', onDry, onCommit }))
    await click(main())
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('Could not check.')
    await click(byName('Retry'))
    expect(onDry).toHaveBeenCalledTimes(2)
    expect(host.querySelector('[data-slot="action-preview"]')?.textContent).toBe('Now fine')
    expect(onCommit).not.toHaveBeenCalled()
  })

  test('legal: a failed commit keeps the preview, says why, and Retry commits again', async () => {
    const onCommit = vi
      .fn()
      .mockRejectedValueOnce(new Error('Account closed.'))
      .mockResolvedValueOnce(undefined)
    await mount(
      h(ActionButton, { label: 'Approve', offer: 'legal', onDry: () => 'Preview', onCommit }),
    )
    await click(main())
    await click(byName('Commit'))
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('Account closed.')
    expect(host.querySelector('[data-slot="action-preview"]')?.textContent).toBe('Preview')
    await click(byName('Retry'))
    expect(onCommit).toHaveBeenCalledTimes(2)
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Done')
  })

  test('a thrown non-error still has words; with no dry run the press goes to the confirm step', async () => {
    await mount(
      h(ActionButton, {
        label: 'Go',
        offer: 'legal',
        lang: 'da',
        onDry: () => Promise.reject('boom'),
      }),
    )
    await click(main())
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('Det lykkedes ikke.')
    await mount(h(ActionButton, { label: 'Go2', offer: 'legal', onCommit: () => {} }))
    await click(main())
    expect(host.querySelector('[data-slot="action-confirm"]')).not.toBeNull()
  })

  test('the preview and the failure are text, never markup', () => {
    const b = dom(
      render(
        h(ActionButton, {
          label: evil,
          offer: 'legal',
          initialState: { step: 'error', phase: 'commit', message: evil, preview: evil },
        }),
      ),
    )
    expect(b.querySelector('script')).toBeNull()
  })
})

// -- the demo ------------------------------------------------------------------------------------------------------------

describe('the demo pages', () => {
  const pages = { dataTablePage, formPage, actionButtonPage, typedValuePage }
  for (const [name, page] of Object.entries(pages)) {
    test(`${name}: a [data-kit] app, one h1, no raw colour in a class, and no real name`, () => {
      const out = page()
      expect(out).toContain('<div data-kit="">')
      expect(out.match(/<h1[ >]/g)).toHaveLength(1)
      expect(out).not.toMatch(/(\b(text|bg|border)-(white|black)\b|\[#)/)
    })
  }

  // The demo has no Tailwind build: every class the blocks write is the kit's own or is in a stand-in list, so what the
  // pictures show is what the classes ask for.
  test('every utility class the blocks write is in the demo’s stand-ins', () => {
    const kit = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')
    // AppShell's own bar classes live in the kit's helpers (html.ts), as test/blocks.test.ts holds for that block.
    const helpers = readFileSync(join(import.meta.dirname, '..', 'src', 'html.ts'), 'utf8')
    const markup = [
      dataTablePage(),
      formPage(),
      actionButtonPage(),
      typedValuePage(),
      render(h(Badge, {})),
    ].join('')
    const classes = new Set(
      [...markup.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(' ')),
    )
    const esc = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
    const have = UTILITIES + UTILITIES_2
    const missing = [...classes].filter(
      (c) =>
        c &&
        !/^\[&(amp;)?_svg\]/.test(c) &&
        !have.includes(`.${esc(c)}`) &&
        !kit.includes(`.${c}`) &&
        !helpers.includes(c),
    )
    expect(missing).toEqual([])
  })
})
