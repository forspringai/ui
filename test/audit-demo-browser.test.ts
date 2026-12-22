// The design audit over the built demo, for every product: it must pass.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit, NO_ANCHOR } from '../src/audit/audit.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

describe('the demo page', () => {
  test('passes at 1280 and 380 px, light and dark, with no --allow-spacing (D-14)', async () => {
    const r = await audit(options([`${base}/dist/demo/`]), browser)
    expect(r.pages.map((p) => `${p.width} ${p.theme}`)).toEqual([
      '1280 light',
      '1280 dark',
      '380 light',
      '380 dark',
    ])
    // No warnings either: every colour on the demo is a token or a shade components.css mixes.
    expect(all(r).filter((f) => f.severity !== 'review')).toEqual([])
    expect(r.ok).toBe(true)
    // The tables' edge shadows are no-repeat images narrower than the table: measured on the card, no review (D-214).
    expect(all(r)).toEqual([])
  }, 120_000)

  // The standard pages around signing in (D-17), in DataSpring's bar with its org, products and person.
  test('the standard pages pass: choose an org, and a refusal with who can fix it', async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/pages/choose-org.da.html`,
          `${base}/dist/demo/pages/refused-product_off.en.html`,
        ],
        { product: 'dataspring' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    expect(all(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 120_000)

  // The record (D-41, D-69): one form, its actions in one row from actions(). No finding at all, the
  // five layout rules' warnings included.
  test('the regression page passes, layout rules too, both widths and themes', async () => {
    const r = await audit(
      options([`${base}/dist/demo/pages/lead.en.html`], { product: 'appspring' }),
      browser,
    )
    expect(r.pages).toHaveLength(4)
    expect(all(r)).toEqual([])
  }, 120_000)

  // Without anchor positioning (Firefox today) the menus take the fallback; the probe opens each one
  // and popover-anchor still finds nothing: next to its trigger, inside the window (D-41).
  // The rewrite must really drop the anchored block: in the browser the replacement is unsupported, and
  // an opened menu has no position-area (0.27.1's custom-property condition was true, so this measured
  // the anchored menus; lead-bench found it). The served page is checked against the plain one.
  test('the forced fallback is in force: the condition is unsupported and an open menu has no position-area', async () => {
    const page = await browser.newPage({ viewport: { width: 380, height: 800 } })
    try {
      const area = async (url: string) => {
        await page.goto(url)
        return page.evaluate(() => {
          const d = document.querySelector<HTMLDetailsElement>('details.product-switcher')!
          d.open = true
          return getComputedStyle(d.querySelector('.bar-panel')!).getPropertyValue('position-area')
        })
      }
      expect(await page.evaluate((c) => CSS.supports(c), NO_ANCHOR)).toBe(false)
      expect(await area(`${base}/dist/demo/pages/lead.en.html`)).not.toBe('none')
      expect(await area(`${base}/no-anchor/dist/demo/pages/lead.en.html`)).toBe('none')
    } finally {
      await page.close()
    }
  })

  test('without anchor positioning the menus still open at their trigger', async () => {
    const r = await audit(
      options(
        [
          `${base}/no-anchor/dist/demo/pages/lead.en.html`,
          `${base}/no-anchor/dist/demo/?product=appspring`,
        ],
        { product: 'appspring' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    // As on the demo test: no finding, the tables' edge shadows included (D-214). No layout finding, popover-anchor included.
    expect(all(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 180_000)

  // The confirm page with no script (D-23), and the dialog open over the demo.
  test('the confirm page and the open dialog pass', async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/pages/delete-site.en.html`,
          `${base}/dist/demo/?product=sitespring&open=delete-site`,
        ],
        { product: 'sitespring', themes: ['light'] },
      ),
      browser,
    )
    expect(all(r).filter((f) => f.severity !== 'review')).toEqual([])
  }, 120_000)

  // Connect an agent (D-19), in SiteSpring's bar, with the copy buttons' script run.
  test('the connect panel passes, in Danish and English', async () => {
    const r = await audit(
      options(
        [`${base}/dist/demo/pages/connect.da.html`, `${base}/dist/demo/pages/connect.en.html`],
        { product: 'sitespring' },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    expect(all(r)).toEqual([])
    expect(r.ok).toBe(true)
  }, 120_000)

  // The approval page (D-148): approval() with details, grouped changes and undo, segmented() and revisions(), in AppSpring's
  // bar. No finding at all, the basics (hit-area, looks-like-control, the row rules) as errors, at a phone's 390 and 1440.
  test('the approval page passes, in Danish and English, 390 and 1440, light and dark, basics as errors', async () => {
    const r = await audit(
      options(
        [`${base}/dist/demo/pages/approval.da.html`, `${base}/dist/demo/pages/approval.en.html`],
        { product: 'appspring', widths: [390, 1440], basicsError: true },
      ),
      browser,
    )
    expect(r.pages).toHaveLength(8)
    expect(
      all(r).map((f) => `${f.rule} ${f.selector} @${f.width} ${f.theme}: ${f.value ?? ''}`),
    ).toEqual([])
    expect(r.ok).toBe(true)
  }, 180_000)
})
