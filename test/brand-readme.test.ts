// brand/README.md section 4 is the written brand guide's colour section (and the public brand guide renders it): every
// value in its tables must be the token's, so the prose can never drift from tokens/*.json (D-118, Peter: "one canonical
// brand guide ... so it can't drift").

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { model } from '../src/emit.ts'

const root = join(import.meta.dirname, '..')
const m = model(join(root, 'tokens'))
const palette = JSON.parse(readFileSync(join(root, 'tokens/palette.json'), 'utf8')).palette
const md = readFileSync(join(root, 'brand/README.md'), 'utf8')
const section = md.slice(md.indexOf('## 4. Colour'), md.indexOf('## 5. '))
const rows = section.split('\n').filter((l) => /^\|.*`#[0-9A-Fa-f]{6}`.*`#[0-9A-Fa-f]{6}`/.test(l))
const hexes = (l: string) => [...l.matchAll(/`(#[0-9A-Fa-f]{6})`/g)].map((x) => x[1]!.toLowerCase())
const PRODUCT: Record<string, string> = {
  'Forspring and': 'forspring',
  Spring: 'spring',
  SiteSpring: 'sitespring',
  DataSpring: 'dataspring',
  AppSpring: 'appspring',
  PulseSpring: 'pulsespring',
  FlowSpring: 'flowspring',
}

test('section 4 has its tables', () => expect(rows.length).toBeGreaterThanOrEqual(25))

// Sections 5 and 6 (D-205): the few sentences with a number are pinned one by one. Each regex must match, so
// rewording a sentence fails its test (it names the sentence) instead of skipping it.
for (const h of ['## 4. Colour', '## 5. Type', '## 6. Layout and geometry', '## 7. '])
  expect(md.indexOf(h), `README heading missing (renamed?): ${h}`).toBeGreaterThan(0)
const sec5 = md.slice(md.indexOf('## 5. Type'), md.indexOf('## 6. Layout and geometry'))
const sec6 = md.slice(md.indexOf('## 6. Layout and geometry'), md.indexOf('## 7. '))
const flat = (s: string) => s.replace(/\s+/g, ' ')
const found = (text: string, re: RegExp, sentence: string): RegExpExecArray => {
  const x = re.exec(flat(text))
  expect(x, `README sentence not found (reworded?): ${sentence}`).toBeTruthy()
  return x!
}
const nums = (x: RegExpExecArray, from = 1) => x.slice(from).map(Number)

describe('section 5 (Type) is the tokens', () => {
  const ladderRows = sec5
    .split('\n')
    .filter((l) => /^\|[^|]+\|\s*\d+\s*\|[^|]+\|\s*[\d ]+(to \d+)?\s*\|$/.test(l))

  test('the ladder table has its rows', () => expect(ladderRows.length).toBe(5))

  test('ladder table: chrome steps (label, meta, title, body, figure) equal text.chrome.*', () => {
    for (const step of Object.keys(m.text.chrome!)) {
      const row = ladderRows.find((l) => l.split('|')[1]!.trim().startsWith(`${step}:`))
      expect(row, `ladder row for chrome step ${step}`).toBeTruthy()
      expect(Number(row!.split('|')[2]), `chrome ${step}`).toBe(m.text.chrome![step])
    }
  })

  test('ladder table: content steps (small, body, lede, h3, h2) equal text.content.*', () => {
    for (const step of ['small', 'body', 'lede', 'h3', 'h2']) {
      const row = ladderRows.find((l) => l.split('|')[3]!.trim().startsWith(step))
      expect(row, `ladder row for content step ${step}`).toBeTruthy()
      expect(Number(row!.split('|')[4]), `content ${step}`).toBe(m.text.content![step])
    }
  })

  test('ladder table: "h1 (phone to wide) | 30 to 40" equals text.content.h1-min and h1', () => {
    const x = found(
      sec5,
      /\| h1 \(phone to wide\) \| (\d+) to (\d+) \|/,
      'h1 (phone to wide) | 30 to 40',
    )
    expect(nums(x)).toEqual([m.text.content!['h1-min'], m.text.content!.h1])
  })

  test('"Marketing ... eyebrow 13, lede 20, h3 24, h2 30 to 36, h1 48 to 72" equals text.marketing.*', () => {
    const x = found(
      sec5,
      /eyebrow (\d+), lede (\d+), h3 (\d+), h2 (\d+) to (\d+), h1 (\d+) to (\d+)\./,
      'eyebrow 13, lede 20, h3 24, h2 30 to 36, h1 48 to 72',
    )
    const t = m.text.marketing!
    expect(nums(x)).toEqual([t.eyebrow, t.lede, t.h3, t['h2-min'], t.h2, t['h1-min'], t.h1])
  })

  test('"Nothing under 11 px" is the smallest ladder step', () => {
    const x = found(sec5, /Nothing under (\d+) px/, 'Nothing under 11 px')
    const all = Object.values(m.text).flatMap((l) => Object.values(l))
    expect(Number(x[1])).toBe(Math.min(...all))
  })

  test('"running text at 1.55, chrome at 1.3 to 1.4 (a figure 1.1), headings tightening to 1.05" equals leading.*', () => {
    const x = found(
      sec5,
      /running text at ([\d.]+), chrome at ([\d.]+) to ([\d.]+) \(a figure ([\d.]+)\), headings tightening to ([\d.]+)/,
      'running text at 1.55, chrome at 1.3 to 1.4 (a figure 1.1), headings tightening to 1.05',
    )
    const chrome = m.leading.chrome!
    // figure is a metric value: one line in its own box, like leading.solid, so the chrome range leaves it out
    // and the sentence names it (D-205).
    const rest = Object.entries(chrome)
      .filter(([k]) => k !== 'figure')
      .map(([, v]) => v)
    const headings = ['content', 'marketing'].flatMap((l) =>
      Object.entries(m.leading[l]!)
        .filter(([k]) => /^h\d/.test(k))
        .map(([, v]) => v),
    )
    expect(nums(x)).toEqual([
      m.leading.content!.body,
      Math.min(...rest),
      Math.max(...rest),
      chrome.figure,
      Math.min(...headings),
    ])
  })
})

