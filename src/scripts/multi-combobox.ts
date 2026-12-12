// MULTI_COMBOBOX_SCRIPT's source (D-154, multiCombobox() in src/html.ts). Two halves in one file:
//
// - The model: pure, typed functions (filter, toggle, remove-last, the active option, the status
//   words) that take a state and give the next one. Tests import them from here.
// - The wiring: thin. It reads a drawn control into the model, sends each key, tap and keystroke
//   through reduce(), and paints the result back onto the markup.
//
// It is a module, so tests can import the model, but pages get it as a script: pnpm build
// (scripts/page-scripts.ts) drops the `export` words and wraps the output in one IIFE. So nothing
// here may import anything, and the only globals the wiring touches are document, Element, CustomEvent,
// setTimeout and clearTimeout, which test/multi-combobox.test.ts hands in as stand-ins.

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

export interface McOption {
  value: string
  label: string
  hint?: string | undefined
  disabled?: boolean | undefined
}

/** The control's words. {label}, {n} and {max} are filled in. */
export interface McWords {
  noMatches: string
  remove: string
  count: string
  selected: string
  removed: string
  results: string
  result: string
  atMost: string
  more: string
}

/** English, for a control drawn without its words (src/html.ts draws them for its lang). */
export const DEFAULT_WORDS: McWords = {
  noMatches: 'No matches',
  remove: 'Remove {label}',
  count: '{n} selected',
  selected: '{label} selected',
  removed: '{label} removed',
  results: '{n} results',
  result: '1 result',
  atMost: 'At most {max}',
  more: '{n} more: type to narrow',
}

/** At most this many matches are shown; the rest are counted ("{n} more: type to narrow"). */
export const SHOWN_MAX = 100

export interface McModel {
  readonly options: readonly McOption[]
  readonly max: number | undefined
  readonly words: McWords
  /** Value to option, built once in createModel (a speed aid; options stays the order and the truth). */
  readonly byValue: ReadonlyMap<string, McOption>
  /** Per option, in the order of options: its folded text and the folded words of it (built once). */
  readonly folded: readonly { text: string; words: readonly string[] }[]
}

export interface McState {
  /** Chosen values, in order of choice. */
  readonly chosen: readonly string[]
  readonly query: string
  /** Index into view().shown, or -1 for none. */
  readonly active: number
  readonly open: boolean
  /** What the status line says after this step ('' when nothing changed that is worth saying). */
  readonly said: string
}

export type McAction =
  | { type: 'type'; text: string }
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'first' }
  | { type: 'last' }
  | { type: 'enter' }
  | { type: 'backspace' }
  | { type: 'escape' }
  | { type: 'toggle'; value: string }
  | { type: 'remove'; value: string }

export const fill = (template: string, vars: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))

/** Case- and accent-free text for matching: "Ærø Øst" and "aero ost" match. */
export const fold = (s: string): string =>
  s
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/[øœ]/g, (c) => (c === 'ø' ? 'o' : 'oe'))
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')

/** An option with an empty or blank label is never drawn blank: its value stands in (the platform fixes the data). */
export const isUnnamed = (o: McOption): boolean => o.label.trim() === ''
export const textOf = (o: McOption): string => (isUnnamed(o) ? o.value : o.label)

/** Later duplicates of a value are dropped; the first one stands. */
export function uniqueOptions(options: readonly McOption[]): McOption[] {
  const seen = new Set<string>()
  return options.filter((o) => {
    if (seen.has(o.value)) return false
    seen.add(o.value)
    return true
  })
}

/** A prefix of the text or of one of its words, both folded. An empty query matches everything. */
export function matches(text: string, query: string): boolean {
  const q = fold(query).trim()
  if (q === '') return true
  return matchesFolded(foldedOf(text), q)
}

const foldedOf = (text: string) => {
  const t = fold(text)
  return { text: t, words: t.split(/[^\p{L}\p{N}]+/u) }
}

/** q is already folded and trimmed, and not empty. */
const matchesFolded = (f: { text: string; words: readonly string[] }, q: string): boolean =>
  f.text.startsWith(q) || f.words.some((w) => w.startsWith(q))

