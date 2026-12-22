// The primary button's fill under the pointer (--_hover, css/components.css), worked out from the roles: what contrast.test.ts holds for the
// products and theme.test.ts for a customer's theme (D-296).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mix } from '../../src/color.ts'
import type { Mode } from '../../src/emit.ts'

const css = readFileSync(join(import.meta.dirname, '../../css/components.css'), 'utf8')
const rule = /--_hover: color-mix\(in srgb, var\(--primary\) (\d+)%, (.+)\);/.exec(css)!

export function primaryHover(role: (name: string) => string, mode: Mode): string {
  const pair = /^light-dark\(var\(--([\w-]+)\), var\(--([\w-]+)\)\)$/.exec(rule[2]!)
  const towards = pair ? pair[mode === 'light' ? 1 : 2]! : /^var\(--([\w-]+)\)$/.exec(rule[2]!)![1]!
  return mix(role('primary'), role(towards), Number(rule[1]) / 100)
}
