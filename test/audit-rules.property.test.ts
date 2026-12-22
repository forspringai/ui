/*
Property tests (fast-check) for the audit's DOM rules in src/audit/basics-measures.ts: hitArea (D-138) and looksLikeControl
(D-138), plus every other rule for "never throws". The rules are plain DOM functions, and the example tests run them in
Chromium (test/audit-layout-browser.test.ts, "UI basics"). Here they run in Node over a small fake DOM built from generated boxes, so a
property can try thousands of box sets in a second and the file needs no browser.

The fake DOM is only as much of the DOM as these functions call: a tree of elements with a tag, id, classes, attributes, a
rect, a computed style and a hit-test shape; querySelectorAll / matches / closest for the compound selectors the rules use;
elementFromPoint (the highest z wins; z is a box's own number, so the paint order does not depend on the DOM order);
matchMedia, innerWidth/innerHeight and scroll. It is not a layout engine: a box's rect is what the generator says.

The laws, each its own property below:
- R1 no throw: every rule returns an array on any generated box set (zero-size, negative, huge and fractional boxes, nested in
  a kit part, a label or a plain wrapper, hidden, disabled, covered).
- R2 hit-area monotone: growing one control's hit area (the overhang its ::after gives, D-65) never creates a finding; the
  findings after are a subset of the findings before.
- R3 looks-like-control monotone: making a box wider or taller (from 8 px tall up: under 8 it is a hairline, not a control)
  never creates a finding.
- R4 order: the findings are the same set whatever the order of the boxes in the document.
- R5 quiet: on a wide window with a fine pointer hit-area reads nothing (it runs on a phone or a coarse pointer only).

Limits (not checked here):
- Text is not modelled (a range is the box of its element; no text nodes), so the text rules (lineClip, orphanGlyph, measure,
  controlPadding) are only checked for not throwing, not for what they find.
- No real layout: a rect is not derived from CSS, so a rule's reading of CSS (min-height, ::after) is not exercised; only
  its decisions on the measured boxes are.
- The cap of 20 findings is not exercised: a set has at most 12 boxes, and order is only a law below the cap.
*/

import fc from 'fast-check'
import { afterEach, expect, test } from 'vitest'
import * as rules from '../src/audit/basics-measures.ts'

// ── The fake DOM ──
type Style = {
  borderWidth: number | string
  borderStyle: string
  borderColor: string
  radius: number | string
  fontSize: number | string
  clip: string
  display: string
}
type Rect = { x: number; y: number; width: number; height: number }

class FakeEl {
  tagName: string
  id = ''
  classes: string[] = []
  attrs = new Map<string, string>()
  rect: Rect = { x: 0, y: 0, width: 0, height: 0 }
  hit = 0 // px the hit-test shape reaches past the rect on every side
  z = 0
  hittable = false
  visible = true
  disabled = false
  text = ''
  style: Style = {
    borderWidth: 0,
    borderStyle: 'none',
    borderColor: 'transparent',
    radius: 3,
    fontSize: 16,
    clip: 'auto',
    display: 'block',
  }
  parent: FakeEl | null = null
  children: FakeEl[] = []
  constructor(tag: string) {
    this.tagName = tag.toUpperCase()
  }
  nodeType = 1
  get childNodes() {
    return this.children
  }
  getClientRects() {
    return [this.getBoundingClientRect()]
  }
  get parentElement() {
    return this.parent
  }
  get classList() {
    return this.classes
  }
  get attributes() {
    const all = [...this.attrs].map(([name, value]) => ({ name, value }))
    if (this.id) all.unshift({ name: 'id', value: this.id })
    return all
  }
  get textContent() {
    return this.text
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
  appendChild(c: FakeEl) {
    this.append(c)
    return c
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this)
    this.parent = null
  }
  contains(o: FakeEl | null) {
    for (let n = o; n; n = n.parent) if (n === this) return true
    return false
  }
  checkVisibility() {
    return this.visible
  }
  scrollIntoView() {}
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
    const all = this.descendants()
    return sel === 'body *' ? all : all.filter((e) => e.matches(sel))
  }
  querySelector(sel: string) {
    return this.querySelectorAll(sel)[0] ?? null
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
}

