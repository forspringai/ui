// chartSvg (rich answers v1): the structure, escaping, formats, token colours, clamping, empty and deterministic output, and a
// rasteriser check: resvg (what Spring runs in a Worker) renders it to a PNG at two sizes. Names in the fixtures are invented.

import { Resvg } from '@resvg/resvg-js'
import { describe, expect, test } from 'vitest'
import {
  CHART_MAX_POINTS,
  type Chart,
  chartSvg,
  dateAxisLabels,
  formatDate,
  formatNumber,
  niceTicks,
} from '../src/chart-svg.ts'
import { ROLES } from '../src/family.ts'

const days = ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21']
const line: Chart = {
  kind: 'chart',
  type: 'line',
  title: 'Omsætning pr. dag',
  x: { key: 'day', label: 'Dag', type: 'date' },
  y: [
    { key: 'shop', label: 'Butik', type: 'money', unit: 'DKK', decimals: 0 },
    { key: 'web', label: 'Webshop', type: 'money', unit: 'DKK', decimals: 0 },
  ],
  rows: days.map((day, i) => ({ day, shop: 12345 + i * 1000, web: 4200 + i * 300 })),
  source: 'Bageriet: Omsætning pr. dag',
}
const bar: Chart = {
  type: 'bar',
  title: 'Salg pr. produkt',
  x: { key: 'p', label: 'Produkt', type: 'text' },
  y: [{ key: 'n', label: 'Antal', type: 'number' }],
  rows: [
    { p: 'Rugbrød', n: 120 },
    { p: 'Kringle', n: 80 },
    { p: 'Tebirkes', n: 200 },
  ],
}
const opts = { theme: 'light', width: 800, height: 400, lang: 'da' } as const
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length

