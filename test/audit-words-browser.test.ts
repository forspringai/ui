// The audit's rules on words: language, labels, ai-slop, link text and the text rules.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import { collectSlopBlocks, SLOP_BLOCK_CONFIG, SLOP_BLOCK_SELECTOR } from '../src/audit/slop.ts'
import type { AuditOptions, AuditResult } from '../src/audit/types.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// D-88 (Peter, 1 Dec): a language link that shows the other language as a command is for review; ui's
// langSwitch(), which shows the current one, and a sentence that names a language, are not.
describe('lang-switch (D-88)', () => {
  test("the other language's code as a link is reported; the shared switcher, a sentence and a hidden link are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/lang-switch.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'lang-switch')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      ['review', 'a#cmd', '"EN" on a page in da: the other language, shown as a command'],
    ])
    // The switcher's name starts with the code it shows (WCAG 2.5.3): axe's label-content-name-mismatch passes it (0.61.2).
    expect(all(r).filter((f) => f.rule === 'axe' && f.selector.includes('summary'))).toEqual([])
  }, 60_000)
})

// D-95 (Peter, 1 Dec): what connects a product to an outside system is an Integration; Executor, connector and Danish
// forbindelse are internal. Code, a third party's own label and hidden text are not a customer's reading.
describe('customer-words (D-95)', () => {
  test('internal words in text, a name and a placeholder are reported; code, a marked third-party label and hidden text are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/customer-words.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'customer-words')
    expect(found.map((f) => [f.severity, f.selector, f.value.split(' in ')[0]])).toEqual([
      ['warning', 'p#text', '"connectoren"'],
      ['warning', 'p#net', '"forbindelse"'],
      ['warning', 'p#faq', '"connectoren"'],
      ['warning', 'button#named', '"forbindelser"'],
      ['warning', 'input#hint', '"Executor"'],
      ['warning', 'a#people', '"Folk"'],
    ])
  }, 60_000)
})

// D-106 (cos order, 2 Dec): WCAG 2.5.3 Label in Name. The accessible name is Chromium's own; the visible text must be in it
// (a failure) and should start it (best practice). Both are warnings; one finding per control.
describe('label-in-name (D-106)', () => {
  test('a name without the visible text, and one that does not start with it, are reported; a name that starts with it, an icon, a select, a text input and hidden controls are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/label-in-name.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'label-in-name')
    expect(found.map((f) => [f.severity, f.selector, f.value, f.expected])).toEqual([
      [
        'warning',
        'button#lang-miss',
        'visible "DA", name "Sprog: Dansk"',
        'a name that contains the visible text, and starts with it',
      ],
      [
        'warning',
        'button#save-miss',
        'visible "Save", name "Submit form"',
        'a name that contains the visible text, and starts with it',
      ],
      [
        'warning',
        'button#lang-late',
        'visible "DA", name "Sprog: Dansk (DA)"',
        'a name that starts with the visible text',
      ],
      [
        'warning',
        'span#tab',
        'visible "Invoices", name "Billing overview"',
        'a name that contains the visible text, and starts with it',
      ],
    ])
  }, 60_000)
})

// D-100 (Peter, 2 Dec): phrases that read as machine-written copy, in English and Danish, by the block's language.
describe('ai-slop (D-100)', () => {
  test('Danish and English slop is reported by language; plain copy, code, a marked quote and hidden text are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/ai-slop.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'ai-slop')
    expect(found.map((f) => [f.severity, f.selector, f.value])).toEqual([
      ['warning', 'p#da', '"resultater, ikke løfter." (x-ikke-y)'],
      ['warning', 'p#selve', '"Selve" (selve)'],
      ['warning', 'p#en', `"It's not just a website, it's a growth engine" (not-x-but-y)`],
      ['warning', 'p#faq', '"Selve" (selve)'],
    ])
  }, 60_000)
})

