// The demo of AppSpring blocks batch 4, group 4a (epic doz): RecordView and CalendarGrid.
// UTILITIES_4A is the stand-in for the Tailwind utilities these blocks write that demo/blocks.ts's UTILITIES lacks (the app that
// uses the blocks compiles them itself); test/blocks-4a.test.ts holds that no class is missing from the lists.

import { createElement as h, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { type CalendarEvent, CalendarGrid } from '../src/blocks/calendar-grid.ts'
import { RecordView } from '../src/blocks/record-view.ts'

/** A class name as a CSS selector (the escape Tailwind uses). */
const e = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)

export const UTILITIES_4A = `
.grid{display:grid}.hidden{display:none}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}
.table-fixed{table-layout:fixed}.border-collapse{border-collapse:collapse}.align-top{vertical-align:top}.overflow-hidden{overflow:hidden}.overflow-x-auto{overflow-x:auto}
.justify-between{justify-content:space-between}.justify-center{justify-content:center}.items-start{align-items:flex-start}.items-baseline{align-items:baseline}
.m-0{margin:0}.p-0{padding:0}.p-1{padding:var(--space-1)}.p-4{padding:var(--space-4)}.px-1{padding-inline:var(--space-1)}.py-1{padding-block:var(--space-1)}
.px-3{padding-inline:var(--space-3)}.border-0{border-width:0}
.ml-auto{margin-left:auto}.w-full{width:100%}.min-w-6{min-width:var(--space-6)}.size-6{width:var(--space-6);height:var(--space-6)}
.min-h-6{min-height:var(--space-6)}.min-h-28{min-height:calc(var(--space-8) * 3.5)}.min-h-40{min-height:calc(var(--space-10) * 4)}
.gap-x-6{column-gap:var(--space-6)}.gap-y-4{row-gap:var(--space-4)}
.flex-nowrap{flex-wrap:nowrap}.list-none{list-style:none}.relative{position:relative}
.min-h-8{min-height:var(--space-8)}.min-h-11{min-height:44px}
.border-b-2{border-bottom-width:2px;border-bottom-style:solid}.border-primary{border-color:var(--primary)}
.bg-card{background:var(--card)}.bg-muted{background:var(--muted)}.bg-primary{background:var(--primary)}
.text-center{text-align:center}.text-start{text-align:start}.text-muted-foreground{color:var(--muted-foreground)}.text-accent-foreground{color:var(--accent-foreground)}
.text-foreground{color:var(--foreground)}.text-primary-foreground{color:var(--primary-foreground)}
.font-semibold{font-weight:600}.font-medium{font-weight:500}.tabular-nums{font-variant-numeric:tabular-nums}
.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.underline{text-decoration:underline}
.rounded-full{border-radius:9999px}.cursor-pointer{cursor:pointer}
.hover\\:text-foreground:hover{color:var(--foreground)}
.aria-selected\\:bg-muted[aria-selected="true"]{background:var(--muted)}
.aria-selected\\:outline[aria-selected="true"]{outline-style:solid}.aria-selected\\:outline-2[aria-selected="true"]{outline-width:2px}
.aria-selected\\:-outline-offset-2[aria-selected="true"]{outline-offset:-2px}.aria-selected\\:outline-primary[aria-selected="true"]{outline-color:var(--primary)}
.focus-visible\\:outline:focus-visible{outline-style:solid}.focus-visible\\:outline-2:focus-visible{outline-width:2px}
.focus-visible\\:-outline-offset-2:focus-visible{outline-offset:-2px}.focus-visible\\:outline-ring:focus-visible{outline-color:var(--ring)}
${[
  ['aria-[current=true]:border-primary', '[aria-current=true]{border-color:var(--primary)}'],
  ['aria-[current=true]:text-foreground', '[aria-current=true]{color:var(--foreground)}'],
  ['aria-[current=true]:font-semibold', '[aria-current=true]{font-weight:600}'],
  ['rounded-[var(--radius-control)]', '{border-radius:var(--radius-control)}'],
  ['rounded-[var(--radius-card)]', '{border-radius:var(--radius-card)}'],
  ['text-[length:var(--text-chrome-meta)]', '{font-size:var(--text-chrome-meta)}'],
  ['[&_[data-slot=typed-value]]:text-start', ' [data-slot=typed-value]{text-align:start}'],
]
  .map(([c, rule]) => `.${e(c!)}${rule}`)
  .join('\n')}
@media (min-width:561px){
.${e('min-[561px]:hidden')}{display:none}.${e('min-[561px]:grid-cols-2')}{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:560px){.${e('max-[560px]:min-h-11')}{min-height:44px}.${e('max-[560px]:hidden')}{display:none}
.${e('max-[560px]:flex-col')}{flex-direction:column}.${e('max-[560px]:items-stretch')}{align-items:stretch}.${e('max-[560px]:w-full')}{width:100%}}
`

const section = (title: string, ...body: ReactElement[]) =>
  `<section class="card" style="margin-block-start:var(--space-6)"><h2>${title}</h2>${body.map((b) => renderToStaticMarkup(b)).join('')}</section>`

const box = (...children: ReactElement[]) =>
  h(
    'div',
    { style: { display: 'grid', gap: 'var(--space-4)', marginBlockStart: 'var(--space-4)' } },
    ...children,
  )

const noop = () => {}

