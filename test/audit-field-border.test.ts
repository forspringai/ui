// field-border (D-265) on observations alone: a field edge under 3:1 against its ground is red, the kit's own colours are green.
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { fieldBorders } from '../src/audit/audit.ts'
import type { FieldEdgeObservation } from '../src/audit/page.ts'
import { rgb } from '../src/color.ts'

const hexToRgb = (h: string) => rgb(h).map((c) => c * 255) as [number, number, number]

import { MODES, model } from '../src/emit.ts'

const m = model(join(import.meta.dirname, '..', 'tokens'))
const edge = (o: Partial<FieldEdgeObservation> = {}): FieldEdgeObservation => ({
  selector: 'input#a',
  edge: [138, 135, 128],
  ground: [255, 255, 255],
  from: 'border',
  ...o,
})

describe('field-border', () => {
  test('the old line-strong edge on a white card is red, naming the ratio and both colours', () => {
    const f = fieldBorders([edge({ edge: [193, 189, 181] })])
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ rule: 'field-border', severity: 'error', selector: 'input#a' })
    expect(f[0]!.value).toBe('1.87:1 (border #c1bdb5 on #ffffff)')
    expect(f[0]!.expected).toBe('at least 3:1')
  })

  test('a field with no border whose fill is the page colour is red, and says it is the fill', () => {
    const f = fieldBorders([edge({ from: 'fill', edge: [243, 241, 236], ground: [255, 255, 255] })])
    expect(f).toHaveLength(1)
    expect(f[0]!.value).toContain('fill')
  })

  test('an edge at 3:1 or more, and an edge the audit cannot measure (an image behind), are green', () => {
    expect(fieldBorders([edge()])).toEqual([])
    expect(fieldBorders([edge({ ground: null })])).toEqual([])
    expect(fieldBorders([edge({ edge: null })])).toEqual([])
  })

  // The kit's own role colours, as the page paints them: red on the old token, green on the new one.
  describe.each(MODES)('%s: the input role on the card and the page', (mode) => {
    for (const s of ['card', 'background']) {
      test(s, () => {
        const f = fieldBorders([
          edge({ edge: hexToRgb(m.colors['input']![mode]), ground: hexToRgb(m.colors[s]![mode]) }),
        ])
        expect(f).toEqual([])
      })
    }
  })
})
