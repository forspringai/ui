// FilterBar (epic doz, batch 3): the row above a list or table. A real `<form method="get" role="search">` that works with no JS:
// a labelled search field, up to four native selects on the kit's field look (the kit draws a class-less select with its own
// chevron, as shadcn.css's select-trigger geometry), an Apply button, the chips of what is applied (each with a remove link
// named "Remove filter X"), a polite result count and a Clear link when something is applied. It wraps on a phone, where every
// target is 44 px. No JSX, as react.ts.

import { createElement, type ReactElement, useId } from 'react'
import { Badge } from './ui/badge.ts'
import { Button } from './ui/button.ts'

export type FilterOption = { value: string; label: string }

export type FilterControl = {
  name: string
  label: string
  options: FilterOption[]
  /** The applied value; the select shows it. */
  value?: string
}

export type ActiveFilter = {
  /** What the chip says, e.g. "Status: Open". */
  label: string
  /** The page without this filter. */
  removeHref: string
}

export type FilterBarProps = {
  lang?: 'da' | 'en'
  /** The form's action (the list's own address). */
  action?: string
  /** The search field: its label and form name. */
  search?: { label: string; name?: string; defaultValue?: string; placeholder?: string }
  /** Up to four; more are not drawn. */
  filters?: FilterControl[]
  active?: ActiveFilter[]
  /** "12 orders", said politely when it changes. */
  count?: string
  /** The page with nothing applied; the Clear link shows when something is applied. */
  clearHref?: string
}

const WORDS = {
  da: { apply: 'Anvend', clear: 'Ryd', remove: 'Fjern filter', active: 'Valgte filtre' },
  en: { apply: 'Apply', clear: 'Clear', remove: 'Remove filter', active: 'Applied filters' },
} as const

export function FilterBar(props: FilterBarProps): ReactElement {
  const { lang = 'en', action, search, filters = [], active = [], count, clearHref } = props
  const id = useId()
  const w = WORDS[lang]
  const applied = active.length > 0 || Boolean(search?.defaultValue)
  const controls = filters.slice(0, 4)

  const field = (key: string, label: string, el: ReactElement, cls: string, fid: string) =>
    createElement(
      'div',
      { key, className: `flex min-w-0 flex-col gap-2 ${cls}` },
      createElement('label', { htmlFor: fid }, label),
      el,
    )

  return createElement(
    'form',
    {
      method: 'get',
      action,
      role: 'search',
      'data-slot': 'filter-bar',
      'data-forspring-ui': '',
      className: 'flex flex-col gap-4',
    },
    createElement(
      'div',
      { className: 'flex flex-wrap items-end gap-4' },
      search
        ? field(
            'q',
            search.label,
            createElement('input', {
              id: `${id}-q`,
              type: 'search',
              name: search.name ?? 'q',
              defaultValue: search.defaultValue,
              placeholder: search.placeholder,
            }),
            'max-[560px]:w-full min-[561px]:min-w-60 min-[561px]:flex-1',
            `${id}-q`,
          )
        : null,
      ...controls.map((f, i) =>
        field(
          f.name,
          f.label,
          createElement(
            'select',
            { id: `${id}-f${i}`, name: f.name, defaultValue: f.value ?? '' },
            ...f.options.map((o) =>
              createElement('option', { key: o.value, value: o.value }, o.label),
            ),
          ),
          'max-[560px]:w-full min-[561px]:w-48',
          `${id}-f${i}`,
        ),
      ),
      createElement(
        Button,
        { type: 'submit', variant: 'secondary', className: 'max-[560px]:w-full' },
        w.apply,
      ),
    ),
    active.length > 0 || count !== undefined || (applied && clearHref)
      ? createElement(
          'div',
          { className: 'flex flex-wrap items-center gap-x-4 gap-y-2' },
          active.length > 0
            ? createElement(
                'ul',
                {
                  'aria-label': w.active,
                  className: 'm-0 flex list-none flex-wrap items-center gap-2 p-0',
                },
                ...active.map((a) =>
                  createElement(
                    'li',
                    { key: a.label + a.removeHref, className: 'm-0 p-0' },
                    createElement(
                      Badge,
                      { variant: 'outline' },
                      a.label,
                      createElement(
                        'a',
                        {
                          href: a.removeHref,
                          'aria-label': `${w.remove} ${a.label}`,
                          className:
                            'inline-flex min-h-6 min-w-6 items-center justify-center no-underline max-[560px]:min-h-11 max-[560px]:min-w-11',
                        },
                        createElement('span', { 'aria-hidden': true }, '×'),
                      ),
                    ),
                  ),
                ),
              )
            : null,
          applied && clearHref
            ? createElement(
                'a',
                {
                  href: clearHref,
                  className: 'inline-flex items-center max-[560px]:min-h-11',
                },
                w.clear,
              )
            : null,
          count !== undefined
            ? createElement(
                'p',
                { role: 'status', 'aria-live': 'polite', className: 'm-0 text-muted-foreground' },
                count,
              )
            : null,
        )
      : null,
  )
}