// D-128 (cos, via lead-brand): copy directly in an element with a table role is read like a td or th.
describe('ai-slop in ARIA table cells (D-128)', () => {
  test('a role=cell, gridcell, rowheader or columnheader is read; a clean cell is not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/slop-roles.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'ai-slop')
    expect(found.map((f) => [f.selector, f.value])).toEqual([
      ['span#colh', '"resultater, ikke løfter." (x-ikke-y)'],
      ['span#rowh', '"resultater, ikke løfter." (x-ikke-y)'],
      ['span#cell', '"virksomheden, ikke pr." (x-ikke-y)'],
      ['span#alt-us', '"virksomheden, ikke pr." (x-ikke-y)'],
      ['span#grid', '"resultater, ikke løfter." (x-ikke-y)'],
    ])
  }, 60_000)
})

// D-129 (cos, 4 Dec): an element with its own visible text is a block, not only the listed tags (u23, shared with SiteSpring).
describe('ai-slop in loose text (D-129)', () => {
  test('a div or span with its own text, text through transparent elements and a loose block holding a block are read; hidden, code, svg and marked text are not', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/slop-own-text.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const found = all(r).filter((f) => f.rule === 'ai-slop')
    expect(found.map((f) => [f.selector, f.value])).toEqual([
      ['span#alt-us', '"virksomheden, ikke pr." (x-ikke-y)'],
      ['div#loose', '"resultater, ikke løfter." (x-ikke-y)'],
      ['span#sp', '"Kort sagt" (kort-sagt)'],
      ['div#tr', '"resultater, ikke løfter." (x-ikke-y)'],
      ['div#mixed', '"Det handler om" (det-handler-om)'],
      ['p#para', '"Kort sagt" (kort-sagt)'],
      ['span#inner', '"resultater, ikke løfter." (x-ikke-y)'],
    ])
  }, 60_000)
})

