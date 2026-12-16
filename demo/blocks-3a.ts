// The demo of AppSpring blocks batch 3, group 3a (epic doz): NavTabs, SideNav, NavBar, RefusedState, EmptyState, StatStrip.
// UTILITIES_3A is the stand-in for the Tailwind utilities these blocks write that demo/blocks.ts's UTILITIES lacks (the app that
// uses the blocks compiles them itself); test/blocks-3a.test.ts holds that no class is missing from the two lists.

import { createElement as h, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { EmptyState } from '../src/blocks/empty-state.ts'
import { NavBar, type NavItem, NavTabs, SideNav } from '../src/blocks/nav.ts'
import { RefusedState } from '../src/blocks/refused-state.ts'
import { StatStrip } from '../src/blocks/stat-strip.ts'
import { Button } from '../src/blocks/ui/button.ts'

/** A class name as a CSS selector (the escape Tailwind uses). */
const e = (c: string) => c.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`)

export const UTILITIES_3A = `
.justify-between{justify-content:space-between}.grid{display:grid}.hidden{display:none}.grid-cols-1{grid-template-columns:repeat(1,minmax(0,1fr))}
.m-0{margin:0}.p-0{padding:0}.p-1{padding:var(--space-1)}.p-4{padding:var(--space-4)}.px-4{padding-inline:var(--space-4)}.px-6{padding-inline:var(--space-6)}
.py-6{padding-block:var(--space-6)}.py-10{padding-block:var(--space-10,40px)}.pt-2{padding-top:var(--space-2)}.pb-2{padding-bottom:var(--space-2)}
.ml-auto{margin-left:auto}.w-full{width:100%}.max-w-\\[56ch\\]{max-width:56ch}
.flex-nowrap{flex-wrap:nowrap}.overflow-x-auto{overflow-x:auto}.list-none{list-style:none}.relative{position:relative}
.min-h-8{min-height:var(--space-8)}.min-h-11{min-height:44px}
.border-b{border-bottom:1px solid var(--border)}.border-b-2{border-bottom-width:2px;border-bottom-style:solid}.border-l-2{border-left-width:2px;border-left-style:solid}
.border-primary{border-color:var(--primary)}
.bg-card{background:var(--card)}.bg-muted{background:var(--muted)}
.text-center{text-align:center}.text-muted-foreground{color:var(--muted-foreground)}.text-accent-foreground{color:var(--accent-foreground)}
.font-semibold{font-weight:600}.tabular-nums{font-variant-numeric:tabular-nums}
.cursor-pointer{cursor:pointer}.cursor-not-allowed{cursor:not-allowed}.opacity-50{opacity:.5}
.hover\\:text-foreground:hover{color:var(--foreground)}
${[
  ['aria-[current=page]:text-foreground', '[aria-current=page]{color:var(--foreground)}'],
  ['aria-[current=page]:font-semibold', '[aria-current=page]{font-weight:600}'],
  ['aria-[current=page]:border-primary', '[aria-current=page]{border-color:var(--primary)}'],
  ['aria-[current=page]:bg-muted', '[aria-current=page]{background:var(--muted)}'],
  ['rounded-[var(--radius-control)]', '{border-radius:var(--radius-control)}'],
  ['rounded-[var(--radius-card)]', '{border-radius:var(--radius-card)}'],
  ['text-[length:var(--text-chrome-meta)]', '{font-size:var(--text-chrome-meta)}'],
  ['text-[length:var(--text-content-h2)]', '{font-size:var(--text-content-h2);line-height:1.2}'],
  ['[&::-webkit-details-marker]:hidden', '::-webkit-details-marker{display:none}'],
]
  .map(([c, rule]) => `.${e(c!)}${rule}`)
  .join('\n')}
@media (min-width:561px){
.${e('min-[561px]:hidden')}{display:none}.${e('min-[561px]:pt-0')}{padding-top:0}.${e('min-[561px]:grid-cols-2')}{grid-template-columns:repeat(2,minmax(0,1fr))}
.${e('min-[561px]:[&::details-content]:[content-visibility:visible]')}::details-content{content-visibility:visible}
}
@media (min-width:961px){.${e('min-[961px]:grid-cols-[repeat(var(--stat-columns),minmax(0,1fr))]')}{grid-template-columns:repeat(var(--stat-columns),minmax(0,1fr))}}
@media (max-width:560px){.${e('max-[560px]:min-h-11')}{min-height:44px}.${e('max-[560px]:px-4')}{padding-inline:var(--space-4)}}
`

const items = (current: number): NavItem[] =>
  ['Overview', 'Orders', 'Suppliers', 'Reports', 'Settings'].map((label, i) => ({
    label,
    href: `#${label.toLowerCase()}`,
    current: i === current,
    ...(label === 'Orders' ? { count: 12 } : {}),
    ...(label === 'Reports' ? { disabled: true } : {}),
  }))

