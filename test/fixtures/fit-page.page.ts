// The pages behind test/fixtures/fit-page-*.html (D-268): a review workspace as a console draws it (the shape of a site review
// page: the page header with a back link and two actions, a preview of the draft in a frame beside a card of comments that is
// longer than the window), drawn by ui's own helpers, so a fixture cannot drift from them. test/fit-page.test.ts holds each file
// equal to this output; `node test/fixtures/fit-page.page.ts <name>` prints one. Invented names.
//
//   red     the page today: no data-fit, the header as before. The page scrolls, and a script in the frame scrolls it.
//   green   data-fit on main and the compact header (kit buttons): the page is the window, the comments scroll in their region.
//   barecn  the same in barecn mode (barecn buttons and badge, with a stand-in for Basecoat's button colours).
//   block   the React blocks: AppShell in an app's root, PageHeader compact, data-fit on AppShell's main, in the layer order
//           components.css declares (a Tailwind build's).
//
// The app's own layout (.ws-*) is the console's CSS, unlayered after the kit's, as a product writes it: the stage beside a
// 22rem card, one column under 62rem. Only the kit gives the fit chain.

import { pathToFileURL } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PREFLIGHT, UTILITIES } from '../../demo/blocks.ts'
import { AppShell, PageHeader } from '../../src/blocks/index.ts'
import { html, list, pageHeader, raw, type ShellOptions, shell } from '../../src/html.ts'

export const FIT_PAGES = ['red', 'green', 'barecn', 'block'] as const
type FitPage = (typeof FIT_PAGES)[number]

const KIT = `<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">`

const APP_CSS = `<style>
/* The console's own layout (not the kit's): the preview stage beside the comments card. */
.ws-layout { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; grid-template-rows: minmax(0, 1fr); gap: var(--rhythm-stack); }
.ws-stage { display: flex; flex-direction: column; }
.ws-frame { display: block; inline-size: 100%; block-size: 24rem; flex: 1 1 0; min-block-size: 0; border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--card); }
.ws-side > h2 { margin: 0; }
@media (max-width: 62rem) {
  .ws-layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
}
</style>`

// Basecoat's button colours, which the kit does not ship (barecn mode draws Basecoat's classes): in Basecoat's own
// layer, ordered as a barecn console orders its layers.
const BASECOAT = `<style>
@layer forspring.base, forspring.components, theme, base, components, utilities, forspring-shadcn;
@layer components {
  .btn { display: inline-flex; align-items: center; justify-content: center; border: 1px solid transparent; font-weight: 500; text-decoration: none; cursor: pointer; background: var(--primary); color: var(--primary-foreground); }
  .btn[data-variant="outline"], .btn[data-variant="ghost"] { background: var(--background); color: var(--foreground); border-color: var(--input); }
}
</style>
<link rel="stylesheet" href="/dist/shadcn-theme.css">`

const PEOPLE = [
  'Ann Holm',
  'Bo Dahl',
  'Carla Lund',
  'Dev Rasmussen',
  'Eva Berg',
  'Finn Krag',
  'Gry Toft',
]
const NOTES = [
  'The spring prices need the new date.',
  'Make the phone number a link.',
  'The hero picture is too dark on a phone.',
  'Say "from 1 March" in the heading too.',
  'The opening hours are last year’s.',
  'Move the contact form above the map.',
  'One word is misspelt in the footer.',
]
const comments = Array.from({ length: 30 }, (_, i) => ({
  name: PEOPLE[i % PEOPLE.length]!,
  meta: NOTES[i % NOTES.length]!,
}))