const FACTS = [
  { label: 'Order number', value: { kind: 'text', value: 'PO-2041' } },
  { label: 'Supplier', value: { kind: 'text', value: 'Holm Snedkeri' } },
  { label: 'Total', value: { kind: 'money', value: { amount: 48250, currency: 'DKK' } } },
  { label: 'Delivery', value: { kind: 'date', value: '2026-12-18' } },
  { label: 'Approved', value: { kind: 'boolean', value: false } },
  { label: 'Margin', value: { kind: 'withheld' } },
  { label: 'Note', value: { kind: 'text', value: null } },
  {
    label: 'Quote',
    value: { kind: 'file', value: { name: 'quote-2041.pdf', size: 182_400, href: '#quote' } },
  },
] as const

const record = (extra: object = {}) =>
  h(RecordView, {
    facts: [...FACTS],
    factsHeading: 'Order details',
    sections: [
      {
        heading: 'Lines',
        content: h('p', { className: 'm-0' }, '12 oak boards, 4 hinge sets, 1 delivery pallet.'),
      },
      {
        heading: 'Delivery',
        facts: [
          { label: 'Address', value: { kind: 'text', value: 'Skovvej 4, 8000 Aarhus C' } },
          { label: 'Window', value: { kind: 'text', value: '08:00 to 12:00' } },
        ],
      },
    ],
    ...extra,
  })

const OFFERS = [
  { label: 'Approve order', offer: 'legal' as const },
  {
    label: 'Cancel order',
    offer: 'refused' as const,
    variant: 'outline' as const,
    reason: 'The order was sent to the supplier on 15 December.',
  },
  { label: 'Delete order', offer: 'hidden' as const },
]

const EVENTS: CalendarEvent[] = [
  {
    id: 'e1',
    title: 'Delivery from Holm Snedkeri',
    start: '2026-12-02',
    time: '08:00',
    href: '#e1',
  },
  { id: 'e2', title: 'Supplier review', start: '2026-12-08', time: '10:00', href: '#e2' },
  { id: 'e3', title: 'Stock count', start: '2026-12-10', end: '2026-12-11', href: '#e3' },
  { id: 'e4', title: 'Invoice run', start: '2026-12-16', time: '09:00', href: '#e4' },
  { id: 'e5', title: 'Order review', start: '2026-12-16', time: '11:30', href: '#e5' },
  { id: 'e6', title: 'Quarter planning', start: '2026-12-16', time: '13:00', href: '#e6' },
  { id: 'e7', title: 'Packing', start: '2026-12-16', time: '14:00', href: '#e7' },
  { id: 'e8', title: 'Carrier call', start: '2026-12-16', time: '15:30', href: '#e8' },
  { id: 'e9', title: 'Christmas closing', start: '2026-12-24', href: '#e9' },
  { id: 'e10', title: 'Year-end stock', start: '2026-12-30', time: '08:00', href: '#e10' },
  { id: 'e11', title: 'Price list update', start: '2027-01-04', time: '09:00', href: '#e11' },
]

/** The demo markup of group 4a: each block, each state, in `<section class="card">` as demo/blocks.ts draws a page. */
export function sections_4a(opts: { only?: 'record' | 'calendar' } = {}): string {
  const record_ = [
    section(
      'RecordView, links as tabs',
      box(
        record({
          offers: OFFERS,
          tabs: {
            label: 'Order sections',
            items: [
              { label: 'Overview', href: '#overview', current: true },
              { label: 'Lines', href: '#lines', count: 12 },
              { label: 'History', href: '#history' },
            ],
          },
        }),
      ),
    ),
    section(
      'RecordView, controlled tabs, Danish',
      box(
        record({
          lang: 'da',
          factsHeading: undefined,
          facts: [
            { label: 'Ordrenummer', value: { kind: 'text', value: 'PO-2041' } },
            { label: 'I alt', value: { kind: 'money', value: { amount: 48250, currency: 'DKK' } } },
            { label: 'Levering', value: { kind: 'date', value: '2026-12-18' } },
            { label: 'Avance', value: { kind: 'withheld' } },
          ],
          sections: [
            {
              heading: 'Linjer',
              tab: 'lines',
              content: h('p', { className: 'm-0' }, '12 egeplader.'),
            },
            {
              heading: 'Historik',
              tab: 'history',
              content: h('p', { className: 'm-0' }, 'Oprettet 12. december.'),
            },
          ],
          tabs: {
            label: 'Ordrens dele',
            items: [
              { id: 'lines', label: 'Linjer' },
              { id: 'history', label: 'Historik' },
            ],
            tab: 'lines',
            onTab: noop,
          },
          offers: [{ label: 'Godkend ordre', offer: 'legal' }],
        }),
      ),
    ),
    section('RecordView, only facts', box(record({ sections: [] }))),
  ]
  const calendar_ = [
    section(
      'CalendarGrid, month',
      box(
        h(CalendarGrid, { date: '2026-12-16', today: '2026-12-16', events: EVENTS, onDate: noop }),
      ),
    ),
    section(
      'CalendarGrid, week',
      box(
        h(CalendarGrid, {
          view: 'week',
          date: '2026-12-10',
          today: '2026-12-16',
          events: EVENTS,
          onDate: noop,
        }),
      ),
    ),
    section(
      'CalendarGrid, Danish, a day with no events',
      box(
        h(CalendarGrid, {
          lang: 'da',
          date: '2026-12-03',
          today: '2026-12-16',
          events: EVENTS,
          onDate: noop,
        }),
      ),
    ),
  ]
  return (
    opts.only === 'record'
      ? record_
      : opts.only === 'calendar'
        ? calendar_
        : [...record_, ...calendar_]
  ).join('\n')
}
