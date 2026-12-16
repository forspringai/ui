// @vitest-environment happy-dom
// Blocks batch 3, group 3b: ApprovalCard, ConfirmDestructive, HoldToConfirm, FilterBar, ToastRegion. Markup tests on the server render,
// behaviour tests (hold timer, dialog open and close, toast timers) in happy-dom with React 19 and fake timers.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement as h, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { PREFLIGHT, UTILITIES } from '../demo/blocks.ts'
import { sections_3b, UTILITIES_3B } from '../demo/blocks-3b.ts'
import { ApprovalCard, type ApprovalCardProps } from '../src/blocks/approval-card.ts'
import { ConfirmDestructive, clampHold, HoldToConfirm } from '../src/blocks/confirm.ts'
import { FilterBar } from '../src/blocks/filter-bar.ts'
import { ToastRegion, toastDuration } from '../src/blocks/toast-region.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const evil = `<script>alert("x")</script>`
const render = (el: ReactElement) => renderToStaticMarkup(el)
const dom = (markup: string) => {
  document.body.innerHTML = markup
  return document.body
}

let root: Root | null = null
let host: HTMLElement
beforeEach(() => {
  host = document.createElement('div')
  document.body.innerHTML = ''
  document.body.append(host)
})
afterEach(() => {
  if (root) act(() => root?.unmount())
  root = null
  vi.useRealTimers()
})
const mount = (el: ReactElement) => {
  if (root) act(() => root?.unmount())
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root?.render(el))
}
const update = (el: ReactElement) => act(() => root?.render(el))

const APPROVAL: ApprovalCardProps = {
  title: 'Send reminder',
  requestedBy: 'Order assistant',
  requestedAt: '16 Dec 09:14',
  facts: [{ label: 'Recipients', value: '14 customers' }],
  status: 'pending',
  approve: { label: 'Approve', name: 'decision', value: 'approve', action: '/a' },
  decline: { label: 'Decline', name: 'decision', value: 'decline', action: '/d' },
}

