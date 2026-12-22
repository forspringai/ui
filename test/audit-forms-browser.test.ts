// The audit's rules on forms: a field's shape and border, the rhythm of a form, the geometry of fields and buttons.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import * as tokens from '../dist/tokens.js'
import { audit, layoutFindings, layoutScale } from '../src/audit/audit.ts'
import { collectLayout } from '../src/audit/page.ts'
import type { AuditResult } from '../src/audit/types.ts'
import { fontFaces } from '../src/html.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// D-115 (cos, 3 Dec, sitespring.app's "Anmod om adgang" on a phone): a button label wrapping onto many lines.
describe('control-wrap (D-115)', () => {
  test('a label on three lines, a primary action on two and a filled call-to-action link on two are reported; a secondary on two, one-line buttons and a wrapping text link are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/control-wrap.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'control-wrap')
    expect(found.map((f) => f.selector)).toEqual(['button#three', 'button#primary-two', 'a#cta'])
    expect(found[1]!.value).toContain('a primary action')
  }, 60_000)

  test("D-116: ui's org picker row (a monogram, a name over a role) is two parts, not a wrap; a name that wraps onto three lines is", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/control-wrap-rows.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'control-wrap')
        .map((f) => f.selector),
    ).toEqual(['button#narrow'])
  }, 60_000)
})

describe('field-shape', () => {
  const shapes = (r: AuditResult) => all(r).filter((f) => f.rule === 'field-shape')

  test("a hand-built 36px input, 6px-radius select and 14px textarea are warnings naming the element, property and numbers; ui's own fields are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/field-shape.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const f = shapes(r)
    expect(f.every((x) => x.severity === 'warning')).toBe(true)
    expect(f.map((x) => `${x.selector.split(' > ').pop()} ${x.value}`).sort()).toEqual([
      'input#own-name height 36px',
      'select#own-topic radius 6px',
      'textarea#own-note font-size 14px',
    ])
    expect(f.find((x) => x.value === 'height 36px')!.expected).toContain('44 or 32px')
    expect(f[0]!.note).toBe(
      "use ui's field (field(), .field, or the shadcn slot), not a hand-built one",
    )
  }, 60_000)

  test("ui's own demo pages and the theme preview have no field-shape finding, at 380 and 1280, light and dark", async () => {
    const pages = [
      'connect.en',
      'org-picker.en',
      'choose-org.en',
      'delete-site.en',
      'no-org.en',
      'lead.en',
    ].map((p) => `${base}/dist/demo/pages/${p}.html`)
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/theme-preview.html`, ...pages], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(shapes(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value}`)).toEqual([])
  }, 240_000)
})

describe('field-border (D-265)', () => {
  const edges = (r: AuditResult) => all(r).filter((f) => f.rule === 'field-border')

  test("a pale hand-built input and textarea are errors naming the ratio; ui's own fields (select trigger included) and a disabled pale field are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/field-border.html`], {
        widths: [1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    const f = edges(r).filter((x) => x.theme === 'light')
    expect(f.every((x) => x.severity === 'error')).toBe(true)
    expect(f.map((x) => `${x.selector.split(' > ').pop()} ${x.value}`).sort()).toEqual([
      'input#pale-name 1.87:1 (border #c1bdb5 on #ffffff)',
      'textarea#pale-note 1.87:1 (border #c1bdb5 on #ffffff)',
    ])
    expect(edges(r).some((x) => /#ui-|select-trigger|#green/.test(x.selector))).toBe(false)
  }, 60_000)

  test("ui's own demo pages and the theme preview have no field-border finding, at 380 and 1280, light and dark", async () => {
    const pages = ['connect.en', 'org-picker.en', 'delete-site.en', 'no-org.en', 'lead.en'].map(
      (p) => `${base}/dist/demo/pages/${p}.html`,
    )
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/theme-preview.html`, ...pages], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(edges(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value}`)).toEqual([])
  }, 240_000)
})