const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v)
const computed = (el: FakeEl) => {
  const s = el.style
  return {
    borderTopWidth: px(s.borderWidth),
    borderRightWidth: px(s.borderWidth),
    borderBottomWidth: px(s.borderWidth),
    borderLeftWidth: px(s.borderWidth),
    borderTopStyle: s.borderStyle,
    borderRightStyle: s.borderStyle,
    borderBottomStyle: s.borderStyle,
    borderLeftStyle: s.borderStyle,
    borderTopColor: s.borderColor,
    borderRightColor: s.borderColor,
    borderBottomColor: s.borderColor,
    borderLeftColor: s.borderColor,
    borderTopLeftRadius: px(s.radius),
    borderTopRightRadius: px(s.radius),
    borderBottomRightRadius: px(s.radius),
    borderBottomLeftRadius: px(s.radius),
    fontSize: px(s.fontSize),
    clip: s.clip,
    display: s.display,
  } as Record<string, unknown>
}
// a property the fake does not model reads as an empty string, which a real page can also return
const computedStyle = (el: FakeEl) => {
  const base = computed(el)
  const camel = (n: string) => n.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
  return new Proxy(base, {
    get: (t, k) =>
      k === 'getPropertyValue'
        ? (n: string) => (t[camel(n)] as string | undefined) ?? ''
        : typeof k === 'string' && k in t
          ? t[k]
          : '',
  })
}

type Viewport = { width: number; height: number; coarse: boolean }
const PHONE: Viewport = { width: 390, height: 800, coarse: false }
const WIDE: Viewport = { width: 1280, height: 800, coarse: false }

function canvasContext() {
  let px: number[] = [0, 0, 0, 255]
  return {
    clearRect() {},
    fillRect() {},
    set fillStyle(c: string) {
      const m = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?/.exec(c)
      if (m) px = [Number(m[1]), Number(m[2]), Number(m[3]), Math.round(255 * Number(m[4] ?? 1))]
      else if (c === 'transparent') px = [0, 0, 0, 0]
      else if (c !== '#000') px = [200, 0, 0, 255]
    },
    getImageData: () => ({ data: px }),
  }
}

function install(roots: FakeEl[], vp: Viewport) {
  const html = new FakeEl('html')
  const body = new FakeEl('body')
  html.append(body)
  body.append(...roots)
  body.rect = { x: 0, y: 0, width: vp.width, height: vp.height }
  const doc = {
    documentElement: html,
    body,
    styleSheets: [] as unknown[],
    // text is not modelled: a range is the box of the element it selects, a tree walker finds no text node
    createRange: () => {
      let target: FakeEl | null = null
      return {
        selectNodeContents: (n: FakeEl) => void (target = n),
        selectNode: (n: FakeEl) => void (target = n),
        getBoundingClientRect: () =>
          target?.getBoundingClientRect() ?? {
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
          },
        getClientRects: () => (target ? [target.getBoundingClientRect()] : []),
        detach() {},
      }
    },
    createTreeWalker: () => ({ nextNode: () => null, currentNode: null }),
    createElement: (t: string) => {
      const e = new FakeEl(t)
      // a canvas that reads a colour back: rgb()/rgba() as written, transparent as nothing, any other name as a red
      if (t === 'canvas')
        (e as unknown as Record<string, unknown>).getContext = () => canvasContext()
      return e
    },
    querySelectorAll: (s: string) => html.querySelectorAll(s),
    elementFromPoint(x: number, y: number) {
      let top: FakeEl = body
      let best = -Infinity
      for (const e of body.descendants()) {
        if (!e.hittable || !e.visible) continue
        const { x: ex, y: ey, width, height } = e.rect
        const h = e.hit
        if (x < ex - h || x > ex + width + h || y < ey - h || y > ey + height + h) continue
        if (e.z >= best) {
          best = e.z
          top = e
        }
      }
      return top
    },
    querySelector: (s: string) => html.querySelectorAll(s)[0] ?? null,
  }
  const g = globalThis as Record<string, unknown>
  g.document = doc
  for (const [name, tag] of [
    ['HTMLInputElement', 'INPUT'],
    ['HTMLButtonElement', 'BUTTON'],
    ['HTMLIFrameElement', 'IFRAME'],
  ] as const) {
    g[name] = { [Symbol.hasInstance]: (o: unknown) => o instanceof FakeEl && o.tagName === tag }
  }
  g.NodeFilter = {
    SHOW_TEXT: 4,
    SHOW_ELEMENT: 1,
    FILTER_ACCEPT: 1,
    FILTER_REJECT: 2,
    FILTER_SKIP: 3,
  }
  g.window = { scrollX: 0, scrollY: 0, scrollTo() {}, innerWidth: vp.width, innerHeight: vp.height }
  g.innerWidth = vp.width
  g.innerHeight = vp.height
  g.getComputedStyle = computedStyle
  g.matchMedia = (q: string) => ({
    matches: /max-width:\s*(\d+)px/.test(q)
      ? vp.width <= Number(/(\d+)px/.exec(q)![1])
      : /pointer:\s*coarse/.test(q)
        ? vp.coarse
        : false,
  })
  return doc
}
afterEach(() => {
  const g = globalThis as Record<string, unknown>
  for (const k of [
    'document',
    'window',
    'innerWidth',
    'innerHeight',
    'getComputedStyle',
    'matchMedia',
    'HTMLInputElement',
    'HTMLButtonElement',
    'HTMLIFrameElement',
    'NodeFilter',
  ])
    delete g[k]
})

