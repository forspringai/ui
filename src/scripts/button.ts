// BUTTON_SCRIPT's source (D-53 item 1, button({ progress })). This file runs in the browser: it is
// typechecked against the DOM by tsconfig.scripts.json (pnpm typecheck), and pnpm build compiles it
// to the text src/page-scripts.ts exports, so a page gets plain JavaScript in a <script> tag.
//
// It stays a script, not a module: no import or export, one IIFE, and only the globals document,
// Element, setTimeout, clearTimeout and addEventListener, which test/button-state.test.ts hands in as
// stand-ins. Element, never a narrower class, for the same reason: the button's methods used here are
// all on Element.

;(() => {
  const DONE_MS = 2000
  // The label as the server drew it, put back on reset.
  const saved = new WeakMap<Element, string>()
  const timers = new WeakMap<Element, number>()
  const find = (t: EventTarget | null): Element | null =>
    t instanceof Element
      ? t.matches('button[data-working]')
        ? t
        : t.querySelector('button[data-working]')
      : null
  // The words go to the button's own status region, never through the button (announced once).
  const say = (b: Element, text: string | null): void => {
    const s = b.parentElement && b.parentElement.querySelector('[role="status"]')
    if (s) s.textContent = text
  }
  const reset = (b: Element): void => {
    clearTimeout(timers.get(b))
    if (saved.has(b)) b.innerHTML = saved.get(b) ?? ''
    saved.delete(b)
    b.removeAttribute('aria-busy')
    b.removeAttribute('data-state')
    say(b, '')
  }
  const show = (b: Element, state: 'working' | 'done'): void => {
    clearTimeout(timers.get(b))
    if (!saved.has(b) && !b.hasAttribute('data-state')) saved.set(b, b.innerHTML)
    b.setAttribute('data-state', state)
    // String(): a missing data-done reads "null", as the untyped script did; button() always writes it.
    if (state === 'working') {
      b.setAttribute('aria-busy', 'true')
      const spin = document.createElement('span')
      spin.className = 'spinner'
      spin.setAttribute('aria-hidden', 'true')
      b.replaceChildren(spin, document.createTextNode(String(b.getAttribute('data-working'))))
      say(b, b.getAttribute('data-working'))
    } else {
      b.removeAttribute('aria-busy')
      const tpl =
        b.parentElement &&
        b.parentElement.querySelector<HTMLTemplateElement>('template[data-done-icon]')
      b.replaceChildren(
        ...(tpl ? [tpl.content.cloneNode(true)] : []),
        document.createTextNode(String(b.getAttribute('data-done'))),
      )
      say(b, b.getAttribute('data-done'))
      timers.set(
        b,
        setTimeout(() => reset(b), DONE_MS),
      )
    }
  }
  // A busy button stays focusable (aria-busy, not disabled), so a second press is swallowed here.
  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('button[data-working]') : null
    if (b && b.getAttribute('aria-busy') === 'true') e.preventDefault()
  })
  document.addEventListener('submit', (e) => {
    const b =
      e.submitter instanceof Element ? e.submitter.closest('button[data-working]') : find(e.target)
    if (!b) return
    if (b.getAttribute('aria-busy') === 'true') return e.preventDefault()
    show(b, 'working')
  })
  // The product says when it knows: a bubbling event on the button or its form.
  const events: [string, (b: Element) => void][] = [
    ['ui:button-working', (b) => show(b, 'working')],
    ['ui:button-done', (b) => show(b, 'done')],
    ['ui:button-reset', reset],
  ]
  for (const [type, f] of events) {
    document.addEventListener(type, (e) => {
      const b = find(e.target)
      if (b) f(b)
    })
  }
  // A page restored from the back-forward cache would otherwise keep a button busy forever.
  addEventListener('pageshow', (e) => {
    if (e.persisted)
      for (const b of document.querySelectorAll('button[data-working][aria-busy="true"]')) reset(b)
  })
})()