describe('form-rhythm', () => {
  const rhythm = (r: AuditResult) => all(r).filter((f) => f.rule === 'form-rhythm')

  test('the booking-shaped form is red by all four measurements, naming the form, both elements and the px; the others are green', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/form-rhythm.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const f = rhythm(r)
    expect(new Set(f.map((x) => x.selector))).toEqual(new Set(['form#booking', 'form#gridoff']))
    expect(f.filter((x) => x.selector === 'form#gridoff').map((x) => x.expected)).toEqual([
      'equal gaps between the rows of one grid',
    ])
    expect(f.every((x) => x.severity === 'error')).toBe(true)
    const kinds = f.map((x) => x.expected)
    expect(
      kinds.filter((k) => k.startsWith('--rhythm-stack (16px) between fields')).length,
    ).toBeGreaterThanOrEqual(1)
    expect(kinds).toContain('--rhythm-stack (16px) above the actions')
    expect(kinds).toContain('a label nearer its own control than the field above')
    expect(kinds).toContain('one left edge for a column of controls across rows')
    expect(f.find((x) => x.expected.includes('above the actions'))!.value).toMatch(
      /^0px from the last field to the actions: form#booking > div\.field \| form#booking > p\.row > button\.small$/,
    )
    expect(f[0]!.note).toContain(
      "a form with a class gets ui's form rhythm only as .form or .stack (D-87)",
    )
    expect(r.ok).toBe(false)
  }, 60_000)

  test('D-215: fields in different lines of one wrapping flex row are not measured as stacked; a plain stack still is', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/form-rhythm-wrap.html`], {
        widths: [380],
        themes: ['light'],
      }),
      browser,
    )
    const f = rhythm(r)
    expect(f.filter((x) => x.selector === 'form#filters').map((x) => x.value)).toEqual([])
    expect(
      f.filter((x) => x.selector === 'form#stacked' && x.expected.includes('between fields')),
    ).toHaveLength(1)
    expect(
      f.filter((x) => x.selector === 'form#fullrow' && x.expected.includes('between fields')),
    ).toHaveLength(1)
  }, 60_000)

  test('a heading or a note between fields, or before the actions, is not measured across (D-87)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/form-heading-note.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(rhythm(r).map((f) => `${f.selector} @${f.width}: ${f.value}`)).toEqual([])
  }, 60_000)

  // D-154: a composite control's drawn box ([data-control-box], the multi-select's .mc-field) is the control: its label is
  // measured to the box, the field is the element that holds it, and its parts (the chips' x buttons, the input) are one control.
  test('a composite marked data-control-box is one control: no form-rhythm, control-gap, control-radius or control-height finding; unmarked, it is measured by its parts', async () => {
    const one = { widths: [380, 1280], themes: ['light' as const] }
    const green = await audit(
      options([`${base}/test/fixtures/form-rhythm-composite.html`], one),
      browser,
    )
    const rules = ['form-rhythm', 'control-gap', 'control-radius', 'control-height']
    expect(
      all(green)
        .filter((f) => rules.includes(f.rule))
        .map((f) => `${f.rule} ${f.selector} @${f.width}: ${f.value}`),
    ).toEqual([])
    const red = await audit(
      options([`${base}/test/fixtures/form-rhythm-composite-red.html`], one),
      browser,
    )
    expect(
      rhythm(red).some(
        (f) =>
          /^\d+px from its label to its control: .*label\.mc-label.* \| .*input#u-many-input$/.test(
            f.value,
          ) && f.width === 1280,
      ),
    ).toBe(true)
    expect(
      all(red).some(
        (f) => f.rule === 'control-gap' && f.width === 380 && f.selector.includes('mc-chip-remove'),
      ),
    ).toBe(true)
  }, 60_000)

  test("ui's own demo pages have no form-rhythm finding, at 380 and 1280, light and dark", async () => {
    const pages = [
      'connect.en',
      'org-picker.en',
      'choose-org.en',
      'delete-site.en',
      'no-org.en',
      'lead.en',
    ].map((p) => `${base}/dist/demo/pages/${p}.html`)
    const r = await audit(
      options([`${base}/dist/demo/index.html`, ...pages], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      rhythm(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value} [${f.expected}]`),
    ).toEqual([])
  }, 180_000)
})

