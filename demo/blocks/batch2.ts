// dist/demo/blocks/{data-table,form,action-button,typed-value}.html: the second batch of AppSpring blocks (epic doz): DataTable,
// FormBlock, ActionButton and TypedValue, drawn by their React components (react-dom/server) in a [data-kit] app, the way a shadcn
// app draws them: the kit's base rules stop at a class-less element, so the geometry on screen is the blocks' Tailwind classes plus
// shadcn-theme.css and nothing else. Only this page's own headings and notes sit in a data-forspring-ui island.
//
// UTILITIES_2 stands in for Tailwind (this page has no build), as UTILITIES does for batch 1: exactly the utilities these blocks
// write. test/blocks-2.test.ts holds that every class they write is here, in UTILITIES, or the kit's own.

import { createElement as h, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ActionButton,
  type ActionButtonState,
  AppShell,
  Badge,
  Button,
  Checkbox,
  DataTable,
  type DataTableColumn,
  FormBlock,
  FormField,
  type FormFieldProps,
  Input,
  PageHeader,
  Select,
  Textarea,
  TypedValue,
} from '../../src/blocks/index.ts'
import { PREFLIGHT, SHELL, UTILITIES } from '../blocks.ts'

export const UTILITIES_2 = `
.grid{display:grid}.contents{display:contents}.invisible{visibility:hidden}.relative{position:relative}.absolute{position:absolute}
.inline-grid{display:inline-grid}.justify-items-center{justify-items:center}.justify-end{justify-content:flex-end}.justify-between{justify-content:space-between}
.items-start{align-items:flex-start}.text-center{text-align:center}.text-start{text-align:start}.text-end{text-align:end}
.w-full{width:100%}.w-px{width:1px}.min-h-8{min-height:var(--space-8)}.min-h-11{min-height:var(--space-11)}.min-h-32{min-height:calc(var(--space-16) * 2)}
.size-3{width:var(--space-3);height:var(--space-3)}.size-5{width:var(--space-5);height:var(--space-5)}
.m-0{margin:0}.p-0{padding:0}.p-4{padding:var(--space-4)}.px-4{padding-inline:var(--space-4)}.py-2{padding-block:var(--space-2)}.py-3{padding-block:var(--space-3)}.py-6{padding-block:var(--space-6)}
.pe-10{padding-inline-end:var(--space-10)}.ps-8{padding-inline-start:var(--space-8)}.pt-0\\.5{padding-top:2px}
.mb-2{margin-bottom:var(--space-2)}.mb-4{margin-bottom:var(--space-4)}.mt-1{margin-top:var(--space-1)}.ms-2{margin-inline-start:var(--space-2)}.me-2{margin-inline-end:var(--space-2)}
.-ms-3{margin-inline-start:calc(var(--space-3) * -1)}.-me-3{margin-inline-end:calc(var(--space-3) * -1)}
.gap-8{gap:var(--space-8)}.gap-x-2{column-gap:var(--space-2)}.border-0{border-width:0}.border-t{border-top:1px solid var(--border)}.border-input{border-color:var(--input)}
.bg-card{background:var(--card)}.bg-muted{background:var(--muted)}.text-muted-foreground{color:var(--muted-foreground)}
.text-content-small{font-size:var(--text-content-small);line-height:var(--leading-content-small)}
.font-semibold{font-weight:600}.font-normal{font-weight:400}.tabular-nums{font-variant-numeric:tabular-nums}.underline{text-decoration:underline}
.break-words{overflow-wrap:break-word}.break-all{word-break:break-all}.overflow-x-auto{overflow-x:auto}.border-collapse{border-collapse:collapse}.rounded-card{border-radius:var(--radius-card)}
.appearance-none{appearance:none}.resize-y{resize:vertical}.pointer-events-none{pointer-events:none}.accent-primary{accent-color:var(--primary)}
.min-w-0{min-width:0}.min-w-max{min-width:max-content}.end-3{inset-inline-end:var(--space-3)}.top-1\\/2{top:50%}.-translate-y-1\\/2{transform:translateY(-50%)}
.text-end{text-align:end}.cursor-not-allowed{cursor:not-allowed}
.\\[grid-area\\:1\\/1\\]{grid-area:1/1}
.placeholder\\:text-muted-foreground::placeholder{color:var(--muted-foreground)}
.aria-invalid\\:border-destructive[aria-invalid="true"]{border-color:var(--destructive)}
.aria-disabled\\:cursor-not-allowed[aria-disabled="true"]{cursor:not-allowed}.aria-disabled\\:opacity-50[aria-disabled="true"]{opacity:.5}
.disabled\\:cursor-not-allowed:disabled{cursor:not-allowed}
.hover\\:bg-muted:hover{background:var(--muted)}
.focus-visible\\:outline-2:focus-visible{outline-width:2px;outline-style:solid}.focus-visible\\:outline-offset-2:focus-visible{outline-offset:2px}
.focus-visible\\:outline-ring:focus-visible{outline-color:var(--ring)}
.align-middle{vertical-align:middle}.items-baseline{align-items:baseline}
@media (min-width:561px){.min-\\[561px\\]\\:w-auto{width:auto}}
`

