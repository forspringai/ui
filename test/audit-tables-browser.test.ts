// The audit's rules on tables and data, and the data-kit guard.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import { type BasicsFinding, tableScrollNeedless } from '../src/audit/basics-measures.ts'
import type { AuditResult } from '../src/audit/types.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// D-113 (D-112's guard): ui's element rules reach no class-less element inside an app's own kit ([data-kit]).
describe('kit-leak (D-113)', () => {
  test('an unguarded base rule reaching a class-less kit element is reported, once per rule; a classed kit th is too; a guarded rule, a [data-forspring-ui] island and the page outside are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/kit-leak.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'kit-leak')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      [
        'error',
        'h2#bare-h2',
        `ui's rule "h2" reaches 2 kit elements (classed or not) outside a [data-forspring-ui] island`,
      ],
      [
        'error',
        'main > div > section',
        `ui's rule "section" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
      [
        'error',
        'tbody > tr > th.r',
        `ui's rule "th" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
      [
        'error',
        'h3#nested-h3',
        `ui's rule "h3" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
    ])
  }, 60_000)

  test("D-117: a kit's .button and .card outside an island are one kit-class advisory per class (review, even with --basics-error), naming the rule and layer, and no kit-leak; the same markup in an island gives nothing", async () => {
    for (const basicsError of [false, true]) {
      const r = await audit(
        options([`${base}/test/fixtures/kit-class.html`], {
          widths: [1280],
          themes: ['light'],
          ...(basicsError ? { basicsError: true } : {}),
        }),
        browser,
      )
      const found = all(r).filter((f) => f.rule === 'kit-class' || f.rule === 'kit-leak')
      expect(found.map((f) => [f.rule, f.severity, f.selector, f.value])).toEqual([
        [
          'kit-class',
          'review',
          'button#k-btn',
          `uses ui's class .button outside a data-forspring-ui island (ui's rule ".button", layer forspring.components), 2 elements`,
        ],
        [
          'kit-class',
          'review',
          'div#k-card',
          `uses ui's class .card outside a data-forspring-ui island (ui's rule ".card", layer forspring.components), 1 element`,
        ],
        [
          'kit-class',
          'review',
          'div#k-notice',
          `uses ui's class .notice outside a data-forspring-ui island (ui's rule ".notice > p", layer forspring.components), 1 element`,
        ],
      ])
      expect(found[0]!.expected).toContain('rename it')
    }
  }, 60_000)

  test('with the marker on <html> (a region frame), html, head and body are not kit elements; an unguarded h2 still leaks', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/kit-leak-html.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'kit-leak')
    expect(found.map((f) => [f.selector, f.value])).toEqual([
      [
        'h2#bare',
        `ui's rule "h2" reaches 1 kit element (classed or not) outside a [data-forspring-ui] island`,
      ],
    ])
  }, 60_000)
})

