// errorState(): one error component (D-232). What happened in a plain line, the trace id folded under
// "Detaljer", and "Prøv igen" only when the caller says the action is safe to repeat.
import { Window } from 'happy-dom'
import { describe, expect, test } from 'vitest'
import { errorState } from '../src/html.ts'

const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736'

function draw(o: Parameters<typeof errorState>[0]) {
  const window = new Window()
  window.document.body.innerHTML = String(errorState(o))
  return window.document
}

describe('errorState (D-232)', () => {
  test('says what happened and folds the trace id under Detaljer (da)', () => {
    const d = draw({ lang: 'da', text: 'Vi kunne ikke gemme dine ændringer.', trace: TRACE })
    const root = d.querySelector('.error-state')!
    expect(root.getAttribute('role')).toBe('alert')
    expect(root.textContent).toContain('Vi kunne ikke gemme dine ændringer.')
    const fold = root.querySelector('details.error-details')!
    expect(fold.hasAttribute('open')).toBe(false)
    expect(fold.querySelector('summary')!.textContent).toBe('Detaljer')
    expect(fold.querySelector('code')!.textContent).toBe(TRACE)
    // the id is inside the fold only
    expect(root.textContent!.split(TRACE).length - 1).toBe(1)
  })

  test('English words', () => {
    const d = draw({ lang: 'en', text: 'We could not save your changes.', trace: TRACE })
    expect(d.querySelector('summary')!.textContent).toBe('Details')
    expect(d.querySelector('.error-ref')!.textContent).toContain('Reference')
  })

  test('no retry unless the caller says the action is safe', () => {
    const none = draw({ lang: 'da', text: 'x', trace: TRACE })
    expect(none.querySelector('a.button')).toBeNull()
    const unsafe = draw({
      lang: 'da',
      text: 'x',
      trace: TRACE,
      retry: { href: '/again', safe: false },
    })
    expect(unsafe.textContent).not.toContain('Prøv igen')
    expect(unsafe.querySelector('a.button')).toBeNull()
  })

  test('a safe retry is a link button in the page language', () => {
    const da = draw({ lang: 'da', text: 'x', trace: TRACE, retry: { href: '/again', safe: true } })
    const a = da.querySelector('a.button')!
    expect(a.textContent).toBe('Prøv igen')
    expect(a.getAttribute('href')).toBe('/again')
    const en = draw({ lang: 'en', text: 'x', trace: TRACE, retry: { href: '/again', safe: true } })
    expect(en.querySelector('a.button')!.textContent).toBe('Try again')
  })

  test('escapes the words, the trace and the href', () => {
    const evil = '<script>alert(1)</script>'
    const html = String(
      errorState({
        lang: 'da',
        text: evil,
        trace: evil,
        retry: { href: 'javascript:alert(1)', safe: true },
      }),
    )
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('javascript:')
  })
})
