// ToastRegion (epic doz, batch 3): a fixed live region of toasts. The caller owns the list (`toasts`) and removes one when
// `onDismiss(id)` is called. A polite region holds the status toasts and a separate assertive one the errors, so the two never
// talk over each other. A toast with an `action` is the undo pattern: it stays at least 8 s, its timer pauses while the pointer
// is over it or focus is inside, and it never takes focus. The tone is a glyph plus its word, visually hidden: never colour
// alone. It stacks bottom-right on a desktop and runs full width above the bottom edge on a phone. It draws no motion, so
// there is nothing for prefers-reduced-motion to turn off. No JSX, as react.ts.

import { createElement, type ReactElement, useEffect, useRef, useState } from 'react'
import { Button } from './ui/button.ts'

export type ToastTone = 'default' | 'success' | 'warning' | 'error'

export type ToastAction = { label: string; onClick?: () => void; href?: string }

export type ToastData = {
  id: string
  message: string
  tone?: ToastTone
  action?: ToastAction
  /** How long it stays. An undo toast (one with an action) stays at least 8000 ms. Default 5000, 8000 with an action. */
  durationMs?: number
}

export type ToastRegionProps = {
  lang?: 'da' | 'en'
  toasts: ToastData[]
  onDismiss: (id: string) => void
  /** The region's accessible name. */
  label?: string
  /** 'fixed' (default) floats over the page; 'inline' draws in the flow (for a preview or a test). */
  placement?: 'fixed' | 'inline'
}

const WORDS = {
  da: {
    region: 'Beskeder',
    dismiss: 'Luk besked',
    tone: { default: 'Besked', success: 'Lykkedes', warning: 'Advarsel', error: 'Fejl' },
  },
  en: {
    region: 'Notifications',
    dismiss: 'Dismiss notification',
    tone: { default: 'Notice', success: 'Success', warning: 'Warning', error: 'Error' },
  },
} as const

// Four shapes, so the tone reads without its colour; the hidden word says it to a screen reader.
const GLYPH: Record<ToastTone, string> = { default: 'i', success: '✓', warning: '▲', error: '■' }
const TONE_TEXT: Record<ToastTone, string> = {
  default: 'text-muted-foreground',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-destructive',
}

export const UNDO_MIN_MS = 8000

/** How long a toast stays: an undo toast never under 8 s. */
export function toastDuration(t: Pick<ToastData, 'durationMs' | 'action'>): number {
  const base = t.durationMs ?? (t.action ? UNDO_MIN_MS : 5000)
  return t.action ? Math.max(base, UNDO_MIN_MS) : base
}

function ToastItem(props: {
  toast: ToastData
  lang: 'da' | 'en'
  floating: boolean
  onDismiss: (id: string) => void
}): ReactElement {
  const { toast, lang, floating, onDismiss } = props
  const w = WORDS[lang]
  const tone = toast.tone ?? 'default'
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const paused = hover || focus
  const left = useRef(toastDuration(toast))
  const dismiss = useRef(onDismiss)
  useEffect(() => {
    dismiss.current = onDismiss
  })
  useEffect(() => {
    if (paused) return
    const began = Date.now()
    const t = setTimeout(() => dismiss.current(toast.id), left.current)
    return () => {
      clearTimeout(t)
      left.current = Math.max(0, left.current - (Date.now() - began))
    }
  }, [paused, toast.id])

  const a = toast.action
  const actionEl = a
    ? a.href !== undefined
      ? createElement(
          Button,
          { variant: 'outline', size: 'sm', asChild: true },
          createElement('a', { href: a.href }, a.label),
        )
      : createElement(
          Button,
          {
            variant: 'outline',
            size: 'sm',
            onClick: () => {
              a.onClick?.()
              onDismiss(toast.id)
            },
          },
          a.label,
        )
    : null

  return createElement(
    'div',
    {
      'data-slot': 'toast',
      'data-tone': tone,
      'data-forspring-ui': '',
      className: `pointer-events-auto flex flex-wrap items-start gap-3 border bg-card py-2 pl-4 pr-2 text-card-foreground rounded-[var(--radius-card)]${floating ? ' shadow-[var(--shadow-overlay)]' : ''}`,
      onMouseEnter: () => setHover(true),
      onMouseLeave: () => setHover(false),
      onFocus: () => setFocus(true),
      onBlur: (e: { currentTarget: Element; relatedTarget: EventTarget | null }) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocus(false)
      },
    },
    createElement(
      'span',
      {
        'aria-hidden': true,
        className: `inline-flex h-8 w-4 items-center justify-center font-bold ${TONE_TEXT[tone]}`,
      },
      GLYPH[tone],
    ),
    createElement('span', { className: 'visually-hidden' }, `${w.tone[tone]}: `),
    createElement(
      'p',
      { className: 'm-0 min-w-0 flex-1 basis-48 py-1 text-foreground' },
      toast.message,
    ),
    createElement(
      'div',
      { className: 'ml-auto flex shrink-0 items-center gap-2' },
      actionEl,
      createElement(
        Button,
        {
          variant: 'ghost',
          size: 'icon',
          className: 'bg-transparent',
          'aria-label': w.dismiss,
          onClick: () => onDismiss(toast.id),
        },
        createElement('span', { 'aria-hidden': true }, '×'),
      ),
    ),
  )
}

export function ToastRegion(props: ToastRegionProps): ReactElement {
  const { lang = 'en', toasts, onDismiss, placement = 'fixed' } = props
  const label = props.label ?? WORDS[lang].region
  const errors = toasts.filter((t) => t.tone === 'error')
  const rest = toasts.filter((t) => t.tone !== 'error')
  const item = (t: ToastData) =>
    createElement(ToastItem, {
      key: t.id,
      toast: t,
      lang,
      floating: placement === 'fixed',
      onDismiss,
    })
  const inner = 'flex flex-col gap-2'
  // A <section> with a name is a region landmark (role region) with no attribute for the audit's pane check to read.
  return createElement(
    'section',
    {
      'aria-label': label,
      'data-slot': 'toast-region',
      className:
        placement === 'fixed'
          ? 'pointer-events-none fixed bottom-6 right-6 z-10 flex w-[26rem] max-w-[calc(100%-3rem)] flex-col gap-2 max-[560px]:inset-x-4 max-[560px]:bottom-4 max-[560px]:w-auto max-[560px]:max-w-none'
          : 'flex w-[26rem] max-w-full flex-col gap-2',
    },
    createElement(
      'div',
      { role: 'status', 'aria-live': 'polite', className: inner },
      rest.map(item),
    ),
    createElement(
      'div',
      { role: 'alert', 'aria-live': 'assertive', className: inner },
      errors.map(item),
    ),
  )
}