// D-117: the guard lets only a [data-forspring-ui] island keep ui; classed kit elements are stripped too. // D-112: a class-less element inside a [data-kit] root takes no ui base style (geometry, weight, background, radius, borders); an element with a class, ui's own
// included, keeps it. Compared with the same markup and no ui stylesheet. The body's type and colour still flow in (inheritance is not touched).
describe('the data-kit guard (D-112)', () => {
  const PROPS = [
    'marginTop',
    'marginBottom',
    'paddingTop',
    'paddingLeft',
    'minHeight',
    'borderTopWidth',
    'display',
    'fontWeight',
    'backgroundColor',
    'borderTopLeftRadius',
    'borderCollapse',
    'textDecorationLine',
  ] as const
  const CLASSLESS = [
    'k-h1',
    'k-h2',
    'k-p',
    'k-section',
    'k-input',
    'k-button',
    'k-table',
    'k-td',
    'k-a',
    'k-label',
    'k-th',
    'k-rc',
    'k-x',
    'k-ax',
  ]
  const measure = (page: import('playwright').Page, ids: string[]) =>
    // margins in em: the browser's own margins are em-based and the font size is inherited from the body (the one thing a kit still takes from ui)
    page.evaluate(
      ([list, props]) =>
        Object.fromEntries(
          (list as string[]).map((id) => {
            const cs = getComputedStyle(document.getElementById(id)!)
            const fs = parseFloat(cs.fontSize)
            const o = Object.fromEntries(
              (props as string[]).map((p) => [p, cs[p as keyof CSSStyleDeclaration] as string]),
            )
            for (const m of ['marginTop', 'marginBottom'])
              o[m] = `${Math.round((parseFloat(o[m]!) / fs) * 100) / 100}em`
            return [id, o]
          }),
        ),
      [ids, [...PROPS] as string[]] as [string[], string[]],
    )

  test('class-less elements in a data-kit root equal the same markup with no ui stylesheet; the author-classed ones too; a [data-forspring-ui] island keeps ui', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/data-kit.html`)
      const withUi = await measure(page, CLASSLESS)
      const classed = await measure(page, ['u-ghost', 'u-small', 'u-card', 'u-muted', 'u-go'])
      const html = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        /<link[^>]*>/g,
        '',
      )
      await page.setContent(html)
      const bare = await measure(page, CLASSLESS)
      for (const id of CLASSLESS) expect(withUi[id], id).toEqual(bare[id])
      expect(classed['u-ghost']!.minHeight).toBe('44px')
      expect(classed['u-small']!.minHeight).toBe('32px')
      expect(classed['u-card']!.marginTop).not.toBe('0em')
      expect(classed['u-go']!.minHeight).toBe('24px')
      expect(classed['u-muted']!.marginBottom).not.toBe(bare['k-p']!.marginBottom)
      // the island equals the same markup outside any kit
      const html2 = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        ' data-kit>',
        '>',
      )
      await page.route('**/__nokit2.html', (r) =>
        r.fulfill({ contentType: 'text/html', body: html2 }),
      )
      await page.goto(`${base}/__nokit2.html`)
      const outside = await measure(page, ['u-ghost', 'u-small', 'u-card', 'u-muted', 'u-go'])
      expect(classed).toEqual(outside)
    } finally {
      await page.close()
    }
  }, 60_000)

  test("a kit's own main, class-less section and form: the children's margins (the rhythm rules) equal the same markup with no ui stylesheet", async () => {
    const ids = [
      'r-m1',
      'r-m2',
      'r-m3',
      'r-mb1',
      'r-mb2',
      'r-s1',
      'r-s2',
      'r-s3',
      'r-sb1',
      'r-sb2',
      'r-f1',
      'r-f2',
      'r-f3',
      'r-fb1',
      'r-fb2',
    ]
    const read = (page: import('playwright').Page) =>
      page.evaluate(
        (list) =>
          Object.fromEntries(
            list.map((id) => {
              const cs = getComputedStyle(document.getElementById(id)!)
              const fs = parseFloat(cs.fontSize)
              return [
                id,
                [cs.marginTop, cs.marginInlineStart].map(
                  (v) => `${Math.round((parseFloat(v) / fs) * 100) / 100}em`,
                ),
              ]
            }),
          ),
        ids,
      )
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/data-kit.html`)
      const withUi = await read(page)
      await page.setContent(
        (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
          /<link[^>]*>/g,
          '',
        ),
      )
      expect(withUi).toEqual(await read(page))
    } finally {
      await page.close()
    }
  }, 60_000)

  test("ui's .button (and .button ghost, .button danger) look and measure the same inside a kit with no island as outside any kit", async () => {
    const ids = ['o-btn', 'o-link', 'o-danger']
    const read = async (page: import('playwright').Page) => (
      await page.evaluate(() => document.fonts.ready.then(() => undefined)),
      page.evaluate(
        (list) =>
          Object.fromEntries(
            list.map((id) => {
              const e = document.getElementById(id)!
              const cs = getComputedStyle(e)
              const r = e.getBoundingClientRect()
              return [
                id,
                {
                  font: `${cs.fontFamily}|${cs.fontSize}|${cs.fontWeight}|${cs.lineHeight}`,
                  radius: cs.borderTopLeftRadius,
                  h: r.height,
                  w: r.width,
                  pad: `${cs.paddingTop} ${cs.paddingLeft}`,
                  border: `${cs.borderTopWidth} ${cs.borderTopColor}`,
                  bg: cs.backgroundColor,
                  color: cs.color,
                },
              ]
            }),
          ),
        ids,
      )
    )
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(`${base}/test/fixtures/data-kit.html`)
      const inKit = await read(page)
      const html = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        ' data-kit>',
        '>',
      )
      await page.route('**/__nokit3.html', (r) =>
        r.fulfill({ contentType: 'text/html', body: html }),
      )
      await page.goto(`${base}/__nokit3.html`)
      expect(inKit).toEqual(await read(page))
    } finally {
      await page.close()
    }
  }, 60_000)

  test("the same markup without data-kit takes ui's base (the guard is the only difference)", async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      const html = (await (await fetch(`${base}/test/fixtures/data-kit.html`)).text()).replace(
        ' data-kit>',
        '>',
      )
      await page.route('**/__nokit.html', (r) =>
        r.fulfill({ contentType: 'text/html', body: html }),
      )
      await page.goto(`${base}/__nokit.html`)
      const withUi = await measure(page, CLASSLESS)
      expect(withUi['k-button']!.minHeight).toBe('44px')
      expect(withUi['k-input']!.minHeight).toBe('44px')
      expect(withUi['k-h1']!.fontWeight).toBe('800')
    } finally {
      await page.close()
    }
  }, 60_000)
})