// D-129: the blocks of the shared definition (u23), read straight from collectSlopBlocks().
describe('collectSlopBlocks (D-129)', () => {
  const ROW = `<div lang="da" role="row"><strong role="rowheader">Pris</strong>
    <span role="cell"><span class="m">Vores</span> <svg aria-hidden="true"><path d="M3 8l3 3 6-7"/></svg> <span>Fast pris til hele virksomheden, ikke pr. bruger. Svende koster ikke ekstra.</span></span>
    <span role="cell"><span class="m">Konkurrent A</span> Fuld-bruger 549 kr./md ved årlig betaling. <a href="#">Se priser</a>.</span></div>`
  const read = async (html: string, cfg = SLOP_BLOCK_CONFIG) => {
    const page = await browser.newPage()
    try {
      await page.setContent(`<!doctype html><html lang="da"><body>${html}</body></html>`)
      return (await page.evaluate(collectSlopBlocks, cfg)).map((b) => b.text)
    } finally {
      await page.close()
    }
  }
  // tick xae (lead-brand's review of 0.97): a statically hidden descendant adds no text, in a loose block and in a listed one
  test('a hidden descendant ([hidden], aria-hidden, inline display:none) adds no text, and a block with only hidden text is no block', async () => {
    expect(
      await read(`<div>Se vores priser <i aria-hidden="true">skjult tekst</i>nu</div>`),
    ).toEqual(['Se vores priser nu'])
    expect(
      await read(
        `<div>Se vores priser <span hidden>skjult</span><em style="display: none">skjult</em><b>her</b></div>`,
      ),
    ).toEqual(['Se vores priser her'])
    expect(await read(`<div><i aria-hidden="true">Kun skjult tekst her</i></div>`)).toEqual([])
    expect(
      await read(`<p>Vi hjælper <span aria-hidden="true">skjult tekst</span>jer i gang.</p>`),
    ).toEqual(['Vi hjælper jer i gang.'])
  }, 60_000)

  test("point 4: a loose block holding a block gives its own text and the block's", async () => {
    expect(await read('<div>Intro <p>Para</p></div>')).toEqual(['Intro', 'Para'])
    expect(await read('<div>Before <p>Mid</p> after</div>')).toEqual(['Before after', 'Mid'])
  })
  test('the comparison row: with the roles the cells are the blocks', async () => {
    expect(await read(ROW)).toEqual([
      'Pris',
      'Vores Fast pris til hele virksomheden, ikke pr. bruger. Svende koster ikke ekstra.',
      'Konkurrent A Fuld-bruger 549 kr./md ved årlig betaling. Se priser.',
    ])
  })
  test('the comparison row: with the own-text rule alone each span with its own text is one', async () => {
    const noRoles = { ...SLOP_BLOCK_CONFIG, block: SLOP_BLOCK_SELECTOR.split(', [role=')[0]! }
    expect(await read(ROW, noRoles)).toEqual([
      'Pris',
      'Vores',
      'Fast pris til hele virksomheden, ikke pr. bruger. Svende koster ikke ekstra.',
      'Konkurrent A',
      'Fuld-bruger 549 kr./md ved årlig betaling. Se priser.',
    ])
  })
  test('a span is not transparent; a strong, em and a are; a br is a space', async () => {
    expect(await read('<div>Fri <span>Nemt</span> levering</div>')).toEqual([
      'Fri levering',
      'Nemt',
    ])
    expect(await read('<div>Fri <em>og <b>nem</b></em> levering<br>i dag</div>')).toEqual([
      'Fri og nem levering i dag',
    ])
  })
  test("skipped, hidden and listed-inside text is not a loose block's", async () => {
    expect(
      await read(
        '<div>Se <code>x_id</code> nu</div><div hidden>Skjult</div><div aria-hidden="true">Skjult</div><div style="display:none">Skjult</div><div data-slop-ok>Citat</div><svg><text>Logo</text></svg>',
      ),
    ).toEqual(['Se nu'])
    expect(await read('<p>Et afsnit <span>med en span</span></p>')).toEqual([
      'Et afsnit med en span',
    ])
  })
  const SHEET =
    '<style>.gone{display:none}</style><p class="gone">Skjult af stil.</p><div class="gone">Skjult div af stil</div><p>Synlig tekst her.</p>'
  test("D-129: a style sheet's display:none is read by default (the element tree only) and left out with layoutHidden", async () => {
    expect(await read(SHEET)).toEqual([
      'Skjult af stil.',
      'Skjult div af stil',
      'Synlig tekst her.',
    ])
    expect(await read(SHEET, { ...SLOP_BLOCK_CONFIG, layoutHidden: true })).toEqual([
      'Synlig tekst her.',
    ])
  })
  test('D-129: [hidden], aria-hidden and an inline display:none leave out a listed block as well as a loose one, with or without layoutHidden', async () => {
    const html =
      '<p hidden>Skjult a</p><p aria-hidden="true">Skjult b</p><div style="display: none"><p>Skjult c</p></div><p>Synlig tekst her.</p>'
    expect(await read(html)).toEqual(['Synlig tekst her.'])
    expect(await read(html, { ...SLOP_BLOCK_CONFIG, layoutHidden: true })).toEqual([
      'Synlig tekst her.',
    ])
  })
  test('D-129: the default path touches no layout: with checkVisibility, getComputedStyle and getBoundingClientRect throwing it gives the same list', async () => {
    const page = await browser.newPage()
    try {
      await page.setContent(
        `<!doctype html><html lang="da"><body>${ROW}${SHEET}<div>Intro <p>Para</p></div><details><summary>Spørgsmål?</summary><p>Svar her.</p></details></body></html>`,
      )
      const normal = await page.evaluate(collectSlopBlocks, SLOP_BLOCK_CONFIG)
      await page.evaluate(() => {
        const boom = () => {
          throw new Error('layout used')
        }
        Element.prototype.checkVisibility = boom
        Element.prototype.getBoundingClientRect = boom
        window.getComputedStyle = boom
      })
      expect(await page.evaluate(collectSlopBlocks, SLOP_BLOCK_CONFIG)).toEqual(normal)
      await expect(
        page.evaluate(collectSlopBlocks, { ...SLOP_BLOCK_CONFIG, layoutHidden: true }),
      ).rejects.toThrow(/layout used/)
    } finally {
      await page.close()
    }
  })
  test('at most 400 blocks, and a block of fewer than 3 characters is none', async () => {
    expect((await read('<div>ab</div>' + '<div>abc</div>'.repeat(450))).length).toBe(400)
  })
})

