// SPRING_CHAT_SCRIPT's source (D-272, springChat()). This file runs in the browser: it is typechecked against the DOM by
// tsconfig.scripts.json (pnpm typecheck), and pnpm build compiles it to the text src/page-scripts.ts exports.
//
// The chat works with no script: the composer is a POST form and Send submits it. The script adds what a person expects of a
// chat: Enter sends (the form's own submit, so its handlers and the button's progress run), Shift+Enter is a new line, text
// being composed with an input method is never sent, and an empty message is not sent. On load every log shows its newest
// message (scrolled to the end). It listens on the document, so a chat drawn later works too. A script, not a module: no
// import or export, one IIFE.

;(() => {
  const LOG = '.spring-chat-log'
  const end = (log: Element): void => {
    log.scrollTop = log.scrollHeight
  }
  const toEnd = (): void => {
    document.querySelectorAll(LOG).forEach(end)
  }
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    const t = e.target
    if (!(t instanceof HTMLTextAreaElement) || !t.closest('.spring-chat-composer')) return
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
    e.preventDefault()
    // Spring is still working on the last message (the form is aria-busy), or there is nothing to send.
    if (t.value.trim() === '' || !t.form || t.form.getAttribute('aria-busy') === 'true') return
    t.form.requestSubmit()
  })
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', toEnd)
  else toEnd()
})()
