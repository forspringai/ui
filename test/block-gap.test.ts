/*
block-gap (D-159) in Node, over a small fake DOM (the idea of test/audit-rules.property.test.ts, cut down to what blockGap and
blockGapMarketing call): a tree of elements with a tag, classes, attributes and a rect, and the few computed styles the rules read.
It is not a layout engine: a box's rect is what the test says, so the red and green cases here are the same shapes as
test/fixtures/block-gap-red.html and block-gap-green.html, and the browser test (test/audit-layout-browser.test.ts, "block-gap") draws them for real.

The laws:
- B1 clean: a stack whose gaps are all the same rhythm token (each within 1 px) never produces a finding.
- B2 fault: the same stack with one gap that is no token (more than 1 px from 4, 8, 16, 24 and 48) always produces a finding, and it
  names that gap.
- B3 mixed: a stack whose gaps are two different tokens always produces one finding on the container.
- B4 exempt: the fault after a heading, behind a rule, side by side or at 1 px or less produces nothing.
*/
import fc from 'fast-check'
import { afterEach, expect, test } from 'vitest'
import { blockGap, blockGapMarketing } from '../src/audit/basics-measures.ts'

type Rect = { x: number; y: number; width: number; height: number }
class FakeEl {
  tagName: string
  id = ''
  classes: string[] = []
  attrs = new Map<string, string>()
  rect: Rect = { x: 0, y: 0, width: 0, height: 0 }
  text = ''
  style: Record<string, string> = { display: 'block', position: 'static', float: 'none' }
  parent: FakeEl | null = null
  children: FakeEl[] = []
  constructor(tag: string) {
    this.tagName = tag.toUpperCase()
  }
  get parentElement() {
    return this.parent
  }
  get classList() {
    return this.classes
  }
  get textContent(): string {
    return this.text || this.children.map((c) => c.textContent).join(' ')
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
  matches(sel: string): boolean {
    return sel.split(/,\s*/).some((one) => {
      // a child combinator ("main > section"): the parent matches the left side
      const [self, ...up] = one.split(/\s*>\s*/).reverse()
      return (
        this.matchesOne(self!.trim()) &&
        (up.length === 0 || (this.parent?.matches(up.reverse().join(' > ')) ?? false))
      )
    })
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
  querySelector(sel: string) {
    return this.querySelectorAll(sel)[0] ?? null
  }
  private matchesOne(one: string) {
    const m = /^([a-z0-9*]*)((?:[#.][\w-]+|\[[^\]]+\])*)$/i.exec(one)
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
        const v = this.attrs.get(am[1]!) ?? null
        if (am[2] === undefined ? v === null : v !== am[2]) return false
      }
    }
    return true
  }
}

function install(roots: FakeEl[], clientWidth = 1280) {
  const html = new FakeEl('html')
  const body = new FakeEl('body')
  html.append(body)
  body.append(...roots)
  const g = globalThis as Record<string, unknown>
  g.document = {
    documentElement: Object.assign(html, { clientWidth }),
    body,
    querySelectorAll: (s: string) => html.querySelectorAll(s),
  }
  g.getComputedStyle = (el: FakeEl) =>
    new Proxy(el.style, {
      get: (t, k) =>
        k === 'getPropertyValue'
          ? (n: string) => t[n.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())] ?? ''
          : typeof k === 'string'
            ? (t[k] ?? '')
            : undefined,
    })
  return g.document as ParentNode
}
afterEach(() => {
  const g = globalThis as Record<string, unknown>
  delete g.document
  delete g.getComputedStyle
})

const TOKENS = [4, 8, 16, 24, 48]
const el = (tag: string, id: string, rect: Rect, text = '') => {
  const e = new FakeEl(tag)
  e.id = id
  e.rect = rect
  e.text = text
  return e
}
/** A section with one block per height in `gaps.length + 1`, each `gap` px below the one before (400 wide, 100 tall). */
function stack(gaps: number[], opts: { tag?: string; names?: string[] } = {}) {
  const box = el('section', 'stack', { x: 0, y: 0, width: 400, height: 10_000 })
  let y = 0
  for (let i = 0; i <= gaps.length; i++) {
    box.append(
      el(
        opts.tag ?? 'div',
        `b${i}`,
        { x: 0, y, width: 400, height: 100 },
        opts.names?.[i] ?? `Blok ${i}`,
      ),
    )
    y += 100 + (gaps[i] ?? 0)
  }
  return box
}
const run = (box: FakeEl) => blockGap(install([box]))

test('two cards 36 px apart: one finding, with the two names, the gap and the tokens', () => {
  const found = run(stack([36], { names: ['Introduktion', 'Priser'] }))
  expect(found.map((f) => [f.rule, f.selector, f.message])).toEqual([
    [
      'block-gap',
      'div#b1',
      'gap between "Introduktion" and "Priser" is 36 px; the rhythm is 16, 24 or 48 (--rhythm-stack, --rhythm-flow, --rhythm-section)',
    ],
  ])
})

test('the same cards 24 px apart: nothing', () => {
  expect(run(stack([24]))).toEqual([])
})

test('16 here, 24 there: one finding on the container, naming both', () => {
  const found = run(stack([16, 24]))
  expect(found.length).toBe(1)
  expect(found[0]!.selector).toBe('section#stack')
  expect(found[0]!.message).toContain('16 px between')
  expect(found[0]!.message).toContain('24 px between')
})

test('B1: a stack on one rhythm token (each gap within 1 px of it) never produces a finding', () => {
  fc.assert(
    fc.property(
      fc.constantFrom(...TOKENS),
      fc.array(fc.double({ min: -1, max: 1, noNaN: true }), { minLength: 1, maxLength: 8 }),
      (token, jitter) => {
        expect(run(stack(jitter.map((j) => token + j)))).toEqual([])
        afterEachReset()
      },
    ),
    { numRuns: 300 },
  )
})

// the fast-check counterexample of B1 (a token plus float noise at the 1 px edge), kept as a deterministic case:
// the drawn gap is 49.00000000000003 after the positions are summed, which is "1 px from 48" and must stay clean
test('B1 regression: a token plus float noise at the 1 px edge is not a finding', () => {
  for (const [token, jitter] of [
    [48, [-1.78e-14, 0.99999999999998, 0]], // the counterexample as fast-check printed it
    [48, [0.99999999999998, 1, 0]], // the same edge, found by probing: the summed positions read 49.00000000000003
    [48, [0.99999999999998, 1, -1]],
    [16, [1, 1, 1]],
  ] as const) {
    expect(run(stack(jitter.map((j) => token + j)))).toEqual([])
    afterEachReset()
  }
})

test('a gap 1.5 px off its token is still a finding', () => {
  expect(run(stack([49.5])).length).toBe(1)
  expect(run(stack([22.5])).length).toBe(1)
})

// a gap more than 1 px from every token (and over 1 px, so it is a gap at all)
const offToken = fc
  .double({ min: 2, max: 120, noNaN: true })
  .filter((g) => TOKENS.every((t) => Math.abs(t - g) > 1.01))

test('B2: one gap that is no token is always a finding, and it names that gap', () => {
  fc.assert(
    fc.property(
      fc.constantFrom(...TOKENS),
      fc.integer({ min: 0, max: 5 }),
      fc.integer({ min: 0, max: 5 }),
      offToken,
      (token, n, at, bad) => {
        const gaps = Array.from({ length: n + 1 }, () => token)
        gaps[at % gaps.length] = bad
        const found = run(stack(gaps))
        expect(found.some((f) => f.message.includes(`is ${Math.round(bad * 10) / 10} px`))).toBe(
          true,
        )
        afterEachReset()
      },
    ),
    { numRuns: 300 },
  )
})

test('B3: a stack with two different tokens always has a finding on its container', () => {
  fc.assert(
    fc.property(
      fc.constantFrom(...TOKENS),
      fc.constantFrom(...TOKENS),
      fc.array(fc.constantFrom(0, 1), { minLength: 0, maxLength: 6 }),
      (a, b, rest) => {
        fc.pre(a !== b)
        const found = run(stack([a, b, ...rest.map((i) => (i ? a : b))]))
        expect(found.some((f) => f.selector === 'section#stack')).toBe(true)
        afterEachReset()
      },
    ),
    { numRuns: 200 },
  )
})

test('B4: the gap after a heading, behind a rule, side by side, or 1 px or less is not read', () => {
  fc.assert(
    fc.property(offToken, (bad) => {
      // after a heading
      const head = stack([bad])
      head.children[0]!.tagName = 'H2'
      expect(run(head)).toEqual([])
      afterEachReset()
      // behind a rule
      const ruled = stack([bad])
      const hr = el('hr', 'rule', { x: 0, y: 105, width: 400, height: 1 })
      ruled.children.splice(1, 0, hr)
      hr.parent = ruled
      expect(run(ruled)).toEqual([])
      afterEachReset()
      // side by side: the second block starts beside the first
      const row = stack([bad])
      row.children[1]!.rect = { x: 450, y: 0, width: 400, height: 100 }
      expect(run(row)).toEqual([])
      afterEachReset()
    }),
    { numRuns: 100 },
  )
  for (const gap of [0, 0.5, 1]) expect(run(stack([gap]))).toEqual([])
})

test('a card is a container; what lies inside a nav or a bar is not read', () => {
  const wrapped = el('nav', 'bar', { x: 0, y: 0, width: 400, height: 10_000 }).append(stack([36]))
  expect(run(wrapped)).toEqual([])
  afterEachReset()
  const card = stack([36])
  card.tagName = 'DIV'
  card.classes = ['card']
  expect(run(card).length).toBe(1)
})

function afterEachReset() {
  const g = globalThis as Record<string, unknown>
  delete g.document
  delete g.getComputedStyle
}

function sections(top: number, bottom: number, clientWidth: number) {
  const main = el('main', 'm', { x: 0, y: 0, width: clientWidth, height: 1000 })
  const s = el('section', 'hero', { x: 0, y: 0, width: clientWidth, height: 300 })
  s.style.paddingTop = `${top}px`
  s.style.paddingBottom = `${bottom}px`
  main.append(s)
  return blockGapMarketing(install([main], clientWidth))
}

test('marketing section padding: 64 wide and 40 on a phone, within 1 px', () => {
  expect(sections(64, 64, 1280)).toEqual([])
  expect(sections(64.8, 63.2, 1280)).toEqual([])
  expect(sections(40, 40, 380)).toEqual([])
  expect(sections(80, 64, 1280).map((f) => f.message)).toEqual([
    'section#hero has 80 px of padding above; a marketing section has 64 px on a wide window and 40 px on a phone',
  ])
  expect(sections(64, 64, 380).length).toBe(2)
  // a side with no padding of its own is left to the content
  expect(sections(0, 64, 1280)).toEqual([])
})
