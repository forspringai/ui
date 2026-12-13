// The multi-select combobox (D-154): the pure model in src/scripts/multi-combobox.ts, the markup multiCombobox() draws, and
// MULTI_COMBOBOX_SCRIPT's wiring run against a stand-in for the page (the way test/button-state.test.ts runs BUTTON_SCRIPT), with
// a clock that runs when told. The real-browser keyboard test is test/multi-combobox-browser.test.ts (another worker's, not here).

import { describe, expect, test } from 'vitest'
import { MULTI_COMBOBOX_SCRIPT, multiCombobox, multiComboboxScript } from '../src/html.ts'
import {
  blocked,
  createModel,
  DEFAULT_WORDS,
  fold,
  initState,
  type McAction,
  type McModel,
  type McOption,
  type McState,
  matches,
  reduce,
  SHOWN_MAX,
  textOf,
  view,
} from '../src/scripts/multi-combobox.ts'

const PEOPLE: McOption[] = [
  { value: 'ines', label: 'Ines Holm' },
  { value: 'mette', label: 'Mette Bak' },
  { value: 'ole', label: 'Ole Ærø' },
  { value: 'anna', label: 'Anna Holm', hint: 'Acme' },
  { value: 'gone', label: 'Gone Person', disabled: true },
  { value: 'x-1', label: '  ' },
]

const run = (m: McModel, s: McState, ...actions: McAction[]) =>
  actions.reduce((acc, a) => reduce(m, acc, a), s)

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

describe('filter: case- and accent-insensitive, prefix and word match', () => {
  test('fold drops case and accents, and spells æ ø as ae o', () => {
    expect(fold('Ærø Øst Café')).toBe('aero ost cafe')
  })
  test('a prefix of the text or of a word matches; the middle of a word does not', () => {
    expect(matches('Ines Holm', 'in')).toBe(true)
    expect(matches('Ines Holm', 'HOL')).toBe(true)
    expect(matches('Ines Holm', 'ines h')).toBe(true)
    expect(matches('Ole Ærø', 'aero')).toBe(true)
    expect(matches('Ines Holm', 'olm')).toBe(false)
    expect(matches('anything', '   ')).toBe(true)
  })
  test('chosen options stay in the list, marked, so they can be unselected there', () => {
    const m = createModel(PEOPLE)
    const s = initState(m, ['ines'])
    expect(view(m, 'in').shown.map((o) => o.value)).toEqual(['ines'])
    expect(s.chosen).toEqual(['ines'])
  })
  test('at most SHOWN_MAX matches are shown and the rest are counted', () => {
    const many = Array.from({ length: 500 }, (_, i) => ({ value: `v${i}`, label: `Item ${i}` }))
    const m = createModel(many)
    expect(view(m, '')).toMatchObject({ more: 400 })
    expect(view(m, '').shown).toHaveLength(SHOWN_MAX)
    expect(view(m, 'item 49').shown.map((o) => o.value)).toEqual([
      'v49',
      ...Array.from({ length: 10 }, (_, i) => `v${490 + i}`),
    ])
  })
})

describe('options and the starting selection', () => {
  test('a later duplicate value is dropped; the first stands', () => {
    const m = createModel([
      { value: 'a', label: 'First' },
      { value: 'a', label: 'Second' },
    ])
    expect(m.options).toEqual([{ value: 'a', label: 'First' }])
  })
  test('a blank label falls back to the value, never blank', () => {
    expect(textOf({ value: 'x-1', label: '  ' })).toBe('x-1')
    expect(textOf({ value: 'x-1', label: 'Named' })).toBe('Named')
  })
  test('unknown and repeated values are dropped, and no more than max are kept', () => {
    const m = createModel(PEOPLE, 2)
    expect(initState(m, ['nobody', 'ines', 'ines', 'mette', 'ole']).chosen).toEqual([
      'ines',
      'mette',
    ])
  })
  test('no options, one option: nothing throws and the empty list says so', () => {
    const empty = createModel([])
    const s = run(
      empty,
      initState(empty),
      { type: 'type', text: 'a' },
      { type: 'next' },
      { type: 'enter' },
      { type: 'backspace' },
    )
    expect(s).toMatchObject({ chosen: [], active: -1, open: true })
    const one = createModel([{ value: 'o', label: 'Only' }])
    expect(run(one, initState(one), { type: 'next' }, { type: 'enter' }).chosen).toEqual(['o'])
  })
})

