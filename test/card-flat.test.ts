/*
card-flat (D-158) in Node: the rule is a plain DOM function (src/audit/basics-measures.ts), so a small fake DOM runs it here, with
the same shape as test/audit-rules.property.test.ts (a tree of elements, a rect and a computed style each; no layout engine). The
browser run is test/audit-layout-browser.test.ts, "card-flat", on test/fixtures/card-flat-red.html and card-flat-green.html (it runs on GitHub).

Examples: the red shapes (a card with `0 8px 24px`, a card with a linear-gradient) find, the green twin (the same cards flat, a
popover with the overlay shadow) does not; a focus ring on a focused element, a switch and a scroll cue are not read; an inset 1 px
edge is.
Laws (fast-check):
- F1 clean: a layout of flat cards, and of floating ones (absolute, fixed, a dialog, a popover, a menu, a toast, a tooltip, or inside
  one) with any shadow or gradient, never produces a finding.
- F2 fault: adding a shadow with a blur, or a gradient, to a card in flow always produces a finding that names that card, its
  numbers and the token it should follow.
*/
import fc from 'fast-check'
import { afterEach, expect, test } from 'vitest'
import { cardFlat } from '../src/audit/basics-measures.ts'

type Rect = { x: number; y: number; width: number; height: number }
type Look = {
  position: string
  boxShadow: string
  backgroundImage: string
  backgroundAttachment: string
}
const FLAT: Look = {
  position: 'static',
  boxShadow: 'none',
  backgroundImage: 'none',
  backgroundAttachment: 'scroll',
}