// ── The generated boxes ──
type Kind =
  | 'button'
  | 'a.button'
  | 'a'
  | 'input'
  | 'checkbox'
  | 'hidden'
  | 'select'
  | 'summary'
  | 'role'
  | 'tabindex'
  | 'div'
  | 'span'
  | 'label'
  | 'tooltip'
  | 'code'
type Wrap = 'none' | 'bar' | 'label' | 'plain' | 'button' | 'inert'
type Box = {
  kind: Kind
  wrap: Wrap
  classes: string[]
  platformMark: boolean
  rect: Rect
  hit: number
  visible: boolean
  disabled: boolean
  text: string
  style: Style
  coverHit: number
}
const KINDS: Kind[] = [
  'button',
  'a.button',
  'a',
  'input',
  'checkbox',
  'hidden',
  'select',
  'summary',
  'role',
  'tabindex',
  'div',
  'span',
  'label',
  'tooltip',
  'code',
]
const CONTROLS = new Set<Kind>([
  'button',
  'a.button',
  'a',
  'input',
  'checkbox',
  'select',
  'summary',
  'role',
  'tabindex',
])
const num = (lo: number, hi: number) =>
  fc.oneof(fc.integer({ min: lo, max: hi }), fc.double({ min: lo, max: hi, noNaN: true }))
const rectArb: fc.Arbitrary<Rect> = fc.record({
  x: num(-100, 500),
  y: num(-100, 900),
  width: fc.oneof(num(0, 80), num(0, 400), fc.constantFrom(0, 1, 1.5, 2, 44, 1e6)),
  height: fc.oneof(num(0, 60), num(0, 400), fc.constantFrom(0, 1, 2, 8, 44, 1e6)),
})
const styleArb: fc.Arbitrary<Style> = fc.record({
  borderWidth: fc.constantFrom(0, 0.5, 1, 2, '', 'medium'),
  borderStyle: fc.constantFrom('solid', 'none', 'hidden', 'dashed'),
  borderColor: fc.constantFrom('rgb(10, 20, 30)', 'transparent', 'rgba(0, 0, 0, 0)', '', 'red'),
  radius: fc.constantFrom(0, 3, 3.4, 4, 10, 999, '', '50%'),
  fontSize: fc.constantFrom(11, 14, 16, 20, '', 'large'),
  clip: fc.constantFrom('auto', 'rect(0px, 0px, 0px, 0px)'),
  display: fc.constantFrom('block', 'inline', 'inline-block', 'flex', 'contents', ''),
})
const boxArb: fc.Arbitrary<Box> = fc.record({
  kind: fc.constantFrom(...KINDS),
  wrap: fc.constantFrom<Wrap>('none', 'none', 'none', 'bar', 'label', 'plain', 'button', 'inert'),
  classes: fc.subarray([
    'button',
    'ghost',
    'small',
    'icon-only',
    'row-menu',
    'chip',
    'my-own',
    'card',
    'tag',
  ]),
  platformMark: fc.boolean(),
  rect: rectArb,
  hit: fc.oneof(fc.constant(0), num(0, 30)),
  visible: fc.oneof(fc.constant(true), fc.constant(true), fc.boolean()),
  disabled: fc.oneof(fc.constant(false), fc.constant(false), fc.boolean()),
  text: fc.constantFrom('', 'Save', '  Mark   done  ', 'x'.repeat(60)),
  style: styleArb,
  coverHit: num(0, 20),
})
// 0 to 12 boxes: the rules stop at 20 findings, and the order law needs every finding to be kept
const boxesArb = fc.array(boxArb, { maxLength: 12 })
// a box that a rule can find: wide enough to have a centre to probe, and drawn like a control
const looksArb: fc.Arbitrary<Box> = boxArb.map((b) => ({
  ...b,
  kind: 'span' as Kind,
  wrap: 'none' as Wrap,
  visible: true,
  rect: {
    ...b.rect,
    width: Math.min(b.rect.width, 90),
    height: Math.max(8, Math.min(b.rect.height, 40)),
  },
  style: {
    ...b.style,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'rgb(1, 2, 3)',
    radius: 3,
    fontSize: 16,
  },
}))

