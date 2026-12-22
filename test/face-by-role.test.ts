/*
face-by-role (D-160) in Node, over a small fake DOM: red and green examples, and one property law (fast-check). The browser test is
test/audit-type-browser.test.ts ("face-by-role"), which runs on GitHub; this file runs here without a browser.

The fake DOM is only what faceByRole calls: elements with a tag, id, classes, attributes, a computed style (font-family,
font-weight, font-size, text-transform), text nodes (each with a number of lines), matches / closest for comma lists of simple
selectors (tag, .class, [attr], [attr="v"]), and createRange over a text node. Not a layout engine.

Law F1: a page where every face sits at its job (headings in Condensed at 700 to 900, Mono only in code, kbd, samp, pre, [data-mono]
or an upper case 13 px eyebrow, Archivo everywhere else) never gives a finding, whatever the text and the order; adding one fault
(running text in Condensed, a heading in Condensed under 700, a label or paragraph in Mono, a bad eyebrow) always gives one.
*/
import fc from 'fast-check'
import { afterEach, expect, test } from 'vitest'
import { faceByRole } from '../src/audit/basics-measures.ts'

class FakeText {
  nodeType = 3
  nodeValue: string
  lines: number
  constructor(nodeValue: string, lines = 1) {
    this.nodeValue = nodeValue
    this.lines = lines
  }
}
type St = { family: string; weight: string; size: string; transform: string }
class FakeEl {
  nodeType = 1
  tagName: string
  id = ''
  classList: string[] = []
  attrs = new Map<string, string>()
  parentElement: FakeEl | null = null
  childNodes: (FakeEl | FakeText)[] = []
  st: St = { family: 'Archivo, Arial, sans-serif', weight: '400', size: '15px', transform: 'none' }
  constructor(tag: string) {
    this.tagName = tag.toUpperCase()
  }
  get children() {
    return this.childNodes.filter((c): c is FakeEl => c instanceof FakeEl)
  }
  append(...c: (FakeEl | FakeText)[]) {
    for (const k of c) {
      if (k instanceof FakeEl) k.parentElement = this
      this.childNodes.push(k)
    }
    return this
  }
  checkVisibility() {
    return true
  }
  getBoundingClientRect() {
    return { x: 0, y: 0, width: 200, height: 20 }
  }
  getAttribute(n: string) {
    return this.attrs.get(n) ?? null
  }
  get textContent(): string {
    return this.childNodes.map((c) => (c instanceof FakeEl ? c.textContent : c.nodeValue)).join('')
  }
  descendants(): FakeEl[] {
    return this.children.flatMap((c) => [c, ...c.descendants()])
  }
  querySelectorAll(_sel: string) {
    return this.descendants()
  }
  matches(sel: string) {
    return sel.split(/,\s*/).some((one) => {
      const m = /^([a-z0-9*]*)((?:\.[\w-]+|\[[^\]]+\])*)$/i.exec(one.trim())
      if (!m) return false
      if (m[1] && m[1] !== '*' && m[1].toUpperCase() !== this.tagName) return false
      for (const t of m[2]!.match(/\.[\w-]+|\[[^\]]+\]/g) ?? []) {
        if (t[0] === '.') {
          if (!this.classList.includes(t.slice(1))) return false
        } else {
          const am = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(t)!
          const v = this.getAttribute(am[1]!)
          if (am[2] === undefined ? v === null : v !== am[2]) return false
        }
      }
      return true
    })
  }
  closest(sel: string) {
    for (let n: FakeEl | null = this; n; n = n.parentElement) if (n.matches(sel)) return n
    return null
  }
}

function install(body: FakeEl[]) {
  const html = new FakeEl('html')
  const b = new FakeEl('body')
  html.append(b)
  b.append(...body)
  const g = globalThis as Record<string, unknown>
  g.document = {
    documentElement: html,
    createRange: () => {
      let t: FakeText | null = null
      return {
        selectNodeContents: (n: FakeText) => void (t = n),
        getClientRects: () =>
          Array.from({ length: t?.lines ?? 0 }, (_, i) => ({ width: 100, top: i * 20 })),
        detach() {},
      }
    },
  }
  g.getComputedStyle = (el: FakeEl) => ({
    fontFamily: el.st.family,
    fontWeight: el.st.weight,
    fontSize: el.st.size,
    textTransform: el.st.transform,
  })
  return html
}
afterEach(() => {
  const g = globalThis as Record<string, unknown>
  delete g.document
  delete g.getComputedStyle
})

const COND = '"Archivo Condensed", "Arial Narrow", Arial, sans-serif'
const MONO = '"Space Mono", "Courier New", monospace'
function el(tag: string, text: string, st: Partial<St> = {}, ...more: string[]) {
  const e = new FakeEl(tag)
  e.st = { ...e.st, ...st }
  if (text) e.append(new FakeText(text))
  for (const m of more) e.classList.push(m)
  return e
}
const run = (...body: FakeEl[]) => faceByRole(install(body) as unknown as ParentNode)
const sel = (fs: ReturnType<typeof run>) => fs.map((f) => `${f.selector}: ${f.message}`)

test('red: a paragraph in Condensed and a label in Mono are the findings the rule names', () => {
  const out = run(el('p', 'Opening hours', { family: COND }), el('label', 'Name', { family: MONO }))
  expect(out.map((f) => f.message)).toEqual([
    'p uses Archivo Condensed (display only: headings 700 to 900)',
    'label uses Space Mono (code and identifiers only)',
  ])
  expect(new Set(out.map((f) => f.rule))).toEqual(new Set(['face-by-role']))
})

