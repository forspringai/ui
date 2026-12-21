// @vitest-environment happy-dom
// Spring's chat on shadcn's chat parts (D-272): SpringChatPanel's rows are Message, Bubble and Marker with MessageScroller's
// slot names on the kit's log; springChat() draws the same chat as server markup (kit or barecn) and SPRING_CHAT_SCRIPT makes
// Enter send. The older SpringChatPanel cases in test/blocks-4b.test.ts stay as they were.

import { act, createElement as h, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, test, vi } from 'vitest'
import { Bubble, BubbleContent, Marker, Message, MessageHeader } from '../src/blocks/index.ts'
import { SpringChatPanel } from '../src/blocks/spring-chat-panel.ts'
import {
  type ApprovalOptions,
  SPRING_CHAT_SCRIPT,
  type SpringChatOptions,
  springChat,
  springChatScript,
} from '../src/html.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const evil = `<script>alert("x")</script>`
const noop = () => {}
const dom = (markup: string) => {
  document.body.innerHTML = markup
  return document.body
}
const react = (el: ReactElement) => dom(renderToStaticMarkup(el))

async function mount(el: ReactElement) {
  const host = document.createElement('div')
  document.body.replaceChildren(host)
  const root = createRoot(host)
  await act(async () => root.render(el))
  return host
}

const messages = [
  { id: '1', from: 'you' as const, text: 'Shorten the heading', at: '3 h ago' },
  { id: '2', from: 'spring' as const, text: 'Done.', note: 'Version 14 to 15' },
]

describe('the vendored parts', () => {
  test('Message, Bubble and Marker write shadcn data-slot and data attributes', () => {
    const b = react(
      h(
        Message,
        { align: 'end' },
        h(Bubble, { variant: 'muted', align: 'end' }, h(BubbleContent, null, 'Hi')),
        h(Marker, { variant: 'separator' }, 'Today'),
      ),
    )
    const m = b.querySelector('[data-slot="message"]')!
    expect(m.getAttribute('data-align')).toBe('end')
    const bubble = m.querySelector('[data-slot="bubble"]')!
    expect([bubble.getAttribute('data-variant'), bubble.getAttribute('data-align')]).toEqual([
      'muted',
      'end',
    ])
    expect(bubble.querySelector('[data-slot="bubble-content"]')?.textContent).toBe('Hi')
    expect(m.querySelector('[data-slot="marker"]')?.getAttribute('data-variant')).toBe('separator')
  })

  test('MessageHeader asChild is its child element, with the slot and both classes', () => {
    const b = react(
      h(MessageHeader, { asChild: true }, h('p', { className: 'mine' }, h('span', null, 'You'))),
    )
    const p = b.querySelector('p')!
    expect(p.getAttribute('data-slot')).toBe('message-header')
    expect(p.className).toContain('mine')
    expect(p.className).toContain('text-muted-foreground')
  })

  test('no class is a raw colour or a computed oklch()', () => {
    const out = renderToStaticMarkup(
      h(
        'div',
        null,
        ...(['default', 'secondary', 'muted', 'outline', 'ghost', 'destructive'] as const).map(
          (v) => h(Bubble, { key: v, variant: v }, h(BubbleContent, null, v)),
        ),
      ),
    )
    expect(out).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|oklch\(|text-white/i)
  })
})

