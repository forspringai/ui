// RecordView (epic doz, batch 4): the body of one record's page. The facts of the record as a definition list (the label is the
// dt, the value is drawn by TypedValue by its kind; a withheld fact shows a word and a lock and never the value), then sections
// (a heading and content of the caller's), optional tabs and a row of the record's offers (ActionButton: legal, refused, hidden,
// as the kernel's sdk-shape-1 offers say). Props only, no fetching. The tabs are NavTabs' real links, or, when `onTab` is given,
// buttons the app controls (`tab` is the current one) that show the sections marked for that tab. No JSX, as react.ts.

import { createElement, Fragment, type ReactElement, type ReactNode, useId } from 'react'
import { ActionButton, type ActionButtonProps } from './action-button.ts'
import { type NavItem, NavTabs } from './nav.ts'
import { TypedValue, type TypedValueKind } from './typed-value.ts'
import { Badge } from './ui/badge.ts'

export type RecordViewLang = 'da' | 'en'

export type RecordFact = {
  label: string
  /** The kind and value (`{ kind: 'money', value: {...} }`, `{ kind: 'withheld' }`): TypedValue draws it. */
  value: TypedValueKind
}

export type RecordSection = {
  heading: string
  /** Facts shown as a list under the heading, before the content. */
  facts?: RecordFact[]
  content?: ReactNode
  /** Controlled tabs only: the section shows when this tab is the current one. No tab: it always shows. */
  tab?: string
}

export type RecordOffer = Pick<
  ActionButtonProps,
  'label' | 'offer' | 'reason' | 'onDry' | 'onCommit' | 'variant' | 'commitLabel' | 'cancelLabel'
>

export type RecordTabsLinks = { label: string; items: NavItem[] }
export type RecordTabsControlled = {
  label: string
  items: { id: string; label: string; count?: number }[]
  tab: string
  onTab: (id: string) => void
}

export type RecordViewProps = {
  lang?: RecordViewLang
  /** The record's main facts, in a card of their own. */
  facts?: RecordFact[]
  /** The facts card's heading; "Details" / "Detaljer" when left out. */
  factsHeading?: string
  sections?: RecordSection[]
  tabs?: RecordTabsLinks | RecordTabsControlled
  offers?: RecordOffer[]
  /** The sections' heading level; 2 by default. Pick the one that fits the page's outline (the page's h1 is PageHeader's). */
  level?: 2 | 3
}

const WORDS = {
  en: { details: 'Details', actions: 'Actions' },
  da: { details: 'Detaljer', actions: 'Handlinger' },
} as const

const CARD = 'flex min-w-0 flex-col gap-4 border bg-card p-4 rounded-[var(--radius-card)]'

function Facts(props: { facts: RecordFact[]; lang: RecordViewLang }): ReactElement {
  return createElement(
    'dl',
    {
      'data-slot': 'record-facts',
      className:
        'm-0 grid grid-cols-1 gap-x-6 gap-y-4 min-[561px]:grid-cols-2 [&_[data-slot=typed-value]]:text-start',
    },
    props.facts.map((f, i) =>
      createElement(
        'div',
        { key: i, className: 'flex min-w-0 flex-col gap-1' },
        createElement(
          'dt',
          { className: 'font-medium text-muted-foreground text-[length:var(--text-chrome-meta)]' },
          f.label,
        ),
        createElement(
          'dd',
          { className: 'm-0 min-w-0 text-foreground' },
          createElement(TypedValue, { ...f.value, lang: props.lang }),
        ),
      ),
    ),
  )
}

const TAB =
  'relative inline-flex shrink-0 items-center gap-2 border-0 border-b-2 border-transparent bg-transparent px-3 min-h-8 max-[560px]:min-h-11 whitespace-nowrap font-medium text-muted-foreground hover:text-foreground aria-[current=true]:border-primary aria-[current=true]:text-foreground aria-[current=true]:font-semibold'

function ControlledTabs(props: { tabs: RecordTabsControlled }): ReactElement {
  const { tabs } = props
  return createElement(
    'nav',
    { 'aria-label': tabs.label, 'data-slot': 'record-tabs', className: 'min-w-0' },
    createElement(
      'ul',
      { className: 'm-0 flex list-none flex-nowrap gap-2 overflow-x-auto p-1' },
      tabs.items.map((t) =>
        createElement(
          'li',
          { key: t.id },
          createElement(
            'button',
            {
              type: 'button',
              'aria-current': t.id === tabs.tab ? 'true' : undefined,
              className: TAB,
              onClick: () => tabs.onTab(t.id),
            },
            createElement('span', null, t.label),
            t.count !== undefined
              ? createElement(Badge, { variant: 'secondary' }, String(t.count))
              : null,
          ),
        ),
      ),
    ),
  )
}

function Section(props: {
  section: RecordSection
  level: 2 | 3
  lang: RecordViewLang
}): ReactElement {
  const id = useId()
  const { section, level, lang } = props
  return createElement(
    'section',
    { 'aria-labelledby': id, 'data-slot': 'record-section', className: CARD },
    createElement(`h${level}`, { id, className: 'm-0' }, section.heading),
    section.facts?.length ? createElement(Facts, { facts: section.facts, lang }) : null,
    section.content ?? null,
  )
}

export function RecordView(props: RecordViewProps): ReactElement {
  const { facts = [], sections = [], tabs, offers = [], level = 2 } = props
  const lang = props.lang ?? 'en'
  const w = WORDS[lang]
  const factsId = useId()
  const controlled = tabs && 'onTab' in tabs ? tabs : null
  const shown = sections.filter(
    (s) => !controlled || s.tab === undefined || s.tab === controlled.tab,
  )
  const offered = offers.filter((o) => o.offer !== 'hidden')
  return createElement(
    'div',
    { 'data-slot': 'record-view', lang, className: 'flex min-w-0 flex-col gap-4' },
    offered.length
      ? createElement(
          'div',
          {
            role: 'group',
            'aria-label': w.actions,
            'data-slot': 'record-offers',
            className:
              'flex flex-wrap items-start gap-2 max-[560px]:flex-col max-[560px]:items-stretch',
          },
          offered.map((o, i) => createElement(ActionButton, { key: i, lang, ...o })),
        )
      : null,
    tabs
      ? controlled
        ? createElement(ControlledTabs, { tabs: controlled })
        : createElement(NavTabs, { label: tabs.label, items: (tabs as RecordTabsLinks).items })
      : null,
    facts.length
      ? createElement(
          'section',
          { 'aria-labelledby': factsId, 'data-slot': 'record-section', className: CARD },
          createElement(
            `h${level}`,
            { id: factsId, className: 'm-0' },
            props.factsHeading ?? w.details,
          ),
          createElement(Facts, { facts, lang }),
        )
      : null,
    shown.map((s, i) =>
      createElement(Fragment, { key: i }, createElement(Section, { section: s, level, lang })),
    ),
  )
}
