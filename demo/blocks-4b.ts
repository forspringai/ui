// The demo of AppSpring blocks batch 4, group 4b (epic doz): SpringChatPanel and BoardLanes, every state.
// UTILITIES_4B is the stand-in for the Tailwind utilities these blocks write (and the parts they draw: ApprovalCard, EmptyState,
// the field parts) that UTILITIES in demo/blocks.ts lacks; test/blocks-4b.test.ts holds that no class is missing from the two lists.

import { createElement as h, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { type BoardLane, BoardLanes } from '../src/blocks/board-lanes.ts'
import { type ChatMessage, SpringChatPanel } from '../src/blocks/spring-chat-panel.ts'

/** A class name as a CSS selector (the escape Tailwind uses). */
const e = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)

export const UTILITIES_4B = `
.grid{display:grid}.relative{position:relative}.absolute{position:absolute}.hidden{display:none}.list-none{list-style:none}
.justify-between{justify-content:space-between}.justify-end{justify-content:flex-end}.items-baseline{align-items:baseline}
.m-0{margin:0}.p-0{padding:0}.p-2{padding:var(--space-2)}.p-3{padding:var(--space-3)}.p-4{padding:var(--space-4)}.p-6{padding:var(--space-6)}
.px-3{padding-inline:var(--space-3)}.px-4{padding-inline:var(--space-4)}.px-6{padding-inline:var(--space-6)}.py-3{padding-block:var(--space-3)}.py-6{padding-block:var(--space-6)}.py-10{padding-block:var(--space-10,40px)}
.pe-10{padding-inline-end:var(--space-10)}.ms-4{margin-inline-start:var(--space-4)}.gap-x-2{column-gap:var(--space-2)}
.w-full{width:100%}.min-h-6{min-height:var(--space-6)}.min-h-11{min-height:44px}.min-h-32{min-height:calc(var(--space-16) * 2)}.max-w-\\[56ch\\]{max-width:56ch}
.max-h-\\[28rem\\]{max-height:28rem}.max-h-\\[32rem\\]{max-height:32rem}
.overflow-y-auto{overflow-y:auto}.overflow-x-auto{overflow-x:auto}.break-words{overflow-wrap:break-word}
.border-input{border-color:var(--input)}.resize-y{resize:vertical}.appearance-none{appearance:none}.pointer-events-none{pointer-events:none}
.end-3{inset-inline-end:var(--space-3)}.top-1\\/2{top:50%}.-translate-y-1\\/2{transform:translateY(-50%)}
.text-center{text-align:center}.text-foreground{color:var(--foreground)}.text-card-foreground{color:var(--card-foreground)}
.font-semibold{font-weight:600}.font-medium{font-weight:500}
.\\[grid-area\\:1\\/1\\]{grid-area:1/1}.invisible{visibility:hidden}.inline-grid{display:inline-grid}.justify-items-center{justify-items:center}
.placeholder\\:text-muted-foreground::placeholder{color:var(--muted-foreground)}
.aria-invalid\\:border-destructive[aria-invalid="true"]{border-color:var(--destructive)}
.disabled\\:cursor-not-allowed:disabled{cursor:not-allowed}
.focus-visible\\:outline-2:focus-visible{outline-width:2px;outline-style:solid}.focus-visible\\:outline-offset-2:focus-visible{outline-offset:2px}
.focus-visible\\:outline-ring:focus-visible{outline-color:var(--ring)}
${[
  ['rounded-[var(--radius-card)]', '{border-radius:var(--radius-card)}'],
  ['[&>*]:m-0', '>*{margin:0}'],
  ['empty:-mt-4', ':empty{margin-top:calc(-1 * var(--space-4))}'],
]
  .map(([c, rule]) => `.${e(c!)}${rule}`)
  .join('\n')}
@media (min-width:561px){.${e('min-[561px]:flex-row')}{flex-direction:row}.${e('min-[561px]:gap-6')}{gap:var(--space-6)}.${e('min-[561px]:w-40')}{width:10rem}.${e('min-[561px]:shrink-0')}{flex-shrink:0}
.${e('min-[561px]:overflow-x-auto')}{overflow-x:auto}.${e('min-[561px]:min-w-[16rem]')}{min-width:16rem}}
@media (max-width:560px){.${e('max-[560px]:p-4')}{padding:var(--space-4)}}
`