describe('structure', () => {
  test('a line chart: one path per series, a legend for two series, the title and the source', () => {
    const s = chartSvg(line, opts)
    expect(s.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"')).toBe(
      true,
    )
    expect(count(s, /<path /g)).toBe(2)
    expect(s).toContain('Omsætning pr. dag')
    expect(s).toContain('Kilde: Bageriet: Omsætning pr. dag')
    expect(s).toContain('Butik (DKK)')
    expect(s).toContain('Webshop (DKK)')
  })

  test('a single series has no legend and uses the first chart slot', () => {
    const one = { ...line, y: [line.y[0]!] }
    const s = chartSvg(one, opts)
    expect(s).not.toContain('Butik (DKK)')
    expect(s).toContain(`stroke="${ROLES.light['chart-1']}"`)
  })

  test('a bar chart draws one bar per value, grouped for two series', () => {
    expect(count(chartSvg(bar, opts), /<rect /g)).toBe(1 + 3) // the surface and three bars
    const two: Chart = {
      ...bar,
      y: [...bar.y, { key: 'm', label: 'Retur', type: 'number' }],
      rows: bar.rows.map((r) => ({ ...r, m: 5 })),
    }
    const s = chartSvg(two, opts)
    expect(count(s, /<rect /g)).toBe(1 + 6 + 2) // surface, six bars, two legend swatches
  })

  test('a narrow bar chart names every short category (D-89)', () => {
    const week: Chart = {
      type: 'bar',
      x: { key: 'd', label: 'Dag', type: 'text' },
      y: [{ key: 'v', label: 'Omsætning', type: 'number' }],
      rows: ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'].map((d, i) => ({
        d,
        v: 150000 + i * 9000,
      })),
    }
    const svg = chartSvg(week, { theme: 'light', width: 360, height: 216, lang: 'da' })
    for (const d of ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'])
      expect(svg).toContain(`>${d}</text>`)
    // long labels still thin at 40 px a slot
    const long: Chart = {
      ...week,
      rows: Array.from({ length: 14 }, (_, i) => ({ d: `Varegruppe ${i}`, v: 100 + i })),
    }
    const named = (
      chartSvg(long, { theme: 'light', width: 360, height: 216, lang: 'da' }).match(
        />V[^<]*<\/text>/g,
      ) ?? []
    ).length
    expect(named).toBeLessThan(14)
    expect(named).toBeGreaterThan(0)
  })

  test("a date axis names weeks by week, one year's dates without the year, and keeps full dates in the desc (D-90)", () => {
    const mondays = Array.from({ length: 13 }, (_, i) =>
      new Date(Date.UTC(2026, 7, 31 + 7 * i)).toISOString().slice(0, 10),
    )
    expect(dateAxisLabels(mondays, 'da')).toEqual(
      Array.from({ length: 13 }, (_, i) => `uge\u00a0${36 + i}`),
    )
    expect(dateAxisLabels(mondays, 'en')[0]).toBe('wk\u00a036')
    // ISO weeks across a year end: 2026 has 53 weeks, 2021-01-03 is in week 53 of 2020
    expect(dateAxisLabels(['2026-12-21', '2026-12-28', '2027-01-04'], 'da')).toEqual([
      'uge\u00a052',
      'uge\u00a053',
      'uge\u00a01',
    ])
    expect(dateAxisLabels(['2020-12-20', '2020-12-27', '2021-01-03'], 'da')).toEqual([
      'uge\u00a051',
      'uge\u00a052',
      'uge\u00a053',
    ])
    expect(dateAxisLabels(['2026-08-03', '2026-08-04', '2026-08-10'], 'da')).toEqual([
      '3. aug',
      '4. aug',
      '10. aug',
    ])
    expect(dateAxisLabels(['2025-12-30', '2026-01-02'], 'da')).toEqual([
      '30. dec 2025',
      '2. jan 2026',
    ])
    const weekly: Chart = {
      type: 'line',
      x: { key: 'w', label: 'Uge', type: 'date' },
      y: [{ key: 'v', label: 'Omsætning', type: 'number' }],
      rows: mondays.map((w, i) => ({ w, v: 1_300_000 + i * 9_000 })),
    }
    const svg = chartSvg(weekly, { theme: 'light', width: 360, height: 216, lang: 'da' })
    expect((svg.match(/>uge\u00a0\d+<\/text>/g) ?? []).length).toBeGreaterThanOrEqual(5)
    expect(svg).toMatch(/<desc[^>]*>[^<]*2026/)
  })

  test('a null or NaN value is a gap: the line breaks and the bar is missing', () => {
    const gap: Chart = {
      ...line,
      y: [line.y[0]!],
      rows: line.rows.map((r, i) => ({ ...r, shop: i === 2 ? null : (r.shop as number) })),
    }
    const d = /<path d="([^"]+)"/.exec(chartSvg(gap, opts))![1]!
    expect(count(d, /M/g)).toBe(2)
    const nan: Chart = {
      ...bar,
      rows: bar.rows.map((r, i) => (i === 1 ? { ...r, n: Number.NaN } : r)),
    }
    expect(count(chartSvg(nan, opts), /<rect /g)).toBe(1 + 2)
  })
})

