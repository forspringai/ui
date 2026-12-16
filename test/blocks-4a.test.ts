// @vitest-environment happy-dom
// AppSpring blocks batch 4, group 4a (epic doz): RecordView and CalendarGrid.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement as h, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { UTILITIES_2 } from '../demo/blocks/batch2.ts'
import { UTILITIES } from '../demo/blocks.ts'
import { UTILITIES_3A } from '../demo/blocks-3a.ts'
import { sections_4a, UTILITIES_4A } from '../demo/blocks-4a.ts'
import { type CalendarEvent, CalendarGrid } from '../src/blocks/calendar-grid.ts'
import { RecordView } from '../src/blocks/record-view.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const evil = `<script>alert("x")</script>`
const render = (el: ReactElement) => renderToStaticMarkup(el)
const dom = (el: ReactElement) => {
  document.body.innerHTML = render(el)
  return document.body
}

let root: Root | null = null
afterEach(() => {
  if (root) act(() => root!.unmount())
  root = null
  document.body.innerHTML = ''
})
const mount = (el: ReactElement) => {
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root!.render(el))
  return host
}

describe('RecordView', () => {
  const facts = [
    { label: 'Total', value: { kind: 'money' as const, value: { amount: 1250, currency: 'DKK' } } },
    { label: 'Margin', value: { kind: 'withheld' as const } },
    { label: 'Note', value: { kind: 'text' as const, value: null } },
  ]

  test('facts are a dl: label is the dt, the value is drawn by TypedValue', () => {
    const b = dom(h(RecordView, { facts, lang: 'da' }))
    const dl = b.querySelector('dl')!
    expect([...dl.querySelectorAll('dt')].map((d) => d.textContent)).toEqual([
      'Total',
      'Margin',
      'Note',
    ])
    expect(dl.querySelectorAll('dd')).toHaveLength(3)
    expect(dl.querySelector('dd [data-kind="money"]')?.textContent).toMatch(/1\.250/)
    expect(b.querySelector('section h2')?.textContent).toBe('Detaljer')
    // an empty value is a dash with "no value" for a screen reader
    expect(dl.querySelectorAll('dd')[2]!.textContent).toContain('ingen værdi')
  })

  test('a withheld fact shows a word and a lock, and nothing else', () => {
    const dd = dom(h(RecordView, { facts })).querySelectorAll('dd')[1]!
    expect(dd.textContent).toBe('Withheld')
    expect(dd.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  test('sections are named regions with a heading, facts and content', () => {
    const b = dom(
      h(RecordView, {
        level: 3,
        sections: [
          { heading: 'Lines', content: h('p', null, 'Twelve boards') },
          { heading: 'Delivery', facts: [facts[0]!] },
        ],
      }),
    )
    const secs = [...b.querySelectorAll('section')]
    expect(secs).toHaveLength(2)
    for (const s of secs) {
      const head = s.querySelector('h3')!
      expect(s.getAttribute('aria-labelledby')).toBe(head.id)
    }
    expect(secs[0]!.textContent).toContain('Twelve boards')
    expect(secs[1]!.querySelector('dl')).not.toBeNull()
  })

  test('link tabs are NavTabs: real links, one aria-current="page"', () => {
    const b = dom(
      h(RecordView, {
        tabs: {
          label: 'Order sections',
          items: [
            { label: 'Overview', href: '#o', current: true },
            { label: 'History', href: '#h' },
          ],
        },
      }),
    )
    const nav = b.querySelector('nav')!
    expect(nav.getAttribute('aria-label')).toBe('Order sections')
    expect([...nav.querySelectorAll('a')].map((a) => a.getAttribute('aria-current'))).toEqual([
      'page',
      null,
    ])
  })

  test('controlled tabs: buttons, the current tab shows its sections, a press calls onTab', () => {
    const onTab = vi.fn()
    const el = (tab: string) =>
      h(RecordView, {
        sections: [
          { heading: 'Lines', tab: 'lines', content: 'L' },
          { heading: 'History', tab: 'history', content: 'H' },
          { heading: 'Always', content: 'A' },
        ],
        tabs: {
          label: 'Parts',
          items: [
            { id: 'lines', label: 'Lines', count: 3 },
            { id: 'history', label: 'History' },
          ],
          tab,
          onTab,
        },
      })
    const host = mount(el('lines'))
    const heads = () => [...host.querySelectorAll('section h2')].map((x) => x.textContent)
    expect(heads()).toEqual(['Lines', 'Always'])
    const buttons = [...host.querySelectorAll('nav button')] as HTMLButtonElement[]
    expect(buttons.map((x) => x.getAttribute('aria-current'))).toEqual(['true', null])
    expect(buttons[0]!.className).toContain('max-[560px]:min-h-11')
    act(() => buttons[1]!.click())
    expect(onTab).toHaveBeenCalledWith('history')
    act(() => root!.render(el('history')))
    expect(heads()).toEqual(['History', 'Always'])
  })

  test('offers: legal and refused draw, hidden draws nothing; a refusal has its words on the page', () => {
    const b = dom(
      h(RecordView, {
        offers: [
          { label: 'Approve', offer: 'legal' },
          { label: 'Cancel', offer: 'refused', reason: 'Already sent.' },
          { label: 'Delete', offer: 'hidden' },
        ],
      }),
    )
    const g = b.querySelector('[data-slot="record-offers"]')!
    expect(g.getAttribute('role')).toBe('group')
    const names = [...g.querySelectorAll('[data-slot="button"]')].map((x) => x.textContent ?? '')
    expect(names).toHaveLength(2)
    expect(names[0]).toMatch(/^Approve/)
    expect(names[1]).toBe('Cancel')
    expect(g.querySelector('[aria-disabled="true"]')?.getAttribute('aria-describedby')).toBeTruthy()
    expect(g.textContent).toContain('Already sent.')
    expect(g.textContent).not.toContain('Delete')
    expect(
      dom(h(RecordView, { offers: [{ label: 'X', offer: 'hidden' }] })).querySelector(
        '[data-slot="record-offers"]',
      ),
    ).toBeNull()
  })

  test('what a person wrote is text, never markup', () => {
    const out = render(
      h(RecordView, {
        factsHeading: evil,
        facts: [
          { label: evil, value: { kind: 'text', value: evil } },
          { label: evil, value: { kind: 'file', value: { name: evil, href: '/x' } } },
        ],
        sections: [
          {
            heading: evil,
            content: evil,
            facts: [{ label: evil, value: { kind: 'text', value: evil } }],
          },
        ],
        tabs: { label: evil, items: [{ label: evil, href: '/x' }] },
        offers: [{ label: evil, offer: 'refused', reason: evil }],
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

describe('CalendarGrid', () => {
  const events: CalendarEvent[] = [
    { id: 'a', title: 'Review', start: '2026-12-16', time: '09:00', href: '/a' },
    { id: 'b', title: 'Call', start: '2026-12-16', time: '10:00' },
    { id: 'c', title: 'Count', start: '2026-12-10', end: '2026-12-11' },
    { id: 'd', title: 'Pack', start: '2026-12-16', time: '11:00', href: '/d' },
    { id: 'e', title: 'Close', start: '2026-12-16', time: '12:00', href: '/e' },
  ]
  const base = { date: '2026-12-16', today: '2026-12-16', events }

  test('a grid of seven column headers and whole weeks; Monday first; December 2026 has five weeks', () => {
    const b = dom(h(CalendarGrid, base))
    const grid = b.querySelector('[role="grid"]')!
    expect(grid.getAttribute('aria-labelledby')).toBe(b.querySelector('h2')!.id)
    const heads = [...grid.querySelectorAll('th[scope="col"]')]
    expect(heads).toHaveLength(7)
    expect(heads[0]!.textContent).toContain('Monday')
    expect(heads[6]!.textContent).toContain('Sunday')
    const cells = [...grid.querySelectorAll('[role="gridcell"]')]
    expect(cells).toHaveLength(35)
    expect(cells[0]!.getAttribute('data-date')).toBe('2026-11-30')
    expect(cells[34]!.getAttribute('data-date')).toBe('2027-01-03')
    expect(b.querySelector('h2')!.textContent).toBe('December 2026')
  })

  test('week view is one row; words and dates follow lang', () => {
    const b = dom(h(CalendarGrid, { ...base, view: 'week', lang: 'da' }))
    const cells = [...b.querySelectorAll('[role="gridcell"]')]
    expect(cells.map((c) => c.getAttribute('data-date'))).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ])
    expect(b.querySelector('th')!.textContent).toContain('Mandag')
    expect(b.textContent).toContain('Næste uge')
    expect(b.textContent).toContain('I dag')
  })

  test('only one day is in the tab order: the selected one; it is aria-selected', () => {
    const b = dom(h(CalendarGrid, base))
    const tabbable = [...b.querySelectorAll('[role="gridcell"]')].filter(
      (c) => c.getAttribute('tabindex') === '0',
    )
    expect(tabbable.map((c) => c.getAttribute('data-date'))).toEqual(['2026-12-16'])
    expect(tabbable[0]!.getAttribute('aria-selected')).toBe('true')
    // events in other days are out of the tab order
    expect(b.querySelector('[data-date="2026-12-10"] [tabindex="0"]')).toBeNull()
  })

  test('today is a word and a filled shape, not colour alone; its cell name says so', () => {
    const b = dom(h(CalendarGrid, { ...base, date: '2026-12-02' }))
    const cell = b.querySelector('[data-date="2026-12-16"]')!
    expect(cell.querySelector('[data-today]')!.className).toContain('bg-primary')
    expect(cell.textContent).toContain('Today')
    expect(cell.textContent).toContain('Wednesday, 16 December 2026')
    expect(b.querySelectorAll('[data-today]')).toHaveLength(1)
  })

  test('events are links or buttons with a time and a title; more than maxPerDay shows "+N more"', () => {
    const b = dom(h(CalendarGrid, { ...base, maxPerDay: 2 }))
    const cell = b.querySelector('[data-date="2026-12-16"]')!
    const ev = [...cell.querySelectorAll('li a, li button')]
    expect(ev.map((e) => e.tagName)).toEqual(['A', 'BUTTON', 'BUTTON'])
    expect(ev[0]!.textContent).toBe('09:00Review')
    expect(ev[0]!.getAttribute('href')).toBe('/a')
    expect(ev[2]!.textContent).toContain('+2 more')
    // a multi-day event shows on each of its days, as all day
    for (const d of ['2026-12-10', '2026-12-11'])
      expect(b.querySelector(`[data-date="${d}"]`)!.textContent).toContain('All day')
  })

  test('the selected day lists all its events in full, or says there are none', () => {
    const b = dom(h(CalendarGrid, { ...base, maxPerDay: 1 }))
    const day = b.querySelector('[data-slot="calendar-day"]')!
    expect(day.querySelectorAll('li')).toHaveLength(4)
    expect(day.getAttribute('aria-labelledby')).toBe(day.querySelector('h3')!.id)
    const none = dom(h(CalendarGrid, { ...base, date: '2026-12-03' })).querySelector(
      '[data-slot="calendar-day"]',
    )!
    expect(none.textContent).toContain('No events')
  })

  test('44 px targets on a phone: the controls, the day list', () => {
    const b = dom(h(CalendarGrid, base))
    for (const x of b.querySelectorAll(
      '[data-slot="calendar-day"] li a, [data-slot="calendar-day"] li button',
    ))
      expect(x.className).toContain('max-[560px]:min-h-11')
    expect(b.querySelectorAll('[role="group"] [data-slot="button"]')).toHaveLength(3)
    // cells show a count on a phone, not titles
    expect(
      b.querySelector('[data-date="2026-12-16"] [data-slot="calendar-count"]')?.textContent,
    ).toBe('4')
  })

  test('Previous, Today and Next ask for the right day; the block never reads the clock', () => {
    const onDate = vi.fn()
    const b = dom(h(CalendarGrid, { ...base, onDate })) // static: handlers are proven in the mounted test below
    expect(b.querySelectorAll('[role="group"] button')).toHaveLength(3)
    const src = readFileSync(
      join(import.meta.dirname, '..', 'src', 'blocks', 'calendar-grid.ts'),
      'utf8',
    )
    expect(src).not.toMatch(/Date\.now\(|new Date\(\)/)
  })

  test('mounted: the buttons and the arrow keys call onDate; focus follows the date', () => {
    const onDate = vi.fn()
    const el = (date: string) => h(CalendarGrid, { ...base, date, onDate })
    const host = mount(el('2026-12-31'))
    const [prev, today, next] = [
      ...host.querySelectorAll('[role="group"] button'),
    ] as HTMLButtonElement[]
    act(() => prev!.click())
    expect(onDate).toHaveBeenLastCalledWith('2026-11-30') // 31 Nov does not exist: the month's last day
    act(() => next!.click())
    expect(onDate).toHaveBeenLastCalledWith('2027-01-31')
    act(() => today!.click())
    expect(onDate).toHaveBeenLastCalledWith('2026-12-16')

    const press = (key: string) => {
      const cell = host.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement
      act(() => {
        cell.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      })
    }
    for (const [key, to] of [
      ['ArrowRight', '2027-01-01'],
      ['ArrowLeft', '2026-12-30'],
      ['ArrowDown', '2027-01-07'],
      ['ArrowUp', '2026-12-24'],
      ['Home', '2026-12-28'],
      ['End', '2027-01-03'],
      ['PageUp', '2026-11-30'],
      ['PageDown', '2027-01-31'],
    ] as const) {
      press(key)
      expect(onDate).toHaveBeenLastCalledWith(to)
    }
    // a day cell click selects the day; a click on an event does not
    const cell = host.querySelector('[data-date="2026-12-10"]') as HTMLElement
    act(() => cell.click())
    expect(onDate).toHaveBeenLastCalledWith('2026-12-10')
    // the app moves the date: focus lands on the new cell
    act(() => root!.render(el('2027-01-01')))
    press('ArrowRight')
    act(() => root!.render(el('2027-01-02')))
    expect(document.activeElement?.getAttribute('data-date')).toBe('2027-01-02')
  })

  test('a button event calls onEvent', () => {
    const onEvent = vi.fn()
    const host = mount(h(CalendarGrid, { ...base, onEvent }))
    const btn = host.querySelector('[data-slot="calendar-day"] button') as HTMLButtonElement
    act(() => btn.click())
    expect(onEvent).toHaveBeenCalledWith(events[1])
  })

  test('what a person wrote is text, never markup', () => {
    const out = render(
      h(CalendarGrid, {
        ...base,
        events: [{ id: 'x', title: evil, start: '2026-12-16', time: evil, href: '/x' }],
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

// The demo page has no Tailwind build: every class the blocks write is the kit's own or is in a stand-in list.
test('every utility class these blocks write is in the stand-in lists or is the kit own', () => {
  const kit = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')
  const markup = (
    sections_4a() +
    render(h(CalendarGrid, { date: '2026-12-16', today: '2026-12-16', events, view: 'week' })) +
    render(h(RecordView, { offers: [{ label: 'x', offer: 'refused' }] }))
  ).replaceAll('&amp;', '&')
  const classes = new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(' ')))
  const esc = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
  const missing = [...classes].filter(
    (c) =>
      c &&
      !/^\[&(amp;)?_svg\]/.test(c) &&
      !UTILITIES.includes(`.${esc(c)}`) &&
      !UTILITIES_2.includes(`.${esc(c)}`) &&
      !UTILITIES_3A.includes(`.${esc(c)}`) &&
      !UTILITIES_4A.includes(`.${esc(c)}`) &&
      !kit.includes(`.${c}`),
  )
  expect(missing).toEqual([])
})

const events: CalendarEvent[] = [{ id: 'a', title: 'Review', start: '2026-12-16', time: '09:00' }]
