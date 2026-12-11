// @vitest-environment happy-dom
// The React ActionDialog (D-170) in a DOM: the kit's dialog markup (dialog() in html.ts, D-23) and its laws, held by a
// controlled component with no page script. happy-dom has no top layer, no inertness and no Escape key of its own, so the
// browser's half (the focus trap, Escape as a key, the backdrop) is test/react-dialog-browser.test.ts in Chromium; here the
// cancel and close events the browser sends are sent by hand.

import { act, createElement as h, type ReactElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { dialog } from '../src/html.ts'
import { ActionDialog, type ActionDialogProps } from '../src/react.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Extra = Partial<ActionDialogProps> & {
  /** What the parent does with onOpenChange(false): close (default) or keep it open. */
  refuse?: boolean
  spy?: (open: boolean) => void
}

/** A page with an opener button, the dialog, and state for `open` as an app keeps it. */
function Harness(p: Extra): ReactElement {
  const [open, setOpen] = useState(false)
  const { refuse, spy, ...more } = p
  return h(
    'div',
    null,
    h('button', { id: 'opener', type: 'button', onClick: () => setOpen(true) }, 'Slet tabellen'),
    h(ActionDialog, {
      lang: 'da',
      title: 'Slet tabellen ordrer?',
      ...more,
      open,
      onOpenChange: (o: boolean) => {
        spy?.(o)
        if (!refuse) setOpen(o)
      },
    } as ActionDialogProps),
    h('button', { id: 'after', type: 'button' }, 'Efter'),
  )
}

let root: Root | undefined
let host: HTMLElement
const dlg = () => host.querySelector('dialog')!
const buttons = () => [...dlg().querySelectorAll<HTMLButtonElement>('.dialog-actions > button')]
const active = () => document.activeElement

async function mount(p: Extra = {}) {
  host = document.createElement('div')
  document.body.append(host)
  const r = createRoot(host)
  root = r
  await act(async () => r.render(h(Harness, p)))
}
/** The opener takes focus and is pressed, as a person does. */
async function openIt() {
  const o = host.querySelector<HTMLButtonElement>('#opener')!
  o.focus()
  await act(async () => o.click())
}
/** What a browser sends on Escape over a modal dialog: a cancelable cancel, and a close if nobody prevented it. */
async function escape() {
  await act(async () => {
    const e = new Event('cancel', { cancelable: true })
    dlg().dispatchEvent(e)
    if (!e.defaultPrevented) dlg().close()
  })
}

beforeEach(() => {
  document.body.innerHTML = ''
})
afterEach(async () => {
  const r = root
  root = undefined
  if (r) await act(async () => r.unmount())
  vi.restoreAllMocks()
})

describe('the markup is dialog()’s', () => {
  /** Each element as tag.class, depth first, ids and words left out: the shape the CSS and the audit read. */
  const shape = (markup: string) => {
    const t = document.createElement('template')
    t.innerHTML = markup
    const out: string[] = []
    const walk = (el: Element, depth: number) => {
      if (el.tagName === 'FORM' && el.getAttribute('method') === 'dialog') return // the helper's no-script close form
      out.push(
        `${'  '.repeat(depth)}${el.tagName.toLowerCase()}${[...el.classList].map((c) => `.${c}`).join('')}`,
      )
      for (const c of el.children) walk(c, depth + 1)
    }
    for (const c of t.content.children) walk(c, 0)
    return out
  }

  test('a destructive confirm has the same elements and classes as dialog() with alert', () => {
    const react = renderToStaticMarkup(
      h(ActionDialog, {
        lang: 'da',
        open: false,
        onOpenChange: () => {},
        title: 'Slet tabellen ordrer?',
        destructive: true,
        onConfirm: () => {},
        confirmLabel: 'Slet tabellen',
        children: h('p', null, 'Det fjerner 1.204 rækker.'),
      }),
    )
    const kit = String(
      dialog({
        id: 'd',
        title: 'Slet tabellen ordrer?',
        body: 'x',
        close: 'Behold',
        actions: '',
        alert: true,
      }),
    ).replace(
      '<div class="dialog-body" id="d-body">x</div>',
      '<div class="dialog-body"><p>x</p></div>',
    )
    expect(shape(react)).toEqual([...shape(kit), '    button.danger'])
    const d = new DOMParser().parseFromString(react, 'text/html').querySelector('dialog')!
    expect(d.getAttribute('role')).toBe('alertdialog')
    expect(d.hasAttribute('open')).toBe(false)
    const title = d.querySelector('h2.dialog-title')!
    expect(d.getAttribute('aria-labelledby')).toBe(title.id)
    expect(d.getAttribute('aria-describedby')).toBe(d.querySelector('.dialog-body')!.id)
  })

  test('the buttons are the kit’s 44 px ones: the safe action first (ghost), then the confirm', () => {
    const react = renderToStaticMarkup(
      h(ActionDialog, {
        lang: 'en',
        open: false,
        onOpenChange: () => {},
        title: 'Rename the table?',
        onConfirm: () => {},
        confirmLabel: 'Rename',
      }),
    )
    expect(react).toContain(
      '<div class="dialog-actions"><button class="ghost" type="button">Close</button><button type="button">Rename</button></div>',
    )
    expect(react).not.toContain('small')
  })
})

