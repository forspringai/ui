// setUi() and the per-call `ui` option on state() (D-247). Default 'kit' stays byte-identical; only a failed state changes.

import { afterEach, describe, expect, test } from 'vitest'
import { setUi, state } from '../src/html.ts'

afterEach(() => setUi('kit'))

describe('state()', () => {
  test('kit is byte-identical, for every kind', () => {
    expect(
      String(state({ kind: 'empty', title: 'Nothing here', text: 'Add one.', action: 'Go' })),
    ).toBe(
      '<div class="data-state empty"><p class="data-state-title">Nothing here</p><p class="data-state-text">Add one.</p><div class="data-state-actions">Go</div></div>',
    )
    expect(String(state({ kind: 'failed', title: 'Could not load' }))).toBe(
      '<div class="data-state failed" role="alert"><p class="data-state-title">Could not load</p></div>',
    )
    expect(String(state({ kind: 'loading', title: 'Loading' }))).toContain(
      'class="data-state loading"',
    )
  })
  test('barecn: a failed state is a destructive alert; the ref and the action are kept', () => {
    const out = String(
      state({
        kind: 'failed',
        title: 'Could <not> load',
        text: 'Try later.',
        ref: 'ab12cd34',
        action: 'Retry',
        ui: 'barecn',
      }),
    )
    expect(out).toMatch(/^<div class="alert" data-variant="destructive" role="alert"><svg/)
    expect(out).toContain('<strong>Could &lt;not&gt; load</strong><section>Try later.')
    expect(out).toContain('<code>ab12cd34</code>')
    expect(out).toContain('<footer>Retry</footer></div>')
    expect(out).not.toContain('data-state')
  })
  test('barecn: no text, no ref, no action = a title and an empty section, no footer', () => {
    const out = String(state({ kind: 'failed', title: 'T', ui: 'barecn' }))
    expect(out).toContain('<strong>T</strong><section></section></div>')
    expect(out).not.toContain('<footer>')
  })
  test('barecn leaves empty and loading as the kit draws them (barecn has no empty or skeleton markup yet)', () => {
    for (const kind of ['empty', 'loading'] as const) {
      const kit = String(state({ kind, title: 'X' }))
      expect(String(state({ kind, title: 'X', ui: 'barecn' }))).toBe(kit)
    }
  })
  test('setUi sets the default, a per-call kit overrides it', () => {
    setUi('barecn')
    expect(String(state({ kind: 'failed', title: 'T' }))).toContain('class="alert"')
    expect(String(state({ kind: 'failed', title: 'T', ui: 'kit' }))).toContain('data-state failed')
  })
})
