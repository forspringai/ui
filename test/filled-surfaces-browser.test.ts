// A person can read every link and button on a coloured surface (D-292): notice() in each tone, strip(), and barecn's alert, light and
// dark, at rest, under the pointer and focused by the keyboard. The words are 4.5:1 on the ground right under them, an edge that is all
// that says button is 3:1 on the surface around it, and a pointer or a focus is seen. Read on test/fixtures/filled-surfaces.html, with a
// console's own rules in the products' file order. Runs in Chromium (pnpm test:browser; ui-ci has no browser).

import type { Page } from 'playwright'
import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import { errorState, errorSummary, html, notice } from '../src/html.ts'
import { base, browser, options, PRODUCTS, serveAuditPages } from './helpers/audit-pages.ts'
import { type Seen, seen } from './helpers/surface-contrast.ts'

serveAuditPages()

const LAYERS =
  '@layer forspring.base, forspring.components, theme, base, components, utilities, forspring-shadcn;'
const THEMES = ['light', 'dark'] as const

async function open(
  theme: 'light' | 'dark',
  o: { product?: string; layers?: boolean },
  read: (page: Page) => Promise<void>,
): Promise<void> {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: theme,
  })
  const page = await ctx.newPage()
  try {
    const url = `${base}/test/fixtures/filled-surfaces.html`
    // a console that states its layer order in a file of its own, before the kit's
    if (o.layers)
      await page.route(url, async (route) => {
        const r = await route.fetch()
        const body = (await r.text()).replace('<head>', `<head><style>${LAYERS}</style>`)
        await route.fulfill({ response: r, body })
      })
    await page.goto(url)
    if (o.product)
      await page.evaluate((p) => {
        document.documentElement.dataset.product = p
      }, o.product)
    await read(page)
  } finally {
    await ctx.close()
  }
}

const ids = (page: Page, sel: string): Promise<string[]> =>
  page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.id), sel)

const at = (s: Seen) => `${s.id} ${s.state}`
const under45 = (rows: Seen[]) =>
  rows.filter((r) => r.words < 4.5).map((r) => `${at(r)}: ${r.words}`)
/** The states that look the same as at rest: a pointer nobody sees, or a focus with no ring 3:1 on the surface. */
const unseen = (rows: Seen[]) =>
  rows
    .filter((r) => {
      if (r.state === 'focus') return r.ring < 3
      if (r.state === 'rest') return false
      return r.look === rows.find((x) => x.id === r.id && x.state === 'rest')!.look
    })
    .map(at)
// a button with a fill of its own (primary, success, critical, warning off the amber) is seen by it; the bare icon has no edge on purpose
const noEdge = (rows: Seen[]) =>
  rows
    .filter((r) => !/-bare/.test(r.id) && r.fill < 1.5 && r.edge < 3)
    .filter((r) => !/-(default|success|critical)(-link)?$/.test(r.id))
    .map((r) => `${at(r)}: ${r.edge}`)

const BUTTONS = 'main :is(.notice, .alert, .strip) [id]:is(button, .button, .btn, .strip-action)'
const LINKS =
  ':is(.notice, .alert, .strip) a[id$="-link"]:not(.button, .btn), :is(.notice, .alert, .strip) p[id$="-text"]'

describe.each([
  ['the kit order', false],
  ["a console's layers.css", true],
])('links and buttons on a filled surface, %s (D-292)', (_, layers) => {
  for (const theme of THEMES)
    test(`${theme}: every button in every tone is read, is seen to be a button, and shows the pointer and the focus`, async () => {
      await open(theme, { layers }, async (page) => {
        const all = await ids(page, BUTTONS)
        expect(all.length).toBeGreaterThan(160)
        const rows = await seen(page, all)
        expect(under45(rows)).toEqual([])
        // an alert that is not filled stands on the card: its secondary is the page's (below)
        expect(
          noEdge(rows).filter((r) => !/^barecn-(info|error|signal)-secondary/.test(r)),
        ).toEqual([])
        expect(unseen(rows)).toEqual([])
      })
    }, 120_000)
})

test.each([
  'forspring',
  'spring',
  'sitespring',
  'dataspring',
  'appspring',
  'pulsespring',
  'flowspring',
])(
  '%s: its links, its primary button and the words around them are read on every surface, light and dark (D-292)',
  async (product) => {
    for (const theme of THEMES)
      await open(theme, { product }, async (page) => {
        const links = await ids(page, LINKS)
        expect(links.length).toBeGreaterThan(20)
        const primary = await ids(page, ':is(.notice, .alert) [id$="-default"]')
        const rows = await seen(page, [...links, ...primary])
        expect(under45(rows), theme).toEqual([])
        const controls = rows.filter((r) => !r.id.endsWith('-text'))
        expect(unseen(controls), theme).toEqual([])
        expect(
          rows
            .filter((r) => links.includes(r.id) && r.id.endsWith('-link') && !r.underlined)
            .map(at),
        ).toEqual([])
      })
  },
  120_000,
)

