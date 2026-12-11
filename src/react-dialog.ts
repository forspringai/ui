/// <reference lib="dom" />
// The stateful React dialog (D-170): dialog()'s markup and the kit's dialog rules (D-23) as a controlled component for a
// single-page app, with no page script. It is the native <dialog> opened with showModal(), so the browser gives the
// focus trap, the inert page, Escape and the ::backdrop; this file adds what DIALOG_SCRIPT adds on a page (focus back on
// the opener, the dialog's forms reset on close) and keeps the `open` prop and the element in step. No JSX, as react.ts.

import {
  type ComponentPropsWithoutRef,
  createElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { dialogWords, type Lang } from './html.ts'
import { ActionButton } from './react-button.ts'

type Confirm =
  | {
      /** Called when the confirm button is pressed. The dialog stays as `open` says: set it to false here (after the
       *  work, or at once) to close it. */
      onConfirm: () => void
      /** The confirm button's words, verb first and naming the thing ("Slet tabellen"). The kit has no generic
       *  "Confirm" word: a button that says what it does is the kit's rule (usage.md). */
      confirmLabel: ReactNode
    }
  | { onConfirm?: undefined; confirmLabel?: undefined }

export type ActionDialogProps = Omit<
  ComponentPropsWithoutRef<'dialog'>,
  'open' | 'title' | 'children' | 'onClose' | 'onCancel'
> &
  Confirm & {
    /** Open (a modal, over an inert page) or closed. The dialog never changes it itself: it asks through onOpenChange. */
    open: boolean
    /** Called with false on Escape and on the safe action; the parent sets `open`. */
    onOpenChange: (open: boolean) => void
    /** The question or the task, an h2 (`.dialog-title`); the dialog's accessible name. */
    title: ReactNode
    /** One sentence under the title, the dialog's description (aria-describedby). */
    description?: ReactNode
    /** The body (`.dialog-body`): text, a list, fields. Plain text is drawn as a paragraph. */
    children?: ReactNode
    /** The default words' language; the kit ships Danish and English. */
    lang: Lang
    /** The safe action's words. Default "Behold" / "Keep" when `destructive`, else "Luk" / "Close". */
    cancelLabel?: ReactNode
    /** A choice that loses something: the confirm is the kit's danger button and the dialog an alertdialog described by
     *  its body, so a screen reader reads what is lost with the title (confirmDestructive's rules). */
    destructive?: boolean
    /** The confirm's work is running: the confirm button is busy (aria-busy, the spinner, a press does nothing). */
    busy?: boolean
  }

// renderToStaticMarkup (the demo, a server render) runs no layout effect; React 18 warns about one on the server.
const useIsoLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect

/**
 * A controlled modal dialog in the kit's markup: `<dialog class="dialog">` with the `.dialog-title` h2, the
 * `.dialog-body` and the `.dialog-actions` footer, the safe action first (ghost, focused when it opens) and the confirm
 * after it. It opens with showModal() when `open` turns true and closes when it turns false. Escape asks the parent
 * (onOpenChange(false)); a click on the backdrop does nothing (a choice is left by a button or Escape, never a stray
 * click, D-23). On close focus goes back to the element that had it when the dialog opened, and the forms inside are
 * reset. Every other prop (id, className after `dialog`, data-*) goes on the <dialog>.
 */
export function ActionDialog(props: ActionDialogProps): ReactElement {
  const {
    open,
    onOpenChange,
    title,
    description,
    children,
    lang,
    onConfirm,
    confirmLabel,
    cancelLabel,
    destructive,
    busy,
    className,
    ...rest
  } = props
  const id = useId()
  const titleId = `${id}-title`
  const bodyId = `${id}-body`
  const descId = `${id}-desc`
  const ref = useRef<HTMLDialogElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null)
  const openNow = useRef(open)
  const change = useRef(onOpenChange)
  // A close the browser made while `open` is still true (a second Escape, which Chrome lets through without a cancel
  // event): reported to the parent, and this re-runs the sync below, which opens it again if the parent keeps it open.
  const [closedUnder, setClosedUnder] = useState(0)

  useIsoLayoutEffect(() => {
    change.current = onOpenChange
  })

  useIsoLayoutEffect(() => {
    openNow.current = open
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      opener.current = document.activeElement
      d.showModal()
      // The safe action, as dialog()'s autofocus does: showModal() alone would focus the first field of the body. Found
      // from the footer's element, not by a ref on the button, as a ref on a component is React 19's.
      actions.current?.querySelector('button')?.focus()
    } else if (!open && d.open) d.close()
  }, [open, closedUnder])

  useIsoLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    const restore = () => {
      const o = opener.current
      opener.current = null
      if (o instanceof HTMLElement && o.isConnected) o.focus()
    }
    // Escape: the parent decides. The browser would close it and only then tell us.
    const onCancel = (e: Event) => {
      e.preventDefault()
      change.current(false)
    }
    const onClose = () => {
      for (const f of d.querySelectorAll('form')) f.reset()
      restore()
      if (openNow.current) {
        change.current(false)
        setClosedUnder((n) => n + 1)
      }
    }
    d.addEventListener('cancel', onCancel)
    d.addEventListener('close', onClose)
    return () => {
      d.removeEventListener('cancel', onCancel)
      d.removeEventListener('close', onClose)
      // Unmounted while open: leave the top layer and give focus back, as a close does.
      if (d.open) d.close()
      restore()
    }
  }, [])

  const described = description ? descId : destructive ? bodyId : undefined
  const words = dialogWords(lang)
  const text = typeof children === 'string' || typeof children === 'number'
  return createElement(
    'dialog',
    {
      ...rest,
      ref,
      className: className ? `dialog ${className}` : 'dialog',
      role: destructive ? 'alertdialog' : undefined,
      'aria-labelledby': titleId,
      'aria-describedby': described,
    },
    createElement('h2', { className: 'dialog-title', id: titleId }, title),
    createElement(
      'div',
      { className: 'dialog-body', id: bodyId },
      description ? createElement('p', { id: descId }, description) : null,
      text ? createElement('p', null, children) : children,
    ),
    createElement(
      'div',
      { className: 'dialog-actions', ref: actions },
      createElement(
        ActionButton,
        { variant: 'ghost', onClick: () => onOpenChange(false) },
        cancelLabel ?? (destructive ? words.keep : words.close),
      ),
      onConfirm
        ? createElement(
            ActionButton,
            { variant: destructive ? 'danger' : 'primary', busy, onClick: () => onConfirm() },
            confirmLabel,
          )
        : null,
    ),
  )
}
