// AppShell (epic doz, BLOCK 1): the app bar and the main slot for a React app. The bar is the kit's own (D-17, D-236): the
// block hands its props to Bar in react.ts, so the box and the behaviour (the details menus, the phone's two rows) are the
// HTML helpers' and cannot drift from a server-rendered page. No shadcn DropdownMenu: the details pattern does the menus with
// no script and no Radix. The page's skip link, the bar and `<main id="main" class="wrap">` are the same frame as shell().
// No JSX, as react.ts.

import { createElement, Fragment, type ReactElement, type ReactNode } from 'react'
import type {
  AccessLevel,
  BarOptions,
  BarProducts,
  HelpOptions,
  Org,
  Product,
  UserMenu,
} from '../html.ts'
import { Bar, type HelpProps } from '../react.ts'

export type AppShellLang = 'da' | 'en'

/** An organisation as orgList() takes it with `links`: its name, your access level there and where its row leads. */
export type AppShellOrg = {
  name: string
  role: AccessLevel
  href: string
  /** The org this page is in. The first org is current when none says so. */
  current?: boolean
}

export type AppShellProduct = {
  /** The suite's product key (its doll and accent); unset means Forspring. */
  key?: Product
  /** The product's name as the wordmark ("AppSpring"). */
  name: string
  /** Where the wordmark leads. Default: the org's home. */
  href?: string
  /** An app's own brand in the bar (AppSpring): its name, logo and catalog icon replace the product's doll. */
  app?: { name: string; logo?: string; icon?: string }
}

export type AppShellProps = {
  lang: AppShellLang
  product: AppShellProduct
  /** The organisations the person has; the switcher shows when there are two or more. */
  orgs: AppShellOrg[]
  /** The person: their name, address, account link, languages and the sign-out POST. */
  user: UserMenu
  /** The other products this organisation has, for the product switcher; none draws no switcher. */
  products?: BarProducts
  /** The help link: `{ href }` is a link (a support page); a full HelpProps is the suite's help panel. Unset draws none. */
  help?: { href: string } | HelpProps
  /** The account's people page, shown in the org switcher for owners and admins. */
  peopleHref?: string
  /** This page's path, so switching org keeps the person's place. */
  path?: string
  /** The page. Lives in `<main id="main" class="wrap">`. */
  children?: ReactNode
}

const SKIP = { da: 'Gå til indhold', en: 'Skip to content' } as const

/** The bar's options from the block's props: one place, so the tests can read them without rendering. */
export function barOptionsOf(p: AppShellProps): BarOptions {
  const current = p.orgs.find((o) => o.current) ?? p.orgs[0]
  const slug = (i: number) => `org-${i}`
  const orgs: (Org & { href: string })[] = p.orgs.map((o, i) => ({
    slug: slug(i),
    name: o.name,
    role: o.role,
    href: o.href,
  }))
  const cur = current ? orgs[p.orgs.indexOf(current)] : undefined
  const help: HelpProps | undefined = !p.help
    ? undefined
    : 'lang' in p.help
      ? p.help
      : ({
          lang: p.lang,
          product: p.product.name,
          ...(cur ? { org: cur.name } : {}),
          href: p.help.href,
        } satisfies HelpOptions)
  return {
    lang: p.lang,
    ...(p.product.key ? { product: p.product.key } : {}),
    productLabel: p.product.name,
    ...(p.product.href ? { home: p.product.href } : {}),
    ...(p.product.app ? { app: p.product.app } : {}),
    ...(cur
      ? {
          org: {
            current: cur,
            orgs,
            ...(p.path ? { path: p.path } : {}),
            ...(p.peopleHref ? { peopleHref: p.peopleHref } : {}),
          },
        }
      : {}),
    ...(p.products ? { products: p.products } : {}),
    userMenu: p.user,
    ...(help ? { help } : {}),
  }
}

/** The app bar and the main slot. Put tokens.css, fonts.css and components.css on the page (the bar is the kit's). */
export function AppShell(props: AppShellProps): ReactElement {
  return createElement(
    Fragment,
    null,
    createElement('a', { className: 'skip', href: '#main' }, SKIP[props.lang]),
    // The bar is ui's own markup: in an app whose root is [data-kit] it must sit in an island, or the kit's base rules skip it (D-112).
    createElement('div', { 'data-forspring-ui': '' }, createElement(Bar, barOptionsOf(props))),
    createElement('main', { id: 'main', className: 'wrap' }, props.children),
  )
}
