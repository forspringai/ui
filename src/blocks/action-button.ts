// ActionButton (epic doz, BLOCK 5): the button of one AppSpring action, which is DRY first, then COMMIT. An action's offer (the
// kernel's `offers`, sdk-shape-1) is one of three: `legal` (the person may do it now), `refused` (they may not, and the kernel
// says why) or `hidden` (they are not shown it). The button draws exactly that:
//   hidden   nothing at all;
//   refused  a button that looks disabled and still takes focus (aria-disabled), with the refusal's words on a line under it, so
//            the reason is on the page, not in a tooltip, and a screen reader reads it with the button (aria-describedby);
//   legal    pressing it runs `onDry()` (what would happen, as words or markup), shows that preview with Commit and Cancel, and
//            only Commit runs `onCommit()`. Both steps show a spinner and ignore a second press while they work; a failure shows
//            its words and Retry for the step that failed, and Cancel leaves it as it was.
// The step is the block's state; `initialState` starts it elsewhere (a first paint, a story). No JSX, as react.ts.

import {
  createElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { Icon } from '../react.ts'
import { Button, type ShadcnButtonSize, type ShadcnButtonVariant } from './ui/button.ts'
import { pendingLabel } from './ui/spinner.ts'

export type ActionOffer = 'legal' | 'refused' | 'hidden'
export type ActionButtonLang = 'da' | 'en'

export type ActionButtonState =
  | { step: 'idle' }
  | { step: 'dry' }
  | { step: 'confirm'; preview: ReactNode }
  | { step: 'commit'; preview: ReactNode }
  | { step: 'error'; phase: 'dry' | 'commit'; message: string; preview?: ReactNode }
  | { step: 'done' }

export type ActionButtonProps = {
  /** The action's name, as the button says it: "Approve order". */
  label: string
  offer: ActionOffer
  /** The refusal's words, under the button when `offer` is `refused`. */
  reason?: string
  lang?: ActionButtonLang
  /** The dry run: what would happen. Its result is the preview. Without it a press goes straight to the confirm step. */
  onDry?: () => ReactNode | Promise<ReactNode>
  /** The commit. A thrown error or a rejection is the failure's words. */
  onCommit?: () => void | Promise<void>
  variant?: ShadcnButtonVariant
  size?: ShadcnButtonSize
  commitLabel?: string
  cancelLabel?: string
  initialState?: ActionButtonState
  className?: string
}

const WORDS = {
  en: {
    commit: 'Commit',
    committing: 'Committing',
    cancel: 'Cancel',
    retry: 'Retry',
    preview: 'Preview',
    working: 'Checking',
    done: 'Done',
    refused: 'Not available now.',
    failed: 'It did not work.',
  },
  da: {
    commit: 'Gennemfør',
    committing: 'Gennemfører',
    cancel: 'Annuller',
    retry: 'Prøv igen',
    preview: 'Forhåndsvisning',
    working: 'Tjekker',
    done: 'Gennemført',
    refused: 'Ikke muligt lige nu.',
    failed: 'Det lykkedes ikke.',
  },
} as const

const messageOf = (e: unknown, fallback: string): string =>
  e instanceof Error && e.message ? e.message : fallback

export function ActionButton(props: ActionButtonProps): ReactElement | null {
  const {
    label,
    offer,
    reason,
    onDry,
    onCommit,
    variant = 'default',
    size = 'default',
    className,
  } = props
  const lang = props.lang ?? 'en'
  const w = WORDS[lang]
  const [state, setState] = useState<ActionButtonState>(props.initialState ?? { step: 'idle' })
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const prior = useRef(state.step)

  // Focus follows the step: into the preview when it opens, back to the button when it closes without a commit.
  useEffect(() => {
    const was = prior.current
    prior.current = state.step
    if (was === state.step) return
    if (state.step === 'confirm' && was === 'dry') panelRef.current?.focus()
    if (
      (state.step === 'idle' || state.step === 'done') &&
      (was === 'confirm' || was === 'commit' || was === 'error')
    )
      triggerRef.current?.focus()
  }, [state.step])

  if (offer === 'hidden') return null

  if (offer === 'refused') {
    return createElement(
      'div',
      { 'data-slot': 'action-button', 'data-offer': 'refused', className: 'flex flex-col gap-2' },
      createElement(
        Button,
        {
          variant,
          size,
          'aria-disabled': 'true',
          'aria-describedby': `${id}-reason`,
          className: ['w-fit aria-disabled:cursor-not-allowed aria-disabled:opacity-50', className]
            .filter(Boolean)
            .join(' '),
          // Focusable, and a press does nothing: the reason under it is the answer.
          onClick: (e) => e.preventDefault(),
        },
        label,
      ),
      createElement(
        'p',
        { id: `${id}-reason`, className: 'text-content-small text-muted-foreground' },
        reason ?? w.refused,
      ),
    )
  }

  const busy = state.step === 'dry' || state.step === 'commit'

  const dry = async () => {
    if (busy) return
    if (!onDry) return setState({ step: 'confirm', preview: null })
    setState({ step: 'dry' })
    try {
      setState({ step: 'confirm', preview: await onDry() })
    } catch (e) {
      setState({ step: 'error', phase: 'dry', message: messageOf(e, w.failed) })
    }
  }
  const commit = async (preview: ReactNode) => {
    if (busy) return
    setState({ step: 'commit', preview })
    try {
      await onCommit?.()
      setState({ step: 'done' })
    } catch (e) {
      setState({ step: 'error', phase: 'commit', message: messageOf(e, w.failed), preview })
    }
  }

  const panelOpen =
    state.step === 'confirm' ||
    state.step === 'commit' ||
    (state.step === 'error' && state.phase === 'commit')
  const preview =
    state.step === 'confirm' || state.step === 'commit' || state.step === 'error'
      ? state.preview
      : null
  const error = state.step === 'error' ? state : null

  const alert = error
    ? createElement(
        'p',
        { role: 'alert', className: 'text-destructive' },
        createElement(
          'span',
          { className: 'me-2', 'aria-hidden': 'true' },
          createElement(Icon, { name: 'alert-triangle' }),
        ),
        error.message,
      )
    : null

  if (panelOpen) {
    return createElement(
      'div',
      {
        'data-slot': 'action-button',
        'data-offer': 'legal',
        'data-step': state.step,
        className: 'flex flex-col gap-4',
      },
      createElement(
        'div',
        {
          ref: panelRef,
          role: 'group',
          'aria-labelledby': `${id}-title`,
          tabIndex: -1,
          'data-slot': 'action-confirm',
          className: 'flex flex-col gap-4 rounded-card border bg-card p-4',
        },
        createElement(
          'p',
          { id: `${id}-title`, className: 'font-semibold text-foreground' },
          `${w.preview}: ${label}`,
        ),
        preview ? createElement('div', { 'data-slot': 'action-preview' }, preview) : null,
        alert,
        createElement(
          'div',
          { className: 'flex flex-wrap items-center gap-2' },
          createElement(
            Button,
            {
              variant,
              'aria-busy': state.step === 'commit' ? 'true' : undefined,
              onClick: () => commit(preview),
            },
            pendingLabel(
              error ? w.retry : (props.commitLabel ?? w.commit),
              `${w.committing}…`,
              state.step === 'commit',
            ),
          ),
          createElement(
            Button,
            {
              variant: 'outline',
              disabled: state.step === 'commit',
              onClick: () => setState({ step: 'idle' }),
            },
            props.cancelLabel ?? w.cancel,
          ),
        ),
      ),
    )
  }
  return createElement(
    'div',
    {
      'data-slot': 'action-button',
      'data-offer': 'legal',
      'data-step': state.step,
      className: 'flex flex-col items-start gap-2',
    },
    createElement(
      Button,
      {
        ref: triggerRef,
        variant,
        size,
        'aria-busy': state.step === 'dry' ? 'true' : undefined,
        className,
        onClick: dry,
      },
      pendingLabel(label, `${w.working}…`, state.step === 'dry'),
    ),
    error
      ? createElement(
          'div',
          { className: 'flex flex-wrap items-center gap-3' },
          alert,
          createElement(Button, { variant: 'outline', size: 'sm', onClick: dry }, w.retry),
        )
      : null,
    state.step === 'done'
      ? createElement(
          'p',
          { role: 'status', className: 'text-content-small text-muted-foreground' },
          w.done,
        )
      : null,
  )
}
