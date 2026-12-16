// ActionButton in a real browser (D-169): onClick fires once on a click, never on a disabled button, never on a busy one
// (a busy submit does not submit its form either), the ref reaches the <button>, and data-* and aria-* land on it.
// renderToStaticMarkup cannot click, so test/react-button.test.ts only compares markup. Needs Chromium; excluded from
// test:ci (package.json) and run on GitHub with the other browser tests.
//
// The page has no bundler: React's own CommonJS files go into one script with a small require(), and
// src/react-button.ts (its types stripped by Node) is served as a module whose `react` import is mapped to that React.

import { readFileSync } from 'node:fs'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { join } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { afterAll, beforeAll, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const nodeRequire = createRequire(import.meta.url)
const ORIGIN = 'http://react-button.test'

/** React, react-dom and what they require, as one script with a require() of its own: window.__req(name). */
function reactBundle(): string {
  const mods = new Map<string, { code: string; deps: Record<string, string> }>()
  const visit = (file: string): string => {
    if (mods.has(file)) return file
    const code = readFileSync(file, 'utf8')
    const entry = { code, deps: {} as Record<string, string> }
    mods.set(file, entry)
    const req = createRequire(file)
    for (const m of code.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g))
      entry.deps[m[1]!] = visit(req.resolve(m[1]!))
    return file
  }
  const entries = {
    react: visit(nodeRequire.resolve('react')),
    'react-dom': visit(nodeRequire.resolve('react-dom')),
    'react-dom/client': visit(nodeRequire.resolve('react-dom/client')),
  }
  const defs = [...mods].map(
    ([file, { code, deps }]) =>
      `${JSON.stringify(file)}:[function(module,exports,require){${code}\n},${JSON.stringify(deps)}]`,
  )
  return `var process={env:{NODE_ENV:'production'}};(function(){
var defs={${defs.join(',')}},cache={},entries=${JSON.stringify(entries)};
function load(id){if(cache[id])return cache[id].exports;var d=defs[id],m=cache[id]={exports:{}};
d[0](m,m.exports,function(s){return load(d[1][s])});return m.exports}
window.__req=function(n){return load(entries[n])}})();`
}

const PAGE = `<!doctype html><meta charset="utf-8">
<script type="importmap">{"imports":{"react":"${ORIGIN}/react.js"}}</script>
<script>${reactBundle()}</script>
<div id="app"></div>`

let browser: Browser
let page: Page
const errors: string[] = []

beforeAll(async () => {
  browser = await chromium.launch()
  page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname
    const js = (body: string) => route.fulfill({ contentType: 'text/javascript', body })
    if (path === '/react.js')
      return js(
        'export const { Children, cloneElement, createElement, isValidElement, version } = window.__req("react")',
      )
    if (path === '/react-button.js')
      return js(stripTypeScriptTypes(readFileSync(join(root, 'src', 'react-button.ts'), 'utf8')))
    if (path === '/ui-mode.ts')
      return js(stripTypeScriptTypes(readFileSync(join(root, 'src', 'ui-mode.ts'), 'utf8')))
    return route.fulfill({ contentType: 'text/html', body: PAGE })
  })
  await page.goto(`${ORIGIN}/`)
  // A module script as a string: vite would rewrite a dynamic import() inside a function the test sends over.
  await page.addScriptTag({
    type: 'module',
    content: `
import { ActionButton } from '${ORIGIN}/react-button.js'
const h = window.__req('react').createElement
const { flushSync } = window.__req('react-dom')
const { createRoot } = window.__req('react-dom/client')
window.hits = { ok: 0, off: 0, busy: 0, submit: 0, formSubmit: 0 }
window.ref = { current: null }
const count = (k) => () => { window.hits[k]++ }
flushSync(() => createRoot(document.getElementById('app')).render(
  h('div', null,
    h(ActionButton, { id: 'ok', ref: window.ref, onClick: count('ok'), 'data-x': '1', 'aria-describedby': 'why', className: 'mine' }, 'Gem'),
    h(ActionButton, { id: 'off', disabled: true, onClick: count('off') }, 'Gem'),
    h(ActionButton, { id: 'busy', busy: true, onClick: count('busy') }, 'Gem'),
    h('form', { id: 'f', onSubmit: (e) => { e.preventDefault(); window.hits.formSubmit++ } },
      h(ActionButton, { id: 'sub', type: 'submit', onClick: count('submit') }, 'Send'),
      h(ActionButton, { id: 'subbusy', type: 'submit', busy: true }, 'Send'),
    ),
  ),
))
window.rendered = true
`,
  })
  await page.waitForFunction(() => (window as unknown as { rendered?: boolean }).rendered === true)
}, 60_000)

afterAll(async () => {
  await browser?.close()
})

const hits = () => page.evaluate(() => (window as unknown as { hits: Record<string, number> }).hits)

test('a click fires onClick once', async () => {
  await page.click('#ok')
  expect((await hits()).ok).toBe(1)
})

test('a disabled button does not fire onClick', async () => {
  expect(await page.locator('#off').isDisabled()).toBe(true)
  await page.evaluate(() => document.getElementById('off')?.click())
  await page.click('#off', { force: true })
  expect((await hits()).off).toBe(0)
})

test('a busy button does not fire onClick, is not disabled and says it is busy', async () => {
  const b = page.locator('#busy')
  expect(await b.getAttribute('aria-busy')).toBe('true')
  expect(await b.isDisabled()).toBe(false)
  expect(await b.locator('.spinner').count()).toBe(1)
  await b.click()
  await b.focus()
  await page.keyboard.press('Enter')
  expect((await hits()).busy).toBe(0)
})

test('a submit button submits its form, a busy one does not', async () => {
  await page.click('#sub')
  expect(await hits()).toMatchObject({ submit: 1, formSubmit: 1 })
  await page.click('#subbusy')
  expect((await hits()).formSubmit).toBe(1)
})

test('the ref is the <button>, data-* and aria-* and className reach it', async () => {
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { ref: { current: unknown } }).ref.current ===
        document.getElementById('ok'),
    ),
  ).toBe(true)
  const b = page.locator('#ok')
  expect(await b.getAttribute('data-x')).toBe('1')
  expect(await b.getAttribute('aria-describedby')).toBe('why')
  expect(await b.getAttribute('class')).toBe('mine')
  expect(await b.getAttribute('type')).toBe('button')
})

test('React reported no error', () => {
  expect(errors).toEqual([])
})
