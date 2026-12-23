// The standard pages around signing in (hub D-99, docs/one-way-in.md "Every screen around signing
// in"): choose an organisation, no organisation yet, a refusal for each reason, and the account not
// answering. Every product shows the same pages with the same words, so none of them is a product's
// own (D-17). Each helper returns the page's status, title and body; spread it into shell():
//
//   const page = refusedPage({ lang, reason: "product_off", people: admins });
//   new Response(String(shell({ ...bar, ...page })), { status: page.status, headers })
//
// The bodies are one card each, so a rich app can draw them in its own frame (the React wrappers).

import {
  ACCESS_LEVEL_NAMES,
  actions,
  button,
  type Content,
  errorRef,
  field,
  type Html,
  html,
  type Lang,
  type Org,
  type OrgLink,
  orgList,
  orgMark,
  type PickerOrg,
  safeHref,
} from './html.ts'
import { REFUSALS, type Refusal, signInRefusal } from './refusals.ts'

/** What a page helper returns: spread it into shell(), and answer with `status`. */
export type StandardPage = { status: number; title: string; narrow: true; body: Html }

/** Someone who can help: an admin who can add you, an owner who can restart billing. */
export type Person = { name?: string; email: string }

const T = {
  da: {
    chooseTitle: 'Vælg en organisation',
    pickTitle: 'Vælg organisation',
    pickNote: 'Du kan ikke ændre valget her bagefter.',
    pickNone: 'Du er ikke med i en organisation, du kan vælge her.',
    chooseText: (p?: string) =>
      p
        ? `Du er med i flere organisationer, der har ${p}. Hvilken vil du arbejde i?`
        : 'Du er med i flere organisationer. Hvilken vil du arbejde i?',
    lastHere: 'Sidst brugt her',
    lastUsed: (d: string) => `sidst brugt ${d}`,
    noOrgTitle: 'Ingen organisation endnu',
    noOrgText: (who: string | undefined, p?: string) =>
      `${who ? `Du er logget ind som ${who}, men du` : 'Du'} er ikke med i en organisation${p ? `, der har ${p}` : ''}.`,
    askThese: 'Bed en af dem om at invitere dig:',
    askSomeone: (p?: string) =>
      `Bed den, der står for ${p ?? 'Forspring'} hos jer, om at invitere dig.`,
    account: 'Din Forspring-konto',
    yourOrgs: 'Dine organisationer',
    canAdd: 'De kan invitere dig',
    admins: 'Administratorer, der kan slå det til',
    owners: 'Ejere',
    hasRole: (r: string) => `Har adgangsniveauet ${r}`,
    needs: (r: string) => `Det kræver adgangsniveauet ${r}.`,
    orgLine: (o: string) => `Organisation: ${o}`,
    keyFor: (o: string) => `Nøglen gælder ${o}.`,
    signIn: 'Log ind',
    billing: 'Gå til betaling',
    retry: 'Prøv igen',
    signInAgain: 'Log ind igen',
    agent: 'Fra en agent:',
    mailAsk: (org: string) =>
      `Skriv den e-mailadresse, ${org} kender dig på. Så får du en mail med et link og en kode.`,
    askAfter: {
      'sign-out': 'Du er logget ud.',
      'session-end': 'Log ind igen for at fortsætte.',
    },
    mailLabel: 'E-mailadresse',
    mailInvalid: 'Skriv hele adressen, for eksempel navn@eksempel.dk.',
    mailSend: 'Send mig en mail',
    sentTitle: 'Tjek din mail',
    sentText: (org: string, email?: Html) =>
      html`Kender ${org} ${email ? html`adressen ${email}` : 'din adresse'}, er der en mail på vej. Tryk på linket i den, eller skriv koden her. Begge dele virker i 10 minutter.`,
    codeLabel: 'Koden fra mailen',
    codeHint: 'Seks tal',
    codeWrong: 'Koden virker ikke. Tjek de seks tal, eller tryk på linket i mailen i stedet.',
    sentNone: 'Kom der ingen mail? Vent et minut, kig i spam, og tjek, at adressen er rigtig.',
    sentLimit: (n: number) => `Du kan højst få ${n} ${n === 1 ? 'mail' : 'mails'} i timen.`,
    askAgain: 'Bed om en ny mail',
    linkText: (email?: Html) =>
      email ? html`Du logger ind som ${email}.` : html`Tryk på knappen for at logge ind.`,
    linkNote: 'Er det ikke dig, så luk siden. Linket bliver først brugt, når du trykker.',
    refusedTitle: 'Du blev ikke logget ind',
    refusedText:
      'Et link og en kode virker i 10 minutter og kun én gang. Bed om en ny mail, og brug den nyeste.',
    refusedWait: 'Har du prøvet mange gange, så vent lidt først.',
    contactMail: (a: Html) => html`Kan du ikke logge ind? Skriv til ${a}`,
    contactPhone: (a: Html) => html`Kan du ikke logge ind? Ring til ${a}`,
    contactOrg: (org: string) => html`Kan du ikke logge ind? Spørg din kontakt hos ${org}.`,
  },
  en: {
    chooseTitle: 'Choose an organisation',
    pickTitle: 'Choose organisation',
    pickNote: 'You cannot change this choice here later.',
    pickNone: 'You are in no organisation you can choose here.',
    chooseText: (p?: string) =>
      p
        ? `You are in several organisations that have ${p}. Which one do you want to work in?`
        : 'You are in several organisations. Which one do you want to work in?',
    lastHere: 'Last used here',
    lastUsed: (d: string) => `last used ${d}`,
    noOrgTitle: 'No organisation yet',
    noOrgText: (who: string | undefined, p?: string) =>
      `${who ? `You are signed in as ${who}, but you are` : 'You are'} not in an organisation${p ? ` that has ${p}` : ''}.`,
    askThese: 'Ask one of them to add you:',
    askSomeone: (p?: string) =>
      `Ask whoever looks after ${p ?? 'Forspring'} where you work to add you.`,
    account: 'Your Forspring account',
    yourOrgs: 'Your organisations',
    canAdd: 'They can add you',
    admins: 'Admins who can switch it on',
    owners: 'Owners',
    hasRole: (r: string) => `Have the ${r} access level`,
    needs: (r: string) => `It needs the ${r} access level.`,
    orgLine: (o: string) => `Organisation: ${o}`,
    keyFor: (o: string) => `The key is for ${o}.`,
    signIn: 'Sign in',
    billing: 'Go to billing',
    retry: 'Try again',
    signInAgain: 'Sign in again',
    agent: 'From an agent:',
    mailAsk: (org: string) =>
      `Enter the email address ${org} knows you by. You then get an email with a link and a code.`,
    askAfter: {
      'sign-out': 'You are signed out.',
      'session-end': 'Sign in again to go on.',
    },
    mailLabel: 'Email address',
    mailInvalid: 'Enter the whole address, for example name@example.com.',
    mailSend: 'Send me an email',
    sentTitle: 'Check your email',
    sentText: (org: string, email?: Html) =>
      html`If ${org} knows ${email ? html`the address ${email}` : 'your address'}, an email is on its way. Press the link in it, or enter the code here. Both work for 10 minutes.`,
    codeLabel: 'The code from the email',
    codeHint: 'Six digits',
    codeWrong:
      'The code does not work. Check the six digits, or press the link in the email instead.',
    sentNone: 'No email? Wait a minute, look in spam, and check that the address is right.',
    sentLimit: (n: number) => `You can get at most ${n} ${n === 1 ? 'email' : 'emails'} an hour.`,
    askAgain: 'Ask for a new email',
    linkText: (email?: Html) =>
      email ? html`You are signing in as ${email}.` : html`Press the button to sign in.`,
    linkNote: 'If this is not you, close the page. The link is only used when you press.',
    refusedTitle: 'You were not signed in',
    refusedText:
      'A link and a code work for 10 minutes and only once. Ask for a new email, and use the newest one.',
    refusedWait: 'If you have tried many times, wait a little first.',
    contactMail: (a: Html) => html`Can't sign in? Write to ${a}`,
    contactPhone: (a: Html) => html`Can't sign in? Call ${a}`,
    contactOrg: (org: string) => html`Can't sign in? Ask your contact at ${org}.`,
  },
  es: {
    chooseTitle: 'Elige una organización',
    pickTitle: 'Elige una organización',
    pickNote: 'Aquí no podrás cambiar esta elección después.',
    pickNone: 'No perteneces a ninguna organización que puedas elegir aquí.',
    chooseText: (p?: string) =>
      p
        ? `Perteneces a varias organizaciones que tienen ${p}. ¿En cuál quieres trabajar?`
        : 'Perteneces a varias organizaciones. ¿En cuál quieres trabajar?',
    lastHere: 'Último uso aquí',
    lastUsed: (d: string) => `último uso ${d}`,
    noOrgTitle: 'Todavía no tienes organización',
    noOrgText: (who: string | undefined, p?: string) =>
      `${who ? `Iniciaste sesión como ${who}, pero no perteneces` : 'No perteneces'} a ninguna organización${p ? ` que tenga ${p}` : ''}.`,
    askThese: 'Pide a una de estas personas que te invite:',
    askSomeone: (p?: string) =>
      `Pide a quien se encarga de ${p ?? 'Forspring'} en tu empresa que te invite.`,
    account: 'Tu cuenta de Forspring',
    yourOrgs: 'Tus organizaciones',
    canAdd: 'Pueden invitarte',
    admins: 'Administradores que pueden activarlo',
    owners: 'Propietarios',
    hasRole: (r: string) => `Tienen el nivel de acceso ${r}`,
    needs: (r: string) => `Requiere el nivel de acceso ${r}.`,
    orgLine: (o: string) => `Organización: ${o}`,
    keyFor: (o: string) => `La clave es para ${o}.`,
    signIn: 'Iniciar sesión',
    billing: 'Ir a pagos',
    retry: 'Intentar de nuevo',
    signInAgain: 'Iniciar sesión de nuevo',
    agent: 'De un agente:',
    mailAsk: (org: string) =>
      `Escribe el correo con el que ${org} te conoce. Después recibirás un correo con un enlace y un código.`,
    askAfter: {
      'sign-out': 'Has cerrado la sesión.',
      'session-end': 'Inicia sesión de nuevo para continuar.',
    },
    mailLabel: 'Correo electrónico',
    mailInvalid: 'Escribe la dirección completa, por ejemplo nombre@ejemplo.com.',
    mailSend: 'Envíame un correo',
    sentTitle: 'Revisa tu correo',
    sentText: (org: string, email?: Html) =>
      html`Si ${org} conoce ${email ? html`la dirección ${email}` : 'tu dirección'}, hay un correo en camino. Presiona el enlace o escribe aquí el código. Los dos sirven durante 10 minutos.`,
    codeLabel: 'El código del correo',
    codeHint: 'Seis números',
    codeWrong: 'El código no funciona. Revisa los seis números, o presiona el enlace del correo.',
    sentNone:
      '¿No llegó ningún correo? Espera un minuto, busca en spam y revisa que la dirección sea correcta.',
    sentLimit: (n: number) =>
      `Puedes recibir como máximo ${n} ${n === 1 ? 'correo' : 'correos'} por hora.`,
    askAgain: 'Pedir otro correo',
    linkText: (email?: Html) =>
      email
        ? html`Vas a iniciar sesión como ${email}.`
        : html`Presiona el botón para iniciar sesión.`,
    linkNote: 'Si no eres tú, cierra la página. El enlace solo se usa cuando presionas.',
    refusedTitle: 'No se inició tu sesión',
    refusedText:
      'Un enlace y un código sirven durante 10 minutos y una sola vez. Pide otro correo y usa el más reciente.',
    refusedWait: 'Si ya lo intentaste muchas veces, espera un poco primero.',
    contactMail: (a: Html) => html`¿No puedes iniciar sesión? Escribe a ${a}`,
    contactPhone: (a: Html) => html`¿No puedes iniciar sesión? Llama al ${a}`,
    contactOrg: (org: string) => html`¿No puedes iniciar sesión? Pregunta a tu contacto en ${org}.`,
  },
}

