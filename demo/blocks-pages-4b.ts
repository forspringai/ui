// dist/demo/blocks/spring-chat.html and board.html: the batch-4 AppSpring blocks of group 4b (epic doz): SpringChatPanel and BoardLanes,
// on the same page frame as demo/blocks-pages-3.ts (AppShell, the kit's CSS and shadcn-theme.css, UTILITIES as the stand-in for Tailwind).

import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppShell, type AppShellProps } from '../src/blocks/app-shell.ts'
import { PageHeader } from '../src/blocks/page-header.ts'
import { PREFLIGHT, UTILITIES } from './blocks.ts'
import { UTILITIES_3A } from './blocks-3a.ts'
import { UTILITIES_3B } from './blocks-3b.ts'
import { sections_board, sections_chat, UTILITIES_4B } from './blocks-4b.ts'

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

const page = (title: string, sections: string) =>
  `<!doctype html>
<html lang="en" data-product="appspring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · AppSpring blocks</title>
<style>@layer base, forspring.components, utilities, forspring-shadcn;</style>
<link rel="stylesheet" href="../../tokens.css">
<link rel="stylesheet" href="../../fonts.css">
<link rel="stylesheet" href="../../components.css">
<link rel="stylesheet" href="../../shadcn-theme.css">
<style>@layer base{${PREFLIGHT}}@layer utilities{${UTILITIES}${UTILITIES_3A}${UTILITIES_3B}${UTILITIES_4B}}</style>
</head>
<body>
${renderToStaticMarkup(h(AppShell, SHELL, h(PageHeader, { title }))).replace('</main>', `${sections}</main>`)}
</body>
</html>
`

export const blocksSpringChatPage = () => page('Spring chat panel', sections_chat())

export const blocksBoardPage = () => page('Board', sections_board())
