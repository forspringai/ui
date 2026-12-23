// The audit's rules on layout: alignment, gaps, wrapping, page width, cards.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { parseArgs } from '../src/audit/args.ts'
import { audit } from '../src/audit/audit.ts'
import { type BasicsFinding, pageOverflowX } from '../src/audit/basics-measures.ts'
import type { AuditResult, Finding } from '../src/audit/types.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// D-97 (cos OK, 1 Dec): a lone item in a grid's last row reads as left over; for review.
describe('grid-orphan (D-97)', () => {
  test('seven items in three columns are reported; a full row, a spanning last item, two columns, one row and a hidden grid are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/grid-orphan.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'grid-orphan')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      ['review', 'ul#orphan', '7 items in 3 columns: the last row holds one'],
    ])
  }, 60_000)
})

// D-108 (Peter, 2 Dec, a Salg app): three shapes no rule measured. Each bad case is the fault's shape, each good one the fix.
describe('UI basics (D-108)', () => {
  test('a stretched box, a crowded header action and a thin segment are reported; their fixed shapes are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ui-basics.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const by = (rule: string) =>
      all(r)
        .filter((f) => f.rule === rule)
        .map((f) => f.selector)
    expect(by('check-shape')).toEqual(['span#stretched', 'button#ring'])
    expect(by('row-action-centre')).toEqual(['button#tight-btn'])
    expect(by('control-padding')).toEqual([
      'button#thin-on',
      'button#thin-off',
      'button#tall-on',
      'button#tall-off',
    ])
    expect(by('line-clip')).toEqual(['h3#cut'])
  }, 60_000)

  test('D-157: the basics are errors by default (no flag), so CI fails on them', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ui-basics.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    const basics = all(r).filter((f) =>
      ['check-shape', 'row-action-centre', 'control-padding', 'line-clip'].includes(f.rule),
    )
    expect(basics.length).toBe(8)
    expect(new Set(basics.map((f) => f.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)
})

// D-125 (cos, a CRM kit frame: `.greet{margin:7vh 0 18px}` on an h1): spacing that changes with the window. A margin or padding in a
// viewport unit on an in-flow block, read from the style sheets and style attributes (the computed value is always px).
describe('viewport-spacing (D-125)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'viewport-spacing')

  test('the greeting, the hello block, a clamp() in a layer, a style attribute, a custom property holding vh, a vw margin under @supports and the greeting in a region frame are reported, each naming the property, its px and the declared unit; a vh hero, absolute, fixed, hidden, contents, visually hidden, the body, an overridden rule, a pseudo-element, fluid type and tokens are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/viewport-spacing.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'h1#greet',
        `margin-top is 81px at this window, declared in vh: "9vh" (rule ".greet")`,
      ],
      [
        'error',
        'div#hello',
        `margin-top is 72px at this window, declared in vh: "8vh" (rule ".hello")`,
      ],
      [
        'error',
        'p#lede',
        `padding-bottom is 27px at this window, declared in vh: "clamp(8px, 3vh, 40px)" (rule ".lede")`,
      ],
      [
        'error',
        'section#inline',
        `padding-top is 45px at this window, declared in vh: "5vh" (style attribute)`,
      ],
      [
        'error',
        'div#intro',
        `margin-top is 54px at this window, declared in vh: "var(--gap-hero)" = "6vh" (rule ".intro")`,
      ],
      [
        'error',
        'p#aside',
        `margin-inline-start is 25.6px at this window, declared in vw: "2vw" (rule ".aside-note")`,
      ],
      [
        'error',
        'iframe#region > h1#frame-greet',
        `margin-top is 28px at this window, declared in vh: "7vh" (rule ".greet")`,
      ],
    ])
    expect(f[0]!.expected).toBe('use a --space token (var(--space-4), var(--space-6) ...)')
  }, 60_000)

  test('--basics-error makes them errors', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/viewport-spacing.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(new Set(found(r).map((x) => x.severity))).toEqual(new Set(['error']))
    expect(r.ok).toBe(false)
  }, 60_000)

  test('the same greeting and hello block on --space tokens, on the page and in the frame, give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/viewport-spacing-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-119 (Peter, account /admin: "Filtrér" and "Nulstil" in one .actions row, the link's text at the top): a control and a link or words
// in one flex row share a text centre line.
describe('row-action-centre, the words of a row (D-119)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'row-action-centre')

  test("ui's .actions rows (a plain link, a ghost link, words, a form, the inline span.actions) have their words on one centre line, at 1280 and 380; only the hand-made stretched row is reported", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-action-words.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => `${x.width} ${x.selector}`)).toEqual(['1280 div#hand', '380 div#hand'])
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(/px apart/)
  }, 60_000)

  test('a bare text node beside a button counts as words: the stretched row is reported, the centred one is not, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-action-bare.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    const f = found(r)
    expect(f.map((x) => `${x.width} ${x.selector}`)).toEqual(['1280 div#bare', '380 div#bare'])
    expect(f[0]!.value).toContain('"Nothing selected"')
  }, 60_000)

  test('--basics-error makes it an error', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/row-action-words.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).map((x) => x.severity)).toEqual(['error'])
  }, 60_000)

  test("ui's own demo pages have no row-action-centre finding, at 380 and 1280, light and dark", async () => {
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
    expect(found(r).map((f) => `${f.selector} @${f.width} ${f.theme}: ${f.value}`)).toEqual([])
  }, 240_000)
})

