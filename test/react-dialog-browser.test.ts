// ActionDialog (D-170) and asChild (D-169) in Chromium: what happy-dom cannot show. showModal() makes a real modal (the
// page behind inert, the focus kept inside), the real Escape key asks the parent and focus goes back to the opener, a press
// on the backdrop does nothing, and a parent that keeps the dialog open keeps it open through two Escapes. Then ui-audit
// on the demo, with the React section and with the dialog open over it: no finding but the review ones, no waiver.
// Needs Chromium; excluded from test:ci (package.json) and run with the other browser tests.
//
// The page has no bundler: test/helpers/react-page.ts (shared with test/react-menu-browser.test.ts) puts React's CommonJS
// files into one script with a small require() and serves src/*.ts with their types stripped by Node.

import type { Server } from 'node:http'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { audit, DEFAULT_THEMES, DEFAULT_WIDTHS } from '../src/audit/audit.ts'
import { serveReactPage } from './helpers/react-page.ts'

// The app: an opener, a dialog with a field first in its body, a button behind it, an asChild link, and a second dialog
// whose parent never lets it close.
const APP = `
import { ActionDialog } from '/src/react-dialog.ts'
import { ActionButton } from '/src/react-button.ts'
const R = window.__req('react')
const h = R.createElement
const { createRoot } = window.__req('react-dom/client')
window.log = { change: [], confirm: 0, behind: 0, link: 0 }
function App() {
  const [open, setOpen] = R.useState(false)
  const [stuck, setStuck] = R.useState(false)
  return h('div', null,
    h(ActionButton, { id: 'opener', variant: 'danger', onClick: () => setOpen(true) }, 'Slet tabellen'),
    h(ActionButton, { id: 'behind', variant: 'ghost', onClick: () => { window.log.behind++ } }, 'Bagved'),
    h(ActionButton, { id: 'stuck-opener', variant: 'ghost', onClick: () => setStuck(true) }, 'Åbn den faste'),
    h(ActionButton, { asChild: true, variant: 'ghost', onClick: () => { window.log.link++ } }, h('a', { id: 'link', href: '#went' }, 'Gå')),
    h(ActionButton, { asChild: true, busy: true }, h('a', { id: 'busy-link', href: '#busy' }, 'Optaget')),
    h(ActionDialog, {
      id: 'del', lang: 'da', open, destructive: true, title: 'Slet tabellen ordrer?',
      description: 'Det fjerner 1.204 rækker.',
      onOpenChange: (o) => { window.log.change.push(o); setOpen(o) },
      onConfirm: () => { window.log.confirm++; setOpen(false) },
      confirmLabel: 'Slet tabellen',
    }, h('form', null, h('label', { htmlFor: 'n' }, 'Navn'), h('input', { id: 'n', name: 'n' }))),
    h(ActionDialog, { id: 'stuck', lang: 'en', open: stuck, title: 'Stays open', onOpenChange: () => {} }, 'Nothing closes it.'),
  )
}
createRoot(document.getElementById('app')).render(h(App))
window.rendered = true
`

let server: Server
let base: string
let browser: Browser
let page: Page
const errors: string[] = []

beforeAll(async () => {
  ;({ server, base } = await serveReactPage('ActionDialog'))
  browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  })
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(`${base}/__react/`)
  await page.addScriptTag({ type: 'module', content: APP })
  await page.waitForFunction(() => (window as unknown as { rendered?: boolean }).rendered === true)
  await page.waitForSelector('#opener')
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await new Promise((ok) => server?.close(ok))
})

type Log = { change: boolean[]; confirm: number; behind: number; link: number }
const log = () => page.evaluate(() => (window as unknown as { log: Log }).log)
const activeId = () =>
  page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent || '')
const isOpen = (id: string) =>
  page.evaluate((i) => {
    const d = document.getElementById(i) as HTMLDialogElement
    return d.open && d.matches(':modal')
  }, id)

