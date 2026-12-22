// dist/demo/blocks/index.html and bare.html: the first two AppSpring blocks (epic doz), AppShell and PageHeader, drawn by
// their React components (react-dom/server) on the kit's CSS and shadcn-theme.css.
//
// An app that has Tailwind compiles the blocks' class strings itself. This page has no Tailwind build, so UTILITIES below is the
// stand-in for exactly the utilities the blocks write (the way test/fixtures/shadcn.html does for a copied component): a
// block that uses a class this list lacks is a block that is unstyled here, and test/blocks.test.ts holds that every class
// the blocks write is in the list or is the kit's own.

import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  AppShell,
  type AppShellProps,
  PageHeader,
  type PageHeaderProps,
} from '../src/blocks/index.ts'

/** The utilities the blocks write, on the roles and the 4 px scale; `min-[561px]:` and `max-[560px]:` are the kit's phone line. */
export const UTILITIES = `
.block{display:block}.flex{display:flex}.inline-flex{display:inline-flex}.flex-col{flex-direction:column}.flex-wrap{flex-wrap:wrap}
.flex-1{flex:1 1 0%}.shrink-0{flex-shrink:0}.min-w-0{min-width:0}.w-fit{width:fit-content}
.contents{display:contents}.flex-\\[1_1_12rem\\]{flex:1 1 12rem}
.items-center{align-items:center}.items-baseline{align-items:baseline}.items-stretch{align-items:stretch}.justify-center{justify-content:center}
.gap-1{gap:var(--space-1)}.gap-2{gap:var(--space-2)}.gap-3{gap:var(--space-3)}.gap-4{gap:var(--space-4)}.mt-2{margin-top:var(--space-2)}
.gap-x-4{column-gap:var(--space-4)}.gap-y-2{row-gap:var(--space-2)}
.px-0{padding-inline:0}.px-2{padding-inline:var(--space-2)}.px-3{padding-inline:var(--space-3)}.px-4{padding-inline:var(--space-4)}.px-6{padding-inline:var(--space-6)}
.whitespace-nowrap{white-space:nowrap}.font-medium{font-weight:500}.no-underline{text-decoration:none}.underline-offset-4{text-underline-offset:4px}
.outline-none{outline:none}.transition-all{transition-property:all}
.border{border:1px solid var(--border)}.border-transparent{border-color:transparent}.border-destructive{border-color:var(--destructive)}
.border-success{border-color:var(--success)}.border-warning{border-color:var(--warning)}
.bg-transparent{background:transparent}.bg-background{background:var(--background)}.bg-primary{background:var(--primary)}.bg-secondary{background:var(--secondary)}
.text-primary{color:var(--primary)}.text-primary-foreground{color:var(--primary-foreground)}.text-secondary-foreground{color:var(--secondary-foreground)}
.text-foreground{color:var(--foreground)}.text-destructive{color:var(--destructive)}.text-success{color:var(--success)}.text-warning{color:var(--warning)}
.hover\\:bg-primary\\/90:hover{background:color-mix(in srgb,var(--primary) 90%,var(--background))}
.hover\\:bg-secondary\\/80:hover{background:color-mix(in srgb,var(--secondary) 80%,var(--background))}
.hover\\:bg-destructive\\/10:hover{background:color-mix(in srgb,var(--destructive) 10%,transparent)}
.hover\\:bg-accent:hover{background:var(--accent)}.hover\\:text-accent-foreground:hover{color:var(--accent-foreground)}
.hover\\:underline:hover{text-decoration:underline}
.disabled\\:pointer-events-none:disabled{pointer-events:none}.disabled\\:opacity-50:disabled{opacity:.5}
@media (min-width:561px){.min-\\[561px\\]\\:flex-row{flex-direction:row}.min-\\[561px\\]\\:items-start{align-items:flex-start}.min-\\[561px\\]\\:justify-between{justify-content:space-between}}
@media (max-width:560px){.max-\\[560px\\]\\:w-full{width:100%}.max-\\[560px\\]\\:flex-col{flex-direction:column}.max-\\[560px\\]\\:items-stretch{align-items:stretch}}
`

/** The part of Tailwind's preflight a button needs: it takes its text colour and font from its parent and starts with no border or padding. */
export const PREFLIGHT =
  'button{color:inherit;font:inherit;background:transparent;border:0 solid var(--border);padding:0;cursor:pointer}'

export const SHELL: Omit<AppShellProps, 'children'> = {
  lang: 'en',
  product: { key: 'appspring', name: 'AppSpring' },
  orgs: [
    { name: 'Acme Energi', role: 'admin', href: '#acme', current: true },
    { name: 'Globex Foods', role: 'owner', href: '#globex' },
    { name: 'Holm Snedkeri', role: 'viewer', href: '#holm' },
  ],
  user: {
    name: 'Petra Example',
    email: 'petra@example.com',
    accountHref: '#account',
    languages: { da: '#da', en: '#en' },
    signOut: { action: '#sign-out' },
  },
  products: {
    items: [
      { name: 'AppSpring', href: '#appspring', current: true },
      { name: 'DataSpring', href: '#dataspring' },
    ],
    accountHref: '#all',
  },
  help: { href: '#help' },
  peopleHref: '#people',
  path: '/o/acme/orders',
}

const FULL: PageHeaderProps = {
  title: 'Purchase orders',
  lede: 'Orders waiting for approval, and the ones sent to suppliers this month.',
  back: { label: 'All procurement', href: '#procurement' },
  status: { label: 'Needs review', tone: 'warning' },
  primary: { label: 'New order' },
  secondary: [
    { label: 'Import', variant: 'outline' },
    { label: 'Export', variant: 'ghost', href: '#export' },
  ],
}

const BARE: PageHeaderProps = { title: 'Settings' }

const page = (title: string, header: PageHeaderProps, note: string) =>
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
<style>@layer base{${PREFLIGHT}}@layer utilities{${UTILITIES}}</style>
</head>
<body>
${renderToStaticMarkup(
  h(
    AppShell,
    SHELL,
    h(PageHeader, header),
    h(
      'section',
      { className: 'card', style: { marginBlockStart: 'var(--space-6)' } },
      h('p', null, note),
    ),
  ),
)}
</body>
</html>
`

/** dist/demo/blocks/index.html: the header with every part. */
export const blocksPage = () =>
  page('Blocks', FULL, 'The page goes here, in main, under the header.')

/** dist/demo/blocks/bare.html: a title and nothing else. */
export const blocksBarePage = () =>
  page(
    'Blocks, bare header',
    BARE,
    'A header with only a title draws no actions row and no empty space.',
  )