describe('text', () => {
  test('every text is escaped', () => {
    const evil: Chart = {
      ...bar,
      title: `<script>alert("x")</script> & 'q'`,
      source: '<b>src</b>',
      rows: [{ p: '<i>x</i>', n: 1 }],
    }
    const s = chartSvg(evil, opts)
    expect(s).not.toContain('<script')
    expect(s).not.toContain('<b>')
    expect(s).not.toContain('<i>')
    expect(s).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;q&#39;')
  })

  test('Danish and English formats', () => {
    expect(formatNumber(12345.6, 1, 'da')).toBe('12.345,6')
    expect(formatNumber(12345.6, 1, 'en')).toBe('12,345.6')
    expect(formatNumber(-1234567, 0, 'da')).toBe('-1.234.567')
    expect(formatDate('2026-11-17', 'da')).toBe('17. nov 2026')
    expect(formatDate('2026-11-17', 'en')).toBe('17 Nov 2026')
    expect(formatDate('uge 47', 'da')).toBe('uge 47')
    const da = chartSvg(line, opts)
    expect(da).toContain('17. nov 2026')
    expect(da).toMatch(/>1[0-9]\.[0-9]{3}</) // thousands with a point
    const en = chartSvg(line, { ...opts, lang: 'en' })
    expect(en).toContain('17 Nov 2026')
    expect(en).toContain('Source: ')
    expect(en).toMatch(/>1[0-9],[0-9]{3}</)
  })

  test('a percent axis carries the sign and a money axis carries its unit once, above the axis', () => {
    const pct: Chart = { ...bar, y: [{ key: 'n', label: 'Andel', type: 'percent' }] }
    expect(chartSvg(pct, opts)).toContain(' %')
    const s = chartSvg(line, opts)
    expect(count(s, />DKK</g)).toBe(1)
  })

  test('nice ticks: 1, 2 or 5 times a power of ten, covering the data', () => {
    expect(niceTicks(0, 87, 4)).toEqual([0, 20, 40, 60, 80, 100])
    expect(niceTicks(0, 1, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1])
    expect(niceTicks(5, 5, 4).length).toBeGreaterThan(1)
  })

  test('the font is the brand family with a system fallback, no variable', () => {
    const s = chartSvg(line, opts)
    expect(s).toContain('font-family="Archivo, Arial, sans-serif"')
    expect(s).not.toMatch(/var\(|<style|<script|foreignObject|href=|url\(|@import/)
  })
})

describe('colours come from the tokens', () => {
  test.each(['light', 'dark'] as const)('%s', (theme) => {
    const c = ROLES[theme]
    const s = chartSvg(line, { ...opts, theme })
    expect(s).toContain(`fill="${c.card}"`)
    expect(s).toContain(`stroke="${c['chart-1']}"`)
    expect(s).toContain(`stroke="${c['chart-2']}"`)
    expect(s).toContain(`stroke="${c.border}"`)
    expect(s).toContain(`fill="${c['muted-foreground']}"`)
    expect(s).toContain(`fill="${c['card-foreground']}"`)
    const other = ROLES[theme === 'light' ? 'dark' : 'light']
    expect(s).not.toContain(other['chart-1'])
  })
})

describe('never throws', () => {
  test('more than 4 series and more than 400 points are clamped, with a note', () => {
    const many: Chart = {
      ...line,
      y: ['a', 'b', 'c', 'd', 'e', 'f'].map((k) => ({
        key: k,
        label: k.toUpperCase(),
        type: 'number' as const,
      })),
      rows: Array.from({ length: 450 }, (_, i) => ({
        day: '2026-01-01',
        a: i,
        b: i,
        c: i,
        d: i,
        e: i,
        f: i,
      })),
    }
    const s = chartSvg(many, opts)
    expect(count(s, /<path /g)).toBe(4)
    expect(s).toContain('Viser de første 4 serier af 6.')
    expect(s).toContain(`Viser de første ${CHART_MAX_POINTS} punkter af 450.`)
    expect(chartSvg(many, { ...opts, lang: 'en' })).toContain('Showing the first 4 of 6 series.')
  })

  test('empty rows say so calmly', () => {
    for (const c of [
      { ...line, rows: [] },
      { ...bar, rows: [] },
      { ...line, rows: [{ day: 'x', shop: null, web: null }] },
    ]) {
      const s = chartSvg(c, opts)
      expect(s).toContain('Ingen data')
      expect(s).toContain('</svg>')
    }
    expect(chartSvg({ ...bar, rows: [] }, { ...opts, lang: 'en' })).toContain('No data')
  })

  test('input outside the contract does not throw', () => {
    for (const bad of [
      null,
      undefined,
      {},
      { type: 'pie', rows: 'x', y: 3 },
      { type: 'line', x: null, y: [null], rows: [null, 1] },
    ]) {
      expect(() => chartSvg(bad as never, opts)).not.toThrow()
      expect(chartSvg(bad as never, opts)).toContain('</svg>')
    }
    expect(() =>
      chartSvg(line, { theme: 'x', width: Number.NaN, height: -5, lang: 'fr' } as never),
    ).not.toThrow()
  })

  test('a single point and a constant series still draw', () => {
    expect(chartSvg({ ...line, rows: [line.rows[0]!] }, opts)).toContain('<path')
    expect(
      chartSvg({ ...line, rows: line.rows.map((r) => ({ ...r, shop: 7, web: 7 })) }, opts),
    ).toContain('<path')
  })
})

describe('alt text and labelled values', () => {
  test("title is the chart title, or generated; desc has the type, series, x range and each series' min and max", () => {
    const s = chartSvg(line, opts)
    expect(s).toMatch(/<title id="[a-z0-9-]+">Omsætning pr\. dag<\/title>/)
    const desc = /<desc id="[a-z0-9-]+">([^<]*)<\/desc>/.exec(s)![1]!
    expect(desc).toBe(
      'Linjediagram. Serier: Butik, Webshop. Dag fra 17. nov 2026 til 21. nov 2026. Butik: laveste 12.345, højeste 16.345. Webshop: laveste 4.200, højeste 5.400.',
    )
    const untitled = chartSvg({ ...bar, title: undefined }, { ...opts, lang: 'en' })
    expect(untitled).toMatch(/<title id="[a-z0-9-]+">Bar chart: Antal<\/title>/)
    expect(untitled).toContain('Antal: lowest 80, highest 200.')
    expect(chartSvg({ ...bar, title: undefined }, opts)).toMatch(/>Søjlediagram: Antal</)
    expect(chartSvg({ ...bar, rows: [] }, opts)).toContain('Ingen data.</desc>')
  })

  test('role img points aria-labelledby at both ids; ids are deterministic and differ per input', () => {
    const s = chartSvg(line, opts)
    const [, t, d] = /aria-labelledby="([^ "]+) ([^ "]+)"/.exec(s)!
    expect(s).toContain('role="img"')
    expect(s).toContain(`<title id="${t}">`)
    expect(s).toContain(`<desc id="${d}">`)
    expect(t).not.toBe(d)
    expect(chartSvg(line, opts)).toBe(s)
    expect(/aria-labelledby="([^ "]+)/.exec(chartSvg(bar, opts))![1]).not.toBe(t)
  })

  test('a line is straight segments between its points, never a curve', () => {
    for (const d of chartSvg(line, opts).matchAll(/<path d="([^"]+)"/g))
      expect(d[1]).toMatch(/^[ML0-9. -]+$/)
  })

  test('bars carry their values where they fit; a line carries its last value', () => {
    const b = chartSvg(bar, opts)
    for (const v of ['120', '80', '200']) expect(b).toContain(`>${v}</text>`)
    const l = chartSvg({ ...line, y: [line.y[0]!] }, opts)
    expect(l).toContain('>16.345</text>')
    // more than about 12 bars: no value labels
    const wide: Chart = {
      ...bar,
      rows: Array.from({ length: 14 }, (_, i) => ({ p: `P${i}`, n: 1237 + i })),
    }
    expect(chartSvg(wide, opts)).not.toMatch(/>1\.23[7-9]<\/text>/)
    // two series that end close together: the second label is dropped, never overprinted
    const close = chartSvg(
      { ...line, rows: line.rows.map((r) => ({ ...r, web: r.shop ?? null })) },
      opts,
    )
    expect(count(close, />16\.345</g)).toBe(1)
  })
})