// D-119: .cards, a handful of cards that each lead somewhere (lead-forspring's account Overblik).
describe('.cards (D-119)', () => {
  const geometry = async (width: number) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    try {
      await page.goto(`${base}/test/fixtures/cards.html`)
      return await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#grid > .card')].map((c) =>
          c.getBoundingClientRect(),
        )
        const perRow = new Set(cards.map((r) => Math.round(r.top))).size
        return {
          rows: perRow,
          firstRow: cards.filter((r) => Math.abs(r.top - cards[0]!.top) < 1).length,
          widest: Math.max(...cards.map((r) => r.width)),
          narrowest: Math.min(...cards.map((r) => r.width)),
          secondMarginTop: getComputedStyle(document.querySelectorAll('#grid > .card')[1]!)
            .marginTop,
          gap: getComputedStyle(document.querySelector('#grid')!).columnGap,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }
      })
    } finally {
      await page.close()
    }
  }

  test('at 1280 the five cards sit three or more to a row; at 380 they are one column, with no sideways scroll and no margin on the second card', async () => {
    const wide = await geometry(1280)
    expect(wide.firstRow).toBeGreaterThanOrEqual(3)
    expect(wide.secondMarginTop).toBe('0px')
    expect(wide.gap).toBe('24px')
    const narrow = await geometry(380)
    expect(narrow.firstRow).toBe(1)
    expect(narrow.rows).toBe(5)
    expect(narrow.scrollW).toBeLessThanOrEqual(narrow.innerW)
    expect(narrow.secondMarginTop).toBe('0px')
  }, 60_000)

  test('ui-audit on the cards page: no error; grid-orphan advises on a last row of one at 1280 (five cards, four columns)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/cards.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(all(r).filter((f) => f.severity === 'error')).toEqual([])
    // grid-orphan advises (review, not an error) on five cards in four columns at 1280: the last row holds one. That is the
    // rule doing its job on a count of five; a page with a fifth card chooses a count that fits, or accepts the advice (D-119).
    expect(
      all(r)
        .filter((f) => f.rule === 'grid-orphan')
        .map((f) => `${f.width} ${f.theme}: ${f.value}`),
    ).toEqual([
      '1280 light: 5 items in 4 columns: the last row holds one',
      '1280 dark: 5 items in 4 columns: the last row holds one',
    ])
  }, 120_000)
})

