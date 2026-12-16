// @vitest-environment happy-dom
// AppSpring blocks batch 4, group 4b (epic doz): SpringChatPanel and BoardLanes.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement as h, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test, vi } from 'vitest'
import { UTILITIES } from '../demo/blocks.ts'
import { UTILITIES_3A } from '../demo/blocks-3a.ts'
import { UTILITIES_3B } from '../demo/blocks-3b.ts'
import { sections_board, sections_chat, UTILITIES_4B } from '../demo/blocks-4b.ts'
import { type BoardLane, BoardLanes } from '../src/blocks/board-lanes.ts'
import { SpringChatPanel } from '../src/blocks/spring-chat-panel.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const evil = `<script>alert("x")</script>`
const render = (el: ReactElement) => renderToStaticMarkup(el)
const dom = (el: ReactElement | string) => {
  document.body.innerHTML = typeof el === 'string' ? el : render(el)
  return document.body
}

/** Mounts a block in happy-dom so handlers run. */
async function mount(el: ReactElement) {
  const host = document.createElement('div')
  document.body.replaceChildren(host)
  const root = createRoot(host)
  await act(async () => root.render(el))
  return {
    host,
    rerender: (e: ReactElement) => act(async () => root.render(e)),
  }
}

const noop = () => {}

describe('SpringChatPanel', () => {
  const messages = [
    { id: '1', from: 'you' as const, text: 'Shorten the heading', at: '3 h ago' },
    { id: '2', from: 'spring' as const, text: 'Done.', note: 'Version 14 to 15' },
  ]

  test('a log that is a live region, named, reachable by keyboard; senders are You and Spring', () => {
    const b = dom(h(SpringChatPanel, { messages, onSend: noop }))
    const log = b.querySelector('[role="log"]')!
    expect(log.getAttribute('aria-live')).toBe('polite')
    expect(log.getAttribute('aria-label')).toBe('Conversation with Spring')
    expect(log.getAttribute('tabindex')).toBe('0')
    const names = [...log.querySelectorAll('li > p > span:first-child')].map((s) => s.textContent)
    expect(names).toEqual(['You', 'Spring'])
    expect(b.textContent).not.toMatch(/Spring App/)
    expect(log.querySelector('li[data-from="spring"]')?.textContent).toContain('Version 14 to 15')
  })

  test('the panel is a section named by its heading; level picks the heading', () => {
    const s = dom(h(SpringChatPanel, { messages, onSend: noop, level: 3 })).querySelector(
      'section',
    )!
    const head = s.querySelector('h3')!
    expect(s.getAttribute('aria-labelledby')).toBe(head.id)
    expect(head.textContent).toBe('Write with Spring')
  })

  test('words follow lang', () => {
    const b = dom(h(SpringChatPanel, { lang: 'da', messages, onSend: noop }))
    expect(b.querySelector('h2')?.textContent).toBe('Skriv med Spring')
    expect(b.querySelector('label')?.textContent).toBe('Din besked til Spring')
    expect(b.querySelector('button[type="submit"]')?.textContent).toContain('Send')
  })

  test('an empty log shows a compact empty state', () => {
    const b = dom(h(SpringChatPanel, { messages: [], onSend: noop }))
    expect(b.querySelector('[data-slot="empty-state"][data-compact]')).not.toBeNull()
    expect(b.querySelector('ol')).toBeNull()
  })

  test('pending: a working line in the log, Send is disabled and aria-busy, with the spinner', () => {
    const b = dom(h(SpringChatPanel, { messages, onSend: noop, pending: true }))
    expect(b.querySelector('[data-slot="chat-pending"]')?.textContent).toBe('Spring is working')
    const send = b.querySelector('button[type="submit"]')!
    expect(send.hasAttribute('disabled')).toBe(true)
    expect(send.getAttribute('aria-busy')).toBe('true')
    expect(send.querySelector('.spinner')).not.toBeNull()
  })

  test('error: an alert with the words and Try again, only when onRetry is given', () => {
    const b = dom(
      h(SpringChatPanel, { messages, onSend: noop, error: 'No answer.', onRetry: noop }),
    )
    const alert = b.querySelector('[role="alert"][data-slot="chat-error"]')!
    expect(alert.textContent).toContain('No answer.')
    expect(alert.querySelector('button')?.textContent).toBe('Try again')
    expect(alert.querySelector('svg')).not.toBeNull()
    expect(
      dom(h(SpringChatPanel, { messages, onSend: noop, error: 'x' })).querySelector(
        '[data-slot="chat-error"] button',
      ),
    ).toBeNull()
    expect(
      dom(h(SpringChatPanel, { messages, onSend: noop })).querySelector('[role="alert"]'),
    ).toBeNull()
  })

  test('the composer has a label, a hint tied to the textarea and a 44 px phone Send', () => {
    const b = dom(h(SpringChatPanel, { messages, onSend: noop }))
    const ta = b.querySelector('textarea')!
    expect(b.querySelector(`label[for="${ta.id}"]`)).not.toBeNull()
    expect(
      b.querySelector(`#${CSS.escape(ta.getAttribute('aria-describedby')!)}`)?.textContent,
    ).toMatch(/Shift\+Enter/)
    expect(b.querySelector('button[type="submit"]')!.className).toContain('max-[560px]:w-full')
  })

  test('an approval is drawn inline with ApprovalCard under its message', () => {
    const b = dom(
      h(SpringChatPanel, {
        onSend: noop,
        messages: [
          {
            id: 'a',
            from: 'spring',
            text: 'May I?',
            approval: {
              title: 'Send reminder',
              requestedBy: 'Spring',
              status: 'pending',
              approve: { label: 'Yes' },
              decline: { label: 'No' },
              onApprove: noop,
            },
          },
        ],
      }),
    )
    const card = b.querySelector('li [data-block="approval-card"]')!
    expect(card.querySelector('h2')?.textContent).toBe('Send reminder')
    expect([...card.querySelectorAll('button')].map((x) => x.textContent)).toEqual(['Yes', 'No'])
  })

  test('Enter sends the text and clears the composer; Shift+Enter does not send; empty text does not send', async () => {
    const onSend = vi.fn()
    const { host } = await mount(h(SpringChatPanel, { messages, onSend }))
    const ta = host.querySelector('textarea')!
    const type = async (value: string) => {
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      await act(async () => {
        set.call(ta, value)
        ta.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    const key = async (init: KeyboardEventInit) =>
      act(async () => {
        ta.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
      })
    await key({ key: 'Enter' })
    expect(onSend).not.toHaveBeenCalled()
    await type('  Hello  ')
    await key({ key: 'Enter', shiftKey: true })
    expect(onSend).not.toHaveBeenCalled()
    await key({ key: 'Enter' })
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Hello')
    expect(ta.value).toBe('')
  })

  test('Send is disabled while the composer is empty, and the Send button sends', async () => {
    const onSend = vi.fn()
    const { host } = await mount(h(SpringChatPanel, { messages, onSend }))
    const send = host.querySelector<HTMLButtonElement>('button[type="submit"]')!
    expect(send.disabled).toBe(true)
    const ta = host.querySelector('textarea')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(ta, 'Hi')
      ta.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(send.disabled).toBe(false)
    await act(async () => {
      send.click()
    })
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Hi')
  })

  test('Try again calls onRetry', async () => {
    const onRetry = vi.fn()
    const { host } = await mount(
      h(SpringChatPanel, { messages, onSend: noop, error: 'x', onRetry }),
    )
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-slot="chat-error"] button')!.click()
    })
    expect(onRetry).toHaveBeenCalledOnce()
  })

  test('text is text, never markup', () => {
    const out = render(
      h(SpringChatPanel, {
        title: evil,
        onSend: noop,
        error: evil,
        onRetry: noop,
        messages: [{ id: evil, from: 'spring', text: evil, at: evil, note: evil }],
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

describe('BoardLanes', () => {
  const lanes: BoardLane[] = [
    {
      id: 'new',
      title: 'New',
      cards: [
        {
          id: 'c1',
          title: 'Order 1',
          href: '/o/1',
          status: { label: 'Needs review', tone: 'warning' },
          facts: [{ label: 'Supplier', value: 'Holm Snedkeri' }],
        },
        { id: 'c2', title: 'Order 2' },
      ],
    },
    { id: 'done', title: 'Done', cards: [] },
  ]

  test('a named group of lanes; each lane is a section named by its heading, with its count', () => {
    const b = dom(h(BoardLanes, { label: 'Orders by stage', lanes, onMove: noop }))
    expect(b.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Orders by stage')
    const secs = [...b.querySelectorAll('section')]
    expect(secs).toHaveLength(2)
    for (const s of secs) {
      const head = s.querySelector('h2')!
      expect(s.getAttribute('aria-labelledby')).toBe(head.id)
    }
    expect(secs[0]!.querySelector('h2')?.textContent).toBe('New2')
    expect(secs[0]!.querySelector('h2 [data-slot="badge"]')?.textContent).toBe('2')
    expect(secs[1]!.querySelector('h2 [data-slot="badge"]')?.textContent).toBe('0')
  })

  test('a card: title (a link with an href), facts as a dl, the status as a word in a Badge', () => {
    const c = dom(h(BoardLanes, { label: 'B', lanes, onMove: noop })).querySelector('li')!
    expect(c.querySelector('h3 a')?.getAttribute('href')).toBe('/o/1')
    expect(c.querySelector('dt')?.textContent).toBe('Supplier')
    expect(c.querySelector('dd')?.textContent).toBe('Holm Snedkeri')
    const badge = c.querySelector('[data-slot="badge"]')!
    expect(badge.textContent).toBe('Needs review')
    expect(badge.getAttribute('data-variant')).toBe('warning')
    // a card without an href has a plain title
    const c2 = document.body.querySelectorAll('li')[1]!
    expect(c2.querySelector('h3 a')).toBeNull()
    expect(c2.querySelector('h3')?.textContent).toBe('Order 2')
  })

  test('every card has a labelled select that lists the other lanes, not its own', () => {
    const b = dom(h(BoardLanes, { label: 'B', lanes, onMove: noop }))
    const sel = b.querySelector('li select')!
    expect(b.querySelector(`label[for="${sel.id}"]`)?.textContent).toBe('Move Order 1 to')
    expect([...sel.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Move to...',
      'Done',
    ])
    expect(b.querySelectorAll('li select')).toHaveLength(2)
  })

  test('a lane with cards scrolls inside itself and can be focused; an empty lane is a compact empty state', () => {
    const secs = [
      ...dom(h(BoardLanes, { label: 'B', lanes, onMove: noop })).querySelectorAll('section'),
    ]
    const ul = secs[0]!.querySelector('ul')!
    expect(ul.className).toContain('overflow-y-auto')
    expect(ul.getAttribute('tabindex')).toBe('0')
    expect(ul.getAttribute('aria-label')).toBe('Cards in New')
    const empty = secs[1]!.querySelector('[data-slot="empty-state"][data-compact]')!
    expect(empty.querySelector('h3')?.textContent).toBe('No cards')
    expect(secs[1]!.querySelector('ul')).toBeNull()
  })

  test('words follow lang', () => {
    const b = dom(h(BoardLanes, { lang: 'da', label: 'B', lanes, onMove: noop }))
    expect(b.querySelector('option')?.textContent).toBe('Flyt til...')
    expect(b.querySelector('[data-slot="empty-state"] h3')?.textContent).toBe('Ingen kort')
  })

  test('moving: the select calls onMove(card, to, from), says it in a status line and the select goes back to the card', async () => {
    const onMove = vi.fn()
    const { host, rerender } = await mount(h(BoardLanes, { label: 'B', lanes, onMove }))
    const sel = host.querySelector<HTMLSelectElement>('li select')!
    await act(async () => {
      sel.value = 'done'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onMove).toHaveBeenCalledExactlyOnceWith('c1', 'done', 'new')
    expect(host.querySelector('[role="status"]')?.textContent).toBe('Order 1 moved to Done')
    // the app moves the card; focus lands on the moved card's select
    const moved: BoardLane[] = [
      { ...lanes[0]!, cards: [lanes[0]!.cards[1]!] },
      { ...lanes[1]!, cards: [lanes[0]!.cards[0]!] },
    ]
    await rerender(h(BoardLanes, { label: 'B', lanes: moved, onMove }))
    const active = document.activeElement as HTMLElement
    expect(active.tagName).toBe('SELECT')
    expect(active.closest('[data-card-id]')?.getAttribute('data-card-id')).toBe('c1')
  })

  test('the placeholder option moves nothing; one lane has no select', async () => {
    const onMove = vi.fn()
    const { host } = await mount(h(BoardLanes, { label: 'B', lanes, onMove }))
    const sel = host.querySelector<HTMLSelectElement>('li select')!
    await act(async () => {
      sel.value = ''
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onMove).not.toHaveBeenCalled()
    expect(
      dom(h(BoardLanes, { label: 'B', lanes: [lanes[0]!], onMove })).querySelector('select'),
    ).toBeNull()
  })

  test('44 px phone targets on the card link; one column on a phone, a row from 561 px', () => {
    const b = dom(h(BoardLanes, { label: 'B', lanes, onMove: noop }))
    expect(b.querySelector('li h3 a')!.className).toContain('max-[560px]:min-h-11')
    const row = b.querySelector('[role="group"]')!
    expect(row.className).toContain('max-[560px]:flex-col')
    expect(row.className).toContain('min-[561px]:overflow-x-auto')
  })

  test('text is text, never markup', () => {
    const out = render(
      h(BoardLanes, {
        label: evil,
        onMove: noop,
        lanes: [
          {
            id: 'x',
            title: evil,
            emptyTitle: evil,
            cards: [
              {
                id: evil,
                title: evil,
                href: '/x',
                status: { label: evil },
                facts: [{ label: evil, value: evil }],
              },
            ],
          },
          { id: 'y', title: evil, cards: [], emptyTitle: evil, emptyText: evil },
        ],
      }),
    )
    expect(out).not.toContain('<script>')
  })
})

// The demo page has no Tailwind build: every class the blocks write is the kit's own or is in a stand-in list.
test('every utility class these blocks write is in the stand-in lists or is the kit own', () => {
  const kit = readFileSync(join(import.meta.dirname, '..', 'css', 'components.css'), 'utf8')
  const markup = (sections_chat() + sections_board())
    .replaceAll('&amp;', '&')
    .replaceAll('&gt;', '>')
  const classes = new Set([...markup.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(' ')))
  const esc = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)
  const css = UTILITIES + UTILITIES_3A + UTILITIES_3B + UTILITIES_4B
  const missing = [...classes].filter(
    (c) =>
      c && !/^\[&(amp;)?_svg\]/.test(c) && !css.includes(`.${esc(c)}`) && !kit.includes(`.${c}`),
  )
  expect(missing).toEqual([])
})