export function createModel(
  options: readonly McOption[],
  max?: number,
  words: McWords = DEFAULT_WORDS,
): McModel {
  const m = max !== undefined && Number.isFinite(max) && max >= 0 ? Math.floor(max) : undefined
  const unique = uniqueOptions(options)
  return {
    options: unique,
    max: m,
    words,
    byValue: new Map(unique.map((o) => [o.value, o])),
    folded: unique.map((o) => foldedOf(textOf(o))),
  }
}

/** Known values only, each once, at most max, in the order given. */
export function cleanSelection(model: McModel, selected: readonly string[]): string[] {
  const out: string[] = []
  const got = new Set<string>()
  for (const v of selected) {
    if (model.max !== undefined && out.length >= model.max) break
    if (model.byValue.has(v) && !got.has(v)) {
      got.add(v)
      out.push(v)
    }
  }
  return out
}

export function initState(model: McModel, selected: readonly string[] = []): McState {
  return { chosen: cleanSelection(model, selected), query: '', active: -1, open: false, said: '' }
}

/** The options the list shows for the query (chosen ones stay, marked), and how many more match. */
export function view(model: McModel, query: string): { shown: McOption[]; more: number } {
  const q = fold(query).trim()
  const all =
    q === ''
      ? model.options
      : model.options.filter((_, i) => {
          const f = model.folded[i]
          return f !== undefined && matchesFolded(f, q)
        })
  return { shown: all.slice(0, SHOWN_MAX), more: Math.max(0, all.length - SHOWN_MAX) }
}

/** Disabled, or the limit is reached and it is not one of the chosen. */
export function blocked(model: McModel, chosen: readonly string[], o: McOption): boolean {
  if (o.disabled) return true
  return model.max !== undefined && chosen.length >= model.max && !chosen.includes(o.value)
}

const countText = (model: McModel, n: number) => fill(model.words.count, { n })

type McView = ReturnType<typeof view>

function resultsText(model: McModel, v: McView): string {
  const n = v.shown.length + v.more
  return n === 0
    ? model.words.noMatches
    : n === 1
      ? model.words.result
      : fill(model.words.results, { n })
}

// The active index stays inside what is shown, or is -1.
// n is the number shown for s.query.
function settle(s: McState, n: number): McState {
  const active = s.open && n > 0 ? Math.min(Math.max(s.active, -1), n - 1) : -1
  return active === s.active ? s : { ...s, active }
}

function toggleValue(model: McModel, s: McState, value: string): McState {
  const o = model.byValue.get(value)
  if (!o) return s
  const name = textOf(o)
  if (s.chosen.includes(value)) {
    const chosen = s.chosen.filter((v) => v !== value)
    return {
      ...s,
      chosen,
      said: `${fill(model.words.removed, { label: name })}, ${countText(model, chosen.length)}`,
    }
  }
  if (o.disabled) return s
  const atMost = fill(model.words.atMost, { max: model.max ?? '' })
  if (blocked(model, s.chosen, o)) return { ...s, said: atMost }
  const chosen = [...s.chosen, value]
  const full = model.max !== undefined && chosen.length >= model.max
  return {
    ...s,
    chosen,
    said: `${fill(model.words.selected, { label: name })}, ${countText(model, chosen.length)}${full ? `. ${atMost}` : ''}`,
  }
}

// After a pick the text is cleared, and the active option is the one just picked, wherever it now is.
function pick(model: McModel, s: McState, value: string): McState {
  const t = toggleValue(model, s, value)
  if (t === s) return s
  const shown = view(model, '').shown
  return { ...t, query: '', open: true, active: shown.findIndex((o) => o.value === value) }
}

