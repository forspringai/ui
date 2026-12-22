// The box a brand SVG's ink fills, from the coordinates of its paths: no renderer and no pixels, so a build can ask it.
// It reads what the brand files hold (src/brand.ts): <path> elements with an optional translate() and scale(), filled or
// stroked. Anything else throws, so a new kind of shape cannot be left out of the box without a word.

export type Bounds = { left: number; top: number; right: number; bottom: number }

const NUMBERS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7, Z: 0 }

/** Where a curve with these control values turns, as values of the curve (its ends are added by the caller). */
function turns(p: number[]): number[] {
  const at = (t: number): number => {
    let v = p
    while (v.length > 1) v = v.slice(1).map((n, i) => v[i]! + (n - v[i]!) * t)
    return v[0]!
  }
  // The derivative's own control values, then its roots in (0, 1).
  const d = p.slice(1).map((n, i) => n - p[i]!)
  const [a, b, c] =
    d.length === 3
      ? [d[0]! - 2 * d[1]! + d[2]!, 2 * (d[1]! - d[0]!), d[0]!]
      : [0, d[1]! - d[0]!, d[0]!]
  const roots =
    Math.abs(a) < 1e-9
      ? [-c / b]
      : [1, -1].map((s) => (-b + s * Math.sqrt(b * b - 4 * a * c)) / (2 * a))
  return roots.filter((t) => t > 0 && t < 1).map(at)
}

/** The outermost points of a circle's arc between its ends. The brand files have circles only. */
function arcTurns(x0: number, y0: number, a: number[], x1: number, y1: number): [number, number][] {
  const [rx, ry, , large, sweep] = a as [number, number, number, number, number]
  if (rx !== ry) throw new Error(`ink-bounds: an arc that is not a circle's (${rx} by ${ry})`)
  const chord = Math.hypot(x1 - x0, y1 - y0)
  if (!chord) return []
  const r = Math.max(rx, chord / 2)
  const off = Math.sqrt(r * r - (chord / 2) ** 2) * (large === sweep ? -1 : 1)
  const cx = (x0 + x1) / 2 - (off * (y1 - y0)) / chord
  const cy = (y0 + y1) / 2 + (off * (x1 - x0)) / chord
  const full = 2 * Math.PI
  const turn = (from: number, to: number) =>
    (((sweep ? to - from : from - to) % full) + full) % full
  const start = Math.atan2(y0 - cy, x0 - cx)
  const length = turn(start, Math.atan2(y1 - cy, x1 - cx))
  return [0, 1, 2, 3]
    .map((q) => (q * Math.PI) / 2)
    .filter((q) => turn(start, q) < length)
    .map((q) => [cx + r * Math.cos(q), cy + r * Math.sin(q)])
}

function pathPoints(d: string): [number, number][] {
  const out: [number, number][] = []
  let [x, y, startX, startY] = [0, 0, 0, 0]
  for (const [, letter, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const command = letter!.toUpperCase()
    const size = NUMBERS[command]
    if (size === undefined) throw new Error(`ink-bounds: the path command ${letter} is not read`)
    const relative = letter !== command
    const all = [...rest!.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g)].map(Number)
    if (size ? !all.length || all.length % size : all.length)
      throw new Error(`ink-bounds: ${all.length} numbers after ${letter}`)
    if (command === 'Z') {
      ;[x, y] = [startX, startY]
      continue
    }
    for (let i = 0; i < all.length; i += size) {
      const n = all.slice(i, i + size)
      const [dx, dy] = relative ? [x, y] : [0, 0]
      const [x0, y0] = [x, y]
      if (command === 'H') x = n[0]! + dx
      else if (command === 'V') y = n[0]! + dy
      else [x, y] = [n.at(-2)! + dx, n.at(-1)! + dy]
      if (command === 'M' && i === 0) [startX, startY] = [x, y]
      out.push([x, y])
      if (command === 'A') out.push(...arcTurns(x0, y0, n, x, y))
      if (command === 'C' || command === 'Q') {
        out.push(
          ...turns([x0, ...n.filter((_, k) => k % 2 === 0).map((v) => v + dx)]).map(
            (v): [number, number] => [v, y],
          ),
        )
        out.push(
          ...turns([y0, ...n.filter((_, k) => k % 2 === 1).map((v) => v + dy)]).map(
            (v): [number, number] => [x, v],
          ),
        )
      }
    }
  }
  return out
}

/** The ink's box in the SVG's own units: every path, moved and scaled as it is drawn, with half its stroke. */
export function inkBounds(svg: string): Bounds {
  if (/<(?:rect|circle|ellipse|line|poly\w+|text|use|image)\b|<g[^>]*\stransform=/.test(svg))
    throw new Error('ink-bounds: only <path> elements with their own transform are read')
  const xs: number[] = []
  const ys: number[] = []
  for (const [tag] of svg.matchAll(/<path\b[^>]*>/g)) {
    const attribute = (name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]
    const transform = attribute('transform') ?? ''
    const t = transform.match(/^(?:translate\((\S+) (\S+)\))?\s*(?:scale\((\S+)\))?$/)
    if (!t) throw new Error(`ink-bounds: the transform ${transform} is not read`)
    const [tx, ty, scale] = [Number(t[1] ?? 0), Number(t[2] ?? 0), Number(t[3] ?? 1)]
    const half = (Number(attribute('stroke-width') ?? 0) / 2) * scale
    for (const [x, y] of pathPoints(attribute('d') ?? '')) {
      xs.push(tx + x * scale - half, tx + x * scale + half)
      ys.push(ty + y * scale - half, ty + y * scale + half)
    }
  }
  if (!xs.length) throw new Error('ink-bounds: no path')
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  }
}
