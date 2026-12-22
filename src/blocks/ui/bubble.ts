// shadcn/ui's Bubble (new-york-v4, MIT; the chat parts of June 2026), vendored as source with no runtime dependency:
// class-variance-authority, `cn` and Radix Slot are replaced by a lookup, a join and the kit's slot() (react-button.ts). Bubble is
// the message surface and carries the variant; BubbleContent is the box the variant paints (shadcn's `*:data-[slot=bubble-content]`
// classes). What the theme owns is left out: text-sm and leading-relaxed (the type ladder), and rounded-xl is the card radius
// (`--radius-card`). Not vendored: the `tinted` variant (a colour computed with oklch(from ...), which no role names) and
// BubbleReactions (no block draws reactions yet). No JSX, as react.ts.

import { type ComponentPropsWithRef, createElement, type ReactElement, type ReactNode } from 'react'
import { slot } from '../../react-button.ts'

const join = (...names: (string | undefined | false)[]) => names.filter(Boolean).join(' ')

export type BubbleVariant = 'default' | 'secondary' | 'muted' | 'outline' | 'ghost' | 'destructive'

const BASE =
  'group/bubble relative flex w-fit max-w-[80%] min-w-0 flex-col gap-1 data-[align=end]:self-end data-[variant=ghost]:max-w-full'

const VARIANT: Record<BubbleVariant, string> = {
  default:
    '*:data-[slot=bubble-content]:bg-primary *:data-[slot=bubble-content]:text-primary-foreground',
  secondary:
    '*:data-[slot=bubble-content]:bg-secondary *:data-[slot=bubble-content]:text-secondary-foreground',
  muted: '*:data-[slot=bubble-content]:bg-muted',
  outline: '*:data-[slot=bubble-content]:border-border *:data-[slot=bubble-content]:bg-background',
  ghost:
    'border-none *:data-[slot=bubble-content]:rounded-none *:data-[slot=bubble-content]:bg-transparent *:data-[slot=bubble-content]:p-0',
  destructive:
    '*:data-[slot=bubble-content]:bg-destructive/10 *:data-[slot=bubble-content]:text-destructive',
}

export type BubbleGroupProps = ComponentPropsWithRef<'div'>

/** Bubbles of one turn, stacked 8 px apart. */
export function BubbleGroup(props: BubbleGroupProps): ReactElement {
  const { className, ...rest } = props
  return createElement('div', {
    ...rest,
    'data-slot': 'bubble-group',
    className: join('flex min-w-0 flex-col gap-2', className),
  })
}

export type BubbleProps = ComponentPropsWithRef<'div'> & {
  variant?: BubbleVariant
  align?: 'start' | 'end'
}

/** The message surface: at most 80 % of the row (a ghost bubble takes the whole row), at the end when `align="end"`. */
export function Bubble(props: BubbleProps): ReactElement {
  const { variant = 'default', align = 'start', className, ...rest } = props
  return createElement('div', {
    ...rest,
    'data-slot': 'bubble',
    'data-variant': variant,
    'data-align': align,
    className: join(BASE, VARIANT[variant], className),
  })
}

export type BubbleContentProps = ComponentPropsWithRef<'div'> & {
  /** The one child element (a button, a link) is the box, with no element of ours around it. */
  asChild?: boolean
  children?: ReactNode
}

/** The painted box: the text, 12 px in and 8 px down, wrapping a long word. */
export function BubbleContent(props: BubbleContentProps): ReactElement {
  const { asChild, className, children, ...rest } = props
  const own = {
    ...rest,
    'data-slot': 'bubble-content',
    className: join(
      'w-fit max-w-full min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-transparent px-3 py-2 break-words group-data-[align=end]/bubble:self-end',
      className,
    ),
  }
  if (asChild) return slot(children, own)
  return createElement('div', own, children)
}