const LOCALE: Record<Lang, string> = { da: 'da-DK', en: 'en-GB', es: 'es-MX' }

const when = (d: Date | string, lang: Lang) =>
  typeof d === 'string'
    ? d
    : new Intl.DateTimeFormat(LOCALE[lang], {
        dateStyle: 'medium',
        timeZone: 'Europe/Copenhagen',
      }).format(d)

function page(
  status: number,
  title: string,
  cls: string,
  inner: Content,
  reason?: Refusal,
): StandardPage {
  const data = reason ? html` data-reason="${reason}"` : ''
  return {
    status,
    title,
    narrow: true,
    body: html`<div class="${`card std-page ${cls}`}"${data}>${inner}</div>`,
  }
}

const label = (text: string) => html`<p class="std-label">${text}</p>`

function people(ps: Person[]): Html {
  return html`<ul class="std-people">${ps.map(
    (p) =>
      html`<li>${p.name ? html`<span class="name">${p.name}</span> ` : ''}<a href="${safeHref(`mailto:${p.email}`)}">${p.email}</a></li>`,
  )}</ul>`
}

export type OrgChoice = Org & {
  /** Where the org's home in this product is: /o/<slug>/, or the page the person asked for there. */
  href: string
  /** When the person last used it, from the account; a Date is written in the page's language. */
  lastUsed?: Date | string
}

