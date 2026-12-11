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
