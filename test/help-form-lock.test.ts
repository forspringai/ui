// The help form's aria-busy lock (HELP_SCRIPT), tick qt5, run against a stand-in for the page with a clock that runs when told: no test waits.

import { describe, expect, test } from 'vitest'
import { HELP_SCRIPT } from '../src/html.ts'

type Handler = (e: any) => unknown

// ---------------------------------------------------------------------------------------------
// 2. The help form's lock: aria-busy as a mutex (tick qt5)
//    The confirm dialog (confirmDestructive) has no script and no lock: its form is a plain
//    <form method="post"> the browser submits once. The help form is the only aria-busy mutex on a form.
// ---------------------------------------------------------------------------------------------

class Node {
  attrs = new Map<string, string>()
  textContent = ''
  hidden = false
  value = ''
  checked = false
  open = true
  id = 'help'
  kids: Record<string, Node | null> = {}
  tag: string
  constructor(tag = 'div') {
    this.tag = tag
  }
  getAttribute(a: string) {
    return this.attrs.get(a) ?? null
  }
  setAttribute(a: string, v: string) {
    this.attrs.set(a, v)
  }
  removeAttribute(a: string) {
    this.attrs.delete(a)
  }
  matches(sel: string) {
    return sel === 'form[data-help-form]' && this.tag === 'form'
  }
  closest(sel: string): Node | null {
    return sel === 'dialog[data-help]' ? this.dialog : null
  }
  dialog: Node | null = null
  querySelector(sel: string) {
    return this.kids[sel] ?? null
  }
  querySelectorAll() {
    return []
  }
  focus() {}
  reset() {
    this.resets++
  }
  resets = 0
  firstElementChild = null
  replaceChildren() {}
}

type Submit = (body: any, extra: any) => unknown

