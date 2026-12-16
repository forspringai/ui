// CalendarGrid (epic doz, batch 4): a month or a week of events as a real grid (role="grid": seven column headers, one row per
// week, the days as gridcells). The app owns the date: `date` is the selected day, `today` is passed in (the block never reads the
// clock) and every change (a day clicked, an arrow key, Previous, Next, Today) is `onDate(day)`. Days are "YYYY-MM-DD" strings,
// read as calendar days with no time zone. The week starts on Monday; words and dates follow `lang` (da or en).
//
// Keyboard: one day is in the tab order (the selected one); the arrow keys move a day or a week, Home and End go to the week's
// ends, Page Up and Page Down move a month, and focus follows the date. Today is marked by a word and a filled circle, the
// selected day by a border and a muted fill. Events are links (with `href`) or buttons (`onEvent`) with a visible time and title;
// a day with more than `maxPerDay` shows "+N more", which selects the day. Below the grid the selected day's events are listed in
// full; on a phone the cells show only a count (the cells are too narrow for titles) and that list is the way to the events.
// No JSX, as react.ts.

import {
  createElement,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  useEffect,
  useId,
  useRef,
} from 'react'
import { Icon } from '../react.ts'
import { EmptyState } from './empty-state.ts'
import { Button } from './ui/button.ts'

export type CalendarLang = 'da' | 'en'

export type CalendarEvent = {
  id: string
  title: string
  /** The first day, "YYYY-MM-DD". */
  start: string
  /** The last day, "YYYY-MM-DD", when the event runs over more than one; it shows on each day. */
  end?: string
  /** The time as the caller wants it read ("09:00", "09:00 to 10:30"); no time is an all-day event. */
  time?: string
  /** A link to the event; without it the event is a button that calls `onEvent`. */
  href?: string
}

export type CalendarGridProps = {
  lang?: CalendarLang
  view?: 'month' | 'week'
  /** The selected day. The month or week shown is the one it is in. */
  date: string
  /** Today, "YYYY-MM-DD", from the app: the block never reads the clock. */
  today: string
  events?: CalendarEvent[]
  /** Events shown in a day's cell before "+N more"; 3 by default. */
  maxPerDay?: number
  onDate?: (date: string) => void
  onEvent?: (event: CalendarEvent) => void
}

const WORDS = {
  en: {
    locale: 'en-GB',
    prev: { month: 'Previous month', week: 'Previous week' },
    next: { month: 'Next month', week: 'Next week' },
    today: 'Today',
    to: 'to',
    nav: 'Calendar navigation',
    more: (n: number) => `+${n} more`,
    moreOn: (d: string) => ` on ${d}`,
    events: (n: number) => (n === 1 ? '1 event' : `${n} events`),
    none: 'No events',
    noneText: 'Nothing is planned for this day.',
    allDay: 'All day',
  },
  da: {
    locale: 'da-DK',
    prev: { month: 'Forrige måned', week: 'Forrige uge' },
    next: { month: 'Næste måned', week: 'Næste uge' },
    today: 'I dag',
    to: 'til',
    nav: 'Kalendernavigation',
    more: (n: number) => `+${n} mere`,
    moreOn: (d: string) => ` den ${d}`,
    events: (n: number) => (n === 1 ? '1 aftale' : `${n} aftaler`),
    none: 'Ingen aftaler',
    noneText: 'Der er intet planlagt denne dag.',
    allDay: 'Hele dagen',
  },
} as const

// Days are UTC dates: the string is the day, whatever the reader's zone.
const DAY = 86_400_000
const toMs = (d: string): number => {
  const [y, m, day] = d.split('-').map(Number)
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, day ?? 1)
}
const toDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10)
const addDays = (d: string, n: number): string => toDay(toMs(d) + n * DAY)
const weekday = (d: string): number => (new Date(toMs(d)).getUTCDay() + 6) % 7 // Monday is 0
const startOfWeek = (d: string): string => addDays(d, -weekday(d))
const monthShift = (d: string, n: number): string => {
  const t = new Date(toMs(d))
  const first = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n, 1)
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n + 1, 0)).getUTCDate()
  return toDay(first + (Math.min(t.getUTCDate(), last) - 1) * DAY)
}
const sameMonth = (a: string, b: string): boolean => a.slice(0, 7) === b.slice(0, 7)

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

function days(date: string, view: 'month' | 'week'): string[] {
  if (view === 'week') {
    const s = startOfWeek(date)
    return Array.from({ length: 7 }, (_, i) => addDays(s, i))
  }
  const first = `${date.slice(0, 7)}-01`
  const last = addDays(monthShift(first, 1), -1)
  const s = startOfWeek(first)
  const count = (toMs(addDays(last, 6 - weekday(last))) - toMs(s)) / DAY + 1
  return Array.from({ length: count }, (_, i) => addDays(s, i))
}

const timeOrder = (a: CalendarEvent, b: CalendarEvent): number =>
  (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title)

