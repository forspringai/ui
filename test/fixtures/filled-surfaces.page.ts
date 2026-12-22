// The page behind test/fixtures/filled-surfaces.html (D-292): every surface the kit fills (notice() in each tone, strip(), and the alert
// notice() draws in barecn mode), each with a link in its text, its own action and every button variant inside it, as a button and as a
// link. Drawn by ui's own helpers, with the files in a console's order. test/shadcn-theme.test.ts holds the file equal to this output, and
// `node test/fixtures/filled-surfaces.page.ts` writes it again. Invented names.

import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import {
  type ButtonOptions,
  button,
  type Html,
  html,
  type NoticeOptions,
  notice,
  raw,
  strip,
} from '../../src/html.ts'
import type { UiMode } from '../../src/ui-mode.ts'

const TONES = ['info', 'success', 'warning', 'error', 'signal'] as const

// Each variant button() draws, by the name the test gives it.
const VARIANTS: Record<string, Partial<ButtonOptions>> = {
  default: {},
  ghost: { variant: 'ghost' },
  danger: { variant: 'danger' },
  success: { variant: 'success' },
  warning: { variant: 'warning' },
  critical: { variant: 'critical' },
  bare: { icon: 'more-horizontal', label: '', ariaLabel: 'More', bare: true },
}

const id = (h: Html, name: string): string =>
  String(h).replace(/^<(button|a)\b/, `<$1 id="${name}"`)

function controls(ui: UiMode, at: string): Html {
  const out: string[] = []
  for (const [name, o] of Object.entries(VARIANTS)) {
    const b = { label: `Retry ${name}`, small: true, ui, ...o } as ButtonOptions
    out.push(id(button({ ...b, type: 'button' }), `${at}-${name}`))
    out.push(id(button({ ...b, href: '#again' }), `${at}-${name}-link`))
  }
  // button() has no secondary of its own; a console writes barecn's
  if (ui === 'barecn')
    out.push(
      `<button id="${at}-secondary" class="btn" data-variant="secondary" data-size="sm" type="button">Retry secondary</button>`,
      `<a id="${at}-secondary-link" class="btn" data-variant="secondary" data-size="sm" href="#again">Retry secondary</a>`,
    )
  return raw(out.join(''))
}

function filled(ui: UiMode, tone: (typeof TONES)[number]): Html {
  const at = `${ui}-${tone}`
  const o: NoticeOptions = {
    lang: 'en',
    ui,
    title: 'Import from Acme',
    text: html`<p id="${at}-text">Three rows were not read. <a id="${at}-link" href="#rows">See the rows</a>.</p><div class="actions">${controls(ui, at)}</div>`,
    action: { label: 'Try again', href: '#again' },
    ...(tone === 'signal' ? { signal: 'warn', label: 'Late' } : { tone }),
  }
  return raw(
    String(notice(o)).replace(/<a (class="[^"]*"[^>]*>Try again<)/, `<a id="${at}-action" $1`),
  )
}

function stripIn(ui: UiMode, where: string): Html {
  const at = `${ui}-strip${where}`
  const h = strip({
    title: 'Trial mode.',
    text: html`Nothing is sent. <a id="${at}-link" href="#rows">See what waits</a>`,
    action: { label: 'Leave', href: '#leave' },
    ui,
  })
  return raw(String(h).replace(/<a (class="[^"]*"[^>]*>Leave<)/, `<a id="${at}-action" $1`))
}

const secondary = (at: string): string =>
  `<p class="actions"><button id="${at}-secondary" class="btn" data-variant="secondary" type="button">Secondary</button><a id="${at}-secondary-link" class="btn" data-variant="secondary" href="#again">Secondary</a></p>`

/** The whole page. */
export const filledSurfacesPage = (): string => `<!doctype html>
<html lang="en" data-product="flowspring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">
<link rel="stylesheet" href="/test/fixtures/barecn-console-buttons.css">
<link rel="stylesheet" href="/test/fixtures/barecn-console-notices.css">
<link rel="stylesheet" href="/dist/shadcn-theme.css">
<title>Links and buttons on every filled surface</title>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${stripIn('kit', '-top')}
<main id="main" class="wrap">
<h1>Links and buttons on every filled surface</h1>
${(['kit', 'barecn'] as const)
  .map((ui) =>
    [
      `<h2>${ui === 'kit' ? 'The kit' : 'A console on barecn'}</h2>`,
      String(stripIn(ui, '')),
      ...TONES.map((tone) => String(filled(ui, tone))),
    ].join('\n'),
  )
  .join('\n')}
<h2>On the page and on a card</h2>
${secondary('page')}
<div class="card">${secondary('card')}</div>
</main>
</body>
</html>
`

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync(new URL('./filled-surfaces.html', import.meta.url), filledSurfacesPage())