/** The part of Tailwind's preflight that these blocks lean on: every box is border-box and starts with no margin, padding or border. */
const RESET =
  '*,::before,::after{box-sizing:border-box;margin:0;padding:0;border:0 solid var(--border)}'

const page = (title: string, inner: ReactNode) =>
  `<!doctype html>
<html lang="en" data-product="appspring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · AppSpring blocks</title>
<style>@layer base, forspring.base, forspring.components, utilities, forspring-shadcn;</style>
<link rel="stylesheet" href="../../tokens.css">
<link rel="stylesheet" href="../../fonts.css">
<link rel="stylesheet" href="../../components.css">
<link rel="stylesheet" href="../../shadcn-theme.css">
<style>@layer base{${RESET}${PREFLIGHT}}@layer utilities{${UTILITIES}${UTILITIES_2}}</style>
</head>
<body>
${renderToStaticMarkup(h('div', { 'data-kit': '' }, h(AppShell, { ...SHELL, path: '/o/acme/blocks' }, inner)))}
</body>
</html>
`

/** A demo section: its heading and note are the kit's own (an island), the block under them is the app's. */
const section = (title: string, note: string, block: ReactNode, lang?: string) =>
  h(
    'section',
    { key: title },
    h('div', { 'data-forspring-ui': '' }, h('h2', null, title), h('p', null, note)),
    h('div', { className: 'mt-1', ...(lang ? { lang } : {}) }, block),
  )

const hold = (children: ReactNode[]) => h('div', { className: 'flex flex-col gap-8' }, ...children)

// ---- DataTable -------------------------------------------------------------------------------------------------------

type Order = {
  id: string
  supplier: string
  status: 'approved' | 'review' | 'refused'
  due: string
  amount: number
  currency: string
  file?: { name: string; size: number; href: string }
}

const ORDERS: Order[] = [
  {
    id: 'PO-1041',
    supplier: 'Acme Energi',
    status: 'approved',
    due: '2026-12-18',
    amount: 48250,
    currency: 'DKK',
    file: { name: 'order-1041.pdf', size: 184200, href: '#f1' },
  },
  {
    id: 'PO-1042',
    supplier: 'Globex Foods',
    status: 'review',
    due: '2026-12-21',
    amount: 9120.5,
    currency: 'DKK',
  },
  {
    id: 'PO-1043',
    supplier: 'Holm Snedkeri',
    status: 'refused',
    due: '2026-12-22',
    amount: 1260,
    currency: 'EUR',
    file: { name: 'quote.pdf', size: 1250000, href: '#f2' },
  },
  {
    id: 'PO-1044',
    supplier: 'Acme Energi',
    status: 'approved',
    due: '2027-01-04',
    amount: 310,
    currency: 'DKK',
  },
  {
    id: 'PO-1045',
    supplier: 'Globex Foods',
    status: 'review',
    due: '2027-01-09',
    amount: 73400,
    currency: 'DKK',
  },
  {
    id: 'PO-1046',
    supplier: 'Holm Snedkeri',
    status: 'approved',
    due: '2027-01-15',
    amount: 5600,
    currency: 'DKK',
  },
]

const TONE = { approved: 'success', review: 'warning', refused: 'destructive' } as const
const WORD = {
  en: { approved: 'Approved', review: 'Needs review', refused: 'Refused' },
  da: { approved: 'Godkendt', review: 'Skal tjekkes', refused: 'Afvist' },
} as const

