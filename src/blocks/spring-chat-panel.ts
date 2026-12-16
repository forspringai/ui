// SpringChatPanel (epic doz, batch 4): the chat side panel for Spring inside an app. A message list that is a live log (role="log",
// aria-live polite, a scroll region you can reach by keyboard), your messages and Spring's, a pending line while Spring works, an
// error with Try again, a composer (a textarea and Send: Enter sends, Shift+Enter makes a new line) and, on a message that asks for
// a yes or no, an ApprovalCard inline. Controlled: the app owns `messages`, `pending` and `error`; the block calls `onSend`. The
// sender's name is "Spring". Only the text in the composer is the block's own state. No JSX, as react.ts.

import {
  createElement,
  type FormEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { Icon } from '../react.ts'
import { ApprovalCard, type ApprovalCardProps } from './approval-card.ts'
import { EmptyState } from './empty-state.ts'
import { Button } from './ui/button.ts'
import { Label, Textarea } from './ui/field.ts'
import { pendingLabel } from './ui/spinner.ts'

export type ChatMessage = {
  id: string
  from: 'you' | 'spring'
  /** What was said. Plain text or nodes; the block never reads it as markup. */
  text: ReactNode
  /** When, formatted by the caller ("3 h ago"). */
  at?: string
  /** One quiet line under the text ("Version 14 to 15"). */
  note?: string
  /** A slot under the text: a card of changed files, a link. */
  extra?: ReactNode
  /** The message asks for a yes or no: the card is drawn under the text, in the log. */
  approval?: ApprovalCardProps
}

export type SpringChatPanelProps = {
  lang?: 'da' | 'en'
  /** The panel's heading; the kit's words when left out. */
  title?: string
  /** The heading level of the title; 2 by default. */
  level?: 2 | 3 | 4
  messages: ChatMessage[]
  /** The text of a message, when the person sends it. The composer clears itself. */
  onSend: (text: string) => void
  /** Spring is working on the last message: a line in the log, Send is busy. */
  pending?: boolean
  /** Something went wrong: the words, shown as an alert under the composer. */
  error?: string
  /** The Try again button of the error. */
  onRetry?: () => void
  maxLength?: number
}

const WORDS = {
  da: {
    title: 'Skriv med Spring',
    you: 'Dig',
    spring: 'Spring',
    log: 'Samtale med Spring',
    label: 'Din besked til Spring',
    hint: 'Enter sender. Shift+Enter giver ny linje.',
    send: 'Send',
    sending: 'Sender',
    working: 'Spring arbejder',
    errorTitle: 'Beskeden gik ikke igennem',
    retry: 'Prøv igen',
    emptyTitle: 'Ingen beskeder endnu',
    emptyText: 'Skriv til Spring herunder.',
  },
  en: {
    title: 'Write with Spring',
    you: 'You',
    spring: 'Spring',
    log: 'Conversation with Spring',
    label: 'Your message to Spring',
    hint: 'Enter sends. Shift+Enter makes a new line.',
    send: 'Send',
    sending: 'Sending',
    working: 'Spring is working',
    errorTitle: 'The message did not go through',
    retry: 'Try again',
    emptyTitle: 'No messages yet',
    emptyText: 'Write to Spring below.',
  },
} as const

// More above or below shows (as .table-wrap does at its sides): a soft shadow at the head and the foot that goes when the log is scrolled to that end.
const SCROLL_CUE = {
  background: [
    'linear-gradient(to bottom, var(--card) 30%, transparent) top / 100% var(--space-10) no-repeat local',
    'linear-gradient(to top, var(--card) 30%, transparent) bottom / 100% var(--space-10) no-repeat local',
    'radial-gradient(farthest-side at 50% 0, color-mix(in srgb, var(--foreground) 24%, transparent), transparent) top / 100% var(--space-3) no-repeat scroll',
    'radial-gradient(farthest-side at 50% 100%, color-mix(in srgb, var(--foreground) 24%, transparent), transparent) bottom / 100% var(--space-3) no-repeat scroll',
    'var(--card)',
  ].join(', '),
}

export function SpringChatPanel(props: SpringChatPanelProps): ReactElement {
  const {
    lang = 'en',
    level = 2,
    messages,
    onSend,
    pending = false,
    error,
    onRetry,
    maxLength = 4000,
  } = props
  const w = WORDS[lang]
  const title = props.title ?? w.title
  const id = useId()
  const [text, setText] = useState('')
  const log = useRef<HTMLDivElement>(null)

  // The newest message is in view when one arrives (or Spring starts working).
  const last = messages.length
  useEffect(() => {
    const el = log.current
    if (el && (last > 0 || pending)) el.scrollTop = el.scrollHeight
  }, [last, pending])

  const submit = () => {
    const value = text.trim()
    if (!value || pending) return
    onSend(value)
    setText('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  const turn = (m: ChatMessage) =>
    createElement(
      'li',
      { key: m.id, 'data-from': m.from, className: 'm-0 flex min-w-0 flex-col gap-2' },
      createElement(
        'p',
        { className: 'm-0 flex flex-wrap items-baseline gap-x-2 text-muted-foreground' },
        createElement(
          'span',
          { className: 'font-semibold text-foreground' },
          m.from === 'you' ? w.you : w.spring,
        ),
        m.at ? createElement('span', null, m.at) : null,
      ),
      createElement(
        'div',
        {
          'data-slot': 'chat-message',
          className:
            m.from === 'you'
              ? 'flex min-w-0 flex-col gap-2 break-words rounded-[var(--radius-card)] bg-muted px-4 py-3'
              : 'flex min-w-0 flex-col gap-2 break-words ms-4',
        },
        createElement('div', { className: 'min-w-0' }, m.text),
        m.note ? createElement('p', { className: 'm-0 text-muted-foreground' }, m.note) : null,
        m.extra ?? null,
        m.approval ? createElement(ApprovalCard, { lang, ...m.approval }) : null,
      ),
    )

  const working = pending
    ? createElement(
        'li',
        { key: 'working', 'data-slot': 'chat-pending', className: 'm-0 ms-4' },
        createElement(
          'p',
          { className: 'm-0 inline-flex items-center gap-2 text-muted-foreground' },
          createElement('span', { className: 'spinner', 'aria-hidden': 'true' }),
          w.working,
        ),
      )
    : null

  return createElement(
    'section',
    {
      'data-slot': 'card',
      'data-block': 'spring-chat-panel',
      'data-forspring-ui': '',
      'aria-labelledby': `${id}-title`,
      className: 'flex min-w-0 flex-col gap-4 border bg-card p-4 text-foreground',
    },
    createElement(`h${level}`, { id: `${id}-title`, className: 'm-0' }, title),
    createElement(
      'div',
      {
        ref: log,
        role: 'log',
        'aria-live': 'polite',
        'aria-relevant': 'additions text',
        'aria-label': w.log,
        tabIndex: 0,
        'data-slot': 'chat-log',
        style: SCROLL_CUE,
        className:
          'max-h-[28rem] min-w-0 overflow-y-auto p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
      },
      // The content is solid, so its text is read on the card and not on the scroll cue's gradient.
      createElement(
        'div',
        { className: 'bg-card' },
        messages.length === 0 && !pending
          ? createElement(EmptyState, {
              title: w.emptyTitle,
              text: w.emptyText,
              compact: true,
              level: 3,
            })
          : createElement(
              'ol',
              { className: 'm-0 flex list-none flex-col gap-4 p-0' },
              messages.map(turn),
              working,
            ),
      ),
    ),
    createElement(
      'form',
      {
        className: 'flex flex-col gap-4',
        onSubmit: (e: FormEvent) => {
          e.preventDefault()
          submit()
        },
      },
      createElement(
        'div',
        { className: 'flex flex-col gap-2' },
        createElement(Label, { htmlFor: `${id}-text`, className: 'visually-hidden' }, w.label),
        createElement(Textarea, {
          id: `${id}-text`,
          name: 'message',
          rows: 3,
          maxLength,
          value: text,
          'aria-describedby': `${id}-hint`,
          onChange: (e: { target: { value: string } }) => setText(e.target.value),
          onKeyDown,
        }),
        createElement('p', { id: `${id}-hint`, className: 'm-0 text-muted-foreground' }, w.hint),
      ),
      createElement(
        'div',
        { className: 'flex justify-end max-[560px]:flex-col max-[560px]:items-stretch' },
        createElement(
          Button,
          {
            type: 'submit',
            disabled: pending || text.trim() === '',
            'aria-busy': pending ? true : undefined,
            className: 'max-[560px]:w-full',
          },
          pendingLabel(w.send, w.sending, pending),
        ),
      ),
    ),
    error
      ? createElement(
          'div',
          { className: 'notice error m-0', role: 'alert', 'data-slot': 'chat-error' },
          createElement(Icon, { name: 'alert-octagon' }),
          createElement(
            'div',
            { className: 'notice-body' },
            createElement('div', { className: 'notice-title' }, w.errorTitle),
            createElement('p', null, error),
          ),
          onRetry
            ? createElement(
                Button,
                { variant: 'outline', className: 'max-[560px]:w-full', onClick: onRetry },
                w.retry,
              )
            : null,
        )
      : null,
  )
}
