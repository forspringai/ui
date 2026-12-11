// The keyboard and placement laws of the React Menu and Tabs (D-165), as src/roving.ts computes them. The components only
// apply these answers: test/react-menu.test.ts and test/react-tabs.test.ts drive them in a DOM.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { idPart, isTypeAhead, moveIndex, placePanel, typeAheadIndex } from '../src/roving.ts'

describe('moveIndex', () => {
  test('a menu: ArrowDown and ArrowUp step and wrap, Home and End go to the ends', () => {
    expect(moveIndex('ArrowDown', 0, 4, 'vertical')).toBe(1)
    expect(moveIndex('ArrowDown', 3, 4, 'vertical')).toBe(0)
    expect(moveIndex('ArrowUp', 0, 4, 'vertical')).toBe(3)
    expect(moveIndex('ArrowUp', 2, 4, 'vertical')).toBe(1)
    expect(moveIndex('Home', 2, 4, 'vertical')).toBe(0)
    expect(moveIndex('End', 0, 4, 'vertical')).toBe(3)
  })

  test('a menu ignores the sideways arrows, and a tab row the up and down ones', () => {
    expect(moveIndex('ArrowLeft', 1, 4, 'vertical')).toBeNull()
    expect(moveIndex('ArrowRight', 1, 4, 'vertical')).toBeNull()
    expect(moveIndex('ArrowUp', 1, 4, 'horizontal')).toBeNull()
    expect(moveIndex('ArrowDown', 1, 4, 'horizontal')).toBeNull()
    expect(moveIndex('a', 1, 4, 'horizontal')).toBeNull()
  })

  test('a tab row: ArrowRight is next, ArrowLeft previous, both wrap; right to left swaps them', () => {
    expect(moveIndex('ArrowRight', 5, 6, 'horizontal')).toBe(0)
    expect(moveIndex('ArrowLeft', 0, 6, 'horizontal')).toBe(5)
    expect(moveIndex('ArrowLeft', 2, 6, 'horizontal', true)).toBe(3)
    expect(moveIndex('ArrowRight', 0, 6, 'horizontal', true)).toBe(5)
  })

  test('from nowhere (no item focused) the next is the first and the previous the last; no items, no move', () => {
    expect(moveIndex('ArrowDown', -1, 3, 'vertical')).toBe(0)
    expect(moveIndex('ArrowUp', -1, 3, 'vertical')).toBe(2)
    expect(moveIndex('ArrowDown', 0, 0, 'vertical')).toBeNull()
  })

  test('next then previous is where it started, at any index of any length (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 40 }),
        fc.nat(),
        fc.constantFrom('vertical' as const, 'horizontal' as const),
        fc.boolean(),
        (count, i, o, rtl) => {
          const from = i % count
          const [next, prev] =
            o === 'vertical'
              ? ['ArrowDown', 'ArrowUp']
              : rtl
                ? ['ArrowLeft', 'ArrowRight']
                : ['ArrowRight', 'ArrowLeft']
          const to = moveIndex(next, from, count, o, rtl)!
          expect(to).toBeGreaterThanOrEqual(0)
          expect(to).toBeLessThan(count)
          expect(moveIndex(prev, to, count, o, rtl)).toBe(from)
        },
      ),
    )
  })
})

