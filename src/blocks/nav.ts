// NavTabs, SideNav and NavBar (epic doz, batch 3): the in-app navigation of an AppSpring app, drawn inside AppShell's main (the
// shell's own bar keeps the product and org switchers; nothing here repeats it). One family, one item type. Every item is a real
// <a href>, so the nav works server-rendered with no client router; the current one carries aria-current="page" and is drawn by
// shape (an underline, a left bar, a filled pill) and weight as well as colour. A disabled item is a span with aria-disabled, never
// a dead link. Tailwind v4 classes over the roles, phone line at 560/561 as the other blocks; 44 px targets at <=560 px. No JSX.

import { createElement, Fragment, type ReactElement, type ReactNode, useId } from 'react'
import { Badge } from './ui/badge.ts'

export type NavItem = {
  label: string
  href: string
  /** The page the person is on: aria-current="page". */
  current?: boolean
  /** A count shown in a badge after the label (the caller formatted nothing: it is a number). */
  count?: number
  /** Not available now: drawn muted, announced as disabled, not a link. */
  disabled?: boolean
  /** An optional icon before the label (an <Icon /> or an svg). It is decoration: the label names the link. */
  icon?: ReactNode
}

export type NavGroup = {
  /** The group's visible heading; it names the group for assistive tech. */
  label?: string
  items: NavItem[]
}

const TARGET = 'min-h-8 max-[560px]:min-h-11'
const CURRENT = 'aria-[current=page]:text-foreground aria-[current=page]:font-semibold'

const LINK = {
  tabs: `relative inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 ${TARGET} whitespace-nowrap no-underline text-muted-foreground hover:text-foreground aria-[current=page]:border-primary ${CURRENT}`,
  side: `flex w-full items-center gap-2 border border-transparent px-3 ${TARGET} no-underline rounded-[var(--radius-control)] text-muted-foreground hover:bg-accent hover:text-accent-foreground aria-[current=page]:border-primary aria-[current=page]:bg-muted ${CURRENT}`,
  bar: `inline-flex shrink-0 items-center gap-2 px-3 ${TARGET} whitespace-nowrap no-underline rounded-[var(--radius-control)] text-muted-foreground hover:bg-accent hover:text-accent-foreground aria-[current=page]:bg-muted ${CURRENT}`,
} as const

const LIST = 'm-0 flex list-none gap-1'

function inside(item: NavItem, key: number): ReactNode[] {
  return [
    item.icon
      ? createElement(
          'span',
          { key: `i${key}`, 'aria-hidden': true, className: 'inline-flex shrink-0' },
          item.icon,
        )
      : null,
    createElement('span', { key: `l${key}` }, item.label),
    item.count !== undefined
      ? createElement(
          Badge,
          { key: `c${key}`, variant: 'secondary', className: 'ml-auto' },
          String(item.count),
        )
      : null,
  ]
}

function entry(kind: keyof typeof LINK, item: NavItem, i: number): ReactElement {
  if (item.disabled) {
    return createElement(
      'li',
      { key: i },
      createElement(
        'span',
        {
          'aria-disabled': true,
          className: `${LINK[kind]
            .split(' ')
            .filter((c) => !/hover:|aria-\[|no-underline/.test(c))
            .join(' ')} cursor-not-allowed opacity-50 text-muted-foreground`,
        },
        inside(item, i),
      ),
    )
  }
  return createElement(
    'li',
    { key: i },
    createElement(
      'a',
      { href: item.href, 'aria-current': item.current ? 'page' : undefined, className: LINK[kind] },
      inside(item, i),
    ),
  )
}

export type NavTabsProps = {
  /** The nav's accessible name ("Settings sections"). */
  label: string
  items: NavItem[]
}

/** A row of route links with the current one underlined. Scrolls sideways on a phone; its padding keeps the focus ring whole. */
export function NavTabs(props: NavTabsProps): ReactElement {
  const { label, items } = props
  return createElement(
    'nav',
    { 'aria-label': label, 'data-slot': 'nav-tabs', 'data-forspring-ui': '', className: 'min-w-0' },
    createElement(
      'ul',
      { className: `${LIST} flex-nowrap overflow-x-auto p-1` },
      items.map((it, i) => entry('tabs', it, i)),
    ),
  )
}

export type NavBarProps = {
  label: string
  items: NavItem[]
  /** The right-hand end: a few buttons or a search. Below it on a phone. */
  actions?: ReactNode
}

/** The app's secondary horizontal bar of links, with an optional actions slot at the right. */
export function NavBar(props: NavBarProps): ReactElement {
  const { label, items, actions } = props
  return createElement(
    'nav',
    {
      'aria-label': label,
      'data-slot': 'nav-bar',
      'data-forspring-ui': '',
      className: 'flex min-w-0 flex-wrap items-center justify-between gap-3 border-b pb-2',
    },
    createElement(
      'ul',
      { className: `${LIST} min-w-0 flex-wrap items-center p-0` },
      items.map((it, i) => entry('bar', it, i)),
    ),
    actions
      ? createElement(
          'div',
          {
            'data-slot': 'nav-bar-actions',
            className: 'flex shrink-0 flex-wrap items-center gap-2 max-[560px]:w-full',
          },
          actions,
        )
      : null,
  )
}

export type SideNavProps = {
  label: string
  /** The words of the disclosure button a phone shows instead of the list ("Menu"). */
  menuLabel: string
  /** Links before the groups, with no heading. */
  items?: NavItem[]
  groups?: NavGroup[]
}

function Group(props: { group: NavGroup }): ReactElement {
  const id = useId()
  const { group } = props
  return createElement(
    'div',
    {
      role: group.label ? 'group' : undefined,
      'aria-labelledby': group.label ? id : undefined,
      className: 'flex flex-col gap-1',
    },
    group.label
      ? createElement(
          'p',
          {
            id,
            className:
              'm-0 px-3 font-semibold text-muted-foreground text-[length:var(--text-chrome-meta)]',
          },
          group.label,
        )
      : null,
    createElement(
      'ul',
      { className: `${LIST} flex-col p-0` },
      group.items.map((it, i) => entry('side', it, i)),
    ),
  )
}

/**
 * Vertical nav with optional groups. At 561 px and wider the list is always shown; on a phone it folds under a disclosure
 * button (native details/summary, no script), closed until opened. The wide layout shows the closed details' content with
 * `::details-content`, so a browser without it keeps the list folded: the button then works on every width.
 */
export function SideNav(props: SideNavProps): ReactElement {
  const { label, menuLabel, items = [], groups = [] } = props
  const all: NavGroup[] = [...(items.length ? [{ items }] : []), ...groups]
  return createElement(
    'nav',
    { 'aria-label': label, 'data-slot': 'side-nav', 'data-forspring-ui': '', className: 'min-w-0' },
    createElement(
      'details',
      { className: 'block min-[561px]:[&::details-content]:[content-visibility:visible]' },
      createElement(
        'summary',
        {
          className:
            'flex min-h-11 cursor-pointer list-none items-center gap-2 border bg-background px-4 font-medium text-foreground rounded-[var(--radius-control)] min-[561px]:hidden [&::-webkit-details-marker]:hidden',
        },
        createElement('span', null, menuLabel),
        createElement('span', { 'aria-hidden': true, className: 'ml-auto' }, '▾'),
      ),
      createElement(
        'div',
        { className: 'flex flex-col gap-4 pt-2 min-[561px]:pt-0' },
        all.map((g, i) => createElement(Fragment, { key: i }, createElement(Group, { group: g }))),
      ),
    ),
  )
}
