// setUi() and the per-call `ui` option on table(), tag() and notice() (D-244). Default 'kit' stays byte-identical.

import { afterEach, describe, expect, test } from 'vitest'
import { notice, setUi, table, tag } from '../src/html.ts'

afterEach(() => setUi('kit'))

const tbl = { label: 'Orders', columns: [{ label: 'Order' }], rows: [['#1']] }

describe('tag()', () => {
  test('kit is byte-identical', () => {
    expect(String(tag('A'))).toBe('<span class="tag">A</span>')
    expect(String(tag('A', 'primary'))).toBe('<span class="tag primary">A</span>')
    expect(String(tag('A', 'danger'))).toBe('<span class="tag danger">A</span>')
    expect(String(tag('A', 'success', { ui: 'kit' }))).toBe('<span class="tag success">A</span>')
  })
  test.each([
    [undefined, 'outline'],
    ['primary', undefined],
    ['success', 'success'],
    ['warning', 'warning'],
    ['danger', 'destructive'],
  ] as const)('barecn %s', (tone, v) => {
    const out = `<span class="badge"${v ? ` data-variant="${v}"` : ''}>A</span>`
    expect(String(tag('A', tone, { ui: 'barecn' }))).toBe(out)
    setUi('barecn')
    expect(String(tag('A', tone))).toBe(out)
    expect(String(tag('A', tone, { ui: 'kit' }))).toContain('class="tag')
  })
})

describe('table()', () => {
  test('kit is byte-identical', () => {
    expect(String(table(tbl))).toBe(
      '<div class="table-wrap" role="region" aria-label="Orders" tabindex="0"><table><thead><tr><th scope="col">Order</th></tr></thead><tbody><tr><td>#1</td></tr></tbody></table></div>',
    )
  })
  test('barecn puts class table on the table, per call and by default', () => {
    expect(String(table({ ...tbl, ui: 'barecn' }))).toContain('<table class="table"><thead>')
    setUi('barecn')
    expect(String(table(tbl))).toContain('<table class="table">')
    expect(String(table({ ...tbl, ui: 'kit' }))).toContain('<table><thead>')
  })
})

describe('notice()', () => {
  test('kit is byte-identical', () => {
    expect(String(notice({ tone: 'error', text: 'Bad', lang: 'en' }))).toMatch(
      /^<div class="notice error" role="alert"><svg.*<\/svg><div class="notice-body"><span class="notice-label">Error<\/span>Bad<\/div><\/div>$/,
    )
    expect(String(notice({ text: 'Hi', lang: 'en', ui: 'kit' }))).toContain(
      '<div class="notice" role="status">',
    )
  })
  test.each([
    ['info', undefined, 'status', 'Note'],
    ['success', 'success', 'status', 'Done'],
    ['warning', 'warning', 'alert', 'Warning'],
    ['error', 'destructive', 'alert', 'Error'],
  ] as const)('barecn %s', (tone, v, role, label) => {
    const out = String(notice({ tone, text: 'Body', lang: 'en', ui: 'barecn' }))
    expect(
      out.startsWith(`<div class="alert"${v ? ` data-variant="${v}"` : ''} role="${role}"><svg`),
    ).toBe(true)
    expect(out).toContain(`</svg><strong>${label}</strong><section>Body</section></div>`)
    expect(out).not.toContain('notice')
  })
  test('title, ref and action; setUi default', () => {
    setUi('barecn')
    const out = String(
      notice({
        tone: 'error',
        title: 'T',
        text: 'Body',
        ref: 'abc',
        lang: 'en',
        action: { label: 'Go', href: '/x' },
      }),
    )
    expect(out).toContain('<section><p><strong>T</strong></p>Body')
    expect(out).toContain(
      '<footer><a class="btn" data-variant="destructive" data-size="sm" href="/x">Go</a></footer>',
    )
  })
  test('signal has no variant', () => {
    const out = String(notice({ signal: 'down', text: 'Down', label: 'Live', ui: 'barecn' }))
    expect(out).toMatch(/^<div class="alert" role="alert">/)
    expect(out).toContain('<strong>Live</strong><section>Down</section>')
  })
})
