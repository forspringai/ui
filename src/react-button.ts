// The stateful React button (D-161): a real component with handlers, a ref and passthrough props, drawing the
// same classes and attributes as button() in html.ts (the test compares them). It is a file of its own that imports
// only React, so the browser test can load it alone. No JSX, as react.ts.

import { type ComponentPropsWithRef, createElement, type ReactElement, type ReactNode } from 'react'

export type ButtonVariant =
  | 'primary'
  | 'ghost'
  | 'secondary'
  | 'danger'
  | 'success'
  | 'warning'
  | 'critical'

type Common = {
  children?: ReactNode
  /** 'secondary' is the kit's ghost: the quiet bordered button is the only secondary look it has (css/components.css). */
  variant?: ButtonVariant
  size?: 'default' | 'small'
}

/** The classes after `button` or on a bare <button>, in button()'s order: variant, small, icon-only. */
export function buttonClasses(
  variant: ButtonVariant | undefined,
  size: 'default' | 'small' | undefined,
  iconOnly: boolean | undefined,
  className: string | undefined,
): string | undefined {
  const v = variant === 'secondary' ? 'ghost' : variant
  return (
    [v && v !== 'primary' && v, size === 'small' && 'small', iconOnly && 'icon-only', className]
      .filter(Boolean)
      .join(' ') || undefined
  )
}

/** An icon-only button has no words, so it must be given a name. */
type IconOnly = { iconOnly: true; 'aria-label': string } | { iconOnly?: false }

export type ActionButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> &
  Common &
  IconOnly & {
    /** Working: aria-busy, the kit's spinner before the children, and a press does nothing. The button stays focusable. */
    busy?: boolean
  }

/** A button with handlers (button() in @forspring/ui/html draws the same markup, D-161). `type` is 'button' unless given.
 *  `className` goes after the kit's classes, `ref` is a prop (React 19), data-* and aria-* reach the <button>. */
export function ActionButton(props: ActionButtonProps): ReactElement {
  const { children, variant, size, iconOnly, busy, className, onClick, type, ...rest } = props
  return createElement(
    'button',
    {
      ...rest,
      className: buttonClasses(variant, size, iconOnly, className),
      type: type ?? 'button',
      'aria-busy': busy ? 'true' : undefined,
      onClick: (e: Parameters<NonNullable<typeof onClick>>[0]) => {
        if (busy) return e.preventDefault()
        onClick?.(e)
      },
    },
    busy ? createElement('span', { className: 'spinner', 'aria-hidden': 'true' }) : null,
    children,
  )
}