describe('keys: the active option, Enter, Backspace, Escape', () => {
  const m = createModel(PEOPLE)
  const s0 = initState(m)
  test('typing opens the list with no active option and counts the results', () => {
    expect(reduce(m, s0, { type: 'type', text: 'o' })).toMatchObject({
      open: true,
      active: -1,
      query: 'o',
      said: '1 result',
    })
    expect(reduce(m, s0, { type: 'type', text: 'zz' }).said).toBe('No matches')
    expect(reduce(m, s0, { type: 'type', text: '' }).said).toBe('6 results')
  })
  test('ArrowDown opens at the first, ArrowUp at the last; both wrap at the ends', () => {
    expect(run(m, s0, { type: 'next' })).toMatchObject({ open: true, active: 0 })
    expect(run(m, s0, { type: 'prev' })).toMatchObject({ open: true, active: 5 })
    expect(run(m, s0, { type: 'next' }, { type: 'prev' }).active).toBe(5)
    expect(run(m, s0, { type: 'prev' }, { type: 'next' }).active).toBe(0)
  })
  test('Home and End move only in an open list', () => {
    expect(run(m, s0, { type: 'last' })).toBe(s0)
    expect(run(m, s0, { type: 'next' }, { type: 'last' }).active).toBe(5)
    expect(run(m, s0, { type: 'prev' }, { type: 'first' }).active).toBe(0)
  })
  test('Enter toggles the active option, keeps the list open, clears the text and stays on the option', () => {
    const s = run(m, s0, { type: 'type', text: 'mett' }, { type: 'next' }, { type: 'enter' })
    expect(s).toMatchObject({
      chosen: ['mette'],
      query: '',
      open: true,
      active: 1,
      said: 'Mette Bak selected, 1 selected',
    })
    const again = reduce(m, s, { type: 'enter' })
    expect(again).toMatchObject({ chosen: [], said: 'Mette Bak removed, 0 selected' })
  })
  test('Enter with no active option, or a closed list, changes nothing', () => {
    expect(run(m, s0, { type: 'enter' })).toBe(s0)
    const typed = run(m, s0, { type: 'type', text: 'i' })
    expect(reduce(m, typed, { type: 'enter' }).chosen).toEqual([])
  })
  test('Backspace on empty text removes exactly the last chosen; with text, or none chosen, nothing', () => {
    const s = { ...initState(m, ['ole', 'ines', 'mette']) }
    expect(reduce(m, s, { type: 'backspace' })).toMatchObject({
      chosen: ['ole', 'ines'],
      said: 'Mette Bak removed, 2 selected',
    })
    expect(reduce(m, { ...s, query: 'x' }, { type: 'backspace' }).chosen).toEqual([
      'ole',
      'ines',
      'mette',
    ])
    expect(reduce(m, s0, { type: 'backspace' })).toBe(s0)
  })
  test('Escape closes the list; a second Escape clears the text', () => {
    const typed = run(m, s0, { type: 'type', text: 'in' })
    const once = reduce(m, typed, { type: 'escape' })
    expect(once).toMatchObject({ open: false, query: 'in', active: -1 })
    expect(reduce(m, once, { type: 'escape' })).toMatchObject({ open: false, query: '' })
  })
  test('the active index always stays inside what is shown', () => {
    let s = s0
    const steps: McAction[] = [
      { type: 'next' },
      { type: 'next' },
      { type: 'type', text: 'o' },
      { type: 'prev' },
      { type: 'last' },
      { type: 'type', text: 'zzz' },
      { type: 'next' },
      { type: 'type', text: '' },
      { type: 'prev' },
      { type: 'enter' },
      { type: 'backspace' },
    ]
    for (const a of steps) {
      s = reduce(m, s, a)
      const n = view(m, s.query).shown.length
      expect(s.active).toBeGreaterThanOrEqual(-1)
      expect(s.active).toBeLessThan(Math.max(n, 1))
      if (n === 0 || !s.open) expect(s.active).toBe(-1)
    }
  })
})

describe('toggle: no duplicates, never above max, never an unknown or disabled value', () => {
  test('toggling twice gives back the same chosen set', () => {
    const m = createModel(PEOPLE)
    const s = initState(m, ['ole'])
    const twice = run(m, s, { type: 'toggle', value: 'ines' }, { type: 'toggle', value: 'ines' })
    expect(twice.chosen).toEqual(['ole'])
  })
  test('an unknown value changes nothing', () => {
    const m = createModel(PEOPLE)
    const s = initState(m)
    expect(reduce(m, s, { type: 'toggle', value: 'nobody' })).toBe(s)
    expect(reduce(m, s, { type: 'remove', value: 'nobody' })).toBe(s)
  })
  test('a disabled option never enters', () => {
    const m = createModel(PEOPLE)
    expect(reduce(m, initState(m), { type: 'toggle', value: 'gone' }).chosen).toEqual([])
  })
  test('at max the others are blocked and the status says why; removing one frees them', () => {
    const m = createModel(PEOPLE, 2)
    const s = run(
      m,
      initState(m),
      { type: 'toggle', value: 'ines' },
      { type: 'toggle', value: 'ole' },
    )
    expect(s.chosen).toEqual(['ines', 'ole'])
    expect(s.said).toBe('Ole Ærø selected, 2 selected. At most 2')
    expect(blocked(m, s.chosen, PEOPLE[1]!)).toBe(true)
    expect(blocked(m, s.chosen, PEOPLE[0]!)).toBe(false)
    const tried = reduce(m, s, { type: 'toggle', value: 'mette' })
    expect(tried.chosen).toEqual(['ines', 'ole'])
    expect(tried.said).toBe('At most 2')
    const freed = run(m, s, { type: 'remove', value: 'ines' }, { type: 'toggle', value: 'mette' })
    expect(freed.chosen).toEqual(['ole', 'mette'])
  })
  test('an option with a blank label is named by its value in the status', () => {
    const m = createModel(PEOPLE)
    expect(reduce(m, initState(m), { type: 'toggle', value: 'x-1' }).said).toBe(
      'x-1 selected, 1 selected',
    )
  })
  test('a long random walk never emits a duplicate, an unknown value, or more than max', () => {
    const m = createModel(PEOPLE, 3)
    const values = [...PEOPLE.map((o) => o.value), 'nobody']
    let s = initState(m)
    let seed = 7
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % n
    }
    const kinds = [
      'toggle',
      'remove',
      'next',
      'prev',
      'enter',
      'backspace',
      'escape',
      'type',
    ] as const
    for (let i = 0; i < 2000; i++) {
      const k = kinds[rnd(kinds.length)]!
      const a: McAction =
        k === 'toggle' || k === 'remove'
          ? { type: k, value: values[rnd(values.length)]! }
          : k === 'type'
            ? { type: 'type', text: ['', 'o', 'in', 'zz', 'a'][rnd(5)]! }
            : { type: k }
      s = reduce(m, s, a)
      expect(new Set(s.chosen).size).toBe(s.chosen.length)
      expect(s.chosen.length).toBeLessThanOrEqual(3)
      for (const v of s.chosen) expect(['ines', 'mette', 'ole', 'anna', 'x-1']).toContain(v)
    }
  })
})

