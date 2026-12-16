// RefusedState (epic doz, batch 3): what an app shows in place of an action or a page that was refused (a permission, a plan, a
// missing role, an off switch). The words are the kit's own (src/refusals.ts, hub D-99): the title, the text and the fix of the
// reason, in Danish or English, so an app never rewords a refusal; props can override title and text. It is the kit's `.notice`
// (warning tone) with an icon, so a refusal is never colour alone. The way forward is a Button link. It is a status; it is an
// alert only when it replaces a result the person asked for (`assertive`). No JSX.

import { createElement, type ReactElement, type ReactNode } from 'react'
import { Icon } from '../react.ts'
import { REFUSALS, type Refusal } from '../refusals.ts'
import { Button } from './ui/button.ts'

export type RefusedStateProps = {
  /** The refusal code of src/refusals.ts (role_too_low, product_off, ...). */
  reason: Refusal
  /** The language of the kit's words. */
  lang: 'da' | 'en'
  /** Replace the kit's heading / explanation / way-forward sentence for this reason. */
  title?: string
  text?: string
  fix?: string
  /** The way forward: a link drawn as a button. */
  action?: { label: string; href: string }
  /** role="alert" when this replaces a result the person asked for; role="status" otherwise. */
  assertive?: boolean
  /** Replaces the default icon (a triangle). Decoration: the words carry the meaning. */
  icon?: ReactNode
}

export function RefusedState(props: RefusedStateProps): ReactElement {
  const { reason, lang, action, assertive = false } = props
  const words = REFUSALS[reason][lang]
  const title = props.title ?? words.title
  const text = props.text ?? words.text
  const fix = props.fix ?? words.fix
  return createElement(
    'div',
    {
      className: 'notice warning',
      role: assertive ? 'alert' : 'status',
      'data-slot': 'refused-state',
      'data-reason': reason,
      // The kit's words are in `lang`: the block marks them, so a page in the other language still reads right.
      lang,
    },
    props.icon
      ? createElement('span', { className: 'icon', 'aria-hidden': true }, props.icon)
      : createElement(Icon, { name: 'alert-triangle' }),
    createElement(
      'div',
      { className: 'notice-body' },
      createElement('div', { className: 'notice-title' }, title),
      createElement('p', null, text),
      fix ? createElement('p', null, fix) : null,
    ),
    action
      ? createElement(
          Button,
          { asChild: true, variant: 'outline', className: 'max-[560px]:w-full' },
          createElement('a', { href: action.href }, action.label),
        )
      : null,
  )
}