const orderColumns = (lang: 'en' | 'da'): DataTableColumn<Order>[] => [
  { key: 'id', header: lang === 'en' ? 'Order' : 'Ordre', rowHeader: true, sortable: true },
  { key: 'supplier', header: lang === 'en' ? 'Supplier' : 'Leverandør', sortable: true },
  {
    key: 'status',
    header: 'Status',
    cell: (r) => h(Badge, { variant: TONE[r.status] }, WORD[lang][r.status]),
  },
  {
    key: 'due',
    header: lang === 'en' ? 'Due' : 'Forfald',
    sortable: true,
    cell: (r) => h(TypedValue, { kind: 'date', value: r.due, lang }),
  },
  {
    key: 'file',
    header: lang === 'en' ? 'Attachment' : 'Bilag',
    cell: (r) => h(TypedValue, { kind: 'file', value: r.file, lang }),
  },
  {
    key: 'amount',
    header: lang === 'en' ? 'Amount' : 'Beløb',
    align: 'end',
    sortable: true,
    cell: (r) =>
      h(TypedValue, { kind: 'money', value: { amount: r.amount, currency: r.currency }, lang }),
  },
]

const view = (lang: 'en' | 'da') => (r: Order) =>
  r.id === 'PO-1042'
    ? [{ value: 'open', label: lang === 'en' ? 'Open' : 'Åbn', href: '#open' }]
    : [
        { value: 'open', label: lang === 'en' ? 'Open' : 'Åbn', href: '#open' },
        { value: 'edit', label: lang === 'en' ? 'Edit' : 'Redigér' },
        {
          value: 'cancel',
          label: lang === 'en' ? 'Cancel order' : 'Annuller ordre',
          destructive: true,
        },
      ]

export const dataTablePage = () =>
  page(
    'DataTable',
    hold([
      h(PageHeader, {
        title: 'DataTable',
        lede: 'Typed columns, a controlled sort, row actions, paging and slots.',
      }),
      section(
        'Sorted, with filters, actions and paging',
        'Sorted by amount, highest first. The filter slot sits above; a row has one action as a button, or the row menu from two.',
        h(DataTable<Order>, {
          columns: orderColumns('en'),
          rows: ORDERS,
          rowKey: (r) => r.id,
          label: 'Purchase orders',
          caption: 'Purchase orders, December',
          sort: { key: 'amount', dir: 'desc' },
          onSortChange: () => {},
          rowActions: view('en'),
          rowName: (r) => r.id,
          filters: h(
            'div',
            { className: 'flex flex-wrap items-center gap-2' },
            h(Input, {
              type: 'search',
              'aria-label': 'Search orders',
              placeholder: 'Search orders',
              className: 'w-full min-[561px]:w-auto',
            }),
            h(Button, { variant: 'outline' }, 'Status: all'),
          ),
          paging: { page: 1, pageSize: 6, total: 48, onPageChange: () => {} },
        }),
      ),
      section(
        'Danish, last page',
        'The same block in Danish; the range and the buttons say it in words.',
        h(DataTable<Order>, {
          columns: orderColumns('da'),
          rows: ORDERS.slice(0, 3),
          rowKey: (r) => r.id,
          label: 'Indkøbsordrer',
          lang: 'da',
          sort: { key: 'due', dir: 'asc' },
          onSortChange: () => {},
          paging: { page: 8, pageSize: 6, total: 45, onPageChange: () => {} },
        }),
        'da',
      ),
      section(
        'Empty',
        'No rows: the empty slot says so, in a cell as wide as the table.',
        h(DataTable<Order>, {
          columns: orderColumns('en'),
          rows: [],
          rowKey: (r) => r.id,
          label: 'Purchase orders',
          empty: 'No orders match these filters. Clear a filter to see more.',
        }),
      ),
      section(
        'Loading',
        'The region is busy; the loading slot replaces the rows.',
        h(DataTable<Order>, {
          columns: orderColumns('en'),
          rows: ORDERS,
          rowKey: (r) => r.id,
          label: 'Purchase orders',
          loading: true,
        }),
      ),
    ]),
  )

// ---- FormBlock -------------------------------------------------------------------------------------------------------

const ff = (props: Omit<FormFieldProps, 'children'>, child: ReactElement) =>
  h(FormField, { ...props, key: props.name, children: child })

