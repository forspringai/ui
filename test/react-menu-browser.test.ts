// Menu (D-165) and Tabs in Chromium: what happy-dom cannot show, because it has no layout and no popover. The real component
// (src/react-menu.ts, src/react-tabs.ts) on the kit's CSS: a row menu in a scrolling table frame opens in the top layer under
// its trigger with the start edges lined up (the frame does not clip it); a trigger near the window bottom flips the panel
// above; a trigger at the right edge lines it up on its end edge; the panel never leaves the window at 1280 and 380 px;
// Escape closes and focus is back on the trigger; Tab closes and moves on; a press outside closes; Tabs: the arrow keys move
// and choose, and only the chosen tab is in the Tab order. The panel's place is src/roving.ts placePanel, tested as a
// function in test/roving.test.ts; here it is the component that calls it, in a real window.
// Needs Chromium; excluded from test:ci (package.json) and run with the other browser tests. The page is
// test/helpers/react-page.ts, shared with test/react-dialog-browser.test.ts.

import type { Server } from 'node:http'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { serveReactPage } from './helpers/react-page.ts'

// The app: a row menu in a table frame that scrolls (the frame is shorter than the panel), a menu fixed near the window
// bottom, one fixed at the right edge, a plain one with a button after it (Tab) and a button elsewhere (a press outside),
// and a Tabs of three.
const APP = `
import { Menu, MenuTrigger, MenuItem, MenuSeparator } from '/src/react-menu.ts'
import { Tabs, TabList, Tab, TabPanel } from '/src/react-tabs.ts'
const R = window.__req('react')
const h = R.createElement
const { createRoot } = window.__req('react-dom/client')
window.log = { select: [], change: [] }
function M(props) {
  const [open, setOpen] = R.useState(false)
  return h(Menu, { open, onOpenChange: (o) => { window.log.change.push([props.id, o]); setOpen(o) }, onSelect: (v) => window.log.select.push(v) },
    h(MenuTrigger, { id: props.id, className: props.className, 'aria-label': props.label, 'data-m': props.id }, props.text),
    h(MenuItem, { value: 'open' }, 'Open the whole record'),
    h(MenuItem, { value: 'rename' }, 'Rename this record'),
    h(MenuItem, { value: 'copy' }, 'Duplicate this record'),
    h(MenuSeparator),
    h(MenuItem, { value: 'delete', destructive: true }, 'Delete this record'))
}
function T() {
  const [v, setV] = R.useState('one')
  return h(Tabs, { value: v, onValueChange: setV },
    h(TabList, { 'aria-label': 'Sections' },
      h(Tab, { 'data-m': 't-one', value: 'one' }, 'One'),
      h(Tab, { 'data-m': 't-two', value: 'two' }, 'Two'),
      h(Tab, { 'data-m': 't-three', value: 'three' }, 'Three')),
    h(TabPanel, { value: 'one' }, 'First'),
    h(TabPanel, { value: 'two' }, 'Second'),
    h(TabPanel, { value: 'three' }, 'Third'))
}
function App() {
  return h('div', null,
    h('div', { id: 'frame', style: { overflow: 'auto', height: '110px', maxWidth: '100%', border: '1px solid var(--border)' } },
      h('table', null,
        h('tbody', null,
          ['a', 'b', 'c', 'd', 'e'].map((k) => h('tr', { key: k },
            h('td', null, 'Row ' + k),
            h('td', null, k === 'a' ? h(M, { id: 'row', className: 'ghost small icon-only row-menu', label: 'Row actions', text: '...' }) : null)))))),
    h('div', { style: { position: 'fixed', bottom: '8px', left: '16px' } }, h(M, { id: 'bottom', text: 'Actions' })),
    h('div', { style: { position: 'fixed', top: '240px', right: '16px' } }, h(M, { id: 'right', text: 'Act' })),
    h('div', { style: { marginTop: '24px' } },
      h(M, { id: 'plain', text: 'More' }),
      h('button', { id: 'after', type: 'button' }, 'After')),
    h('button', { id: 'outside', type: 'button', style: { position: 'fixed', top: '8px', left: '640px' } }, 'Outside'),
    h(T))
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
  ;({ server, base } = await serveReactPage('Menu', 'en'))
  browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  })
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(`${base}/__react/`)
  await page.addScriptTag({ type: 'module', content: APP })
  await page.waitForFunction(() => (window as unknown as { rendered?: boolean }).rendered === true)
  await page.waitForSelector('[data-m="row"]')
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await new Promise((ok) => server?.close(ok))
})

type Rect = {
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
}
const rectOf = (sel: string): Promise<Rect> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    }
  }, sel)
// The trigger's id is the component's own (useId), so the test marks each trigger with data-m; its panel is named by it.
const trig = (m: string) => `[data-m="${m}"]`
const activeId = () =>
  page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null
    return a?.dataset.m || a?.id || a?.textContent || ''
  })
const panel = (m: string) =>
  page.evaluate((s) => `[role="menu"][aria-labelledby="${document.querySelector(s)!.id}"]`, trig(m))

async function open(id: string): Promise<string> {
  await page.click(trig(id))
  const sel = await panel(id)
  await page.waitForSelector(`${sel}:popover-open`)
  return sel
}

async function popoverOpen(sel: string): Promise<boolean> {
  return page.evaluate((s) => document.querySelector(s)!.matches(':popover-open'), sel)
}

describe('Menu in Chromium', () => {
  test('a row menu in a scrolling table frame opens in the top layer under its trigger, start edges lined up', async () => {
    const sel = await open('row')
    const t = await rectOf(trig('row'))
    const p = await rectOf(sel)
    const f = await rectOf('#frame')
    expect(await popoverOpen(sel)).toBe(true)
    expect(
      await page.evaluate((s) => getComputedStyle(document.querySelector(s)!).position, sel),
    ).toBe('fixed')
    expect(p.top).toBeGreaterThan(t.bottom - 0.5)
    expect(p.top - t.bottom).toBeLessThan(16)
    expect(Math.abs(p.left - t.left)).toBeLessThan(1)
    expect(await page.getAttribute(sel, 'data-side')).toBe('below')
    // longer than the frame it came from, and not cut by it: the frame's overflow does not reach the top layer
    expect(p.bottom).toBeGreaterThan(f.bottom)
    const hit = await page.evaluate(
      ({ s, x, y }) => document.elementFromPoint(x, y)?.closest(s) !== null,
      { s: sel, x: p.left + p.width / 2, y: p.bottom - 6 },
    )
    expect(hit).toBe(true)
    expect(await page.getAttribute(trig('row'), 'aria-expanded')).toBe('true')
    await page.keyboard.press('Escape')
  })

  test('a trigger near the window bottom flips the panel above it', async () => {
    const sel = await open('bottom')
    const t = await rectOf(trig('bottom'))
    const p = await rectOf(sel)
    expect(await page.getAttribute(sel, 'data-side')).toBe('above')
    expect(p.bottom).toBeLessThanOrEqual(t.top + 0.5)
    expect(t.top - p.bottom).toBeLessThan(16)
    expect(p.top).toBeGreaterThanOrEqual(0)
    expect(Math.abs(p.left - t.left)).toBeLessThan(1)
    await page.keyboard.press('Escape')
  })

  test('a trigger at the right edge lines the panel up on its end edge', async () => {
    const sel = await open('right')
    const t = await rectOf(trig('right'))
    const p = await rectOf(sel)
    expect(p.width).toBeGreaterThan(t.width)
    expect(Math.abs(p.right - t.right)).toBeLessThan(1)
    expect(p.right).toBeLessThanOrEqual(1280)
    await page.keyboard.press('Escape')
  })

  for (const width of [1280, 380]) {
    test(`the panel never leaves the window at ${width} px`, async () => {
      await page.setViewportSize({ width, height: 800 })
      for (const id of ['row', 'bottom', 'right', 'plain']) {
        const sel = await open(id)
        const p = await rectOf(sel)
        const view = await page.evaluate(() => ({
          w: document.documentElement.clientWidth,
          h: window.innerHeight,
        }))
        expect(p.left, `${id} left at ${width}`).toBeGreaterThanOrEqual(0)
        expect(p.top, `${id} top at ${width}`).toBeGreaterThanOrEqual(0)
        expect(p.right, `${id} right at ${width}`).toBeLessThanOrEqual(view.w)
        expect(p.bottom, `${id} bottom at ${width}`).toBeLessThanOrEqual(view.h)
        await page.keyboard.press('Escape')
      }
      await page.setViewportSize({ width: 1280, height: 800 })
    })
  }

  test('Escape closes it and focus is back on the trigger', async () => {
    const sel = await open('plain')
    expect(await activeId()).toBe('Open the whole record')
    await page.keyboard.press('Escape')
    expect(await popoverOpen(sel)).toBe(false)
    expect(await page.getAttribute(trig('plain'), 'aria-expanded')).toBe('false')
    expect(await activeId()).toBe('plain')
  })

  test('Tab closes it and moves on from the trigger', async () => {
    const sel = await open('plain')
    await page.keyboard.press('Tab')
    expect(await popoverOpen(sel)).toBe(false)
    expect(await activeId()).toBe('after')
  })

  test('a press outside closes it and leaves focus where the press put it', async () => {
    const sel = await open('plain')
    await page.click('#outside')
    expect(await popoverOpen(sel)).toBe(false)
    expect(await activeId()).toBe('outside')
  })

  test('choosing an item tells the parent, closes, and focus is back on the trigger', async () => {
    const sel = await open('plain')
    await page.click(`${sel} [role="menuitem"]:nth-of-type(2)`)
    expect(await popoverOpen(sel)).toBe(false)
    expect(
      await page.evaluate(() => (window as unknown as { log: { select: string[] } }).log.select),
    ).toEqual(['rename'])
    expect(await activeId()).toBe('plain')
  })
})

describe('Tabs in Chromium', () => {
  const tabbable = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[role="tab"]')]
        .filter((t) => t.tabIndex >= 0)
        .map((t) => (t as HTMLElement).dataset.m),
    )
  const selected = () =>
    page.evaluate(
      () => document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.dataset.m,
    )

  test('only the chosen tab is in the Tab order', async () => {
    expect(await tabbable()).toEqual(['t-one'])
    expect(await selected()).toBe('t-one')
  })

  test('the arrow keys move and choose, wrap, and the Tab order follows', async () => {
    await page.focus('[data-m="t-one"]')
    await page.keyboard.press('ArrowRight')
    expect(await activeId()).toBe('t-two')
    expect(await selected()).toBe('t-two')
    expect(await tabbable()).toEqual(['t-two'])
    expect(await page.isVisible('[role="tabpanel"]:not([hidden])')).toBe(true)
    expect(await page.textContent('[role="tabpanel"]:not([hidden])')).toBe('Second')
    await page.keyboard.press('End')
    expect(await selected()).toBe('t-three')
    await page.keyboard.press('ArrowRight')
    expect(await selected()).toBe('t-one')
    await page.keyboard.press('ArrowLeft')
    expect(await selected()).toBe('t-three')
    expect(await tabbable()).toEqual(['t-three'])
  })

  test('React reported no error', () => {
    expect(errors).toEqual([])
  })
})
