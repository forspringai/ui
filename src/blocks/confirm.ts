/// <reference lib="dom" />
// ConfirmDestructive and HoldToConfirm (epic doz, batch 3): the two ways to ask "are you sure" before a choice that loses
// something.
//
// ConfirmDestructive is the kit's native <dialog> (D-23, as src/react-dialog.ts draws it: showModal() gives the focus trap, the
// inert page and Escape, `.dialog-title`/`.dialog-body`/`.dialog-actions` give the look) with role="alertdialog", the safe
// button (Cancel) focused when it opens, focus back on the opener when it closes, and an optional typed phrase that keeps
// the confirm button disabled until it matches. react-dialog.ts's ActionDialog cannot hold its confirm disabled, so this is
// the same dialog logic with shadcn's Button parts.
//
// HoldToConfirm is a destructive button that fires only after the pointer, Space or Enter is held for `holdMs`; a click never
// does. No JSX, as react.ts.

import {
  createElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Button } from './ui/button.ts'

const WORDS = {
  da: { type: 'Skriv for at bekræfte', hold: 'Hold nede for at bekræfte' },
  en: { type: 'Type to confirm', hold: 'Hold to confirm' },
} as const

// renderToStaticMarkup (the demo, a server render) runs no layout effect; React warns about one on the server.
const useIsoLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

export type ConfirmDestructiveProps = {
  lang?: 'da' | 'en'
  open: boolean
  title: string
  /** What is lost; the dialog's description. */
  body: ReactNode
  /** A verb that names the thing: "Delete site". */
  confirmLabel: string
  /** The safe button's words ("Keep site"). */
  cancelLabel: string
  /** The phrase the person must type, exactly, before the confirm button works. */
  typeToConfirm?: string
  /** The typed field's label; the default says "Type to confirm" and the phrase. */
  typeToConfirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
  /** The work is running: the confirm button is disabled and the dialog is aria-busy. */
  pending?: boolean
}

export function ConfirmDestructive(props: ConfirmDestructiveProps): ReactElement {
  const {
    lang = 'en',
    open,
    title,
    body,
    confirmLabel,
    cancelLabel,
    typeToConfirm,
    typeToConfirmLabel,
    onConfirm,
    onCancel,
    pending,
  } = props
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null)
  const cancel = useRef(onCancel)
  const openNow = useRef(open)
  const [typed, setTyped] = useState('')
  const [closedUnder, setClosedUnder] = useState(0)

  useIsoLayoutEffect(() => {
    cancel.current = onCancel
  })

  useIsoLayoutEffect(() => {
    openNow.current = open
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      opener.current = document.activeElement
      d.showModal()
      // The safest button, not the first field: showModal() alone would focus the typed field.
      cancelRef.current?.querySelector('button')?.focus()
    } else if (!open && d.open) d.close()
    if (!open) setTyped('')
  }, [open, closedUnder])

  useIsoLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    const restore = () => {
      const o = opener.current
      opener.current = null
      if (o instanceof HTMLElement && o.isConnected) o.focus()
    }
    // Escape cancels: the parent decides, the browser would close it and only then tell us.
    const onEsc = (e: Event) => {
      e.preventDefault()
      cancel.current()
    }
    const onClose = () => {
      restore()
      if (openNow.current) {
        cancel.current()
        setClosedUnder((n) => n + 1)
      }
    }
    d.addEventListener('cancel', onEsc)
    d.addEventListener('close', onClose)
    return () => {
      d.removeEventListener('cancel', onEsc)
      d.removeEventListener('close', onClose)
      if (d.open) d.close()
      restore()
    }
  }, [])

  const w = WORDS[lang]
  const matches = typeToConfirm === undefined || typed === typeToConfirm
  return createElement(
    'dialog',
    {
      ref,
      className: 'dialog',
      role: 'alertdialog',
      'aria-modal': true,
      'aria-labelledby': `${id}-title`,
      'aria-describedby': `${id}-body`,
      'aria-busy': pending ? true : undefined,
      'data-forspring-ui': '',
      'data-slot': 'confirm-destructive',
    },
    createElement('h2', { className: 'dialog-title', id: `${id}-title` }, title),
    createElement(
      'div',
      { className: 'dialog-body' },
      createElement(
        'div',
        { id: `${id}-body` },
        typeof body === 'string' ? createElement('p', null, body) : body,
      ),
      typeToConfirm !== undefined
        ? createElement(
            'div',
            { className: 'mt-4 flex flex-col gap-2' },
            createElement(
              'label',
              { htmlFor: `${id}-type` },
              typeToConfirmLabel ?? `${w.type}: ${typeToConfirm}`,
            ),
            createElement('input', {
              id: `${id}-type`,
              type: 'text',
              name: 'confirm',
              value: typed,
              autoComplete: 'off',
              autoCapitalize: 'off',
              spellCheck: false,
              onChange: (e: { target: { value: string } }) => setTyped(e.target.value),
            }),
          )
        : null,
    ),
    createElement(
      'div',
      { className: 'dialog-actions', ref: cancelRef },
      createElement(Button, { variant: 'outline', onClick: () => onCancel() }, cancelLabel),
      createElement(
        Button,
        {
          variant: 'destructive',
          disabled: !matches || pending,
          onClick: () => onConfirm(),
        },
        confirmLabel,
      ),
    ),
  )
}