describe("D-91: money decimals and the last value's place", () => {
  const weeks = Array.from({ length: 13 }, (_, i) =>
    new Date(Date.UTC(2026, 7, 31 + i * 7)).toISOString().slice(0, 10),
  )
  const weekly = (vals: number[], decimals?: number): Chart => ({
    type: 'line',
    x: { key: 'w', label: 'Uge', type: 'date' },
    y: [
      {
        key: 'v',
        label: 'Omsætning',
        type: 'money',
        unit: 'kr.',
        ...(decimals === undefined ? {} : { decimals }),
      },
    ],
    rows: vals.map((v, i) => ({ w: weeks[i]!, v })),
  })
  const mail = { theme: 'light', width: 360, height: 216, lang: 'da' } as const

  test("money shows øre only while its largest value is under 10.000; the series' own decimals win", () => {
    expect(chartSvg(weekly([2_101_000.1, 2_201_000.2, 2_301_774.4]), mail)).toContain(
      '>2.301.774</text>',
    )
    expect(chartSvg(weekly([7_000.5, 7_500, 8_123.45]), mail)).toContain('>8.123,45</text>')
    expect(chartSvg(weekly([2_101_000.1, 2_201_000.2, 2_301_774.4], 2), mail)).toContain(
      '>2.301.774,40</text>',
    )
  })

  // The label's box (end-anchored at x, baseline y, 11 px type) must not be crossed by the line anywhere under it.
  const clear = (svg: string): boolean => {
    const m = svg.match(
      /<text x="([\d.]+)" y="([\d.]+)"[^>]*font-size="11"[^>]*text-anchor="end"[^>]*>([^<]+)<\/text>/,
    )
    expect(m).not.toBeNull()
    const [x, y, t] = [Number(m![1]), Number(m![2]), m![3]!]
    const [l, top, bottom] = [x - t.length * 6.6, y - 10, y + 3]
    const pts = [...svg.match(/<path d="([^"]+)"/)![1]!.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(
      (p) => [Number(p[1]), Number(p[2])] as const,
    )
    for (let i = 0; i + 1 < pts.length; i++) {
      const [[x1, y1], [x2, y2]] = [pts[i]!, pts[i + 1]!]
      for (let k = 0; k <= 20; k++) {
        const px = x1 + ((x2 - x1) * k) / 20
        const py = y1 + ((y2 - y1) * k) / 20
        if (px >= l && px <= x && py >= top && py <= bottom) return false
      }
    }
    return true
  }

  test('the last value sits clear of every part of the line under it, not just the last segment', () => {
    // arrives from below, but a peak two weeks back reaches above the last point (the old rule put the label on it)
    const peakBehind = [
      1.2e6, 1.21e6, 1.19e6, 1.22e6, 1.2e6, 1.21e6, 1.19e6, 1.2e6, 1.22e6, 1.21e6, 1.31e6, 1.15e6,
      1.28e6,
    ]
    // arrives from above after a high week
    const troughBehind = [
      9e5, 8.5e5, 8.6e5, 8.8e5, 1.1e6, 7e5, 8.8e5, 8e5, 9.6e5, 8.8e5, 1.12e6, 8.3e5, 8.1e5,
    ]
    const rising = Array.from({ length: 13 }, (_, i) => 5e5 + i * 28_000)
    for (const vals of [troughBehind, rising])
      expect(clear(chartSvg(weekly(vals), mail))).toBe(true)
    // the only free place is far above the last point, over the peak: no label rather than one that reads as the peak's
    expect(chartSvg(weekly(peakBehind), mail)).not.toMatch(
      /font-size="11"[^>]*text-anchor="end"[^>]*>1\.280\.000</,
    )
  })

  test('a label never misreads: it stays near its own point', () => {
    for (const vals of [
      [1, 2, 3, 2, 5, 1, 4, 2, 6, 3, 2, 4, 3].map((v) => v * 1e5),
      Array.from({ length: 13 }, (_, i) => 9e5 - i * 3e4),
    ]) {
      const svg = chartSvg(weekly(vals), mail)
      const m = svg.match(/<text x="[\d.]+" y="([\d.]+)"[^>]*font-size="11"[^>]*text-anchor="end"/)
      const pts = [...svg.match(/<path d="([^"]+)"/)![1]!.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(
        (p) => Number(p[1]),
      )
      if (m) expect(Math.abs(Number(m[1]) - 4 - pts.at(-1)!)).toBeLessThanOrEqual(30)
    }
  })
})