export type ChooseOrgOptions = {
  lang: Lang
  orgs: OrgChoice[]
  /** The product's name, for the lede ("that have DataSpring"). */
  product?: string
  /** The org this browser used last (a cookie of the product's own, never the server's state):
   *  listed first and tagged "Last used here". */
  lastHere?: string
}

/** Signed in, several orgs with this product and none in the URL: each org with your access level and when you last used it. */
export function chooseOrgPage(o: ChooseOrgOptions): StandardPage {
  const t = T[o.lang]
  const last = o.orgs.find((g) => g.slug === o.lastHere)
  const orgs = last ? [last, ...o.orgs.filter((g) => g !== last)] : o.orgs
  // The suite's one org list in its link mode (D-59): the row is the link, the org used here first and tagged.
  const items = orgList({
    lang: o.lang,
    links: orgs.map((g) => ({
      name: g.name,
      role: g.role,
      href: g.href,
      tag: g === last ? t.lastHere : undefined,
      meta: g.lastUsed ? t.lastUsed(when(g.lastUsed, o.lang)) : undefined,
    })),
  })
  return page(
    200,
    t.chooseTitle,
    'choose-org',
    html`<h1>${t.chooseTitle}</h1><p>${t.chooseText(o.product)}</p>${items}`,
  )
}

