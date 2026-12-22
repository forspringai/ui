// The audit's decisions on measurements: the rule functions over plain values.

import { describe, expect, test } from 'vitest'
import * as tokens from '../dist/tokens.js'
import {
  dedupe,
  findings,
  layoutFindings,
  layoutScale,
  marketingLadder,
  oklabL,
  popoverFindings,
  primitives,
  RICH_SLOTS,
  rowInsetFindings,
} from '../src/audit/audit.ts'
import type { LayoutObservations } from '../src/audit/page.ts'
import type { Finding } from '../src/audit/types.ts'

describe('rules on measurements', () => {
  const sc = {
    sizes: [11, 12, 13, 14, 15, 16, 18, 21, 30, 40],
    h1: [30, 40] as [number, number],
    radii: [0, 3, 6, 8, 10],
    palette: [[252, 252, 250]] as [number, number, number][],
    allowSpacing: [6],
  }
  const box = (o: object) => ({
    selector: 'div',
    gsi: false,
    radii: ['0px', '0px', '0px', '0px'],
    spacing: [],
    colours: [],
    ...o,
  })
  const run = (o: object, scale: Parameters<typeof findings>[1] = sc) =>
    findings(
      { texts: [], boxes: [], smallTargets: [], primaries: [], fonts: [], slots: [], ...o },
      scale,
      1280,
    )

  test('radius: pills, 50% and the four tokens pass; anything else fails', () => {
    expect(run({ boxes: [box({ radii: ['999px', '50%', '3px', '10px 6px'] })] })).toEqual([])
    expect(
      run({ boxes: [box({ radii: ['4px', '0px', '25%', '0px'] })] }).map((f) => f.value),
    ).toEqual(['4px 25%'])
  })

  test('spacing: multiples of 4 (negative too) and the allowlist pass', () => {
    expect(
      run({
        boxes: [
          box({
            spacing: [
              { prop: 'margin-top', px: -4 },
              { prop: 'gap', px: 6 },
              { prop: 'padding-left', px: 64 },
            ],
          }),
        ],
      }),
    ).toEqual([])
    expect(
      run({ boxes: [box({ spacing: [{ prop: 'padding-left', px: 7.5 }] })] }).map((f) => f.value),
    ).toEqual(['7.5px'])
  })

  test("type: h1 is fluid between its steps, other text is not; Google's button keeps Roboto", () => {
    const text = (o: object) => ({
      selector: 'p',
      size: 15,
      weight: 400,
      family: 'Archivo',
      h1: false,
      gsi: false,
      disabled: false,
      fg: [20, 21, 26, 1],
      bg: [252, 252, 250],
      ...o,
    })
    expect(run({ texts: [text({ h1: true, size: 34.5 })] })).toEqual([])
    expect(run({ texts: [text({ size: 34.5 })] }).map((f) => f.rule)).toEqual(['font-size'])
    expect(run({ texts: [text({ gsi: true, family: 'Roboto GSI', size: 14 })] })).toEqual([])
    expect(run({ texts: [text({ family: 'Roboto' })] }).map((f) => f.note)).toEqual([
      "Roboto belongs inside Google's button (.gsi) only",
    ])
  })

  test('type: the marketing ladder is on scale only when asked for, its fluid steps as ranges (D-29)', () => {
    const text = (o: object) => ({
      selector: 'p',
      size: 15,
      weight: 400,
      family: 'Archivo',
      h1: false,
      gsi: false,
      disabled: false,
      fg: [20, 21, 26, 1],
      bg: [252, 252, 250],
      ...o,
    })
    const ladder = marketingLadder(tokens.text.marketing)
    expect(ladder.ranges).toEqual([
      [30, 36],
      [48, 72],
    ])
    const marketing = {
      ...sc,
      sizes: [...new Set([...sc.sizes, ...ladder.sizes])].sort((x, y) => x - y),
      ranges: ladder.ranges,
      marketing: true,
    }
    const texts = [20, 24, 33.28, 60].map((size) => text({ size }))
    expect(run({ texts }, marketing)).toEqual([])
    expect(run({ texts }).map((f) => f.value)).toEqual(['20px', '24px', '33.28px', '60px'])
    // Between the ranges is still off scale.
    expect(run({ texts: [text({ size: 42 })] }, marketing).map((f) => f.expected)).toEqual([
      '11, 12, 13, 14, 15, 16, 18, 20, 21, 24, 30, 36, 40, 48, 72 px, 30 to 36 px, 48 to 72 px',
    ])
  })

  test("primitives: a slot's own token, the small size, the touch floor on a phone, a pill (D-33)", () => {
    const rich = {
      radius: tokens.radius,
      control: tokens.control,
      space: tokens.space,
      text: tokens.text,
    }
    const slot = (o: object) => ({
      selector: 'button',
      slot: 'button',
      size: 'default',
      radii: ['3px', '3px', '3px', '3px'],
      minHeight: 44,
      height: 44,
      fontSize: 15,
      ...o,
    })
    const check = (o: object, width = 1280) =>
      primitives([slot(o)], rich, width).map((f) => `${f.value} / ${f.expected}`)
    expect(check({})).toEqual([])
    // A 6px radius is a token, so the generic rule passes it; on a button it is the card's.
    expect(check({ radii: ['6px', '6px', '6px', '6px'] })).toEqual([
      'border-radius 6px / 3px (--radius-control)',
    ])
    expect(check({ size: 'sm', minHeight: 32, height: 32, fontSize: 13 })).toEqual([])
    expect(check({ size: 'icon-sm', minHeight: 32, height: 32, fontSize: 13 })).toEqual([])
    expect(check({ size: 'sm', minHeight: 32, height: 32, fontSize: 13 }, 380)).toEqual([
      'min-height 32px, 32px tall / min-height 44px (--control-touch, on a phone)',
    ])
    // A min-height can be right while a fixed height under it is not, and the other way round.
    expect(check({ height: 36 })).toEqual([
      'min-height 44px, 36px tall / min-height 44px (--control-height)',
    ])
    expect(check({ minHeight: 48, height: 48 })).toEqual([
      'min-height 48px, 48px tall / min-height 44px (--control-height)',
    ])
    expect(
      check({
        slot: 'badge',
        size: null,
        radii: ['33554400px', '33554400px', '33554400px', '33554400px'],
        minHeight: 20,
        height: 20,
        fontSize: 11,
      }),
    ).toEqual([])
    expect(
      check({
        slot: 'badge',
        size: null,
        radii: ['50%', '50%', '50%', '50%'],
        minHeight: 20,
        height: 20,
        fontSize: 11,
      }),
    ).toEqual(['border-radius 50% / a pill (999px)'])
    // A slot the family does not fix is the app's.
    expect(
      check({ slot: 'card-header', radii: ['4px', '0px', '0px', '0px'], fontSize: 17 }),
    ).toEqual([])
    expect(Object.keys(RICH_SLOTS)).toContain('dialog-content')
  })

  test('primitives are checked only under --rich-app', () => {
    const slots = [
      {
        selector: 'button',
        slot: 'button',
        size: null,
        radii: ['8px', '8px', '8px', '8px'],
        minHeight: 36,
        height: 36,
        fontSize: 14,
      },
    ]
    expect(run({ slots })).toEqual([])
    const rich = {
      ...sc,
      rich: {
        radius: tokens.radius,
        control: tokens.control,
        space: tokens.space,
        text: tokens.text,
      },
    }
    expect(run({ slots }, rich).map((f) => f.rule)).toEqual(['primitive', 'primitive', 'primitive'])
  })

  test('contrast: large text needs 3:1, alpha is composited, disabled text is exempt', () => {
    const text = (o: object) => ({
      selector: 'p',
      size: 15,
      weight: 400,
      family: 'Archivo',
      h1: false,
      gsi: false,
      disabled: false,
      bg: [255, 255, 255],
      ...o,
    })
    // #949494 on white is 3.03:1.
    expect(run({ texts: [text({ fg: [148, 148, 148, 1], size: 30 })] })).toEqual([])
    expect(run({ texts: [text({ fg: [148, 148, 148, 1] })] }).map((f) => f.rule)).toEqual([
      'contrast',
    ])
    expect(run({ texts: [text({ fg: [0, 0, 0, 0.3] })] }).map((f) => f.rule)).toEqual(['contrast'])
    expect(run({ texts: [text({ fg: [148, 148, 148, 1], disabled: true })] })).toEqual([])
  })

  test('dedupe counts repeats and puts errors first', () => {
    const f = (severity: Finding['severity']): Finding => ({
      rule: 'spacing',
      severity,
      selector: 'li',
      value: '6px',
      expected: '',
      note: '',
    })
    expect(dedupe([f('review'), f('error'), f('error')])).toEqual([
      { ...f('error'), count: 2 },
      f('review'),
    ])
  })
})