// ---------------------------------------------------------------------------------------------
// The markup
// ---------------------------------------------------------------------------------------------

describe('multiCombobox(): the markup contract', () => {
  const h = String(
    multiCombobox({
      name: 'people',
      label: 'People',
      lang: 'en',
      help: 'Who works on it',
      placeholder: 'Type a name',
      options: [
        ...PEOPLE,
        { value: 'ines', label: 'Ines again' },
        { value: 'q "x" y', label: '<b>Bold</b> & co' },
      ],
      selected: ['mette', 'nobody', 'x-1', 'mette'],
    }),
  )
  test('the root, label, field, chips, input, listbox, help and status', () => {
    expect(h).toMatch(/^<div class="multi-combobox" data-multi-combobox="" data-name="people"/)
    expect(h).toContain('<label class="mc-label" for="people-input">People</label>')
    expect(h).toContain(
      '<div class="mc-field" data-control-box><ul class="mc-chips" aria-label="People, selected">',
    )
    expect(h).toContain(
      '<input class="mc-input" id="people-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="people-list" aria-haspopup="listbox" aria-describedby="people-help people-status" autocomplete="off" placeholder="Type a name">',
    )
    expect(h).toContain(
      '<ul class="mc-listbox" id="people-list" role="listbox" aria-multiselectable="true" aria-label="People" hidden>',
    )
    expect(h).toContain('<p class="mc-help" id="people-help">Who works on it</p>')
    expect(h).toContain(
      '<p class="mc-status visually-hidden" id="people-status" role="status" aria-live="polite"></p>',
    )
  })
  test('chosen values: a chip with a named remove button and a hidden input each, in order; unknown and repeats dropped', () => {
    expect(
      [...h.matchAll(/<input type="hidden" name="people" value="([^"]*)">/g)].map((m) => m[1]),
    ).toEqual(['mette', 'x-1'])
    expect(h).toContain(
      '<li class="mc-chip" data-value="mette"><span class="mc-chip-label">Mette Bak</span><button type="button" class="mc-chip-remove" aria-label="Remove Mette Bak">',
    )
    expect(h).toContain(
      'id="people-opt-mette" role="option" aria-selected="true" data-value="mette"',
    )
    expect(h).toContain(
      'id="people-opt-ines" role="option" aria-selected="false" data-value="ines"',
    )
  })
  test('a blank label is drawn as its value and marked unnamed, in the list and the chip', () => {
    expect(h).toContain('<li class="mc-option mc-option-unnamed" id="people-opt-x-1"')
    expect(h).toContain(
      '<li class="mc-chip mc-chip-unnamed" data-value="x-1"><span class="mc-chip-label" data-mono>x-1</span>',
    )
  })
  test('labels are escaped, values with quotes and spaces are safe, ids hold no space', () => {
    expect(h).toContain('<span class="mc-option-label">&lt;b&gt;Bold&lt;/b&gt; &amp; co</span>')
    expect(h).toContain('data-value="q &quot;x&quot; y"')
    expect(h).toContain('id="people-opt-q_20_22x_22_20y"')
    expect(h).not.toContain('<b>Bold')
  })
  test('a duplicate value is drawn once, the first', () => {
    expect(h.match(/data-value="ines"/g)).toHaveLength(1)
    expect(h).not.toContain('Ines again')
  })
  test('disabled options carry aria-disabled; the hint is drawn', () => {
    expect(h).toContain('aria-disabled="true" data-disabled data-value="gone"')
    expect(h).toContain('<span class="mc-option-hint">Acme</span>')
  })
  test("the script's words are the English table, and Danish by default", () => {
    const words = JSON.parse(
      (h.match(/data-words="([^"]*)"/)![1] ?? '').replace(/&quot;/g, '"').replace(/&amp;/g, '&'),
    )
    expect(words).toEqual(DEFAULT_WORDS)
    const da = String(
      multiCombobox({ name: 'p', label: 'Personer', options: PEOPLE, selected: ['ines'] }),
    )
    expect(da).toContain('aria-label="Fjern Ines Holm"')
    expect(da).toContain('aria-label="Personer, valgte"')
  })
  test('max: the others are disabled and the list says why', () => {
    const at = String(
      multiCombobox({
        name: 'p',
        label: 'P',
        lang: 'en',
        options: PEOPLE,
        selected: ['ines', 'ole', 'mette'],
        max: 2,
      }),
    )
    expect([...at.matchAll(/type="hidden" name="p" value="([^"]*)"/g)].map((m) => m[1])).toEqual([
      'ines',
      'ole',
    ])
    expect(at).toContain(
      'id="p-opt-mette" role="option" aria-selected="false" aria-disabled="true"',
    )
    expect(at).toContain('<li class="mc-limit" role="presentation">At most 2</li>')
    expect(at).toContain('data-max="2"')
  })
  test('no options: the empty line shows; 500 options: all drawn, 100 shown, the rest counted', () => {
    expect(String(multiCombobox({ name: 'e', label: 'E', lang: 'en', options: [] }))).toContain(
      '<li class="mc-empty" role="presentation">No matches</li>',
    )
    const many = String(
      multiCombobox({
        name: 'm',
        label: 'M',
        lang: 'en',
        options: Array.from({ length: 500 }, (_, i) => ({ value: `v${i}`, label: `Item ${i}` })),
      }),
    )
    expect(many.match(/role="option"/g)).toHaveLength(500)
    expect(many.match(/role="option"[^>]* hidden>/g)).toHaveLength(400)
    expect(many).toContain('<li class="mc-more" role="presentation">400 more: type to narrow</li>')
  })
  test('disabled: the input, the remove buttons and the values; required: the input until one is chosen', () => {
    const off = String(
      multiCombobox({ name: 'd', label: 'D', options: PEOPLE, selected: ['ines'], disabled: true }),
    )
    expect(off).toContain('data-name="d" data-disabled data-words=')
    expect(off).toMatch(/class="mc-input"[^>]* disabled/)
    expect(off).toContain('class="mc-chip-remove" aria-label="Fjern Ines Holm" disabled')
    expect(off).toContain('value="ines" disabled')
    expect(
      String(multiCombobox({ name: 'r', label: 'R', options: PEOPLE, required: true })),
    ).toMatch(/class="mc-input"[^>]* required/)
    const some = String(
      multiCombobox({ name: 'r', label: 'R', options: PEOPLE, required: true, selected: ['ines'] }),
    )
    expect(some).not.toMatch(/class="mc-input"[^>]* required/)
    expect(some).toContain('<span class="field-mark">(påkrævet)</span>')
  })
  test('a control without a name is refused; the id comes from the name', () => {
    expect(() => multiCombobox({ name: 'p', label: '  ', options: [] })).toThrow(/label/)
    expect(String(multiCombobox({ name: 'tags[]', label: 'T', options: [] }))).toContain(
      'id="tags---input"',
    )
    expect(String(multiCombobox({ name: '1x', label: 'T', options: [] }))).toContain(
      'id="mc-1x-input"',
    )
    expect(String(multiCombobox({ name: 'p', id: 'own', label: 'T', options: [] }))).toContain(
      'id="own-input"',
    )
  })
  test('multiComboboxScript() writes the script with the nonce', () => {
    expect(String(multiComboboxScript('abc'))).toBe(
      `<script nonce="abc">${MULTI_COMBOBOX_SCRIPT}</script>`,
    )
    expect(MULTI_COMBOBOX_SCRIPT).not.toMatch(/^\s*(export|import)\b/m)
  })
})

