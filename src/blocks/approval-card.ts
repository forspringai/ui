// ApprovalCard (epic doz, batch 3): a pending change that waits for a person's yes or no (an AI employee or a process asks to
// do something). It draws the title, what will change (a dl of facts), who asked, the status as a Badge with its word (never
// colour alone) and the two answers. The answers work two ways: a server form (`<form method="post">`, two submit buttons
// that carry `name`/`value`, so it works with no JS) or, when `onApprove`/`onDecline` are given, plain buttons with handlers.
// Once the status is not pending the buttons are gone and one line says who decided and when. No JSX, as react.ts.

import { createElement, type ReactElement, type ReactNode, useId, useState } from 'react'
import { Badge, type ShadcnBadgeVariant } from './ui/badge.ts'
import { Button } from './ui/button.ts'

export type ApprovalStatus = 'pending' | 'approved' | 'declined' | 'expired'

/** One answer. In a server form `action` is the form action this button posts to, `name` and `value` ride with it. */
export type ApprovalAnswer = {
  label: string
  action?: string
  name?: string
  value?: string
}

export type ApprovalFact = { label: string; value: ReactNode }

export type ApprovalCardProps = {
  lang?: 'da' | 'en'
  title: string
  summary?: ReactNode
  /** Who or what asked ("Order assistant"). */
  requestedBy: string
  /** When, formatted by the caller. */
  requestedAt?: string
  /** What will change. */
  facts?: ApprovalFact[]
  status: ApprovalStatus
  approve: ApprovalAnswer
  decline: ApprovalAnswer
  /** Handlers: when either is given the answers are buttons with onClick, not a form. */
  onApprove?: () => void
  onDecline?: (reason?: string) => void
  /** Asks for a reason with a decline; this is the field's label. The field posts as `declineReasonName` (default `reason`). */
  declineReasonLabel?: string
  declineReasonName?: string
  /** Who decided and when, shown on a decided card. */
  decidedBy?: string
  decidedAt?: string
  /** The answer is being sent: the buttons are disabled and the card is aria-busy. */
  pending?: boolean
}

const WORDS = {
  da: {
    pending: 'Afventer',
    approved: 'Godkendt',
    declined: 'Afvist',
    expired: 'Udløbet',
    by: 'Anmodet af',
    approvedBy: 'Godkendt af',
    declinedBy: 'Afvist af',
    expiredAt: 'Udløbet',
    at: 'kl.',
  },
  en: {
    pending: 'Waiting',
    approved: 'Approved',
    declined: 'Declined',
    expired: 'Expired',
    by: 'Requested by',
    approvedBy: 'Approved by',
    declinedBy: 'Declined by',
    expiredAt: 'Expired',
    at: 'at',
  },
} as const

const TONE: Record<ApprovalStatus, ShadcnBadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  declined: 'destructive',
  expired: 'secondary',
}

export function ApprovalCard(props: ApprovalCardProps): ReactElement {
  const {
    lang = 'en',
    title,
    summary,
    requestedBy,
    requestedAt,
    facts = [],
    status,
    approve,
    decline,
    onApprove,
    onDecline,
    declineReasonLabel,
    declineReasonName = 'reason',
    decidedBy,
    decidedAt,
    pending,
  } = props
  const w = WORDS[lang]
  const id = useId()
  const [reason, setReason] = useState('')
  const handlers = onApprove !== undefined || onDecline !== undefined

  const asked = [`${w.by} ${requestedBy}`, requestedAt].filter(Boolean).join(' · ')
  const outcome =
    status === 'approved'
      ? w.approvedBy
      : status === 'declined'
        ? w.declinedBy
        : status === 'expired'
          ? w.expiredAt
          : ''
  const outcomeLine =
    status === 'pending'
      ? null
      : [decidedBy ? `${outcome} ${decidedBy}` : w[status], decidedAt && `${w.at} ${decidedAt}`]
          .filter(Boolean)
          .join(' ')

  const answer = (a: ApprovalAnswer, kind: 'approve' | 'decline') => {
    const own = {
      key: kind,
      variant: kind === 'approve' ? ('default' as const) : ('outline' as const),
      disabled: pending,
      className: 'max-[560px]:w-full',
    }
    if (handlers) {
      return createElement(
        Button,
        {
          ...own,
          onClick: () => (kind === 'approve' ? onApprove?.() : onDecline?.(reason || undefined)),
        },
        a.label,
      )
    }
    return createElement(
      Button,
      { ...own, type: 'submit', name: a.name, value: a.value, formAction: a.action },
      a.label,
    )
  }

  const reasonField = declineReasonLabel
    ? createElement(
        'div',
        { className: 'flex flex-col gap-2' },
        createElement('label', { htmlFor: `${id}-reason` }, declineReasonLabel),
        createElement('input', {
          id: `${id}-reason`,
          type: 'text',
          name: declineReasonName,
          value: reason,
          disabled: pending,
          onChange: (e: { target: { value: string } }) => setReason(e.target.value),
        }),
      )
    : null

  const buttons = createElement(
    'div',
    {
      'data-slot': 'approval-actions',
      className: 'flex flex-wrap items-center gap-2 max-[560px]:flex-col max-[560px]:items-stretch',
    },
    answer(approve, 'approve'),
    answer(decline, 'decline'),
  )
  const controls = [reasonField, buttons]
  const decide =
    status !== 'pending'
      ? null
      : handlers
        ? createElement('div', { className: 'flex flex-col gap-4' }, ...controls)
        : createElement(
            'form',
            {
              method: 'post',
              action: approve.action,
              className: 'flex flex-col gap-4',
            },
            ...controls,
          )

  return createElement(
    'section',
    {
      'data-slot': 'card',
      'data-block': 'approval-card',
      'data-status': status,
      'data-forspring-ui': '',
      'aria-labelledby': `${id}-title`,
      'aria-busy': pending ? true : undefined,
      className:
        'flex flex-col gap-4 border bg-card p-6 text-card-foreground max-[560px]:p-4 [&>*]:m-0',
    },
    createElement(
      'div',
      { className: 'flex flex-wrap items-center justify-between gap-3' },
      createElement('h2', { id: `${id}-title`, className: 'm-0 min-w-0' }, title),
      createElement(Badge, { variant: TONE[status] }, w[status]),
    ),
    summary ? createElement('p', null, summary) : null,
    createElement('p', { className: 'text-muted-foreground' }, asked),
    facts.length > 0
      ? createElement(
          'dl',
          { className: 'flex flex-col gap-3' },
          facts.map((f, i) =>
            createElement(
              'div',
              { key: i, className: 'flex flex-col gap-1 min-[561px]:flex-row min-[561px]:gap-6' },
              createElement(
                'dt',
                { className: 'text-muted-foreground min-[561px]:w-40 min-[561px]:shrink-0' },
                f.label,
              ),
              createElement('dd', { className: 'min-w-0' }, f.value),
            ),
          ),
        )
      : null,
    decide,
    // The outcome is in a live region that is on the page before it has words, so a screen reader announces the change.
    createElement(
      'div',
      // While empty it takes no room: its negative margin cancels the card's gap.
      { role: 'status', 'aria-live': 'polite', className: 'empty:-mt-4' },
      outcomeLine ? createElement('p', { 'data-slot': 'approval-outcome' }, outcomeLine) : null,
    ),
  )
}