// D-178: an img alt that says nothing (a file name, the src's file name, one generic word) is an error; axe proves only that an alt exists.
describe('alt-says-nothing (D-178)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'alt-says-nothing')

  test('a file name, a camera name, "Screenshot" and "Skærmbillede 2" as alt are errors that name the alt', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/alt-says-nothing-red.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((x) => [x.severity, x.selector, x.value])).toEqual([
      ['error', 'img#file', 'alt="acme-team-photo.png" is a filename'],
      ['error', 'img#camera', 'alt="IMG_0042" is a filename'],
      ['error', 'img#word', 'alt="Screenshot" is only a generic word'],
      ['error', 'img#danish', 'alt="Skærmbillede 2" is only a generic word'],
    ])
  }, 60_000)

  test('real alts, a generic word among others and an empty alt on a decorative image give nothing, at 1280 and 380', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/alt-says-nothing-green.html`], {
        widths: [1280, 380],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-176: a status is never colour alone (README: "a status is text or an icon with a word").
describe('status-needs-word (D-176)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'status-needs-word')

  test('an empty pill, a bare dot in a table cell, a bare square and a bare kit mark are each reported with the number and the colour', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/status-needs-word-red.html`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r).map((x) => [x.severity, x.selector, x.value])).toEqual([
      [
        'error',
        'span#empty-tag',
        'an empty .tag pill carries a status by colour alone: put the word in it (or an icon with a label)',
      ],
      [
        'error',
        'span#cell-dot',
        'a 10 px red dot carries a status by colour alone: add the word (or an icon with a label)',
      ],
      [
        'error',
        'span#square',
        'a 12 px green square carries a status by colour alone: add the word (or an icon with a label)',
      ],
      [
        'error',
        'span#mark',
        'a 10 px green dot carries a status by colour alone: add the word (or an icon with a label)',
      ],
    ])
  }, 60_000)

  test('the same marks with a word beside them, a label, a shape, a swatch, a legend, data-slop-ok and a labelled icon give nothing, at 1280 and 380, light and dark', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/status-needs-word-green.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)
})

