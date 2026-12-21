// Spring's chat words (D-267), one table for both chats: SpringChatPanel (React, @forspring/ui/blocks; da and en) and springChat()
// (server markup, @forspring/ui/html; da, en and es). This file imports nothing, so either side can load it alone.

/** The agent's name, the same in every language (a name, so it is not in the words' table). */
export const SPRING_NAME = 'Spring'

type ChatWords = {
  title: string
  you: string
  log: string
  label: string
  hint: string
  send: string
  sending: string
  working: string
  errorTitle: string
  retry: string
  emptyTitle: string
  emptyText: string
}

export const SPRING_CHAT: Record<'da' | 'en' | 'es', ChatWords> = {
  da: {
    title: 'Skriv med Spring',
    you: 'Dig',
    log: 'Samtale med Spring',
    label: 'Din besked til Spring',
    hint: 'Enter sender. Shift+Enter giver ny linje.',
    send: 'Send',
    sending: 'Sender',
    working: 'Spring arbejder',
    errorTitle: 'Beskeden gik ikke igennem',
    retry: 'Prøv igen',
    emptyTitle: 'Ingen beskeder endnu',
    emptyText: 'Skriv til Spring herunder.',
  },
  en: {
    title: 'Write with Spring',
    you: 'You',
    log: 'Conversation with Spring',
    label: 'Your message to Spring',
    hint: 'Enter sends. Shift+Enter makes a new line.',
    send: 'Send',
    sending: 'Sending',
    working: 'Spring is working',
    errorTitle: 'The message did not go through',
    retry: 'Try again',
    emptyTitle: 'No messages yet',
    emptyText: 'Write to Spring below.',
  },
  es: {
    title: 'Escribe con Spring',
    you: 'Tú',
    log: 'Conversación con Spring',
    label: 'Tu mensaje para Spring',
    hint: 'Enter envía. Shift+Enter agrega una línea nueva.',
    send: 'Enviar',
    sending: 'Enviando',
    working: 'Spring está trabajando',
    errorTitle: 'El mensaje no se envió',
    retry: 'Reintentar',
    emptyTitle: 'Aún no hay mensajes',
    emptyText: 'Escribe a Spring abajo.',
  },
}