// ---------------------------------------------------------------------------------------------
// The wiring, on a stand-in page
// ---------------------------------------------------------------------------------------------

const VOID = new Set(['input', 'br', 'img', 'meta', 'link', 'hr'])
const unent = (s: string) =>
  s.replace(
    /&(lt|gt|quot|#39|amp);/g,
    (_, e) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' })[e as string]!,
  )

type Sent = {
  type: string
  bubbles: boolean
  detail: { name: string; values: string[] }
  on: FakeEl
}
type Doc = { activeElement: FakeEl | null; sent: Sent[] }

/** The stand-in's CustomEvent: the page script builds one and the root's dispatchEvent records it. */
class FakeCustomEvent {
  type: string
  bubbles: boolean
  detail: Sent['detail']
  constructor(type: string, init: { bubbles?: boolean; detail: Sent['detail'] }) {
    this.type = type
    this.bubbles = init.bubbles ?? false
    this.detail = init.detail
  }
}

// A selector's parse, kept: the 5000-option test asks for the same few selectors thousands of times.
const PARSED = new Map<string, RegExpMatchArray>()

class FakeEl {
  tag: string
  attrs = new Map<string, string>()
  children: (FakeEl | FakeText)[] = []
  parent: FakeEl | null = null
  value = ''
  selectionStart: number | null = 0
  selectionEnd: number | null = 0
  content: FakeEl | null = null
  doc: Doc
  constructor(tag: string, doc: Doc) {
    this.tag = tag
    this.doc = doc
    if (tag === 'template') this.content = new FakeEl('#fragment', doc)
  }
  dispatchEvent(e: FakeCustomEvent) {
    this.doc.sent.push({ type: e.type, bubbles: e.bubbles, detail: e.detail, on: this })
    return true
  }
  getAttribute(a: string) {
    return this.attrs.get(a) ?? null
  }
  setAttribute(a: string, v: string) {
    this.attrs.set(a, String(v))
    if (a === 'value' && this.tag === 'input') this.value = String(v)
  }
  removeAttribute(a: string) {
    this.attrs.delete(a)
  }
  hasAttribute(a: string) {
    return this.attrs.has(a)
  }
  toggleAttribute(a: string, force?: boolean) {
    const on = force ?? !this.attrs.has(a)
    if (on) this.attrs.set(a, '')
    else this.attrs.delete(a)
    return on
  }
  get classList() {
    const list = () => (this.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
    return {
      contains: (c: string) => list().includes(c),
      toggle: (c: string, force?: boolean) => {
        const has = list().includes(c)
        const on = force ?? !has
        const next = on ? (has ? list() : [...list(), c]) : list().filter((x) => x !== c)
        this.setAttribute('class', next.join(' '))
        return on
      },
    }
  }
  get textContent(): string {
    return this.children.map((c) => c.textContent).join('')
  }
  set textContent(t: string) {
    this.replaceChildren(...(t === '' ? [] : [new FakeText(t)]))
  }
  get elements(): FakeEl[] {
    return this.children.filter((c): c is FakeEl => c instanceof FakeEl)
  }
  get firstElementChild(): FakeEl | null {
    return this.elements[0] ?? null
  }
  get nextElementSibling(): FakeEl | null {
    const sibs = this.parent?.elements ?? []
    return sibs[sibs.indexOf(this) + 1] ?? null
  }
  // One compound selector: tag, #id, .class, [attr] and [attr="v"], in any mix.
  matches(sel: string): boolean {
    let m = PARSED.get(sel)
    if (!m) {
      const parsed = sel.match(/^([a-z]*)(?:#([\w-]+))?((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/)
      if (!parsed) throw new Error(`stand-in: selector not supported: ${sel}`)
      m = parsed
      PARSED.set(sel, m)
    }
    if (m[1] && m[1] !== this.tag) return false
    if (m[2] && this.getAttribute('id') !== m[2]) return false
    for (const c of (m[3] ?? '').split('.').filter(Boolean))
      if (!this.classList.contains(c)) return false
    for (const [, name, v] of (m[4] ?? '').matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g))
      if (!this.hasAttribute(name!) || (v !== undefined && this.getAttribute(name!) !== v))
        return false
    return true
  }
  *descendants(): Generator<FakeEl> {
    for (const c of this.elements) {
      yield c
      yield* c.descendants()
    }
  }
  querySelectorAll(sel: string) {
    return [...this.descendants()].filter((e) => e.matches(sel))
  }
  // The first match only: stops walking at it (the real one does too).
  querySelector(sel: string) {
    for (const e of this.descendants()) if (e.matches(sel)) return e
    return null
  }
  closest(sel: string) {
    for (let e: FakeEl | null = this; e; e = e.parent)
      if (e.tag !== '#fragment' && e.matches(sel)) return e
    return null
  }
  contains(n: unknown) {
    for (let e = n as FakeEl | null; e; e = e.parent) if (e === this) return true
    return false
  }
  append(...nodes: (FakeEl | FakeText)[]) {
    for (const n of nodes) {
      if (n instanceof FakeEl) n.remove()
      n.parent = this
      this.children.push(n)
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this)
    this.parent = null
  }
  replaceChildren(...nodes: (FakeEl | FakeText)[]) {
    for (const c of this.children) c.parent = null
    this.children = []
    this.append(...nodes)
  }
  cloneNode(deep?: boolean): FakeEl {
    const c = new FakeEl(this.tag, this.doc)
    for (const [k, v] of this.attrs) c.attrs.set(k, v)
    c.value = this.value
    if (deep)
      for (const ch of this.children)
        c.append(ch instanceof FakeEl ? ch.cloneNode(true) : new FakeText(ch.text))
    return c
  }
  focus() {
    this.doc.activeElement = this
  }
  getBoundingClientRect() {
    return { top: 100, bottom: 144, height: 200 }
  }
  scrollIntoView() {}
}

class FakeText {
  text: string
  parent: FakeEl | null = null
  constructor(t: string) {
    this.text = t
  }
  get textContent() {
    return this.text
  }
}

/** Our own helpers' markup into a stand-in tree (the subset they write: quoted attributes, void inputs, self-closed paths). */
function parse(markup: string, doc: Doc): FakeEl {
  const top = new FakeEl('#fragment', doc)
  const stack: FakeEl[] = [top]
  const at = () => {
    const e = stack[stack.length - 1]!
    return e.content ?? e
  }
  for (const [tok, close, tag, rest] of markup.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>|[^<]+/g)) {
    if (!tag) {
      at().append(new FakeText(unent(tok)))
      continue
    }
    if (close) {
      stack.pop()
      continue
    }
    const e = new FakeEl(tag, doc)
    for (const [, k, v] of (rest ?? '').matchAll(/([\w:-]+)(?:="([^"]*)")?/g))
      e.setAttribute(k!, unent(v ?? ''))
    at().append(e)
    if (!VOID.has(tag) && !(rest ?? '').endsWith('/')) stack.push(e)
  }
  return top
}

function page(markup: string) {
  const doc: Doc = { activeElement: null, sent: [] }
  const listeners: Record<string, ((e: unknown) => void)[]> = {}
  let next = 1
  let now = 0
  const timers = new Map<number, { at: number; f: () => void }>()
  const body = parse(markup, doc)
  const outside = new FakeEl('button', doc)
  body.append(outside)
  const document = {
    createElement: (t: string) => new FakeEl(t, doc),
    addEventListener: (type: string, f: (e: unknown) => void) => (listeners[type] ??= []).push(f),
    documentElement: { clientHeight: 800 },
  }
  new Function(
    'document',
    'Element',
    'CustomEvent',
    'setTimeout',
    'clearTimeout',
    MULTI_COMBOBOX_SCRIPT,
  )(
    document,
    FakeEl,
    FakeCustomEvent,
    (f: () => void, ms = 0) => {
      timers.set(next, { at: now + ms, f })
      return next++
    },
    (id: number) => void timers.delete(id),
  )
  const advance = (ms: number) => {
    now += ms
    for (const [id, t] of [...timers].sort((a, b) => a[1].at - b[1].at))
      if (t.at <= now) {
        timers.delete(id)
        t.f()
      }
  }
  const fire = (type: string, target: FakeEl, extra: Record<string, unknown> = {}) => {
    const ev = {
      type,
      target,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
      ...extra,
    }
    for (const f of listeners[type] ?? []) f(ev)
    return ev
  }
  const $ = (sel: string) => body.querySelector(sel)!
  const $$ = (sel: string) => body.querySelectorAll(sel)
  const input = $('.mc-input')
  const type = (text: string) => {
    input.value = text
    input.selectionStart = input.selectionEnd = text.length
    return fire('input', input)
  }
  const key = (k: string) => fire('keydown', input, { key: k })
  const shown = () =>
    $$('.mc-option')
      .filter((o) => !o.hasAttribute('hidden'))
      .map((o) => o.getAttribute('data-value'))
  const chips = () => $$('.mc-chip').map((c) => c.getAttribute('data-value'))
  const values = () => $$('input[type="hidden"]').map((c) => c.getAttribute('value'))
  const status = () => $('.mc-status').textContent
  const open = () => !$('.mc-listbox').hasAttribute('hidden')
  input.focus()
  return {
    doc,
    $,
    $$,
    input,
    type,
    key,
    fire,
    advance,
    shown,
    chips,
    values,
    status,
    open,
    outside,
  }
}

const drawn = (o: Partial<Parameters<typeof multiCombobox>[0]> = {}) =>
  String(multiCombobox({ name: 'people', label: 'People', lang: 'en', options: PEOPLE, ...o }))

describe('the wiring on a stand-in page', () => {
  test('typing filters and opens the list; the result count is said once typing pauses', () => {
    const p = page(drawn())
    p.type('in')
    expect(p.open()).toBe(true)
    expect(p.input.getAttribute('aria-expanded')).toBe('true')
    expect(p.shown()).toEqual(['ines'])
    expect(p.status()).toBe('')
    p.type('o')
    p.advance(499)
    expect(p.status()).toBe('')
    p.advance(1)
    expect(p.status()).toBe('1 result')
    p.type('zz')
    p.advance(500)
    expect(p.status()).toBe('No matches')
    expect(p.$('.mc-empty').hasAttribute('hidden')).toBe(false)
  })
  test('ArrowDown and Enter pick: chip, hidden input, aria-selected, list open, text cleared, said at once', () => {
    const p = page(drawn())
    p.type('mett')
    expect(p.key('ArrowDown').defaultPrevented).toBe(true)
    expect(p.input.getAttribute('aria-activedescendant')).toBe('people-opt-mette')
    expect(p.key('Enter').defaultPrevented).toBe(true)
    expect(p.chips()).toEqual(['mette'])
    expect(p.values()).toEqual(['mette'])
    expect(p.$('input[type="hidden"]').getAttribute('name')).toBe('people')
    expect(p.$('#people-opt-mette').getAttribute('aria-selected')).toBe('true')
    expect(p.open()).toBe(true)
    expect(p.input.value).toBe('')
    expect(p.status()).toBe('Mette Bak selected, 1 selected')
    const chip = p.$('.mc-chip')
    expect(chip.querySelector('.mc-chip-label')!.textContent).toBe('Mette Bak')
    expect(chip.querySelector('.mc-chip-remove')!.getAttribute('aria-label')).toBe(
      'Remove Mette Bak',
    )
  })
  test('Enter on a closed list is left to the form; ArrowUp wraps to the last', () => {
    const p = page(drawn())
    expect(p.key('Enter').defaultPrevented).toBe(false)
    p.key('ArrowUp')
    expect(p.input.getAttribute('aria-activedescendant')).toBe('people-opt-x-1')
    p.key('ArrowDown')
    expect(p.input.getAttribute('aria-activedescendant')).toBe('people-opt-ines')
  })
  test('Home and End move in the list only with the caret at that end', () => {
    const p = page(drawn())
    p.type('o')
    p.input.selectionStart = p.input.selectionEnd = 1
    expect(p.key('Home').defaultPrevented).toBe(false)
    p.input.selectionStart = p.input.selectionEnd = 0
    expect(p.key('Home').defaultPrevented).toBe(true)
    expect(p.input.getAttribute('aria-activedescendant')).toBe('people-opt-ole')
  })
  test('Backspace on empty text removes the last chip and says so; Delete never removes', () => {
    const p = page(drawn({ selected: ['ines', 'ole'] }))
    expect(p.key('Delete').defaultPrevented).toBe(false)
    expect(p.chips()).toEqual(['ines', 'ole'])
    expect(p.key('Backspace').defaultPrevented).toBe(true)
    expect(p.chips()).toEqual(['ines'])
    expect(p.values()).toEqual(['ines'])
    expect(p.status()).toBe('Ole Ærø removed, 1 selected')
    p.type('x')
    expect(p.key('Backspace').defaultPrevented).toBe(false)
    expect(p.chips()).toEqual(['ines'])
  })
  test("a chip's remove button removes it, and the focus goes to the next chip's button, then the input", () => {
    const p = page(drawn({ selected: ['ines', 'ole', 'mette'] }))
    const [first, , last] = p.$$('.mc-chip-remove')
    p.fire('click', first!)
    expect(p.chips()).toEqual(['ole', 'mette'])
    expect(p.doc.activeElement).toBe(p.$$('.mc-chip-remove')[0])
    expect(p.status()).toBe('Ines Holm removed, 2 selected')
    p.fire('click', last!)
    expect(p.chips()).toEqual(['ole'])
    expect(p.doc.activeElement).toBe(p.input)
  })
  test('Escape closes; a second Escape clears the text', () => {
    const p = page(drawn())
    p.type('in')
    expect(p.key('Escape').defaultPrevented).toBe(true)
    expect(p.open()).toBe(false)
    expect(p.input.value).toBe('in')
    p.key('Escape')
    expect(p.input.value).toBe('')
    expect(p.key('Escape').defaultPrevented).toBe(false)
  })
  test('a tap on an option toggles it, the list stays open and the input keeps the focus; a press there does not blur', () => {
    const p = page(drawn())
    p.fire('click', p.$('.mc-field'))
    expect(p.open()).toBe(true)
    const opt = p.$('#people-opt-anna').querySelector('.mc-option-label')!
    expect(p.fire('mousedown', opt).defaultPrevented).toBe(true)
    p.fire('click', opt)
    expect(p.chips()).toEqual(['anna'])
    expect(p.open()).toBe(true)
    expect(p.doc.activeElement).toBe(p.input)
    p.fire('click', opt)
    expect(p.chips()).toEqual([])
  })
  test('focus leaving the control closes the list; Tab closes it', () => {
    const p = page(drawn())
    p.type('o')
    p.fire('focusout', p.input, { relatedTarget: p.outside })
    expect(p.open()).toBe(false)
    p.type('o')
    p.fire('focusout', p.input, { relatedTarget: p.$('.mc-listbox') })
    expect(p.open()).toBe(true)
    p.key('Tab')
    expect(p.open()).toBe(false)
  })
  test('at max the other options are aria-disabled and the limit line shows', () => {
    const p = page(drawn({ max: 2, selected: ['ines'] }))
    p.fire('click', p.$('#people-opt-ole'))
    expect(p.$('#people-opt-mette').getAttribute('aria-disabled')).toBe('true')
    expect(p.$('.mc-limit').hasAttribute('hidden')).toBe(false)
    expect(p.status()).toBe('Ole Ærø selected, 2 selected. At most 2')
    p.fire('click', p.$('#people-opt-mette'))
    expect(p.chips()).toEqual(['ines', 'ole'])
    expect(p.status()).toBe('At most 2')
    p.key('Backspace')
    expect(p.$('#people-opt-mette').hasAttribute('aria-disabled')).toBe(false)
  })
  test('required follows the chosen set; a disabled control ignores everything', () => {
    const p = page(drawn({ required: true }))
    expect(p.input.hasAttribute('required')).toBe(true)
    p.key('ArrowDown')
    p.key('Enter')
    expect(p.input.hasAttribute('required')).toBe(false)
    const off = page(drawn({ disabled: true, selected: ['ines'] }))
    off.key('Backspace')
    off.fire('click', off.$('.mc-chip-remove'))
    off.type('o')
    expect(off.chips()).toEqual(['ines'])
    expect(off.open()).toBe(false)
  })
  test('an unnamed option picked from the page gets a chip named by its value', () => {
    const p = page(drawn())
    p.fire('click', p.$('#people-opt-x-1'))
    const chip = p.$('.mc-chip')
    expect(chip.classList.contains('mc-chip-unnamed')).toBe(true)
    expect(chip.querySelector('.mc-chip-label')!.textContent).toBe('x-1')
    expect(p.status()).toBe('x-1 selected, 1 selected')
  })
  test('5000 options: 30 type actions and 10 picks scale linearly, with no Array.find over the options', () => {
    // Load-proof (the old test held a 4 s wall clock and failed on a loaded CI machine): the property is "no work per option
    // per key that grows with the options squared", so the run is measured at 1000 and at 5000 options in the same test, the
    // best of several runs each (a load spike hits one run, not all), and compared: linear work costs about 5x, the old O(n^2)
    // code about 25x. A wall clock only backstops a hang. The Array.find count is exact and needs no clock.
    const work = (N: number) => {
      const options = Array.from({ length: N }, (_, i) => ({ value: `v${i}`, label: `Item ${i}` }))
      const p = page(drawn({ options }))
      const realFind = Array.prototype.find
      let bigFinds = 0
      Array.prototype.find = function (this: unknown[], ...args: Parameters<typeof realFind>) {
        if (this.length >= N) bigFinds++
        return realFind.apply(this, args)
      } as typeof realFind
      const t0 = performance.now()
      try {
        for (let i = 0; i < 30; i++) p.type(i % 2 === 0 ? `Item ${i * 7}` : 'Ite')
        for (let i = 0; i < 10; i++) {
          p.type(`Item ${i * 11 + 1}`)
          p.key('ArrowDown')
          p.key('Enter')
        }
      } finally {
        Array.prototype.find = realFind
      }
      const ms = performance.now() - t0
      expect(bigFinds).toBe(0)
      expect(p.chips()).toHaveLength(10)
      expect(p.values()).toHaveLength(10)
      return ms
    }
    const best = (N: number, runs: number) =>
      Math.min(...Array.from({ length: runs }, () => work(N)))
    const small = best(1000, 3)
    const big = best(5000, 3)
    // 5x the options: linear is about 5x the time, n^2 about 25x; 15 leaves room for noise, a hang is caught by the backstop.
    expect(big / Math.max(small, 1)).toBeLessThan(15)
    expect(big).toBeLessThan(30_000)
  }, 60_000)
})

describe('multiCombobox(): error (D-184)', () => {
  const base = { name: 'people', label: 'People', lang: 'en', options: PEOPLE } as const
  test('error given: aria-invalid, p.field-error, described by help, error, status; box marked', () => {
    const h = String(multiCombobox({ ...base, help: 'Who', error: 'Pick at least one' }))
    expect(h).toContain('aria-describedby="people-help people-error people-status"')
    expect(h).toContain('aria-invalid="true"')
    expect(h).toContain('<p class="field-error" id="people-error">Pick at least one</p>')
    expect(h).toContain('<div class="mc-field" data-control-box data-invalid>')
    expect(h.indexOf('people-help"')).toBeLessThan(h.indexOf('id="people-error"'))
    expect(h.indexOf('id="people-error"')).toBeLessThan(h.indexOf('id="people-status"'))
  })
  test('no error: no aria-invalid, no field-error, no data-invalid', () => {
    const h = String(multiCombobox({ ...base, help: 'Who' }))
    expect(h).not.toContain('aria-invalid')
    expect(h).not.toContain('field-error')
    expect(h).not.toContain('data-invalid')
    expect(h).toContain('aria-describedby="people-help people-status"')
  })
})

describe('ui:multi-combobox-change', () => {
  test('every change of the chosen set sends one bubbling event with the whole set, equal to the hidden inputs', () => {
    const p = page(drawn({ selected: ['ines'] }))
    const root = p.$('[data-multi-combobox]')
    const check = (n: number) => {
      expect(p.doc.sent).toHaveLength(n)
      const e = p.doc.sent[n - 1]!
      expect(e.type).toBe('ui:multi-combobox-change')
      expect(e.bubbles).toBe(true)
      expect(e.on).toBe(root)
      expect(e.detail).toEqual({ name: 'people', values: p.values() })
    }
    p.type('mett')
    p.key('ArrowDown')
    p.key('Enter')
    check(1)
    expect(p.doc.sent[0]!.detail.values).toEqual(['ines', 'mette'])
    p.fire('click', p.$$('.mc-chip-remove')[0]!)
    check(2)
    expect(p.doc.sent[1]!.detail.values).toEqual(['mette'])
    p.key('Backspace')
    check(3)
    expect(p.doc.sent[2]!.detail.values).toEqual([])
  })
  test('a step that leaves the set alone sends nothing: typing, a refusal by max, a disabled option', () => {
    const p = page(drawn({ selected: ['ines', 'ole'], max: 2 }))
    p.type('mett')
    p.key('ArrowDown')
    p.key('Enter')
    expect(p.values()).toEqual(['ines', 'ole'])
    p.fire('click', p.$('#people-opt-mette'))
    p.type('gone')
    p.fire('click', p.$('#people-opt-gone'))
    p.key('Escape')
    expect(p.doc.sent).toEqual([])
  })
})
