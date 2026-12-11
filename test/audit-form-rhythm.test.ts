// form-rhythm (D-87), on boxes alone (no browser): each of the four measurements red, then green. The numbers are the
// rhythm tokens of tokens/geometry.json (stack 16, field 8), read through layoutScale like the audit does.
import { describe, expect, test } from 'vitest'
import * as tokens from '../dist/tokens.js'
import { formFindings, layoutScale } from '../src/audit/audit.ts'
import type { FormItem, FormObservation } from '../src/audit/page.ts'

const t = layoutScale(tokens.rhythm, tokens.space)
const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h })
/** A field: a 22 px label, `gap` px, a 44 px control, at `top`. */
const field = (name: string, top: number, gap = t.field, x = 0, w = 300): FormItem => ({
  selector: `div#${name}`,
  box: box(x, top, w, 22 + gap + 44),
  label: { selector: `label.${name}`, box: box(x, top, w, 22) },
  control: { selector: `input#${name}`, box: box(x, top + 22 + gap, w, 44) },
})
const bottom = (i: FormItem) => i.box.y + i.box.h
const form = (items: FormItem[], actions: FormObservation['actions'] = null): FormObservation => ({
  selector: 'form.step',
  items,
  actions,
})
const rules = (f: FormObservation) => formFindings([f], t).map((x) => x.expected)