// One id prefix per render, so the ids React makes (useId) are unique on the page.
let rendered = 0
const render = (el: ReactElement) =>
  renderToStaticMarkup(el, { identifierPrefix: `c${rendered++}` })

const none = () => {}

const filesCard = h(
  'div',
  { className: 'flex flex-col gap-2 border bg-card p-4 rounded-[var(--radius-card)]' },
  h('p', { className: 'm-0 text-muted-foreground' }, 'Changed files'),
  h('ul', { className: 'm-0 list-none p-0' }, h('li', null, h('code', null, 'orders.md: +4 -2'))),
)

const CONVERSATION: ChatMessage[] = [
  {
    id: 'm1',
    from: 'you',
    at: '3 h ago',
    text: 'Move the opening hours up under the heading and shorten the heading.',
  },
  {
    id: 'm2',
    from: 'spring',
    at: '3 h ago',
    text: 'I changed the heading to "Orders this week" and moved the opening hours under it.',
    note: 'Version 14 to 15',
    extra: filesCard,
  },
  {
    id: 'm3',
    from: 'you',
    at: '12 min ago',
    text: 'Email the customers with an invoice that is more than 30 days overdue.',
  },
  {
    id: 'm4',
    from: 'spring',
    at: '12 min ago',
    text: 'I can send the reminder to 14 customers. It needs your yes first.',
    approval: {
      title: 'Send reminder to 14 customers',
      requestedBy: 'Spring',
      requestedAt: '16 Dec 2026, 09:14',
      facts: [
        { label: 'Recipients', value: '14 customers' },
        { label: 'Template', value: 'Overdue invoice, first notice' },
      ],
      status: 'pending',
      approve: { label: 'Send reminder' },
      decline: { label: 'Do not send' },
      onApprove: none,
      onDecline: none,
    },
  },
]

const CONVERSATION_DA: ChatMessage[] = [
  { id: 'd1', from: 'you', at: 'for 3 t. siden', text: 'Gør overskriften kortere.' },
  {
    id: 'd2',
    from: 'spring',
    at: 'for 3 t. siden',
    text: 'Overskriften er nu "Ordrer i denne uge".',
    note: 'Version 14 til 15',
  },
]

const LONG_WORD =
  'https://example.com/a-very-long-link-that-must-wrap-inside-the-message-and-never-push-the-panel-wider-than-its-column'

const column = (...children: ReactElement[]) =>
  h(
    'div',
    {
      style: {
        display: 'grid',
        gap: 'var(--space-6)',
        maxWidth: '32rem',
        marginBlockStart: 'var(--space-4)',
      },
    },
    ...children,
  )

const note = (text: string) => h('p', { style: { marginBlockStart: 'var(--space-4)' } }, text)

const section = (title: string, ...body: ReactElement[]) =>
  `<section class="card" style="margin-block-start:var(--space-6)"><h2>${title}</h2>${body.map(render).join('')}</section>`