const supplierFields = (lang: 'en' | 'da', errors: boolean) => {
  const t = lang === 'en'
  return [
    ff(
      {
        name: 'name',
        label: t ? 'Supplier name' : 'Leverandørens navn',
        required: true,
        lang,
        hint: t ? 'As it is on the invoice.' : 'Som på fakturaen.',
      },
      h(Input, { defaultValue: 'Holm Snedkeri', autoComplete: 'organization' }),
    ),
    ff(
      {
        name: 'email',
        label: 'E-mail',
        required: true,
        lang,
        ...(errors
          ? {
              error: t
                ? 'Enter an address with an @, like orders@holm.example.'
                : 'Skriv en adresse med @.',
            }
          : {}),
      },
      h(Input, {
        type: 'email',
        defaultValue: errors ? 'orders.holm.example' : 'orders@holm.example',
      }),
    ),
    ff(
      { name: 'country', label: t ? 'Country' : 'Land', lang },
      h(
        Select,
        { defaultValue: 'dk' },
        h('option', { value: 'dk' }, t ? 'Denmark' : 'Danmark'),
        h('option', { value: 'se' }, t ? 'Sweden' : 'Sverige'),
        h('option', { value: 'de' }, t ? 'Germany' : 'Tyskland'),
      ),
    ),
    ff(
      {
        name: 'notes',
        label: t ? 'Notes' : 'Noter',
        optional: true,
        lang,
        hint: t ? 'Only your team sees these.' : 'Kun dit team ser dem.',
        ...(errors
          ? { error: t ? 'Keep notes under 500 characters.' : 'Hold noter under 500 tegn.' }
          : {}),
      },
      h(Textarea, { defaultValue: '' }),
    ),
    ff(
      {
        name: 'copy',
        label: t ? 'Send me a copy of every order' : 'Send mig en kopi af hver ordre',
        lang,
      },
      h(Checkbox, { defaultChecked: true }),
    ),
  ]
}

export const formPage = () =>
  page(
    'FormBlock',
    hold([
      h(PageHeader, {
        title: 'FormBlock',
        lede: 'Fields with labels, hints and errors; an error summary; a save bar at the end.',
      }),
      section(
        'With errors',
        'The summary at the top links to each field. Each error is in words with an icon, and the control is marked invalid.',
        h(
          FormBlock,
          {
            id: 'supplier',
            legend: 'Supplier details',
            description: 'These appear on every order sent to the supplier.',
            errors: [
              { field: 'email', message: 'E-mail: enter an address with an @' },
              { field: 'notes', message: 'Notes: keep under 500 characters' },
            ],
            onCancel: () => {},
          },
          supplierFields('en', true),
        ),
      ),
      section(
        'Saving, in Danish',
        'The buttons are disabled and Save shows its spinner and words, in the width the idle button has.',
        h(
          FormBlock,
          { id: 'leverandor', lang: 'da', legend: 'Leverandør', pending: true, onCancel: () => {} },
          supplierFields('da', false),
        ),
        'da',
      ),
    ]),
  )

// ---- ActionButton ----------------------------------------------------------------------------------------------------

const preview = h(
  'dl',
  { className: 'flex flex-col gap-2' },
  h(
    'div',
    null,
    h('dt', { className: 'text-muted-foreground' }, 'Order'),
    h('dd', null, 'PO-1042, Globex Foods'),
  ),
  h(
    'div',
    null,
    h('dt', { className: 'text-muted-foreground' }, 'Effect'),
    h(
      'dd',
      null,
      'Approves 9.120,50 kr. and sends it to the supplier. The order can no longer be edited.',
    ),
  ),
)

const action = (title: string, note: string, props: Parameters<typeof ActionButton>[0]) =>
  section(title, note, h(ActionButton, props), props.lang === 'da' ? 'da' : undefined)
const st = (s: ActionButtonState) => ({ initialState: s })