describe("the label's ink (D-42)", () => {
  test("control-text-centre's band is the screenshot's ink rows, within a pixel, and ui's controls pass", async () => {
    const page = await browser.newPage({
      viewport: { width: 800, height: 600 },
      deviceScaleFactor: 1,
    })
    try {
      await page.goto(`${base}/test/fixtures/ink.html`)
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const { texts } = await page.evaluate(collectLayout)
      // Each label's text span across, so a chevron or an icon beside it is not counted.
      const spans = await page.evaluate(() =>
        [...document.querySelectorAll('main button, main a.button, main a.chip, main summary')].map(
          (el) => {
            const n = [...el.childNodes].find(
              (c) => c.nodeType === 3 && (c.textContent ?? '').trim(),
            )!
            const r = document.createRange()
            r.selectNodeContents(n)
            const q = r.getBoundingClientRect()
            return {
              x0: Math.ceil(q.left),
              x1: Math.floor(q.right),
              y0: Math.floor(el.getBoundingClientRect().top),
              y1: Math.ceil(el.getBoundingClientRect().bottom),
            }
          },
        ),
      )
      expect(texts).toHaveLength(spans.length)
      // Ink is what changes when the words go transparent.
      const shot = async () => (await page.screenshot()).toString('base64')
      const before = await shot()
      await page.addStyleTag({ content: 'main * { color: transparent !important; }' })
      const after = await shot()
      const rows = await page.evaluate(
        async ({ before, after, spans }) => {
          const load = async (b64: string) => {
            const img = new Image()
            img.src = `data:image/png;base64,${b64}`
            await img.decode()
            const c = document.createElement('canvas')
            ;[c.width, c.height] = [img.width, img.height]
            const g = c.getContext('2d')!
            g.drawImage(img, 0, 0)
            return g.getImageData(0, 0, img.width, img.height)
          }
          const [a, b] = [await load(before), await load(after)]
          return spans.map(({ x0, x1, y0, y1 }) => {
            let [top, bottom] = [-1, -1]
            for (let y = y0; y < y1; y++)
              for (let x = x0; x < x1; x++) {
                const o = (y * a.width + x) * 4
                if (
                  Math.abs(a.data[o]! - b.data[o]!) +
                    Math.abs(a.data[o + 1]! - b.data[o + 1]!) +
                    Math.abs(a.data[o + 2]! - b.data[o + 2]!) >
                  96
                ) {
                  if (top < 0) top = y
                  bottom = y + 1
                  break
                }
              }
            return { top, bottom }
          })
        },
        { before, after, spans },
      )
      texts.forEach((t, i) => {
        expect(Math.abs(rows[i]!.top - t.inkTop), `${t.selector} top`).toBeLessThanOrEqual(1)
        expect(
          Math.abs(rows[i]!.bottom - t.inkBottom),
          `${t.selector} baseline`,
        ).toBeLessThanOrEqual(1)
      })
      expect(
        layoutFindings(
          { controls: [], composite: [], texts, stacks: [], regions: [], clips: [], forms: [] },
          layoutScale(tokens.rhythm, tokens.space),
        ),
      ).toEqual([])
    } finally {
      await page.close()
    }
  })

  // 0.28.1: the account's pages on 0.28.0 found two in ui's own CSS: the org switcher's two-line
  // summary 1.2px nearer its top, and a back link over a section 72px apart (inline-block margins add).
  test("ui's org switcher and a back link over a section pass the basics, light and dark", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/basics.html`], { widths: [1280] }),
      browser,
    )
    expect(
      all(r).filter((f) => ['control-text-centre', 'off-scale', 'clip'].includes(f.rule)),
    ).toEqual([])
  }, 60_000)

  test("with fontFaces' metrics Archivo's cap band sits within half a pixel of a centred line, 11 to 24 px on lines of 1 to 1.7", async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/ink.html`)
      const offs = await page.evaluate(async (faces) => {
        document.head.innerHTML = `<style>${faces} body { margin: 0; } div { display: inline-flex; align-items: center; padding: 8px 6px; border: 1px solid; margin: 2px; font-family: Archivo; font-weight: 600; }</style>`
        const cases: [number, number][] = []
        for (let s = 11; s <= 24; s++)
          for (let l = s; l <= Math.ceil(s * 1.7); l++) cases.push([s, l])
        document.body.innerHTML = cases
          .map(([s, l]) => `<div style="font-size: ${s}px; line-height: ${l}px">Hb ${s}/${l}</div>`)
          .join('')
        await document.fonts.load('600 14px Archivo')
        await document.fonts.ready
        const g = document.createElement('canvas').getContext('2d')!
        return [...document.querySelectorAll('div')].map((d, i) => {
          g.font = `600 ${cases[i]![0]}px Archivo`
          const m = g.measureText('H')
          const r = document.createRange()
          r.selectNodeContents(d.firstChild!)
          const base = r.getClientRects()[0]!.top + m.fontBoundingBoxAscent
          const box = d.getBoundingClientRect()
          return {
            c: cases[i]!.join('/'),
            off: base - m.actualBoundingBoxAscent / 2 - (box.top + box.bottom) / 2,
          }
        })
      }, fontFaces('/fonts/'))
      expect(offs).toHaveLength(192)
      expect(offs.filter((o) => Math.abs(o.off) > 0.51)).toEqual([])
    } finally {
      await page.close()
    }
  })
})