describe('layout rules on measurements (D-41, D-42)', () => {
  const t = layoutScale(tokens.rhythm, tokens.space)
  const none: LayoutObservations = {
    controls: [],
    composite: [],
    texts: [],
    stacks: [],
    regions: [],
    clips: [],
    forms: [],
  }
  const run = (o: Partial<LayoutObservations>) => layoutFindings({ ...none, ...o }, t)
  const b = (x: number, y: number, w: number, h: number) => ({ x, y, w, h })

  test('the thresholds come from the rhythm and space tokens', () => {
    expect(t.rhythm).toEqual([4, 8, 16, 24, 48])
    expect(t.space).toEqual([4, 8, 12, 16, 20, 24, 28, 32, 40, 44, 48, 64])
    expect(t.minGap).toBe(8)
    expect([t.anchorGap, t.fillStep, t.borderStep]).toEqual([8, 0.02, 0.04])
  })

  test('control-gap: 8px apart passes, side by side or stacked; touching, overlapping and 4px fail, one finding per pair', () => {
    const pair = (second: ReturnType<typeof b>) =>
      run({
        controls: [
          { selector: 'button.a', box: b(0, 0, 80, 44) },
          { selector: 'button.b', box: second },
        ],
      })
    expect(pair(b(88, 0, 80, 44))).toEqual([])
    expect(pair(b(0, 52, 80, 44))).toEqual([])
    // Saves in different containers count too: only the boxes matter.
    expect(pair(b(0, 44, 120, 44)).map((f) => [f.rule, f.selector, f.value])).toEqual([
      ['control-gap', 'button.a | button.b', 'touching (0px, one above the other)'],
    ])
    expect(pair(b(84, 0, 80, 44)).map((f) => f.value)).toEqual(['4px apart, side by side'])
    expect(pair(b(70, 10, 80, 44)).map((f) => f.value)).toEqual([
      'overlapping (-10px, overlapping)',
    ])
    // Diagonal neighbours overlap on neither axis.
    expect(pair(b(82, 46, 80, 44))).toEqual([])
  })

  test("control-gap: a composite's parts are one control", () => {
    const controls = [
      { selector: 'input', box: b(0, 0, 200, 44) },
      { selector: 'button.clear', box: b(160, 6, 32, 32) },
    ]
    expect(run({ controls }).length).toBe(1)
    expect(run({ controls, composite: [[0, 1]] })).toEqual([])
  })

  test('control-text-centre: the ink (cap top to baseline) in the middle of the padding box; above and below within 1px; several lines use their union; an error', () => {
    const text = (top: number, bottom: number, lines = 1) => ({
      selector: 'summary',
      inkTop: top,
      inkBottom: bottom,
      lines,
      boxTop: 1,
      boxBottom: 31,
    })
    // 11 above, 10 below: half a pixel off, the closest whole pixels allow.
    expect(run({ texts: [text(12, 21)] })).toEqual([])
    expect(run({ texts: [text(11, 21)] })).toEqual([])
    // D-81: macOS Chromium's 11.1 above and 10 below for ui's bar summary (0.55 px off) passes, as on Linux; a
    // label 1.5 px apart passes; a whole pixel off (9 above, 11 below, below) still fails.
    expect(
      run({
        texts: [
          { selector: 'summary', inkTop: 12.1, inkBottom: 22, lines: 1, boxTop: 1, boxBottom: 32 },
        ],
      }),
    ).toEqual([])
    expect(
      run({
        texts: [
          { selector: 'summary', inkTop: 12.5, inkBottom: 21, lines: 1, boxTop: 1, boxBottom: 31 },
        ],
      }),
    ).toEqual([])
    // Peter's day chip (D-42): 8 above, 12 below in a 31px box.
    const chip = run({
      texts: [{ selector: 'a.chip', inkTop: 8, inkBottom: 19, lines: 1, boxTop: 0, boxBottom: 31 }],
    })
    expect(chip.map((f) => [f.severity, f.value])).toEqual([
      ['error', '8px above the label, 12px below'],
    ])
    expect(run({ texts: [text(10, 20)] }).map((f) => f.value)).toEqual([
      '9px above the label, 11px below',
    ])
    expect(run({ texts: [text(4, 22, 2)] }).map((f) => f.value)).toEqual([
      '3px above the label, 9px below (2 lines)',
    ])
  })

  test("off-scale: a gap on the space scale (within 1px) or none passes; 36px fails; a grid's or shared-out gaps are not measured; an error", () => {
    const pair = (gap: number, laidOut = false, axis: 'block' | 'inline' = 'block') =>
      run({
        stacks: [
          {
            selector: 'div.s',
            axis,
            laidOut,
            children: [
              { selector: 'a', box: b(0, 0, 100, 20), autoBefore: false, autoAfter: false },
              axis === 'block'
                ? {
                    selector: 'b',
                    box: b(0, 20 + gap, 100, 20),
                    autoBefore: false,
                    autoAfter: false,
                  }
                : {
                    selector: 'b',
                    box: b(100 + gap, 0, 100, 20),
                    autoBefore: false,
                    autoAfter: false,
                  },
            ],
          },
        ],
      }).filter((f) => f.rule === 'off-scale')
    expect(pair(0)).toEqual([])
    expect(pair(16)).toEqual([])
    expect(pair(16.8)).toEqual([])
    expect(pair(17.2, false, 'inline').map((f) => [f.severity, f.value])).toEqual([
      ['error', '17.2px between a and b'],
    ])
    expect(pair(36).map((f) => f.value)).toEqual(['36px between a and b'])
    expect(pair(36, true)).toEqual([])
  })

  test('clip: cut, spill and viewport findings say what and where; errors', () => {
    const f = run({
      clips: [
        { selector: 'div.name', kind: 'cut', by: 12.5, sides: ['end'], text: 'Bager Holmen ApS' },
        { selector: 'a.chip', kind: 'spill', by: 3, sides: ['bottom'], text: 'Mon 17' },
        { selector: 'div.table', kind: 'viewport', by: 40, sides: ['end'], text: '' },
        { selector: 'div.day-grid', kind: 'scroll', by: 212, sides: ['bottom'], text: '' },
      ],
    })
    expect(f.map((x) => [x.rule, x.severity, x.selector, x.value])).toEqual([
      ['clip', 'error', 'div.name', '"Bager Holmen ApS" cut by 12.5px at the end'],
      ['clip', 'error', 'a.chip', '"Mon 17" out of its box by 3px at the bottom'],
      ['clip', 'error', 'div.table', "40px past the window's end"],
      ['clip', 'error', 'div.day-grid', '212px more below, and nothing shows it'],
    ])
  })

  test('stack-rhythm: equal gaps pass, rhythm tokens pass, one odd gap fails naming both neighbours', () => {
    const stack = (...ys: [number, number][]) => ({
      selector: 'main',
      axis: 'block' as const,
      laidOut: false,
      children: ys.map(([y, h], i) => ({
        selector: `p${i}`,
        box: b(0, y, 300, h),
        autoBefore: false,
        autoAfter: false,
      })),
    })
    expect(run({ stacks: [stack([0, 20], [32, 20], [64, 20])] })).toEqual([])
    expect(run({ stacks: [stack([0, 40], [56, 20], [100, 20], [144, 30])] })).toEqual([])
    expect(run({ stacks: [stack([0, 40], [56, 20], [88, 20])] }).map((f) => f.value)).toEqual([
      '12px between p1 and p2',
    ])
  })

  test("stack-rhythm: an auto margin's far end and another line of a wrapped row are not rhythm gaps", () => {
    const row = {
      selector: 'div.actions',
      axis: 'inline' as const,
      laidOut: false,
      children: [
        { selector: 'a', box: b(0, 0, 80, 44), autoBefore: false, autoAfter: false },
        { selector: 'b', box: b(88, 0, 80, 44), autoBefore: false, autoAfter: false },
        { selector: 'c', box: b(600, 0, 80, 44), autoBefore: true, autoAfter: false },
        { selector: 'd', box: b(0, 52, 80, 44), autoBefore: false, autoAfter: false },
      ],
    }
    expect(run({ stacks: [row] })).toEqual([])
  })

  describe('surface-distinct', () => {
    const paper: [number, number, number] = [246, 246, 244]
    const region = (o: object) => ({
      selector: 'div.card',
      fill: null,
      behind: paper,
      border: null,
      ...o,
    })

    test("a fill 0.02 L from the surface behind passes; today's white on the old paper fails without its border", () => {
      expect(oklabL([255, 255, 255]) - oklabL(paper)).toBeGreaterThan(0.025)
      expect(run({ regions: [region({ fill: [255, 255, 255] })] })).toEqual([])
      const old: [number, number, number] = [252, 252, 250]
      expect(
        run({ regions: [region({ fill: [255, 255, 255], behind: old })] }).map((f) => f.rule),
      ).toEqual(['surface-distinct'])
    })

    test("(1) the surface behind is what the page measured: a card on a card's ground is measured against it", () => {
      expect(
        run({ regions: [region({ fill: [255, 255, 255], behind: [255, 255, 255] })] }).map(
          (f) => f.value,
        ),
      ).toEqual(['fill 0.000 L, no four-sided border from the surface behind (#ffffff)'])
    })

    test('(2) a border counts when all four sides show at 0.04 L; the page reports none for a single side', () => {
      expect(
        run({ regions: [region({ fill: [252, 252, 250], border: [210, 212, 206] })] }),
      ).toEqual([])
      expect(
        run({ regions: [region({ fill: [252, 252, 250], border: [236, 236, 234] })] }).length,
      ).toBe(1)
      expect(run({ regions: [region({ fill: [247, 247, 245], border: null })] }).length).toBe(1)
    })

    test('(3) a region that paints nothing fails', () => {
      expect(run({ regions: [region({})] }).map((f) => f.value)).toEqual([
        'no fill, no four-sided border from the surface behind (#f6f6f4)',
      ])
    })
  })

  test('popover-anchor: next to its trigger, across its span, inside the window; flipped up is fine', () => {
    const pop = (box: ReturnType<typeof b>, trigger = b(16, 100, 100, 32)) =>
      popoverFindings(
        [
          {
            selector: 'div.bar-panel',
            trigger: 'summary',
            box,
            triggerBox: trigger,
            viewport: { w: 390, h: 800 },
            rows: [],
          },
        ],
        t,
      )
    expect(pop(b(16, 136, 288, 200))).toEqual([])
    expect(pop(b(16, 300, 288, 200), b(16, 504, 100, 32))).toEqual([])
    expect(pop(b(16, 700, 288, 200)).map((f) => f.value)).toEqual([
      "568px below its trigger; past the window's bottom",
    ])
    expect(pop(b(200, 136, 288, 200)).map((f) => f.value)).toEqual([
      "outside its trigger's inline span; past the window's end",
    ])
    // An open popover with nothing that names it is a finding, not nothing.
    const orphan = popoverFindings(
      [
        {
          selector: 'div#menu',
          trigger: null,
          box: b(16, 136, 288, 200),
          triggerBox: null,
          viewport: { w: 390, h: 800 },
          rows: [],
        },
      ],
      t,
    )
    expect(orphan.map((f) => [f.rule, f.selector, f.value])).toEqual([
      ['popover-anchor', 'div#menu', 'no trigger found'],
    ])
  })

  test("menu-row-inset (D-76): the inset most rows share is the menu's; a row more than 1px off it is an error", () => {
    const menu = (rows: [number, number][]) =>
      rowInsetFindings({
        selector: 'div.bar-panel',
        trigger: 'summary',
        box: b(16, 136, 288, 200),
        triggerBox: b(16, 100, 100, 32),
        viewport: { w: 390, h: 800 },
        rows: rows.map(([start, end], i) => ({ selector: `a#r${i}`, start, end })),
      })
    expect(
      menu([
        [4, 4],
        [4, 4],
        [4.8, 3.2],
      ]),
    ).toEqual([])
    expect(
      menu([
        [4, 4],
        [4, 4],
        [8, 8],
      ]).map((f) => [f.rule, f.severity, f.selector, f.value]),
    ).toEqual([
      [
        'menu-row-inset',
        'error',
        'a#r2 (in div.bar-panel)',
        "inset 8px at the start and 8px at the end; the menu's other rows 4px and 4px",
      ],
    ])
    // Only the end off (a toggle that stops short) is a finding too; one row alone has nothing to share.
    expect(
      menu([
        [4, 4],
        [4, 4],
        [4, 10],
      ]).map((f) => f.selector),
    ).toEqual(['a#r2 (in div.bar-panel)'])
    expect(menu([[8, 8]])).toEqual([])
    // A tie goes to the smaller inset: the panel's own padding, before anything added.
    expect(
      menu([
        [4, 4],
        [8, 8],
      ]).map((f) => f.selector),
    ).toEqual(['a#r1 (in div.bar-panel)'])
  })
})
