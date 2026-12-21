// DataTable (epic doz, BLOCK 3): typed columns over rows, in shadcn's Table parts on the family's geometry. It draws what a list
// at scale needs and decides nothing: the sort and the page are the app's (controlled: `sort` and `onSortChange`, `paging` and
// its `onPageChange`), so a server that sorts and slices, or a client that does it in memory, drives it the same way.
//
// Markup: a labelled region a keyboard can reach (tabindex 0, a visible ring) holds the table, so a table wider than the window
// scrolls inside its own frame and is never clipped; a caption names the table; headers are `th scope="col"` (the row header
// `th scope="row"`), the sorted one carries aria-sort and an arrow, a sortable one is a button; numbers sit at the end of the cell
// in tabular figures; a row's actions are one small button, or the kit's row menu (`Menu`, the "..." with a 44 px tap) from two.
// A status in a cell is a Badge with its word (never colour alone). No JSX, as react.ts.

import { createElement, type ReactElement, type ReactNode, useState } from 'react'
import { pageOf } from '../html.ts'
import { Icon, Menu, MenuItem, MenuSeparator, MenuTrigger } from '../react.ts'
import { Button } from './ui/button.ts'

export type DataTableLang = 'da' | 'en'

export type DataTableColumn<Row> = {
  /** The column's name: the sort key, and the row's field the default cell reads. */
  key: string
  /** The header's words. */
  header: string
  /** Draws the cell. Default: the row's field of this `key` as text, an en dash when it is empty. */
  cell?: (row: Row, index: number) => ReactNode
  /** `end` for a column of numbers or money: right aligned (left to right text) in tabular figures. Default `start`. */
  align?: 'start' | 'end'
  /** The header is a button that asks for a sort (needs `onSortChange`). */
  sortable?: boolean
  /** This column's cells are the row's headers (`th scope="row"`): the one that names the row. */
  rowHeader?: boolean
}

export type DataTableSort = { key: string; dir: 'asc' | 'desc' }

export type DataTableRowAction = {
  /** Passed to `onSelect` of the table's menu and kept as the item's value. */
  value: string
  label: string
  /** A link (it goes somewhere) instead of a button. */
  href?: string
  /** Loses something: drawn in the danger colour, last, after a separator. */
  destructive?: boolean
  disabled?: boolean
  onSelect?: () => void
}

export type DataTablePaging = {
  /** The page shown, from 1. */
  page: number
  pageSize: number
  /** All the rows there are, not the rows given. */
  total: number
  onPageChange: (page: number) => void
}

export type DataTableProps<Row> = {
  columns: DataTableColumn<Row>[]
  rows: Row[]
  /** A stable key of a row (its id). */
  rowKey: (row: Row) => string
  /** What the table is, for a screen reader: the region's name, and the caption unless `caption` is given. */
  label: string
  /** A visible caption above the table. */
  caption?: string
  lang?: DataTableLang
  /** The sort in force, or null for none. Controlled. */
  sort?: DataTableSort | null
  /** A sortable header was pressed: the next sort (asc, then desc, then null). */
  onSortChange?: (next: DataTableSort | null) => void
  /** A row's actions: none, one small button, or from two the row menu. */
  rowActions?: (row: Row) => DataTableRowAction[]
  /** Names a row for its actions' accessible names ("Actions for Acme Energi"). */
  rowName?: (row: Row) => string
  /** Above the table: search, filters (FilterBar). */
  filters?: ReactNode
  /** Shown instead of the rows when there are none. */
  empty?: ReactNode
  /** Shown instead of the rows while they load; the region says it is busy. */
  loading?: boolean
  loadingSlot?: ReactNode
  paging?: DataTablePaging
}

const WORDS = {
  en: {
    actions: 'Actions',
    actionsFor: (n: string) => `Actions for ${n}`,
    empty: 'Nothing to show.',
    loading: 'Loading',
    showing: (from: string, to: string, total: string) => `Showing ${from}–${to} of ${total}`,
    none: 'Showing 0 of 0',
    prev: 'Previous',
    next: 'Next',
    pages: 'Pages',
    locale: 'en-GB',
  },
  da: {
    actions: 'Handlinger',
    actionsFor: (n: string) => `Handlinger for ${n}`,
    empty: 'Intet at vise.',
    loading: 'Indlæser',
    showing: (from: string, to: string, total: string) => `Viser ${from}–${to} af ${total}`,
    none: 'Viser 0 af 0',
    prev: 'Forrige',
    next: 'Næste',
    pages: 'Sider',
    locale: 'da-DK',
  },
} as const