test('red: a button label, a long text and a two-line text in Condensed; a heading under 700; an eyebrow that is not upper case at 13 px', () => {
  const btnLabel = el('span', 'Save', { family: COND })
  const button = new FakeEl('button').append(btnLabel)
  const long = el('div', 'x'.repeat(40), { family: COND })
  const wrapped = new FakeEl('div')
  wrapped.st = { ...wrapped.st, family: COND }
  wrapped.append(new FakeText('Two lines', 2))
  const thin = el('h2', 'Orders', { family: COND, weight: '400' })
  const eyebrow = el('p', 'Orders', { family: MONO, transform: 'none', size: '12px' }, 'eyebrow')
  const out = run(button, long, wrapped, thin, eyebrow)
  expect(out.length).toBe(5)
  expect(out.find((f) => f.message.startsWith('h2'))!.message).toContain('at weight 400')
})

test('green: h1 at 900 and a long h2 at 700 in Condensed, code and pre and [data-mono] in Mono, the upper case 13 px eyebrow, Archivo text', () => {
  const mono = (tag: string) => el(tag, 'id-4711', { family: MONO })
  const dm = el('span', '4711', { family: MONO })
  dm.attrs.set('data-mono', '')
  const eyebrow = el(
    'p',
    'ORDERS',
    { family: MONO, transform: 'uppercase', size: '13px' },
    'eyebrow',
  )
  const out = run(
    el('h1', 'Acme', { family: COND, weight: '900' }),
    el('h2', 'x'.repeat(60), { family: COND, weight: '700' }),
    mono('code'),
    mono('kbd'),
    mono('pre'),
    dm,
    eyebrow,
    el('p', 'Opening hours'),
    el('label', 'Name'),
  )
  expect(sel(out)).toEqual([])
})

test('[data-specimen] skips face-by-role for either face inside it, and only there', () => {
  const specimen = () => {
    const fig = new FakeEl('figure')
    fig.attrs.set('data-specimen', '')
    return fig
  }
  const inside = specimen().append(
    el('p', 'Forspring', { family: COND }),
    el('p', 'Space Mono sample', { family: MONO }),
  )
  expect(sel(run(inside))).toEqual([])
  expect(run(el('p', 'Forspring', { family: COND })).length).toBe(1)
  expect(run(el('p', 'Space Mono sample', { family: MONO })).length).toBe(1)
})

test('an eyebrow that is upper case but not 13 px is a finding; text inside an svg is left out', () => {
  const eyebrow = el(
    'p',
    'ORDERS',
    { family: MONO, transform: 'uppercase', size: '16px' },
    'eyebrow',
  )
  const svg = new FakeEl('svg').append(el('text', 'Forspring', { family: COND }))
  expect(run(eyebrow, svg).length).toBe(1)
})

// F1. A clean page never has a finding; adding one fault always has.
const word = fc.stringMatching(/^[A-Za-z][A-Za-z ]{0,30}$/)
const cleanArb = fc.array(
  fc.oneof(
    fc.record({ kind: fc.constant('h'), text: word, weight: fc.constantFrom('700', '800', '900') }),
    fc.record({ kind: fc.constant('code'), text: word }),
    fc.record({ kind: fc.constant('p'), text: word }),
    fc.record({ kind: fc.constant('label'), text: word }),
    fc.record({ kind: fc.constant('eyebrow'), text: word }),
  ),
  { maxLength: 10 },
)
const build = (
  cs: Parameters<typeof cleanArb.map>[0] extends (v: infer V) => unknown ? V : never,
) =>
  cs.map((c) => {
    if (c.kind === 'h')
      return el('h2', c.text, { family: COND, weight: (c as { weight: string }).weight })
    if (c.kind === 'code') return el('code', c.text, { family: MONO })
    if (c.kind === 'eyebrow')
      return el(
        'p',
        `${c.text.toUpperCase()}X`,
        { family: MONO, transform: 'uppercase', size: '13px' },
        'eyebrow',
      )
    return el(c.kind, c.text)
  })
const faultArb = fc.constantFrom(
  () => el('p', 'Opening hours', { family: COND }),
  () => el('li', 'Opening hours', { family: COND }),
  () => el('h3', 'Opening hours', { family: COND, weight: '400' }),
  () => el('label', 'Name', { family: MONO }),
  () => el('p', 'Opening hours', { family: MONO }),
  () => el('p', 'ORDERS', { family: MONO, transform: 'uppercase', size: '12px' }, 'eyebrow'),
)
test('F1: a clean page has no finding; adding one fault always gives a finding', () => {
  fc.assert(
    fc.property(cleanArb, faultArb, fc.nat(), (clean, fault, at) => {
      expect(sel(run(...build(clean)))).toEqual([])
      const page = build(clean)
      page.splice(at % (page.length + 1), 0, fault())
      expect(run(...page).length).toBeGreaterThanOrEqual(1)
    }),
    { numRuns: 300 },
  )
})

test('a measure quoted in a spec table cell is left alone; a word label or a sentence in a cell, and a measure outside a cell, are findings', () => {
  const cell = (tag: string, ...kids: (FakeEl | FakeText)[]) => new FakeEl(tag).append(...kids)
  const table = (c: FakeEl) => new FakeEl('table').append(new FakeEl('tr').append(c))
  const green = table(
    cell(
      'td',
      el('span', 'height 44px', { family: MONO }),
      new FakeText('\n'),
      el('span', 'rgb(58, 79, 209)', { family: MONO }),
      new FakeText('\n'),
      el('span', 'Archivo', { family: MONO }),
    ),
  )
  expect(sel(run(green))).toEqual([])
  const label = table(cell('td', el('span', 'Customer name', { family: MONO })))
  const sentence = table(cell('td', el('span', 'Moved 2 hours earlier.', { family: MONO })))
  const outside = el('p', 'height 44px', { family: MONO })
  expect(run(label, sentence, outside).length).toBe(3)
})