// table-scroll-needless and cell-baselines (D-250): a table that scrolls in a frame capped under the window, and a cell whose items sit on two baselines. Errors.
describe('table-scroll-needless and cell-baselines (D-250)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const wide = { widths: [1440], themes: ['light' as const] }

  test('a table that scrolls in a 760 px container in a 1440 px window, and a link 6 px off the signal, are errors with the numbers', async () => {
    const r = await audit(options([fx('table-wide-red')], wide), browser)
    expect(r.ok).toBe(false)
    const scroll = of(r, 'table-scroll-needless')
    expect(scroll.map((x) => x.selector.split(' > ').pop())).toEqual(['div#flows'])
    expect(scroll[0]!.value).toMatch(
      /scrolls sideways \(content \d+ px in a frame of \d+ px\) inside main#box, which is capped at 760px/,
    )
    expect(scroll[0]!.value).toMatch(/the window leaves \d+(\.\d)? px free to its right/)
    const cell = of(r, 'cell-baselines')
    expect(cell.map((x) => x.selector.split(' > ').pop())).toEqual(['td#last'])
    expect(cell[0]!.value).toMatch(/"Kørt".*"20\. dec 2026".*baselines are 6(\.\d)? px apart/)
    expect(new Set([...scroll, ...cell].map((x) => x.severity))).toEqual(new Set(['error']))
  }, 60_000)

  test('the fixed markup, a wide container and the kit signal on the cell baseline, has no finding, light and dark, 1440 and 1920', async () => {
    const r = await audit(
      options([fx('table-wide-green')], { widths: [1440, 1920], themes: ['light', 'dark'] }),
      browser,
    )
    expect([...of(r, 'table-scroll-needless'), ...of(r, 'cell-baselines')]).toEqual([])
  }, 60_000)

  test('a code block, a table no window holds, a phone table as wide as the window, a bigger link, a tag, an icon and a wrapped child are not read', async () => {
    const r = await audit(
      options([fx('table-wide-negatives')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(
      [...of(r, 'table-scroll-needless'), ...of(r, 'cell-baselines')].map(
        (f) => `${f.width} ${f.selector}: ${f.value}`,
      ),
    ).toEqual([])
  }, 60_000)

  test('a page with a table takes the window up to 2560 and a page without one keeps the 1120 frame, main filling it (computed widths)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 900 } })
    const page = await ctx.newPage()
    const measure = () =>
      page.evaluate(() => {
        const w = (s: string) => document.querySelector(s)?.getBoundingClientRect().width ?? -1
        return { wrap: Math.round(w('.wrap')), main: Math.round(w('.app > main')) }
      })
    try {
      await page.goto(fx('table-shell-menu'))
      const withTable = await measure()
      expect(withTable.wrap).toBe(1920)
      expect(withTable.main).toBeGreaterThan(1500)
      await page.setViewportSize({ width: 2560, height: 900 })
      const wide = await measure()
      // window minus the menu (220), the gap and the two gutters: the table's frame fills the rest
      expect(wide.wrap).toBe(2560)
      expect(wide.main).toBeGreaterThan(2560 - 220 - 48 - 2 * 48)
      await page.setViewportSize({ width: 2758, height: 900 })
      const wider = await measure()
      expect(wider.wrap).toBe(2560)
      await page.goto(fx('table-shell-menu-none'))
      // the frame less its gutters (2 x 20), the menu (216) and the gap (48): main ends where the bar ends (D-294)
      expect(await measure()).toEqual({ wrap: 1120, main: 816 })
    } finally {
      await ctx.close()
    }
  }, 60_000)
})

// table-last-control-visible (D-257): the last column's control is whole at the far right end of the table's scroll area. Always an error.
describe('table-last-control-visible (D-257)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'table-last-control-visible')

  test('a toggle in the last cell that the cell clips is an error naming the element, the container and the clipped px', async () => {
    const r = await audit(
      options([fx('table-last-control-red')], { widths: [390, 1440], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = of(r)
    expect(f.length).toBeGreaterThan(0)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f[0]!.selector.split(' > ').pop()).toBe('summary')
    expect(f[0]!.value).toMatch(
      /"Output" \(.*summary\) in the last column of div#steps is cut by details.* at the far right end of the scroll: \d+(\.\d)? px horizontally/,
    )
  }, 60_000)

  test('the same table with a product summary display and a frame block with a button and a link is whole, light and dark, from a phone to 1920', async () => {
    const r = await audit(
      options([fx('table-last-control-green')], {
        widths: [390, 1440, 1920],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(of(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('a fold in a cell keeps its own marker when a product makes the summary a flex box, and the last cell keeps room at its end', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    try {
      await page.goto(fx('table-last-control-green'))
      const m = await page.evaluate(() => {
        const s = document.querySelector('#out > summary') as HTMLElement
        const b = getComputedStyle(s, '::before')
        const td = s.closest('td') as HTMLElement
        const box = td.closest('.table-wrap') as HTMLElement
        return {
          display: getComputedStyle(s).display,
          marker: { content: b.content, width: b.width },
          cellEnd: getComputedStyle(td).paddingInlineEnd,
          scrollPad: getComputedStyle(box).scrollPaddingInlineEnd,
          inside:
            s.getBoundingClientRect().right <= box.getBoundingClientRect().right - box.clientLeft,
        }
      })
      expect(m.display).toBe('inline-flex')
      expect(m.marker).toMatchObject({ content: '""', width: '6px' })
      expect(parseFloat(m.cellEnd)).toBeGreaterThan(16)
      expect(parseFloat(m.scrollPad)).toBeGreaterThan(0)
      expect(m.inside).toBe(true)
    } finally {
      await ctx.close()
    }
  }, 60_000)
})

// table-scroll-needless on a phone (D-262): a table whose columns fit the frame at their full width does not scroll; the first column's
// minimum is at most a third of the window, and a wide table still scrolls under a sticky first column.
describe('table-scroll-needless on a phone (D-262)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult) => all(r).filter((f) => f.rule === 'table-scroll-needless')

  test('three short columns that scroll at 390 px because the first column keeps 12rem are an error with the numbers', async () => {
    const r = await audit(
      options([fx('table-phone-fit-red')], { widths: [390], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = of(r)
    expect(f.map((x) => x.selector.split(' > ').pop())).toEqual(['div#steps'])
    expect(f[0]!.severity).toBe('error')
    expect(f[0]!.value).toMatch(
      /scrolls sideways \(content \d+ px in a frame of \d+ px\) though its columns at their full width, no cell wrapped, need \d+(\.\d)? px: a minimum width on a cell/,
    )
  }, 60_000)

  test('the same table on the kit rules and a wide table that scrolls have no finding, light and dark, 360 to 1440', async () => {
    const r = await audit(
      options([fx('table-phone-fit-green')], {
        widths: [360, 390, 1440],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(of(r).map((f) => `${f.width} ${f.value}`)).toEqual([])
  }, 60_000)

  test('the probe puts the table back: its markup, scroll position and width are as they were', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    try {
      await page.goto(fx('table-phone-fit-red'))
      // the web fonts first: a font that swaps in between the two reads moves the width by a few px (seen at 369 and 375)
      await page.evaluate(() => document.fonts.ready)
      const state = () =>
        page.evaluate(() => {
          const w = document.querySelector('#steps') as HTMLElement
          return {
            html: w.innerHTML,
            left: w.scrollLeft,
            width: w.scrollWidth,
          }
        })
      await page.evaluate(() => {
        ;(document.querySelector('#steps') as HTMLElement).scrollLeft = 10
      })
      const before = await state()
      const found = await page.evaluate(tableScrollNeedless as () => BasicsFinding[])
      expect(found.map((f) => f.rule)).toEqual(['table-scroll-needless'])
      expect(before.left).toBeGreaterThan(0)
      expect(await state()).toEqual(before)
    } finally {
      await ctx.close()
    }
  }, 60_000)

  test('at 390 px the three-column table, and a four-column one whose third is .phone-hide (D-264), fit with a first column of at most a third of the window; four columns shown, five and six keep 12rem and scroll under a sticky first column', async () => {
    const measure = async (width: number) => {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await ctx.newPage()
      try {
        await page.goto(fx('table-phone-fit-green'))
        return await page.evaluate(() => {
          const frame = (id: string) => document.querySelector(id) as HTMLElement
          const steps = frame('#steps')
          const stepsFirst = steps.querySelector('tbody th') as HTMLElement
          const people = frame('#people')
          const person = document.querySelector('#person') as HTMLElement
          const wide = frame('#wide')
          const first = document.querySelector('#first') as HTMLElement
          const startBefore = first.getBoundingClientRect().left - wide.getBoundingClientRect().left
          wide.scrollLeft = 200
          const startAfter = first.getBoundingClientRect().left - wide.getBoundingClientRect().left
          const second = first.nextElementSibling as HTMLElement
          const lines = (el: HTMLElement) => {
            const r = document.createRange()
            r.selectNodeContents(el)
            return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size
          }
          const tries = frame('#tries')
          const triesLast = (
            document.querySelector('#tries-last') as HTMLElement
          ).getBoundingClientRect()
          const triesBox = tries.getBoundingClientRect()
          const contacts = frame('#contacts')
          return {
            steps: { scroll: steps.scrollWidth, frame: steps.clientWidth },
            stepsMin: getComputedStyle(stepsFirst).minInlineSize,
            tries: { scroll: tries.scrollWidth, frame: tries.clientWidth },
            triesMin: getComputedStyle(tries.querySelector('tbody th') as HTMLElement)
              .minInlineSize,
            triesShown: [...tries.querySelectorAll('thead th')].filter(
              (c) => getComputedStyle(c).display !== 'none',
            ).length,
            triesLastWhole:
              triesLast.left >= triesBox.left && triesLast.right <= triesBox.right + 0.5,
            contacts: { scroll: contacts.scrollWidth, frame: contacts.clientWidth },
            contactMin: getComputedStyle(document.querySelector('#contact') as HTMLElement)
              .minInlineSize,
            people: { scroll: people.scrollWidth, frame: people.clientWidth },
            personMin: getComputedStyle(person).minInlineSize,
            personWidth: person.getBoundingClientRect().width,
            personLines: lines(person),
            wide: { scroll: wide.scrollWidth, frame: wide.clientWidth, left: wide.scrollLeft },
            firstMin: getComputedStyle(first).minInlineSize,
            firstWidth: first.getBoundingClientRect().width,
            startBefore,
            startAfter,
            // the second cell has passed under the first: the first paints over it
            under: second.getBoundingClientRect().left < first.getBoundingClientRect().right,
          }
        })
      } finally {
        await ctx.close()
      }
    }
    const phone = await measure(390)
    // three columns: the minimum gives way and the table fits
    expect(phone.steps.scroll).toBeLessThanOrEqual(phone.steps.frame)
    expect(parseFloat(phone.stepsMin)).toBeCloseTo(390 * 0.33, 0)
    // four columns with the third .phone-hide (D-264): three show, the minimum gives way, it fits and the last cell is whole
    expect(phone.triesShown).toBe(3)
    expect(parseFloat(phone.triesMin)).toBeCloseTo(390 * 0.33, 0)
    expect(phone.tries.scroll).toBeLessThanOrEqual(phone.tries.frame)
    expect(phone.triesLastWhole).toBe(true)
    // four columns, none hidden: 12rem, and it scrolls
    expect(phone.contactMin).toBe('192px')
    expect(phone.contacts.scroll).toBeGreaterThan(phone.contacts.frame)
    // five columns: 12rem, one line for the name, and it scrolls
    expect(phone.personMin).toBe('192px')
    expect(phone.personWidth).toBeGreaterThanOrEqual(191.5)
    expect(phone.personLines).toBe(1)
    expect(phone.people.scroll).toBeGreaterThan(phone.people.frame)
    // six columns: 12rem, scrolls, the first column stays at the start while the rest passes under it
    expect(phone.firstMin).toBe('192px')
    expect(phone.firstWidth).toBeGreaterThanOrEqual(191.5)
    expect(phone.wide.scroll).toBeGreaterThan(phone.wide.frame + 100)
    expect(phone.wide.left).toBe(200)
    expect(phone.startAfter).toBeCloseTo(phone.startBefore, 0)
    expect(phone.under).toBe(true)
    // a wide window keeps D-250's 12rem for every table
    const desk = await measure(1440)
    expect([desk.stepsMin, desk.personMin, desk.firstMin]).toEqual(['192px', '192px', '192px'])
    // the .phone-hide column shows at 1440 and the first column keeps 192 px
    expect([desk.triesShown, desk.triesMin, desk.contactMin]).toEqual([4, '192px', '192px'])
  }, 60_000)
})

// cell-two-facts (D-260): a cell or list row packs two facts into one text block. Always an error.
describe('cell-two-facts (D-260)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const two = (r: AuditResult) => all(r).filter((f) => f.rule === 'cell-two-facts')

  test('a name then an address, an address then a date, a link then a date or an amount, and a list row are errors, one per cell', async () => {
    const r = await audit(
      options([fx('cell-two-facts-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = two(r).filter((x) => x.width === 1280)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(
      [
        'td#link-amount',
        'td#link-date',
        'td#mail-date',
        'td#name-mail',
        'td#span-mail',
        'li#row-mail',
      ].sort(),
    )
    expect(f.find((x) => x.selector.endsWith('td#name-mail'))!.value).toMatch(
      /^"Acme Ltd" and "anna@acme.example" are two facts in one text block/,
    )
    expect(two(r).filter((x) => x.width === 380)).toHaveLength(f.length)
  }, 60_000)

  test('a name over a muted address in two blocks, a single address, date, link or mailto link, a label, two addresses and a count have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('cell-two-facts-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(two(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// table-header-cells (D-273): a heading over every column. Always an error.
describe('table-header-cells (D-273)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const heads = (r: AuditResult) => all(r).filter((f) => f.rule === 'table-header-cells')

  test('3 headings over 4 cells and an empty header cell are one error per table', async () => {
    const r = await audit(
      options([fx('table-header-cells-red')], { widths: [1280, 380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = heads(r).filter((x) => x.width === 1280)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'table#empty-header',
      'table#three-over-four',
    ])
    expect(f.find((x) => x.selector.endsWith('three-over-four'))!.value).toMatch(
      /3 headings over 4 cells in 2 rows/,
    )
    expect(heads(r).filter((x) => x.width === 380)).toHaveLength(f.length)
  }, 60_000)

  test('colspan, rowspan, hidden header text, an aria-label, a presentation table and a table with no th have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('table-header-cells-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(heads(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)
})

// short-value-wraps (D-274): a date, a time or a number with a unit drawn on two lines or more. Always an error.
describe('short-value-wraps (D-274)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const wraps = (r: AuditResult) => all(r).filter((f) => f.rule === 'short-value-wraps')

  test('a date in a narrow column over three lines is an error at 380 px', async () => {
    const r = await audit(
      options([fx('short-value-wraps-red')], { widths: [380], themes: ['light' as const] }),
      browser,
    )
    expect(r.ok).toBe(false)
    const f = wraps(r)
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(
      ['li#row-date', 'td#text-date', 'time'].sort(),
    )
    expect(f.find((x) => x.selector.endsWith('td#text-date'))!.value).toMatch(
      /^"12 December 2026" is a short value drawn on \d lines/,
    )
  }, 60_000)

  test('a time on one line, long prose, a long address and a code have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('short-value-wraps-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(wraps(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('a long time in running text wraps in a card at 380 px and does not widen the page; one in a cell stays on its line', async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 900 } })
    try {
      await page.goto(fx('short-value-wraps-green'))
      const m = await page.evaluate(() => {
        const lines = (sel: string) =>
          new Set([...document.querySelector(sel)!.getClientRects()].map((r) => Math.round(r.top)))
            .size
        return {
          running: lines('#long-time'),
          bullet: lines('#bullet time'),
          cell: lines('#time-nowrap time'),
          page: document.documentElement.scrollWidth,
          digits: getComputedStyle(document.querySelector('#long-time')!).fontVariantNumeric,
        }
      })
      expect(m.running).toBeGreaterThan(1)
      expect(m.bullet).toBeGreaterThan(1)
      expect(m.cell).toBe(1)
      expect(m.page).toBeLessThanOrEqual(380)
      expect(m.digits).toBe('tabular-nums')
    } finally {
      await page.close()
    }
  }, 60_000)
})
