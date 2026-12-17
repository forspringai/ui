// setUi() and the per-call `ui` option on field(), errorSummary(), errorState(), removableTag() and pagination() (D-245).
// Default 'kit' stays byte-identical.

import { afterEach, describe, expect, test } from 'vitest'
import {
  type ErrorSummaryOptions,
  errorState,
  errorSummary,
  field,
  pagination,
  removableTag,
  setUi,
} from '../src/html.ts'

afterEach(() => setUi('kit'))

const rm = { label: 'Remove Chef from Carla', name: 'role', value: 'chef' }
const X = /<svg.*?<\/svg>/

describe('field()', () => {
  const o = { name: 'mail', label: 'E-mail', hint: 'Work <one>', error: 'Bad & wrong' } as const
  test('kit is byte-identical', () => {
    expect(String(field(o))).toBe(
      '<div class="field"><label for="mail">E-mail</label><input id="mail" name="mail" aria-invalid="true" aria-describedby="mail-hint mail-error" type="text"><p class="hint" id="mail-hint">Work &lt;one&gt;</p><p class="field-error" id="mail-error">Bad &amp; wrong</p></div>',
    )
  })
  test('barecn markup, escaped, per call and by default', () => {
    const out = String(field({ ...o, ui: 'barecn' }))
    expect(out).toBe(
      '<div class="field grid"><label class="label" for="mail">E-mail</label><input class="input" id="mail" name="mail" aria-invalid="true" aria-describedby="mail-hint mail-error" type="text"><p class="text-muted-foreground" id="mail-hint">Work &lt;one&gt;</p><p class="text-destructive" id="mail-error">Bad &amp; wrong</p></div>',
    )
    setUi('barecn')
    expect(String(field(o))).toBe(out)
    expect(String(field({ ...o, ui: 'kit' }))).toContain('<div class="field"><label for="mail">')
  })
  test('textarea and select classes', () => {
    const t = String(field({ name: 'n', label: 'N', control: 'textarea', ui: 'barecn' }))
    expect(t).toContain('<textarea class="textarea" id="n"')
    const s = String(
      field({
        name: 's',
        label: 'S',
        control: 'select',
        options: [{ value: 'a', label: 'A' }],
        ui: 'barecn',
      }),
    )
    expect(s).toContain('<select class="select" id="s"')
  })
})

describe('errorSummary()', () => {
  const o: ErrorSummaryOptions = {
    lang: 'en',
    errors: [{ field: 'mail', message: 'Bad <x>' }],
  }
  test('kit is byte-identical', () => {
    expect(String(errorSummary(o))).toMatch(
      /^<div class="notice error error-summary" id="error-summary" role="alert" tabindex="-1" autofocus="" aria-labelledby="error-summary-title"><svg.*<\/svg><div class="notice-body"><span class="notice-label">Error<\/span><h2 class="notice-title" id="error-summary-title">Fix these fields<\/h2><ul class="error-summary-list"><li><a href="#mail">Bad &lt;x&gt;<\/a><\/li><\/ul><\/div><\/div>$/,
    )
  })
  test('barecn alert, per call and by default', () => {
    const out = String(errorSummary({ ...o, ui: 'barecn' }))
    expect(out).toMatch(
      /^<div class="alert" data-variant="destructive" id="error-summary" role="alert" tabindex="-1" autofocus="" aria-labelledby="error-summary-title"><svg/,
    )
    expect(out).toContain(
      '</svg><h2 id="error-summary-title">Fix these fields</h2><section><ul><li><a href="#mail">Bad &lt;x&gt;</a></li></ul></section></div>',
    )
    expect(out).not.toContain('notice')
    setUi('barecn')
    expect(String(errorSummary(o))).toBe(out)
    expect(String(errorSummary({ ...o, ui: 'kit' }))).toContain('notice error')
    expect(String(errorSummary({ ...o, errors: [], ui: 'barecn' }))).toBe('')
  })
})

