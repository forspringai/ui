/// <reference lib="dom" />
// The React multi-select combobox (D-154's model, in a controlled component): the same markup and classes as multiCombobox()
// in src/html.ts, so css/components.css styles both, and the same model as the page script, imported from
// src/scripts/multi-combobox.ts (reduce, view, blocked, the status words), so the two cannot differ in what a key does.
// The chosen values are props (`value`, `onValueChange`); the query, the open list and the active option are its own state.
// No JSX, as react.ts.
//
// Importing the script's file runs its wiring when there is a document, which listens on the document for every
// [data-multi-combobox]. This component draws that attribute (the markup is the same), so each event the script would act on
// stops at the component's root first: the script never sees it, and React is the only one painting.

import {
  type ChangeEvent,
  createElement,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type SyntheticEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { icon, idPart, type Lang, type MultiComboboxOptions, multiComboboxText } from './html.ts'
import {
  blocked,
  cleanSelection,
  createModel,
  fill,
  isUnnamed,
  type McAction,
  type McOption,
  type McState,
  reduce,
  textOf,
  view,
} from './scripts/multi-combobox.ts'

export type ControlledMultiComboboxProps = Omit<MultiComboboxOptions, 'selected' | 'help'> & {
  /** The chosen values, in order of choice. Unknown ones and repeats are dropped, and at most `max` are kept. */
  value: string[]
  /** Asked for a change: the next chosen values, in order of choice. The component draws only what `value` says. */
  onValueChange: (value: string[]) => void
  /** A line under the field, the input's description (multiCombobox()'s `help`). */
  hint?: string
}

// Results are counted once typing pauses; a pick or a removal is said at once (the script's SAY_MS).
const SAY_MS = 500

// '' for a boolean data attribute that is drawn bare, nothing otherwise.
const flag = (on: boolean | undefined): '' | undefined => (on ? '' : undefined)

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i])

// A chip's remove button: the kit's own x icon (static svg) as its content, as multiCombobox() draws it.
const removeButton = (label: string, disabled: boolean | undefined): ReactElement =>
  createElement('button', {
    type: 'button',
    className: 'mc-chip-remove',
    'aria-label': label,
    disabled,
    dangerouslySetInnerHTML: { __html: String(icon('x')) },
  })

type Local = Pick<McState, 'query' | 'active' | 'open'>

/** Several choices from a searchable list as a multi-select combobox, controlled (D-154): `value` and `onValueChange`. It draws
 *  what multiCombobox() draws, so it needs no multiComboboxScript(); the keys, the filter, the limit and the status words are
 *  the script's model. A blank label is drawn as the value (`mc-option-unnamed`), as there. */
