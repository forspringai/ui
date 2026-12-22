// The audit's rules on controls: radius, height, the size of a row's action, the hit area, what looks like a control.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import type { AuditResult } from '../src/audit/types.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// D-130 (Peter, the brand guide's side-nav card and hero panel with different corners: "that should be lint-prevented"): a box
// surface's radius is a --radius-* token, read from the declaration in force; and two surfaces side by side share one radius.
describe('radius-consistency (D-130)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'radius-consistency')

  test('literal radii (the nav card, a 6px literal in a layer, a rem in a style attribute, a custom property holding a literal, a wide-screen @media rule, the nav card in a region frame) and pairs side by side (the nav card and hero panel, a card above a panel) are reported; tokens, aliases, calc(), an overridden literal, nested surfaces, controls, tags, avatars, marks, images, boxes that draw nothing, pseudo-elements, far surfaces (siblings too), a floating menu, a dialog drawn in flow and a link drawn as a button are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/radius-consistency.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'nav#side',
        `border-radius is 12px, declared "12px" (rule ".side-card"); the nearest token is --radius-panel (10px)`,
      ],
      [
        'error',
        'nav#side',
        `12px (card), beside section#hero at 10px (panel): siblings in one layout`,
      ],
      [
        'error',
        'div#note',
        `border-radius is 6px, declared "6px" (rule ".note-box"); the nearest token is --radius-card (6px)`,
      ],
      [
        'error',
        'div#inline',
        `border-radius is 8px, declared "0.5rem" (style attribute); the nearest token is --radius-tile (8px)`,
      ],
      [
        'error',
        'div#kit',
        `border-radius is 4px, declared "var(--kit-radius)" = "4px" (rule ".kit-pane"); the nearest token is --radius-control (3px)`,
      ],
      [
        'error',
        'div#wide',
        `border-radius is 5px, declared "5px" (rule ".wide-card"); the nearest token is --radius-card (6px)`,
      ],
      [
        'error',
        'article#upper',
        `6px (card), beside aside#lower at 10px (panel): one above the other in one column, within 48px`,
      ],
      [
        'error',
        'iframe#region > nav#frame-side',
        `border-radius is 12px, declared "12px" (rule ".side-card"); the nearest token is --radius-panel (10px)`,
      ],
    ])
    expect(f[0]!.expected).toBe('use var(--radius-card) (or the --radius-* token of that role)')
    expect(f[1]!.expected).toBe(
      'one radius for both: var(--radius-card) on nav#side and on section#hero (a box nested inside a surface may be smaller; side by side they match)',
    )
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/radius-consistency.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBe(8)
    expect(new Set(found(r).map((x) => x.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test("the nav card and hero panel both on var(--radius-card), the card and panel likewise, and the frame's card on the token give nothing, at 1280 and 380", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/radius-consistency-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-135 (Peter, an app's task table: "Markér færdig" and "…" full size and stuck to the cell's top, every row as tall as the button;
// the "Fra møde" link on two lines with its chevron in a column of its own; the two buttons 0 px apart): three rules on a row's actions.
describe('row-action-size, orphan-glyph, button-gap (D-135)', () => {
  const RULES = ['row-action-size', 'orphan-glyph', 'button-gap']
  const found = (r: AuditResult) => all(r).filter((f) => RULES.includes(f.rule))

  test('the task table drawn wrong: tall or top-stuck row actions, a wrapping link with its chevron apart, uneven gaps', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-actions.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const f = found(r)
    expect(f.filter((x) => x.rule === 'row-action-size').map((x) => x.selector)).toEqual([
      'button#done-long',
      'button#more-long',
      'button#done-one',
      'button#more-one',
      'button#done-span',
      'button#more-span',
      'button#open-one',
    ])
    expect(f.filter((x) => x.rule === 'orphan-glyph').map((x) => x.selector)).toEqual([
      'a#go-wrap',
      'span#chev',
      'span#chev-low',
    ])
    expect(f.filter((x) => x.rule === 'button-gap').map((x) => x.selector)).toEqual([
      'button#more-long',
      'button#more-one',
      'button#more-span',
      'button#more-gaps',
    ])
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    const value = (rule: string, selector: string) =>
      f.find((x) => x.rule === rule && x.selector === selector)!.value
    // the full-size button beside one line: too tall and off the line's centre; the small "…" beside it: off the centre only
    expect(value('row-action-size', 'button#done-one')).toBe(
      `"Mark done" 44px tall; the row's text is one line (line-height 23.3px, 23.3px in all), so a control in the row is at most 33px (the text's height plus the 32px small button's 8.8px over one line, + 1); its centre is 10.5px below the centre of the row's first text line (44px tall, line-height 23.3px)`,
    )
    expect(value('row-action-size', 'button#more-one')).toBe(
      `"…" its centre is 10.5px below the centre of the row's first text line (32px tall, line-height 23.3px)`,
    )
    // beside text of several lines the 44 px button fits (no size), but stuck to the top it is on neither the first line nor the middle
    expect(value('row-action-size', 'button#done-long')).toBe(
      `"Mark done" its centre is 10.5px below the centre of the row's first text line and 12.8px above the middle of its text (44px tall, line-height 23.3px)`,
    )
    expect(value('row-action-size', 'button#open-one')).toBe(
      `"Open" 44px tall; the row's text is one line (line-height 23.3px, 23.3px in all), so a control in the row is at most 33px (the text's height plus the 32px small button's 8.8px over one line, + 1)`,
    )
    const size = f.find((x) => x.selector === 'button#done-one')!
    expect(size.expected).toContain('use the small button (class small) in rows')
    expect(size.note).toContain("a row's height comes from its content")
    expect(value('orphan-glyph', 'a#go-wrap')).toBe(
      `"›" (the ::after of a#go-wrap) beside "Weekly 23 Nov", which wraps onto 2 lines`,
    )
    expect(value('orphan-glyph', 'span#chev')).toBe(
      `"›" beside "Weekly 30 Nov", which wraps onto 2 lines`,
    )
    expect(value('orphan-glyph', 'span#chev-low')).toMatch(
      /^"›" 2\d(\.\d)?px below the centre of the line of "Weekly 14 Dec" before it, outside that line's box \(line-height 23\.3px\)$/,
    )
    expect(f.find((x) => x.selector === 'a#go-wrap')!.expected).toBe(
      'keep link and glyph on one line (white-space: nowrap on the link cell)',
    )
    expect(value('button-gap', 'button#more-long')).toBe(`0px after "Mark done" (button#done-long)`)
    expect(value('button-gap', 'button#more-span')).toBe(`3px after "Mark done" (button#done-span)`)
    expect(value('button-gap', 'button#more-gaps')).toBe(
      `11px after "Edit" (button#edit-gaps); the group's other gaps: 8px`,
    )
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-actions.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBeGreaterThan(0)
    expect(new Set(found(r).map((x) => x.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test("the task table drawn right (small buttons in one .actions group, nowrap link cells, ui's cells as they come) gives nothing, at 1280 and 380", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-actions-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.rule} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("ui's own demo pages and test fixtures of ui's components have no finding, at 380 and 1280, light and dark", async () => {
    const pages = [
      'connect.en',
      'org-picker.en',
      'choose-org.en',
      'delete-site.en',
      'no-org.en',
      'lead.en',
    ].map((p) => `${base}/dist/demo/pages/${p}.html`)
    const r = await audit(
      options(
        [
          `${base}/dist/demo/index.html`,
          `${base}/dist/demo/buttons.html`,
          ...pages,
          `${base}/test/fixtures/list-baseline.html`,
          `${base}/test/fixtures/phone-rows.html`,
        ],
        { widths: [380, 1280], themes: ['light', 'dark'] },
      ),
      browser,
    )
    expect(
      found(r).map((f) => `${f.rule} ${f.selector} @${f.width} ${f.theme}: ${f.value}`),
    ).toEqual([])
  }, 300_000)
})

// hit-area (D-138): at 560 px and under (or on a coarse pointer) every control's hit area is 44 x 44 px. ui's small, ghost and
// icon-only buttons and chips take it from an invisible ::after, not from a grown drawn box.
describe('hit-area (D-138)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'hit-area')

  test("a product's own tiny buttons (a 24 px square, a 28 px icon, two 20 px buttons 2 px apart) are errors at 380 (D-157), and not found at 1280", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/hit-area.html`], { widths: [380, 1280], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}`)).toEqual([
      '380 button#dot',
      '380 button#icon',
      '380 button#t1',
      '380 button#t2',
    ])
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
    const dot = found(r).find((f) => f.selector === 'button#dot')!
    expect(dot.value).toBe(
      '"Pick colour" drawn 24 x 24px; its hit area is under 44px on the right and top and bottom (the 44 x 44px around its centre is not its own there)',
    )
    expect(dot.expected).toContain('a hit area of at least 44 x 44px')
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/hit-area.html`], {
        widths: [380],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBe(4)
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test('ui\'s small, ghost, icon-only buttons, chips and a row\'s "..." give nothing, at 380 and 1280, light and dark', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/hit-area-green.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("the kit keeps the drawn box of a small button at 380 and gives it a 44 px hit area, borderless for a row's menu", async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 800 } })
    await page.goto(`${base}/test/fixtures/hit-area-green.html`)
    const m = await page.evaluate(() => {
      const box = (id: string) => {
        const el = document.getElementById(id)!
        const r = el.getBoundingClientRect()
        const a = getComputedStyle(el, '::after')
        return {
          w: Math.round(r.width),
          h: Math.round(r.height),
          after: { w: parseFloat(a.width), h: parseFloat(a.height) },
          border: getComputedStyle(el).borderTopColor,
        }
      }
      return {
        done: box('done'),
        edit: box('edit'),
        share: box('share'),
        more: box('more'),
        ghost: box('ghost'),
        chip: box('chip'),
      }
    })
    await page.close()
    expect(m.done.h).toBe(44)
    expect(m.edit.h).toBe(32)
    expect(m.edit.after.h).toBe(44)
    expect(m.share.h).toBe(32)
    expect(m.more.w).toBe(32)
    expect(m.more.h).toBe(32)
    expect(m.more.after).toEqual({ w: 41, h: 44 })
    expect(m.more.border).toBe('rgba(0, 0, 0, 0)')
    expect(m.chip.h).toBe(32)
    expect(m.chip.after.h).toBe(44)
  }, 60_000)

  test("neighbouring hit areas stop at the middle of the gap, a menu sits on the title line, icon-only is square, chips are the kit's gap apart (D-138 review)", async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 1000 } })
    await page.goto(`${base}/test/fixtures/hit-area-green.html`)
    const r = await page.evaluate(() => {
      const box = (id: string) => {
        const b = document.getElementById(id)!.getBoundingClientRect()
        return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }
      }
      const hit = (x: number, y: number) => document.elementFromPoint(x, y)?.id ?? null
      const e = box('a-edit'),
        x = box('a-x')
      const cy = e.y + e.h / 2
      const li = box('l-two'),
        menu = box('l-menu'),
        name = document.querySelector('#l-two .name')!.getBoundingClientRect()
      const one = box('l-menu1'),
        oneRow = box('l-one')
      const c1 = box('chip'),
        c2 = box('chip2')
      const m1 = box('l-menu'),
        m2 = box('l-menu1')
      const reach = (b: { x: number; y: number; w: number; h: number }, id: string) => {
        const cx = b.x + b.w / 2,
          cy = b.y + b.h / 2
        return {
          l: hit(cx - 22 + 0.5, cy),
          r: hit(cx + 22 - 0.5, cy),
          t: hit(cx, cy - 21.5),
          b: hit(cx, cy + 21.5),
          id,
          w: b.w,
          h: b.h,
        }
      }
      return {
        edit: e,
        x,
        gap: x.x - e.r,
        editEdge: hit(e.r - 1, cy),
        xOverhang: hit(x.x - 2, cy),
        xFar: hit(x.x - 5, cy),
        editFar: hit(e.r + 3, cy),
        menuCentre: menu.y + menu.h / 2,
        nameCentre: name.y + name.height / 2,
        liMid: li.y + li.h / 2,
        oneCentre: one.y + one.h / 2,
        oneRowMid: oneRow.y + oneRow.h / 2,
        chipGap: c2.x - c1.r,
        bx: box('b-x'),
        bdone: box('b-done'),
        menuAlone: reach(m1, 'l-menu'),
        menuBesideOpen: reach(m2, 'l-menu1'),
      }
    })
    await page.close()
    expect(Math.round(r.gap)).toBe(8)
    // the × takes the taps 2 px outside its box, Edit its own edge; neither reaches the middle of the 8 px gap
    expect(r.editEdge).toBe('a-edit')
    expect(r.xOverhang).toBe('a-x')
    expect(r.xFar).not.toBe('a-x')
    expect(r.editFar).not.toBe('a-edit')
    // an icon-only button is a square, stretched to 44 in a row with a default button or at its own 32
    expect(Math.round(r.x.w)).toBe(Math.round(r.x.h))
    expect(Math.round(r.bx.w)).toBe(44)
    expect(Math.round(r.bx.h)).toBe(44)
    // a two-line row's menu is centred on the first line, a one-line row's on the row
    expect(Math.abs(r.menuCentre - r.nameCentre)).toBeLessThan(1)
    expect(r.menuCentre).toBeLessThan(r.liMid - 5)
    expect(Math.abs(r.oneCentre - r.oneRowMid)).toBeLessThan(1)
    expect(Math.round(r.chipGap)).toBe(8)
    // the last control of a row takes the full 44 x 44 on its outer side, with and without an Open button beside it
    for (const m of [r.menuAlone, r.menuBesideOpen]) {
      expect(m.w).toBe(32)
      expect(m.h).toBe(32)
      expect([m.r, m.t, m.b], m.id).toEqual([m.id, m.id, m.id])
    }
    expect(r.menuAlone.l).toBe('l-menu') // nothing before it: 22 px on both sides
    expect(r.menuBesideOpen.l).not.toBe('l-open') // the side facing Open stops at the half gap
  }, 60_000)

  test("ui's own demo pages have no hit-area finding at 380", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// looks-like-control (D-138, RCA D3): a box with a border and the button's radius that is no control.
describe('looks-like-control (D-138)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'looks-like-control')

  test("the org's bordered chip with the button's radius that does nothing, and a bordered status word, are errors with or without --basics-error (D-157)", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}`)).toEqual([
      '1280 span#mark',
      '1280 span#state',
      '380 span#mark',
      '380 span#state',
    ])
    expect(found(r)[0]!.value).toMatch(
      /^a span that is no control is drawn as one: a 1px border and a 3px radius \(the button's\), \d+(\.\d)? x \d+(\.\d)?px$/,
    )
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
    const e = await audit(
      options([`${base}/test/fixtures/looks-like-control.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(new Set(found(e).map((f) => f.severity))).toEqual(new Set(['error']))
    expect(e.ok).toBe(false)
  }, 60_000)

  test('orgBadge, a tag, a chip, a card, a button and a link give nothing, at 1280 and 380, light and dark', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control-green.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("the kit's segmented control (a bordered box of real radios and their labels) gives nothing, at 1280 and 380, light and dark (D-171)", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control-segmented.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('a segmented look made of spans, a styled div and a radio box holding a stray span are still errors (D-171)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/looks-like-control-segmented-fake.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => f.selector)).toEqual([
      'span#fake-seg',
      'div#fake-btn',
      'span#fake-radio-seg',
    ])
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test("the kit's bare icon control has no border, a wash on hover and a 44 px hit area at 380; the badge has no border and no button radius", async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 800 } })
    await page.goto(`${base}/test/fixtures/looks-like-control-green.html`)
    const m = await page.evaluate(() => {
      const bare = document.querySelector('button.bare')!
      const badge = document.querySelector('.org-mark')!
      const bs = getComputedStyle(bare),
        ms = getComputedStyle(badge),
        a = getComputedStyle(bare, '::after')
      const r = bare.getBoundingClientRect()
      return {
        border: bs.borderTopColor,
        bg: bs.backgroundColor,
        w: Math.round(r.width),
        h: Math.round(r.height),
        after: [parseFloat(a.width), parseFloat(a.height)],
        badgeBorder: ms.borderTopWidth,
        badgeRadius: ms.borderTopLeftRadius,
        badgeCursor: ms.cursor,
      }
    })
    await page.close()
    expect(m.border).toBe('rgba(0, 0, 0, 0)')
    expect(m.bg).toBe('rgba(0, 0, 0, 0)')
    expect([m.w, m.h]).toEqual([32, 32])
    expect(m.after[1]).toBe(44)
    expect(m.badgeBorder).toBe('0px')
    expect(m.badgeRadius).not.toBe('3px')
    expect(m.badgeRadius).not.toBe('999px') // the avatar is the circle; the org mark is a tile
    expect(m.badgeCursor).toBe('default')
  }, 60_000)

  test("ui's own demo and button inventory have no looks-like-control finding at 380 and 1280", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// control-radius and control-height (D-155): the sign-in page's shape. A field above a button showed two corners, and Google's 40 px
// button sat beside 44 px controls. Always errors, with or without --basics-error.
describe('control-radius and control-height (D-155)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280, 380], themes: ['light' as const] }

  test('the e-mail field at 8 px and Google’s button at 4 px beside the 3 px submit are errors naming both radii and both elements', async () => {
    const r = await audit(options([fx('control-radius')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'control-radius')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect([...new Set(f.map((x) => x.selector.split(' > ').pop()))].sort()).toEqual([
      'button#google',
      'input#email',
    ])
    const email = f.find((x) => x.selector.endsWith('input#email'))!
    expect(email.value).toMatch(/^border-radius 8px beside .*button#submit at 3px/)
    const google = f.find((x) => x.selector.endsWith('button#google'))!
    expect(google.value).toMatch(/^border-radius 4px beside .*button#submit at 3px/)
  }, 60_000)

  test('the fixed sign-in page, every control at 3 px and a pill tag beside them, has no control-radius finding', async () => {
    const r = await audit(
      options([fx('control-radius-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'control-radius')).toEqual([])
    expect(of(r, 'control-height')).toEqual([])
  }, 60_000)

  test("Google's 40 px button beside the 44 px field and submit is an error naming the 40 and the 44", async () => {
    const r = await audit(options([fx('control-height')], desk), browser)
    const f = of(r, 'control-height')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect([...new Set(f.map((x) => x.selector.split(' > ').pop()))]).toEqual(['button#google'])
    expect(f[0]!.value).toMatch(/^40px tall beside .*(input#email|button#submit) at 44px/)
  }, 60_000)

  test('all three at 44 px with a small (32 px) button beside them: no control-height finding', async () => {
    const r = await audit(
      options([fx('control-height-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'control-height')).toEqual([])
    expect(of(r, 'control-radius')).toEqual([])
  }, 60_000)

  test('D-166: the kit org list rows (64 px) beside a 44 px button are no control-height finding', async () => {
    const r = await audit(options([fx('org-picker-rows')], desk), browser)
    expect(of(r, 'control-height')).toEqual([])
  }, 60_000)

  test('D-166: two rows of one org list, divided by the 1px list border, are no control-gap finding', async () => {
    const r = await audit(options([fx('org-picker-rows')], desk), browser)
    expect(of(r, 'control-gap').filter((f) => f.selector.includes('org-picker-row'))).toEqual([])
  }, 60_000)

  test('D-166: a real 64 px control (not an org-picker row) beside a 44 px button still gets control-height', async () => {
    const r = await audit(options([fx('org-picker-rows-control')], desk), browser)
    const f = of(r, 'control-height')
    expect(f.length).toBeGreaterThan(0)
    expect(f.every((x) => x.selector.endsWith('div#tall'))).toBe(true)
    expect(f[0]!.value).toMatch(/^64px tall beside .*button#small-plan at 44px/)
  }, 60_000)

  test("ui's own demo and button inventory have no control-radius or control-height finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'control-radius' || f.rule === 'control-height')
        .map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

describe('control-radius pill (D-217)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('D-217: a lone pill button, a row of three and a pill a.button give one finding each', async () => {
    const r = await audit(options([fx('control-radius-pill-red')], desk), browser)
    const f = of(r, 'control-radius')
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'a#link-pill',
      'button#lone-pill',
      'button#row-a',
      'button#row-b',
      'button#row-c',
    ])
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.every((x) => /draws a pill$/.test(x.value))).toBe(true)
    expect(f.find((x) => x.value.includes('"Save changes"'))).toBeTruthy()
  }, 60_000)

  test('D-217: a tag, badge, avatar, the multi-select chips and a switch give no finding', async () => {
    const r = await audit(
      options([fx('control-radius-pill-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'control-radius')).toEqual([])
  }, 60_000)
})

// row-control-baseline (D-161): controls in one row share one label centre, to 1 px. A 40 px provider button beside a 44 px button,
// tops aligned, is a finding naming both labels and the two centres; the same row at 44 px, a small button beside a normal one, a wrapped
// row, a column of fields and a segmented control are not.
describe('row-control-baseline (D-161)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'row-control-baseline')
  const red = () => `${base}/test/fixtures/row-control-baseline-red.html`
  const green = () => `${base}/test/fixtures/row-control-baseline-green.html`

  test('the sign-in shape at wide width: "Fortsæt" (40 px) and "Send" (44 px) have label centres 2 px apart', async () => {
    const r = await audit(options([red()], { widths: [1280], themes: ['light'] }), browser)
    expect(found(r).length).toBe(1)
    const f = found(r)[0]!
    expect(f.value).toMatch(
      /^"Fortsæt" and "Send" in one row have label centres \d+\.\d px apart \(y \d+\.\d and \d+\.\d\)$/,
    )
    expect(f.expected).toMatch(/^one baseline: same control height and padding/)
  }, 60_000)

  test('--basics-error makes it an error', async () => {
    const r = await audit(
      options([red()], { widths: [1280], themes: ['light'], basicsError: true }),
      browser,
    )
    expect(found(r).map((f) => f.severity)).toEqual(['error'])
  }, 60_000)

  test('both at 44 px, a small beside a normal button, a wrapped row, a column of fields and a segmented control give nothing, light and dark', async () => {
    const r = await audit(
      options([green()], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// ghost-filled (D-280): a button marked ghost and filled with the primary colour. Always an error.
describe('ghost-filled (D-280)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const filled = (r: AuditResult) => all(r).filter((f) => f.rule === 'ghost-filled')

  test("a product's base rule that fills the kit's ghost, a ghost link and a barecn ghost is an error each", async () => {
    const r = await audit(
      options([fx('ghost-filled-red')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const width of [1280, 380])
      for (const theme of ['light', 'dark']) {
        const f = filled(r).filter((x) => x.width === width && x.theme === theme)
        expect(f.map((x) => x.selector).sort()).toEqual([
          'a#kit-link',
          'button#barecn-ghost',
          'button#kit-ghost',
        ])
        expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      }
  }, 60_000)

  test("a console page in barecn's markup and a console's file order has no finding, light and dark", async () => {
    const r = await audit(
      options([fx('barecn-ghost')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(filled(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})