describe('words and names', () => {
  const render = (p: Partial<ActionDialogProps>) => {
    const markup = renderToStaticMarkup(
      h(ActionDialog, {
        lang: 'da',
        open: false,
        onOpenChange: () => {},
        title: 'T',
        ...p,
      } as ActionDialogProps),
    )
    return new DOMParser().parseFromString(markup, 'text/html').querySelector('dialog')!
  }
  const labels = (d: Element) =>
    [...d.querySelectorAll('.dialog-actions button')].map((b) => b.textContent)

  test('the safe action’s default words come from the kit’s tables, Danish and English', () => {
    const c = { onConfirm: () => {}, confirmLabel: 'Slet' }
    expect(labels(render({ ...c, destructive: true }))).toEqual(['Behold', 'Slet'])
    expect(labels(render({ ...c, destructive: true, lang: 'en' }))).toEqual(['Keep', 'Slet'])
    expect(labels(render({ ...c }))).toEqual(['Luk', 'Slet'])
    expect(labels(render({ ...c, lang: 'en' }))).toEqual(['Close', 'Slet'])
    expect(labels(render({ ...c, cancelLabel: 'Behold tabellen' }))).toEqual([
      'Behold tabellen',
      'Slet',
    ])
  })

  test('with no onConfirm there is one button, the safe action', () => {
    expect(labels(render({}))).toEqual(['Luk'])
  })

  test('an ordinary dialog is named by its title only; a description describes it', () => {
    const plain = render({ children: 'Navnet ses af alle i organisationen.' })
    expect(plain.getAttribute('role')).toBeNull()
    expect(plain.getAttribute('aria-describedby')).toBeNull()
    // Plain text is a paragraph, as the kit's body is.
    expect(plain.querySelector('.dialog-body')!.innerHTML).toBe(
      '<p>Navnet ses af alle i organisationen.</p>',
    )
    const described = render({ description: 'Det tager et øjeblik.', destructive: true })
    const desc = described.querySelector('.dialog-body > p')!
    expect(desc.textContent).toBe('Det tager et øjeblik.')
    expect(described.getAttribute('aria-describedby')).toBe(desc.id)
    expect(described.getAttribute('aria-labelledby')).toBe(described.querySelector('h2')!.id)
  })

  test('className goes after dialog; id and data-* reach the <dialog>', () => {
    const d = render({
      id: 'rename',
      className: 'wide',
      'data-x': '1',
    } as Partial<ActionDialogProps>)
    expect(d.className).toBe('dialog wide')
    expect(d.id).toBe('rename')
    expect(d.getAttribute('data-x')).toBe('1')
  })
})