describe('D-98: a small dip under zero, and one last value on several series', () => {
  const weeks = Array.from({ length: 13 }, (_, i) =>
    new Date(Date.UTC(2026, 7, 31 + i * 7)).toISOString().slice(0, 10),
  )
  const mail = { theme: 'light', width: 360, height: 216, lang: 'da' } as const
  const four: Chart = {
    type: 'line',
    x: { key: 'w', label: 'Uge', type: 'date' },
    y: ['a', 'b', 'c', 'd'].map((key, i) => ({
      key,
      label: `Serie ${i + 1}`,
      type: 'money' as const,
      unit: 'kr.',
    })),
    rows: weeks.map((w, i) => ({
      w,
      a: 1_000_000 + (i % 3) * 60_000,
      b: 190_000 + (i % 2) * 20_000,
      c: 30_000 + i * 400,
      d: i === 5 ? -6_358 : 12_000,
    })),
  }

  test('a dip under zero of at most 5 % of the top keeps 0 as the lowest tick', () => {
    const svg = chartSvg(four, mail)
    expect(svg).toContain('>0</text>')
    expect(svg).not.toMatch(/>-\d/)
    // a real negative part still gets its own ticks
    const deep = chartSvg(
      { ...four, rows: four.rows.map((r, i) => ({ ...r, d: i === 5 ? -300_000 : 12_000 })) },
      mail,
    )
    expect(deep).toMatch(/>-\d/)
  })

  test('D-101: a last value that would sit over a peak two weeks back is left out', () => {
    const shop = [
      1.06e6, 0.97e6, 1.13e6, 1.04e6, 0.95e6, 1.1e6, 1.02e6, 0.93e6, 1.08e6, 0.99e6, 1.15e6, 1.06e6,
      0.966e6,
    ]
    const svg = chartSvg({ ...four, rows: four.rows.map((r, i) => ({ ...r, a: shop[i]! })) }, mail)
    expect(svg).not.toMatch(/font-size="11"[^>]*text-anchor="end"[^>]*>966\.000</)
  })

  test('only the first series carries its last value', () => {
    const svg = chartSvg(four, mail)
    const labels = svg.match(/font-size="11"[^>]*text-anchor="end"[^>]*>[^<]+</g) ?? []
    expect(labels.length).toBeLessThanOrEqual(1)
    expect(svg).not.toContain('>34.800<')
  })
})