test('a dialog and a popover inside a warning notice keep the colours of the page (D-292)', async () => {
  for (const theme of THEMES)
    await open(theme, {}, async (page) => {
      await page.evaluate(() => {
        const inside = (at: string) =>
          `<p><a id="${at}-a" href="#x">A link</a> <button id="${at}-b" class="small ghost" type="button">Quiet</button> <button id="${at}-c" class="small danger" type="button">Delete</button></p>`
        document
          .querySelector('.notice.warning .notice-body')!
          .insertAdjacentHTML(
            'beforeend',
            `<dialog class="dialog" id="d">${inside('in')}</dialog><div popover id="p">${inside('pop')}</div>`,
          )
        document.querySelector('main')!.insertAdjacentHTML('beforeend', inside('out'))
        ;(document.getElementById('d') as HTMLDialogElement).show()
        document.getElementById('p')!.showPopover()
      })
      const colours = (id: string) =>
        page.evaluate((i) => {
          const s = getComputedStyle(document.getElementById(i)!)
          return [s.color, s.borderTopColor, s.backgroundColor].join(' ')
        }, id)
      for (const c of ['a', 'b', 'c']) {
        // a link has no border: its border colour is its text's
        const page0 = await colours(`out-${c}`)
        expect(await colours(`in-${c}`), `${theme} dialog ${c}`).toBe(page0)
        expect(await colours(`pop-${c}`), `${theme} popover ${c}`).toBe(page0)
      }
    })
}, 60_000)

test('a warning notice in a dialog is read too, and a card or a table in a warning notice keeps its own colours (D-292)', async () => {
  for (const theme of THEMES)
    await open(theme, {}, async (page) => {
      await page.evaluate(() => {
        const inside = (at: string) =>
          `<p><strong id="${at}-s">Three rows</strong> <a id="${at}-a" href="#x">A link</a> <button id="${at}-b" class="small ghost" type="button">Quiet</button> <button id="${at}-c" class="small danger" type="button">Delete</button></p>`
        const main = document.querySelector('main')!
        main.insertAdjacentHTML(
          'afterbegin',
          `<div class="notice warning"><div class="notice-body"><div class="card">${inside('card')}</div><div class="table-wrap"><table><tbody><tr><td>${inside('cell')}</td></tr></tbody></table></div></div></div><dialog class="dialog" id="d"><div class="notice warning"><div class="notice-body">${inside('in')}</div></div></dialog>`,
        )
      })
      const names = (at: string) => ['s', 'a', 'b', 'c'].map((c) => `${at}-${c}`)
      expect(under45(await seen(page, [...names('card'), ...names('cell')])), theme).toEqual([])
      await page.evaluate(() => (document.getElementById('d') as HTMLDialogElement).showModal())
      expect(under45(await seen(page, names('in'))), theme).toEqual([])
    })
}, 60_000)

test('the secondary button has an edge of 3:1 on the page and on a card in the dark theme, and none in the light one (D-292)', async () => {
  const all = ['page-secondary', 'page-secondary-link', 'card-secondary', 'card-secondary-link']
  await open('dark', {}, async (page) => {
    const rows = await seen(page, all)
    expect(
      rows.filter((r) => Math.max(r.edge, r.fill) < 3).map((r) => `${at(r)}: ${r.edge}`),
    ).toEqual([])
    expect(under45(rows)).toEqual([])
  })
  await open('light', {}, async (page) => {
    for (const r of await seen(page, all)) expect(r.edge, at(r)).toBe(1)
  })
}, 60_000)

test("the audit's contrast rule meets a link in every tone and finds nothing (D-292)", async () => {
  const r = await audit(
    options([`${base}/test/fixtures/filled-surfaces.html`], { product: 'flowspring' }),
    browser,
  )
  expect(
    r.pages
      .flatMap((p) =>
        p.findings.map((f) => `${p.theme} ${p.width} ${f.rule} ${f.selector}: ${f.value}`),
      )
      .filter((f) => /^\S+ \S+ (contrast|axe) /.test(f)),
  ).toEqual([])
}, 120_000)

