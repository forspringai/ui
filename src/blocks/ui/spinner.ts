// A button's pending label: a spinner and the working words, stacked over the idle words in one grid cell, so the button is as wide
// in both states and nothing around it moves when it starts to work. The spinner is the kit's `.spinner` (components.css); the
// idle words stay in the layout (invisible) while it works, so the button never gets narrower either.

import { createElement, type ReactElement, type ReactNode } from 'react'

export function pendingLabel(idle: ReactNode, working: string, pending: boolean): ReactElement {
  return createElement(
    'span',
    { className: 'inline-grid items-center justify-items-center' },
    createElement(
      'span',
      {
        className: pending ? 'invisible [grid-area:1/1]' : '[grid-area:1/1]',
        'aria-hidden': pending,
      },
      idle,
    ),
    createElement(
      'span',
      {
        className: pending
          ? 'inline-flex items-center gap-2 whitespace-nowrap [grid-area:1/1]'
          : 'invisible inline-flex items-center gap-2 whitespace-nowrap [grid-area:1/1]',
        'aria-hidden': !pending,
      },
      createElement('span', { className: 'spinner', 'aria-hidden': 'true' }),
      working,
    ),
  )
}