class Fake {
  tagName: string
  id = ''
  classes: string[] = []
  attrs = new Map<string, string>()
  rect: Rect = { x: 0, y: 0, width: 300, height: 120 }
  look: Look = { ...FLAT }
  focusVisible = false
  text = ''
  parent: Fake | null = null
  children: Fake[] = []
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
    return this.text
  }
  getAttribute(n: string) {
    return this.attrs.get(n) ?? null
  }
  append(...c: Fake[]) {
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
  matches(sel: string): boolean {
    return sel.split(/,\s*/).some((one) => this.one(one.trim()))
  }
  closest(sel: string) {
    for (let n: Fake | null = this; n; n = n.parent) if (n.matches(sel)) return n
    return null
  }
  descendants(): Fake[] {
    return this.children.flatMap((c) => [c, ...c.descendants()])
  }
  querySelectorAll(sel: string) {
    return this.descendants().filter((e) => e.matches(sel))
  }
  querySelector(sel: string) {
    return this.querySelectorAll(sel)[0] ?? null
  }
  // compound selectors only: tag, .class, #id, [attr], [attr="v"], :focus-visible
  private one(s: string) {
    if (s === ':focus-visible') return this.focusVisible
    const m = /^([a-z0-9*]*)((?:[#.][\w-]+|\[[^\]]+\])*)$/i.exec(s)
    if (!m) return false
    if (m[1] && m[1] !== '*' && m[1].toUpperCase() !== this.tagName) return false
    for (const t of m[2]!.match(/[#.][\w-]+|\[[^\]]+\]/g) ?? []) {
      if (t[0] === '#') {
        if (this.id !== t.slice(1)) return false
      } else if (t[0] === '.') {
        if (!this.classes.includes(t.slice(1))) return false
      } else {
        const am = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(t)
        const v = am ? this.getAttribute(am[1]!) : null
        if (!am || v === null || (am[2] !== undefined && v !== am[2])) return false
      }
    }
    return true
  }
}

function install(roots: Fake[], width = 1280) {
  const html = new Fake('html')
  const body = new Fake('body')
  html.append(body)
  body.append(...roots)
  const g = globalThis as Record<string, unknown>
  g.document = { documentElement: Object.assign(html, { clientWidth: width }) }
  g.getComputedStyle = (el: Fake) => ({
    ...el.look,
    getPropertyValue: (n: string) => (el.look as Record<string, string>)[n] ?? '',
  })
  return html
}
afterEach(() => {
  const g = globalThis as Record<string, unknown>
  delete g.document
  delete g.getComputedStyle
})

const card = (name: string | null, look: Partial<Look> = {}, rect: Partial<Rect> = {}) => {
  const e = new Fake('section')
  e.classes = ['card']
  e.look = { ...FLAT, ...look }
  e.rect = { x: 20, y: 80, width: 300, height: 120, ...rect }
  if (name) {
    const h = new Fake('h2')
    h.text = name
    e.append(h)
  }
  return e
}
const run = (roots: Fake[], width?: number) => cardFlat(install(roots, width) as never)
// the rule reads `root` only through querySelectorAll, as the real document does

const DROP = 'rgba(0, 0, 0, 0.2) 0px 8px 24px 0px'
const LINEAR = 'linear-gradient(rgb(255, 255, 255), rgb(232, 232, 244))'

test('red: a card with 0 8px 24px and a card with a linear-gradient are findings that name the card, the numbers and the token', () => {
  const f = run([card('Pris', { boxShadow: DROP }), card('Plus', { backgroundImage: LINEAR })])
  expect(f.map((x) => [x.rule, x.message])).toEqual([
    [
      'card-flat',
      'card "Pris" has box-shadow 0 8px 24px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)',
    ],
    [
      'card-flat',
      'card "Plus" has a linear-gradient background; cards are flat (1 px --border, one plain fill): a gradient is not used on a card',
    ],
  ])
})

test('green: the same cards flat, and a popover with the overlay shadow, give nothing', () => {
  const pop = card('Filter', { boxShadow: DROP, position: 'absolute' })
  pop.attrs.set('role', 'dialog')
  expect(run([card('Pris'), card('Plus'), pop])).toEqual([])
})

test('a card inside a popover, a menu or a toast is floating too; a fixed card is', () => {
  const inner = card('Inner', { boxShadow: DROP })
  const menu = new Fake('div')
  menu.classes = ['menu']
  menu.append(inner)
  expect(run([menu, card('Fixed', { boxShadow: DROP, position: 'fixed' })])).toEqual([])
})

test('not read: a focus ring (0 0 0 2px, no blur) on a focused element, the kit switch, a scroll cue; read: the same ring unfocused, an inset 1 px edge', () => {
  const ring = 'rgb(10, 20, 30) 0px 0px 0px 2px'
  const focused = card('Focused', { boxShadow: ring })
  focused.focusVisible = true
  const sw = card('Switch', { boxShadow: DROP })
  sw.classes = ['switch']
  const cue = card('Cue', { backgroundImage: LINEAR, backgroundAttachment: 'local, local, scroll' })
  expect(run([focused, sw, cue])).toEqual([])
  const f = run([
    card('Unfocused', { boxShadow: ring }),
    card('Edge', { boxShadow: 'rgb(10, 20, 30) 0px 0px 0px 1px inset' }),
  ])
  expect(f.map((x) => x.message.split(';')[0])).toEqual([
    'card "Unfocused" has box-shadow 0 0 0 2px',
    'card "Edge" has box-shadow inset 0 0 0 1px',
  ])
})

test('a small mark (under 48 x 32) and a band as wide as the document are not surfaces', () => {
  expect(
    run([
      card('Mark', { boxShadow: DROP }, { width: 40 }),
      card('Band', { boxShadow: DROP }, { width: 1280 }),
    ]),
  ).toEqual([])
})

const nameArb = fc.stringMatching(/^[A-Z][a-z]{2,8}$/)
const shadowArb = fc
  .tuple(
    fc.integer({ min: -20, max: 20 }),
    fc.integer({ min: -20, max: 20 }),
    fc.integer({ min: 1, max: 60 }),
    fc.integer({ min: 0, max: 8 }),
  )
  .map(([x, y, b, s]) => ({ css: `rgba(0, 0, 0, 0.2) ${x}px ${y}px ${b}px ${s}px`, x, y, b, s }))
const gradientArb = fc.constantFrom(
  LINEAR,
  'radial-gradient(circle, rgb(0, 0, 0), rgb(9, 9, 9))',
  'repeating-linear-gradient(red, blue 10%)',
)
const floatArb = fc.constantFrom(
  'absolute',
  'fixed',
  'dialog',
  'popover',
  'menu',
  'toast',
  'tooltip',
)
const sizeArb = fc.record({
  width: fc.integer({ min: 48, max: 600 }),
  height: fc.integer({ min: 32, max: 400 }),
})

// F1: clean layouts never find
test('F1: flat cards, and floating cards with any shadow or gradient, never produce a finding', () => {
  fc.assert(
    fc.property(
      fc.array(fc.tuple(nameArb, sizeArb), { maxLength: 6 }),
      fc.array(
        fc.tuple(nameArb, sizeArb, shadowArb, fc.option(gradientArb), floatArb, fc.boolean()),
        { maxLength: 6 },
      ),
      (flat, floating) => {
        const roots = flat.map(([n, r]) => card(n, {}, r))
        for (const [n, r, sh, gr, how, nested] of floating) {
          const look: Partial<Look> = {
            boxShadow: sh.css,
            backgroundImage: gr ?? 'none',
            ...(how === 'absolute' || how === 'fixed' ? { position: how } : {}),
          }
          const c = card(n, look, r)
          if (how === 'absolute' || how === 'fixed') roots.push(c)
          else {
            const host = new Fake('div')
            if (how === 'dialog') host.attrs.set('role', 'dialog')
            else if (how === 'popover') host.attrs.set('popover', '')
            else if (how === 'tooltip') host.attrs.set('role', 'tooltip')
            else host.classes = [how]
            if (nested) host.append(c)
            else host.look = { ...FLAT, ...look }
            host.rect = { ...r, x: 20, y: 80 }
            roots.push(host)
          }
        }
        expect(run(roots)).toEqual([])
      },
    ),
    { numRuns: 300 },
  )
})

// F2: adding the fault always finds, and the finding names the card, its numbers and the token
test('F2: a shadow with a blur, or a gradient, on a card in flow always produces a finding that names it', () => {
  fc.assert(
    fc.property(
      fc.array(fc.tuple(nameArb, sizeArb), { maxLength: 5 }),
      nameArb,
      sizeArb,
      shadowArb,
      gradientArb,
      fc.constantFrom('shadow', 'gradient'),
      (flat, name, size, sh, gr, fault) => {
        const roots = flat.map(([n, r]) => card(n, {}, r))
        expect(run(roots)).toEqual([])
        roots.push(
          card(name, fault === 'shadow' ? { boxShadow: sh.css } : { backgroundImage: gr }, size),
        )
        const f = run(roots)
        expect(f.length).toBe(1)
        expect(f[0]!.rule).toBe('card-flat')
        expect(f[0]!.message).toContain(`card "${name}"`)
        if (fault === 'shadow') {
          const px = (n: number) => (n === 0 ? '0' : `${n}px`)
          expect(f[0]!.message).toContain(
            `box-shadow ${px(sh.x)} ${px(sh.y)} ${px(sh.b)}${sh.s ? ` ${px(sh.s)}` : ''};`,
          )
          expect(f[0]!.message).toContain('--shadow-overlay')
        } else expect(f[0]!.message).toContain('gradient background')
        expect(f[0]!.message).toContain('--border')
      },
    ),
    { numRuns: 300 },
  )
})