function helpPage(submit: Submit | undefined, capture?: () => Promise<unknown>) {
  const listeners: Record<string, Handler[]> = {}
  const d = new Node('dialog')
  d.setAttribute('data-help-lang', 'en')
  const f = new Node('form')
  f.dialog = d
  const ta = new Node('textarea')
  ta.value = 'It broke'
  const send = new Node('button')
  send.setAttribute('data-send', 'Send')
  send.setAttribute('data-sending', 'Sending')
  send.setAttribute('data-retry', 'Retry')
  send.textContent = 'Send'
  const err = new Node('div')
  err.hidden = true
  const shot = new Node('input')
  f.kids = {
    textarea: ta,
    '[data-help-send]': send,
    '[data-help-error]': err,
    'input[name="screenshot"]': shot,
    '[data-help-text-error]': null,
    '[data-help-error-text]': null,
  }
  const document = {
    activeElement: null,
    addEventListener: (type: string, f: Handler) => (listeners[type] ??= []).push(f),
    querySelectorAll: () => [],
    getElementById: () => d,
  }
  const win: Record<string, any> = {}
  class HTMLFormElement {
    static [Symbol.hasInstance](x: unknown) {
      return x instanceof Node && x.tag === 'form'
    }
  }
  class Element {}
  class HTMLDialogElement {}
  new Function(
    'window',
    'document',
    'HTMLFormElement',
    'HTMLDialogElement',
    'Element',
    'location',
    'navigator',
    HELP_SCRIPT,
  )(
    win,
    document,
    HTMLFormElement,
    HTMLDialogElement,
    Element,
    { protocol: 'http:', origin: 'http://x.example', pathname: '/p' },
    { userAgent: '' },
  )
  if (submit) win.forspringHelp.configure({ submit, ...(capture ? { capture } : {}) })
  const press = async () => {
    const ev = {
      target: f,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    await Promise.all(listeners.submit!.map((l) => l(ev)))
  }
  // Fire without awaiting: the handler runs to its first await, as a second press in the same moment would.
  const pressNow = () => {
    const ev = {
      target: f,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    return listeners.submit!.map((l) => l(ev) as Promise<void>)
  }
  const lock = () => ({ busy: f.getAttribute('aria-busy'), send: send.textContent })
  return { f, send, ta, shot, press, pressNow, lock, win }
}

const tick = () => new Promise<void>((ok) => setTimeout(ok, 0))
const deferred = <T>() => {
  let ok!: (v: T) => void
  let no!: (e: unknown) => void
  const promise = new Promise<T>((a, b) => ((ok = a), (no = b)))
  return { promise, ok, no }
}

describe('help form lock: idle, busy, error-shown, sent', () => {
  test('idle to busy to sent: the lock is held while the request runs and released after', async () => {
    const call = deferred<{ ok: true }>()
    const bodies: any[] = []
    const p = helpPage((body) => (bodies.push(body), call.promise))
    expect(p.lock()).toEqual({ busy: null, send: 'Send' })
    const run = p.pressNow()
    await tick()
    expect(p.lock()).toEqual({ busy: 'true', send: 'Sending' })
    call.ok({ ok: true })
    await Promise.all(run)
    expect(p.lock()).toEqual({ busy: null, send: 'Send' })
    expect(bodies).toHaveLength(1)
    expect(p.f.resets).toBe(1)
  })

  test('a second submit while busy sends nothing', async () => {
    const call = deferred<{ ok: true }>()
    let sent = 0
    const p = helpPage(() => (sent++, call.promise))
    const first = p.pressNow()
    await tick()
    const second = p.pressNow()
    await Promise.all(second)
    expect(sent).toBe(1)
    call.ok({ ok: true })
    await Promise.all(first)
    expect(sent).toBe(1)
  })

  test('a submit that throws releases the lock, shows the retry word, and the retry reuses the submission id', async () => {
    const ids: string[] = []
    let n = 0
    const p = helpPage((body) => {
      ids.push(body.submission_id)
      if (n++ === 0) throw new Error('boom')
      return { ok: true }
    })
    await p.press()
    expect(p.lock()).toEqual({ busy: null, send: 'Retry' })
    expect(p.f.resets).toBe(0)
    await p.press()
    expect(ids).toHaveLength(2)
    expect(ids[1]).toBe(ids[0])
    expect(p.lock()).toEqual({ busy: null, send: 'Send' })
  })

  test('a submit that rejects, and one that answers ok:false, release the lock the same way', async () => {
    for (const answer of [
      () => Promise.reject(new Error('net')),
      () => ({ ok: false, note: 'No' }),
    ]) {
      const p = helpPage(answer as Submit)
      await p.press()
      expect(p.lock()).toEqual({ busy: null, send: 'Retry' })
    }
  })

  test('a capture that throws releases the lock and sends nothing', async () => {
    let sent = 0
    const p = helpPage(
      () => (sent++, { ok: true }),
      () => Promise.reject(new Error('no shot')),
    )
    p.shot.checked = true
    await p.press()
    expect(sent).toBe(0)
    expect(p.lock()).toEqual({ busy: null, send: 'Retry' })
  })

  test('with no submit callback the lock is released and the form shows the retry word', async () => {
    const p = helpPage(undefined)
    await p.press()
    expect(p.lock()).toEqual({ busy: null, send: 'Retry' })
  })

  test('a submit that never resolves keeps the lock and refuses every later press (pinned: no timeout today)', async () => {
    let sent = 0
    const p = helpPage(() => (sent++, new Promise(() => {})))
    p.pressNow()
    await tick()
    for (let i = 0; i < 3; i++) await p.press()
    expect(sent).toBe(1)
    expect(p.lock()).toEqual({ busy: 'true', send: 'Sending' })
  })

  test('a capture that never settles holds the lock the same way and submit is never called', async () => {
    let sent = 0
    const p = helpPage(
      () => (sent++, { ok: true }),
      () => new Promise(() => {}),
    )
    p.shot.checked = true
    p.pressNow()
    await tick()
    await p.press()
    expect(sent).toBe(0)
    expect(p.lock().busy).toBe('true')
  })

  test('after sent, a new report gets a new submission id', async () => {
    const ids: string[] = []
    const p = helpPage((body) => (ids.push(body.submission_id), { ok: true }))
    await p.press()
    await p.press()
    expect(ids[0]).not.toBe(ids[1])
  })

  test('an empty text takes no lock', async () => {
    let sent = 0
    const p = helpPage(() => (sent++, { ok: true }))
    p.ta.value = '   '
    await p.press()
    expect(sent).toBe(0)
    expect(p.lock().busy).toBeNull()
  })
})