describe('form-rhythm', () => {
  test('a rhythm without stack or field fails loudly, naming the token', () => {
    expect(() => layoutScale({ field: 8, flow: 24 }, tokens.space)).toThrow('rhythm.stack')
    expect(() => layoutScale({ stack: 16, flow: 24 }, tokens.space)).toThrow('rhythm.field')
  })

  test("the tokens it reads are the rhythm's stack (16) and field (8)", () => {
    expect([t.stack, t.field]).toEqual([16, 8])
  })

  test('green: fields one stack apart, the actions one stack under the last, a label at its field step', () => {
    const a = field('a', 0)
    const b = field('b', bottom(a) + t.stack)
    const actions = { selector: 'p.actions', box: box(0, bottom(b) + t.stack, 80, 44) }
    expect(formFindings([form([a, b], actions)], t)).toEqual([])
    expect(formFindings([form([a, b], actions)], t).every((f) => f.severity === 'error')).toBe(true)
  })

  test('a) a field flush under the one above: the gap is named in px with both elements', () => {
    const a = field('a', 0)
    const b = field('b', bottom(a))
    const f = formFindings([form([a, b])], t)
    expect(f.filter((x) => x.expected.startsWith('--rhythm-stack'))).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'form-rhythm', severity: 'error', selector: 'form.step' })
    expect(f[0]!.value).toBe('0px between fields: div#a | div#b')
    expect(f[0]!.note).toContain(
      "a form with a class gets ui's form rhythm only as .form or .stack (D-87)",
    )
  })

  test('a) one pixel of slack, not two', () => {
    const a = field('a', 0)
    expect(rules(form([a, field('b', bottom(a) + t.stack + 1)]))).toEqual([])
    expect(rules(form([a, field('b', bottom(a) + t.stack + 2)]))).toHaveLength(1)
  })

  test('b) the button flush under the last field is red; beside it (one row) is not', () => {
    const a = field('a', 0)
    expect(rules(form([a], { selector: 'button', box: box(0, bottom(a), 80, 44) }))).toEqual([
      '--rhythm-stack (16px) above the actions',
    ])
    expect(rules(form([a], { selector: 'button', box: box(320, 22 + t.field, 80, 44) }))).toEqual(
      [],
    )
    expect(
      rules(form([a], { selector: 'button', box: box(0, bottom(a) + t.stack, 80, 44) })),
    ).toEqual([])
  })

  test("c) a label read as the field above's: nearer the previous control than its own", () => {
    const a = field('a', 0)
    // The label of b starts 2 px under a, and sits the field step above its own control: the field step is 8, so it is fine
    // for the label, but the field above is only 2 px away, so the gap rule and the label rule both speak.
    const b = field('b', bottom(a) + 2)
    expect(rules(form([a, b]))).toContain('a label nearer its own control than the field above')
    // A label 20 px from its own control is red on its own account, with the field step named.
    const far = field('far', 0, 20)
    expect(rules(form([far]))).toEqual([`--rhythm-field (${t.field}px)`])
  })

  test('c) a label at the field step with a full stack above it is green', () => {
    const a = field('a', 0)
    expect(rules(form([a, field('b', bottom(a) + t.stack)]))).toEqual([])
  })

  test("d) rows of label+control pairs: a column's controls on one left edge", () => {
    const row = (top: number, x2: number): FormItem[] => [
      {
        selector: `div#r${top}a`,
        box: box(0, top, 120, 44),
        label: null,
        control: { selector: `input#r${top}a`, box: box(100, top, 100, 44) },
      },
      {
        selector: `div#r${top}b`,
        box: box(x2 - 20, top, 120, 44),
        label: null,
        control: { selector: `input#r${top}b`, box: box(x2, top, 100, 44) },
      },
    ]
    const aligned = form([...row(0, 300), ...row(60, 300)])
    expect(formFindings([aligned], t)).toEqual([])
    const off = formFindings([form([...row(0, 300), ...row(60, 340)])], t)
    expect(off).toHaveLength(1)
    expect(off[0]!.value).toBe('40px apart at the left edge (column 2): input#r0b | input#r60b')
    expect(off[0]!.expected).toBe('one left edge for a column of controls across rows')
  })

  // A label beside its control: a table row. (a) does not apply; the gaps between rows of one grid are equal.
  const pair = (name: string, top: number, x: number): FormItem => ({
    selector: `div#${name}`,
    box: box(x, top, 200, 44),
    label: { selector: `label.${name}`, box: box(x, top + 11, 80, 22) },
    control: { selector: `input#${name}`, box: box(x + 90, top, 110, 44) },
  })
  const grid = (tops: number[], cols = 2, breakAt: number[] = []) =>
    form(
      tops.flatMap((top, r) =>
        Array.from({ length: cols }, (_, c) => ({
          ...pair(`r${r}c${c}`, top, c * 220),
          ...(breakAt.includes(r) ? { breakAfter: true } : {}),
        })),
      ),
    )

  test('table rows: a compact 2-column and 4-column grid with 8px between rows is green', () => {
    expect(formFindings([grid([0, 52, 104, 156])], t)).toEqual([])
    expect(formFindings([grid([0, 52, 104], 4)], t)).toEqual([])
  })

  test('table rows: one gap 12px off is red, naming both rows and the px', () => {
    const f = formFindings([grid([0, 52, 108, 160])], t)
    expect(f).toHaveLength(1)
    expect(f[0]!.value).toBe('12px between rows, 8px before: div#r1c1 | div#r2c0')
    expect(f[0]!.expected).toBe('equal gaps between the rows of one grid')
  })

  test('table rows: something between two rows breaks the run, so the odd gap there is not a finding', () => {
    expect(formFindings([grid([0, 52, 150, 202], 2, [1])], t)).toEqual([])
  })

  test('a heading or note between two fields, or before the actions, is not measured across', () => {
    const a = { ...field('a', 0), breakAfter: true }
    const b = field('b', bottom(a) + 64)
    expect(formFindings([form([a, b])], t)).toEqual([])
    const last = field('c', 0)
    const actions = { selector: 'div.actions', box: box(0, bottom(last) + 52, 80, 44) }
    expect(formFindings([{ ...form([last], actions), breakBeforeActions: true }], t)).toEqual([])
    expect(formFindings([form([last], actions)], t)).toHaveLength(1)
  })

  test('a form with no fields, or one field and no actions, has nothing to measure', () => {
    expect(formFindings([], t)).toEqual([])
    expect(formFindings([form([])], t)).toEqual([])
    expect(formFindings([form([field('a', 0)])], t)).toEqual([])
  })

  // D-154: the multi-select's field box (.mc-field, data-control-box) holds chips and the input, 4 px padding and a hairline in.
  // The page observes the box as the control and the element that holds label, box and help as the field: green. Observed by the
  // input (the shape before the fix), the label is 13 px from it, 41 px under a row of chips, and the fields 21 px apart.
  test('a composite field is measured to its box, not to the input inside it', () => {
    const multi = (name: string, top: number, chipRows: number): FormItem => {
      const boxH = 2 + 8 + 34 + chipRows * (24 + 4)
      return {
        selector: `div#${name}`,
        box: box(0, top, 300, 22 + t.field + boxH),
        label: { selector: `label.${name}`, box: box(0, top, 300, 22) },
        control: {
          selector: `div#${name} > div.mc-field`,
          box: box(0, top + 22 + t.field, 300, boxH),
        },
      }
    }
    const byInput = (it: FormItem): FormItem => {
      const c = it.control!.box
      const inputY = c.y + 1 + 4 + (c.h - 44)
      return {
        ...it,
        box: box(0, it.box.y, 300, inputY + 34 - it.box.y),
        control: { selector: `input#${it.selector.slice(4)}-input`, box: box(5, inputY, 290, 34) },
      }
    }
    const a = multi('a', 0, 0)
    const b = multi('b', bottom(a) + t.stack, 1)
    const c = multi('c', bottom(b) + t.stack, 0)
    const actions = { selector: 'div.actions', box: box(0, bottom(c) + t.stack, 80, 44) }
    expect(formFindings([form([a, b, c], actions)], t)).toEqual([])
    const old = formFindings([form([a, b, c].map(byInput), actions)], t).map((f) => f.value)
    expect(old).toContain('13px from its label to its control: label.a | input#a-input')
    expect(old).toContain('41px from its label to its control: label.b | input#b-input')
    expect(old).toContain('21px between fields: div#a | div#b')
  })

  test('a finding appears once, however many times the same pair is seen', () => {
    const a = field('a', 0)
    const f = form([a, field('b', bottom(a))])
    expect(formFindings([f, f], t).length).toBe(formFindings([f], t).length)
  })
})
