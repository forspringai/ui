/*
row-control-baseline (D-161), run in Node over a small fake DOM (the idea of test/audit-rules.property.test.ts, with text: the
rule reads each label's ink, so a text node's box is modelled). The browser test is in test/audit-controls-browser.test.ts; this file lets red and
green run without Chromium.

Model: a control is a box; its text is one line 20 px high, centred in the box and moved by `dy`; the canvas metrics are an ascent of
16 and a cap height of 11, so the ink is the line's top + 5 to top + 16 and its centre the line's top + 10.5.

Laws (fast-check):
- P1 a row whose controls are aligned on the middle never gives a finding, whatever their heights, widths and gaps.
- P2 move one control of such a row by 2 to 10 px (the boxes still overlap vertically) and the row always gives one finding.
*/
import fc from 'fast-check'
import { afterEach, expect, test } from 'vitest'
import { rowControlBaseline } from '../src/audit/basics-measures.ts'

type Rect = { x: number; y: number; width: number; height: number }

class FakeEl {
  tagName: string
  id = ''
  classes: string[] = []
  attrs = new Map<string, string>()
  rect: Rect = { x: 0, y: 0, width: 0, height: 0 }
  text = ''
  dy = 0
  border = 0
  svg: Rect | null = null
  parent: FakeEl | null = null
  children: FakeEl[] = []
  nodeType = 1
  constructor(tag: string) {
    this.tagName = tag.toUpperCase()
  }
  get parentElement() {
    return this.parent
  }
  get classList() {
    const c = this.classes
    return Object.assign([...c], { contains: (n: string) => c.includes(n) })
  }
  get textContent(): string {
    return this.text + this.children.map((c) => c.textContent).join('')
  }
  getAttribute(n: string) {
    return this.attrs.get(n) ?? null
  }
  append(...c: FakeEl[]) {
    for (const k of c) {
      k.parent = this
      this.children.push(k)
    }
    return this
  }
  checkVisibility() {
    return true
  }
  getBoundingClientRect() {
    const { x, y, width, height } = this.rect
    return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }
  }
  closest(sel: string) {
    for (let n: FakeEl | null = this; n; n = n.parent) if (n.matches(sel)) return n
    return null
  }
  descendants(): FakeEl[] {
    return this.children.flatMap((c) => [c, ...c.descendants()])
  }
  querySelectorAll(sel: string) {
    return this.descendants().filter((e) => e.matches(sel))
  }
  matches(sel: string) {
    return sel.split(/,\s*/).some((one) => this.matchesOne(one.trim()))
  }
  private matchesOne(one: string) {
    const m = /^([a-z*]*)((?:[#.][\w-]+|\[[^\]]+\]|:not\(\[[^\]]+\]\))*)$/i.exec(one)
    if (!m) return false
    if (m[1] && m[1] !== '*' && m[1].toUpperCase() !== this.tagName) return false
    const attr = (a: string) => {
      const am = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(a)
      if (!am) return false
      const v = am[1] === 'id' ? this.id || null : this.getAttribute(am[1]!)
      return am[2] === undefined ? v !== null : v === am[2]
    }
    for (const t of m[2]!.match(/:not\(\[[^\]]+\]\)|[#.][\w-]+|\[[^\]]+\]/g) ?? []) {
      if (t.startsWith(':not(')) {
        if (attr(t.slice(5, -1))) return false
      } else if (t[0] === '#') {
        if (this.id !== t.slice(1)) return false
      } else if (t[0] === '.') {
        if (!this.classes.includes(t.slice(1))) return false
      } else if (!attr(t)) return false
    }
    return true
  }
  // the one line of text, 20 px high, centred in the box
  lineRect() {
    const { x, y, width, height } = this.rect
    const top = y + (height - 20) / 2 + this.dy
    return { x, y: top, width, height: 20, left: x, top, right: x + width, bottom: top + 20 }
  }
}

type TextNode = { textContent: string; parentElement: FakeEl }

function install(roots: FakeEl[]) {
  const html = new FakeEl('html')
  const body = new FakeEl('body')
  html.append(body)
  body.append(...roots)
  const textNodes = (el: FakeEl): TextNode[] =>
    [el, ...el.descendants()]
      .filter((e) => e.text.trim() !== '')
      .map((e) => ({ textContent: e.text, parentElement: e }))
  const g = globalThis as Record<string, unknown>
  g.document = {
    documentElement: html,
    body,
    createElement: () => ({
      getContext: () => ({
        font: '',
        measureText: () => ({ fontBoundingBoxAscent: 16, actualBoundingBoxAscent: 11 }),
      }),
    }),
    createTreeWalker: (el: FakeEl) => {
      const nodes = textNodes(el)
      let i = 0
      return {
        nextNode() {
          return nodes[i++] ?? null
        },
      }
    },
    createRange: () => {
      let target: TextNode | null = null
      return {
        selectNodeContents: (n: TextNode) => void (target = n),
        getClientRects: () => (target ? [target.parentElement.lineRect()] : []),
      }
    },
  }
  g.NodeFilter = { SHOW_TEXT: 4 }
  g.getComputedStyle = (el: FakeEl) =>
    new Proxy(
      {},
      {
        get: (_t, k) => {
          if (k === 'getPropertyValue')
            return (n: string) =>
              /^border-\w+-width$/.test(n)
                ? `${el.border}px`
                : /^border-\w+-style$/.test(n)
                  ? el.border
                    ? 'solid'
                    : 'none'
                  : ''
          return k === 'clip' ? 'auto' : ''
        },
      },
    )
  return body
}
afterEach(() => {
  const g = globalThis as Record<string, unknown>
  for (const k of ['document', 'NodeFilter', 'getComputedStyle']) delete g[k]
})

type Spec = {
  tag?: string
  text?: string
  classes?: string[]
  attrs?: Record<string, string>
  rect: Rect
  svg?: boolean
}
const ctl = (s: Spec) => {
  const el = new FakeEl(s.tag ?? 'button')
  el.text = s.text ?? ''
  el.classes = s.classes ?? []
  for (const [k, v] of Object.entries(s.attrs ?? {})) el.attrs.set(k, v)
  el.rect = s.rect
  if (s.svg) {
    const icon = new FakeEl('svg')
    icon.rect = { x: s.rect.x + 8, y: s.rect.y + s.rect.height / 2 - 8, width: 16, height: 16 }
    el.append(icon)
  }
  return el
}
const box = (...kids: FakeEl[]) => new FakeEl('div').append(...kids)
const run = (...roots: FakeEl[]) => {
  return rowControlBaseline(install(roots) as unknown as ParentNode)
}

// the sign-in shape: the provider's button 40 px high beside a 44 px one, tops aligned (2 px between the centres)
const signIn = (providerHeight: number) =>
  box(
    ctl({ text: 'Fortsæt', rect: { x: 0, y: 340, width: 120, height: providerHeight } }),
    ctl({ text: 'Send', classes: ['button'], rect: { x: 136, y: 340, width: 80, height: 44 } }),
  )

test('red: a 40 px button beside a 44 px one, tops aligned, is one finding naming both labels, centres and the rule', () => {
  const f = run(signIn(40))
  expect(f).toHaveLength(1)
  expect(f[0]!.rule).toBe('row-control-baseline')
  // ink centre = line top + 10.5: (340 + 10) + 10.5 and (340 + 12) + 10.5
  expect(f[0]!.message).toBe(
    '"Fortsæt" and "Send" in one row have label centres 2.0 px apart (y 360.5 and 362.5)',
  )
  expect(f[0]!.expected).toMatch(/^one baseline: same control height and padding/)
  expect(f[0]!.rect).toEqual({ x: 0, y: 340, width: 216, height: 44 })
})

test('green: both 44 px', () => {
  expect(run(signIn(44))).toEqual([])
})

test('a pixel apart passes; more than a pixel does not', () => {
  const row = (h: number) =>
    box(
      ctl({ text: 'A', rect: { x: 0, y: 0, width: 60, height: 44 } }),
      ctl({ text: 'B', rect: { x: 76, y: 0, width: 60, height: h } }),
    )
  expect(run(row(46))).toEqual([]) // 1.0 px
  expect(run(row(47))).toHaveLength(1) // 1.5 px
})

test('controls on different lines of a wrapping row are not one row', () => {
  expect(
    run(
      box(
        ctl({ text: 'Fortsæt', rect: { x: 0, y: 0, width: 120, height: 40 } }),
        ctl({ text: 'Send', rect: { x: 0, y: 60, width: 80, height: 44 } }),
      ),
    ),
  ).toEqual([])
})

test('a column of fields (stacked, overlapping horizontally) is not compared', () => {
  expect(
    run(
      box(
        ctl({ tag: 'input', rect: { x: 0, y: 0, width: 200, height: 44 } }),
        ctl({ tag: 'input', rect: { x: 0, y: 52, width: 200, height: 40 } }),
      ),
    ),
  ).toEqual([])
})

test('controls more than 24 px apart sideways are not one row', () => {
  expect(
    run(
      box(
        ctl({ text: 'A', rect: { x: 0, y: 0, width: 60, height: 40 } }),
        ctl({ text: 'B', rect: { x: 100, y: 0, width: 60, height: 44 } }),
      ),
    ),
  ).toEqual([])
})

test('a segmented control (a group, a framed box, or boxes that touch) is one box', () => {
  const pair = () => [
    ctl({ text: 'Liste', rect: { x: 0, y: 0, width: 60, height: 40 } }),
    ctl({ text: 'Gitter', rect: { x: 60, y: 0, width: 60, height: 44 } }),
  ]
  const group = box(...pair())
  group.attrs.set('role', 'group')
  expect(run(group)).toEqual([])
  const framed = box(...pair())
  framed.border = 1
  expect(run(framed)).toEqual([])
  expect(run(box(...pair()))).toEqual([]) // touching
})

test('a .small control beside a normal one is a height finding, not a baseline one', () => {
  expect(
    run(
      box(
        ctl({
          text: 'Annuller',
          classes: ['button', 'small'],
          rect: { x: 0, y: 0, width: 90, height: 32 },
        }),
        ctl({ text: 'Gem', classes: ['button'], rect: { x: 106, y: 0, width: 80, height: 44 } }),
      ),
    ),
  ).toEqual([])
})

test('an icon-only control is measured by its icon, and a textarea is not measured', () => {
  const icon = ctl({
    rect: { x: 0, y: 0, width: 32, height: 32 },
    svg: true,
    attrs: { 'aria-label': 'Mere' },
  })
  const label = ctl({ text: 'Gem', rect: { x: 48, y: 0, width: 80, height: 44 } })
  const f = run(box(icon, label))
  expect(f).toHaveLength(1) // icon centre 16, label ink centre 12 + 10.5
  expect(f[0]!.message).toBe(
    '"Mere" and "Gem" in one row have label centres 6.5 px apart (y 16.0 and 22.5)',
  )
  expect(
    run(
      box(
        ctl({ tag: 'textarea', rect: { x: 0, y: 0, width: 200, height: 120 } }),
        ctl({ text: 'Send', rect: { x: 216, y: 0, width: 80, height: 44 } }),
      ),
    ),
  ).toEqual([])
})

// ── laws ──
const rowArb = fc.array(
  fc.record({
    width: fc.integer({ min: 40, max: 180 }),
    height: fc.integer({ min: 32, max: 56 }),
    gap: fc.integer({ min: 4, max: 24 }),
  }),
  { minLength: 2, maxLength: 5 },
)
const build = (
  specs: { width: number; height: number; gap: number }[],
  moved: number,
  shift: number,
) => {
  let x = 0
  const middle = 200
  return box(
    ...specs.map((s, i) => {
      const el = ctl({
        text: `C${i}`,
        classes: ['button'],
        rect: {
          x,
          y: middle - s.height / 2 + (i === moved ? shift : 0),
          width: s.width,
          height: s.height,
        },
      })
      x += s.width + s.gap
      return el
    }),
  )
}

test('P1: a row aligned on its middle never gives a finding', () => {
  fc.assert(fc.property(rowArb, (specs) => run(build(specs, -1, 0)).length === 0))
})

test('P2: one control moved 2 to 10 px off the middle always gives a finding', () => {
  fc.assert(
    fc.property(
      rowArb,
      fc.nat(),
      fc.integer({ min: 2, max: 10 }),
      fc.boolean(),
      (specs, which, d, up) => {
        const f = run(build(specs, which % specs.length, up ? -d : d))
        return f.length === 1 && f[0]!.rule === 'row-control-baseline'
      },
    ),
  )
})
