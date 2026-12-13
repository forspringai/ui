import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

// D-219: a decision number is used once. To find the next free number:
//   rg '^## D-' docs/decisions.md | tail -1
// and take the number above it. Parallel lanes had used one number twice
// (D-169, D-170, D-174, D-175); this test is the net.

// The six inversions already on main (measured on e6a32a0), frozen as
// "number after the heading above it". The file is not reordered: open lane
// PRs append near the end and a reorder would conflict with every one.
// Kit trains 3a and 4 merge lane branches whose numbers were handed out in ranges (lead-brand D-207 to
// D-219, lead-ui from D-220) in merge order, not number order; their inversions, measured on the train
// (kw190/train-4) and by merging main into it, are frozen the same way. D-167 (the site profile's section rules, re-stacked onto main
// after D-231) is the last one: its number was reserved and its tests are named for it. D-210 and D-211 (the canvas and reduced-motion rules, lead-brand t4g) were handed out before D-232 and are appended after it. Numbers are final, so the file is still not reordered.
const KNOWN_INVERSIONS: ReadonlyArray<readonly [number, number]> = [
  [118, 119],
  [122, 123],
  [121, 124],
  [126, 127],
  [163, 166],
  [169, 173],
  [159, 183],
  [199, 206],
  [198, 199],
  [176, 220],
  [175, 176],
  [174, 175],
  [172, 174],
  [177, 178],
  [179, 181],
  [201, 204],
  [200, 201],
  [168, 202],
  [207, 216],
  [209, 217],
  [208, 218],
  [219, 230],
  [213, 219],
  [184, 197],
  [190, 191],
  [167, 231],
  [210, 232],
]

type Heading = { level: 2 | 3; n: number; suffix: string; id: string; line: number }

function parseHeadings(text: string): Heading[] {
  const out: Heading[] = []
  text.split('\n').forEach((raw, i) => {
    const m2 = /^## D-(\d+)([a-z]?)/.exec(raw)
    if (m2) {
      out.push({
        level: 2,
        n: Number(m2[1]),
        suffix: m2[2] ?? '',
        id: `${m2[1]}${m2[2] ?? ''}`,
        line: i + 1,
      })
      return
    }
    const m3 = /^### D-(\d+)/.exec(raw)
    if (m3) out.push({ level: 3, n: Number(m3[1]), suffix: '', id: m3[1] ?? '', line: i + 1 })
  })
  return out
}

function problems(text: string, frozen = KNOWN_INVERSIONS): string[] {
  const found: string[] = []
  const heads = parseHeadings(text)
  const seen = new Map<string, number>()
  let prev: Heading | undefined
  for (const h of heads) {
    if (h.level === 3) {
      const first = seen.get(String(h.n))
      if (first === undefined || first > h.line) {
        found.push(`D-${h.n} follow-up at line ${h.line} has no '## D-${h.n}' heading above it`)
      }
      continue
    }
    const before = seen.get(h.id)
    if (before !== undefined) {
      found.push(
        `D-${h.id} is used twice: lines ${before} and ${h.line}; take the next free number`,
      )
    } else {
      seen.set(h.id, h.line)
    }
    if (
      prev &&
      (h.n < prev.n || (h.n === prev.n && h.suffix <= prev.suffix)) &&
      before === undefined
    ) {
      const ok = frozen.some(([a, b]) => a === h.n && b === prev!.n)
      if (!ok) {
        found.push(
          `D-${h.id} after D-${prev.id} (lines ${h.line} and ${prev.line}): a new decision takes the next number above the last one`,
        )
      }
    }
    prev = h
  }
  return found
}

const FILE = new URL('../docs/decisions.md', import.meta.url)

describe('docs/decisions.md numbering (D-219)', () => {
  test('the log has unique, ascending decision numbers, bar the frozen inversions', () => {
    expect(problems(readFileSync(FILE, 'utf8'))).toEqual([])
  })

  test('a duplicated heading is named with both lines', () => {
    const text = ['## D-1 a', '## D-2 b', '## D-2 c'].join('\n')
    expect(problems(text, [])).toEqual([
      'D-2 is used twice: lines 2 and 3; take the next free number',
    ])
  })

  test('a heading below the last one is named with the one above it', () => {
    const text = ['## D-183 a', '## D-171 b'].join('\n')
    expect(problems(text, [])).toEqual([
      'D-171 after D-183 (lines 2 and 1): a new decision takes the next number above the last one',
    ])
  })

  test('a follow-up needs its heading above it; a suffix is its own id', () => {
    expect(problems(['### D-5, 0.1.1: x', '## D-5 a'].join('\n'), [])).toHaveLength(1)
    expect(
      problems(['## D-5 a', '### D-5, 0.1.1: x', '## D-5a b', '## D-6 c'].join('\n'), []),
    ).toEqual([])
  })

  test('the frozen list is exactly the inversions in the log', () => {
    const text = readFileSync(FILE, 'utf8')
    expect(problems(text, [])).toHaveLength(KNOWN_INVERSIONS.length)
  })
})