function build(box: Box, i: number, order: number): FakeEl {
  const z = i * 2 // a box's own z: the paint order does not depend on where the box is in the document
  const make = (tag: string) => {
    const e = new FakeEl(tag)
    e.id = `b${i}`
    e.classes = [...box.classes]
    e.rect = { ...box.rect }
    e.hit = box.hit
    e.z = z
    e.hittable = true
    e.visible = box.visible
    e.disabled = box.disabled
    e.text = box.text
    e.style = { ...box.style }
    return e
  }
  const k = box.kind
  let el: FakeEl
  if (k === 'button') el = make('button')
  else if (k === 'a.button') {
    el = make('a')
    el.classes.push('button')
    el.attrs.set('href', '/x')
  } else if (k === 'a') {
    el = make('a')
    el.attrs.set('href', '/x')
  } else if (k === 'input' || k === 'checkbox' || k === 'hidden') {
    el = make('input')
    el.attrs.set('type', k === 'input' ? 'text' : k === 'checkbox' ? 'checkbox' : 'hidden')
  } else if (k === 'select') el = make('select')
  else if (k === 'summary') el = make('summary')
  else if (k === 'role') {
    el = make('div')
    el.attrs.set('role', 'button')
  } else if (k === 'tabindex') {
    el = make('div')
    el.attrs.set('tabindex', '0')
  } else if (k === 'span') el = make('span')
  else if (k === 'label') el = make('label')
  else if (k === 'tooltip') {
    el = make('div')
    el.attrs.set('role', 'tooltip')
  } else if (k === 'code') el = make('code')
  else el = make('div')
  if (box.platformMark) el.attrs.set('data-platform-part', '1')
  el.id = `b${i}`
  void order
  // a box that covers: a plain, non-control layer over the page, under the box (z - 1)
  if (box.wrap === 'none') return el
  const w = new FakeEl(
    box.wrap === 'bar'
      ? 'header'
      : box.wrap === 'label'
        ? 'label'
        : box.wrap === 'button'
          ? 'button'
          : 'div',
  )
  w.id = `w${i}`
  if (box.wrap === 'bar') w.classes = ['bar']
  if (box.wrap === 'inert') w.attrs.set('inert', '')
  w.rect = {
    x: box.rect.x - 8,
    y: box.rect.y - 8,
    width: box.rect.width + 16,
    height: box.rect.height + 16,
  }
  w.hit = box.coverHit
  w.z = z - 1
  w.hittable = box.wrap !== 'plain' || box.coverHit > 10
  w.append(el)
  return w
}
const trees = (boxes: Box[], order: number[]) => order.map((i) => build(boxes[i]!, i, i))
const identity = (n: number) => Array.from({ length: n }, (_, i) => i)
const key = (f: rules.BasicsFinding) => JSON.stringify([f.rule, f.selector, f.rect])
const keys = (fs: rules.BasicsFinding[]) => fs.map(key).sort()

const RULES = rules as unknown as Record<string, (root?: unknown) => rules.BasicsFinding[]>
const DOM_RULES = [
  'checkShape',
  'rowActionCentre',
  'controlPadding',
  'lineClip',
  'kitLeak',
  'controlWrap',
  'viewportSpacing',
  'radiusConsistency',
  'measure',
  'rowActionSize',
  'orphanGlyph',
  'buttonGap',
  'hitArea',
  'looksLikeControl',
  'barOverlap',
  'barOneLook',
  'oneSidedBorder',
  'cardFlat',
  'textWrap',
  'productName',
  'chromeTone',
  'blockGap',
  'blockGapMarketing',
  'faceByRole',
  'rowControlBaseline',
  'statusNeedsWord',
  'dollMinSize',
  'oneLockup',
  'vagueLinkText',
  'focusRing',
  'accentHeading',
  'stretchedImage',
  'contentWidth',
  'oneH1',
  'basicsMeasures',
]

