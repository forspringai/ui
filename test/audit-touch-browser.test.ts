// The audit's rules on touch and focus: parts that touch, the phone filter, parts the platform draws, the focus ring.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import type { AuditResult } from '../src/audit/types.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// The phone filter's kit pieces (D-139): sheet(), .filter-groups, .chip-row, .badge.
describe('the phone filter: sheet, filter groups, chip row, badge (D-139)', () => {
  const open = async (width: number, height: number, query = '') => {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.goto(`${base}/test/fixtures/filter-sheet.html${query}`)
    return page
  }

  test('at 390 the sheet is anchored at the bottom, full width, top corners rounded, at most 85dvh, its body scrolls and its header and footer stay', async () => {
    const page = await open(390, 700, '?open')
    const m = await page.evaluate(() => {
      const q = (s: string) => document.querySelector(s) as HTMLElement
      const sh = q('dialog.sheet').getBoundingClientRect(),
        body = q('.sheet-body'),
        head = q('.sheet-header').getBoundingClientRect(),
        foot = q('.sheet-footer').getBoundingClientRect()
      const cs = getComputedStyle(q('dialog.sheet'))
      return {
        top: sh.top,
        bottom: sh.bottom,
        w: sh.width,
        h: sh.height,
        iw: innerWidth,
        ih: innerHeight,
        scrolls: body.scrollHeight > body.clientHeight + 1,
        overflowY: getComputedStyle(body).overflowY,
        tl: cs.borderTopLeftRadius,
        bl: cs.borderBottomLeftRadius,
        headTop: head.top,
        footBottom: foot.bottom,
        applyW: q('.sheet-footer > :first-child').getBoundingClientRect().width,
        clearW: q('.sheet-footer > :last-child').getBoundingClientRect().width,
      }
    })
    await page.close()
    expect(Math.abs(m.bottom - m.ih)).toBeLessThan(1)
    expect(Math.round(m.w)).toBe(m.iw)
    expect(m.h).toBeLessThanOrEqual(m.ih * 0.85 + 1)
    expect(m.scrolls).toBe(true)
    expect(m.overflowY).toBe('auto')
    expect(parseFloat(m.tl)).toBeGreaterThan(0)
    expect(parseFloat(m.bl)).toBe(0)
    // the header is the sheet's top and the footer its bottom: they did not scroll away
    expect(Math.abs(m.headTop - m.top)).toBeLessThan(2)
    expect(Math.abs(m.footBottom - m.bottom)).toBeLessThan(1)
    // the footer shares its row: the primary button fills it, the ghost keeps its own width
    expect(m.applyW).toBeGreaterThan(m.clearW)
  }, 60_000)

  test("at 1280 the sheet is the centred dialog's card, not full width", async () => {
    const page = await open(1280, 800, '?open')
    const m = await page.evaluate(() => {
      const r = document.querySelector('dialog.sheet')!.getBoundingClientRect()
      return { l: r.left, r: r.right, w: r.width, iw: innerWidth }
    })
    await page.close()
    expect(m.w).toBeLessThan(m.iw / 2)
    expect(Math.abs(m.l - (m.iw - m.r))).toBeLessThan(2)
  }, 60_000)

  test('every filter group has its label above its chips at 390 and 1280, in the same type and gap; the chips wrap', async () => {
    for (const width of [390, 1280]) {
      const page = await open(width, 800, '?open')
      const groups = await page.evaluate(() =>
        [...document.querySelectorAll('.filter-group')].map((g) => {
          const l = g.querySelector('.filter-group-label')!,
            ls = getComputedStyle(l)
          const chips = [...g.querySelectorAll('.chip')].map((c) => c.getBoundingClientRect())
          const gap = getComputedStyle(g.querySelector('ul')!).columnGap
          const tops = [...new Set(chips.map((c) => Math.round(c.top)))].sort((x, y) => x - y)
          return {
            above: l.getBoundingClientRect().bottom <= Math.min(...chips.map((c) => c.top)) + 0.5,
            font: ls.fontSize + ls.fontWeight,
            gap,
            lines: tops.length,
            pitch: tops.length > 1 ? tops[1]! - tops[0]! : 44,
            colour: ls.color,
          }
        }),
      )
      await page.close()
      expect(groups).toHaveLength(6)
      expect(
        groups.every((g) => g.above),
        `${width}`,
      ).toBe(true)
      expect(new Set(groups.map((g) => g.font)).size).toBe(1)
      expect(new Set(groups.map((g) => g.gap))).toEqual(new Set(['8px']))
      if (width === 390) expect(groups.some((g) => g.lines > 1)).toBe(true)
      // on a touch width the lines of a wrapped group are 44 px apart (32 drawn + 12): the 44 px hit areas meet and never overlap
      if (width === 390) for (const g of groups) expect(g.pitch).toBeGreaterThanOrEqual(44)
      expect(new Set(groups.map((g) => g.colour)).size).toBe(1)
    }
  }, 60_000)

  test('the chip row is one line that scrolls sideways at 390; the Filter button is drawn small with a 44 px hit area and its badge is hidden at 0', async () => {
    const page = await open(390, 700)
    const m = await page.evaluate(() => {
      const row = document.getElementById('row')!,
        chips = [...row.querySelectorAll('.chip')].map((c) =>
          Math.round(c.getBoundingClientRect().top),
        )
      const f = document.getElementById('filter-open')!,
        fa = getComputedStyle(f, '::after')
      return {
        oneLine: new Set(chips).size === 1,
        scrolls: row.scrollWidth > row.clientWidth + 1,
        overflowX: getComputedStyle(row).overflowX,
        h: Math.round(f.getBoundingClientRect().height),
        after: parseFloat(fa.height),
        count: getComputedStyle(document.getElementById('count')!).display,
        zero: getComputedStyle(document.getElementById('zero')!).display,
      }
    })
    await page.close()
    expect(m.oneLine).toBe(true)
    expect(m.scrolls).toBe(true)
    expect(m.overflowX).toBe('auto')
    expect(m.h).toBe(32)
    expect(m.after).toBe(44)
    expect(m.count).not.toBe('none')
    expect(m.zero).toBe('none')
  }, 60_000)

  test("the Filter and Sort buttons and the sheet's close x take taps 22 px from their centre (a 44 px hit area on a 32 px box); the chip row starts on the page gutter", async () => {
    const page = await open(390, 700)
    const m = await page.evaluate(() => {
      const reach = (el: Element) => {
        const b = el.getBoundingClientRect(),
          cx = b.x + b.width / 2,
          cy = b.y + b.height / 2
        const own = (p: Element | null) => !!p && (el.contains(p) || p.contains(el))
        return {
          up: own(document.elementFromPoint(cx, cy - 21.5)),
          down: own(document.elementFromPoint(cx, cy + 21.5)),
          h: Math.round(b.height),
        }
      }
      const row = document.getElementById('row')!.getBoundingClientRect(),
        main = document.querySelector('main')!,
        pad = parseFloat(getComputedStyle(main).paddingLeft)
      return {
        filter: reach(document.getElementById('filter-open')!),
        sort: reach(document.getElementById('none')!),
        rowLeft: row.left,
        pad,
      }
    })
    expect(m.filter).toEqual({ up: true, down: true, h: 32 })
    expect(m.sort).toEqual({ up: true, down: true, h: 32 })
    expect(m.rowLeft).toBe(m.pad)
    expect(m.pad).toBeGreaterThanOrEqual(16)
    await page.evaluate(() => (document.getElementById('filter') as HTMLDialogElement).showModal())
    const x = await page.evaluate(() => {
      const el = document.querySelector('.sheet-header button')!,
        b = el.getBoundingClientRect(),
        cx = b.x + b.width / 2,
        cy = b.y + b.height / 2,
        own = (p: Element | null) => !!p && (el.contains(p) || p.contains(el))
      const g = el.querySelector('svg')!.getBoundingClientRect(),
        s = document.querySelector('dialog.sheet')!.getBoundingClientRect()
      return {
        l: own(document.elementFromPoint(cx - 21.5, cy)),
        r: own(document.elementFromPoint(cx + 21.5, cy)),
        u: own(document.elementFromPoint(cx, cy - 21.5)),
        d: own(document.elementFromPoint(cx, cy + 21.5)),
        boxGap: s.right - b.right,
        glyph: g.width,
      }
    })
    await page.close()
    expect([x.l, x.r, x.u, x.d]).toEqual([true, true, true, true])
    expect(Math.round(x.boxGap)).toBe(20) // the header's 20px gutter (a phone sheet has no side border): the 32px box ends on it
  }, 60_000)

  test('ui-audit with --basics-error finds nothing on the page closed and the sheet open, at 390 and 1280', async () => {
    const r = await audit(
      options(
        [`${base}/test/fixtures/filter-sheet.html`, `${base}/test/fixtures/filter-sheet.html?open`],
        { widths: [390, 1280], themes: ['light'], basicsError: true },
      ),
      browser,
    )
    expect(all(r).map((f) => `${f.width} ${f.rule} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// D-144: the look rules (hit-area, looks-like-control, bar-overlap, bar-one-look) are errors on what the platform draws (the kit's bar, a
// part marked data-platform-*, an element carrying only the kit's own classes) and stay advice on an author's own element, whatever
// --basics-error says. Computed boxes, styles and classes only.
describe('platform-drawn parts are errors (D-144)', () => {
  const fixture = () => `${base}/test/fixtures/platform-errors.html`
  const sev = (r: AuditResult, rule: string) =>
    Object.fromEntries(
      all(r)
        .filter((f) => f.rule === rule)
        .map((f) => [f.selector.split(' > ').pop()!, f.severity]),
    )

  test("hit-area: the bar's, the panel's and the kit-classed control are errors marked platform; the author's button is an error too (D-157), not marked", async () => {
    const r = await audit(options([fixture()], { widths: [380], themes: ['light'] }), browser)
    expect(sev(r, 'hit-area')).toEqual({
      'button#bar-tiny': 'error',
      'button#panel-tiny': 'error',
      'button#kit-tiny': 'error',
      summary: 'error',
      'button#author-dot': 'error',
    })
    expect(
      all(r)
        .filter((f) => f.rule === 'hit-area' && !f.selector.endsWith('#author-dot'))
        .every((f) => f.platform === true),
    ).toBe(true)
    expect(all(r).find((f) => f.selector.endsWith('#author-dot'))!.platform).toBeUndefined()
  }, 60_000)

  test('hit-area (D-198): a 24px .menu-item in .menu-panel, a bare .menu-item, .menu-item-danger and .tab, and a tab in .tab-list are errors marked platform', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/platform-menu-errors.html`], {
        widths: [380],
        themes: ['light'],
      }),
      browser,
    )
    const hits = all(r).filter((f) => f.rule === 'hit-area')
    expect(hits.map((f) => f.selector.split(' > ').pop()!).sort()).toEqual([
      'button#bare-danger',
      'button#bare-row',
      'button#bare-tab',
      'button#list-tab',
      'button#panel-row',
    ])
    expect(hits.every((f) => f.severity === 'error' && f.platform === true)).toBe(true)
  }, 60_000)

  test("looks-like-control: the bar's, the panel's and the author's boxes are errors without the flag (D-157)", async () => {
    const r = await audit(options([fixture()], { widths: [380], themes: ['light'] }), browser)
    expect(sev(r, 'looks-like-control')).toEqual({
      'span#bar-mark': 'error',
      'span#panel-mark': 'error',
      'span#author-mark': 'error',
    })
  }, 60_000)

  test("--basics-error changes nothing: the author's elements are errors", async () => {
    const r = await audit(
      options([fixture()], { widths: [380], themes: ['light'], basicsError: true }),
      browser,
    )
    expect(sev(r, 'hit-area')['button#author-dot']).toBe('error')
    expect(sev(r, 'looks-like-control')['span#author-mark']).toBe('error')
  }, 60_000)

  test('a bar item that overlaps another stays an error without the flag, and says platform', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/bar-one-look-red.html`], {
        widths: [320],
        themes: ['light'],
      }),
      browser,
    )
    const f = all(r).filter((x) => x.rule === 'bar-overlap' || x.rule === 'bar-one-look')
    expect(f.length).toBeGreaterThan(0)
    expect(f.every((x) => x.severity === 'error' && x.platform === true)).toBe(true)
  }, 60_000)
})

// notice-touch (D-233): a notice is not glued to the box above it and is as wide as it. Always an error, one finding per notice,
// naming both.
describe('notice-touch (D-233)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('a notice flush on a card, and one narrower than its card, are errors naming both; a notice with a gap and the width, and one beside its card, are not', async () => {
    const r = await audit(options([fx('notice-touch-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'notice-touch')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(['p#narrow', 'p#touching'])
    const t = f.find((x) => x.selector.endsWith('p#touching'))!
    expect(t.value).toMatch(/^the notice touches it \(gap 0px\): it follows .*div#card/)
    const n = f.find((x) => x.selector.endsWith('p#narrow'))!
    expect(n.value).toMatch(/is .*px wide where it is .*px: it follows .*div#wide-card/)
  }, 60_000)

  test('the same markup on the kit has a gap and the width in a block, a flex column and a grid, and an empty status notice is left out, light and dark', async () => {
    const r = await audit(
      options([fx('notice-touch-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'notice-touch')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no notice-touch finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'notice-touch').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// stacked-touch (D-240): a control or an actions row is not glued to the box below it, and a box is not glued to a box. Always an
// error, one finding per lower block, naming both and the measured gap.
describe('stacked-touch (D-240)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('the review workspace before: a button on the card under it (0 px), twice, and a card on a card, are errors naming both', async () => {
    const r = await audit(options([fx('stacked-touch-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'stacked-touch')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'div#draft',
      'div#first',
      'div#two',
    ])
    const d = f.find((x) => x.selector.endsWith('div#draft'))!
    expect(d.value).toMatch(
      /"Inviter en til at kommentere".*0 px between them: a control is 0 px above a box/,
    )
    expect(d.expected).toMatch(/--rhythm-stack \(16 px\)/)
    expect(f.find((x) => x.selector.endsWith('div#first'))!.value).toMatch(
      /"Send alle til Spring".*0 px/,
    )
    expect(f.find((x) => x.selector.endsWith('div#two'))!.value).toMatch(
      /a box touches a box \(0 px\)/,
    )
  }, 60_000)

  test('the same markup with the rhythm token under each button and between the cards has no finding, light and dark, 1280 and 380', async () => {
    const r = await audit(
      options([fx('stacked-touch-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'stacked-touch')).toEqual([])
  }, 60_000)

  test('a form, a list, rows in a card, a table, a cards grid, a segmented control, details and text under a button are not read', async () => {
    const r = await audit(
      options([fx('stacked-touch-negatives')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'stacked-touch').map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('two full-bleed bands of different fills touch by design: no finding (D-247)', async () => {
    const r = await audit(
      options([fx('stacked-touch-bands-negatives')], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(of(r, 'stacked-touch').map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('two full-bleed bands of the same fill that touch are still an error (D-247)', async () => {
    const r = await audit(options([fx('stacked-touch-bands-red')], desk), browser)
    const f = of(r, 'stacked-touch')
    expect(f.map((x) => x.selector.split(' > ').pop())).toEqual(['section#b'])
    expect(f[0]!.value).toMatch(/a box touches a box \(0 px\)/)
  }, 60_000)

  test("ui's own demo, button inventory and standard pages have no stacked-touch finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'stacked-touch').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// focus-ring and accent-heading (D-172): "focus is always visible, drawn with --ring" and "the accent is for one thing per view".
// Both always errors, one finding per selector path.
describe('focus-ring and accent-heading (D-172)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('focus-ring: a link, a button and a field with outline none, a faint ring and a 1px ring are errors; the parked skip link is not', async () => {
    const r = await audit(options([fx('focus-ring-red')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'focus-ring')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'a#bare-link',
      'a#faint-link',
      'a#thin-link',
      'button#bare-button',
      'button#flush-button',
      'input#bare-field',
    ])
    const link = f.find((x) => x.selector.endsWith('a#bare-link'))!
    expect(link.value).toMatch(
      /^<a> "Pris" shows no focus ring: draw it with --ring \(outline: 2px solid var\(--ring\)\)/,
    )
  }, 60_000)

  test('focus-ring: --ring outlines, offset 0, a box-shadow ring, a ring after an offset layer, a label ring, a 3:1 outline, a wrapper that draws the ring and a skip link that shows have no finding', async () => {
    const r = await audit(
      options([fx('focus-ring-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'focus-ring').map((f) => `${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('accent-heading: a heading wholly in the accent is an error; one accent word, a notice heading and a link heading are not', async () => {
    const r = await audit(options([fx('accent-heading-red')], desk), browser)
    const f = of(r, 'accent-heading')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'div#role',
      'h1#whole',
      'h2#teal',
      'h2#whole-child',
    ])
    const h = f.find((x) => x.selector.endsWith('h1#whole'))!
    expect(h.value).toBe(
      'heading "Holm Snedkeri builds the kitchen" is wholly in the accent colour (--primary); use one accent word, never a whole heading',
    )
  }, 60_000)

  test('accent-heading: headings in ink with one accent word have no finding', async () => {
    const r = await audit(
      options([fx('accent-heading-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'accent-heading')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no focus-ring or accent-heading finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'focus-ring' || f.rule === 'accent-heading')
        .map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 240_000)
})

// dialog-fit (D-235): an open dialog is no taller than the window, its actions are inside it, and a form dialog is not a narrow
// column in a wide window. Always an error.
describe('dialog-fit (D-235)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'dialog-fit')
  const desk = { widths: [1280], themes: ['light' as const] }

  test('a dialog taller than the window, its actions below the fold, is two errors', async () => {
    const r = await audit(options([fx('dialog-fit-tall')], desk), browser)
    const f = of(r)
    expect(f.map((x) => x.severity)).toEqual(['error', 'error'])
    expect(f[0]!.value).toMatch(/is \d+ px tall in a window 900 px tall/)
    expect(f[1]!.value).toMatch(/actions end at y \d+ px in a window 900 px tall/)
  }, 60_000)

  test('a form dialog of three fields at 440 px in a 1280 px window is an error', async () => {
    const r = await audit(options([fx('dialog-fit-narrow')], desk), browser)
    const f = of(r)
    expect(f).toHaveLength(1)
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(/holds 3 fields and is 440 px wide in a window 1280 px wide/)
  }, 60_000)

  test('the kit form dialog with seven fields has no finding, light and dark, wide and on a phone', async () => {
    const r = await audit(
      options([fx('dialog-fit-green')], { widths: [1280, 390], themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r)).toEqual([])
  }, 60_000)
})

// stacked-touch under the bar (D-278): the first box of main touches the bar above it. Always an error.
describe('stacked-touch under the bar (D-278)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const st = (r: AuditResult) => all(r).filter((f) => f.rule === 'stacked-touch')

  test('a card at 0 px under the bar is an error, at 1280 and 380', async () => {
    const r = await audit(
      options([fx('stacked-touch-bar-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    for (const w of [1280, 380]) {
      const f = st(r).filter((x) => x.width === w)
      expect(f).toHaveLength(1)
      expect(f[0]!.severity).toBe('error')
      expect(f[0]!.value).toMatch(/the first box of the page touches the bar/)
    }
  }, 60_000)

  test('the kit standard page and a full-bleed band under the bar have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('stacked-touch-bar-green'), fx('stacked-touch-bar-band')], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(st(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
    // both rules pass on the same page: the card sits 24 px under the bar, the most bar-gap allows
    expect(all(r).filter((f) => f.rule === 'bar-gap')).toEqual([])
  }, 60_000)
})