const nextSort = (col: string, sort: DataTableSort | null | undefined): DataTableSort | null =>
  !sort || sort.key !== col
    ? { key: col, dir: 'asc' }
    : sort.dir === 'asc'
      ? { key: col, dir: 'desc' }
      : null

function defaultCell(row: unknown, key: string): ReactNode {
  const v =
    row !== null && typeof row === 'object' ? (row as Record<string, unknown>)[key] : undefined
  if (v === null || v === undefined || v === '')
    return createElement('span', { className: 'text-muted-foreground' }, '–')
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : null
}

function RowActions(props: {
  actions: DataTableRowAction[]
  name: string | undefined
  lang: DataTableLang
}): ReactElement {
  const { actions, name, lang } = props
  const [open, setOpen] = useState(false)
  const w = WORDS[lang]
  const one = actions.length === 1 ? actions[0] : undefined
  if (one) {
    const link = one.href !== undefined
    return createElement(
      Button,
      {
        variant: one.destructive ? 'destructive' : 'outline',
        size: 'sm',
        'aria-disabled': one.disabled ? true : undefined,
        'aria-label': name ? `${one.label}: ${name}` : undefined,
        ...(link ? { asChild: true } : { onClick: one.disabled ? undefined : one.onSelect }),
      },
      link ? createElement('a', { href: one.href }, one.label) : one.label,
    )
  }
  const items: ReactNode[] = []
  const safe = actions.filter((a) => !a.destructive)
  const risky = actions.filter((a) => a.destructive)
  const item = (a: DataTableRowAction) =>
    createElement(
      MenuItem,
      {
        key: a.value,
        value: a.value,
        ...(a.href !== undefined ? { href: a.href } : {}),
        ...(a.destructive ? { destructive: true } : {}),
        ...(a.disabled ? { disabled: true } : {}),
        ...(a.onSelect && a.href === undefined ? { onClick: () => a.onSelect?.() } : {}),
      },
      a.label,
    )
  items.push(...safe.map(item))
  if (safe.length > 0 && risky.length > 0) items.push(createElement(MenuSeparator, { key: 'sep' }))
  items.push(...risky.map(item))
  return createElement(
    'span',
    { 'data-forspring-ui': '', className: 'inline-flex' },
    createElement(
      Menu,
      { open, onOpenChange: setOpen },
      createElement(
        MenuTrigger,
        {
          className: 'ghost small icon-only row-menu',
          'aria-label': name ? w.actionsFor(name) : w.actions,
        },
        createElement(Icon, { name: 'more-horizontal' }),
      ),
      ...items,
    ),
  )
}

function Paging(props: { paging: DataTablePaging; lang: DataTableLang }): ReactElement {
  const { paging: p, lang } = props
  const w = WORDS[lang]
  const pg = pageOf(p.total, p.page, p.pageSize)
  const n = new Intl.NumberFormat(w.locale)
  const range =
    pg.total > 0 ? w.showing(n.format(pg.from), n.format(pg.to), n.format(pg.total)) : w.none
  return createElement(
    'nav',
    {
      'aria-label': w.pages,
      'data-slot': 'data-table-paging',
      className: 'flex flex-wrap items-center justify-between gap-3',
    },
    createElement('p', { className: 'text-muted-foreground tabular-nums' }, range),
    createElement(
      'div',
      { className: 'flex items-center gap-2' },
      createElement(
        Button,
        {
          variant: 'outline',
          size: 'sm',
          disabled: pg.prev === undefined,
          onClick: () => pg.prev !== undefined && p.onPageChange(pg.prev),
        },
        w.prev,
      ),
      createElement(
        Button,
        {
          variant: 'outline',
          size: 'sm',
          disabled: pg.next === undefined,
          onClick: () => pg.next !== undefined && p.onPageChange(pg.next),
        },
        w.next,
      ),
    ),
  )
}

