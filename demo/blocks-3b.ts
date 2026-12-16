// The demo markup for blocks batch 3, group 3b (epic doz, tick lxx): ApprovalCard, ConfirmDestructive, HoldToConfirm, FilterBar and
// ToastRegion, drawn by their React components (react-dom/server) as the first batch is in demo/blocks.ts. UTILITIES_3B is the
// stand-in for the NEW utility classes these blocks write, on top of UTILITIES; test/blocks-3b.test.ts holds that every class is
// in one of them or is the kit's own.

import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ApprovalCard, type ApprovalCardProps } from '../src/blocks/approval-card.ts'
import { ConfirmDestructive, HoldToConfirm } from '../src/blocks/confirm.ts'
import { FilterBar, type FilterBarProps } from '../src/blocks/filter-bar.ts'
import { ToastRegion } from '../src/blocks/toast-region.ts'
import { Button, type ButtonProps } from '../src/blocks/ui/button.ts'

/** The utilities group 3b's blocks write beyond demo/blocks.ts's UTILITIES. */
export const UTILITIES_3B = `
.justify-between{justify-content:space-between}.items-start{align-items:flex-start}.items-end{align-items:flex-end}
.contents{display:contents}.flex-1{flex:1 1 0%}.basis-48{flex-basis:12rem}.ml-auto{margin-left:auto}.mt-4{margin-top:var(--space-4)}.m-0{margin:0}.p-0{padding:0}
.gap-x-4{column-gap:var(--space-4)}.gap-y-2{row-gap:var(--space-2)}.grid{display:grid}.list-none{list-style:none}
.p-6{padding:var(--space-6)}.py-1{padding-block:var(--space-1)}.py-2{padding-block:var(--space-2)}.pl-4{padding-left:var(--space-4)}.pr-2{padding-right:var(--space-2)}
.h-8{height:var(--space-8)}.w-4{width:var(--space-4)}.w-\\[26rem\\]{width:26rem}.max-w-full{max-width:100%}.max-w-\\[calc\\(100\\%-3rem\\)\\]{max-width:calc(100% - 3rem)}
.min-h-6{min-height:var(--space-6)}.min-w-6{min-width:var(--space-6)}
.font-bold{font-weight:700}.relative{position:relative}.absolute{position:absolute}.fixed{position:fixed}.overflow-hidden{overflow:hidden}
.inset-y-0{inset-block:0}.left-0{left:0}.bottom-6{bottom:var(--space-6)}.right-6{right:var(--space-6)}.z-10{z-index:10}
.pointer-events-none{pointer-events:none}.pointer-events-auto{pointer-events:auto}.select-none{user-select:none}.touch-manipulation{touch-action:manipulation}
.bg-card{background:var(--card)}.text-card-foreground{color:var(--card-foreground)}.text-muted-foreground{color:var(--muted-foreground)}
.bg-destructive\\/20{background:color-mix(in srgb,var(--destructive) 20%,transparent)}
.rounded-\\[var\\(--radius-card\\)\\]{border-radius:var(--radius-card)}.shadow-\\[var\\(--shadow-overlay\\)\\]{box-shadow:var(--shadow-overlay)}
.\\[\\&\\>\\*\\]\\:m-0>*{margin:0}.empty\\:-mt-4:empty{margin-top:calc(-1 * var(--space-4))}
@media (min-width:561px){.min-\\[561px\\]\\:flex-row{flex-direction:row}.min-\\[561px\\]\\:gap-6{gap:var(--space-6)}.min-\\[561px\\]\\:w-40{width:10rem}.min-\\[561px\\]\\:shrink-0{flex-shrink:0}
.min-\\[561px\\]\\:min-w-60{min-width:15rem}.min-\\[561px\\]\\:flex-1{flex:1 1 0%}.min-\\[561px\\]\\:w-48{width:12rem}}
@media (max-width:560px){.max-\\[560px\\]\\:p-4{padding:var(--space-4)}.max-\\[560px\\]\\:inset-x-4{inset-inline:var(--space-4)}.max-\\[560px\\]\\:bottom-4{bottom:var(--space-4)}
.max-\\[560px\\]\\:w-auto{width:auto}.max-\\[560px\\]\\:max-w-none{max-width:none}.max-\\[560px\\]\\:min-h-11{min-height:44px}.max-\\[560px\\]\\:min-w-11{min-width:44px}}
`

