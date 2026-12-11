// field-shape on observations alone: each property red, then green, and the tokens it reads (a missing one throws).
import { describe, expect, test } from 'vitest'
import * as tokens from '../dist/tokens.js'
import { fieldScale, fieldShapes } from '../src/audit/audit.ts'
import type { FieldObservation } from '../src/audit/page.ts'

const t = fieldScale(tokens)
const input = (o: Partial<FieldObservation> = {}): FieldObservation => ({
  selector: 'input#a',
  kind: 'input',
  list: false,
  height: t.control,
  radius: t.radius,
  border: 1,
  font: t.body,
  padX: t.padX,
  ...o,
})

describe('field-shape', () => {
  test('the sizes are the tokens', () => {
    expect(t).toEqual({
      control: 44,
      small: 32,
      touch: 44,
      // D-155: the control radius, a field's and a button's (it was the input's 8)
      radius: 3,
      border: 1,
      padX: 12,
      body: 15,
      smallText: 13,
      textarea: 128,
    })
  })

  test('a missing token throws, naming it', () => {
    expect(() => fieldScale({ ...tokens, control: { 'height-small': 32, touch: 44 } })).toThrow(
      'control.height',
    )
    expect(() => fieldScale({ ...tokens, radius: { button: 3, input: 3 } })).toThrow(
      'radius.control',
    )
    expect(() => fieldScale({ ...tokens, space: { '3': 12 } })).toThrow('space.16')
  })

  test("ui's default and small fields are green, on a desktop and on a phone", () => {
    expect(fieldShapes([input(), input({ height: t.small, font: t.smallText })], t, false)).toEqual(
      [],
    )
    expect(fieldShapes([input()], t, true)).toEqual([])
    expect(
      fieldShapes(
        [
          input({ kind: 'textarea', height: 150 }),
          input({ kind: 'select', list: true, height: 90 + 44 }),
        ],
        t,
        false,
      ),
    ).toEqual([])
  })

  test('a small field is a miss on a phone, where the floor is 44', () => {
    const f = fieldShapes([input({ height: t.small })], t, true)
    expect(f.map((x) => x.value)).toEqual(['height 32px'])
  })

  test('each property names itself, measured and expected', () => {
    const f = fieldShapes(
      [input({ height: 36, radius: 6, border: 2, font: 14, padX: 8 })],
      t,
      false,
    )
    expect(f.map((x) => x.value)).toEqual([
      'height 36px',
      'radius 6px',
      'border 2px',
      'font-size 14px',
      'padding-inline-start 8px',
    ])
    expect(
      f.every(
        (x) => x.rule === 'field-shape' && x.severity === 'warning' && x.selector === 'input#a',
      ),
    ).toBe(true)
    expect(f[1]!.expected).toBe('3px (--radius-control)')
  })

  test('a textarea is held to its min-height, not an exact one', () => {
    expect(
      fieldShapes([input({ kind: 'textarea', height: 100 })], t, false).map((x) => x.value),
    ).toEqual(['min-height 100px'])
  })
})
