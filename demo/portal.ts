// A portal for people from outside, as they meet it (D-293): the four pages for signing in by mail, in each state, and a page
// inside with the small bar. demo/index.ts writes them to dist/demo/pages/portal*.html, and test/portal-browser.test.ts draws
// the same pages with other names. The portal, the organisation and the person are invented.

import { type Html, html, type Lang, list, raw, shell } from '../src/html.ts'
import {
  type MailSignInPage,
  mailLinkPage,
  mailRefusedPage,
  mailSentPage,
  mailSignInPage,
} from '../src/pages.ts'

type PortalLang = Exclude<Lang, 'es'>

/** The names a portal is drawn with; the tests give long ones. */
export type PortalNames = {
  name: string
  organisation: string
  person: string
  email: string
  contact?: string
}

export const PORTAL_NAMES: PortalNames = {
  name: 'Partnerportal',
  organisation: 'Acme A/S',
  person: 'Karin Hexample',
  email: 'karin@globex.example',
  contact: 'partner@acme.example',
}

/** The pages on the way in, in the order a person can meet them. */
export const PORTAL_STEPS = [
  'portal-ask',
  'portal-ask-again',
  'portal-sent',
  'portal-wrong-code',
  'portal-link',
  'portal-refused',
  'portal-signed-out',
  'portal-session-ended',
] as const
export type PortalStep = (typeof PORTAL_STEPS)[number]

const STEP_NAMES: Record<PortalStep, Record<PortalLang, string>> = {
  'portal-ask': { da: 'Skriv din adresse', en: 'Enter your address' },
  'portal-ask-again': { da: 'Adressen er ikke hel', en: 'The address is not whole' },
  'portal-sent': { da: 'Skriv koden', en: 'Enter the code' },
  'portal-wrong-code': { da: 'Koden virker ikke', en: 'The code does not work' },
  'portal-link': { da: 'Linket i mailen', en: 'The link in the email' },
  'portal-refused': { da: 'Afvist', en: 'Refused' },
  'portal-signed-out': { da: 'Logget ud', en: 'Signed out' },
  'portal-session-ended': { da: 'Log ind igen', en: 'Sign in again' },
}

function step(name: PortalStep, lang: PortalLang, n: PortalNames, href: Href): MailSignInPage {
  const who = { lang, name: n.name, organisation: n.organisation, contact: n.contact }
  const form = { action: '#', fields: { csrf: 'demo' } }
  const askHref = href('portal-ask')
  const sent = { ...who, ...form, email: n.email, askHref, mailsPerHour: 5 }
  switch (name) {
    case 'portal-ask':
      return mailSignInPage({ ...who, ...form })
    case 'portal-ask-again':
      return mailSignInPage({ ...who, ...form, email: n.email.split('@')[0], invalid: true })
    case 'portal-sent':
      return mailSentPage(sent)
    case 'portal-wrong-code':
      return mailSentPage({ ...sent, wrongCode: true })
    case 'portal-link':
      return mailLinkPage({ ...who, ...form, email: n.email })
    case 'portal-refused':
      return mailRefusedPage({ ...who, askHref })
    case 'portal-signed-out':
      return mailSignInPage({ ...who, ...form, after: 'sign-out' })
    case 'portal-session-ended':
      return mailSignInPage({ ...who, ...form, after: 'session-end' })
  }
}

type Href = (page: PortalStep | 'portal') => string

const inside = (lang: PortalLang, href: Href): Html =>
  html`<h1>${lang === 'da' ? 'Overblik' : 'Overview'}</h1><p>${
    lang === 'da'
      ? 'Et eksempel med opdigtede navne. En partner fra en anden virksomhed er logget ind og ser portalens egne sider. Her er siderne på vejen ind:'
      : 'An example with invented names. A partner from another company is signed in and sees the pages of the portal. These are the pages on the way in:'
  }</p>${list(
    PORTAL_STEPS.map((s) => ({
      name: html`<a href="${href(s)}">${STEP_NAMES[s][lang]}</a>`,
    })),
  )}`

/** One page of the portal as a whole document: a step on the way in, or `portal`, the page inside. `css` is where the kit's
 *  stylesheets are served from. */
export function portalPage(
  page: PortalStep | 'portal',
  lang: PortalLang,
  o: { css: string; names?: PortalNames } = { css: '../../' },
): string {
  const n = o.names ?? PORTAL_NAMES
  const da = lang === 'da'
  const href: Href = (p) => `${p}.${lang}.html`
  const frame = {
    lang,
    product: 'appspring' as const,
    productLabel: n.name,
    head: raw(
      ['tokens', 'fonts', 'components']
        .map((f) => `<link rel="stylesheet" href="${o.css}${f}.css">`)
        .join(''),
    ),
  }
  const pages = [
    { label: da ? 'Overblik' : 'Overview', href: href('portal'), current: true },
    { label: da ? 'Ordrer' : 'Orders', href: '#' },
    { label: da ? 'Fakturaer' : 'Invoices', href: '#' },
  ]
  const out =
    page === 'portal'
      ? shell({
          ...frame,
          title: pages[0]!.label,
          home: href('portal'),
          portal: {
            person: n.person,
            signOut: { action: '#', fields: { csrf: 'demo' } },
            pages,
          },
          body: inside(lang, href),
        })
      : shell({ ...frame, ...step(page, lang, n, href) })
  return `${out}\n`
}