// The previewed site, as the frame shows a draft (same origin here; a real preview is another origin, which changes nothing about
// what its script can scroll).
const PREVIEW = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acme Energi</title>${KIT}</head><body><main class="wrap"><h1>Acme Energi</h1><p>Spring prices from 1 March: the same rate all year, no fee to switch.</p><h2>Opening hours</h2><p>Monday to Friday 8 to 16.</p><h2>Contact</h2><p id="contact">Call 70 20 30 40 or write to the office.</p></main></body></html>`

const workspace = (
  fit: boolean,
  ui: 'kit' | 'barecn',
) => html`<section class="fit-fill" id="review" aria-label="Review">
${pageHeader({
  title: 'Review: Acme Energi',
  back: { label: 'Acme Energi', href: '#site' },
  status: { label: 'Draft', tone: 'warning' },
  primary: { label: 'Invite a reviewer', type: 'button' },
  secondary: [{ label: 'Publish', type: 'button' }],
  compact: fit,
  ui,
})}
<div class="ws-layout fit-fill">
<div class="ws-stage fit-fill"><iframe class="ws-frame" id="preview" title="The draft of Acme Energi" srcdoc="${PREVIEW}"></iframe></div>
<aside class="ws-side card fit-fill" aria-labelledby="comments-title">
<h2 id="comments-title">Comments</h2>
<div class="fit-scroll" id="comments" tabindex="0" role="region" aria-labelledby="comments-title">${list(comments)}</div>
</aside>
</div>
</section>`

const server = (name: 'red' | 'green' | 'barecn'): string => {
  const fit = name !== 'red'
  const ui = name === 'barecn' ? 'barecn' : 'kit'
  const page = String(
    shell({
      lang: 'en',
      title: 'Review',
      product: 'sitespring',
      productLabel: 'SiteSpring',
      app: { name: 'SiteSpring' },
      home: '#',
      favicon: false,
      head: raw(`${ui === 'barecn' ? BASECOAT : ''}${KIT}\n${APP_CSS}`),
      products: {
        items: [
          { name: 'SiteSpring', href: '#', current: true },
          { name: 'DataSpring', href: '#' },
        ],
        accountHref: '#',
      },
      userMenu: {
        name: 'Karen Holm',
        email: 'karen@example.com',
        accountHref: '#',
        signOut: { action: '#' },
      },
      body: [workspace(fit, ui)],
    } satisfies ShellOptions),
  )
  return `${fit ? page.replace('<main id="main" class="wrap">', '<main id="main" class="wrap" data-fit>') : page}\n`
}

const block = (): string => {
  const app = renderToStaticMarkup(
    h(
      AppShell,
      {
        lang: 'en',
        product: { key: 'appspring', name: 'AppSpring' },
        orgs: [{ name: 'Acme Energi', role: 'admin', href: '#acme', current: true }],
        user: {
          name: 'Petra Example',
          email: 'petra@example.com',
          accountHref: '#account',
          signOut: { action: '#sign-out' },
        },
      },
      h(PageHeader, {
        title: 'Board: Acme orders',
        back: { label: 'All boards', href: '#boards' },
        status: { label: 'Live', tone: 'success' },
        primary: { label: 'New order' },
        secondary: [{ label: 'Export', href: '#export' }],
        compact: true,
      }),
      h(
        'section',
        { className: 'card fit-fill', 'aria-labelledby': 'queue-title' },
        h('h2', { id: 'queue-title' }, 'Waiting'),
        h(
          'div',
          {
            className: 'fit-scroll',
            tabIndex: 0,
            role: 'region',
            'aria-labelledby': 'queue-title',
          },
          h(
            'ul',
            { className: 'list' },
            comments.map((c, i) =>
              h(
                'li',
                { key: i },
                h(
                  'span',
                  null,
                  h('span', { className: 'name' }, c.name),
                  h('br'),
                  h('span', { className: 'meta' }, c.meta),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  ).replace('<main id="main" class="wrap">', '<main id="main" class="wrap" data-fit>')
  return `<!doctype html>
<html lang="en" data-product="appspring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Board · AppSpring</title>
${KIT}
<link rel="stylesheet" href="/dist/shadcn-theme.css">
<style>@layer base{${PREFLIGHT}}@layer utilities{${UTILITIES}}</style>
</head>
<body>
<div id="root">${app}</div>
</body>
</html>
`
}

export const fitPage = (name: FitPage): string => (name === 'block' ? block() : server(name))

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const name = process.argv[2] as FitPage
  if (!FIT_PAGES.includes(name)) throw new Error(`name one of ${FIT_PAGES.join(', ')}`)
  process.stdout.write(fitPage(name))
}