export function reduce(model: McModel, s0: McState, a: McAction): McState {
  const s: McState = s0.said === '' ? s0 : { ...s0, said: '' }
  // The view for the current query, computed at most once per action and only when an action needs it.
  let seen: McView | undefined
  const here = (): McView => (seen ??= view(model, s.query))
  const count = (): number => here().shown.length
  switch (a.type) {
    case 'type':
      return {
        ...s,
        query: a.text,
        open: true,
        active: -1,
        said: resultsText(model, view(model, a.text)),
      }
    case 'open':
      return s.open ? s : { ...s, open: true, active: -1 }
    case 'close':
      return s.open ? { ...s, open: false, active: -1 } : s
    case 'next':
      if (!s.open) return settle({ ...s, open: true, active: 0 }, count())
      return { ...s, active: count() === 0 ? -1 : (s.active + 1) % count() }
    case 'prev':
      if (!s.open) return settle({ ...s, open: true, active: count() - 1 }, count())
      return { ...s, active: count() === 0 ? -1 : s.active <= 0 ? count() - 1 : s.active - 1 }
    case 'first':
      return s.open ? { ...s, active: count() === 0 ? -1 : 0 } : s
    case 'last':
      return s.open ? { ...s, active: count() - 1 } : s
    case 'enter': {
      const o = s.open ? here().shown[s.active] : undefined
      return o ? pick(model, s, o.value) : s
    }
    case 'backspace': {
      const last = s.chosen[s.chosen.length - 1]
      return s.query === '' && last !== undefined ? settle(toggleValue(model, s, last), count()) : s
    }
    case 'escape':
      if (s.open) return { ...s, open: false, active: -1 }
      return s.query === '' ? s : { ...s, query: '' }
    case 'toggle':
      return pick(model, s, a.value)
    case 'remove':
      return s.chosen.includes(a.value) ? settle(toggleValue(model, s, a.value), count()) : s
  }
}

// ---------------------------------------------------------------------------------------------
// The wiring: read the drawn control, send events through reduce(), paint the state back.
// ---------------------------------------------------------------------------------------------

interface Live {
  model: McModel
  state: McState
  timer: ReturnType<typeof setTimeout> | undefined
}

const ROOT = '[data-multi-combobox]'
// The chosen values, the control's only hidden inputs (the chip template's content is not in the tree).
const VALUES = 'input[type="hidden"]'
// Results are counted once typing pauses; a pick or a removal is said at once.
const SAY_MS = 500