describe('the laws, controlled by `open`', () => {
  test('closed until open; open is showModal() (a modal, never the open attribute alone)', async () => {
    const show = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const plain = vi.spyOn(HTMLDialogElement.prototype, 'show')
    await mount({ onConfirm: () => {}, confirmLabel: 'Slet tabellen', destructive: true })
    expect(dlg().open).toBe(false)
    await openIt()
    expect(dlg().open).toBe(true)
    expect(show).toHaveBeenCalledTimes(1)
    expect(plain).not.toHaveBeenCalled()
  })

  test('on open the safe action has focus, even with a field first in the body', async () => {
    await mount({
      onConfirm: () => {},
      confirmLabel: 'Omdøb',
      children: h('input', { id: 'name', 'aria-label': 'Navn' }),
    })
    await openIt()
    expect(active()).toBe(buttons()[0])
    expect(buttons()[0]!.textContent).toBe('Luk')
  })

  test('the safe action asks to close, the dialog closes, and focus goes back to the opener', async () => {
    const spy = vi.fn()
    await mount({ spy, onConfirm: () => {}, confirmLabel: 'Slet tabellen', destructive: true })
    await openIt()
    await act(async () => buttons()[0]!.click())
    expect(spy).toHaveBeenCalledWith(false)
    expect(dlg().open).toBe(false)
    expect(active()?.id).toBe('opener')
  })

  test('the confirm calls onConfirm once and leaves `open` to the parent', async () => {
    const onConfirm = vi.fn()
    const spy = vi.fn()
    await mount({ spy, onConfirm, confirmLabel: 'Slet tabellen', destructive: true })
    await openIt()
    await act(async () => buttons()[1]!.click())
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(spy).not.toHaveBeenCalled()
    expect(dlg().open).toBe(true)
  })

  test('a busy confirm says so and a press does nothing', async () => {
    const onConfirm = vi.fn()
    await mount({ onConfirm, confirmLabel: 'Slet tabellen', destructive: true, busy: true })
    await openIt()
    const c = buttons()[1]!
    expect(c.getAttribute('aria-busy')).toBe('true')
    expect(c.disabled).toBe(false)
    await act(async () => c.click())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  test('Escape asks the parent (the cancel is prevented), closes, and focus goes back to the opener', async () => {
    const spy = vi.fn()
    await mount({ spy })
    await openIt()
    await escape()
    expect(spy).toHaveBeenCalledWith(false)
    expect(dlg().open).toBe(false)
    expect(active()?.id).toBe('opener')
  })

  test('a parent that keeps it open keeps it open: Escape, and a close the browser makes anyway', async () => {
    const spy = vi.fn()
    await mount({ spy, refuse: true })
    await openIt()
    await escape()
    expect(spy).toHaveBeenCalledWith(false)
    expect(dlg().open).toBe(true)
    // A second Escape with no activation between: Chrome closes with no cancel event. It is reported and drawn again.
    spy.mockClear()
    await act(async () => dlg().close())
    expect(spy).toHaveBeenCalledWith(false)
    expect(dlg().open).toBe(true)
  })

  test('a press on the dialog box or its backdrop does not close it', async () => {
    const spy = vi.fn()
    await mount({ spy })
    await openIt()
    // A click on the backdrop is reported on the dialog element itself.
    await act(async () => dlg().dispatchEvent(new MouseEvent('click', { bubbles: true })))
    await act(async () => dlg().querySelector('h2')!.click())
    expect(spy).not.toHaveBeenCalled()
    expect(dlg().open).toBe(true)
  })

  test('the forms inside are reset on close, so a half-typed name is gone next time', async () => {
    await mount({
      children: h('form', null, h('input', { name: 'n', defaultValue: '', 'aria-label': 'Navn' })),
    })
    await openIt()
    const input = dlg().querySelector('input')!
    input.value = 'ordr'
    await escape()
    expect(input.value).toBe('')
  })

  test('unmounted while open: it leaves the modal state and gives focus back', async () => {
    const outer = document.createElement('div')
    document.body.append(outer)
    const r = createRoot(outer)
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const props = { lang: 'da' as const, title: 'T', open: true, onOpenChange: () => {} }
    await act(async () => r.render(h(ActionDialog, props)))
    const d = outer.querySelector('dialog')!
    expect(d.open).toBe(true)
    expect(active()).toBe(d.querySelector('button'))
    const close = vi.spyOn(d, 'close')
    await act(async () => r.unmount())
    expect(close).toHaveBeenCalled()
    expect(active()).toBe(opener)
  })

  test('open from the first render opens it; open false after that closes it', async () => {
    function Flip(): ReactElement {
      const [open, setOpen] = useState(true)
      return h(
        'div',
        null,
        h('button', { id: 'flip', type: 'button', onClick: () => setOpen((o) => !o) }, 'x'),
        h(ActionDialog, { lang: 'en', title: 'T', open, onOpenChange: setOpen }),
      )
    }
    host = document.createElement('div')
    document.body.append(host)
    const r = createRoot(host)
    root = r
    await act(async () => r.render(h(Flip)))
    expect(dlg().open).toBe(true)
    await act(async () => host.querySelector<HTMLButtonElement>('#flip')!.click())
    expect(dlg().open).toBe(false)
  })
})
