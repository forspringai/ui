// dist/demo/blocks/spring-chat.html and board.html: the batch-4 AppSpring blocks of group 4b (epic doz): SpringChatPanel and BoardLanes,
// on the same page frame as demo/blocks-pages-3.ts (AppShell, the kit's CSS and shadcn-theme.css, UTILITIES as the stand-in for Tailwind).

import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppShell, type AppShellProps } from '../src/blocks/app-shell.ts'
import { PageHeader } from '../src/blocks/page-header.ts'
import { springChatScript } from '../src/html.ts'
import { PREFLIGHT, UTILITIES } from './blocks.ts'
import { UTILITIES_3A } from './blocks-3a.ts'
import { UTILITIES_3B } from './blocks-3b.ts'
import {
  BARECN_STANDIN,
  sections_board,
  sections_chat,
  sections_chat_barecn,
  UTILITIES_4B,
} from './blocks-4b.ts'

const SHELL: Omit<AppShellProps, 'children'> = {
  lang: 'en',
  product: { key: 'appspring', name: 'AppSpring' },
  orgs: [
    { name: 'Acme Energi', role: 'admin', href: '#acme', current: true },
    { name: 'Globex Foods', role: 'owner', href: '#globex' },
  ],
  user: {
    name: 'Petra Example',
    email: 'petra@example.com',
    accountHref: '#account',
    signOut: { action: '#sign-out' },
  },
  help: { href: '#help' },
  path: '/o/acme/orders',
}

// With barecn (the chat page's springChat() sections), the kit's base layer is named before its components layer, as a console's
// layers.css names them: otherwise it is appended last and its element rules (a bare button is primary) beat the kit's own classes
// (`.ghost`, the chat's `.spring-chat-*`), which a server page draws with.
const page = (title: string, sections: string, barecn = false) =>
  `<!doctype html>
<html lang="en" data-product="appspring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · AppSpring blocks</title>
<style>@layer base, ${barecn ? 'barecn, forspring.base, ' : ''}forspring.components, utilities, forspring-shadcn;</style>
<link rel="stylesheet" href="../../tokens.css">
<link rel="stylesheet" href="../../fonts.css">
<link rel="stylesheet" href="../../components.css">
<link rel="stylesheet" href="../../shadcn-theme.css">
<style>@layer base{${PREFLIGHT}}@layer utilities{${UTILITIES}${UTILITIES_3A}${UTILITIES_3B}${UTILITIES_4B}}${barecn ? `@layer barecn{${BARECN_STANDIN}}` : ''}</style>
</head>
<body>
${renderToStaticMarkup(h(AppShell, SHELL, h(PageHeader, { title }))).replace('</main>', `${sections}</main>`)}${barecn ? springChatScript() : ''}
</body>
</html>
`

// The React panel first, then springChat() in barecn's markup for a server-drawn page (D-272).
export const blocksSpringChatPage = () =>
  page('Spring chat panel', sections_chat() + sections_chat_barecn(), true)

export const blocksBoardPage = () => page('Board', sections_board())