// D-66: the vendored alignment measurer. Only a shared edge or a single-line shared baseline 2 px or
// more off fails the run; text inside a control is not measured against a wordmark; the red-line
// report holds a 2x crop of each finding.
describe('alignment red-lines (D-66)', () => {
  let r: AuditResult
  let dir: string
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ui-redlines-'))
    r = await audit(
      options([`${base}/test/fixtures/alignment.html`], {
        widths: [1280],
        themes: ['light'],
        redlines: dir,
      }),
      browser,
    )
  }, 60_000)
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  test('without --redlines a run carries only the errors', async () => {
    const plain = await audit(
      options([`${base}/test/fixtures/alignment.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(
      all(plain)
        .filter((f) => f.rule.startsWith('alignment-'))
        .every((f) => f.severity === 'error'),
    ).toBe(true)
  }, 60_000)
  test("a chart's axis labels that end on one line are not a missed edge; labels that start 3 px apart are (D-292)", () => {
    const named = all(r)
      .filter((f) => f.rule === 'alignment-shared-edge')
      .map((f) => f.selector)
    expect(named.filter((s) => s.includes('svg-end'))).toEqual([])
    expect(named.filter((s) => s.includes('svg-start'))).toHaveLength(1)
  })

  const of = (sev: string) =>
    all(r)
      .filter((f) => !f.selector.includes('svg-start'))
      .filter((f) => f.rule.startsWith('alignment-') && f.severity === sev)
      .map((f) => `${f.rule} ${f.selector}`)
      .sort()

  test('a 3 px edge and a 4 px baseline between plain texts fail the run', () => {
    expect(of('error').filter((s) => !s.includes('details#menu'))).toEqual([
      'alignment-shared-baseline div#baseline "Wordmarksub"',
      'alignment-shared-edge div#edge > p "Off by three"',
      'alignment-symbol-line div#symbol-off.row > span.signal-mark',
    ])
    expect(
      all(r).some((f) => f.rule === 'alignment-symbol-line' && f.selector.includes('symbol-ok')),
    ).toBe(false)
    expect(r.ok).toBe(false)
  })

  test("a 1 px edge is for a person to look at; a wordmark beside a control's label, and a row on one baseline, are not reported (D-66)", () => {
    expect(of('review')).toEqual(
      expect.arrayContaining(['alignment-shared-edge div#edge-small > p "Off by one"']),
    )
    // Peter, 2026-11-30: the bar's wordmark stays centred in the bar, beside its switchers' labels centred in their boxes.
    expect(
      all(r).some(
        (f) =>
          f.rule === 'alignment-shared-baseline' && f.selector.startsWith('div#baseline-control'),
      ),
    ).toBe(false)
    // The same KEEP with an app's plain page links in the bar (D-46, AppSpring): the bar's wordmark is not held to them.
    expect(
      all(r).some(
        (f) => f.rule === 'alignment-shared-baseline' && f.selector.includes('baseline-bar'),
      ),
    ).toBe(false)
    expect(
      all(r).some(
        (f) => f.rule === 'alignment-shared-baseline' && f.selector.startsWith('div#baseline-ok'),
      ),
    ).toBe(false)
  })

  // D-74: what a sighted reader sees is what is measured.
  test("a label only a screen reader reads is not ink, and a divider's section is not a box", () => {
    expect(
      all(r).some((f) => f.rule.startsWith('alignment-') && f.selector.includes('sr-close')),
    ).toBe(false)
    expect(
      all(r).some((f) => f.rule.startsWith('alignment-') && f.selector.includes('p#foot')),
    ).toBe(false)
    expect(of('review')).toContain('alignment-ink-centre div.row > span#ink-off "Badge"')
  })

  test('a fault in a closed menu is measured, once, with the menu open, and its crop shows it', async () => {
    expect(of('error').filter((s) => s.includes('details#menu'))).toEqual([
      'alignment-shared-edge details#menu > div.card > p "Off by three"',
    ])
    const html = readFileSync(join(dir, 'index.html'), 'utf8')
    const name = /details#menu[^<]*<\/code><br>[^<]*<\/figcaption><img src="(\d+\.png)"/.exec(
      html.replace(/&gt;/g, '>').replace(/&quot;/g, '"'),
    )![1]!
    // The crop shows the menu's words, not a blank: dark text pixels on it.
    const page = await browser.newPage()
    const dark = await page.evaluate(
      async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        const c = document.createElement('canvas')
        ;[c.width, c.height] = [img.width, img.height]
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data
        let n = 0
        for (let i = 0; i < d.length; i += 4)
          if (d[i]! < 80 && d[i + 1]! < 80 && d[i + 2]! < 80) n++
        return n
      },
      `data:image/png;base64,${readFileSync(join(dir, name)).toString('base64')}`,
    )
    await page.close()
    expect(dark).toBeGreaterThan(200)
  })

  test('the red-line report: a page naming each finding and a 2x crop beside it', () => {
    const html = readFileSync(join(dir, 'index.html'), 'utf8')
    expect(html).toContain('<title>ui-audit report</title>')
    // D-157: the headline over every finding, and the list of every finding, alignment or not
    expect(html).toMatch(
      /<p class="headline">errors \d+, warnings \d+, for review \d+, waived 0<\/p>/,
    )
    expect(html).toContain('<h2 id="findings">Every finding</h2>')
    expect(html).toContain('raphaelsalaja/skill aa9f452')
    expect(html).toContain('Fails the run')
    const png = readFileSync(join(dir, '1.png'))
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    // 2x: the crop's pixel width is twice the width the page shows it at.
    const shown = Number(/<img src="1\.png"[^>]* width="(\d+)"/.exec(html)![1])
    expect(png.readUInt32BE(16)).toBe(shown * 2)
    // D-79: the page as audited, light, at each width: the picture for a finding with no crop of its own.
    expect(html).toContain('The pages as audited')
    const jpeg = readFileSync(join(dir, 'page-1.jpg'))
    expect([jpeg[0], jpeg[1]]).toEqual([0xff, 0xd8])
  })
})

// D-126: ui's list() rows (account's audit, 4 Dec). A name over its meta line, centred beside the action, has no first
// baseline in common with it; a link that wraps onto a flex line of its own is not in one row with the name. Neither is a
// finding, not even for review. Two single-line plain texts of two sizes, top-aligned, stay an error.
describe("shared baseline on ui's list rows (D-126)", () => {
  let r: AuditResult
  let dir: string
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ui-list-baseline-'))
    // --redlines keeps the review findings too: the account runs with it.
    r = await audit(
      options([`${base}/test/fixtures/list-baseline.html`], {
        widths: [1280, 380],
        themes: ['light'],
        redlines: dir,
      }),
      browser,
    )
  }, 90_000)
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  const baseline = () =>
    all(r)
      .filter((f) => f.rule === 'alignment-shared-baseline')
      .map((f) => `${f.width} ${f.severity} ${/[a-z]+#[\w-]+/.exec(f.selector)?.[0]}`)

  test("the fixture is the case: at 1280 every row is one flex line; at 380 the two-line rows keep their action beside a taller block, and #wrap-action's link wraps onto a line of its own", async () => {
    const lines = async (width: number) => {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      try {
        await page.goto(`${base}/test/fixtures/list-baseline.html`)
        await page.evaluate(() => document.fonts.ready)
        return await page.evaluate(() =>
          Object.fromEntries(
            [...document.querySelectorAll('ul.list > li')].map((li) => {
              const [a, b] = [...li.children].map((k) => k.getBoundingClientRect())
              return [li.parentElement!.id, b!.top >= a!.bottom ? 'wrapped' : 'one line']
            }),
          ),
        )
      } finally {
        await page.close()
      }
    }
    const rows = ['tagged', 'terms', 'session', 'plain-action', 'wrap-action', 'one-line']
    expect(await lines(1280)).toEqual(Object.fromEntries(rows.map((id) => [id, 'one line'])))
    expect(await lines(380)).toEqual(
      Object.fromEntries(rows.map((id) => [id, id === 'wrap-action' ? 'wrapped' : 'one line'])),
    )
  }, 60_000)

  test("a name over its meta line beside the action (a form's button, a plain link), a link wrapped onto its own line, and a one-line row: no finding", () => {
    expect(baseline().filter((s) => s.includes('ul'))).toEqual([])
  })

  test('two single-line plain texts of two sizes, top-aligned, stay an error at both widths', () => {
    expect(baseline()).toEqual(['1280 error div#misaligned', '380 error div#misaligned'])
  })
})

// A marketing page on text.marketing (D-22): on scale only when the run asks for that ladder (D-29).
describe('the layout rules in a browser (D-41, D-42)', () => {
  let found: Finding[]
  beforeAll(async () => {
    const r = await audit(
      options([`${base}/test/fixtures/layout.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    found = all(r).filter((f) =>
      [
        'control-gap',
        'control-text-centre',
        'stack-rhythm',
        'popover-anchor',
        'surface-distinct',
        'off-scale',
        'clip',
        'menu-row-inset',
      ].includes(f.rule),
    )
  }, 60_000)
  const of = (rule: string) => found.filter((f) => f.rule === rule).map((f) => f.selector)

  test("D-41's taste rules are warnings; D-42's basics (centred labels, the space scale, nothing cut) are errors", () => {
    const by = (rules: string[]) => found.filter((f) => rules.includes(f.rule))
    expect(
      by(['control-gap', 'stack-rhythm', 'popover-anchor', 'surface-distinct']).every(
        (f) => f.severity === 'warning',
      ),
    ).toBe(true)
    expect(by(['control-text-centre', 'off-scale', 'clip']).length).toBeGreaterThan(0)
    expect(
      by(['control-text-centre', 'off-scale', 'clip']).every((f) => f.severity === 'error'),
    ).toBe(true)
  })

  test("off-scale: 36px between two siblings; a browser's own heading margin (18.7px) in a section; not space shared out", () => {
    expect(of('off-scale').sort()).toEqual([
      'div#offscale',
      'section#divided',
      'section#painted',
      'section#plain',
    ])
  })

  test('clip: cut across and down, out of a painted box, past the window, a scroller with more below and no cue; not an ellipsis, a line clamp, a scroller with a local shadow or one sideways', () => {
    expect(
      found
        .filter((f) => f.rule === 'clip')
        .map((f) => [f.selector, f.value])
        .sort(),
    ).toEqual([
      [
        'div#cut',
        expect.stringMatching(/^"A label far too long for its box" cut by [\d.]+px at the end$/),
      ],
      ['div#cutdown', expect.stringMatching(/cut by [\d.]+px at the bottom$/)],
      ['div#scrolly', expect.stringMatching(/^[\d.]+px more below, and nothing shows it$/)],
      ['div#wide', expect.stringMatching(/^1\d\d(\.\d)?px past the window's end$/)],
      [
        'span#spill',
        expect.stringMatching(/^"Overflowing chip" out of its box by [\d.]+px at the end$/),
      ],
    ])
  })

  test('control-gap: Save on Remove in different containers', () => {
    expect(of('control-gap')).toEqual(['button#save | button#remove'])
  })

  test('control-text-centre: a label at the top of its box; an icon with a hidden label is measured by its glyph; descenders do not count', () => {
    expect(of('control-text-centre')).toEqual(['a#offcentre'])
  })

  test('stack-rhythm: the odd gap of three', () => {
    expect(
      found.filter((f) => f.rule === 'stack-rhythm').map((f) => [f.selector, f.value]),
    ).toEqual([['div#stack', '12px between div#stack > p and div#stack > p']])
  })

  test('surface-distinct: (1) the nearest painted ground, (2) four sides or nothing, (3) a pane paints, (4) nested cards skipped; a plain section is no region', () => {
    expect(of('surface-distinct').sort()).toEqual([
      'aside#divider',
      'div#clear',
      'div#flat',
      'section#painted',
    ])
  })

  test('popover-anchor: the probe opens each menu, a script-driven one found by aria-controls, and reports a popover with no trigger', () => {
    expect(
      found
        .filter((f) => f.rule === 'popover-anchor')
        .map((f) => [f.selector, f.value.split(';')[0]])
        .sort(),
    ).toEqual([
      [
        'details#far > div (trigger details#far > summary)',
        expect.stringMatching(/^\d+(\.\d)?px below its trigger$/),
      ],
      [
        'div#menu2 (trigger button#ctrl)',
        expect.stringMatching(/px (below|above) its trigger|outside its trigger's inline span/),
      ],
      ['div#orphan', 'no trigger found'],
    ])
  })

  test('menu-row-inset (D-76): in an open menu, a button 4px further in than the rows fails; one inset, or a content disclosure, passes', () => {
    expect(
      found
        .filter((f) => f.rule === 'menu-row-inset')
        .map((f) => [f.selector, f.severity, f.value]),
    ).toEqual([
      [
        'div > form > button (in details#inset-bad > div)',
        'error',
        "inset 8px at the start and 8px at the end; the menu's other rows 4px and 4px",
      ],
    ])
  })

  test("composites: a clear button in an input's box, an icon button in a combobox's wrapper, a framed segmented group", () => {
    expect(
      found.filter(
        (f) => f.rule === 'control-gap' && /#(q|clearq|combo|comboopen)\b|#seg/.test(f.selector),
      ),
    ).toEqual([])
  })
})

// D-158: cards are flat (README: 1 px border, no drop shadow, no gradient; shadow only on what floats).
describe('card-flat (D-158)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'card-flat')

  test('a card with a drop shadow, one with a gradient, an inset 1px edge and an unfocused ring are reported, each naming its numbers and the token', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/card-flat-red.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((x) => [x.selector, x.value])).toEqual([
      [
        'section#shadow',
        'card "Pris" has box-shadow 0 8px 24px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)',
      ],
      [
        'section#gradient',
        'card "Plus" has a linear-gradient background; cards are flat (1 px --border, one plain fill): a gradient is not used on a card',
      ],
      [
        'section#inset',
        'card "Kant" has box-shadow inset 0 0 0 1px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)',
      ],
      [
        'section#ring',
        'card "Ring" has box-shadow 0 0 0 2px; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)',
      ],
    ])
  }, 60_000)

  test('the same cards flat, a popover with the overlay shadow and the table wrap with its scroll cue give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/card-flat-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-179: an image is drawn at its own proportions (within 2 percent) unless object-fit is cover, contain or scale-down.
describe('stretched-image (D-179)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'stretched-image')

  test('a raster doll at 200 x 100, a squeezed logo and a stretched content svg are errors naming both ratios', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/stretched-image-red.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'img#doll',
        'image img#doll is drawn 200 x 100 px (ratio 2) but its natural size is 100 x 100 (ratio 1): it is stretched by 100 percent',
      ],
      [
        'error',
        'img#logo',
        'image img#logo is drawn 80 x 40 px (ratio 2) but its natural size is 160 x 40 (ratio 4): it is stretched by 50 percent',
      ],
      [
        'error',
        'svg#mark',
        'image svg#mark is drawn 120 x 60 px (ratio 2) but its natural size is 100 x 100 (ratio 1): it is stretched by 100 percent',
      ],
    ])
  }, 60_000)

  test('the same images at their own proportions, within 2 percent, or with object-fit cover, contain or scale-down, an svg file with a viewBox off-ratio and an aria-hidden svg none divider give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/stretched-image-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// one-sided-border (D-144): no accent bar. A box with a border on one side only, 2 px or wider in any colour or coloured at any width, is
// an error on a platform-drawn part and a warning on an author's element.
describe('one-sided-border (D-144)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'one-sided-border')
  const red = () => `${base}/test/fixtures/one-sided-border.html`
  const green = () => `${base}/test/fixtures/one-sided-border-green.html`

  test('an amber left bar, a grey 4px quote bar, a 3px primary top bar a coloured 1px line, and a 1px neutral inline-start line on a padded quote (with or without a fill) are errors on author boxes (D-157); the kit notice turned into a bar is an error marked platform', async () => {
    const r = await audit(options([red()], { widths: [1280], themes: ['light'] }), browser)
    expect(
      Object.fromEntries(found(r).map((f) => [f.selector.split(' > ').pop()!, f.severity])),
    ).toEqual({
      'div#amber': 'error',
      'blockquote#quote': 'error',
      'div#top': 'error',
      'div#thin': 'error',
      'p#qline': 'error',
      'div#qbox': 'error',
      'div#bar-notice': 'error',
    })
    expect(found(r).find((f) => f.selector.endsWith('#bar-notice'))!.platform).toBe(true)
  }, 60_000)

  test("--basics-error changes nothing: the author's bars are errors", async () => {
    const r = await audit(
      options([red()], { widths: [1280], themes: ['light'], basicsError: true }),
      browser,
    )
    expect(found(r).length).toBe(7)
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test("a 1px neutral divider, the bar's product-word divider, list and footer rules, a tab underline, a bordered card, table rules and the kit's notices (every tone) give nothing, light and dark", async () => {
    const r = await audit(
      options([green()], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test("the kit's notices draw a full border and a background in every tone, never a bar", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    await page.goto(green())
    const m = await page.evaluate(() =>
      ['n-info', 'n-success', 'n-warning', 'n-error'].map((id) => {
        const st = getComputedStyle(document.getElementById(id)!)
        const w = [
          st.borderTopWidth,
          st.borderRightWidth,
          st.borderBottomWidth,
          st.borderLeftWidth,
        ].map(parseFloat)
        return {
          id,
          sides: w.filter((x) => x >= 1).length,
          bg: st.backgroundColor !== 'rgba(0, 0, 0, 0)',
        }
      }),
    )
    await page.close()
    expect(m).toEqual(
      ['n-info', 'n-success', 'n-warning', 'n-error'].map((id) => ({ id, sides: 4, bg: true })),
    )
  }, 60_000)

  test("ui's own demo and button inventory have no one-sided-border finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)
})

// block-gap (D-159): the drawn gap between consecutive blocks is a rhythm token, and one container keeps one token. A warning
// (the one basics rule that is not an error), until the count per product is known.
describe('block-gap (D-159)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'block-gap')
  const fixture = (name: string) => `${base}/test/fixtures/${name}.html`

  test('two cards 36 px apart and a section with 16 here and 24 there are warnings that name the gap and the tokens', async () => {
    const r = await audit(
      options([fixture('block-gap-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((f) => [f.severity, f.selector.split(' > ').pop()])).toEqual([
      ['warning', 'div#priser'],
      ['warning', 'section#mixed'],
    ])
    expect(found(r)[0]!.value).toBe(
      'gap between "Introduktion" and "Priser" is 36 px; the rhythm is 16, 24 or 48 (--rhythm-stack, --rhythm-flow, --rhythm-section)',
    )
    expect(found(r)[1]!.value).toContain('16 px between')
    expect(found(r)[1]!.value).toContain('24 px between')
  }, 60_000)

  test('--basics-error leaves it a warning (D-159)', async () => {
    const r = await audit(
      options([fixture('block-gap-red')], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(found(r).length).toBe(2)
    expect(new Set(found(r).map((f) => f.severity))).toEqual(new Set(['warning']))
  }, 60_000)

  test('the same cards on 24 and 16, the gap after a heading, wrapped blocks and an hr row give nothing at 1280 and 380', async () => {
    const r = await audit(
      options([fixture('block-gap-green')], { widths: [1280, 380], themes: ['light'] }),
      browser,
    )
    expect(found(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('section padding is read only under --marketing: 80 and 20 px are findings, 64 wide and 40 on a phone are not', async () => {
    const plain = await audit(
      options([fixture('block-gap-marketing-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(found(plain)).toEqual([])
    const red = await audit(
      options([fixture('block-gap-marketing-red')], {
        widths: [1280],
        themes: ['light'],
        marketing: true,
      }),
      browser,
    )
    expect(found(red).map((f) => f.value.replace(/^.*? has /, ''))).toEqual([
      '80 px of padding above; a marketing section has 64 px on a wide window and 40 px on a phone',
      '20 px of padding below; a marketing section has 64 px on a wide window and 40 px on a phone',
    ])
    const green = await audit(
      options([fixture('block-gap-marketing-green')], {
        widths: [1280, 380],
        themes: ['light'],
        marketing: true,
      }),
      browser,
    )
    expect(found(green)).toEqual([])
  }, 60_000)
})

// text-wrap (D-162): where a line breaks depends on the window, so the kit sets text-wrap and the audit reads the computed value:
// headings balance, running text pretty (or balance). Always an error, one finding per selector path.
describe('text-wrap (D-162)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280, 380], themes: ['light' as const] }

  test('a heading and a paragraph with nothing set, and a heading that says wrap, are errors naming the element and its value', async () => {
    const r = await audit(options([fx('text-wrap')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'text-wrap')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect([...new Set(f.map((x) => x.selector.split(' > ').pop()))].sort()).toEqual([
      'h1#plain-heading',
      'h2#forced-heading',
      'p#plain-text',
    ])
    // one finding per selector path and width, not per element class
    expect(f.filter((x) => x.width === 1280)).toHaveLength(3)
    const h = f.find((x) => x.selector.endsWith('h1#plain-heading'))!
    expect(h.value).toMatch(/^a heading <h1> has text-wrap "wrap"/)
    expect(h.expected).toBe('set text-wrap: balance (headings)')
    const p = f.find((x) => x.selector.endsWith('p#plain-text'))!
    expect(p.value).toMatch(/^running text <p> has text-wrap "wrap"/)
    expect(p.expected).toMatch(/^set text-wrap: pretty \(running text\)/)
  }, 60_000)

  test('a short heading, a one-word paragraph, code in a pre and a region kit are left out', async () => {
    const r = await audit(options([fx('text-wrap')], desk), browser)
    const ids = of(r, 'text-wrap').map((x) => x.selector)
    for (const left of ['short-heading', 'one-word', 'kit-heading', 'pre'])
      expect(ids.filter((s) => s.includes(left))).toEqual([])
  }, 60_000)

  test('the same page with balance on the headings and pretty (or balance) on the text has no finding', async () => {
    const r = await audit(
      options([fx('text-wrap-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'text-wrap')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no text-wrap finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'text-wrap').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// edge-align and row-align (D-249, tick 1bv): one block off the left edge of the blocks around it, and one item off its row. Errors.
describe('edge-align and row-align (D-249)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('a paragraph indented 37 px among three, and an item 9 px and one 8 px off their rows, are errors naming the odd one', async () => {
    const r = await audit(options([fx('lone-offset-red')], desk), browser)
    expect(r.ok).toBe(false)
    const edge = of(r, 'edge-align')
    expect(edge.map((x) => x.selector.split(' > ').pop())).toEqual(['p#indented'])
    expect(edge[0]!.value).toMatch(/starts 37 px right of the 2 blocks around it/)
    const row = of(r, 'row-align')
    expect(row.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(['div#lower', 'p#late'])
    expect(new Set([...edge, ...row].map((x) => x.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test('the same page with nothing off has no finding, light and dark, 1280 and 380', async () => {
    const r = await audit(
      options([fx('lone-offset-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect([...of(r, 'edge-align'), ...of(r, 'row-align')]).toEqual([])
  }, 60_000)

  test('a list indent, a nested list, a quote, a pre, a centred block, a cards grid, baseline and centre rows and an item with its own align-self are not read', async () => {
    const r = await audit(
      options([fx('lone-offset-negatives')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(
      [...of(r, 'edge-align'), ...of(r, 'row-align')].map(
        (f) => `${f.width} ${f.selector}: ${f.value}`,
      ),
    ).toEqual([])
  }, 60_000)
})

// width-mismatch (D-294): the blocks of one page column end at one edge, and the column ends where the bar ends. Always an error.
describe('width-mismatch (D-294)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'width-mismatch')

  test('a line, a form card and a lone card that end before the table, cards as wide as their words, and a column that ends before the bar are errors with the px', async () => {
    const r = await audit(
      options([fx('width-mismatch-red')], { widths: [1280], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = of(r)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector)).toEqual([
      'p#step',
      'form#invite',
      'div#products > div.card',
      'div#shops > div.card',
      'main#main',
    ])
    expect(f[0]?.value).toBe(
      '<p> p#step ends 272 px before <div> div#people, in one column (448 and 720 px wide)',
    )
    expect(f[3]?.value).toMatch(/^the 3 cards of div#shops are \d+(\.\d)? to \d+(\.\d)? px wide$/)
    expect(f[4]?.value).toBe(
      "the page's column (main#main) ends 160 px before the bar above it (920 and 1080 px)",
    )
  }, 60_000)

  test("the kit's own menu page has one edge: a card alone, three cards, a list, a divider, two form cards, a notice and the bar", async () => {
    const r = await audit(
      options([fx('width-mismatch-green')], {
        widths: [380, 1280, 1920, 2560],
        themes: ['light' as const],
      }),
      browser,
    )
    expect(of(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('reading text, chips, an open form, a figure, two columns, a centred card, an inset answer, lanes, bands and a narrow page are not findings', async () => {
    const r = await audit(
      options(
        [fx('width-mismatch-negatives'), fx('width-mismatch-narrow'), fx('width-mismatch-bands')],
        {
          widths: [380, 1280, 1920],
          themes: ['light' as const],
        },
      ),
      browser,
    )
    expect(of(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('the edges of the kit page, measured: every block and the bar end at one x, and the fields of a form card keep 480', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    try {
      await page.goto(fx('width-mismatch-green'))
      const ends = await page.evaluate(() => {
        const end = (s: string) =>
          Math.round(document.querySelector(s)?.getBoundingClientRect().right ?? -1)
        return {
          blocks: [
            'main',
            '#one > .card',
            '#three > .card:nth-child(2)',
            '#people',
            '#line',
            '#invite',
            '#language',
            '#hours',
            '.bar-inner > :last-child',
          ].map(end),
          fields: ['#a', '#b'].map((s) =>
            Math.round(document.querySelector(s)?.getBoundingClientRect().width ?? -1),
          ),
          text: Math.round(document.querySelector('.lede')?.getBoundingClientRect().width ?? -1),
        }
      })
      expect(ends).toEqual({ blocks: Array(9).fill(1260), fields: [480, 480], text: 448 })
    } finally {
      await ctx.close()
    }
  }, 60_000)
})

// empty-width and page-overflow-x (D-259): rows use the window at 1920 and above, and a page never scrolls sideways at a phone width. Always errors.
describe('empty-width and page-overflow-x (D-259)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const wide = (r: AuditResult) => all(r).filter((f) => f.rule === 'empty-width')
  const over = (r: AuditResult) => all(r).filter((f) => f.rule === 'page-overflow-x')

  test('empty-width: a table and a list of rows in a column under 760 px are errors at 1920 and 2560, naming the block and its width', async () => {
    const r = await audit(
      options([fx('empty-width-red')], { widths: [1920, 2560], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = wide(r)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    // one finding per column and width: the table names the list as one more block in its column
    expect(f.map((x) => x.width).sort()).toEqual([1920, 2560])
    for (const x of f) {
      expect(x.selector).toBe('div#rules')
      expect(x.value).toMatch(
        /^table div#rules is \d+(\.\d)? px wide in a (1920|2560) px window, \d+(\.\d)? percent/,
      )
      expect(x.value).toMatch(/1 more block in the same column/)
    }
  }, 60_000)

  test('empty-width: the same rows at 1280 and 380 are not read (the rule needs a window of 1920 px or wider)', async () => {
    const r = await audit(
      options([fx('empty-width-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(wide(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('empty-width: full-width rows, reading text at its measure, a column with a box beside it and a short form are not findings, light and dark', async () => {
    const r = await audit(
      options([fx('empty-width-green')], { widths: [1920, 2560], themes: ['light', 'dark'] }),
      browser,
    )
    expect(wide(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('--widths takes a list of windows and refuses a bad one; the default stays 1280 and 380', () => {
    const ok = parseArgs(['http://127.0.0.1:1/', '--widths', '1920,2560'], ['forspring'])
    expect('opts' in ok && ok.opts.widths).toEqual([1920, 2560])
    const none = parseArgs(['http://127.0.0.1:1/'], ['forspring'])
    expect('opts' in none && none.opts.widths).toEqual([1280, 380])
    for (const bad of ['1920,', '100', 'wide', '1920,1920', '1,2,3,4,5,6,7'])
      expect(parseArgs(['http://127.0.0.1:1/', '--widths', bad], ['forspring'])).toMatchObject({
        refusal: { reason: 'invalid_widths' },
      })
  })

  test('page-overflow-x: a table with no frame and a long address in a heading make the page wider than 390 px; the widest element is named', async () => {
    const r = await audit(
      options([fx('page-overflow-x-red')], { widths: [390], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = over(r)
    expect(f).toHaveLength(1)
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.selector.split(' > ').pop()).toMatch(/^(table#wide|h1#who)$/)
    expect(f[0]!.value).toMatch(
      /^the page is \d+(\.\d)? px wide in a 390 px window \(it scrolls sideways by \d+(\.\d)? px\); the widest element is /,
    )
  }, 60_000)

  test('page-overflow-x: the table alone names the table, and the heading alone names the heading (a text line counts)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    try {
      await page.goto(fx('page-overflow-x-red'))
      const run = async () =>
        (await page.evaluate(pageOverflowX as () => BasicsFinding[])).map((f) => f.selector)
      await page.evaluate(() => document.getElementById('who')!.remove())
      expect(await run()).toEqual(['table#wide'])
      await page.goto(fx('page-overflow-x-red'))
      await page.evaluate(() => document.getElementById('wide')!.remove())
      expect(await run()).toEqual(['h1#who'])
    } finally {
      await ctx.close()
    }
  }, 60_000)

  test('page-overflow-x: a visually hidden label in a far cell of a table in a frame that is not positioned widens the page, and is named', async () => {
    const r = await audit(
      options([fx('page-overflow-x-label-red')], { widths: [390], themes: ['light' as const] }),
      browser,
    )
    expect(over(r).map((f) => f.selector.split(' > ').pop())).toEqual(['span#label'])
  }, 60_000)

  test('page-overflow-x: a pseudo-element that makes the page wider is named, at a phone width and at 1280, light and dark (D-292)', async () => {
    const r = await audit(
      options([fx('page-overflow-x-pseudo-red')], { widths: [390, 1280] }),
      browser,
    )
    const f = over(r)
    expect(f.map((x) => `${x.width} ${x.theme} ${x.severity} ${x.selector}`).sort()).toEqual([
      '1280 dark error p#ribbon::after',
      '1280 light error p#ribbon::after',
      '390 dark error p#ribbon::after',
      '390 light error p#ribbon::after',
    ])
    expect(f[0]!.value).toMatch(
      /^the page is \d+(\.\d)? px wide in a \d+ px window \(it scrolls sideways by 2\d\d(\.\d)? px\); what ends there is the ::after of p#ribbon, at /,
    )
    const green = await audit(
      options([fx('page-overflow-x-pseudo-green')], { widths: [390, 1280] }),
      browser,
    )
    expect(over(green).map((x) => `${x.width} ${x.value}`)).toEqual([])
  }, 60_000)

  test('page-overflow-x: a pseudo-element in the flow and a turned one are findings too; when nothing explains the width the page is (D-292)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    const run = async (css: string) => {
      await page.goto(fx('page-overflow-x-green'))
      await page.addStyleTag({ content: `/* the case */ ${css}` })
      const f = await page.evaluate(pageOverflowX as () => BasicsFinding[])
      return f.map((x) => x.selector)
    }
    try {
      expect(await run('')).toEqual([])
      expect(
        await run(
          '#who::before { content: ""; display: block; inline-size: 700px; block-size: 2px }',
        ),
      ).toEqual(['h1#who::before'])
      // turned, its edge cannot be read from its used width
      expect(
        await run(
          '#who { position: relative } #who::after { content: ""; position: absolute; inset: 0; inline-size: 300px; rotate: 20deg; scale: 3 }',
        ),
      ).toEqual(['html'])
      // a page that hides what is past its side does not scroll
      expect(
        await run(
          'html { overflow-x: clip } #who { position: relative } #who::after { content: ""; position: absolute; inline-size: 900px; block-size: 2px }',
        ),
      ).toEqual([])
    } finally {
      await ctx.close()
    }
  }, 60_000)

  test('empty-width: three columns side by side in a 900 px frame are read as one row of blocks, named once', async () => {
    const r = await audit(
      options([fx('empty-width-row-red')], { widths: [1920], themes: ['light' as const] }),
      browser,
    )
    const f = wide(r)
    expect(f).toHaveLength(1)
    expect(f[0]!.selector).toBe('div#board')
    expect(f[0]!.value).toMatch(/^list of rows div#board is \d+(\.\d)? px wide in a 1920 px window/)
  }, 60_000)

  test('page-overflow-x: wide content inside a box that scrolls or clips by itself, and a heading that wraps, are whole at 390 and 380, light and dark; and the same red page fits a window of 1280', async () => {
    const r = await audit(
      options([fx('page-overflow-x-green')], { widths: [390, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(over(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
    const red = await audit(
      options([fx('page-overflow-x-red')], { widths: [1280], themes: ['light' as const] }),
      browser,
    )
    expect(over(red)).toEqual([])
  }, 60_000)
})

// content-width (D-168): at 1280 a direct child block of main has at most about 1200 px of content plus its own padding; a full-bleed
// band whose content is held to 1200 is fine. A site-profile rule (--profile site): it is not run by default. Always an error. Nothing counts at 380.
describe('content-width (D-168)', () => {
  const site = { profile: 'site' as const }
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)

  test('a full-width block and a bare band are errors naming the block and its width; the padded block, the held band and the fixed bar are not; side margins do not shrink a child', async () => {
    const r = await audit(
      options([fx('content-width')], { widths: [1280, 380], themes: ['light'], ...site }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = of(r, 'content-width')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.every((x) => x.width === 1280)).toBe(true)
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'section#bare-band',
      'section#margin-band',
      'section#wide-block',
    ])
    const w = f.find((x) => x.selector.endsWith('section#wide-block'))!
    expect(w.value).toMatch(/^block "Vinterpriser" is 1280px wide; content stops at about 1200px/)
  }, 60_000)

  test('in the default (app) profile the red page has no content-width finding: a product with a full-width main is fine', async () => {
    const r = await audit(
      options([fx('content-width')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r, 'content-width')).toEqual([])
  }, 60_000)

  test('the same page with every block held to 1200 px, and a band with no ground holding a 1200 px container, has no finding, in both themes', async () => {
    const r = await audit(
      options([fx('content-width-green')], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
        ...site,
      }),
      browser,
    )
    expect(of(r, 'content-width')).toEqual([])
  }, 60_000)
})

// D-213: the kit's own rhythm faults the calibration found stay fixed
describe('kit rhythm (D-213)', () => {
  test('the account_unavailable refusal pages have no stack-rhythm finding on the card, and buttons.html no form-rhythm finding', async () => {
    const one = { widths: [1280], themes: ['light' as const] }
    const refused = await audit(
      options(
        ['en', 'da'].map((l) => `${base}/dist/demo/pages/refused-account_unavailable.${l}.html`),
        { ...one, product: 'dataspring' },
      ),
      browser,
    )
    expect(
      all(refused).filter((f) => f.rule === 'stack-rhythm' && f.selector.includes('std-page')),
    ).toEqual([])
    const buttons = await audit(options([`${base}/dist/demo/buttons.html`], one), browser)
    expect(all(buttons).filter((f) => f.rule === 'form-rhythm')).toEqual([])
    // the theme-preview page at 1280 and 380: D-215 (merged before this in kit train 4) skips the gap between wrapped
    // flex lines, so the page has no form-rhythm finding at all (D-213's merge note)
    const preview = await audit(
      options([`${base}/dist/demo/theme-preview.html`], { ...one, widths: [1280, 380] }),
      browser,
    )
    expect(all(preview).filter((f) => f.rule === 'form-rhythm')).toEqual([])
  }, 120_000)
})

// row-overlap (D-275): the drawn text of one child covers a sibling in a row. Always an error.
describe('row-overlap (D-275)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const over = (r: AuditResult) => all(r).filter((f) => f.rule === 'row-overlap')

  test('a long address and a long URL drawn past a fixed text box over the button beside them are errors at 1280 and 380', async () => {
    const r = await audit(
      options([fx('row-overlap-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const w of [1280, 380]) {
      const f = over(r).filter((x) => x.width === w)
      expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
        'div#flex-row',
        'div#grid-row',
      ])
    }
  }, 60_000)

  test('the kit row with the same address, a badge on an avatar and an open menu have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('row-overlap-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(over(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// card-padding-even (D-276): the space above a card's text and below it differ by more than 8px. Always an error.
describe('card-padding-even (D-276)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const even = (r: AuditResult) => all(r).filter((f) => f.rule === 'card-padding-even')

  test('a last paragraph with a bottom margin inside a card is an error, also in a card that shares its rows with its neighbours', async () => {
    const r = await audit(
      options([fx('card-padding-even-red')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = even(r)
    expect(f.map((x) => x.selector)).toEqual(
      Array.from({ length: 4 }, () => ['div#empty-state', 'div#shared-rows']).flat(),
    )
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test('an even card, a stretched card, one stretched through shared rows, a card with a minimum height, an image on top and a footer band have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('card-padding-even-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(even(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})
