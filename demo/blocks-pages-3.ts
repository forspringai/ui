// dist/demo/blocks/nav-states.html, actions.html and dialogs.html: the batch-3 AppSpring blocks (epic doz, D-240) on the same page frame as
// demo/blocks.ts (AppShell, the kit's CSS and shadcn-theme.css, UTILITIES as the stand-in for Tailwind). nav-states: NavTabs, NavBar, SideNav,
// RefusedState, EmptyState, StatStrip. actions: ApprovalCard, FilterBar, ToastRegion, HoldToConfirm and the dialogs' triggers. dialogs: the
// ConfirmDestructive dialogs alone, opened by #d-site or #d-order in the address (the audit reads them modal-open).

import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppShell, type AppShellProps } from '../src/blocks/app-shell.ts'
import { PageHeader } from '../src/blocks/page-header.ts'
import { PREFLIGHT, UTILITIES } from './blocks.ts'
import { sections_3a, UTILITIES_3A } from './blocks-3a.ts'
import { SCRIPT_3B, sections_3b, UTILITIES_3B } from './blocks-3b.ts'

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

const page = (
  title: string,
  heading: string,
  sections: string,
  extraUtilities: string,
  script = '',
) =>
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
<style>@layer base{${PREFLIGHT}}@layer utilities{${UTILITIES}${extraUtilities}}</style>
</head>
<body>
${renderToStaticMarkup(h(AppShell, SHELL, h(PageHeader, { title: heading }))).replace('</main>', `${sections}</main>`)}${script ? `\n<script>${script}</script>` : ''}
</body>
</html>
`

export const blocksNavStatesPage = () =>
  page('Navigation and states', 'Navigation and states', sections_3a(), UTILITIES_3A)

export const blocksActionsPage = () =>
  page('Actions and feedback', 'Actions and feedback', sections_3b(), UTILITIES_3B, SCRIPT_3B)

export const blocksDialogsPage = () =>
  page('Dialogs', 'Dialogs', sections_3b({ only: 'confirm' }), UTILITIES_3B, SCRIPT_3B)
