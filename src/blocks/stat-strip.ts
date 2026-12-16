// StatStrip (epic doz, batch 3): a row of two to six headline numbers. The value is a string the caller formatted (the block never
// formats a number or a date). A definition list (dt label, dd value) so assistive tech reads label then value; a delta says its
// direction in words as well as shape and colour (an arrow glyph plus a visually hidden word, in `lang`, English unless told).
// One column on a phone, two from 561 px, all in one row from 961 px. No JSX.

import { type CSSProperties, createElement, type ReactElement } from 'react'
import { Badge, type ShadcnBadgeVariant } from './ui/badge.ts'

export type StatDelta = { text: string; tone: 'up' | 'down' | 'flat' }

export type Stat = {
  label: string
  /** Already formatted by the caller ("1.248", "42 %", "3,4 mio. kr."). */
  value: string
  hint?: string
  delta?: StatDelta
  /** A status word beside the label (a badge); never colour alone. */
  status?: { label: string; tone?: ShadcnBadgeVariant }
}

export type StatStripProps = {
  /** 2 to 6 stats. */
  stats: Stat[]
  /** Language of the three hidden direction words. */
  lang?: 'da' | 'en'
}

const WORDS = {
  da: { up: 'Op', down: 'Ned', flat: 'Uændret' },
  en: { up: 'Up', down: 'Down', flat: 'Unchanged' },
} as const

const ARROW = { up: '↑', down: '↓', flat: '→' } as const

export function StatStrip(props: StatStripProps): ReactElement {
  const { stats, lang = 'en' } = props
  const n = Math.min(Math.max(stats.length, 1), 6)
  return createElement(
    'dl',
    {
      'data-slot': 'stat-strip',
      'data-forspring-ui': '',
      style: { '--stat-columns': n } as CSSProperties,
      className:
        'm-0 grid grid-cols-1 gap-3 min-[561px]:grid-cols-2 min-[961px]:grid-cols-[repeat(var(--stat-columns),minmax(0,1fr))]',
    },
    stats.slice(0, 6).map((s, i) =>
      createElement(
        'div',
        {
          key: i,
          'data-slot': 'stat',
          className: 'flex min-w-0 flex-col gap-1 border bg-card p-4 rounded-[var(--radius-card)]',
        },
        createElement(
          'dt',
          { className: 'flex flex-wrap items-center gap-2 text-muted-foreground' },
          createElement('span', null, s.label),
          s.status
            ? createElement(Badge, { variant: s.status.tone ?? 'secondary' }, s.status.label)
            : null,
        ),
        createElement(
          'dd',
          {
            className:
              'm-0 font-semibold tabular-nums text-foreground text-[length:var(--text-content-h2)]',
          },
          s.value,
        ),
        s.delta
          ? createElement(
              'dd',
              {
                className: 'm-0 inline-flex items-center gap-1 text-foreground',
                'data-tone': s.delta.tone,
              },
              createElement('span', { 'aria-hidden': true }, ARROW[s.delta.tone]),
              createElement(
                'span',
                { className: 'visually-hidden' },
                `${WORDS[lang][s.delta.tone]}: `,
              ),
              createElement('span', null, s.delta.text),
            )
          : null,
        s.hint ? createElement('dd', { className: 'm-0 text-muted-foreground' }, s.hint) : null,
      ),
    ),
  )
}