/** The little script a static demo needs: the dialogs open from their trigger (or from the page address, #d-site) and Cancel closes (the app's React does this in a real app). */
export const SCRIPT_3B = `
var o=location.hash.slice(1),od=o&&document.getElementById(o);if(od&&od.showModal){od.showModal();var c0=od.querySelector('.dialog-actions button');if(c0)c0.focus()}
document.querySelectorAll('[data-demo-open]').forEach(function(b){b.addEventListener('click',function(){var d=document.getElementById(b.getAttribute('data-demo-open'));if(d&&d.showModal){d.showModal();var c=d.querySelector('.dialog-actions button');if(c)c.focus()}})});
document.querySelectorAll('dialog[data-slot="confirm-destructive"]').forEach(function(d){
  var go=d.querySelector('.dialog-actions button:last-child'),inp=d.querySelector('input');
  d.querySelector('.dialog-actions button').addEventListener('click',function(){d.close()});
  if(inp&&go)inp.addEventListener('input',function(){go.disabled=inp.value!==inp.getAttribute('data-phrase')});
});`

// One id prefix per render, so the ids React makes (useId) are unique on the page.
let rendered = 0
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(el, { identifierPrefix: `b${rendered++}` })

const APPROVAL: ApprovalCardProps = {
  title: 'Send reminder to 14 customers',
  summary:
    'The order assistant wants to email customers with an invoice more than 30 days overdue.',
  requestedBy: 'Order assistant',
  requestedAt: '16 Dec 2026, 09:14',
  facts: [
    { label: 'Recipients', value: '14 customers' },
    { label: 'Template', value: 'Overdue invoice, second notice' },
    { label: 'Sends from', value: 'accounts@acme-energi.example' },
  ],
  status: 'pending',
  approve: { label: 'Approve and send', name: 'decision', value: 'approve', action: '#approve' },
  decline: { label: 'Decline', name: 'decision', value: 'decline', action: '#decline' },
  declineReasonLabel: 'Reason (optional)',
}

const FILTERS: FilterBarProps = {
  action: '#orders',
  search: { label: 'Search orders', name: 'q', defaultValue: 'holm' },
  filters: [
    {
      name: 'status',
      label: 'Status',
      value: 'open',
      options: [
        { value: '', label: 'Any status' },
        { value: 'open', label: 'Open' },
        { value: 'sent', label: 'Sent' },
      ],
    },
    {
      name: 'supplier',
      label: 'Supplier',
      options: [
        { value: '', label: 'Any supplier' },
        { value: 'holm', label: 'Holm Snedkeri' },
        { value: 'globex', label: 'Globex Foods' },
      ],
    },
  ],
  active: [
    { label: 'Search: holm', removeHref: '#no-search' },
    { label: 'Status: Open', removeHref: '#no-status' },
  ],
  count: '12 orders',
  clearHref: '#orders',
}

const section = (title: string, note: string, body: string) =>
  `<section><h2>${title}</h2><p>${note}</p>${body}</section>`