describe('D-292: no rule through a value', () => {
  // each value (11 px type) with the box of its digits, and each rule across the plot
  const read = (svg: string) => {
    const num = (s: string, a: string) => Number(new RegExp(` ${a}="([-\\d.]+)"`).exec(s)![1])
    const values = [
      ...svg.matchAll(/<text [^>]*font-size="11"[^>]*text-anchor="(end|middle)"[^>]*>([^<]+)</g),
    ].map((m) => {
      const w = m[2]!.length * 11 * 0.56
      const [x, y] = [num(m[0], 'x'), num(m[0], 'y')]
      const left = m[1] === 'end' ? x - w : x - w / 2
      return { t: m[2]!, left, right: left + w, top: y - 8, bottom: y }
    })
    const rules = [...svg.matchAll(/<line [^>]*stroke-width="1"\/>/g)].map((m) => ({
      x1: num(m[0], 'x1'),
      x2: num(m[0], 'x2'),
      y: num(m[0], 'y1'),
    }))
    return { values, rules }
  }
  const crossed = (svg: string) => {
    const { values, rules } = read(svg)
    return values
      .filter((v) =>
        rules.some((r) => r.y > v.top - 1 && r.y < v.bottom + 1 && r.x1 < v.right && r.x2 > v.left),
      )
      .map((v) => v.t)
  }
  const months = (ns: number[]): Chart => ({
    type: 'bar',
    x: { key: 'm', label: 'Måned', type: 'text' },
    y: [{ key: 'n', label: 'Henvendelser', type: 'number' }],
    rows: ns.map((n, i) => ({ m: ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun'][i]!, n })),
  })
  const sizes = [
    [520, 280],
    [320, 240],
    [800, 400],
  ] as const

  test('a value under a grid line has the line stop on both sides of it, and the line goes on beside it', () => {
    const svg = chartSvg(months([38, 24, 33, 41]), { ...opts, width: 520, height: 280 })
    expect(read(svg).values.map((v) => v.t)).toEqual(['38', '24', '33', '41'])
    expect(crossed(svg)).toEqual([])
    // the 40 line is there still, in two parts or more
    const ys = read(svg).rules.map((r) => r.y)
    expect(ys.length).toBeGreaterThan(new Set(ys).size)
  })

  test('every value from 1 to 60 beside three others, at three sizes, light and dark, bars and lines', () => {
    for (const [width, height] of sizes)
      for (const theme of ['light', 'dark'] as const)
        for (let v = 1; v <= 60; v++) {
          const c = months([v, 24, 60, 41, v])
          for (const type of ['bar', 'line'] as const)
            expect(
              crossed(chartSvg({ ...c, type }, { theme, width, height, lang: 'da' })),
              `${type} ${v} ${width}`,
            ).toEqual([])
        }
  })

  test('values under zero are clear of the lines too, the zero line with them', () => {
    for (let v = 1; v <= 40; v++)
      expect(
        crossed(chartSvg(months([-v, 30, v, -20]), { ...opts, width: 520, height: 280 })),
        `${v}`,
      ).toEqual([])
  })

  test('a chart whose values stand clear of the lines has one whole line for each tick', () => {
    const { rules } = read(chartSvg(months([31, 24, 33, 41]), { ...opts, width: 520, height: 280 }))
    expect(new Set(rules.map((r) => r.y)).size).toBe(rules.length)
    expect(new Set(rules.map((r) => r.x1)).size).toBe(1)
  })
})

test('colours are token values: the module holds no hex literal of its own', async () => {
  const src = await (await import('node:fs/promises')).readFile(
    new URL('../src/chart-svg.ts', import.meta.url),
    'utf8',
  )
  expect(src.replace(/\/\/.*$/gm, '')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/)
})

test('deterministic: the same input gives the same string', () => {
  expect(chartSvg(line, opts)).toBe(chartSvg(structuredClone(line), { ...opts }))
  expect(chartSvg(bar, opts)).toBe(chartSvg(structuredClone(bar), { ...opts }))
})

describe('resvg renders it', () => {
  const sizes = [
    [800, 400],
    [480, 270],
  ] as const
  const cases = sizes.flatMap(([w, h]) =>
    (['light', 'dark'] as const).flatMap((theme) =>
      [
        ['line', line],
        ['bar', bar],
      ].map(([k, c]) => [w, h, theme, k, c] as const),
    ),
  )
  test.each(cases)('%ix%i %s %s', (w, h, theme, _k, c) => {
    const svg = chartSvg(c as Chart, { theme, width: w, height: h, lang: 'da' })
    const png = new Resvg(svg, {
      font: { loadSystemFonts: false },
      fitTo: { mode: 'original' },
    }).render()
    expect(png.width).toBe(w)
    expect(png.height).toBe(h)
    expect(png.asPng().length).toBeGreaterThan(500)
  })
})