/** The demo markup of the chat panel: every state, in `<section class="card">` as demo/blocks.ts draws a page. */
export function sections_chat(): string {
  return [
    section(
      'SpringChatPanel: a conversation',
      note(
        'Your messages and Spring’s, a changed-files card under one, and a yes or no inline where Spring asks.',
      ),
      column(h(SpringChatPanel, { level: 3, messages: CONVERSATION.slice(0, 2), onSend: none })),
    ),
    section(
      'SpringChatPanel: a yes or no inline',
      note('Where Spring asks, the card sits under its message in the log.'),
      column(h(SpringChatPanel, { level: 3, messages: CONVERSATION.slice(2), onSend: none })),
    ),
    section(
      'SpringChatPanel: Spring is working, and an error',
      note(
        'Send is busy and says so; a line in the log says Spring is working. The error has Try again.',
      ),
      column(
        h(SpringChatPanel, {
          level: 3,
          messages: [{ id: 'p1', from: 'you', at: 'now', text: 'Add a column for the supplier.' }],
          onSend: none,
          pending: true,
        }),
        h(SpringChatPanel, {
          level: 3,
          messages: [{ id: 'e1', from: 'you', at: 'now', text: LONG_WORD }],
          onSend: none,
          error: 'Spring did not answer in time. Your message was not lost.',
          onRetry: none,
        }),
      ),
    ),
    section(
      'SpringChatPanel: empty, and in Danish',
      column(
        h(SpringChatPanel, { level: 3, messages: [], onSend: none }),
        h(SpringChatPanel, {
          level: 3,
          lang: 'da',
          messages: CONVERSATION_DA,
          onSend: none,
          error: 'Spring svarede ikke i tide.',
          onRetry: none,
        }),
      ),
    ),
  ].join('\n')
}

const lanes = (lang: 'en' | 'da'): BoardLane[] =>
  lang === 'en'
    ? [
        {
          id: 'new',
          title: 'New',
          cards: [
            {
              id: 'o-1041',
              title: 'Order 1041',
              href: '#o-1041',
              status: { label: 'Needs review', tone: 'warning' },
              facts: [
                { label: 'Supplier', value: 'Holm Snedkeri' },
                { label: 'Amount', value: '12.400 kr.' },
              ],
            },
            {
              id: 'o-1042',
              title: 'Order 1042',
              href: '#o-1042',
              status: { label: 'Draft' },
              facts: [{ label: 'Supplier', value: 'Acme Energi' }],
            },
          ],
        },
        {
          id: 'approved',
          title: 'Approved',
          cards: [
            {
              id: 'o-1038',
              title: 'Order 1038',
              href: '#o-1038',
              status: { label: 'Approved', tone: 'success' },
              facts: [
                { label: 'Supplier', value: 'Globex Foods' },
                { label: 'Amount', value: '3.150 kr.' },
                { label: 'Due', value: '19 Dec 2026' },
              ],
            },
          ],
        },
        {
          id: 'delivered',
          title: 'Delivered',
          cards: [],
          emptyText: 'Delivered orders show here.',
        },
      ]
    : [
        {
          id: 'ny',
          title: 'Nye',
          cards: [
            {
              id: 'd-7',
              title: 'Ordre 1041',
              href: '#d-7',
              status: { label: 'Afventer', tone: 'warning' },
              facts: [{ label: 'Leverandør', value: 'Holm Snedkeri' }],
            },
          ],
        },
        { id: 'godkendt', title: 'Godkendte', cards: [] },
      ]

const many: BoardLane[] = [
  {
    id: 'long',
    title: 'Open',
    cards: Array.from({ length: 8 }, (_, i) => ({
      id: `l-${i}`,
      title: `Order ${2001 + i}`,
      status: { label: 'Open', tone: 'secondary' as const },
      facts: [{ label: 'Supplier', value: 'Acme Energi' }],
    })),
  },
  { id: 'closed', title: 'Closed', cards: [] },
]

const wide = (...children: ReactElement[]) =>
  h(
    'div',
    { style: { display: 'grid', gap: 'var(--space-6)', marginBlockStart: 'var(--space-4)' } },
    ...children,
  )

/** The demo markup of the board: every state. */
export function sections_board(): string {
  return [
    section(
      'BoardLanes: orders by stage',
      note('Each card moves with its own select, no drag. The empty lane says so.'),
      wide(h(BoardLanes, { label: 'Orders by stage', lanes: lanes('en'), onMove: none })),
    ),
    section(
      'BoardLanes: a lane that scrolls inside itself',
      wide(h(BoardLanes, { label: 'Open and closed orders', lanes: many, onMove: none })),
    ),
    section(
      'BoardLanes: in Danish',
      wide(
        h(BoardLanes, { lang: 'da', label: 'Ordrer efter trin', lanes: lanes('da'), onMove: none }),
      ),
    ),
  ].join('\n')
}