export type { OrgLink, PickerOrg } from './html.ts'

export type OrgPickerOptions = {
  /** The one language of the page, decided by the caller (the account's or the product's own locale logic). Required:
   *  the picker never reads the browser (no navigator, Accept-Language or cookie) and never draws two languages. */
  lang: Lang
  /** What is being connected, at the top, by its real display name: a Slack workspace "Acme" with its icon (an image
   *  URL; without one, the name's first letter). */
  connecting?: { kind: string; name: string; icon?: string }
  /** A line under the heading, e.g. "Hvilken organisation skal Slack-workspacet Acme forbindes med?". */
  subtitle?: string
  /** The line under the list. Default: the choice cannot be changed here later. `false` leaves it out. */
  note?: string | false
} & (
  | {
      /** The organisations the person may choose, in this order. The picker draws exactly these: the CALLER filters by
       *  role and product (the account by `org_min_role`; Spring's install lists only owner and admin orgs). */
      orgs: PickerOrg[]
      /** Where each choice is posted. Every org is its own form whose one button is the whole row, so choosing needs
       *  no script. */
      action: string
      /** The field the chosen org's value is sent in (default `org`). */
      name?: string
      /** Hidden fields every form carries: the CSRF token, the handle of the sign-in request it answers. */
      fields?: Record<string, string>
    }
  | {
      /** The link mode: each org a row leading to the caller's href (navigation, not a choice the server must trust).
       *  The picker builds no URL from an org. Same filtering rule as `orgs`. */
      links: OrgLink[]
    }
)

/**
 * Choose an organisation (the suite's org picker, hub plan 2026-11-26): the account shows it after sign-in when a
 * product asks for an `org`. At the top, what is being connected; then one row per org (its mark, name and your
 * access level, a chevron). The whole row is the `<button>` of its own POST form (`fields`, then `name`=the org's
 * `value`), so it is server-rendered, works with no script, and Tab / Enter / Space work as for any button. In the
 * link mode (`links`) each row is a link to the caller's href instead. One language per render.
 *
 * One org is no page: the caller skips the step and uses that org. Given one anyway, it draws that single row (the
 * page still reads right); given none, it says there is no organisation to choose, never an empty list.
 */
