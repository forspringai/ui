// pageHeader() and strip()'s barecn action (D-246). Default 'kit' strip stays byte-identical.

import { afterEach, describe, expect, test } from 'vitest'
import { pageHeader, setUi, strip } from '../src/html.ts'

afterEach(() => setUi('kit'))

describe('strip()', () => {
  const link = { label: 'Back to Owner', href: '/back' }
  const post = { label: 'Stop', post: '/stop', fields: { csrf: 't1' } }
  test('kit is byte-identical', () => {
    expect(String(strip({ title: 'Viewing as Sales.', text: 'You are Ines.', action: link }))).toBe(
      '<div class="strip warning" role="status"><p><strong>Viewing as Sales.</strong> You are Ines.</p><a class="strip-action" href="/back">Back to Owner</a></div>',
    )
    expect(String(strip({ title: 'T', action: post }))).toBe(
      '<div class="strip warning" role="status"><p><strong>T</strong> </p><form method="post" action="/stop"><input type="hidden" name="csrf" value="t1"><button class="strip-action" type="submit">Stop</button></form></div>',
    )
  })
  test('barecn draws the action as a ghost small barecn button, one line, same strip box', () => {
    expect(String(strip({ title: 'T', action: link, ui: 'barecn' }))).toBe(
      '<div class="strip warning" role="status"><p><strong>T</strong> </p><a class="btn" data-variant="ghost" data-size="sm" href="/back">Back to Owner</a></div>',
    )
    const form = String(strip({ title: 'T', action: post, ui: 'barecn' }))
    expect(form).toContain('<input type="hidden" name="csrf" value="t1">')
    expect(form).toContain(
      '<button class="btn" data-variant="ghost" data-size="sm" type="submit">Stop</button>',
    )
    expect(form).not.toContain('strip-action')
  })
  test('setUi sets the default, a per-call kit overrides it', () => {
    setUi('barecn')
    expect(String(strip({ action: link }))).toContain('class="btn"')
    expect(String(strip({ action: link, ui: 'kit' }))).toContain('class="strip-action"')
  })
})

describe('pageHeader()', () => {
  const full = {
    title: 'Review: Site',
    lede: 'Check it first.',
    back: { label: 'Back', href: '/o/x' },
    status: { label: 'Preview', tone: 'warning' as const },
    primary: { label: 'Send', href: '/send' },
    secondary: [
      { label: 'Invite', href: '/invite' },
      { label: 'Stop', variant: 'danger' as const, type: 'submit' as const },
    ],
  }
  test('kit: kit buttons and tag, the structure is the same', () => {
    const out = String(pageHeader(full))
    expect(out).toContain('<header class="page-header"><a class="back" href="/o/x">Back</a>')
    expect(out).toContain(
      '<div class="page-header-heading"><h1>Review: Site</h1><span class="tag warning">Preview</span></div><p class="lede">Check it first.</p>',
    )
    expect(out).toContain('<div class="page-header-actions">')
    expect(out.indexOf('Send')).toBeLessThan(out.indexOf('Invite'))
    expect(out).toContain('class="button"')
    expect(out).not.toContain('class="btn"')
  })
  test('barecn: barecn buttons, the primary is the bare btn, secondaries ghost', () => {
    const out = String(pageHeader({ ...full, ui: 'barecn' }))
    expect(out).toContain('<span class="badge" data-variant="warning">Preview</span>')
    expect(out).toMatch(/<a class="btn" href="\/send">Send<\/a>/)
    expect(out).toMatch(/<a class="btn" data-variant="ghost" href="\/invite">Invite<\/a>/)
    expect(out).toContain('data-variant="destructive"')
    setUi('barecn')
    expect(String(pageHeader(full))).toBe(out)
  })
  test('compact (D-268): data-compact on the header, the same parts, one h1, in kit and barecn; unset is the markup before', () => {
    for (const ui of ['kit', 'barecn'] as const) {
      const plain = String(pageHeader({ ...full, ui }))
      const out = String(pageHeader({ ...full, ui, compact: true }))
      expect(out).toBe(
        plain.replace('<header class="page-header">', '<header class="page-header" data-compact>'),
      )
      expect(out.match(/<h1/g)?.length).toBe(1)
      expect(String(pageHeader({ ...full, ui, compact: false }))).toBe(plain)
    }
  })
  test('only a title: no back, no row of actions, one h1', () => {
    const out = String(pageHeader({ title: 'Flows' }))
    expect(out).toBe(
      '<header class="page-header"><div class="page-header-row"><div class="page-header-title"><div class="page-header-heading"><h1>Flows</h1></div></div></div></header>',
    )
    expect(out.match(/<h1/g)?.length).toBe(1)
  })
  test('escapes the title and refuses an unsafe back href', () => {
    const out = String(
      pageHeader({ title: '<b>x</b>', back: { label: 'b', href: 'javascript:alert(1)' } }),
    )
    expect(out).toContain('&lt;b&gt;x&lt;/b&gt;')
    expect(out).not.toContain('javascript:')
  })
})