// D-109: ui's button box (height, padding, border) is for a class-less button and ui's own classes; a product's classed button
// keeps the box its own CSS gives it (Salg's CRM kit: a 16px tick box was 44px tall under ui's components.css).
describe('button geometry (D-109)', () => {
  test.each([1280, 380])(
    "at %i px a product's classed buttons keep their own boxes; ui's own are 44px (small 32px at both widths: D-138 grows the hit area, not the box)",
    async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 800 } })
      try {
        await page.goto(`${base}/test/fixtures/button-geometry.html`)
        const box = (id: string) =>
          page.evaluate((i) => {
            const r = document.getElementById(i)!.getBoundingClientRect()
            return [Math.round(r.width), Math.round(r.height)]
          }, id)
        expect(await box('kit-box')).toEqual([16, 16])
        expect((await box('kit-seg'))[1]).toBe(26)
        expect((await box('kit-head'))[1]).toBe(30)
        expect((await box('kit-pill'))[1]).toBeLessThan(30)
        for (const id of ['bare', 'ghost', 'danger']) expect((await box(id))[1], id).toBe(44)
        for (const id of ['small', 'ghost-small']) expect((await box(id))[1], id).toBe(32)
      } finally {
        await page.close()
      }
    },
    60_000,
  )
})

// D-111: the base layer's bare-element rules (a section's rhythm margin, a field's box, the .go link) are ui's only on class-less elements and
// ui's own classes; a product's own classed element keeps what its CSS gives it (Salg's CRM: a 48px band under its toolbar, a search input
// pushed 10px right).
describe('field geometry (D-111)', () => {
  test.each([1280, 380])(
    "at %i px a product's classed section, field and .go button keep their own boxes; ui's own keep ui's",
    async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 800 } })
      try {
        await page.goto(`${base}/test/fixtures/field-geometry.html`)
        const st = (id: string, ...props: string[]) =>
          page.evaluate(
            ([i, ...ps]) => {
              const cs = getComputedStyle(document.getElementById(i!)!)
              return ps.map((p) => cs.getPropertyValue(p as string))
            },
            [id, ...props],
          )
        // the kit's own elements: no ui margin, padding or floor
        expect(await st('lane', 'margin-top')).toEqual(['0px'])
        const free = /^(auto|0px)$/ // min-height: auto, which a flex item reads back as 0px: not ui's 44px or 24px
        const search = await st('kit-search', 'padding-left', 'padding-top', 'min-height')
        expect(search.slice(0, 2)).toEqual(['2px', '1px'])
        expect(search[2]).toMatch(free)
        expect((await st('kit-select', 'min-height'))[0]).toMatch(free)
        expect((await st('kit-note', 'min-height'))[0]).toMatch(free)
        const go = await st('kit-go', 'min-height', 'display')
        expect(go[0]).toMatch(free)
        expect(go[1]).toBe('inline-block')
        expect(
          await page.evaluate(
            () => getComputedStyle(document.getElementById('kit-go')!, '::after').content,
          ),
        ).toBe('none')
        // ui's own: class-less and .small fields keep their boxes, a class-less section its rhythm, a.go its 24px and chevron
        expect((await st('bare', 'margin-top'))[0]).not.toBe('0px')
        expect((await st('card-section', 'margin-top'))[0]).not.toBe('0px')
        for (const id of ['bare-input', 'bare-select'])
          expect((await st(id, 'min-height'))[0], id).toBe('44px')
        for (const id of ['small-input', 'small-select'])
          expect((await st(id, 'min-height'))[0], id).toBe(width === 380 ? '44px' : '32px')
        expect(await st('bare-input', 'padding-left')).toEqual(['12px'])
        expect((await st('bare-text', 'min-height'))[0]).not.toBe('auto')
        expect((await st('ui-go', 'min-height'))[0]).toBe('24px')
        expect(
          await page.evaluate(
            () => getComputedStyle(document.getElementById('ui-go')!, '::after').content,
          ),
        ).toContain('\u203a')
      } finally {
        await page.close()
      }
    },
    60_000,
  )
})