export function orgPicker(o: OrgPickerOptions): Html {
  const t = T[o.lang]
  const c = o.connecting
  const subject = c
    ? html`<p class="org-picker-subject">${orgMark(c.name, c.icon)}<span><span class="org-picker-kind">${c.kind}</span><span class="name">${c.name}</span></span></p>`
    : ''
  const count = 'links' in o ? o.links.length : o.orgs.length
  const rows = count === 0 ? html`<p>${t.pickNone}</p>` : orgList(o)
  const note =
    o.note === false || count === 0
      ? ''
      : html`<p class="org-picker-note">${o.note ?? t.pickNote}</p>`
  return html`<div class="card std-page org-picker">${subject}<h1>${t.pickTitle}</h1>${o.subtitle ? html`<p>${o.subtitle}</p>` : ''}${rows}${note}</div>`
}

/** The org picker as a page of its own (spread it into shell(), as the other standard pages). */
export function orgPickerPage(o: OrgPickerOptions): StandardPage {
  return { status: 200, title: T[o.lang].pickTitle, narrow: true, body: orgPicker(o) }
}

export type NoOrgOptions = {
  lang: Lang
  product?: string
  /** The signed-in person's address. */
  email?: string
  /** Who to ask, from the account (the admins of an org that has invited people from your domain, say). */
  ask?: Person[]
  /** "Your Forspring account". */
  accountHref: string
}

/** Signed in, but in no organisation with this product: who to ask. */
export function noOrgPage(o: NoOrgOptions): StandardPage {
  const t = T[o.lang]
  const ask = o.ask?.length
    ? html`<p>${t.askThese}</p>${people(o.ask)}`
    : html`<p>${t.askSomeone(o.product)}</p>`
  return page(
    200,
    t.noOrgTitle,
    'no-org',
    html`<h1>${t.noOrgTitle}</h1><p>${t.noOrgText(o.email, o.product)}</p>${ask}<div class="actions">${button({ label: t.account, href: o.accountHref, variant: 'ghost' })}</div>`,
  )
}

export type RefusedOptions = {
  lang: Lang
  reason: Refusal
  /** The organisation the request was for, by name. Not shown for not_a_member, which must not tell
   *  an org that exists from one that does not. */
  org?: string
  /** not_signed_in: the account's sign-in, with the return URL. */
  signInHref?: string
  /** org_required, not_a_member: your own organisations. */
  orgs?: (Org & { href: string })[]
  /** Who can fix it: admins (product_off, not_a_member), owners (org_suspended), people with the
   *  access level (role_too_low). The account names up to three. */
  people?: Person[]
  /** org_suspended: the account's billing page for the org. */
  billingHref?: string
  /** role_too_low: the access level it needs (the reason code keeps its old name). */
  roleNeeded?: Org['role']
  /** org_mismatch: the organisation the key or token is for. */
  credentialOrg?: string
  /** account_unavailable: where "Try again" goes; the same page by default. */
  retryHref?: string
  /** The exact command that fixes it, for an agent reading the page ("dataspring auth login"). */
  command?: string
  /** account_unavailable, or any refusal that hid a platform or upstream error: the request's short
   *  ref (hub D-88), shown last as "Fejlkode" / "Reference" for support (D-30). A plain refusal needs
   *  none; its reason, the card's data-reason, is the stable code. */
  ref?: string
}