describe('type-ahead', () => {
  const labels = ['Åbn kunden', 'Omdøb', 'Opdater', 'Kopiér link', 'Slet kunden']

  test('a letter goes to the next item that starts with it, and again to the one after, wrapping', () => {
    expect(typeAheadIndex(labels, 0, 'o')).toBe(1)
    expect(typeAheadIndex(labels, 1, 'o')).toBe(2)
    expect(typeAheadIndex(labels, 2, 'oo')).toBe(1)
    expect(typeAheadIndex(labels, 4, 'å')).toBe(0)
  })

  test('a word typed fast finds the item that starts with it, the current one included; no match is null', () => {
    expect(typeAheadIndex(labels, 1, 'op')).toBe(2)
    expect(typeAheadIndex(labels, 2, 'opd')).toBe(2)
    expect(typeAheadIndex(labels, 0, 'SLET')).toBe(4)
    expect(typeAheadIndex(labels, 0, 'x')).toBeNull()
    expect(typeAheadIndex(labels, 0, '')).toBeNull()
  })

  test('a printable key types; Space, the named keys and a held modifier do not', () => {
    const k = (
      key: string,
      mod: Partial<{ ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {},
    ) => isTypeAhead({ key, ctrlKey: false, altKey: false, metaKey: false, ...mod })
    expect(k('a')).toBe(true)
    expect(k('ø')).toBe(true)
    expect(k(' ')).toBe(false)
    expect(k('Enter')).toBe(false)
    expect(k('ArrowDown')).toBe(false)
    expect(k('a', { ctrlKey: true })).toBe(false)
    expect(k('a', { metaKey: true })).toBe(false)
  })
})

describe('placePanel', () => {
  const view = { width: 1280, height: 800 }
  const trigger = { top: 100, bottom: 132, left: 200, right: 232 }
  const panel = { width: 240, height: 180 }

  test('under the trigger, the gap below it, its start edge on the trigger start edge', () => {
    expect(placePanel(trigger, panel, view, 4, 8)).toEqual({
      top: 136,
      left: 200,
      side: 'below',
      maxHeight: 800 - 8 - 136,
    })
  })

  test('flips above when the window has no room below and more above', () => {
    const low = { top: 700, bottom: 732, left: 200, right: 232 }
    const at = placePanel(low, panel, view, 4, 8)
    expect(at.side).toBe('above')
    expect(at.top).toBe(700 - 4 - 180)
    expect(at.top + panel.height).toBe(low.top - 4)
  })

  test('stays below when neither side has room and below has more, and takes the room it has (it scrolls)', () => {
    const at = placePanel(trigger, { width: 240, height: 2000 }, view, 4, 8)
    expect(at.side).toBe('below')
    expect(at.maxHeight).toBe(800 - 8 - 136)
  })

  test("lines up on the trigger's end edge when the start edge would run past the window", () => {
    const right = { top: 100, bottom: 132, left: 1230, right: 1262 }
    expect(placePanel(right, panel, view, 4, 8).left).toBe(1262 - 240)
  })

  test('right to left: the start edge is the right one', () => {
    expect(placePanel({ ...trigger, left: 600, right: 632 }, panel, view, 4, 8, true).left).toBe(
      632 - 240,
    )
  })

  test('always inside the window, within the trigger gap, and across the trigger (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 320, max: 1600 }),
        fc.integer({ min: 400, max: 1000 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.integer({ min: 120, max: 300 }),
        fc.integer({ min: 40, max: 360 }),
        (w, hgt, fx, fy, pw, ph) => {
          const size = 32
          const left = fx * (w - size)
          const top = fy * (hgt - size)
          const t = { top, bottom: top + size, left, right: left + size }
          const at = placePanel(t, { width: pw, height: ph }, { width: w, height: hgt }, 4, 8)
          const h = Math.min(ph, at.maxHeight)
          expect(at.left).toBeGreaterThanOrEqual(8 - 1e-9)
          expect(at.left + pw).toBeLessThanOrEqual(w - 8 + 1e-9)
          expect(at.top).toBeGreaterThanOrEqual(Math.min(8, t.top) - 1e-9)
          expect(at.top + h).toBeLessThanOrEqual(Math.max(hgt - 8, t.bottom) + 1e-9)
          // never further from the trigger than the gap, on the side it chose
          if (at.side === 'below') expect(at.top).toBeCloseTo(t.bottom + 4)
          else expect(at.top + h).toBeCloseTo(t.top - 4)
          // shares some of the trigger's inline span
          expect(Math.min(at.left + pw, t.right) - Math.max(at.left, t.left)).toBeGreaterThan(0)
        },
      ),
    )
  })
})

test('idPart: no space and no clash between values', () => {
  expect(idPart('overblik')).toBe('overblik')
  expect(idPart('a b')).not.toMatch(/\s/)
  fc.assert(
    fc.property(fc.string(), fc.string(), (a, b) => {
      if (a !== b) expect(idPart(a)).not.toBe(idPart(b))
      expect(idPart(a)).toMatch(/^[A-Za-z0-9_-]*$/)
    }),
  )
})

describe('the new React exports are in the docs', () => {
  const usage = readFileSync(join(import.meta.dirname, '..', 'docs', 'usage.md'), 'utf8')
  test.each([
    'Menu',
    'MenuTrigger',
    'MenuItem',
    'MenuSeparator',
    'Tabs',
    'TabList',
    'Tab',
    'TabPanel',
  ])('%s', (n) => {
    expect(usage).toMatch(new RegExp('`' + n + '[`(<]'))
  })
})