describe('section 6 (Layout and geometry) is the tokens', () => {
  test('"Radii: control 3 px ..., card 6 px, panel 10 px" equals radius.*', () => {
    const x = found(
      sec6,
      /Radii:\*\* control (\d+) px.*?, card (\d+) px, panel (\d+) px/,
      'Radii: control 3 px, card 6 px, panel 10 px',
    )
    expect(nums(x)).toEqual([m.radius.control, m.radius.card, m.radius.panel])
  })

  test('"Spacing: ... 4, 8, 12, ... 64 px (space.1 to space.16)" equals the space scale in order', () => {
    const x = found(
      sec6,
      /Spacing:\*\*.*?: ((?:\d+, )+\d+) px \(`space\.(\d+)` to `space\.(\d+)`\)/,
      'Spacing: 4, 8, ... 64 px (space.1 to space.16)',
    )
    const steps = Object.keys(m.space)
      .map(Number)
      .sort((a, b) => a - b)
    expect(x[1]!.split(', ').map(Number)).toEqual(steps.map((k) => m.space[k]))
    expect([Number(x[2]), Number(x[3])]).toEqual([steps[0], steps.at(-1)])
  })

  test('"Control heights: 44 px ... 32 px ... 44 px" equals control.*', () => {
    const x = found(
      sec6,
      /Control heights:\*\* (\d+) px .*?\(`control\.height`\), (\d+) px .*?\(`control\.height-small`\), and (\d+) px .*?\(`control\.touch`\)/,
      'Control heights: 44 px, 32 px, 44 px',
    )
    expect(nums(x)).toEqual([m.control.height, m.control['height-small'], m.control.touch])
  })

  test('"shadow.overlay (0 4 16 px)" and "shadow.raised (0 1 2 px)" equal tokens/shadow.json', () => {
    const x = found(
      sec6,
      /`shadow\.overlay` \((\d+) (\d+) (\d+) px\).*?`shadow\.raised` \((\d+) (\d+) (\d+) px\)/,
      'shadow.overlay (0 4 16 px), shadow.raised (0 1 2 px)',
    )
    const geom = (name: string) => {
      const g = /^(\d+)(?:px)? (\d+)px (\d+)px/.exec(m.shadow[name]!.light)
      expect(g, `shadow.${name} as CSS: ${m.shadow[name]!.light}`).toBeTruthy()
      return nums(g!)
    }
    expect(nums(x)).toEqual([...geom('overlay'), ...geom('raised')])
  })

  test('"phone 560 px", "tablet 800 px", "wide 1280 px" equal breakpoint.*', () => {
    const x = found(
      sec6,
      /phone (\d+) px .*?tablet (\d+) px .*?wide (\d+) px/,
      'phone 560 px, tablet 800 px, wide 1280 px',
    )
    expect(nums(x)).toEqual([m.breakpoint.phone, m.breakpoint.tablet, m.breakpoint.wide])
  })

  test('"fast 0.15 s", "base 0.25 s", "slow 0.6 s", "pulse 1.4 s" equal motion.duration.*', () => {
    const x = found(
      sec6,
      /`motion\.duration\.fast` ([\d.]+) s .*?`base` ([\d.]+) s .*?`slow` ([\d.]+) s .*?`pulse` ([\d.]+) s/,
      'motion.duration.fast 0.15 s, base 0.25 s, slow 0.6 s, pulse 1.4 s',
    )
    const d = m.motion.duration
    expect(nums(x)).toEqual([d.fast, d.base, d.slow, d.pulse])
  })
})

describe("every colour row is the token's value", () => {
  for (const l of rows) {
    const cells = l.split('|').map((c) => c.trim())
    const [light, dark] = hexes(l)
    const role = /`([a-z-]+)`/.exec(cells[2]!)?.[1] ?? /^`([a-z-]+)`/.exec(cells[1]!)?.[1]
    const product = Object.entries(PRODUCT).find(([k]) => cells[1]!.startsWith(k))?.[1]
    test(cells[1]!, () => {
      if (cells[1] === 'faint') {
        expect([light, dark]).toEqual([
          palette.light.faint.$value.hex,
          palette.dark.faint.$value.hex,
        ])
      } else if (product) {
        expect({ light, dark }).toEqual(m.product[product]!.primary)
      } else {
        expect(role, `a role in ${l}`).toBeTruthy()
        expect({ light, dark }).toEqual(m.colors[role!])
      }
    })
  }
})
