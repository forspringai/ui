// dist/demo/blocks/record-view.html and calendar.html: the batch-4 AppSpring blocks of group 4a (epic doz): RecordView and CalendarGrid,
// on the same page frame as demo/blocks-pages-3.ts (AppShell, the kit's CSS and shadcn-theme.css, UTILITIES as the stand-in for Tailwind).

import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppShell, type AppShellProps } from '../src/blocks/app-shell.ts'
import { PageHeader } from '../src/blocks/page-header.ts'
import { UTILITIES_2 } from './blocks/batch2.ts'
import { PREFLIGHT, UTILITIES } from './blocks.ts'
import { UTILITIES_3A } from './blocks-3a.ts'
import { sections_4a, UTILITIES_4A } from './blocks-4a.ts'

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

const page = (title: string, heading: string, sections: string) =>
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
<style>@layer base{${PREFLIGHT}}@layer utilities{${UTILITIES}${UTILITIES_2}${UTILITIES_3A}${UTILITIES_4A}}</style>
</head>
<body>
${renderToStaticMarkup(h(AppShell, SHELL, h(PageHeader, { title: heading }))).replace('</main>', `${sections}</main>`)}
</body>
</html>
`

export const blocksRecordViewPage = () =>
  page('Record view', 'Record view', sections_4a({ only: 'record' }))

export const blocksCalendarPage = () =>
  page('Calendar', 'Calendar', sections_4a({ only: 'calendar' }))
