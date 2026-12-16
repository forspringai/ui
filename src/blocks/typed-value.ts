// TypedValue (epic doz, BLOCK 6): one cell value drawn by its kind. A data table, a record page and a form's read-only view all
// show the same few kinds of value (money, a date, a number, a file, text, a yes or no, and a value the viewer may not see), and
// each has one right way to read: money and numbers right aligned in tabular figures, dates in the reader's language, a file as
// a link with its size, a withheld value as a word with a lock and nothing of the value (not its length either). An empty value is
// an en dash with "no value" for a screen reader, never a blank. Words are Danish or English (`lang`). No JSX, as react.ts.

import { createElement, type ReactElement } from 'react'
import { safeHref } from '../html.ts'
import { Icon } from '../react.ts'
import { Badge } from './ui/badge.ts'

export type TypedValueLang = 'da' | 'en'

export type MoneyValue = { amount: number | string; currency: string }
export type FileValue = { name: string; size?: number; href?: string }

/** The kind and its value. `null` (or an empty string) is the empty value of any kind but `withheld`. */
export type TypedValueKind =
  | { kind: 'money'; value: MoneyValue | null | undefined }
  | { kind: 'date'; value: string | number | Date | null | undefined }
  | { kind: 'datetime'; value: string | number | Date | null | undefined; timeZone?: string }
  | { kind: 'number'; value: number | string | null | undefined; maximumFractionDigits?: number }
  | { kind: 'file'; value: FileValue | null | undefined }
  | { kind: 'text'; value: string | null | undefined }
  | { kind: 'boolean'; value: boolean | null | undefined }
  /** No value field: a withheld value is not sent, so it cannot be shown, and its length cannot leak. */
  | { kind: 'withheld' }

export type TypedValueProps = TypedValueKind & { lang?: TypedValueLang; className?: string }

const WORDS = {
  en: { none: 'no value', yes: 'Yes', no: 'No', withheld: 'Withheld', locale: 'en-GB' },
  da: { none: 'ingen værdi', yes: 'Ja', no: 'Nej', withheld: 'Tilbageholdt', locale: 'da-DK' },
} as const

const join = (...names: (string | undefined | false)[]) => names.filter(Boolean).join(' ')

const dateOf = (v: string | number | Date): Date | null => {
  // A date with no time ("2026-12-16") is a calendar day, not an instant: read it as UTC and show it in UTC.
  const d =
    typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
      ? new Date(`${v}T00:00:00Z`)
      : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** 1 234 bytes as "1,2 kB": decimal units, one decimal at most, the reader's separator. */
function fileSize(bytes: number, lang: TypedValueLang): string {
  const units = ['B', 'kB', 'MB', 'GB', 'TB']
  let n = Math.max(0, bytes)
  let u = 0
  while (n >= 1000 && u < units.length - 1) {
    n /= 1000
    u++
  }
  const f = new Intl.NumberFormat(WORDS[lang].locale, { maximumFractionDigits: u === 0 ? 0 : 1 })
  return `${f.format(n)} ${units[u]}`
}

function lock(): ReactElement {
  // Lucide's lock (ISC, src/icons/LICENSE); the kit's icon set has no lock yet.
  return createElement(
    'svg',
    {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      focusable: 'false',
      className: 'size-3 shrink-0',
    },
    createElement('rect', { width: 18, height: 11, x: 3, y: 11, rx: 2, ry: 2 }),
    createElement('path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }),
  )
}

/** The empty value: an en dash to the eye, "no value" to a screen reader. */
function empty(lang: TypedValueLang, className: string | undefined): ReactElement {
  return createElement(
    'span',
    {
      'data-slot': 'typed-value',
      'data-empty': '',
      className: join('text-muted-foreground', className),
    },
    createElement('span', { 'aria-hidden': 'true' }, '–'),
    createElement('span', { className: 'visually-hidden' }, WORDS[lang].none),
  )
}

export function TypedValue(props: TypedValueProps): ReactElement {
  const lang = props.lang ?? 'en'
  const w = WORDS[lang]
  const slot = { 'data-slot': 'typed-value', 'data-kind': props.kind }
  const num = join('block text-end tabular-nums', props.className)
  const dash = (end: boolean) =>
    empty(lang, end ? join('block text-end', props.className) : props.className)

  switch (props.kind) {
    case 'withheld':
      return createElement(
        Badge,
        { variant: 'secondary', className: props.className },
        lock(),
        w.withheld,
      )
    case 'money': {
      const v = props.value
      const amount = v ? Number(v.amount) : Number.NaN
      if (!v || !Number.isFinite(amount) || v.amount === '') return dash(true)
      let text: string
      try {
        text = new Intl.NumberFormat(w.locale, { style: 'currency', currency: v.currency }).format(
          amount,
        )
      } catch {
        // An unknown currency code: show what was given, never a guess.
        text = `${new Intl.NumberFormat(w.locale).format(amount)} ${v.currency}`
      }
      return createElement('span', { ...slot, className: num }, text)
    }
    case 'number': {
      const v = props.value
      const n =
        typeof v === 'string' ? (v.trim() === '' ? Number.NaN : Number(v)) : (v ?? Number.NaN)
      if (!Number.isFinite(n)) return dash(true)
      const o = props.maximumFractionDigits
      return createElement(
        'span',
        { ...slot, className: num },
        new Intl.NumberFormat(w.locale, o === undefined ? {} : { maximumFractionDigits: o }).format(
          n,
        ),
      )
    }
    case 'date':
    case 'datetime': {
      const d =
        props.value === null || props.value === undefined || props.value === ''
          ? null
          : dateOf(props.value)
      if (!d) {
        // A string that is no date is shown as written: a wrong guess would be worse than an odd one.
        return typeof props.value === 'string' && props.value.trim() !== ''
          ? createElement('span', slot, props.value)
          : dash(false)
      }
      const time = props.kind === 'datetime'
      const zone = time ? ((props as { timeZone?: string }).timeZone ?? 'UTC') : 'UTC'
      let text: string
      try {
        text = new Intl.DateTimeFormat(w.locale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          ...(time ? { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' } : {}),
          timeZone: zone,
        }).format(d)
      } catch {
        text = d.toISOString()
      }
      return createElement(
        'time',
        {
          ...slot,
          dateTime: time ? d.toISOString() : d.toISOString().slice(0, 10),
          className: join('tabular-nums', props.className),
        },
        text,
      )
    }
    case 'file': {
      const v = props.value
      if (!v || v.name === '') return dash(false)
      const size =
        v.size === undefined
          ? null
          : createElement(
              'span',
              { className: 'text-muted-foreground' },
              `(${fileSize(v.size, lang)})`,
            )
      return createElement(
        'span',
        {
          ...slot,
          className: join('inline-flex flex-wrap items-baseline gap-x-2', props.className),
        },
        v.href === undefined
          ? createElement('span', { className: 'break-all' }, v.name)
          : createElement(
              'a',
              {
                href: safeHref(v.href),
                className: 'break-all text-primary underline underline-offset-4',
              },
              v.name,
            ),
        size,
      )
    }
    case 'boolean': {
      if (props.value === null || props.value === undefined) return dash(false)
      return createElement('span', slot, props.value ? w.yes : w.no)
    }
    case 'text': {
      const v = props.value
      if (v === null || v === undefined || v.trim() === '') return dash(false)
      return createElement('span', { ...slot, className: join('break-words', props.className) }, v)
    }
  }
}