describe('SpringChatPanel on the parts', () => {
  test('the log is MessageScroller-named: viewport with role=log, aria-live polite, a name and a tab stop; content is the ol', () => {
    const b = react(h(SpringChatPanel, { messages, onSend: noop }))
    const root = b.querySelector('[data-slot="message-scroller"]')!
    const log = root.querySelector('[data-slot="message-scroller-viewport"]')!
    expect(log.getAttribute('role')).toBe('log')
    expect(log.getAttribute('aria-live')).toBe('polite')
    expect(log.getAttribute('aria-label')).toBe('Conversation with Spring')
    expect(log.getAttribute('tabindex')).toBe('0')
    const ol = log.querySelector('ol[data-slot="message-scroller-content"]')!
    expect([...ol.children].map((li) => li.getAttribute('data-slot'))).toEqual([
      'message-scroller-item',
      'message-scroller-item',
    ])
  })

  test('yours is a muted bubble at the end, Spring’s a ghost bubble at the start; the note is the footer', () => {
    const b = react(h(SpringChatPanel, { messages, onSend: noop }))
    const [you, spring] = [...b.querySelectorAll('li[data-from]')]
    const look = (li: Element) => [
      li.querySelector('[data-slot="message"]')?.getAttribute('data-align'),
      li.querySelector('[data-slot="bubble"]')?.getAttribute('data-variant'),
    ]
    expect(look(you!)).toEqual(['end', 'muted'])
    expect(look(spring!)).toEqual(['start', 'ghost'])
    expect(you!.querySelector('[data-slot="bubble-content"]')?.textContent).toBe(
      'Shorten the heading',
    )
    expect(spring!.querySelector('[data-slot="message-footer"]')?.textContent).toBe(
      'Version 14 to 15',
    )
    expect(you!.querySelector(':scope > p[data-slot="message-header"]')?.textContent).toBe(
      'You3 h ago',
    )
  })

  test('pending: a Marker in the log, the spinner hidden as its icon and the words in the shimmer', () => {
    const b = react(h(SpringChatPanel, { messages, onSend: noop, pending: true }))
    const li = b.querySelector('ol > li:last-child[data-slot="chat-pending"]')!
    const marker = li.querySelector('[data-slot="marker"]')!
    expect(
      marker.querySelector('[data-slot="marker-icon"][aria-hidden="true"] .spinner'),
    ).not.toBeNull()
    const words = marker.querySelector('[data-slot="marker-content"]')!
    expect(words.classList.contains('spring-chat-shimmer')).toBe(true)
    expect(words.textContent).toBe('Spring is working')
  })

  test('an approval card sits in the stream, inside its message, after the bubble', () => {
    const b = react(
      h(SpringChatPanel, {
        onSend: noop,
        messages: [
          ...messages,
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
    const log = b.querySelector('[role="log"]')!
    const card = log.querySelector('[data-block="approval-card"]')!
    const content = card.closest('[data-slot="message-content"]')!
    expect(content.closest('li')?.getAttribute('data-from')).toBe('spring')
    expect(content.firstElementChild?.getAttribute('data-slot')).toBe('bubble')
    expect(log.querySelectorAll('li').length).toBe(3)
  })

  test('the error is an alert after the composer, with Try again', () => {
    const b = react(
      h(SpringChatPanel, { messages, onSend: noop, error: 'No answer.', onRetry: noop }),
    )
    const alert = b.querySelector('[role="alert"]')!
    expect(alert.previousElementSibling?.tagName).toBe('FORM')
    expect(alert.querySelector('button')?.textContent).toBe('Try again')
  })

  test('Enter does not send while Spring is working, nor while an input method composes', async () => {
    const onSend = vi.fn()
    const host = await mount(h(SpringChatPanel, { messages, onSend, pending: true }))
    const ta = host.querySelector('textarea')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(ta, 'Hi')
      ta.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      ta.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      )
    })
    expect(onSend).not.toHaveBeenCalled()

    const idle = vi.fn()
    const host2 = await mount(h(SpringChatPanel, { messages, onSend: idle }))
    const ta2 = host2.querySelector('textarea')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(ta2, 'Hi')
      ta2.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      ta2.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          isComposing: true,
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    expect(idle).not.toHaveBeenCalled()
    await act(async () => {
      ta2.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      )
    })
    expect(idle).toHaveBeenCalledExactlyOnceWith('Hi')
  })
})

const ask: ApprovalOptions = {
  lang: 'en',
  id: 'ask',
  agent: 'Spring',
  headingLevel: 3,
  title: 'Send reminder to 14 customers',
  changes: { items: ['14 customers'] },
  approve: { label: 'Send', action: '/approve', fields: { csrf: 't' } },
  reject: { label: 'Do not send', action: '/reject', fields: { csrf: 't' } },
}

const base: SpringChatOptions = {
  lang: 'en',
  id: 'chat',
  messages,
  send: { action: '/chat/send', fields: { csrf: 't' } },
}
const server = (o: Partial<SpringChatOptions> = {}) => dom(String(springChat({ ...base, ...o })))

