// BoardLanes (epic doz, batch 4): a board of lanes of cards, kanban style. A lane has a heading with its count and a list of
// cards; a card has a title (a link when it has an `href`), facts as a definition list and a status Badge with its word. Every card
// moves by keyboard: a "Move to..." select per card lists the other lanes, so nothing needs a drag. A lane scrolls inside itself
// (the list is a scroll region you can focus); an empty lane shows a compact EmptyState. Controlled: the app owns `lanes` and
// `onMove`; the block says each move in a polite status line and puts focus back on the moved card's select. No JSX, as react.ts.

import {
  createElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { EmptyState } from './empty-state.ts'
import { Badge, type ShadcnBadgeVariant } from './ui/badge.ts'
import { Label, Select } from './ui/field.ts'

export type BoardFact = { label: string; value: ReactNode }

export type BoardCard = {
  id: string
  title: string
  /** The title is a link when there is one. */
  href?: string
  facts?: BoardFact[]
  /** The status as a word, never colour alone. */
  status?: { label: string; tone?: ShadcnBadgeVariant }
}

export type BoardLane = {
  id: string
  title: string
  cards: BoardCard[]
  /** Replaces the kit's "No cards" in an empty lane. */
  emptyTitle?: string
  emptyText?: string
}

export type BoardLanesProps = {
  lang?: 'da' | 'en'
  /** The board's name for a screen reader ("Orders by stage"). */
  label: string
  lanes: BoardLane[]
  /** A card is moved to another lane by its select. The app changes `lanes`. */
  onMove: (cardId: string, toLaneId: string, fromLaneId: string) => void
  /** The heading level of the lane titles; the cards' titles are one level below. 2 by default. */
  level?: 2 | 3
}

const WORDS = {
  da: {
    moveTo: 'Flyt til...',
    move: (card: string) => `Flyt ${card} til`,
    moved: (card: string, lane: string) => `${card} er flyttet til ${lane}`,
    emptyTitle: 'Ingen kort',
    lane: (lane: string) => `Kort i ${lane}`,
  },
  en: {
    moveTo: 'Move to...',
    move: (card: string) => `Move ${card} to`,
    moved: (card: string, lane: string) => `${card} moved to ${lane}`,
    emptyTitle: 'No cards',
    lane: (lane: string) => `Cards in ${lane}`,
  },
} as const

// More below shows (as .table-wrap does at its sides): a soft shadow at the foot and the head that goes when the list is scrolled to that end.
const SCROLL_CUE = {
  background: [
    'linear-gradient(to bottom, var(--muted) 30%, transparent) top / 100% var(--space-10) no-repeat local',
    'linear-gradient(to top, var(--muted) 30%, transparent) bottom / 100% var(--space-10) no-repeat local',
    'radial-gradient(farthest-side at 50% 0, color-mix(in srgb, var(--foreground) 24%, transparent), transparent) top / 100% var(--space-3) no-repeat scroll',
    'radial-gradient(farthest-side at 50% 100%, color-mix(in srgb, var(--foreground) 24%, transparent), transparent) bottom / 100% var(--space-3) no-repeat scroll',
    'var(--muted)',
  ].join(', '),
}

export function BoardLanes(props: BoardLanesProps): ReactElement {
  const { lang = 'en', label, lanes, onMove, level = 2 } = props
  const w = WORDS[lang]
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const refocus = useRef<string | null>(null)
  const [said, setSaid] = useState('')

  // A moved card is a new element in its new lane, so focus goes back to its select once the app has redrawn the lanes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `lanes` is the trigger, the effect reads only refs
  useEffect(() => {
    const cardId = refocus.current
    if (!cardId || !root.current) return
    const el = [...root.current.querySelectorAll<HTMLElement>('[data-card-id]')].find(
      (c) => c.dataset.cardId === cardId,
    )
    el?.querySelector<HTMLSelectElement>('select')?.focus()
    refocus.current = null
  }, [lanes])

  const move = (card: BoardCard, from: BoardLane, toId: string) => {
    const to = lanes.find((l) => l.id === toId)
    if (!to) return
    refocus.current = card.id
    setSaid(w.moved(card.title, to.title))
    onMove(card.id, toId, from.id)
  }

  const cardEl = (card: BoardCard, lane: BoardLane) => {
    const selectId = `${id}-${card.id}-move`
    return createElement(
      'li',
      {
        key: card.id,
        'data-card-id': card.id,
        'data-slot': 'board-card',
        className:
          'm-0 flex min-w-0 flex-col gap-3 border bg-card p-4 rounded-[var(--radius-card)]',
      },
      createElement(
        `h${level + 1}`,
        { className: 'm-0 min-w-0 break-words' },
        card.href
          ? createElement(
              'a',
              {
                href: card.href,
                className:
                  'inline-flex min-h-6 items-center max-[560px]:min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              },
              card.title,
            )
          : card.title,
      ),
      card.status
        ? createElement(Badge, { variant: card.status.tone ?? 'secondary' }, card.status.label)
        : null,
      card.facts?.length
        ? createElement(
            'dl',
            { className: 'm-0 flex flex-col gap-1' },
            card.facts.map((f, i) =>
              createElement(
                'div',
                { key: i, className: 'flex flex-wrap gap-x-2' },
                createElement('dt', { className: 'text-muted-foreground' }, f.label),
                createElement('dd', { className: 'm-0 min-w-0 break-words' }, f.value),
              ),
            ),
          )
        : null,
      lanes.length > 1
        ? createElement(
            'div',
            { className: 'flex flex-col gap-1' },
            createElement(
              Label,
              { htmlFor: selectId, className: 'visually-hidden' },
              w.move(card.title),
            ),
            createElement(
              Select,
              {
                id: selectId,
                value: '',
                onChange: (e: { target: { value: string } }) => {
                  if (e.target.value) move(card, lane, e.target.value)
                },
              },
              createElement('option', { value: '' }, w.moveTo),
              lanes
                .filter((l) => l.id !== lane.id)
                .map((l) => createElement('option', { key: l.id, value: l.id }, l.title)),
            ),
          )
        : null,
    )
  }

  const laneEl = (lane: BoardLane) => {
    const headId = `${id}-${lane.id}-title`
    return createElement(
      'section',
      {
        key: lane.id,
        'aria-labelledby': headId,
        'data-slot': 'board-lane',
        className:
          'flex min-w-0 flex-1 flex-col gap-3 bg-muted p-3 rounded-[var(--radius-card)] min-[561px]:min-w-[16rem]',
      },
      createElement(
        `h${level}`,
        { id: headId, className: 'm-0 flex flex-wrap items-center gap-2' },
        lane.title,
        createElement(Badge, { variant: 'outline' }, String(lane.cards.length)),
      ),
      lane.cards.length === 0
        ? createElement(EmptyState, {
            title: lane.emptyTitle ?? w.emptyTitle,
            ...(lane.emptyText ? { text: lane.emptyText } : {}),
            compact: true,
            level: (level + 1) as 3 | 4,
          })
        : createElement(
            'ul',
            {
              tabIndex: 0,
              'aria-label': w.lane(lane.title),
              style: SCROLL_CUE,
              'data-slot': 'board-lane-cards',
              className:
                'm-0 flex max-h-[32rem] list-none flex-col gap-3 overflow-y-auto p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            },
            lane.cards.map((c) => cardEl(c, lane)),
          ),
    )
  }

  return createElement(
    'div',
    {
      'data-block': 'board-lanes',
      'data-forspring-ui': '',
      className: 'flex min-w-0 flex-col gap-3',
    },
    createElement(
      'div',
      {
        ref: root,
        role: 'group',
        'aria-label': label,
        className: 'flex items-stretch gap-4 max-[560px]:flex-col min-[561px]:overflow-x-auto',
      },
      lanes.map(laneEl),
    ),
    createElement(
      'p',
      { role: 'status', 'aria-live': 'polite', className: 'visually-hidden' },
      said,
    ),
  )
}
