// The platform's refs kind (a field holding several record ids) drawn with multiCombobox() (D-187). The platform maps its rows
// { id, title: string | null } to { value: id, label: title ?? '' } and the kit's D-154 wire rules apply. This file pins the four
// rules the platform leans on; it changes no kit behaviour.

import { describe, expect, test } from 'vitest'
import { multiCombobox } from '../src/html.ts'
import { createModel, initState, reduce } from '../src/scripts/multi-combobox.ts'

type Ref = { id: string; title: string | null }

const REFS: Ref[] = [
  { id: 'rec_a1', title: 'Acme Corp' },
  { id: 'rec_b2', title: 'Beta Ltd' },
  { id: 'rec_c3', title: null },
  { id: 'rec_d4', title: '   ' },
  { id: 'rec_e5', title: 'Echo' },
]

const toOptions = (refs: Ref[]) => refs.map((r) => ({ value: r.id, label: r.title ?? '' }))

const draw = (o: { selected?: string[]; max?: number; refs?: Ref[] } = {}) =>
  String(
    multiCombobox({
      name: 'customers',
      label: 'Customers',
      lang: 'en',
      options: toOptions(o.refs ?? REFS),
      ...(o.selected ? { selected: o.selected } : {}),
      ...(o.max ? { max: o.max } : {}),
    }),
  )

const hidden = (h: string) =>
  [...h.matchAll(/<input type="hidden" name="customers" value="([^"]*)">/g)].map((m) => m[1])

describe('refs contract (D-187): options = refs, value = id', () => {
  test('1. one hidden input per chosen id, in the order of choice: the whole set (replace, not patch)', () => {
    expect(hidden(draw({ selected: ['rec_e5', 'rec_a1', 'rec_b2'] }))).toEqual([
      'rec_e5',
      'rec_a1',
      'rec_b2',
    ])
    expect(hidden(draw())).toEqual([])
    const m = createModel(toOptions(REFS))
    const s = reduce(m, reduce(m, initState(m, ['rec_b2']), { type: 'toggle', value: 'rec_e5' }), {
      type: 'toggle',
      value: 'rec_a1',
    })
    expect(s.chosen).toEqual(['rec_b2', 'rec_e5', 'rec_a1'])
    expect(reduce(m, s, { type: 'remove', value: 'rec_b2' }).chosen).toEqual(['rec_e5', 'rec_a1'])
  })

  test('2. a null or blank title is drawn as the id, marked unnamed, and the status says the id', () => {
    const h = draw({ selected: ['rec_c3', 'rec_d4'] })
    for (const id of ['rec_c3', 'rec_d4']) {
      expect(h).toMatch(
        new RegExp(`<li class="mc-option mc-option-unnamed" id="[^"]*" [^>]*data-value="${id}"`),
      )
      expect(h).toContain(
        `<li class="mc-chip mc-chip-unnamed" data-value="${id}"><span class="mc-chip-label" data-mono>${id}</span>`,
      )
    }
    expect(h.match(/mc-option-unnamed/g)).toHaveLength(2)
    const m = createModel(toOptions(REFS))
    expect(reduce(m, initState(m), { type: 'toggle', value: 'rec_c3' }).said).toBe(
      'rec_c3 selected, 1 selected',
    )
  })

  test('3. duplicate ids keep the first, repeats in selected are dropped, never above max', () => {
    const dup = draw({
      refs: [...REFS, { id: 'rec_a1', title: 'Acme again' }],
      selected: ['rec_a1', 'rec_b2', 'rec_a1'],
    })
    expect(dup).not.toContain('Acme again')
    expect(hidden(dup)).toEqual(['rec_a1', 'rec_b2'])
    expect(hidden(draw({ max: 2, selected: ['rec_a1', 'rec_b2', 'rec_e5'] }))).toEqual([
      'rec_a1',
      'rec_b2',
    ])
    const m = createModel(toOptions(REFS), 2)
    expect(initState(m, ['rec_a1', 'rec_a1', 'rec_b2', 'rec_e5']).chosen).toEqual([
      'rec_a1',
      'rec_b2',
    ])
  })

  test("4. a chosen id that is NOT in options is dropped (today's behaviour): a replace-submit would delete it", () => {
    const stored = ['rec_a1', 'rec_gone', 'rec_e5']
    const h = draw({ selected: stored })
    expect(hidden(h)).toEqual(['rec_a1', 'rec_e5'])
    expect(h).not.toContain('rec_gone')
    expect(initState(createModel(toOptions(REFS)), stored).chosen).toEqual(['rec_a1', 'rec_e5'])
    // The platform's rule: every currently chosen ref is in options, also one the list would otherwise filter out.
    const kept = draw({ selected: stored, refs: [...REFS, { id: 'rec_gone', title: 'Closed' }] })
    expect(hidden(kept)).toEqual(stored)
  })
})