export type HoldToConfirmProps = {
  lang?: 'da' | 'en'
  /** The button's words, a verb that names the thing ("Delete all drafts"). */
  label: ReactNode
  onConfirm: () => void
  /** How long to hold, in ms. Default 1500, kept between 800 and 5000. */
  holdMs?: number
  /** Said by aria-describedby and drawn under the button. Default "Hold to confirm". */
  hint?: string
  disabled?: boolean
}

export const HOLD_MIN = 800
export const HOLD_MAX = 5000

/** The hold time a prop asks for, kept in the 800..5000 ms range. */
export function clampHold(ms: number | undefined): number {
  const n = ms === undefined || !Number.isFinite(ms) ? 1500 : ms
  return Math.min(HOLD_MAX, Math.max(HOLD_MIN, n))
}

type Phase = 'idle' | 'holding' | 'done'

export function HoldToConfirm(props: HoldToConfirmProps): ReactElement {
  const { lang = 'en', label, onConfirm, holdMs, hint, disabled } = props
  const ms = clampHold(holdMs)
  const id = useId()
  const [phase, setPhase] = useState<Phase>('idle')
  const [reduced, setReduced] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const phaseRef = useRef<Phase>('idle')
  const confirm = useRef(onConfirm)
  useIsoLayoutEffect(() => {
    confirm.current = onConfirm
  })

  useEffect(() => {
    const mq =
      typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
    if (!mq) return
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  const move = (p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }
  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    if (phaseRef.current !== 'idle') move('idle')
  }
  const start = () => {
    if (disabled || phaseRef.current !== 'idle') return
    move('holding')
    timer.current = setTimeout(() => {
      timer.current = null
      move('done')
      confirm.current()
    }, ms)
  }
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const full = phase !== 'idle'
  // Reduced motion: no transition, the fill is empty while holding and complete at the end.
  const fillOn = reduced ? phase === 'done' : full
  const fillMs = phase === 'holding' && !reduced ? ms : 0
  const text = hint ?? WORDS[lang].hold
  return createElement(
    'span',
    {
      className:
        'inline-flex flex-col items-start gap-1 max-[560px]:w-full max-[560px]:items-stretch',
    },
    createElement(
      Button,
      {
        variant: 'destructive',
        disabled,
        'aria-describedby': `${id}-hint`,
        'data-hold': phase,
        className: 'relative overflow-hidden select-none touch-manipulation',
        style: { WebkitTouchCallout: 'none' },
        onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
        // A click, even a keyboard one, never confirms: only a hold does.
        onClick: (e: { preventDefault(): void }) => e.preventDefault(),
        onPointerDown: (e: { button: number }) => {
          if (e.button === 0) start()
        },
        onPointerUp: stop,
        onPointerLeave: stop,
        onPointerCancel: stop,
        onBlur: stop,
        onKeyDown: (e: { key: string; repeat: boolean; preventDefault(): void }) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            if (!e.repeat) start()
          }
        },
        onKeyUp: (e: { key: string; preventDefault(): void }) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            stop()
          }
        },
      },
      createElement('span', {
        'aria-hidden': true,
        'data-slot': 'hold-fill',
        className: 'absolute inset-y-0 left-0 bg-destructive/20',
        style: {
          width: fillOn ? '100%' : '0%',
          transition: fillMs ? `width ${fillMs}ms linear` : 'none',
        },
      }),
      createElement('span', { className: 'relative' }, label),
    ),
    createElement('span', { id: `${id}-hint`, className: 'text-muted-foreground' }, text),
  )
}
