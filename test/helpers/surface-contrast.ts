// What a person sees of a link or a button on a coloured surface (D-292): its words against the ground right under them, its edge and its
// fill against the surface around it, and its focus ring, at rest, under the pointer and focused by the keyboard. The colours are the
// computed ones, drawn into a canvas, so color-mix(), oklab() and a half-transparent wash are read as the pixels they give.

import type { Page } from 'playwright'

type State = 'rest' | 'pointer' | 'focus'

export type Seen = {
  id: string
  state: State
  /** the words (or the glyph) against the ground right under them */
  words: number
  /** the border against the surface around the control; 1 when there is none */
  edge: number
  /** the control's own fill against the surface around it; 1 when it has none */
  fill: number
  /** the focus ring against the surface around the control; 1 when there is none */
  ring: number
  underlined: boolean
  /** all that is drawn, as one string: two states that look the same have the same one */
  look: string
}

const read = (page: Page, id: string, state: State): Promise<Seen> =>
  page.evaluate(
    ([i, st]) => {
      const el = document.getElementById(i!)!
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const cx = canvas.getContext('2d', { willReadFrequently: true })!
      // the pixel that these colours give, laid on each other from the bottom up
      const pixel = (...layers: string[]): number[] => {
        cx.clearRect(0, 0, 1, 1)
        for (const c of layers) {
          cx.fillStyle = c
          cx.fillRect(0, 0, 1, 1)
        }
        return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3)
      }
      const grounds = (from: Element | null): string[] => {
        const out: string[] = ['white']
        const up: string[] = []
        for (let n = from; n; n = n.parentElement) up.push(getComputedStyle(n).backgroundColor)
        return out.concat(up.reverse())
      }
      const lum = (c: number[]): number => {
        const [r, g, b] = c
          .map((v) => v / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
      }
      const ratio = (a: number[], b: number[]): number => {
        const [x, y] = [lum(a), lum(b)]
        return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100
      }
      const s = getComputedStyle(el)
      const around = grounds(el.parentElement)
      const under = grounds(el)
      const has = (style: string, width: string) => style !== 'none' && Number.parseFloat(width) > 0
      const border = has(s.borderTopStyle, s.borderTopWidth)
      const ring = has(s.outlineStyle, s.outlineWidth)
      const words = pixel(...under, s.color)
      const edge = border ? pixel(...around, s.borderTopColor) : pixel(...around)
      return {
        id: i!,
        state: st as 'rest' | 'pointer' | 'focus',
        words: ratio(words, pixel(...under)),
        edge: ratio(edge, pixel(...around)),
        fill: ratio(pixel(...under), pixel(...around)),
        ring: ring ? ratio(pixel(...around, s.outlineColor), pixel(...around)) : 1,
        underlined: s.textDecorationLine.includes('underline'),
        look: [words, edge, pixel(...under), ring, s.textDecorationThickness].join(' '),
      }
    },
    [id, state] as const,
  )

/** Reads each control in each state. The pointer is a real one and the focus is the keyboard's. */
export async function seen(page: Page, ids: string[]): Promise<Seen[]> {
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
  const out: Seen[] = []
  for (const id of ids) {
    await page.mouse.move(0, 0)
    out.push(await read(page, id, 'rest'))
    await page.hover(`#${id}`)
    out.push(await read(page, id, 'pointer'))
    await page.mouse.move(0, 0)
    // a key first, so the browser counts the focus as the keyboard's (:focus-visible)
    await page.keyboard.press('Shift')
    await page.focus(`#${id}`)
    out.push(await read(page, id, 'focus'))
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  }
  return out
}