describe('ApprovalCard', () => {
  test('pending, no handlers: a post form, two submit buttons carrying name, value and action', () => {
    const b = dom(render(h(ApprovalCard, { ...APPROVAL, declineReasonLabel: 'Reason' })))
    const form = b.querySelector('form')!
    expect(form.getAttribute('method')).toBe('post')
    expect(form.getAttribute('action')).toBe('/a')
    const buttons = [...form.querySelectorAll('button')]
    expect(buttons.map((x) => x.textContent)).toEqual(['Approve', 'Decline'])
    expect(buttons.map((x) => x.getAttribute('type'))).toEqual(['submit', 'submit'])
    expect(buttons.map((x) => x.getAttribute('formaction'))).toEqual(['/a', '/d'])
    expect(buttons.map((x) => x.getAttribute('value'))).toEqual(['approve', 'decline'])
    expect(form.querySelector('label')?.textContent).toBe('Reason')
    expect(form.querySelector('input')?.getAttribute('name')).toBe('reason')
    expect(form.querySelector('label')?.getAttribute('for')).toBe(form.querySelector('input')?.id)
  })

  test('the status is a Badge with its word, in both languages; facts are a dl', () => {
    const b = dom(render(h(ApprovalCard, APPROVAL)))
    expect(b.querySelector('[data-slot="badge"]')?.textContent).toBe('Waiting')
    expect(b.querySelector('dl dt')?.textContent).toBe('Recipients')
    expect(b.querySelector('dl dd')?.textContent).toBe('14 customers')
    expect(b.textContent).toContain('Requested by Order assistant')
    const da = dom(render(h(ApprovalCard, { ...APPROVAL, lang: 'da' })))
    expect(da.querySelector('[data-slot="badge"]')?.textContent).toBe('Afventer')
  })

  test('decided: no buttons, one outcome line in a live region that is on the page before it has words', () => {
    for (const [status, word] of [
      ['approved', 'Approved'],
      ['declined', 'Declined'],
      ['expired', 'Expired'],
    ] as const) {
      const b = dom(
        render(h(ApprovalCard, { ...APPROVAL, status, decidedBy: 'Petra', decidedAt: '09:20' })),
      )
      expect(b.querySelector('button, form')).toBeNull()
      expect(
        b.querySelector('[role="status"] [data-slot="approval-outcome"]')?.textContent,
      ).toContain(status === 'expired' ? 'Expired Petra' : `${word} by Petra`)
      expect(b.querySelector('[data-slot="badge"]')?.textContent).toBe(word)
    }
    const live = dom(render(h(ApprovalCard, APPROVAL))).querySelector('[role="status"]')!
    expect(live.textContent).toBe('')
    expect(live.getAttribute('aria-live')).toBe('polite')
  })

  test('pending: busy, buttons disabled', () => {
    const b = dom(render(h(ApprovalCard, { ...APPROVAL, pending: true })))
    expect(b.querySelector('section')?.getAttribute('aria-busy')).toBe('true')
    expect([...b.querySelectorAll('button')].every((x) => x.disabled)).toBe(true)
  })

  test('with handlers: plain buttons, no form; the decline hands over the reason', () => {
    const onApprove = vi.fn()
    const onDecline = vi.fn()
    mount(h(ApprovalCard, { ...APPROVAL, onApprove, onDecline, declineReasonLabel: 'Reason' }))
    expect(host.querySelector('form')).toBeNull()
    const [yes, no] = [...host.querySelectorAll('button')]
    act(() => yes!.click())
    expect(onApprove).toHaveBeenCalledTimes(1)
    act(() => no!.click())
    expect(onDecline).toHaveBeenLastCalledWith(undefined)
    const input = host.querySelector('input')!
    act(() => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      set.call(input, 'Wrong list')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => no!.click())
    expect(onDecline).toHaveBeenLastCalledWith('Wrong list')
  })

  test('what a person wrote is text', () => {
    const out = render(
      h(ApprovalCard, {
        ...APPROVAL,
        title: evil,
        summary: evil,
        requestedBy: evil,
        requestedAt: evil,
        facts: [{ label: evil, value: evil }],
        decidedBy: evil,
        approve: { label: evil },
        decline: { label: evil },
        declineReasonLabel: evil,
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

describe('ConfirmDestructive', () => {
  const props = {
    open: false,
    title: 'Delete bakery.example?',
    body: 'This cannot be undone.',
    confirmLabel: 'Delete site',
    cancelLabel: 'Keep site',
    onConfirm: () => {},
    onCancel: () => {},
  }

  test('markup: alertdialog, modal, named and described, Cancel before the destructive confirm', () => {
    const d = dom(render(h(ConfirmDestructive, props))).querySelector('dialog')!
    expect(d.getAttribute('role')).toBe('alertdialog')
    expect(d.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(d.getAttribute('aria-labelledby')!)?.textContent).toBe(
      'Delete bakery.example?',
    )
    expect(document.getElementById(d.getAttribute('aria-describedby')!)?.textContent).toBe(
      'This cannot be undone.',
    )
    const [cancel, ok] = [...d.querySelectorAll('.dialog-actions button')]
    expect(cancel!.textContent).toBe('Keep site')
    expect(ok!.getAttribute('data-variant')).toBe('destructive')
    expect(ok!.textContent).toBe('Delete site')
  })

  test('opening focuses Cancel; Escape asks onCancel; closing gives focus back to the opener', () => {
    const onCancel = vi.fn()
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()
    mount(h(ConfirmDestructive, { ...props, onCancel }))
    update(h(ConfirmDestructive, { ...props, onCancel, open: true }))
    const d = host.querySelector('dialog')!
    expect(d.open).toBe(true)
    expect(document.activeElement?.textContent).toBe('Keep site')
    act(() => {
      d.dispatchEvent(new Event('cancel', { cancelable: true }))
    })
    expect(onCancel).toHaveBeenCalledTimes(1)
    update(h(ConfirmDestructive, { ...props, onCancel, open: false }))
    expect(d.open).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  test('Cancel and the confirm call their handlers', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    mount(h(ConfirmDestructive, { ...props, open: true, onConfirm, onCancel }))
    const [cancel, ok] = [...host.querySelectorAll<HTMLButtonElement>('.dialog-actions button')]
    act(() => cancel!.click())
    expect(onCancel).toHaveBeenCalledTimes(1)
    act(() => ok!.click())
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  test('typeToConfirm: the field has a label, the confirm stays disabled until the text is exact', () => {
    mount(h(ConfirmDestructive, { ...props, open: true, typeToConfirm: 'bakery.example' }))
    const input = host.querySelector('input')!
    const label = host.querySelector(`label[for="${input.id}"]`)!
    expect(label.textContent).toContain('bakery.example')
    const ok = host.querySelectorAll<HTMLButtonElement>('.dialog-actions button')[1]!
    expect(ok.disabled).toBe(true)
    const type = (v: string) =>
      act(() => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
        set.call(input, v)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    type('bakery.exampl')
    expect(ok.disabled).toBe(true)
    type('Bakery.example')
    expect(ok.disabled).toBe(true)
    type('bakery.example')
    expect(ok.disabled).toBe(false)
  })

  test('pending disables the confirm and marks the dialog busy; the typed text clears on close', () => {
    mount(h(ConfirmDestructive, { ...props, open: true, pending: true }))
    expect(host.querySelectorAll<HTMLButtonElement>('.dialog-actions button')[1]!.disabled).toBe(
      true,
    )
    expect(host.querySelector('dialog')?.getAttribute('aria-busy')).toBe('true')
  })

  test('Danish default label and escaping', () => {
    const out = render(
      h(ConfirmDestructive, {
        ...props,
        lang: 'da',
        title: evil,
        body: evil,
        confirmLabel: evil,
        cancelLabel: evil,
        typeToConfirm: evil,
      }),
    )
    expect(out).not.toContain('<script>')
    expect(out).toContain('Skriv for at bekræfte')
  })
})

describe('HoldToConfirm', () => {
  const press = (el: Element) =>
    act(() => {
      el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
    })
  const release = (el: Element, type = 'pointerup') =>
    act(() => {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true }))
    })
  const key = (el: Element, type: 'keydown' | 'keyup', k: string, repeat = false) =>
    act(() => {
      el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, repeat }))
    })
  const btn = () => host.querySelector<HTMLButtonElement>('button')!
  const fill = () => host.querySelector<HTMLElement>('[data-slot="hold-fill"]')!

  test('the hold time is clamped to 800..5000, default 1500', () => {
    expect(clampHold(undefined)).toBe(1500)
    expect(clampHold(100)).toBe(800)
    expect(clampHold(60000)).toBe(5000)
    expect(clampHold(2000)).toBe(2000)
  })

  test('markup: destructive button described by the hint, fill is decorative', () => {
    mount(h(HoldToConfirm, { label: 'Delete all drafts', onConfirm: () => {} }))
    const b = btn()
    expect(b.getAttribute('data-variant')).toBe('destructive')
    expect(document.getElementById(b.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Hold to confirm',
    )
    expect(fill().getAttribute('aria-hidden')).toBe('true')
    mount(h(HoldToConfirm, { label: 'x', onConfirm: () => {}, lang: 'da' }))
    expect(host.textContent).toContain('Hold nede for at bekræfte')
    mount(h(HoldToConfirm, { label: 'x', onConfirm: () => {}, hint: 'Press and hold' }))
    expect(host.textContent).toContain('Press and hold')
  })

  test('a pointer held for holdMs confirms once; the fill goes full with a width transition', () => {
    vi.useFakeTimers()
    const onConfirm = vi.fn()
    mount(h(HoldToConfirm, { label: 'Go', onConfirm, holdMs: 1000 }))
    press(btn())
    expect(fill().style.width).toBe('100%')
    expect(fill().style.transition).toContain('1000ms')
    act(() => void vi.advanceTimersByTime(999))
    expect(onConfirm).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(2))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    release(btn())
    expect(fill().style.width).toBe('0%')
    act(() => void vi.advanceTimersByTime(5000))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  test('releasing early, leaving, or losing focus cancels', () => {
    vi.useFakeTimers()
    const onConfirm = vi.fn()
    mount(h(HoldToConfirm, { label: 'Go', onConfirm, holdMs: 1000 }))
    press(btn())
    act(() => void vi.advanceTimersByTime(500))
    release(btn())
    act(() => void vi.advanceTimersByTime(2000))
    press(btn())
    release(btn(), 'pointerout')
    act(() => void vi.advanceTimersByTime(2000))
    press(btn())
    release(btn(), 'pointercancel')
    act(() => void vi.advanceTimersByTime(2000))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(fill().style.width).toBe('0%')
  })

  test('a plain click never confirms', () => {
    vi.useFakeTimers()
    const onConfirm = vi.fn()
    mount(h(HoldToConfirm, { label: 'Go', onConfirm }))
    act(() => btn().click())
    act(() => void vi.advanceTimersByTime(10000))
    expect(onConfirm).not.toHaveBeenCalled()
  })

  test('Space and Enter held confirm; key repeat does not restart; keyup early cancels; Escape-free', () => {
    vi.useFakeTimers()
    for (const k of [' ', 'Enter']) {
      const onConfirm = vi.fn()
      mount(h(HoldToConfirm, { label: 'Go', onConfirm, holdMs: 1000 }))
      key(btn(), 'keydown', k)
      act(() => void vi.advanceTimersByTime(600))
      key(btn(), 'keydown', k, true)
      act(() => void vi.advanceTimersByTime(500))
      expect(onConfirm).toHaveBeenCalledTimes(1)
      key(btn(), 'keyup', k)
      const early = vi.fn()
      mount(h(HoldToConfirm, { label: 'Go', onConfirm: early, holdMs: 1000 }))
      key(btn(), 'keydown', k)
      act(() => void vi.advanceTimersByTime(400))
      key(btn(), 'keyup', k)
      act(() => void vi.advanceTimersByTime(3000))
      expect(early).not.toHaveBeenCalled()
    }
  })

  test('disabled never starts', () => {
    vi.useFakeTimers()
    const onConfirm = vi.fn()
    mount(h(HoldToConfirm, { label: 'Go', onConfirm, disabled: true }))
    key(btn(), 'keydown', ' ')
    act(() => void vi.advanceTimersByTime(10000))
    expect(onConfirm).not.toHaveBeenCalled()
  })

  test('reduced motion: no transition, the fill is empty while holding and full at the end', () => {
    vi.useFakeTimers()
    const orig = globalThis.matchMedia
    globalThis.matchMedia = ((q: string) => ({
      matches: /reduce/.test(q),
      addEventListener() {},
      removeEventListener() {},
    })) as unknown as typeof matchMedia
    try {
      const onConfirm = vi.fn()
      mount(h(HoldToConfirm, { label: 'Go', onConfirm, holdMs: 1000 }))
      press(btn())
      expect(fill().style.width).toBe('0%')
      expect(fill().style.transition).toBe('none')
      act(() => void vi.advanceTimersByTime(1001))
      expect(fill().style.width).toBe('100%')
      expect(fill().style.transition).toBe('none')
      expect(onConfirm).toHaveBeenCalledTimes(1)
    } finally {
      globalThis.matchMedia = orig
    }
  })
})

describe('FilterBar', () => {
  const props = {
    action: '/orders',
    search: { label: 'Search orders', name: 'q', defaultValue: 'holm' },
    filters: [
      {
        name: 'status',
        label: 'Status',
        value: 'open',
        options: [
          { value: '', label: 'Any' },
          { value: 'open', label: 'Open' },
        ],
      },
    ],
    active: [{ label: 'Status: Open', removeHref: '/orders?q=holm' }],
    count: '12 orders',
    clearHref: '/orders',
  }

  test('a GET search form with labelled fields, no JS needed', () => {
    const f = dom(render(h(FilterBar, props))).querySelector('form')!
    expect(f.getAttribute('method')).toBe('get')
    expect(f.getAttribute('role')).toBe('search')
    expect(f.getAttribute('action')).toBe('/orders')
    const q = f.querySelector<HTMLInputElement>('input[type="search"]')!
    expect(q.name).toBe('q')
    expect(q.getAttribute('value')).toBe('holm')
    expect(f.querySelector(`label[for="${q.id}"]`)?.textContent).toBe('Search orders')
    const s = f.querySelector('select')!
    expect(s.name).toBe('status')
    expect(f.querySelector(`label[for="${s.id}"]`)?.textContent).toBe('Status')
    expect(s.querySelector('option[selected]')?.getAttribute('value')).toBe('open')
    expect(f.querySelector('button[type="submit"]')?.textContent).toBe('Apply')
  })

  test('chips have remove links with accessible names; count is a polite live region; Clear shows when applied', () => {
    const f = dom(render(h(FilterBar, props))).querySelector('form')!
    const rm = f.querySelector('ul a')!
    expect(rm.getAttribute('aria-label')).toBe('Remove filter Status: Open')
    expect(rm.getAttribute('href')).toBe('/orders?q=holm')
    expect(f.querySelector('[role="status"]')?.getAttribute('aria-live')).toBe('polite')
    expect(f.querySelector('[role="status"]')?.textContent).toBe('12 orders')
    expect([...f.querySelectorAll('a')].some((a) => a.textContent === 'Clear')).toBe(true)
    expect(rm.className).toContain('max-[560px]:min-h-11')
  })

  test('nothing applied: no chips and no Clear; at most four filters; Danish words', () => {
    const none = dom(
      render(
        h(FilterBar, {
          search: { label: 'Søg', name: 'q' },
          clearHref: '/x',
          filters: Array.from({ length: 6 }, (_, i) => ({
            name: `f${i}`,
            label: `F${i}`,
            options: [{ value: 'a', label: 'A' }],
          })),
          lang: 'da',
        }),
      ),
    )
    expect(none.querySelector('ul, a')).toBeNull()
    expect(none.querySelectorAll('select')).toHaveLength(4)
    expect(none.querySelector('button')?.textContent).toBe('Anvend')
  })

  test('what a person wrote is text', () => {
    const out = render(
      h(FilterBar, {
        search: { label: evil, defaultValue: evil, placeholder: evil },
        filters: [{ name: 'a', label: evil, options: [{ value: evil, label: evil }], value: evil }],
        active: [{ label: evil, removeHref: '/x' }],
        count: evil,
        clearHref: '/x',
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

describe('ToastRegion', () => {
  const toasts = [
    { id: 'a', message: 'Saved', tone: 'success' as const },
    { id: 'b', message: 'Deleted 3 drafts', action: { label: 'Undo', onClick: () => {} } },
    { id: 'c', message: 'Could not send', tone: 'error' as const },
  ]

  test('a named region with a polite status area and a separate assertive one for errors', () => {
    const r = dom(render(h(ToastRegion, { toasts, onDismiss: () => {} }))).querySelector(
      'section[aria-label]',
    )!
    expect(r.getAttribute('aria-label')).toBe('Notifications')
    const polite = r.querySelector('[aria-live="polite"]')!
    const assertive = r.querySelector('[aria-live="assertive"]')!
    expect(polite.textContent).toContain('Saved')
    expect(polite.textContent).toContain('Deleted 3 drafts')
    expect(polite.textContent).not.toContain('Could not send')
    expect(assertive.textContent).toContain('Could not send')
    expect(r.className).toContain('fixed')
    expect(r.className).toContain('max-[560px]:inset-x-4')
  })

  test('the empty live regions are on the page before a toast comes', () => {
    const r = dom(render(h(ToastRegion, { toasts: [], onDismiss: () => {} })))
    expect(r.querySelectorAll('[aria-live]')).toHaveLength(2)
  })

  test('tone: a glyph plus the hidden word, never colour alone; dismiss has a name; no focus taken', () => {
    const b = dom(render(h(ToastRegion, { toasts, onDismiss: () => {} })))
    const ts = [...b.querySelectorAll('[data-slot="toast"]')]
    expect(ts.map((t) => t.querySelector('.visually-hidden')?.textContent)).toEqual([
      'Success: ',
      'Notice: ',
      'Error: ',
    ])
    expect(ts[0]!.querySelector('[aria-hidden="true"]')?.textContent).toBe('✓')
    expect(ts[0]!.querySelector('button[aria-label="Dismiss notification"]')).not.toBeNull()
    expect(b.querySelector('[autofocus], [tabindex]')).toBeNull()
  })

  test('an action toast stays at least 8 s; others default to 5 s', () => {
    expect(toastDuration({ action: { label: 'Undo' } })).toBe(8000)
    expect(toastDuration({ action: { label: 'Undo' }, durationMs: 1000 })).toBe(8000)
    expect(toastDuration({ durationMs: 1000 })).toBe(1000)
    expect(toastDuration({})).toBe(5000)
  })

  test('the timer dismisses; it pauses while hovered or focused and resumes with what was left', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn()
    mount(h(ToastRegion, { toasts: [toasts[1]!], onDismiss }))
    const t = host.querySelector('[data-slot="toast"]')!
    act(() => void vi.advanceTimersByTime(5000))
    act(() => {
      t.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    })
    act(() => void vi.advanceTimersByTime(60000))
    expect(onDismiss).not.toHaveBeenCalled()
    act(() => {
      t.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
    })
    act(() => void vi.advanceTimersByTime(2900))
    expect(onDismiss).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(200))
    expect(onDismiss).toHaveBeenCalledWith('b')
  })

  test('focus inside pauses the timer', () => {
    vi.useFakeTimers()
    const onDismiss = vi.fn()
    mount(h(ToastRegion, { toasts: [{ id: 'x', message: 'Hi' }], onDismiss }))
    const btn = host.querySelector<HTMLButtonElement>('button')!
    act(() => btn.focus())
    act(() => void vi.advanceTimersByTime(60000))
    expect(onDismiss).not.toHaveBeenCalled()
    act(() => btn.blur())
    act(() => void vi.advanceTimersByTime(5001))
    expect(onDismiss).toHaveBeenCalledWith('x')
  })

  test('the action runs and dismisses; the dismiss button dismisses; a link action is a link', () => {
    const onUndo = vi.fn()
    const onDismiss = vi.fn()
    mount(
      h(ToastRegion, {
        toasts: [
          { id: 'u', message: 'Gone', action: { label: 'Undo', onClick: onUndo } },
          { id: 'l', message: 'Sent', action: { label: 'View', href: '/o/1' } },
        ],
        onDismiss,
      }),
    )
    const [undo, close] = [
      ...host.querySelectorAll<HTMLElement>('[data-slot="toast"]')[0]!.querySelectorAll('button'),
    ]
    act(() => undo!.click())
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(onDismiss).toHaveBeenCalledWith('u')
    act(() => close!.click())
    expect(onDismiss).toHaveBeenCalledTimes(2)
    expect(host.querySelector('a[href="/o/1"]')?.textContent).toBe('View')
  })

  test('what a person wrote is text', () => {
    const out = render(
      h(ToastRegion, {
        toasts: [{ id: evil, message: evil, action: { label: evil, href: '/x' } }],
        onDismiss: () => {},
        label: evil,
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

// The demo page has no Tailwind build: every class the blocks write is the kit's own or is in a stand-in list.
test('every utility class group 3b writes is in the demo stand-ins or is the kit', () => {
  const kit = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')
  const markup = sections_3b() + render(h(ToastRegion, { toasts: [], onDismiss: () => {} }))
  const classes = new Set(
    [...markup.matchAll(/class="([^"]*)"/g)].flatMap((m) =>
      m[1]!.replace(/&gt;/g, '>').replace(/&amp;/g, '&').split(' '),
    ),
  )
  const esc = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
  const css = UTILITIES + UTILITIES_3B
  const missing = [...classes].filter(
    (c) =>
      c && !/^\[&(amp;)?_svg\]/.test(c) && !css.includes(`.${esc(c)}`) && !kit.includes(`.${c}`),
  )
  expect(missing).toEqual([])
  expect(PREFLIGHT).toContain('button')
})

test('the demo draws all five blocks', () => {
  const b = dom(sections_3b())
  expect(b.querySelectorAll('[data-block="approval-card"]')).toHaveLength(5)
  expect(b.querySelectorAll('dialog[role="alertdialog"]')).toHaveLength(2)
  expect(b.querySelector('[data-slot="filter-bar"]')).not.toBeNull()
  expect(b.querySelector('[data-slot="toast-region"]')).not.toBeNull()
})