/** The demo sections; `only: 'confirm'` draws just the dialogs' section (the audit looks at a dialog with nothing else under it). */
export function sections_3b(o: { only?: 'confirm' } = {}): string {
  const dlg = (props: Parameters<typeof ConfirmDestructive>[0], id: string, phrase?: string) => {
    let html = render(h(ConfirmDestructive, props))
    html = html.replace('<dialog ', `<dialog id="${id}" `)
    if (phrase) html = html.replace('<input ', `<input data-phrase="${phrase}" `)
    return html
  }
  const trigger = (id: string, label: string, variant: 'destructive' | 'outline') =>
    render(h(Button, { variant, 'data-demo-open': id } as ButtonProps, label))
  const hold = render(h(HoldToConfirm, { label: 'Delete all drafts', onConfirm: () => {} }))
  const held = hold.replace('width:0%', 'width:60%')
  const toasts = (list: Parameters<typeof ToastRegion>[0]['toasts']) =>
    render(h(ToastRegion, { toasts: list, onDismiss: () => {}, placement: 'inline' }))
  const all: [string, string][] = [
    [
      'approval',
      section(
        'ApprovalCard',
        'A change that waits for a yes or no: pending, then the three decided states.',
        [
          render(h(ApprovalCard, APPROVAL)),
          render(h(ApprovalCard, { ...APPROVAL, pending: true, declineReasonLabel: undefined })),
          render(
            h(ApprovalCard, {
              ...APPROVAL,
              status: 'approved',
              decidedBy: 'Petra Example',
              decidedAt: '16 Dec 2026, 09:20',
            }),
          ),
          render(
            h(ApprovalCard, {
              ...APPROVAL,
              status: 'declined',
              facts: [],
              decidedBy: 'Petra Example',
              decidedAt: '16 Dec 2026, 09:21',
            }),
          ),
          render(h(ApprovalCard, { ...APPROVAL, status: 'expired', summary: undefined })),
        ].join(''),
      ),
    ],
    [
      'confirm',
      section(
        'ConfirmDestructive',
        'An alertdialog: Cancel has focus, Escape cancels, and a typed phrase keeps the confirm button disabled.',
        `<p>${trigger('d-site', 'Delete site', 'destructive')} ${trigger('d-order', 'Cancel order', 'outline')}</p>` +
          dlg(
            {
              open: false,
              title: 'Delete bakery.example?',
              body: 'This removes 181 pages and 4 forms. The domain stops answering at once. This cannot be undone.',
              confirmLabel: 'Delete site',
              cancelLabel: 'Keep site',
              typeToConfirm: 'bakery.example',
              onConfirm: () => {},
              onCancel: () => {},
            },
            'd-site',
            'bakery.example',
          ) +
          dlg(
            {
              open: false,
              title: 'Cancel order 4021?',
              body: 'The supplier is told at once.',
              confirmLabel: 'Cancel order',
              cancelLabel: 'Keep order',
              onConfirm: () => {},
              onCancel: () => {},
            },
            'd-order',
          ),
      ),
    ],
    [
      'hold',
      section(
        'HoldToConfirm',
        'Hold the button (pointer, Space or Enter) until the fill is full. A click does nothing. Idle, then held to 60%.',
        `<p>${hold}</p><p>${held}</p>`,
      ),
    ],
    [
      'filter',
      section(
        'FilterBar',
        'A GET form for the list under it: search, up to four selects, applied chips, a count and Clear.',
        [
          render(h(FilterBar, FILTERS)),
          render(
            h(FilterBar, {
              action: '#orders',
              search: { label: 'Search orders', name: 'q' },
              filters: [FILTERS.filters![0]!],
            }),
          ),
        ].join(''),
      ),
    ],
    [
      'toast',
      section(
        'ToastRegion',
        'Each tone with its glyph and word; the undo toast has an action. In the app the region is fixed to the window edge.',
        toasts([
          { id: 'a', message: 'Order 4021 sent to Holm Snedkeri.', tone: 'success' },
          {
            id: 'b',
            message: '3 drafts deleted.',
            action: { label: 'Undo', onClick: () => {} },
          },
          { id: 'c', message: 'The supplier list is out of date.', tone: 'warning' },
          { id: 'd', message: 'The order could not be sent.', tone: 'error' },
        ]),
      ),
    ],
  ]
  return all
    .filter(([k]) => !o.only || k === o.only)
    .map(([, html]) => html)
    .join('\n')
}