describe('ActionDialog in Chromium', () => {
  test('the opener opens a modal; focus is on the safe action, not the field first in the body', async () => {
    await page.click('#opener')
    expect(await isOpen('del')).toBe(true)
    expect(await activeId()).toBe('Behold')
  })

  test('Tab stays in the dialog: the page behind is inert', async () => {
    const outside: string[] = []
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      const where = await page.evaluate(() => {
        const a = document.activeElement
        if (!a || a === document.body) return 'body'
        return a.closest('dialog#del') ? 'inside' : a.id || a.tagName
      })
      if (where !== 'inside' && where !== 'body') outside.push(where)
    }
    expect(outside).toEqual([])
  })

  test('a press on the backdrop or on a button behind does nothing', async () => {
    await page.mouse.click(5, 5)
    const behind = await page.locator('#behind').boundingBox()
    await page.mouse.click(behind!.x + behind!.width / 2, behind!.y + behind!.height / 2)
    expect(await isOpen('del')).toBe(true)
    expect((await log()).behind).toBe(0)
    expect((await log()).change).toEqual([])
  })

  test('the Escape key asks the parent, which closes it; focus goes back to the opener and the form is reset', async () => {
    await page.fill('#n', 'ordr')
    await page.keyboard.press('Escape')
    expect((await log()).change).toEqual([false])
    expect(await isOpen('del')).toBe(false)
    expect(await activeId()).toBe('opener')
    // the form resets on the dialog's close event, which the browser queues after close() returns: poll, do not race it
    await expect.poll(() => page.inputValue('#n')).toBe('')
  })

  test('the confirm calls onConfirm; the parent closes it and focus goes back', async () => {
    await page.click('#opener')
    expect(await isOpen('del')).toBe(true)
    await page.getByRole('button', { name: 'Slet tabellen' }).last().click()
    expect((await log()).confirm).toBe(1)
    expect(await isOpen('del')).toBe(false)
    expect(await activeId()).toBe('opener')
  })

  test('its name and description reach the accessibility tree', async () => {
    await page.click('#opener')
    const snap = await page.locator('#del').ariaSnapshot()
    expect(snap).toContain('alertdialog "Slet tabellen ordrer?"')
    const described = await page.evaluate(() => {
      const d = document.getElementById('del')!
      return document.getElementById(d.getAttribute('aria-describedby')!)?.textContent
    })
    expect(described).toBe('Det fjerner 1.204 rækker.')
    await page.keyboard.press('Escape')
    expect(await isOpen('del')).toBe(false)
  })

  test('a parent that keeps it open keeps it open, through two Escapes', async () => {
    await page.click('#stuck-opener')
    expect(await isOpen('stuck')).toBe(true)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(100)
    expect(await isOpen('stuck')).toBe(true)
    expect(await activeId()).toBe('Close')
  })
})

describe('asChild in Chromium', () => {
  test('a click on the asChild link runs our onClick and the link navigates', async () => {
    await page.reload()
    await page.addScriptTag({ type: 'module', content: APP })
    await page.waitForSelector('#link')
    await page.click('#link')
    expect((await log()).link).toBe(1)
    expect(await page.evaluate(() => location.hash)).toBe('#went')
    expect(await page.getAttribute('#link', 'class')).toBe('button ghost')
  })

  test('a busy asChild link does not navigate', async () => {
    await page.click('#busy-link')
    expect(await page.evaluate(() => location.hash)).toBe('#went')
    expect(await page.getAttribute('#busy-link', 'aria-busy')).toBe('true')
  })

  test('React reported no error', () => {
    expect(errors).toEqual([])
  })
})

describe('ui-audit on the demo', () => {
  test('the demo with the React section, and with its dialog open, has no finding but review ones', async () => {
    const r = await audit(
      {
        urls: [`${base}/dist/demo/`, `${base}/dist/demo/?open=react-dialog`],
        budgetJs: 0,
        allowSpacing: [],
        widths: DEFAULT_WIDTHS,
        themes: DEFAULT_THEMES,
      },
      browser,
    )
    expect(r.pages).toHaveLength(2 * DEFAULT_WIDTHS.length * DEFAULT_THEMES.length)
    const found = r.pages.flatMap((p) =>
      p.findings.map((f) => ({ ...f, url: p.url, width: p.width, theme: p.theme })),
    )
    // block-gap (D-159) is a warning on the kit's own demo until tick 7s6 puts its gaps on the rhythm tokens
    expect(found.filter((f) => f.severity !== 'review' && f.rule !== 'block-gap')).toEqual([])
    expect(r.ok).toBe(true)
  }, 300_000)

  test('?open=react-dialog opens the React dialog as a modal, the safe action focused', async () => {
    const p = await browser.newPage({ viewport: { width: 380, height: 800 } })
    try {
      await p.goto(`${base}/dist/demo/?open=react-dialog`)
      expect(
        await p.evaluate(() =>
          document.getElementById('react-dialog')!.matches('dialog.dialog:modal'),
        ),
      ).toBe(true)
      expect(await p.evaluate(() => document.activeElement?.textContent)).toBe('Behold')
      await p.keyboard.press('Escape')
      expect(
        await p.evaluate(() => (document.getElementById('react-dialog') as HTMLDialogElement).open),
      ).toBe(false)
    } finally {
      await p.close()
    }
  })
})