/** A refusal, by its reason: what happened, what it means, and the fix (D-17, hub D-99). */
export function refusedPage(o: RefusedOptions): StandardPage {
  const t = T[o.lang]
  const r = REFUSALS[o.reason]
  const words = r[o.lang]
  const parts: Content[] = []
  if (o.org && o.reason !== 'not_a_member')
    parts.push(html`<p class="meta">${t.orgLine(o.org)}</p>`)
  parts.push(html`<p>${words.text}</p>`)
  if (o.reason === 'role_too_low' && o.roleNeeded)
    parts.push(html`<p>${t.needs(ACCESS_LEVEL_NAMES[o.lang][o.roleNeeded])}</p>`)
  if (o.reason === 'org_mismatch' && o.credentialOrg)
    parts.push(html`<p>${t.keyFor(o.credentialOrg)}</p>`)
  if (o.orgs?.length && (o.reason === 'org_required' || o.reason === 'not_a_member')) {
    parts.push(
      label(t.yourOrgs),
      orgList({
        lang: o.lang,
        links: o.orgs.map((g) => ({ name: g.name, role: g.role, href: g.href })),
      }),
    )
  }
  if (o.people?.length) {
    const heading =
      o.reason === 'org_suspended'
        ? t.owners
        : o.reason === 'product_off'
          ? t.admins
          : o.reason === 'role_too_low' && o.roleNeeded
            ? t.hasRole(ACCESS_LEVEL_NAMES[o.lang][o.roleNeeded])
            : t.canAdd
    parts.push(label(heading), people(o.people))
  }
  parts.push(html`<p>${words.fix}</p>`)
  const action =
    o.reason === 'not_signed_in' && o.signInHref
      ? button({ label: t.signIn, href: o.signInHref })
      : o.reason === 'org_suspended' && o.billingHref
        ? button({ label: t.billing, href: o.billingHref, variant: 'ghost' })
        : o.reason === 'account_unavailable'
          ? button({ label: t.retry, href: o.retryHref ?? '' })
          : ''
  if (action) parts.push(html`<div class="actions">${action}</div>`)
  if (o.command) parts.push(html`<p class="fine">${t.agent} <code>${o.command}</code></p>`)
  if (o.ref) parts.push(errorRef({ lang: o.lang, ref: o.ref }))
  return page(r.status, words.title, 'refused', html`<h1>${words.title}</h1>${parts}`, o.reason)
}

export type SignInFailedOptions = {
  lang: Lang
  /** The refusal suite-signin returned (its CallbackRefusal, or the start's rate_limited). Any string is safe:
   *  an unknown one, as from a URL, gets the general words. */
  reason: string
  /** Where "Sign in again" starts a new sign-in (the product's own start, with the page to come back to). None: no button. */
  retryHref?: string
  /** product_refused's detail from the product's onSignIn hook: the product's own words, shown as given. */
  detail?: string
  /** The request's short ref, for support (D-30). */
  ref?: string
}

/**
 * The sign-in failed page (D-80): the same words in every product for each suite-signin refusal, Danish first,
 * never a command (D-35), with "Sign in again" when the product gives its start. Status as the refusal's.
 */
export function signInFailedPage(o: SignInFailedOptions): StandardPage {
  const t = T[o.lang]
  const w = signInRefusal(o.reason, o.lang)
  const parts: Content[] = [html`<p>${w.text}</p>`]
  if (o.detail) parts.push(html`<p>${o.detail}</p>`)
  parts.push(html`<p>${w.fix}</p>`)
  if (o.retryHref)
    parts.push(
      html`<div class="actions">${button({ label: w.reason === 'rate_limited' || w.reason === 'token_exchange_failed' ? t.retry : t.signInAgain, href: o.retryHref })}</div>`,
    )
  if (o.ref) parts.push(errorRef({ lang: o.lang, ref: o.ref }))
  return {
    status: w.status,
    title: w.title,
    narrow: true,
    body: html`<div class="card std-page refused" data-reason="${w.reason}">${html`<h1>${w.title}</h1>`}${parts}</div>`,
  }
}

/** The account did not answer: 503, never a guess (hub one-way-in). The same as refusedPage's account_unavailable. */
export function accountUnavailablePage(o: {
  lang: Lang
  retryHref?: string
  command?: string
  ref?: string
}): StandardPage {
  return refusedPage({ ...o, reason: 'account_unavailable' })
}

// --- Signing in by mail (D-293) ----------------------------------------------------------------------
// For a person who has no Forspring account: a partner of a customer, in the customer's portal. Four pages: ask for the
// address, enter the code (or press the link in the mail), press once after the link, and one refusal for every reason. A
// person must see who asks, so the portal's name is the page's title and the organisation stands under it. No page says
// whether an address exists, and none takes an option that could: the caller cannot get it wrong here, only in when and how
// fast it answers (docs/usage.md has the list).

