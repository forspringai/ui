/*
Property tests (fast-check) for control-radius and control-height (D-155) in src/audit/basics-measures.ts, in Node over a small fake
DOM (the helper of test/audit-rules.property.test.ts, cut down to what these two rules call: a tree of elements with a tag, id,
classes, attributes, a rect and a computed style; querySelectorAll / matches / closest for compound selectors). The browser
examples are test/audit-controls-browser.test.ts, "control-radius and control-height (D-155)", over test/fixtures/control-*.html.

The laws:
- all-equal: controls in one container that share one radius (one height) never produce a finding.
- one-off: one control whose radius (height) differs by more than 0.5 px from the others' always produces a finding, and when
  two or more others agree it is that control's, naming both values.
- a pill (D-217): a control with a corner of half its height or more (above the token), or 999px, is one finding on that control,
  alone or when its neighbours are pills too; the two laws above take square corners only.
- the small variant: a .small control, or one at the small height (32 px), beside 44 px controls produces no control-height finding.
*/

import fc from 'fast-check'
import { afterEach, expect, test } from 'vitest'
import * as rules from '../src/audit/basics-measures.ts'

type Rect = { x: number; y: number; width: number; height: number }

class FakeEl {
  tagName: string
  id = ''
  classes: string[] = []
  attrs = new Map<string, string>()
  rect: Rect = { x: 0, y: 0, width: 0, height: 0 }
  radius: number | string = 3
  visible = true
  clip = 'auto'
  parent: FakeEl | null = null
  children: FakeEl[] = []
  // a probe's style.cssText lands here and is not read: the fake has no custom properties, so the rules use their fallbacks
  style: Record<string, string> = {}
  constructor(tag: string) {
    this.tagName = tag.toUpperCase()
  }
  get parentElement() {
    return this.parent
  }
  get classList() {
    return this.classes
  }
  get textContent() {
    return ''
  }
  getAttribute(n: string) {
    return this.attrs.get(n) ?? null
  }
  append(...c: FakeEl[]) {
    for (const k of c) {
      k.parent = this
      this.children.push(k)
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this)
    this.parent = null
  }
  checkVisibility() {
    return this.visible
  }
  getBoundingClientRect() {
    const { x, y, width, height } = this.rect
    return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }
  }
  matches(sel: string) {
    return sel.split(/,\s*/).some((one) => this.matchesOne(one.trim()))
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
  private matchesOne(one: string) {
    const m = /^([a-z*]*)((?:[#.][\w-]+|\[[^\]]+\])*)$/i.exec(one)
    if (!m) return false
    if (m[1] && m[1] !== '*' && m[1].toUpperCase() !== this.tagName) return false
    for (const t of m[2]!.match(/[#.][\w-]+|\[[^\]]+\]/g) ?? []) {
      if (t[0] === '#') {
        if (this.id !== t.slice(1)) return false
      } else if (t[0] === '.') {
        if (!this.classes.includes(t.slice(1))) return false
      } else {
        const am = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(t)
        if (!am) return false
        const v = this.getAttribute(am[1]!)
        if (am[2] === undefined ? v === null : v !== am[2]) return false
      }
    }
    return true
  }
}

function install(roots: FakeEl[]) {
  const html = new FakeEl('html')
  const body = new FakeEl('body')
  html.append(body)
  body.append(...roots)
  const doc = {
    documentElement: html,
    body,
    createElement: (t: string) => new FakeEl(t),
    querySelectorAll: (s: string) => html.querySelectorAll(s),
  }
  const g = globalThis as Record<string, unknown>
  g.document = doc
  const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v)
  // a property the fake does not model reads as an empty string, which a real page can also return
  g.getComputedStyle = (el: FakeEl) =>
    new Proxy({ borderTopLeftRadius: px(el.radius), clip: el.clip } as Record<string, unknown>, {
      get: (t, k) => (typeof k === 'string' && k in t ? t[k] : ''),
    })
  return doc
}
afterEach(() => {
  const g = globalThis as Record<string, unknown>
  delete g.document
  delete g.getComputedStyle
})
const reset = () => {
  const g = globalThis as Record<string, unknown>
  delete g.document
  delete g.getComputedStyle
}

// ── The generated controls ──
type Kind = 'button' | 'a.button' | 'a.chip' | 'input' | 'email' | 'select' | 'role'
const KINDS: Kind[] = ['button', 'a.button', 'a.chip', 'input', 'email', 'select', 'role']
type Container = 'form' | 'card' | 'main' | 'none'
function control(kind: Kind, i: number): FakeEl {
  let el: FakeEl
  if (kind === 'button') el = new FakeEl('button')
  else if (kind === 'a.button' || kind === 'a.chip') {
    el = new FakeEl('a')
    el.classes = [kind.slice(2)]
    el.attrs.set('href', '/x')
  } else if (kind === 'input' || kind === 'email') {
    el = new FakeEl('input')
    el.attrs.set('type', kind === 'email' ? 'email' : 'text')
  } else if (kind === 'select') el = new FakeEl('select')
  else {
    el = new FakeEl('div')
    el.attrs.set('role', 'button')
  }
  el.id = `c${i}`
  el.rect = { x: 10, y: 10 + i * 52, width: 200, height: 44 }
  return el
}
function page(els: FakeEl[], container: Container): FakeEl[] {
  if (container === 'none') return els
  const box =
    container === 'card' ? new FakeEl('div') : new FakeEl(container === 'form' ? 'form' : 'main')
  if (container === 'card') box.classes = ['card']
  box.id = 'box'
  box.append(...els)
  return [box]
}
const kindsArb = fc.array(fc.constantFrom(...KINDS), { minLength: 2, maxLength: 8 })
const containerArb = fc.constantFrom<Container>('form', 'card', 'main', 'none')
// radii the rules meet: the token, the old input radius, a near miss and other square corners. A pill (999px, or 50% of a 200 px
// wide control, both at least half its 44 px height) is a finding on its own since D-217, so the D-155 laws below take the square
// corners and the pill law takes the pills.
const radiusArb = fc.constantFrom<number | string>(0, 3, 3.4, 4, 6, 8, 10)
const pillArb = fc.constantFrom<number | string>(999, '50%', 22, 30)
// heights of a default control, under the 1.5 x 44 px block cut-off and off the small 32 px
const heightArb = fc.constantFrom(36, 40, 44, 48, 52, 60)
const RUNS = { numRuns: 300 }

test('control-radius: controls that share one radius never produce a finding', () => {
  fc.assert(
    fc.property(kindsArb, containerArb, radiusArb, (kinds, container, radius) => {
      const els = kinds.map((k, i) => control(k, i))
      for (const e of els) e.radius = radius
      expect(rules.controlRadius(install(page(els, container)) as unknown as ParentNode)).toEqual(
        [],
      )
      reset()
    }),
    RUNS,
  )
})

test('control-radius (D-217): every pill control is one finding on that control, whatever the others are', () => {
  fc.assert(
    fc.property(
      kindsArb,
      containerArb,
      radiusArb,
      pillArb,
      fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }),
      (kinds, container, common, pill, isPill) => {
        const els = kinds.map((k, i) => control(k, i))
        // at least one pill; the rest share one square corner, so they are no finding of their own
        const pills = els.filter((_, i) => isPill[i] || i === 0)
        for (const e of els) e.radius = pills.includes(e) ? pill : common
        const out = rules.controlRadius(install(page(els, container)) as unknown as ParentNode)
        reset()
        const pillFindings = out.filter((f) => f.message.endsWith('draws a pill'))
        expect(pillFindings.map((f) => f.selector).sort()).toEqual(
          pills.map((e) => `${e.tagName.toLowerCase()}#${e.id}`).sort(),
        )
        expect(out).toHaveLength(pills.length)
        expect(pillFindings.every((f) => f.rule === 'control-radius' && f.error === true)).toBe(
          true,
        )
      },
    ),
    RUNS,
  )
})

test('control-radius: one control with another radius always produces a finding, on that control when two or more others agree', () => {
  fc.assert(
    fc.property(
      kindsArb,
      containerArb,
      radiusArb,
      radiusArb,
      fc.nat(),
      (kinds, container, common, odd, pick) => {
        const value = (r: number | string) =>
          typeof r === 'number' ? r : (parseFloat(r) / 100) * 200
        fc.pre(Math.abs(value(common) - value(odd)) > 0.5)
        const els = kinds.map((k, i) => control(k, i))
        for (const e of els) e.radius = common
        const k = pick % els.length
        els[k]!.radius = odd
        const out = rules.controlRadius(install(page(els, container)) as unknown as ParentNode)
        reset()
        expect(out.length).toBeGreaterThan(0)
        expect(out.every((f) => f.rule === 'control-radius' && f.error === true)).toBe(true)
        if (els.length >= 3) {
          expect(out.map((f) => f.selector)).toEqual([expect.stringContaining(`#${els[k]!.id}`)])
          const show = (r: number | string) => (typeof r === 'number' ? `${r}px` : r)
          expect(out[0]!.message).toContain(show(odd))
          expect(out[0]!.message).toContain(show(common))
        }
      },
    ),
    RUNS,
  )
})

test('control-radius: controls in two containers are not compared with each other', () => {
  const a = [control('email', 0), control('button', 1)]
  const b = [control('email', 2), control('button', 3)]
  for (const e of b) e.radius = 8
  const one = new FakeEl('form')
  one.append(...a)
  const two = new FakeEl('div')
  two.classes = ['card']
  two.append(...b)
  expect(rules.controlRadius(install([one, two]) as unknown as ParentNode)).toEqual([])
})

test('control-radius: a read-only pill tag, a checkbox and a hidden input are not controls', () => {
  const els = [control('email', 0), control('button', 1)]
  const tag = new FakeEl('span')
  tag.classes = ['tag']
  const remove = control('button', 2)
  remove.radius = 999
  tag.append(remove)
  const check = control('input', 3)
  check.attrs.set('type', 'checkbox')
  check.radius = 999
  const hidden = control('input', 4)
  hidden.visible = false
  hidden.radius = 8
  expect(
    rules.controlRadius(
      install(page([...els, tag, check, hidden], 'form')) as unknown as ParentNode,
    ),
  ).toEqual([])
})

test('control-height: kit controls that share one height never produce a finding', () => {
  fc.assert(
    fc.property(kindsArb, containerArb, heightArb, (kinds, container, h) => {
      const els = kinds.map((k, i) => control(k, i))
      for (const e of els) e.rect.height = h
      expect(rules.controlHeight(install(page(els, container)) as unknown as ParentNode)).toEqual(
        [],
      )
      reset()
    }),
    RUNS,
  )
})

test('control-height: one kit control of another height always produces a finding, on that control when two or more others agree', () => {
  fc.assert(
    fc.property(
      kindsArb,
      containerArb,
      heightArb,
      heightArb,
      fc.nat(),
      (kinds, container, common, odd, pick) => {
        fc.pre(Math.abs(common - odd) > 0.5)
        const els = kinds.map((k, i) => control(k, i))
        for (const e of els) e.rect.height = common
        const k = pick % els.length
        els[k]!.rect.height = odd
        const out = rules.controlHeight(install(page(els, container)) as unknown as ParentNode)
        reset()
        expect(out.length).toBeGreaterThan(0)
        expect(out.every((f) => f.rule === 'control-height' && f.error === true)).toBe(true)
        if (els.length >= 3) {
          expect(out.map((f) => f.selector)).toEqual([expect.stringContaining(`#${els[k]!.id}`)])
          expect(out[0]!.message).toContain(`${odd}px`)
          expect(out[0]!.message).toContain(`${common}px`)
        }
      },
    ),
    RUNS,
  )
})

test('control-height: the small variant (class small, or 32 px) beside 44 px controls is no finding', () => {
  fc.assert(
    fc.property(
      kindsArb,
      containerArb,
      fc.nat(),
      fc.boolean(),
      (kinds, container, pick, byClass) => {
        const els = kinds.map((k, i) => control(k, i))
        const k = pick % els.length
        if (byClass) {
          els[k]!.classes.push('small')
          els[k]!.rect.height = 36
        } else els[k]!.rect.height = 32
        expect(rules.controlHeight(install(page(els, container)) as unknown as ParentNode)).toEqual(
          [],
        )
        reset()
      },
    ),
    RUNS,
  )
})

test("control-height: an author's own classed control sets its own box and is not compared", () => {
  const els = [control('email', 0), control('button', 1), control('button', 2)]
  els[2]!.classes = ['crm-seg']
  els[2]!.rect.height = 26
  expect(rules.controlHeight(install(page(els, 'form')) as unknown as ParentNode)).toEqual([])
})

// The multi-select's shape (D-154): a field box (.mc-field) at the control radius and height, holding round 24 px chip x buttons
// and a 34 px input with no corner, beside a submit. Marked data-control-box, the box is the one control measured: no finding, and
// a box of another height is one. Unmarked, the parts are measured: the x's 999 px and the input's 0 px are findings.
test('a composite marked data-control-box is measured as its box, not its parts (D-154)', () => {
  const multi = (marked: boolean, height = 44) => {
    const field = new FakeEl('div')
    field.id = 'mc'
    field.classes = ['mc-field']
    if (marked) field.attrs.set('data-control-box', '')
    field.rect = { x: 10, y: 10, width: 300, height }
    const chip = new FakeEl('li')
    chip.classes = ['mc-chip']
    const x = new FakeEl('button')
    x.id = 'x'
    x.classes = ['mc-chip-remove']
    x.radius = 999
    x.rect = { x: 80, y: 20, width: 24, height: 24 }
    chip.append(x)
    const input = new FakeEl('input')
    input.id = 'in'
    input.classes = ['mc-input']
    input.attrs.set('type', 'text')
    input.radius = 0
    input.rect = { x: 120, y: 15, width: 180, height: 34 }
    field.append(chip, input)
    return [field, control('button', 1), control('button', 2)]
  }
  expect(rules.controlRadius(install(page(multi(true), 'form')) as unknown as ParentNode)).toEqual(
    [],
  )
  reset()
  expect(rules.controlHeight(install(page(multi(true), 'form')) as unknown as ParentNode)).toEqual(
    [],
  )
  reset()
  const h = rules.controlHeight(install(page(multi(true, 40), 'form')) as unknown as ParentNode)
  reset()
  expect(h.map((f) => f.selector)).toEqual([expect.stringContaining('#mc')])
  const r = rules.controlRadius(install(page(multi(false), 'form')) as unknown as ParentNode)
  reset()
  expect(r.map((f) => f.selector).sort()).toEqual([
    expect.stringContaining('#x'),
    expect.stringContaining('#in'),
  ])
})

// The sign-in page's shape (D-155): Google's button 40 px beside a 44 px field and a 44 px submit is a finding naming 40 and 44;
// all at 44 none. The radius: a field at 8 px, a submit at 3 and another button at 4 are findings on the 8 and the 4; all 3 none.
test('the sign-in shape, red and then green', () => {
  const signIn = () => {
    const gsi = control('button', 0)
    gsi.classes = ['gsi']
    const email = control('email', 1)
    const submit = control('button', 2)
    return [gsi, email, submit]
  }
  let els = signIn()
  els[0]!.rect.height = 40
  const h = rules.controlHeight(install(page(els, 'card')) as unknown as ParentNode)
  reset()
  expect(h.map((f) => f.selector)).toEqual([expect.stringContaining('#c0')])
  expect(h[0]!.message).toMatch(/^40px tall beside .*#c\d at 44px/)
  els = signIn()
  expect(rules.controlHeight(install(page(els, 'card')) as unknown as ParentNode)).toEqual([])
  reset()

  els = signIn()
  els[1]!.radius = 8
  els[0]!.radius = 4
  const r = rules.controlRadius(install(page(els, 'card')) as unknown as ParentNode)
  reset()
  expect(r.map((f) => f.selector).sort()).toEqual([
    expect.stringContaining('#c0'),
    expect.stringContaining('#c1'),
  ])
  expect(r.find((f) => f.selector.includes('#c1'))!.message).toMatch(
    /^border-radius 8px beside .*#c2 at 3px/,
  )
  els = signIn()
  expect(rules.controlRadius(install(page(els, 'card')) as unknown as ParentNode)).toEqual([])
})