describe('errorState()', () => {
  const o = {
    lang: 'en',
    text: 'Failed <b>',
    trace: 'abc123',
    retry: { href: '/again', safe: true },
  } as const
  test('kit is byte-identical', () => {
    const out = String(errorState(o))
    expect(out).toMatch(/^<div class="notice error error-state" role="alert"><svg/)
    expect(out).toContain('<a class="button small critical" href="/again">Try again</a></div>')
  })
  test('barecn alert with a destructive retry button', () => {
    const out = String(errorState({ ...o, ui: 'barecn' }))
    expect(out).toMatch(/^<div class="alert" data-variant="destructive" role="alert"><svg/)
    expect(out).toContain(
      '</svg><strong>Error</strong><section>Failed &lt;b&gt;<details class="error-details"><summary>Details</summary>',
    )
    expect(out).toContain('abc123')
    expect(out).toContain(
      '</section><footer><a class="btn" data-variant="destructive" data-size="sm" href="/again">Try again</a></footer></div>',
    )
    setUi('barecn')
    expect(String(errorState(o))).toBe(out)
    expect(String(errorState({ ...o, ui: 'kit' }))).toContain('notice error error-state')
  })
  test('no retry, no footer', () => {
    const out = String(errorState({ ...o, retry: { href: '/x', safe: false }, ui: 'barecn' }))
    expect(out).not.toContain('<footer>')
  })
})

describe('removableTag()', () => {
  test('kit is byte-identical', () => {
    expect(String(removableTag({ text: 'Chef', tone: 'primary', remove: rm }))).toMatch(
      /^<span class="tag primary removable">Chef<button class="tag-remove" type="submit" name="role" value="chef">.*<span class="visually-hidden">Remove Chef from Carla<\/span><\/button><\/span>$/,
    )
  })
  test.each([
    [undefined, 'outline'],
    ['primary', undefined],
    ['success', 'success'],
    ['warning', 'warning'],
    ['danger', 'destructive'],
  ] as const)('barecn %s', (tone, v) => {
    const out = String(removableTag({ text: 'A<b>', tone, remove: rm, ui: 'barecn' }))
    expect(
      out.startsWith(
        `<span class="badge"${v ? ` data-variant="${v}"` : ''}>A&lt;b&gt;<button class="tag-remove" type="submit"`,
      ),
    ).toBe(true)
    expect(out).toMatch(X)
    expect(
      out.endsWith('<span class="visually-hidden">Remove Chef from Carla</span></button></span>'),
    ).toBe(true)
    setUi('barecn')
    expect(String(removableTag({ text: 'A<b>', tone, remove: rm }))).toBe(out)
    expect(String(removableTag({ text: 'A', tone, remove: rm, ui: 'kit' }))).toContain('removable')
    setUi('kit')
  })
  test('still refuses an empty label', () => {
    expect(() => removableTag({ text: 'A', remove: { label: ' ' }, ui: 'barecn' })).toThrow()
  })
})

describe('pagination()', () => {
  const o = { lang: 'en', from: 1, to: 6, total: 248, nextHref: '/p2?a=1&b=2' } as const
  test('kit is byte-identical', () => {
    expect(String(pagination(o))).toBe(
      '<nav class="pagination" aria-label="Pages"><p class="pagination-range">1–6 of 248</p><span class="pagination-steps"><span class="button ghost small" aria-disabled="true">Previous</span><a class="button ghost small" href="/p2?a=1&amp;b=2" rel="next">Next</a></span></nav>',
    )
  })
  test('barecn ghost small buttons, per call and by default', () => {
    const out = String(pagination({ ...o, ui: 'barecn' }))
    expect(out).toBe(
      '<nav class="pagination" aria-label="Pages"><p class="pagination-range">1–6 of 248</p><span class="pagination-steps"><span class="btn" data-variant="ghost" data-size="sm" aria-disabled="true">Previous</span><a class="btn" data-variant="ghost" data-size="sm" href="/p2?a=1&amp;b=2" rel="next">Next</a></span></nav>',
    )
    setUi('barecn')
    expect(String(pagination(o))).toBe(out)
    expect(String(pagination({ ...o, ui: 'kit' }))).toContain('button ghost small')
  })
})