const EVENT =
  'flex w-full min-h-6 min-w-0 items-center gap-1 border bg-background px-1 text-start text-foreground no-underline rounded-[var(--radius-control)] text-[length:var(--text-chrome-meta)] hover:bg-accent hover:text-accent-foreground'

export function CalendarGrid(props: CalendarGridProps): ReactElement {
  const { view = 'month', date, today, events = [], maxPerDay = 3, onDate, onEvent } = props
  const lang = props.lang ?? 'en'
  const w = WORDS[lang]
  const titleId = useId()
  const dayId = useId()
  const gridRef = useRef<HTMLTableElement | null>(null)
  const moveFocus = useRef(false)

  // Focus follows the date after an arrow key, so the person keeps their place when the month or week changes under them.
  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    gridRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus()
  }, [date])

  const fmt = (o: Intl.DateTimeFormatOptions, d: string) =>
    new Intl.DateTimeFormat(w.locale, { ...o, timeZone: 'UTC' }).format(new Date(toMs(d)))
  const long = (d: string) =>
    cap(fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, d))

  const grid = days(date, view)
  const title =
    view === 'month'
      ? cap(fmt({ month: 'long', year: 'numeric' }, date))
      : `${fmt({ day: 'numeric', month: 'short' }, grid[0]!)} ${w.to} ${fmt({ day: 'numeric', month: 'short', year: 'numeric' }, grid[6]!)}`

  const on = (d: string) =>
    events
      .filter((e) => e.start <= d && d <= (e.end && e.end >= e.start ? e.end : e.start))
      .sort(timeOrder)

  const step = (n: number) => (view === 'month' ? monthShift(date, n) : addDays(date, 7 * n))

  const key = (e: KeyboardEvent<HTMLTableElement>) => {
    const to: Record<string, string> = {
      ArrowLeft: addDays(date, -1),
      ArrowRight: addDays(date, 1),
      ArrowUp: addDays(date, -7),
      ArrowDown: addDays(date, 7),
      Home: startOfWeek(date),
      End: addDays(startOfWeek(date), 6),
      PageUp: step(-1),
      PageDown: step(1),
    }
    const next = to[e.key]
    // Only the day cell itself moves the date: a key typed in an event link or the "+N more" button is its own.
    if (!next || (e.target as HTMLElement).getAttribute('role') !== 'gridcell') return
    e.preventDefault()
    moveFocus.current = true
    onDate?.(next)
  }

  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays('2024-01-01', i) // a Monday
    return { short: fmt({ weekday: 'short' }, d), long: cap(fmt({ weekday: 'long' }, d)) }
  })

  const eventEl = (ev: CalendarEvent, tab: boolean, big: boolean) => {
    const cls = `${EVENT}${big ? ' min-h-8 max-[560px]:min-h-11 py-1' : ''}`
    const body = [
      createElement(
        'span',
        { key: 't', className: 'shrink-0 tabular-nums text-muted-foreground' },
        ev.time ?? w.allDay,
      ),
      createElement('span', { key: 'n', className: 'min-w-0 truncate font-medium' }, ev.title),
    ]
    return ev.href !== undefined
      ? createElement('a', { href: ev.href, tabIndex: tab ? 0 : -1, className: cls }, body)
      : createElement(
          'button',
          { type: 'button', tabIndex: tab ? 0 : -1, className: cls, onClick: () => onEvent?.(ev) },
          body,
        )
  }

  const nav = (label: string, to: string, variant: 'outline' | 'default') =>
    createElement(Button, { variant, onClick: () => onDate?.(to) }, label)

  const selected = on(date)

  return createElement(
    'div',
    { 'data-slot': 'calendar-grid', lang, className: 'flex min-w-0 flex-col gap-4' },
    createElement(
      'div',
      { className: 'flex flex-wrap items-center justify-between gap-3' },
      createElement('h2', { id: titleId, 'aria-live': 'polite', className: 'm-0 min-w-0' }, title),
      createElement(
        'div',
        { role: 'group', 'aria-label': w.nav, className: 'flex flex-wrap items-center gap-2' },
        createElement(
          Button,
          { variant: 'outline', onClick: () => onDate?.(step(-1)) },
          createElement(
            'span',
            { 'aria-hidden': true, className: 'inline-flex' },
            createElement(Icon, { name: 'chevron-left' }),
          ),
          w.prev[view],
        ),
        nav(w.today, today, 'outline'),
        createElement(
          Button,
          { variant: 'outline', onClick: () => onDate?.(step(1)) },
          w.next[view],
          createElement(
            'span',
            { 'aria-hidden': true, className: 'inline-flex' },
            createElement(Icon, { name: 'chevron-right' }),
          ),
        ),
      ),
    ),
    createElement(
      'table',
      {
        ref: gridRef,
        role: 'grid',
        'aria-labelledby': titleId,
        'data-view': view,
        onKeyDown: key,
        className: 'w-full table-fixed border-collapse',
      },
      createElement(
        'thead',
        null,
        createElement(
          'tr',
          null,
          weekdays.map((d, i) =>
            createElement(
              'th',
              {
                key: i,
                scope: 'col',
                className:
                  'border bg-muted p-1 text-center font-semibold text-muted-foreground text-[length:var(--text-chrome-meta)]',
              },
              createElement('span', { 'aria-hidden': true }, d.short),
              createElement('span', { className: 'visually-hidden' }, d.long),
            ),
          ),
        ),
      ),
      createElement(
        'tbody',
        null,
        Array.from({ length: grid.length / 7 }, (_, r) =>
          createElement(
            'tr',
            { key: r },
            grid.slice(r * 7, r * 7 + 7).map((d) => {
              const list = on(d)
              const isToday = d === today
              const isSel = d === date
              const away = view === 'month' && !sameMonth(d, date)
              const shown = list.slice(0, maxPerDay)
              const extra = list.length - shown.length
              return createElement(
                'td',
                {
                  key: d,
                  role: 'gridcell',
                  'data-date': d,
                  'aria-selected': isSel,
                  tabIndex: isSel ? 0 : -1,
                  onClick: (e: MouseEvent<HTMLElement>) => {
                    if (!(e.target as HTMLElement).closest('a, button')) onDate?.(d)
                  },
                  className: `align-top border p-1 min-w-0 overflow-hidden cursor-pointer ${view === 'week' ? 'min-h-40' : 'min-h-28'} aria-selected:bg-muted aria-selected:outline aria-selected:outline-2 aria-selected:-outline-offset-2 aria-selected:outline-primary focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`,
                },
                createElement(
                  'div',
                  { className: 'flex min-w-0 flex-col gap-1' },
                  createElement(
                    'div',
                    { className: 'flex min-w-0 flex-wrap items-center gap-1' },
                    createElement(
                      'span',
                      {
                        'aria-hidden': true,
                        'data-today': isToday ? '' : undefined,
                        className: `inline-flex size-6 shrink-0 items-center justify-center rounded-full tabular-nums text-[length:var(--text-chrome-meta)] ${isToday ? 'bg-primary font-semibold text-primary-foreground' : away ? 'text-muted-foreground' : 'text-foreground'}`,
                      },
                      String(Number(d.slice(8))),
                    ),
                    createElement(
                      'span',
                      { className: 'visually-hidden' },
                      `${long(d)}${list.length ? `, ${w.events(list.length)}` : ''}`,
                    ),
                    isToday
                      ? createElement(
                          'span',
                          {
                            className:
                              'font-semibold text-foreground text-[length:var(--text-chrome-meta)]',
                          },
                          w.today,
                        )
                      : null,
                    list.length
                      ? createElement(
                          'span',
                          {
                            'aria-hidden': true,
                            'data-slot': 'calendar-count',
                            className:
                              'ml-auto inline-flex min-w-6 justify-center border px-1 tabular-nums rounded-[var(--radius-control)] text-[length:var(--text-chrome-meta)] min-[561px]:hidden',
                          },
                          String(list.length),
                        )
                      : null,
                  ),
                  shown.length
                    ? createElement(
                        'ul',
                        { className: 'm-0 flex list-none flex-col gap-1 p-0 max-[560px]:hidden' },
                        shown.map((ev) =>
                          createElement(
                            'li',
                            { key: ev.id, className: 'min-w-0' },
                            eventEl(ev, isSel, false),
                          ),
                        ),
                        extra > 0
                          ? createElement(
                              'li',
                              { key: 'more' },
                              createElement(
                                'button',
                                {
                                  type: 'button',
                                  tabIndex: isSel ? 0 : -1,
                                  onClick: () => onDate?.(d),
                                  className:
                                    'inline-flex min-h-6 items-center border-0 bg-transparent p-0 text-start text-muted-foreground underline underline-offset-4 hover:text-foreground text-[length:var(--text-chrome-meta)]',
                                },
                                w.more(extra),
                                createElement(
                                  'span',
                                  { className: 'visually-hidden' },
                                  w.moreOn(long(d)),
                                ),
                              ),
                            )
                          : null,
                      )
                    : null,
                ),
              )
            }),
          ),
        ),
      ),
    ),
    createElement(
      'section',
      {
        'aria-labelledby': dayId,
        'data-slot': 'calendar-day',
        className: 'flex min-w-0 flex-col gap-3',
      },
      createElement('h3', { id: dayId, className: 'm-0' }, long(date)),
      selected.length
        ? createElement(
            'ul',
            { className: 'm-0 flex list-none flex-col gap-2 p-0' },
            selected.map((ev) => createElement('li', { key: ev.id }, eventEl(ev, true, true))),
          )
        : createElement(EmptyState, { title: w.none, text: w.noneText, compact: true, level: 4 }),
    ),
  )
}