function wire(): void {
  const lives = new WeakMap<Element, Live>()
  const el = (t: EventTarget | null): Element | null => (t instanceof Element ? t : null)
  const rootOf = (t: EventTarget | null): Element | null => el(t)?.closest(ROOT) ?? null
  const all = (root: Element, sel: string): Element[] => [...root.querySelectorAll(sel)]
  const inputOf = (root: Element) => root.querySelector<HTMLInputElement>('.mc-input')

  const read = (root: Element): Live => {
    let words = DEFAULT_WORDS
    try {
      words = { ...DEFAULT_WORDS, ...JSON.parse(root.getAttribute('data-words') ?? '{}') }
    } catch {
      // Words that do not parse leave the English ones: the control still works.
    }
    const options = all(root, '.mc-option').map((li) => ({
      value: li.getAttribute('data-value') ?? '',
      label: li.classList.contains('mc-option-unnamed')
        ? ''
        : (li.querySelector('.mc-option-label')?.textContent ?? ''),
      hint: li.querySelector('.mc-option-hint')?.textContent ?? undefined,
      disabled: li.hasAttribute('data-disabled'),
    }))
    const max = root.getAttribute('data-max')
    const model = createModel(options, max === null ? undefined : Number(max), words)
    const chosen = all(root, VALUES).map((i) => i.getAttribute('value') ?? '')
    return { model, state: initState(model, chosen), timer: undefined }
  }
  const live = (root: Element): Live => {
    const had = lives.get(root)
    if (had) return had
    const l = read(root)
    lives.set(root, l)
    return l
  }

  const chipFor = (root: Element, o: McOption, existing: Element | undefined): Element | null => {
    if (existing) return existing
    const tpl = root.querySelector<HTMLTemplateElement>('template')
    const li = tpl?.content.firstElementChild?.cloneNode(true)
    if (!(li instanceof Element)) return null
    li.setAttribute('data-value', o.value)
    li.classList.toggle('mc-chip-unnamed', isUnnamed(o))
    const label = li.querySelector('.mc-chip-label')
    if (label) {
      label.textContent = textOf(o)
      label.toggleAttribute('data-mono', isUnnamed(o))
    }
    li.querySelector('.mc-chip-remove')?.setAttribute(
      'aria-label',
      fill(live(root).model.words.remove, { label: textOf(o) }),
    )
    return li
  }

  const paint = (root: Element, l: Live): void => {
    const { model, state } = l
    const input = inputOf(root)
    const list = root.querySelector('.mc-listbox')
    if (!input || !list) return
    const { shown, more } = view(model, state.query)
    const inView = new Set(shown.map((o) => o.value))
    const chosenSet = new Set(state.chosen)
    const full = model.max !== undefined && state.chosen.length >= model.max
    const activeValue = shown[state.active]?.value
    let activeId: string | null = null
    for (const li of all(root, '.mc-option')) {
      const v = li.getAttribute('data-value') ?? ''
      const o = model.byValue.get(v)
      const isChosen = chosenSet.has(v)
      li.toggleAttribute('hidden', !inView.has(v))
      li.setAttribute('aria-selected', String(isChosen))
      // The same rule as blocked(), with the chosen values in a Set.
      if (o && (o.disabled || (full && !isChosen))) li.setAttribute('aria-disabled', 'true')
      else li.removeAttribute('aria-disabled')
      const on = v === activeValue
      li.classList.toggle('mc-option-active', on)
      if (on) activeId = li.getAttribute('id')
    }
    const empty = root.querySelector('.mc-empty')
    if (empty) {
      empty.textContent = model.words.noMatches
      empty.toggleAttribute('hidden', shown.length > 0)
    }
    const moreLine = root.querySelector('.mc-more')
    if (moreLine) {
      moreLine.textContent = fill(model.words.more, { n: more })
      moreLine.toggleAttribute('hidden', more === 0)
    }
    const limit = root.querySelector('.mc-limit')
    limit?.toggleAttribute('hidden', model.max === undefined || state.chosen.length < model.max)
    list.toggleAttribute('hidden', !state.open)
    input.setAttribute('aria-expanded', String(state.open))
    if (activeId) input.setAttribute('aria-activedescendant', activeId)
    else input.removeAttribute('aria-activedescendant')
    if (input.value !== state.query) input.value = state.query
    if (root.hasAttribute('data-required'))
      input.toggleAttribute('required', state.chosen.length === 0)

    // Chips and hidden inputs follow the chosen values, in order; a chip already drawn is kept (its focus too).
    const chips = root.querySelector('.mc-chips')
    if (chips) {
      const had = all(chips, '.mc-chip')
      const hadBy = new Map<string, Element>()
      for (const h of had) {
        const hv = h.getAttribute('data-value')
        if (hv !== null && !hadBy.has(hv)) hadBy.set(hv, h)
      }
      const next: Element[] = []
      for (const v of state.chosen) {
        const o = model.byValue.get(v)
        const c = o && chipFor(root, o, hadBy.get(v))
        if (c) next.push(c)
      }
      if (next.length !== had.length || next.some((c, i) => c !== had[i]))
        chips.replaceChildren(...next)
    }
    const values = all(root, VALUES)
    const name = root.getAttribute('data-name') ?? ''
    if (
      values.map((i) => i.getAttribute('value')).join('\n') !== state.chosen.join('\n') ||
      values.length !== state.chosen.length
    ) {
      for (const i of values) i.remove()
      const disabled = root.hasAttribute('data-disabled')
      for (const v of state.chosen) {
        const i = document.createElement('input')
        i.setAttribute('type', 'hidden')
        i.setAttribute('name', name)
        i.setAttribute('value', v)
        if (disabled) i.setAttribute('disabled', '')
        root.append(i)
      }
    }
    if (state.open) {
      place(root, list)
      const a = activeId ? root.querySelector('.mc-option-active') : null
      a?.scrollIntoView({ block: 'nearest' })
    }
  }

  // Open upward when the room below the field is short and there is more above (never over the field).
  const place = (root: Element, list: Element): void => {
    const field = root.querySelector('.mc-field')
    if (!field) return
    const r = field.getBoundingClientRect()
    const below = document.documentElement.clientHeight - r.bottom
    const up = below < list.getBoundingClientRect().height && r.top > below
    root.toggleAttribute('data-up', up)
    // Read through a cast, not instanceof HTMLElement: the globals stay document and Element (the stand-in test's).
    ;(root as HTMLElement).style?.setProperty('--mc-up', `${(field as HTMLElement).offsetTop}px`)
  }

  const say = (root: Element, l: Live, text: string, later: boolean): void => {
    clearTimeout(l.timer)
    l.timer = undefined
    const status = root.querySelector('.mc-status')
    if (!status || text === '') return
    const put = () => {
      // Emptied first, so the same words said twice are announced twice.
      status.textContent = ''
      status.textContent = text
    }
    if (later) l.timer = setTimeout(put, SAY_MS)
    else put()
  }

  const send = (root: Element, a: McAction): McState => {
    const l = live(root)
    const next = reduce(l.model, l.state, a)
    if (next === l.state) return next
    const before = l.state.chosen
    l.state = next
    paint(root, l)
    say(root, l, next.said, a.type === 'type')
    // The chosen set changed (not the query, the list or the focus): tell the page, after the paint, with the whole set.
    if (next.chosen.length !== before.length || next.chosen.some((v, i) => v !== before[i]))
      root.dispatchEvent(
        new CustomEvent('ui:multi-combobox-change', {
          bubbles: true,
          detail: { name: root.getAttribute('data-name') ?? '', values: [...next.chosen] },
        }),
      )
    return next
  }

  const disabled = (root: Element) => root.hasAttribute('data-disabled')

  document.addEventListener('input', (e) => {
    const t = el(e.target)
    const root = rootOf(t)
    if (!root || !t?.classList.contains('mc-input') || disabled(root)) return
    send(root, { type: 'type', text: (t as HTMLInputElement).value })
  })

  document.addEventListener('keydown', (e) => {
    const t = el(e.target)
    const root = rootOf(t)
    if (!root || !t || disabled(root) || e.altKey || e.ctrlKey || e.metaKey) return
    if (t.classList.contains('mc-chip-remove')) return
    if (!t.classList.contains('mc-input')) return
    const input = t as HTMLInputElement
    const s = live(root).state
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
      // Home and End move in the list only when it is open and the caret is already at that end.
      case 'Home':
        if (s.open && atStart) a = { type: 'first' }
        break
      case 'End':
        if (s.open && atEnd) a = { type: 'last' }
        break
      case 'Enter':
        // An open list takes Enter, so it never submits the form under it.
        if (s.open) a = { type: 'enter' }
        break
      case 'Escape':
        if (s.open || s.query !== '') a = { type: 'escape' }
        break
      case 'Backspace':
        if (input.value === '' && s.chosen.length > 0) a = { type: 'backspace' }
        break
      case 'Tab':
        send(root, { type: 'close' })
        return
    }
    if (!a) return
    e.preventDefault()
    send(root, a)
  })

  // A press in the list keeps the focus (and a phone's keyboard) in the input.
  document.addEventListener('mousedown', (e) => {
    const t = el(e.target)
    if (t?.closest('.mc-listbox') && rootOf(t)) e.preventDefault()
  })

  document.addEventListener('click', (e) => {
    const t = el(e.target)
    const root = rootOf(t)
    if (!root || !t || disabled(root)) return
    const remove = t.closest('.mc-chip-remove')
    if (remove) {
      const chip = remove.closest('.mc-chip')
      const value = chip?.getAttribute('data-value')
      if (!chip || value == null) return
      // The focus goes to the next chip's button, or the input: never lost to the page.
      const after = chip.nextElementSibling?.querySelector<HTMLElement>('.mc-chip-remove')
      send(root, { type: 'remove', value })
      ;(after ?? inputOf(root))?.focus()
      return
    }
    const option = t.closest('.mc-option')
    if (option) {
      if (!option.hasAttribute('hidden'))
        send(root, { type: 'toggle', value: option.getAttribute('data-value') ?? '' })
      inputOf(root)?.focus()
      return
    }
    if (t.closest('.mc-field')) {
      send(root, { type: 'open' })
      inputOf(root)?.focus()
    }
  })

  // Focus leaving the control closes the list: Tab away, or a press anywhere else.
  document.addEventListener('focusout', (e) => {
    const root = rootOf(e.target)
    if (root && !root.contains(el(e.relatedTarget)) && lives.has(root))
      send(root, { type: 'close' })
  })
}

if (typeof document !== 'undefined') wire()