// D-212: one language per page: a block of 6 words or more in the other language (da or en) is a review finding.
describe('one-language (D-212)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'one-language')
  const run = (pages: string[]) =>
    audit(options(pages, { widths: [1280], themes: ['light'] }), browser)

  test('a bare English paragraph on a Danish page is a review finding; the Danish one and the lang="en" quote are not', async () => {
    const r = await run([`${base}/test/fixtures/one-language-red.da.html`])
    expect(found(r).map((f) => [f.severity, f.selector, f.value])).toEqual([
      [
        'review',
        'p#bare',
        '<p> "We build your" reads as English on a Danish page (lang=da): translate it or mark it lang="en"',
      ],
    ])
  }, 60_000)

  test("an identifier, English terms in a Danish sentence, code, and an English page with 'at least' give nothing", async () => {
    const r = await run([
      `${base}/test/fixtures/one-language-green.da.html`,
      `${base}/test/fixtures/one-language-green.en.html`,
    ])
    expect(found(r).map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('the 29 kit pages, the demo index and the brand guide give no finding', async () => {
    const dir = join(process.cwd(), 'dist/demo/pages')
    const pages = readdirSync(dir)
      .filter((n) => n.endsWith('.html'))
      .map((n) => `${base}/dist/demo/pages/${n}`)
    const r = await run([...pages, `${base}/dist/demo/index.html`, `${base}/dist/demo/brand/`])
    expect(found(r).map((f) => `${f.selector}: ${f.value}`)).toEqual([])
  }, 300_000)
})

// vague-link-text (D-174): a link or button named "Læs mere", "Click here" and the like says nothing out of context (WCAG 2.4.9).
// Always an error; the accessible name is computed, so a hidden suffix, an aria-label or aria-labelledby fixes it.
describe('vague-link-text (D-174)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }

  test('vague names are errors naming the element and the text, one per selector path and text', async () => {
    const r = await audit(options([fx('vague-link-text')], desk), browser)
    expect(r.ok).toBe(false)
    const f = of(r, 'vague-link-text')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual([
      'a#here-da',
      'a#label-vague',
      'a#more-da',
      'a#more-en',
      'a#sect-more',
      'a.more.card-a',
      'a.more.card-b',
      'button#details-btn',
    ])
    const d = f.find((x) => x.selector.endsWith('a#more-da'))!
    expect(d.value).toBe(
      '<a> "Læs mere →" says nothing out of context: name where it goes ("Læs om priserne")',
    )
    expect(f.find((x) => x.selector.endsWith('button#details-btn'))!.value).toMatch(
      /^<button> "Details"/,
    )
    // the aria-label that is vague wins over the longer visible text
    expect(f.find((x) => x.selector.endsWith('a#label-vague'))!.value).toMatch(/^<a> "Læs mere"/)
  }, 60_000)

  test('a name that says where it goes, a hidden suffix, aria-label, labelledby, describedby, a card heading, data-slop-ok and a region kit are fine', async () => {
    const r = await audit(
      options([fx('vague-link-text-green')], { ...desk, themes: ['light', 'dark'] }),
      browser,
    )
    expect(of(r, 'vague-link-text')).toEqual([])
  }, 60_000)

  test("ui's own demo and button inventory have no vague-link-text finding at 380 and 1280, light and dark", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    expect(
      of(r, 'vague-link-text').map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`),
    ).toEqual([])
  }, 120_000)
})

// text-rules (D-256): seven brand text checks on the real DOM (em-dash, exclamation-mark, emoji, heading-number, heading-comma,
// many-commas, alt-text), the data-example-wrong mark and the one rule's count line, and product-name's genitive and attributes.
describe('text rules (D-256)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const desk = { widths: [1280], themes: ['light' as const] }
  const run = async (name: string, extra: Partial<AuditOptions> = {}) =>
    audit(options([fx(name)], { ...desk, ...extra }), browser)
  const advice = { commaAdvice: true }
  const ids = (r: AuditResult, rule: string) =>
    of(r, rule).map((f) => f.selector.split(' > ').pop()!.replace(/^.*#/, ''))

  test('em-dash: an em dash and a spaced en dash are errors; a range, hidden text, code and a marked example are not', async () => {
    const r = await run('text-em-dash-red')
    const f = of(r, 'em-dash')
    expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
    // a cell that is only a dash is a placeholder; "3 kunder – 2 svar" and a date before a pause are no date range (D-283)
    expect(ids(r, 'em-dash')).toEqual(
      ['em', 'en', 'cell', 'cell-en > span', 'count', 'half'].map((x) => x.split(' > ').pop()!),
    )
    expect(of(await run('text-em-dash-green'), 'em-dash')).toEqual([])
  }, 90_000)

  test('exclamation-mark: text, placeholder, alt, title, aria-label and the meta description; not code, pre, hidden, a marked example or a customer', async () => {
    const r = await run('text-exclamation-mark-red')
    expect(new Set(of(r, 'exclamation-mark').map((x) => x.severity))).toEqual(new Set(['error']))
    expect(ids(r, 'exclamation-mark').sort()).toEqual([
      'alt',
      'aria',
      'h',
      'meta',
      'p',
      'ph',
      'title',
    ])
    expect(of(await run('text-exclamation-mark-green'), 'exclamation-mark')).toEqual([])
  }, 90_000)

  test('emoji: a rocket, a flag, a star, a bolt, a heart, check marks and a text symbol in emoji form; not text symbols or code', async () => {
    const r = await run('text-emoji-red')
    expect(new Set(of(r, 'emoji').map((x) => x.severity))).toEqual(new Set(['error']))
    expect(ids(r, 'emoji')).toEqual([
      'rocket',
      'flag',
      'star',
      'bolt',
      'heart',
      'check',
      'selector',
    ])
    expect(of(await run('text-emoji-green'), 'emoji')).toEqual([])
  }, 90_000)

  test('heading-number: "1.", "2)", "1.1", role=heading, h5, h6 and a nested strong; not "3 ting", "24 timer", a date or a list item', async () => {
    const r = await run('text-heading-number-red')
    expect(new Set(of(r, 'heading-number').map((x) => x.severity))).toEqual(new Set(['error']))
    expect(ids(r, 'heading-number')).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(of(await run('text-heading-number-green'), 'heading-number')).toEqual([])
  }, 90_000)

  test('heading-comma: a comma in a heading is review (advice, as many-commas); a decimal comma and a comma in body text are not', async () => {
    const r = await run('text-heading-comma-red', advice)
    expect(new Set(of(r, 'heading-comma').map((x) => x.severity))).toEqual(new Set(['review']))
    expect(ids(r, 'heading-comma')).toEqual(['a', 'b', 'c'])
    expect(of(await run('text-heading-comma-green', advice), 'heading-comma')).toEqual([])
  }, 90_000)

  test('many-commas: four commas in a sentence, also across inline tags, is review, not an error; decimals and abbreviations are not counted', async () => {
    const r = await run('text-many-commas-red', advice)
    expect(new Set(of(r, 'many-commas').map((x) => x.severity))).toEqual(new Set(['review']))
    expect(ids(r, 'many-commas')).toEqual(['a', 'b'])
    // off by default: without --comma-advice the same page gives neither comma rule
    const off = await run('text-many-commas-red')
    expect([...of(off, 'many-commas'), ...of(off, 'heading-comma')]).toEqual([])
    expect(of(await run('text-many-commas-green', advice), 'many-commas')).toEqual([])
  }, 90_000)

  test('alt-text: no alt, a role=img with no name and an image input with no alt are errors; a vague label is review', async () => {
    const r = await run('text-alt-text-red')
    const f = of(r, 'alt-text')
    expect(f.map((x) => [x.selector.split(' > ').pop()!.replace(/^.*#/, ''), x.severity])).toEqual([
      ['noalt', 'error'],
      ['roleimg', 'error'],
      ['inputimg', 'error'],
      ['vague', 'review'],
      ['vagueinput', 'review'],
    ])
    expect(of(await run('text-alt-text-green'), 'alt-text')).toEqual([])
  }, 90_000)

  test('text-opt-out: data-tjek is an error; data-example-wrong skips its subtree and shows one count line (review)', async () => {
    const r = await run('text-opt-out-red')
    const f = of(r, 'text-opt-out')
    expect(f.map((x) => x.severity)).toEqual(['error', 'review'])
    expect(f[0]!.value).toBe('data-tjek is used')
    expect(f[1]!.value).toMatch(/^2 elements are marked data-example-wrong/)
    // the marked elements' text gave no other finding; the unmarked data-tjek paragraph did
    expect(of(r, 'exclamation-mark').map((x) => x.selector.split(' > ').pop())).toEqual(['p#tjek'])
    expect(of(r, 'emoji')).toEqual([])
    expect(of(await run('text-opt-out-green'), 'text-opt-out')).toEqual([])
  }, 90_000)

  test('product-name: a name before a full stop, a genitive and an attribute or the meta description are found; the right spellings are not', async () => {
    const r = await run('text-product-name-red')
    expect(of(r, 'product-name').map((f) => f.value)).toEqual([
      'text says "sitespring"; write SiteSpring',
      'text says "forsprings"; write Forsprings',
      'alt says "Pulsespring"; write PulseSpring',
      'title says "Flow spring"; write FlowSpring',
      'placeholder says "DATASPRING"; write DataSpring',
      'meta description says "brain spring"; write BrainSpring',
    ])
    expect(of(await run('text-product-name-green'), 'product-name')).toEqual([])
  }, 90_000)

  test("ui's own demo and button inventory have no finding of the text rules (D-256); with --comma-advice only the two comma rules speak", async () => {
    const r = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [380, 1280],
        themes: ['light', 'dark'],
      }),
      browser,
    )
    const rules = new Set([
      'em-dash',
      'exclamation-mark',
      'emoji',
      'heading-number',
      'heading-comma',
      'many-commas',
      'alt-text',
      'text-opt-out',
      'product-name',
    ])
    expect(
      all(r)
        .filter((f) => rules.has(f.rule))
        .map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`),
    ).toEqual([])
    const adv = await audit(
      options([`${base}/dist/demo/index.html`, `${base}/dist/demo/buttons.html`], {
        widths: [1280],
        themes: ['light'],
        commaAdvice: true,
      }),
      browser,
    )
    expect(
      new Set(
        all(adv)
          .filter((f) => rules.has(f.rule))
          .map((f) => f.rule),
      ),
    ).toEqual(new Set(['heading-comma', 'many-commas']))
  }, 180_000)
})
