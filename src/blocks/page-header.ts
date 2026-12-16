// PageHeader (epic doz, BLOCK 2): the top of a page inside AppShell's main. One h1, an optional lede, the kit's `.back` link, a
// status badge and a primary and secondary actions row, in shadcn's Button and Badge on the family's geometry. The layout is
// Tailwind v4 classes (a flex row from 561 px, the kit's phone breakpoint is 560); under it the actions stack, each full width
// and 44 px (shadcn-theme.css gives every data-slot="button" the touch height there). No JSX, as react.ts.

import { createElement, type ReactElement, type ReactNode } from 'react'
import { Badge, type ShadcnBadgeVariant } from './ui/badge.ts'
import { Button, type ButtonProps } from './ui/button.ts'

/** One action: shadcn's Button props, plus `href` to draw a link (an <a> given the button's classes) instead of a <button>. */
export type PageHeaderAction = Omit<ButtonProps, 'asChild' | 'children'> & {
  label: ReactNode
  href?: string
}

export type PageHeaderStatus = {
  /** The word. A status is never colour alone. */
  label: string
  tone?: ShadcnBadgeVariant
}

export type PageHeaderProps = {
  /** The page's one h1. */
  title: string
  lede?: ReactNode
  /** The way up: the kit's `.back` link. */
  back?: { label: string; href: string }
  /** The one main action; drawn first, as the kit's .actions does. */
  primary?: PageHeaderAction
  secondary?: PageHeaderAction[]
  status?: PageHeaderStatus
}

function action(a: PageHeaderAction, fallback: ButtonProps['variant'], i: number): ReactElement {
  const { label, href, variant = fallback, ...rest } = a
  const mobile = 'max-[560px]:w-full'
  const className = [mobile, rest.className].filter(Boolean).join(' ')
  if (href !== undefined) {
    return createElement(
      Button,
      { ...rest, variant, className, asChild: true, key: i },
      createElement('a', { href }, label),
    )
  }
  return createElement(Button, { ...rest, variant, className, key: i }, label)
}

export function PageHeader(props: PageHeaderProps): ReactElement {
  const { title, lede, back, primary, secondary = [], status } = props
  const actions = [
    ...(primary ? [action(primary, 'default', 0)] : []),
    ...secondary.map((a, i) => action(a, 'outline', i + 1)),
  ]
  const title_ = createElement(
    'div',
    { className: 'min-w-0 flex-1' },
    createElement(
      'div',
      { className: 'flex flex-wrap items-center gap-3' },
      createElement('h1', null, title),
      status ? createElement(Badge, { variant: status.tone ?? 'secondary' }, status.label) : null,
    ),
    lede ? createElement('p', { className: 'lede mt-2' }, lede) : null,
  )
  const row = createElement(
    'div',
    {
      className:
        'flex flex-col gap-4 min-[561px]:flex-row min-[561px]:items-start min-[561px]:justify-between',
    },
    title_,
    actions.length > 0
      ? createElement(
          'div',
          {
            'data-slot': 'page-header-actions',
            className:
              'flex shrink-0 flex-wrap items-center gap-2 max-[560px]:flex-col max-[560px]:items-stretch',
          },
          actions,
        )
      : null,
  )
  return createElement(
    'header',
    {
      'data-slot': 'page-header',
      // ui's own markup (h1, .back, .lede): an island keeps the kit's rules on it inside a [data-kit] app (D-112).
      'data-forspring-ui': '',
    },
    back
      ? createElement(
          'a',
          { className: 'back block w-fit', href: back.href },
          '\u2039 ',
          back.label,
        )
      : null,
    row,
  )
}