// An ordinary page with the kit's files and no CSS of a product: what its plain elements take, and what a barecn part must not take (D-296).
async function plain(
  theme: 'light' | 'dark',
  width: number,
  body: string,
  read: (page: Page) => Promise<void>,
): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme })
  const page = await ctx.newPage()
  try {
    const url = `${base}/made/plain.html`
    const links = ['tokens', 'fonts', 'components', 'shadcn-theme']
      .map((f) => `<link rel="stylesheet" href="/dist/${f}.css">`)
      .join('')
    await page.route(url, (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html lang="en"><head><title>Plain</title>${links}</head><body><main class="wrap"><h1>Imports</h1>${body}</main></body></html>`,
      }),
    )
    await page.goto(url)
    await read(page)
  } finally {
    await ctx.close()
  }
}

test('on an ordinary page the primary button and a link are read under the pointer in every product, and the pointer is seen (D-296)', async () => {
  const body = `<p><a id="link" href="#x">See the rows</a></p><p class="actions"><button id="bare" type="button">Send</button><a id="kit" class="button" href="#x">Send</a><button id="btn" class="btn" type="button">Send</button><a id="btn-link" class="btn" data-variant="primary" href="#x">Send</a></p>`
  for (const theme of THEMES)
    await plain(theme, 1280, body, async (page) => {
      for (const product of PRODUCTS) {
        await page.evaluate((p) => {
          document.documentElement.dataset.product = p
        }, product)
        const rows = await seen(page, ['link', 'bare', 'kit', 'btn', 'btn-link'])
        expect(under45(rows), `${product} ${theme}`).toEqual([])
        expect(unseen(rows), `${product} ${theme}`).toEqual([])
      }
    })
}, 120_000)

test("in barecn's alert the text follows its label with the small gap, and its parts take no rule of the page (D-296)", async () => {
  const ui = 'barecn' as const
  const lang = 'en' as const
  const text = html`<p>Three rows were not read.</p>`
  const alerts = [
    ...(['info', 'success', 'warning', 'error'] as const).map((tone) =>
      notice({ ui, lang, tone, text, action: { label: 'Try again', href: '#x' } }),
    ),
    notice({ ui, lang, signal: 'warn', label: 'Late', text }),
    errorSummary({ ui, lang, errors: [{ field: 'f', message: 'Fill in the name' }] }),
    errorState({ ui, lang, text, trace: 't1', retry: { href: '#x', safe: true } }),
  ]
  const wrapped = [
    ...alerts.map(String),
    // where an alert stands must not matter
    `<div>${alerts[2]}</div>`,
    `<section>${alerts[2]}</section>`,
    `<div class="card">${alerts[2]}</div>`,
  ].join('')
  for (const width of [390, 1440])
    for (const theme of THEMES)
      await plain(theme, width, wrapped, async (page) => {
        const got = await page.evaluate(() =>
          [...document.querySelectorAll('.alert')].map((a) => {
            const label = a.querySelector(':scope > :is(strong, h2)')!
            const body = a.querySelector(':scope > section')!
            const foot = a.querySelector(':scope > footer')
            const l = getComputedStyle(label)
            return {
              gap: Math.round(
                body.getBoundingClientRect().top - label.getBoundingClientRect().bottom,
              ),
              under: Number.parseFloat(getComputedStyle(body.lastElementChild!).marginBottom),
              label: `${l.fontWeight} ${l.fontSize} ${l.fontFamily.split(',')[0]} ${l.marginBottom}`,
              foot: foot
                ? `${getComputedStyle(foot).borderTopWidth} ${getComputedStyle(foot).color === getComputedStyle(a).color}`
                : '0px true',
            }
          }),
        )
        expect(got).toHaveLength(10)
        for (const [i, g] of got.entries()) {
          expect(g.gap, `${width} ${theme} alert ${i}`).toBeGreaterThanOrEqual(0)
          expect(g.gap, `${width} ${theme} alert ${i}`).toBeLessThanOrEqual(8)
          expect(g, `${width} ${theme} alert ${i}`).toMatchObject({
            under: 0,
            label: '600 15px Archivo 0px',
            foot: '0px true',
          })
        }
      })
}, 60_000)

test('an hr is one line in the border role with the flow step on both sides; one inside [data-kit] or with a class of its own is left alone (D-296)', async () => {
  const p = '<p>Three rows were not read.</p>'
  const body = `<div id="in-main">${p}<hr id="a">${p}</div>${p}<hr id="b">${p}<div class="card">${p}<hr id="c">${p}</div><div style="display:flex;flex-direction:column">${p}<hr id="d">${p}</div><hr id="own" class="mine"><div data-kit><hr id="kit"><div data-forspring-ui><hr id="island"></div></div>`
  for (const theme of THEMES)
    await plain(theme, 1280, body, async (page) => {
      const got = await page.evaluate(() => {
        const probe = document.createElement('span')
        probe.style.color = 'var(--border)'
        document.body.append(probe)
        const border = getComputedStyle(probe).color
        return Object.fromEntries(
          [...document.querySelectorAll('hr')].map((h) => {
            const s = getComputedStyle(h)
            const r = h.getBoundingClientRect()
            const box = (e: Element | null) => e?.getBoundingClientRect()
            return [
              h.id,
              {
                line: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor === border} ${s.borderBottomWidth} ${s.borderInlineStartWidth}`,
                height: r.height,
                full: Math.abs(r.width - h.parentElement!.clientWidth) < 60,
                above: Math.round(r.top - (box(h.previousElementSibling)?.bottom ?? r.top)),
                below: Math.round((box(h.nextElementSibling)?.top ?? r.bottom) - r.bottom),
              },
            ]
          }),
        )
      })
      const line = { line: '1px solid true 0px 0px', height: 1, full: true }
      for (const id of ['a', 'b', 'c'])
        expect(got[id], `${theme} ${id}`).toEqual({ ...line, above: 24, below: 24 })
      // in a flex column margins do not collapse, and the browser's auto margins made the line nothing
      expect(got.d, theme).toMatchObject(line)
      expect(got.island, theme).toMatchObject(line)
      for (const id of ['own', 'kit']) expect(got[id]!.line, `${theme} ${id}`).toContain('inset')
    })
}, 60_000)