describe('springChat(): the server twin', () => {
  test('a section named by its heading; the log is role=log, aria-live polite, named, a tab stop, an ol of items', () => {
    const b = server({ level: 3 })
    const s = b.querySelector('section.spring-chat#chat')!
    expect(s.getAttribute('aria-labelledby')).toBe('chat-title')
    expect(s.querySelector('h3#chat-title')?.textContent).toBe('Write with Spring')
    const log = s.querySelector('.spring-chat-log')!
    expect(log.getAttribute('role')).toBe('log')
    expect(log.getAttribute('aria-live')).toBe('polite')
    expect(log.getAttribute('aria-label')).toBe('Conversation with Spring')
    expect(log.getAttribute('tabindex')).toBe('0')
    expect(log.getAttribute('data-slot')).toBe('message-scroller-viewport')
    const items = [...log.querySelectorAll('ol.spring-chat-list > li.spring-chat-item')]
    expect(
      items.map((li) => [li.id, li.getAttribute('data-from'), li.getAttribute('data-align')]),
    ).toEqual([
      ['chat-m-1', 'you', 'end'],
      ['chat-m-2', 'spring', 'start'],
    ])
    expect([...log.querySelectorAll('.spring-chat-sender')].map((x) => x.textContent)).toEqual([
      'You',
      'Spring',
    ])
    expect(items[0]!.querySelector('.spring-chat-bubble')?.getAttribute('data-variant')).toBe(
      'muted',
    )
    expect(items[1]!.querySelector('.spring-chat-bubble')?.getAttribute('data-variant')).toBe(
      'ghost',
    )
    expect(items[1]!.querySelector('.spring-chat-footer')?.textContent).toBe('Version 14 to 15')
  })

  test('the composer is a POST form with the hidden fields, a labelled textarea, its hint and Send', () => {
    const b = server()
    const f = b.querySelector('form.spring-chat-composer')!
    expect([f.getAttribute('method'), f.getAttribute('action')]).toEqual(['post', '/chat/send'])
    expect(f.querySelector<HTMLInputElement>('input[type="hidden"][name="csrf"]')?.value).toBe('t')
    const ta = f.querySelector('textarea[name="message"]')!
    expect(f.querySelector(`label[for="${ta.id}"]`)?.textContent).toBe('Your message to Spring')
    expect(b.querySelector(`#${ta.getAttribute('aria-describedby')}`)?.textContent).toMatch(
      /Shift\+Enter/,
    )
    expect(ta.getAttribute('maxlength')).toBe('4000')
    expect(f.querySelector('button[type="submit"]')?.textContent).toBe('Send')
    expect(f.hasAttribute('aria-busy')).toBe(false)
  })

  test('pending: a Marker line with a hidden spinner and the shimmer words; the form and Send are busy', () => {
    const b = server({ pending: true })
    const li = b.querySelector('ol > li:last-child[data-slot="chat-pending"]')!
    expect(li.querySelector('.spring-chat-marker-icon[aria-hidden="true"] .spinner')).not.toBeNull()
    expect(li.querySelector('.spring-chat-shimmer')?.textContent).toBe('Spring is working')
    expect(b.querySelector('form')?.getAttribute('aria-busy')).toBe('true')
    const send = b.querySelector('form button[type="submit"]')!
    expect(send.getAttribute('aria-busy')).toBe('true')
    expect(send.textContent).toContain('Sending')
  })

  test('error: an alert with the words and Try again as a POST form, in barecn and in the kit', () => {
    const retry = { action: '/chat/retry', fields: { csrf: 't' } }
    const bc = server({ ui: 'barecn', error: 'No answer.', retry })
    const alert = bc.querySelector('.alert[data-variant="destructive"][role="alert"]')!
    expect(alert.querySelector('strong')?.textContent).toBe('The message did not go through')
    expect(alert.querySelector('section')?.textContent).toBe('No answer.')
    const form = alert.querySelector('footer > form[method="post"]')!
    expect(form.getAttribute('action')).toBe('/chat/retry')
    expect(form.querySelector('button.btn')?.textContent).toBe('Try again')
    const kit = server({ ui: 'kit', error: 'No answer.', retry })
    const notice = kit.querySelector('.notice.error[role="alert"]')!
    expect(notice.querySelector('form button')?.textContent).toBe('Try again')
    expect(server({ error: 'x' }).querySelector('[role="alert"] button')).toBeNull()
    expect(server().querySelector('[role="alert"]')).toBeNull()
  })

  test('an approval is drawn in the stream, inside the message that asks', () => {
    const b = server({
      messages: [...messages, { id: '3', from: 'spring', text: 'May I?', approval: ask }],
    })
    const sec = b.querySelector('.spring-chat-log li#chat-m-3 .spring-chat-content > section#ask')!
    expect(sec.querySelector('h3')?.textContent).toBe('Send reminder to 14 customers')
    expect(sec.previousElementSibling?.classList.contains('spring-chat-bubble')).toBe(true)
  })

  test('empty: no list, a heading one below the title and what to do', () => {
    const b = server({ messages: [] })
    expect(b.querySelector('ol')).toBeNull()
    expect(b.querySelector('.spring-chat-empty h3')?.textContent).toBe('No messages yet')
  })

  test('barecn draws the field and Send with barecn classes; the kit draws them bare', () => {
    const bc = server({ ui: 'barecn' })
    expect(bc.querySelector('textarea')?.className).toBe('textarea')
    expect(bc.querySelector('form button')?.className).toBe('btn')
    const kit = server({ ui: 'kit' })
    expect(kit.querySelector('textarea')?.hasAttribute('class')).toBe(false)
    expect(kit.querySelector('form button')?.hasAttribute('class')).toBe(false)
  })

  test('words follow lang: da, en and es', () => {
    expect(server({ lang: 'da' }).querySelector('h2')?.textContent).toBe('Skriv med Spring')
    expect(
      server({ lang: 'es' }).querySelector('.spring-chat-log')?.getAttribute('aria-label'),
    ).toBe('Conversación con Spring')
  })

  test('text is text, never markup', () => {
    const out = String(
      springChat({
        ...base,
        title: evil,
        error: evil,
        retry: { action: '/r' },
        messages: [{ id: evil, from: 'spring', text: evil, at: evil, note: evil, extra: evil }],
      }),
    )
    expect(out).not.toContain('<script>')
    expect(String(springChat({ ...base, send: { action: 'javascript:alert(1)' } }))).toContain(
      'action="#"',
    )
  })
})