// D-78: every button that draws a box is one of the inventory's shapes; and a page that leaves by script ends its own
// audit, not the run.
describe('button-shape and a script redirect (D-78)', () => {
  test("ui's buttons pass; a size of its own and the default box with 16px type are warnings, naming what is off", async () => {
    const r = await audit(options([`${base}/test/fixtures/button-shapes.html`]), browser)
    const at = (w: number) =>
      [
        ...new Set(
          all(r)
            .filter((f) => f.rule === 'button-shape' && f.width === w)
            .map((f) => `${f.severity} ${f.selector} | ${f.value}`),
        ),
      ].sort()
    expect(at(1280)).toEqual([
      'warning a#bigtype | nearest the default size: type 16px (14)',
      'warning button#odd | nearest the default size: padding x 10px (20), padding y 6px (12)',
    ])
    expect(at(380).map((x) => x.split(' | ')[0])).toEqual([
      'warning a#bigtype',
      'warning button#odd',
    ])
  }, 120_000)
  test('the button inventory is the table: none of its buttons is off a shape, at either width, in either theme', async () => {
    const r = await audit(
      options([`${base}/dist/demo/buttons.html`], { budgetJs: 20 * 1024 }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'button-shape')
        .map((f) => `${f.width} ${f.selector} ${f.value}`),
    ).toEqual([])
  }, 120_000)
  test('with a session, two pages in a row that bounce to a sign-in stop the run (D-79): no sign-in started for each page left', async () => {
    const r = await audit(
      options(
        [
          `${base}/redirect/test/fixtures/sign-in.html`,
          `${base}/redirect/test/fixtures/sign-in.html`,
          `${base}/test/fixtures/alignment.html`,
        ],
        { widths: [1280], themes: ['light'], cookie: 'session=abcdefgh' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(2)
    expect(r.pages[1]!.findings.map((f) => f.value)).toContain(
      'stopped: two pages in a row bounced to a sign-in',
    )
  }, 120_000)
  test("a redirect within the product to a page that is not a sign-in (one org's chooser to its home) does not stop the run (0.56.1)", async () => {
    const r = await audit(
      options(
        [
          `${base}/redirect/test/fixtures/alignment.html`,
          `${base}/redirect/test/fixtures/layout.html`,
          `${base}/test/fixtures/alignment.html`,
        ],
        { widths: [1280], themes: ['light'], cookie: 'session=abcdefgh' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(3)
  }, 120_000)
  test('a page that leaves by script after load is a page-load error for it; the other pages are still audited', async () => {
    const r = await audit(
      options(
        [`${base}/test/fixtures/script-redirect.html`, `${base}/test/fixtures/button-shapes.html`],
        { widths: [1280], themes: ['light'] },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(2)
    expect(r.pages[0]!.findings.map((f) => [f.rule, f.value])).toContainEqual([
      'page-load',
      `left for ${base}/test/fixtures/alignment.html after load`,
    ])
    expect(r.pages[1]!.findings.some((f) => f.rule === 'button-shape')).toBe(true)
  }, 120_000)
})
