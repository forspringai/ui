// shadcn/ui's Button (new-york-v4, MIT), vendored as source with no runtime dependency: class-variance-authority, clsx and
// Radix Slot are replaced by a lookup and the kit's own slot() (react-button.ts). The classes are Tailwind v4 strings over the
// role names theme.css and shadcn-theme.css map (bg-primary, text-muted-foreground). What the theme owns, this file leaves
// out: heights, the control radius, the type size and the focus ring (shadcn-theme.css sets them on data-slot="button" and
// data-size), so no h-9, rounded-md or ring-[3px] is written here. No JSX, as react.ts.

import { type ComponentPropsWithRef, createElement, type ReactElement, type ReactNode } from 'react'
import { slot } from '../../react-button.ts'

export type ShadcnButtonVariant =
  | 'default'
  | 'destructive'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'link'
export type ShadcnButtonSize = 'default' | 'sm' | 'lg' | 'icon'

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium no-underline transition-all outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0'

// Destructive is the family's danger look (outline and text in the danger role, D-44), not a filled red: shadcn's own
// bg-destructive text-white is a raw white label, which the kit's rules refuse.
const VARIANT: Record<ShadcnButtonVariant, string> = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/90',
  destructive: 'border border-destructive bg-transparent text-destructive hover:bg-destructive/10',
  outline: 'border bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
  ghost: 'bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground',
  link: 'text-primary underline-offset-4 hover:underline',
}

const SIZE: Record<ShadcnButtonSize, string> = {
  default: 'px-4',
  sm: 'px-3',
  lg: 'px-6',
  icon: 'px-0',
}

/** The class string for a variant and size: for a link or a router's Link that is drawn as a button. */
export function buttonVariants(
  o: {
    variant?: ShadcnButtonVariant | undefined
    size?: ShadcnButtonSize | undefined
    className?: string | undefined
  } = {},
): string {
  return [BASE, VARIANT[o.variant ?? 'default'], SIZE[o.size ?? 'default'], o.className]
    .filter(Boolean)
    .join(' ')
}

export type ButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  variant?: ShadcnButtonVariant
  size?: ShadcnButtonSize
  /** The one child element (an <a>, a router's Link) is the button, with no element of ours around it. */
  asChild?: boolean
  children?: ReactNode
  /** A data attribute of the block's own (HoldToConfirm's `data-hold`), which createElement's literal check would refuse. */
  [attribute: `data-${string}`]: string | undefined
}

/** shadcn's Button: `data-slot="button"`, `data-variant` and `data-size`, which shadcn-theme.css reads. */
export function Button(props: ButtonProps): ReactElement {
  const { variant = 'default', size = 'default', asChild, className, children, ...rest } = props
  const own = {
    ...rest,
    'data-slot': 'button',
    'data-variant': variant,
    'data-size': size,
    className: buttonVariants({ variant, size, className }),
  }
  if (asChild) return slot(children, own)
  return createElement('button', { type: 'button', ...own }, children)
}