const RUNS = { numRuns: 300 }

// R1. A rule has no input that makes it throw: the audit and AppSpring's region check run it on pages nobody has seen.
test('R1: no rule throws on any generated box set, on a phone, a wide window and a coarse pointer', () => {
  expect(DOM_RULES.filter((n) => typeof RULES[n] !== 'function')).toEqual([])
  fc.assert(
    fc.property(boxesArb, fc.constantFrom(PHONE, WIDE, { ...WIDE, coarse: true }), (boxes, vp) => {
      for (const name of DOM_RULES) {
        const doc = install(trees(boxes, identity(boxes.length)), vp)
        const out = RULES[name]!(doc)
        expect(Array.isArray(out), name).toBe(true)
        for (const f of out)
          expect(typeof f.rule + typeof f.selector + typeof f.message).toBe('stringstringstring')
        afterEachReset()
      }
    }),
    RUNS,
  )
  // Its own limit: the work grows with every rule (4.4 s alone with the rules of kit train 2, the default is 5 s), and it proves that no
  // rule throws, not that they are fast.
}, 30_000)
function afterEachReset() {
  const g = globalThis as Record<string, unknown>
  for (const k of [
    'document',
    'window',
    'innerWidth',
    'innerHeight',
    'getComputedStyle',
    'matchMedia',
    'HTMLInputElement',
    'HTMLButtonElement',
    'HTMLIFrameElement',
    'NodeFilter',
  ])
    delete g[k]
}

// R2. A bigger hit area never creates a finding (D-138): more of the 44 px square around a control is the control's own, so
// no probe point that passed can start to miss. Another control's hit area growing over this one can only cover its centre
// (then it is not what the reader taps and is left out) or put a control under its probes (a control beside it passes).
// The boxes sit close together, so one control's hit area can reach another's probe points.
// The controls hit-area measures and the ones it counts as "a control beside it" differ from CONTROLS: a bare [tabindex] (no role) is
// not in the rule's selector, so a probe point that lands on one is a gap, not a pass. Growing such a box can therefore put a finding on
// the button beside it, which is the rule working (seed 1367575834, 11 Dec); it is not a control for this property.
const HIT_CONTROLS = new Set<Kind>([...CONTROLS].filter((k) => k !== 'tabindex'))
const crowdArb = fc.array(
  boxArb.map((b) => ({
    ...b,
    visible: true,
    disabled: false,
    rect: {
      x: b.rect.x % 90,
      y: 300 + (b.rect.y % 60),
      width: 10 + (b.rect.width % 50),
      height: 10 + (b.rect.height % 50),
    },
  })),
  { minLength: 2, maxLength: 8 },
)
test("R2: hit-area: growing one control's hit area never creates a finding", () => {
  fc.assert(
    fc.property(crowdArb, fc.nat(), num(0, 60), (boxes, pick, grow) => {
      const controls = boxes
        .map((b, i) => (HIT_CONTROLS.has(b.kind) ? i : -1))
        .filter((i) => i >= 0)
      fc.pre(controls.length > 0)
      const k = controls[pick % controls.length]!
      const bigger = boxes.map((b, i) => (i === k ? { ...b, hit: b.hit + grow } : b))
      const run = (bs: Box[]) => RULES.hitArea!(install(trees(bs, identity(bs.length)), PHONE))
      const before = keys(run(boxes))
      afterEachReset()
      const after = keys(run(bigger))
      afterEachReset()
      for (const f of after)
        expect(before, `a finding appeared when box ${k}'s hit area grew by ${grow}`).toContain(f)
    }),
    { numRuns: 500, seed: 1367575834 },
  )
})

