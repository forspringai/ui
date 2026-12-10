// D-123: productMark(), a product's doll on a tile of its own colour. The doll is a graphic, so it needs 3:1 against the tile
// (WCAG 1.4.11) in every product and both themes; the greyed "off" tile likewise. The helper refuses a product it does not know.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { contrast, mix } from '../src/color.ts'
import { MODES, model } from '../src/emit.ts'
import { type Product, productMark } from '../src/html.ts'

const root = join(import.meta.dirname, '..')
const m = model(join(root, 'tokens'))
const css = readFileSync(join(root, 'css/components.css'), 'utf8')
// The tile is the mark's colour at N% alpha (color-mix(in srgb, var(--mark) N%, transparent)), read from the rule so the test
// follows it; on a card it composites to the mix of the two.
const tint =
  Number(
    /\.product-mark \{[^}]*color-mix\(in srgb, var\(--mark\) (\d+)%, transparent\)/.exec(css)![1],
  ) / 100

test.each(m.products)('%s: the doll is 3:1 or more on its tile, light and dark', (p) => {
  for (const mode of MODES) {
    const doll = m.product[p]!.mark[mode]
    const tile = mix(doll, m.colors.card![mode], tint)
    expect(contrast(doll, tile), `${p} ${mode} ${doll} on ${tile}`).toBeGreaterThanOrEqual(3)
    // and the tile stands apart from the card it sits on
    expect(tile, `${p} ${mode}`).not.toBe(m.colors.card![mode])
  }
})

test('off: the grey doll is 3:1 or more on the grey tile, light and dark', () => {
  for (const mode of MODES)
    expect(
      contrast(m.colors['muted-foreground']![mode], m.colors.muted![mode]),
      mode,
    ).toBeGreaterThanOrEqual(3)
})

test('markup: decoration by default, an image with a name when labelled, sizes and state as classes', () => {
  expect(String(productMark('sitespring'))).toMatch(
    /^<span class="product-mark" data-product="sitespring" aria-hidden="true"><svg class="mark"/,
  )
  expect(String(productMark('pulsespring', { small: true, off: true }))).toMatch(
    /^<span class="product-mark small off" data-product="pulsespring" aria-hidden="true">/,
  )
  expect(String(productMark('dataspring', { label: 'DataSpring' }))).toMatch(
    /^<span class="product-mark" data-product="dataspring" role="img" aria-label="DataSpring">/,
  )
  expect(() => productMark('nope' as Product)).toThrow(/no product named "nope"/)
})