export function ControlledMultiCombobox(props: ControlledMultiComboboxProps): ReactElement {
  if (props.label.trim() === '')
    throw new Error("ControlledMultiCombobox: label is the control's only name; say what is chosen")
  const lang: Lang = props.lang ?? 'da'
  // multiComboboxText() returns a new object per call, so the memo keys on lang, not on its result.
  const text = useMemo(() => multiComboboxText(lang), [lang])
  const { words, requiredWord } = useMemo(() => {
    const { requiredWord, chips: _chips, ...words } = text
    return { words, requiredWord }
  }, [text])
  const model = useMemo(
    () => createModel(props.options, props.max, words),
    [props.options, props.max, words],
  )
  const chosen = cleanSelection(model, props.value)
  const [local, setLocal] = useState<Local>({ query: '', active: -1, open: false })
  const [status, setStatus] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const inputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const { shown, more } = view(model, local.query)
  const activeValue = shown[local.active]?.value
  const full = model.max !== undefined && chosen.length >= model.max

  const fromName = props.name.replace(/[^A-Za-z0-9_-]/g, '-')
  const id = props.id ?? (/^[A-Za-z]/.test(fromName) ? fromName : `mc-${fromName}`)
  const helpId = props.hint ? `${id}-help` : undefined
  const statusId = `${id}-status`
  const optionId = (v: string) => `${id}-opt-${idPart(v)}`

  // The input keeps its own text (as the script does): the DOM is told only when the model changed it (a pick clears it).
  useEffect(() => {
    const i = inputRef.current
    if (i && i.value !== local.query) i.value = local.query
  }, [local.query])

  const send = (a: McAction): McState => {
    const s0: McState = { ...local, chosen, said: '' }
    const next = reduce(model, s0, a)
    if (next === s0) return next
    if (next.query !== local.query || next.active !== local.active || next.open !== local.open)
      setLocal({ query: next.query, active: next.active, open: next.open })
    if (!same(next.chosen, chosen)) props.onValueChange([...next.chosen])
    if (next.said !== '') {
      clearTimeout(timer.current)
      timer.current = undefined
      if (a.type === 'type') timer.current = setTimeout(() => setStatus(next.said), SAY_MS)
      else setStatus(next.said)
    }
    return next
  }

  const stop = (e: SyntheticEvent) => e.stopPropagation()

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (props.disabled || e.altKey || e.ctrlKey || e.metaKey) return
    const input = e.currentTarget
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0
    const atEnd = input.selectionStart === input.value.length
    let a: McAction | null = null
    switch (e.key) {
      case 'ArrowDown':
        a = { type: 'next' }
        break
      case 'ArrowUp':
        a = { type: 'prev' }
        break
      case 'Home':
        if (local.open && atStart) a = { type: 'first' }
        break
      case 'End':
        if (local.open && atEnd) a = { type: 'last' }
        break
      case 'Enter':
        if (local.open) a = { type: 'enter' }
        break
      case 'Escape':
        if (local.open || local.query !== '') a = { type: 'escape' }
        break
      case 'Backspace':
        if (input.value === '' && chosen.length > 0) a = { type: 'backspace' }
        break
      case 'Tab':
        stop(e)
        send({ type: 'close' })
        return
    }
    if (!a) return
    e.preventDefault()
    stop(e)
    send(a)
  }

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    stop(e)
    const t = e.target
    if (props.disabled || !(t instanceof Element)) return
    const remove = t.closest('.mc-chip-remove')
    if (remove) {
      const chip = remove.closest('.mc-chip')
      const value = chip?.getAttribute('data-value')
      if (!chip || value == null) return
      // The focus goes to the next chip's button, or the input: never lost to the page.
      const after = chip.nextElementSibling?.querySelector<HTMLElement>('.mc-chip-remove')
      send({ type: 'remove', value })
      ;(after ?? inputRef.current)?.focus()
      return
    }
    const option = t.closest('.mc-option')
    if (option) {
      if (!option.hasAttribute('hidden'))
        send({ type: 'toggle', value: option.getAttribute('data-value') ?? '' })
      inputRef.current?.focus()
      return
    }
    if (t.closest('.mc-field')) {
      send({ type: 'open' })
      inputRef.current?.focus()
    }
  }

  const required = props.required && chosen.length === 0
  const chip = (o: McOption) =>
    createElement(
      'li',
      {
        key: o.value,
        className: isUnnamed(o) ? 'mc-chip mc-chip-unnamed' : 'mc-chip',
        'data-value': o.value,
      },
      createElement(
        'span',
        { className: 'mc-chip-label', 'data-mono': flag(isUnnamed(o)) },
        textOf(o),
      ),
      removeButton(fill(words.remove, { label: textOf(o) }), props.disabled),
    )
  const chosenOptions = chosen.map((v) => model.options.find((o) => o.value === v)!)
  const option = (o: McOption) => {
    const isChosen = chosen.includes(o.value)
    const on = o.value === activeValue
    const cls = ['mc-option', isUnnamed(o) && 'mc-option-unnamed', on && 'mc-option-active']
    return createElement(
      'li',
      {
        key: o.value,
        className: cls.filter(Boolean).join(' '),
        id: optionId(o.value),
        role: 'option',
        'aria-selected': String(isChosen),
        'aria-disabled': blocked(model, chosen, o) ? 'true' : undefined,
        'data-disabled': flag(o.disabled),
        'data-value': o.value,
        hidden: !shown.includes(o),
      },
      createElement(
        'span',
        { className: 'mc-option-label', 'data-mono': flag(isUnnamed(o)) },
        textOf(o),
      ),
      o.hint ? createElement('span', { className: 'mc-option-hint' }, o.hint) : null,
    )
  }

  return createElement(
    'div',
    {
      ref: rootRef,
      className: 'multi-combobox',
      'data-multi-combobox': '',
      'data-name': props.name,
      'data-max': model.max,
      'data-required': flag(props.required),
      'data-disabled': flag(props.disabled),
      'data-words': JSON.stringify(words),
      onClick,
      // A press in the list keeps the focus (and a phone's keyboard) in the input.
      onMouseDown: (e: MouseEvent) => {
        if (e.target instanceof Element && e.target.closest('.mc-listbox')) {
          e.preventDefault()
          stop(e)
        }
      },
      // Focus leaving the control closes the list: Tab away, or a press anywhere else.
      onBlur: (e: FocusEvent) => {
        stop(e)
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) send({ type: 'close' })
      },
    },
    createElement(
      'label',
      { className: 'mc-label', htmlFor: `${id}-input` },
      props.label,
      props.required ? ' ' : null,
      props.required
        ? createElement('span', { className: 'field-mark' }, `(${requiredWord})`)
        : null,
    ),
    createElement(
      'div',
      { className: 'mc-field', 'data-control-box': '' },
      createElement(
        'ul',
        { className: 'mc-chips', 'aria-label': fill(text.chips, { label: props.label }) },
        chosenOptions.map(chip),
      ),
      createElement('input', {
        ref: inputRef,
        className: 'mc-input',
        id: `${id}-input`,
        type: 'text',
        role: 'combobox',
        'aria-autocomplete': 'list',
        'aria-expanded': String(local.open),
        'aria-controls': `${id}-list`,
        'aria-haspopup': 'listbox',
        'aria-describedby': [helpId, statusId].filter(Boolean).join(' '),
        'aria-activedescendant': activeValue === undefined ? undefined : optionId(activeValue),
        autoComplete: 'off',
        placeholder: props.placeholder,
        disabled: props.disabled,
        required,
        onChange: (e: ChangeEvent<HTMLInputElement>) => {
          stop(e)
          if (!props.disabled) send({ type: 'type', text: e.currentTarget.value })
        },
        onKeyDown,
      }),
    ),
    createElement(
      'ul',
      {
        className: 'mc-listbox',
        id: `${id}-list`,
        role: 'listbox',
        'aria-multiselectable': 'true',
        'aria-label': props.label,
        hidden: !local.open,
      },
      createElement(
        'li',
        { className: 'mc-limit', role: 'presentation', hidden: !full },
        model.max === undefined ? '' : fill(words.atMost, { max: model.max }),
      ),
      model.options.map(option),
      createElement(
        'li',
        { className: 'mc-more', role: 'presentation', hidden: more === 0 },
        fill(words.more, { n: more }),
      ),
      createElement(
        'li',
        { className: 'mc-empty', role: 'presentation', hidden: shown.length > 0 },
        words.noMatches,
      ),
    ),
    props.hint ? createElement('p', { className: 'mc-help', id: helpId }, props.hint) : null,
    createElement(
      'p',
      {
        className: 'mc-status visually-hidden',
        id: statusId,
        role: 'status',
        'aria-live': 'polite',
      },
      status,
    ),
    // The chip the script clones; nothing here uses it, but the markup is the same.
    createElement(
      'template',
      null,
      createElement(
        'li',
        { className: 'mc-chip mc-chip-unnamed', 'data-value': '' },
        createElement('span', { className: 'mc-chip-label', 'data-mono': '' }),
        removeButton(fill(words.remove, { label: '' }), props.disabled),
      ),
    ),
    chosen.map((v) =>
      createElement('input', {
        key: `v:${v}`,
        type: 'hidden',
        name: props.name,
        value: v,
        disabled: props.disabled,
      }),
    ),
  )
}