// Regression of the R2 seed 1367575834: a bare [tabindex] box that grows over a button's probe point is not "another control", so the
// button gains a finding. The rule is right (D-138: a point on a non-control is a gap); this keeps that decision fixed.
test('R2 regression: a bare tabindex box over a probe point makes a gap, a role=button box does not', () => {
  const base = {
    wrap: 'none',
    classes: [],
    platformMark: false,
    visible: true,
    disabled: false,
    text: '',
    style: {
      borderWidth: 0,
      borderStyle: 'solid',
      borderColor: 'rgb(10, 20, 30)',
      radius: 0,
      fontSize: 11,
      clip: 'auto',
      display: 'block',
    },
    coverHit: 0,
  }
  const mk = (kind: string, x: number, hit: number, w: number) =>
    ({ ...base, kind, rect: { x, y: 300, width: w, height: 10 }, hit }) as unknown as Box
  const run = (bs: Box[]) => RULES.hitArea!(install(trees(bs, identity(bs.length)), PHONE))
  const gaps = (kind: string, hit: number) => {
    const out = keys(run([mk('button', 2, 13, 54), mk(kind, 0, hit, 10)]))
    afterEachReset()
    return out.length
  }
  expect(gaps('tabindex', 0)).toBe(0)
  expect(gaps('tabindex', 1)).toBeGreaterThan(0)
  expect(gaps('role', 1)).toBe(0)
})

// R3. A bigger box is never newly drawn like a control: the rule's size limit is a ceiling (48 px tall, 12 em wide).
test('R3: looks-like-control: making a box wider or taller never creates a finding', () => {
  fc.assert(
    fc.property(
      fc.array(looksArb, { maxLength: 8 }),
      fc.nat(),
      num(0, 200),
      num(0, 200),
      (boxes, pick, dw, dh) => {
        fc.pre(boxes.length > 0)
        const k = pick % boxes.length
        const bigger = boxes.map((b, i) =>
          i === k
            ? { ...b, rect: { ...b.rect, width: b.rect.width + dw, height: b.rect.height + dh } }
            : b,
        )
        const run = (bs: Box[]) =>
          RULES.looksLikeControl!(install(trees(bs, identity(bs.length)), PHONE))
        const before = run(boxes).map((f) => f.selector)
        afterEachReset()
        const after = run(bigger).map((f) => f.selector)
        afterEachReset()
        for (const s of after)
          expect(before, `a finding appeared when box ${k} grew by ${dw} x ${dh}`).toContain(s)
      },
    ),
    { numRuns: 500 },
  )
})

// R3b. The same generator does reach findings (so R3 is not vacuously true): a drawn-like-control span is found.
test('R3 is not vacuous: a bordered, button-radius span of control size is a finding', () => {
  const box: Box = {
    kind: 'span',
    wrap: 'none',
    classes: [],
    platformMark: false,
    rect: { x: 10, y: 10, width: 30, height: 30 },
    hit: 0,
    visible: true,
    disabled: false,
    text: '',
    coverHit: 0,
    style: {
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: 'rgb(1, 2, 3)',
      radius: 3,
      fontSize: 16,
      clip: 'auto',
      display: 'block',
    },
  }
  expect(RULES.looksLikeControl!(install(trees([box], [0]), PHONE)).map((f) => f.rule)).toEqual([
    'looks-like-control',
  ])
  afterEachReset()
  const small: Box = { ...box, kind: 'button', rect: { x: 100, y: 100, width: 20, height: 20 } }
  expect(RULES.hitArea!(install(trees([small], [0]), PHONE)).map((f) => f.rule)).toEqual([
    'hit-area',
  ])
})

// R4. The findings are a property of the page, not of the order its boxes are written in.
test('R4: hit-area and looks-like-control find the same set whatever the order of the boxes', () => {
  fc.assert(
    fc.property(boxesArb, fc.array(looksArb, { maxLength: 6 }), fc.nat(), (plain, drawn, seed) => {
      const boxes = [...plain, ...drawn]
      const order = fc.sample(
        fc.shuffledSubarray(identity(boxes.length), {
          minLength: boxes.length,
          maxLength: boxes.length,
        }),
        { numRuns: 1, seed },
      )[0]!
      for (const name of ['hitArea', 'looksLikeControl']) {
        const a = keys(RULES[name]!(install(trees(boxes, identity(boxes.length)), PHONE)))
        afterEachReset()
        const b = keys(RULES[name]!(install(trees(boxes, order), PHONE)))
        afterEachReset()
        expect(b, name).toEqual(a)
      }
    }),
    RUNS,
  )
})

// R5. hit-area is a phone and coarse-pointer rule.
test('R5: hit-area reads nothing on a wide window with a fine pointer', () => {
  fc.assert(
    fc.property(boxesArb, (boxes) => {
      expect(RULES.hitArea!(install(trees(boxes, identity(boxes.length)), WIDE))).toEqual([])
      afterEachReset()
    }),
    RUNS,
  )
})