/** What the four pages return: a standard page that names its owner itself, so shell() draws no bar over it. */
export type MailSignInPage = StandardPage & { bar: false }

/** Who asks, on every one of the four pages. */
export type MailSignInOptions = {
  lang: Lang
  /** What the person signs in to, by the name its owner gave it: "Partnerportal". */
  name: string
  /** Whose it is: "Acme A/S". */
  organisation: string
  /** Whom to ask when it does not work: one mail address or one phone number, as plain text. Anything else (contactHref()
   *  is the check) is not drawn, and the page says to ask your contact at the organisation, as it does with none. */
  contact?: string | undefined
}

/** The form of a page: where it posts, and the caller's own hidden values (its CSRF token, the request's handle). */
export type MailSignInForm = { action: string; fields?: Record<string, string> | undefined }

/**
 * The link of a contact line: `mailto:` for one mail address, `tel:` for one phone number of 6 to 15 digits, undefined for
 * anything else (a URL, markup, two addresses, a mail address with a `?subject=`). Check a contact with it where it is
 * declared, so the person who writes it hears about a mistake; the pages themselves only leave a wrong one out.
 */
export function contactHref(contact: string): string | undefined {
  const c = contact.trim()
  if (/^[\p{L}\p{N}.!$*+=^_`{|}~'-]+@[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+$/u.test(c))
    return `mailto:${c}`
  if (!/^\+?[\d ().-]+$/.test(c)) return undefined
  const digits = c.replace(/\D/g, '')
  if (digits.length < 6 || digits.length > 15) return undefined
  return `tel:${c.startsWith('+') ? '+' : ''}${digits}`
}

/** "k***@globex.example": enough to know your own address by, for a page anybody with the link can open. */
function masked(email = ''): Html | undefined {
  const at = email.lastIndexOf('@')
  return at > 0 ? html`<b>${Array.from(email)[0]!}***${email.slice(at)}</b>` : undefined
}

function mailPage(
  o: MailSignInOptions,
  status: number,
  title: string,
  step: Content,
): MailSignInPage {
  const who = html`<hgroup class="sign-in-who"><h1>${o.name}</h1><p class="lede">${o.organisation}</p></hgroup>`
  return {
    ...page(status, title, 'mail-sign-in', html`${who}<h2>${title}</h2>${step}`),
    bar: false,
  }
}

function mailForm(f: MailSignInForm, controls: Content): Html {
  const hidden = Object.entries(f.fields ?? {}).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}">`,
  )
  return html`<form class="form" method="post" action="${safeHref(f.action)}">${hidden}${controls}</form>`
}

/** The last line of a page. It ends with the contact and no full stop: after a long address the stop stood alone on a line. */
function contactLine(o: MailSignInOptions): Html {
  const t = T[o.lang]
  const href = contactHref(o.contact ?? '')
  const a = html`<a href="${href}">${o.contact?.trim()}</a>`
  const words = !href
    ? t.contactOrg(o.organisation)
    : href.startsWith('tel:')
      ? t.contactPhone(a)
      : t.contactMail(a)
  return html`<p class="fine sign-in-contact">${words}</p>`
}

export type MailSignInPageOptions = MailSignInOptions &
  MailSignInForm & {
    /** The page drawn again: what the person typed. */
    email?: string | undefined
    /** What was typed is not a mail address by its form. Never "we do not know it". */
    invalid?: boolean | undefined
    /** What the person comes from, said in one line above the rest: they pressed "sign out", or the session they had is over.
     *  Every end of a session is the one `session-end` (too old, the person removed, the portal closed): the page has no words
     *  for a reason. Anything else draws no line, and neither does a page drawn again with `invalid`. */
    after?: 'sign-out' | 'session-end' | undefined
  }

/** 1. Ask: who asks, one field for the mail address (`email`), one button. */
export function mailSignInPage(o: MailSignInPageOptions): MailSignInPage {
  const t = T[o.lang]
  const input = field({
    name: 'email',
    label: t.mailLabel,
    type: 'email',
    autocomplete: 'email',
    autocapitalize: 'off',
    spellcheck: false,
    required: true,
    requiredWord: false,
    lang: o.lang,
    ...(o.email ? { value: o.email } : {}),
    ...(o.invalid ? { error: t.mailInvalid, autofocus: true } : {}),
  })
  const form = mailForm(o, html`${input}${button({ label: t.mailSend, wide: true })}`)
  const after =
    o.after && !o.invalid && Object.hasOwn(t.askAfter, o.after) ? t.askAfter[o.after] : undefined
  const text = html`${after ? html`<p>${after}</p>` : ''}<p>${t.mailAsk(o.organisation)}</p>`
  return mailPage(o, o.invalid ? 422 : 200, t.signIn, html`${text}${form}${contactLine(o)}`)
}

export type MailSentPageOptions = MailSignInOptions &
  MailSignInForm & {
    /** The address as the person typed it, never one that was looked up. */
    email?: string | undefined
    /** Where a new mail is asked for: page 1. */
    askHref: string
    /** The code did not work, for whatever reason: wrong, too old, tried too often, or there never was a mail. */
    wrongCode?: boolean | undefined
    /** How many mails one address can get in an hour, a whole number from 1; anything else is left out. The page then always ends
     *  "no mail?" with it, so a person who asked too often knows why none comes. Give it on every answer or on none: it is the
     *  rule for everybody, and a page that shows it only sometimes tells that somebody asked for this address. */
    mailsPerHour?: number | undefined
  }

/** 2. Sent: the field for the code from the mail (`code`), what to do when no mail comes, and a way to ask again. The same page
 *  for every address, known or not. */
export function mailSentPage(o: MailSentPageOptions): MailSignInPage {
  const t = T[o.lang]
  const code = field({
    name: 'code',
    label: t.codeLabel,
    hint: t.codeHint,
    autocomplete: 'one-time-code',
    inputmode: 'numeric',
    autocapitalize: 'off',
    spellcheck: false,
    required: true,
    requiredWord: false,
    lang: o.lang,
    ...(o.wrongCode ? { error: t.codeWrong, autofocus: true } : {}),
  })
  const form = mailForm(o, html`${code}${button({ label: t.signIn, wide: true })}`)
  const email = o.email ? html`<b>${o.email}</b>` : undefined
  const limit = o.mailsPerHour
  const none =
    limit !== undefined && Number.isInteger(limit) && limit >= 1
      ? `${t.sentNone} ${t.sentLimit(limit)}`
      : t.sentNone
  const again = actions({
    secondary: button({ label: t.askAgain, href: o.askHref, variant: 'ghost', wide: true }),
  })
  return mailPage(
    o,
    o.wrongCode ? 422 : 200,
    t.sentTitle,
    html`<p>${t.sentText(o.organisation, email)}</p>${form}<p>${none}</p>${again}${contactLine(o)}`,
  )
}

export type MailLinkPageOptions = Omit<MailSignInOptions, 'contact'> &
  MailSignInForm & {
    /** The address the link signs in, when the caller knows it. The page masks it: "k***@globex.example". */
    email?: string | undefined
  }

/** 3. Link: whom the link signs in, and one button. Opening the page uses nothing, so a mail scanner that follows the link
 *  does no harm; the press does. */
export function mailLinkPage(o: MailLinkPageOptions): MailSignInPage {
  const t = T[o.lang]
  const form = mailForm(o, button({ label: t.signIn, wide: true }))
  const text = html`<p>${t.linkText(masked(o.email))}</p>`
  return mailPage(o, 200, t.signIn, html`${text}${form}<p class="fine">${t.linkNote}</p>`)
}

export type MailRefusedPageOptions = MailSignInOptions & {
  /** Where a new mail is asked for: page 1. */
  askHref: string
}

/** 4. Refused: the one page for every refusal (too many tries, too old, used, no access). It takes no reason, and its status is
 *  one, so that neither tells more than the words do. */
export function mailRefusedPage(o: MailRefusedPageOptions): MailSignInPage {
  const t = T[o.lang]
  const again = actions({ primary: button({ label: t.askAgain, href: o.askHref, wide: true }) })
  return mailPage(
    o,
    403,
    t.refusedTitle,
    html`<p>${t.refusedText} ${t.refusedWait}</p>${again}${contactLine(o)}`,
  )
}

/** The standard pages' words, for test/lang-es.test.ts. Not for products. */
export const PAGES_WORDS_FOR_TEST = { T, LOCALE } as const