export const actionButtonPage = () =>
  page(
    'ActionButton',
    hold([
      h(PageHeader, {
        title: 'ActionButton',
        lede: 'An action is dry first, then commit. The offer says whether it is shown at all.',
      }),
      action('Legal', 'Pressing it asks for the dry run, then shows the preview.', {
        label: 'Approve order',
        offer: 'legal',
        onDry: () => preview,
        onCommit: () => {},
      }),
      action(
        'Preview, ready to commit',
        'The confirm step: what would happen, then Commit or Cancel.',
        { label: 'Approve order', offer: 'legal', ...st({ step: 'confirm', preview }) },
      ),
      action(
        'Committing',
        'Both buttons wait; the spinner is inside Commit, which keeps its width.',
        { label: 'Approve order', offer: 'legal', ...st({ step: 'commit', preview }) },
      ),
      action('Commit failed', 'The failure in words, and Retry for the step that failed.', {
        label: 'Approve order',
        offer: 'legal',
        ...st({
          step: 'error',
          phase: 'commit',
          message: 'The supplier account is closed, so the order was not sent. Nothing changed.',
          preview,
        }),
      }),
      action('Dry run failed', 'The same for the first step.', {
        label: 'Approve order',
        offer: 'legal',
        ...st({ step: 'error', phase: 'dry', message: 'The order could not be checked just now.' }),
      }),
      action('Done', 'The result is said, in a status line.', {
        label: 'Approve order',
        offer: 'legal',
        ...st({ step: 'done' }),
      }),
      action('Refused', 'It looks off and takes focus; the reason is on the page, under it.', {
        label: 'Approve order',
        offer: 'refused',
        reason: 'Only a finance approver can approve an order over 5.000 kr. Ask Petra Example.',
        variant: 'default',
      }),
      action('Refused, Danish and outline', 'The same, with the secondary look.', {
        label: 'Godkend ordre',
        offer: 'refused',
        lang: 'da',
        variant: 'outline',
        reason: 'Ordren er allerede godkendt.',
      }),
      section(
        'Hidden',
        'A hidden action draws nothing: the line below this note is the whole block.',
        h(ActionButton, { label: 'Approve order', offer: 'hidden' }),
      ),
    ]),
  )

// ---- TypedValue ------------------------------------------------------------------------------------------------------

type Kind = { kind: string; en: ReactNode; da: ReactNode }
type NoLang<T> = T extends unknown ? Omit<T, 'lang'> : never
const tv = (p: NoLang<Parameters<typeof TypedValue>[0]>) => ({
  en: h(TypedValue, { ...p, lang: 'en' } as Parameters<typeof TypedValue>[0]),
  da: h(TypedValue, { ...p, lang: 'da' } as Parameters<typeof TypedValue>[0]),
})
const KINDS: Kind[] = [
  { kind: 'money', ...tv({ kind: 'money', value: { amount: 1234567.5, currency: 'DKK' } }) },
  { kind: 'money, euro', ...tv({ kind: 'money', value: { amount: 98.4, currency: 'EUR' } }) },
  { kind: 'number', ...tv({ kind: 'number', value: 1234567.891 }) },
  { kind: 'date', ...tv({ kind: 'date', value: '2026-12-16' }) },
  { kind: 'datetime', ...tv({ kind: 'datetime', value: '2026-12-16T14:30:00Z' }) },
  {
    kind: 'file',
    ...tv({ kind: 'file', value: { name: 'annual-report.pdf', size: 2480000, href: '#file' } }),
  },
  {
    kind: 'text',
    ...tv({ kind: 'text', value: 'Delivered to the loading dock behind the main building' }),
  },
  { kind: 'boolean, true', ...tv({ kind: 'boolean', value: true }) },
  { kind: 'boolean, false', ...tv({ kind: 'boolean', value: false }) },
  { kind: 'withheld', ...tv({ kind: 'withheld' }) },
  { kind: 'empty money', ...tv({ kind: 'money', value: null }) },
  { kind: 'empty text', ...tv({ kind: 'text', value: '' }) },
]

export const typedValuePage = () =>
  page(
    'TypedValue',
    hold([
      h(PageHeader, {
        title: 'TypedValue',
        lede: 'One value drawn by its kind, in English and Danish.',
      }),
      section(
        'Every kind',
        'Money and numbers sit at the end of the cell in tabular figures. A withheld value is a word and a lock, nothing of the value. An empty value is an en dash that a screen reader reads as "no value".',
        h(DataTable<Kind>, {
          columns: [
            { key: 'kind', header: 'Kind', rowHeader: true },
            { key: 'en', header: 'English', cell: (r) => r.en },
            { key: 'da', header: 'Dansk', cell: (r) => r.da },
          ],
          rows: KINDS,
          rowKey: (r) => r.kind,
          label: 'Typed values',
        }),
      ),
    ]),
  )
