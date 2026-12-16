// shadcn/ui's Label, Input, Textarea, a native Select and Checkbox (new-york-v4, MIT), vendored as source with no runtime
// dependency (no @radix-ui, class-variance-authority or clsx). The classes are Tailwind v4 strings over the role names theme.css
// maps. What shadcn-theme.css owns is left out: heights, the control radius, the type size and the focus ring come from the
// data-slot attributes (input, textarea, select-trigger, label), so no h-9, rounded-md or ring-[3px] is written here. The select
// is the platform's own <select>, drawn with the slot of shadcn's Select trigger so it takes the same box; its chevron is the
// kit's icon. A field is invalid by `aria-invalid`, and says so in words next to it (FormField), never by colour alone.
// No JSX, as react.ts.

import { type ComponentPropsWithRef, createElement, type ReactElement } from 'react'
import { Icon } from '../../react.ts'

const FIELD =
  'w-full min-w-0 border border-input bg-card px-3 py-3 text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive'

const join = (...names: (string | undefined | false)[]) => names.filter(Boolean).join(' ')

export type LabelProps = ComponentPropsWithRef<'label'>

export function Label(props: LabelProps): ReactElement {
  const { className, ...rest } = props
  return createElement('label', {
    ...rest,
    'data-slot': 'label',
    className: join('block font-medium text-foreground', className),
  })
}

export type InputProps = ComponentPropsWithRef<'input'>

export function Input(props: InputProps): ReactElement {
  const { className, type = 'text', ...rest } = props
  return createElement('input', {
    type,
    ...rest,
    'data-slot': 'input',
    className: join(FIELD, className),
  })
}

export type TextareaProps = ComponentPropsWithRef<'textarea'>

export function Textarea(props: TextareaProps): ReactElement {
  const { className, ...rest } = props
  return createElement('textarea', {
    ...rest,
    'data-slot': 'textarea',
    className: join(FIELD, 'min-h-32 resize-y', className),
  })
}

export type SelectProps = ComponentPropsWithRef<'select'>

/** The native select. Its chevron is drawn over the right edge and takes no click. */
export function Select(props: SelectProps): ReactElement {
  const { className, children, ...rest } = props
  return createElement(
    'div',
    { className: 'relative', 'data-slot': 'select' },
    createElement(
      'select',
      {
        ...rest,
        'data-slot': 'select-trigger',
        className: join(FIELD, 'appearance-none pe-10', className),
      },
      children,
    ),
    createElement(
      'span',
      {
        'aria-hidden': 'true',
        className:
          'pointer-events-none absolute end-3 top-1/2 inline-flex -translate-y-1/2 text-muted-foreground',
      },
      createElement(Icon, { name: 'chevron-down' }),
    ),
  )
}

export type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type'>

/** The platform's checkbox at 20 px with the product accent; the label beside it (FormField) is the 44 px target. */
export function Checkbox(props: CheckboxProps): ReactElement {
  const { className, ...rest } = props
  return createElement('input', {
    ...rest,
    type: 'checkbox',
    'data-slot': 'checkbox',
    className: join(
      'size-5 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
      className,
    ),
  })
}