describe('SPRING_CHAT_SCRIPT', () => {
  beforeAll(() => {
    new Function(SPRING_CHAT_SCRIPT)()
  })

  const page = (o: Partial<SpringChatOptions> = {}) => {
    const b = server(o)
    const form = b.querySelector<HTMLFormElement>('form.spring-chat-composer')!
    const ta = form.querySelector('textarea')!
    const submit = vi.fn()
    form.requestSubmit = submit
    const key = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
      ta.dispatchEvent(e)
      return e
    }
    return { ta, submit, key }
  }

  test('Enter sends the form; Shift+Enter is a new line; an empty message is not sent', () => {
    const { ta, submit, key } = page()
    expect(key({ key: 'Enter' }).defaultPrevented).toBe(true)
    expect(submit).not.toHaveBeenCalled()
    ta.value = 'Hello'
    expect(key({ key: 'Enter', shiftKey: true }).defaultPrevented).toBe(false)
    expect(submit).not.toHaveBeenCalled()
    key({ key: 'Enter' })
    expect(submit).toHaveBeenCalledOnce()
  })

  test('nothing is sent while an input method composes or while Spring is working', () => {
    const one = page()
    one.ta.value = 'Hello'
    one.key({ key: 'Enter', isComposing: true })
    expect(one.submit).not.toHaveBeenCalled()
    const busy = page({ pending: true })
    busy.ta.value = 'Hello'
    busy.key({ key: 'Enter' })
    expect(busy.submit).not.toHaveBeenCalled()
  })

  test('a textarea outside a chat is left alone', () => {
    dom('<form><textarea></textarea></form>')
    const ta = document.querySelector('textarea')!
    const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    ta.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
  })

  test('springChatScript() is the script in a tag, with a clean nonce', () => {
    expect(String(springChatScript('a"b'))).toBe(
      `<script nonce="ab">${SPRING_CHAT_SCRIPT}</script>`,
    )
  })
})