export function DataTable<Row>(props: DataTableProps<Row>): ReactElement {
  const {
    columns,
    rows,
    rowKey,
    label,
    caption,
    sort,
    onSortChange,
    rowActions,
    rowName,
    filters,
    loading,
    paging,
  } = props
  const lang = props.lang ?? 'en'
  const w = WORDS[lang]
  const span = columns.length + (rowActions ? 1 : 0)
  // table-header-cells (D-NEXT): every cell is drawn from a column, so the only way to a column with no heading is an empty header.
  for (const c of columns)
    if (c.header === '') throw new Error(`DataTable: column "${c.key}" has an empty header`)
  const end = (c: DataTableColumn<Row>) => c.align === 'end'

  const head = (c: DataTableColumn<Row>) => {
    const sorted = sort && sort.key === c.key ? sort : null
    const asks = c.sortable && onSortChange
    const arrow = sorted
      ? createElement(
          'span',
          { 'aria-hidden': 'true', className: 'inline-flex' },
          createElement(Icon, { name: sorted.dir === 'asc' ? 'arrow-up' : 'arrow-down' }),
        )
      : null
    const inner = asks
      ? createElement(
          Button,
          {
            variant: 'ghost',
            size: 'sm',
            className: end(c) ? '-me-3 font-semibold' : '-ms-3 font-semibold',
            onClick: () => onSortChange(nextSort(c.key, sort)),
          },
          c.header,
          arrow,
        )
      : createElement(
          'span',
          { className: 'inline-flex min-h-8 items-center gap-1' },
          c.header,
          arrow,
        )
    return createElement(
      'th',
      {
        key: c.key,
        scope: 'col',
        'data-slot': 'table-head',
        'aria-sort': sorted ? (sorted.dir === 'asc' ? 'ascending' : 'descending') : undefined,
        className: `whitespace-nowrap bg-muted px-4 py-2 align-middle font-semibold ${end(c) ? 'text-end' : 'text-start'}`,
      },
      end(c) && asks ? createElement('div', { className: 'flex justify-end' }, inner) : inner,
    )
  }

  const body: ReactNode = loading
    ? createElement(
        'tr',
        { 'data-slot': 'table-row' },
        createElement(
          'td',
          {
            colSpan: span,
            'data-slot': 'table-cell',
            className: 'px-4 py-6 text-center text-muted-foreground',
          },
          props.loadingSlot ??
            createElement(
              'span',
              { role: 'status', className: 'inline-flex items-center gap-2' },
              createElement('span', { className: 'spinner', 'aria-hidden': 'true' }),
              w.loading,
            ),
        ),
      )
    : rows.length === 0
      ? createElement(
          'tr',
          { 'data-slot': 'table-row' },
          createElement(
            'td',
            {
              colSpan: span,
              'data-slot': 'table-cell',
              className: 'px-4 py-6 text-center text-muted-foreground',
            },
            props.empty ?? w.empty,
          ),
        )
      : rows.map((row, i) =>
          createElement(
            'tr',
            { key: rowKey(row), 'data-slot': 'table-row', className: 'border-t hover:bg-muted' },
            columns.map((c) => {
              const content = c.cell ? c.cell(row, i) : defaultCell(row, c.key)
              const cls = `px-4 py-2 align-middle ${end(c) ? 'text-end tabular-nums' : 'text-start'}`
              return c.rowHeader
                ? createElement(
                    'th',
                    {
                      key: c.key,
                      scope: 'row',
                      'data-slot': 'table-cell',
                      className: `${cls} font-medium`,
                    },
                    content,
                  )
                : createElement(
                    'td',
                    { key: c.key, 'data-slot': 'table-cell', className: cls },
                    content,
                  )
            }),
            rowActions
              ? createElement(
                  'td',
                  {
                    key: 'actions',
                    'data-slot': 'table-cell',
                    className: 'w-px whitespace-nowrap px-4 py-2 text-end align-middle',
                  },
                  (() => {
                    const a = rowActions(row)
                    return a.length === 0
                      ? null
                      : createElement(RowActions, { actions: a, name: rowName?.(row), lang })
                  })(),
                )
              : null,
          ),
        )

  return createElement(
    'div',
    { 'data-slot': 'data-table', className: 'flex flex-col gap-4' },
    filters ? createElement('div', { 'data-slot': 'data-table-filters' }, filters) : null,
    createElement(
      'div',
      {
        role: 'region',
        'aria-label': label,
        'aria-busy': loading ? 'true' : undefined,
        tabIndex: 0,
        'data-slot': 'table-container',
        className:
          'overflow-x-auto rounded-card border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      },
      createElement(
        'table',
        { 'data-slot': 'table', className: 'w-full min-w-max border-collapse' },
        createElement(
          'caption',
          {
            'data-slot': 'table-caption',
            'data-visible': caption ? '' : undefined,
            className: caption
              ? 'px-4 py-3 text-start font-semibold text-foreground'
              : 'visually-hidden',
          },
          caption ?? label,
        ),
        createElement(
          'thead',
          { 'data-slot': 'table-header' },
          createElement(
            'tr',
            { 'data-slot': 'table-row' },
            columns.map(head),
            rowActions
              ? createElement(
                  'th',
                  {
                    key: 'actions',
                    scope: 'col',
                    'data-slot': 'table-head',
                    className: 'bg-muted px-4 py-2',
                  },
                  createElement('span', { className: 'visually-hidden' }, w.actions),
                )
              : null,
          ),
        ),
        createElement('tbody', { 'data-slot': 'table-body' }, body),
      ),
    ),
    paging ? createElement(Paging, { paging, lang }) : null,
  )
}