const dot = h(
  'svg',
  {
    width: 20,
    height: 20,
    viewBox: '0 0 20 20',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
  },
  h('circle', { cx: 10, cy: 10, r: 6 }),
)

const section = (title: string, ...body: ReactElement[]) =>
  `<section class="card" style="margin-block-start:var(--space-6)"><h2>${title}</h2>${body.map((b) => renderToStaticMarkup(b)).join('')}</section>`

const box = (...children: ReactElement[]) =>
  h(
    'div',
    { style: { display: 'grid', gap: 'var(--space-4)', marginBlockStart: 'var(--space-4)' } },
    ...children,
  )

/** The demo markup of group 3a: each block, each state, in `<section class="card">` as demo/blocks.ts draws a page. */
export function sections_3a(): string {
  return [
    section(
      'NavTabs',
      box(
        h(NavTabs, { label: 'Procurement sections', items: items(1) }),
        h(NavTabs, {
          label: 'Many sections, scrolls sideways on a phone',
          items: [
            'Overview',
            'Open orders',
            'Delivered',
            'Cancelled',
            'Suppliers',
            'Price lists',
            'Contracts',
            'Reports',
          ].map((label, i) => ({ label, href: `#t-${i}`, current: i === 0 })),
        }),
      ),
    ),
    section(
      'NavBar',
      box(
        h(NavBar, { label: 'Orders views', items: items(0) }),
        h(NavBar, {
          label: 'Orders views with actions',
          items: items(1),
          actions: h(Button, { variant: 'outline', size: 'sm' }, 'Export'),
        }),
      ),
    ),
    section(
      'SideNav',
      box(
        h(SideNav, {
          label: 'Settings',
          menuLabel: 'Settings menu',
          items: [{ label: 'Overview', href: '#s-overview', icon: dot }],
          groups: [
            {
              label: 'Organisation',
              items: [
                { label: 'Profile', href: '#s-profile', current: true, icon: dot },
                { label: 'People', href: '#s-people', count: 8, icon: dot },
                { label: 'Billing', href: '#s-billing', disabled: true, icon: dot },
              ],
            },
            {
              label: 'Data',
              items: [
                { label: 'Imports', href: '#s-imports' },
                { label: 'Exports', href: '#s-exports' },
              ],
            },
          ],
        }),
      ),
    ),
    section(
      'RefusedState',
      box(
        h(RefusedState, {
          reason: 'role_too_low',
          lang: 'en',
          action: { label: 'See who can change this', href: '#people' },
        }),
        h(RefusedState, {
          reason: 'product_off',
          lang: 'da',
          assertive: true,
          action: { label: 'Se produkter', href: '#products' },
        }),
        h(RefusedState, {
          reason: 'org_suspended',
          lang: 'en',
          title: 'Orders are paused',
          text: 'Billing for Acme Energi has stopped.',
        }),
      ),
    ),
    section(
      'EmptyState',
      box(
        h(EmptyState, {
          title: 'No orders yet',
          text: 'Orders you create will show here, with their status.',
          icon: dot,
          primary: { label: 'New order', href: '#new' },
          secondary: { label: 'Import orders', href: '#import' },
        }),
        h(EmptyState, {
          title: 'No suppliers match',
          text: 'Try another search.',
          compact: true,
          level: 3,
        }),
      ),
    ),
    section(
      'StatStrip',
      box(
        h(StatStrip, {
          stats: [
            {
              label: 'Open orders',
              value: '48',
              delta: { text: '6 since Monday', tone: 'up' },
              hint: 'Last 7 days',
            },
            {
              label: 'Spend this month',
              value: '1.248.300 kr.',
              delta: { text: '3 % less than May', tone: 'down' },
            },
            {
              label: 'On-time delivery',
              value: '94 %',
              status: { label: 'On target', tone: 'success' },
            },
            { label: 'Suppliers', value: '31', delta: { text: 'no change', tone: 'flat' } },
          ],
        }),
        h(StatStrip, {
          lang: 'da',
          stats: [
            { label: 'Ordrer', value: '12' },
            { label: 'Leverandører', value: '7', hint: 'Aktive' },
          ],
        }),
      ),
    ),
  ].join('\n')
}
