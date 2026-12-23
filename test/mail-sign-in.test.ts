// The four pages for signing in by mail (D-293): ask, sent, link, refused. What a person from outside must see (who asks, a
// way on, whom to ask), what no page may say (whether an address exists), and what a caller's text can never do. Node only;
// what the pages look like is test/portal-browser.test.ts. Invented names.
import { Window } from 'happy-dom'
import { describe, expect, test } from 'vitest'
import { shell } from '../src/html.ts'
import {
  contactHref,
  type MailSignInPage,
  mailLinkPage,
  mailRefusedPage,
  mailSentPage,
  mailSignInPage,
} from '../src/pages.ts'

const WHO = { name: 'Partnerportal', organisation: 'Acme A/S' }
const FORM = { action: '/sign-in/x', fields: { state: 's1' } }
const LANGS = ['da', 'en', 'es'] as const
type Opts = { lang: (typeof LANGS)[number]; contact?: string }

/** Every page in every state it has. */
const every = ({ lang, contact }: Opts) => {
  const o = { lang, ...WHO, contact }
  return {
    ask: mailSignInPage({ ...o, ...FORM }),
    askAgain: mailSignInPage({ ...o, ...FORM, email: 'karin@', invalid: true }),
    signedOut: mailSignInPage({ ...o, ...FORM, after: 'sign-out' }),
    sessionEnded: mailSignInPage({ ...o, ...FORM, after: 'session-end' }),
    sent: mailSentPage({ ...o, ...FORM, email: 'karin@globex.example', askHref: '/sign-in' }),
    wrongCode: mailSentPage({ ...o, ...FORM, wrongCode: true, askHref: '/sign-in' }),
    link: mailLinkPage({ ...o, ...FORM, email: 'karin@globex.example' }),
    refused: mailRefusedPage({ ...o, askHref: '/sign-in' }),
  }
}

function dom(p: MailSignInPage) {
  const w = new Window()
  w.document.body.innerHTML = String(p.body)
  return w.document
}
const text = (p: MailSignInPage) => (dom(p).body.textContent ?? '').replace(/\s+/g, ' ').trim()

describe('who asks', () => {
  for (const lang of LANGS)
    test(`every page names the portal as its one h1 and the organisation right under it (${lang})`, () => {
      for (const [name, p] of Object.entries(every({ lang }))) {
        const d = dom(p)
        expect(d.querySelectorAll('h1').length, name).toBe(1)
        expect(d.querySelector('h1')!.textContent, name).toBe('Partnerportal')
        expect(d.querySelector('h1')!.nextElementSibling!.textContent, name).toBe('Acme A/S')
        expect(d.querySelectorAll('h2').length, `${name}: the step`).toBe(1)
        expect(p.title, `${name}: the tab says the step`).toBe(d.querySelector('h2')!.textContent)
      }
    })

  test('in shell() the page has no bar, no Forspring name in the tab and no Forspring icon', () => {
    const out = String(shell({ lang: 'da', productLabel: WHO.name, ...every({ lang: 'da' }).ask }))
    expect(out).toContain('<title>Log ind · Partnerportal</title>')
    expect(out).not.toContain('<header')
    expect(out).not.toMatch(/forspring/i)
    expect(out).toContain('<main id="main" class="wrap narrow">')
  })
})

describe('no page tells whether an address exists', () => {
  test('the page after asking is the same for every address, but for the address as it was typed', () => {
    for (const lang of LANGS)
      for (const wrongCode of [false, true]) {
        const page = (email: string) =>
          mailSentPage({ lang, ...WHO, ...FORM, email, wrongCode, askHref: '/a' })
        const known = page('karin@globex.example')
        const unknown = page('nobody@nowhere.example')
        expect(
          String(known.body).replaceAll('karin@globex.example', 'nobody@nowhere.example'),
        ).toBe(String(unknown.body))
        expect({ ...known, body: '' }).toEqual({ ...unknown, body: '' })
      }
  })

  test('no option could say it: a caller that passes a reason, a status or "known" gets the same bytes', () => {
    const pages = every({ lang: 'en' })
    const extra = { known: false, exists: false, reason: 'no_access', status: 429, ref: 'abc' }
    const o = { lang: 'en' as const, ...WHO, ...FORM, ...extra }
    const same = (a: MailSignInPage, b: MailSignInPage) =>
      expect({ ...a, body: String(a.body) }).toEqual({ ...b, body: String(b.body) })
    same(mailSignInPage(o), pages.ask)
    same(mailSentPage({ ...o, email: 'karin@globex.example', askHref: '/sign-in' }), pages.sent)
    same(mailLinkPage({ ...o, email: 'karin@globex.example' }), pages.link)
    same(mailRefusedPage({ ...o, askHref: '/sign-in' }), pages.refused)
  })

  test('the page after asking says "if", never that the address is known or that a mail was sent', () => {
    expect(text(every({ lang: 'da' }).sent)).toContain(
      'Kender Acme A/S adressen karin@globex.example, er der en mail på vej.',
    )
    expect(text(every({ lang: 'en' }).sent)).toContain(
      'If Acme A/S knows the address karin@globex.example, an email is on its way.',
    )
  })

  test('the refusal is one page: no reason in its text, its markup or its status', () => {
    const p = every({ lang: 'en' }).refused
    expect(p.status).toBe(403)
    expect(String(p.body)).not.toContain('data-')
    expect(text(p)).not.toMatch(
      /unknown|no access|not (found|invited|registered)|expired|too many/i,
    )
  })
})

describe('ask', () => {
  test("one field for the address, one button, a POST with the caller's hidden values", () => {
    const d = dom(every({ lang: 'da' }).ask)
    const form = d.querySelector('form')!
    expect(form.getAttribute('method')).toBe('post')
    expect(form.getAttribute('action')).toBe('/sign-in/x')
    expect(form.querySelector('input[type=hidden]')!.getAttribute('name')).toBe('state')
    const fields = [...form.querySelectorAll('input:not([type=hidden])')]
    expect(fields.length).toBe(1)
    const f = fields[0]!
    expect(f.getAttribute('name')).toBe('email')
    expect(f.getAttribute('type')).toBe('email')
    expect(f.getAttribute('autocomplete')).toBe('email')
    expect(f.getAttribute('autocapitalize')).toBe('off')
    expect(f.hasAttribute('required')).toBe(true)
    expect(d.querySelector(`label[for="${f.id}"]`)!.textContent).toBe('E-mailadresse')
    expect(f.hasAttribute('autofocus'), 'a phone would open its keyboard over who asks').toBe(false)
    expect(d.querySelectorAll('button, a.button').length).toBe(1)
  })

  test.each([
    ['da', 'Du er logget ud.', 'Log ind igen for at fortsætte.'],
    ['en', 'You are signed out.', 'Sign in again to go on.'],
    ['es', 'Has cerrado la sesión.', 'Inicia sesión de nuevo para continuar.'],
  ] as const)(
    'after a sign-out, and after a session that is over, it is the same page with one line more (%s)',
    (lang, out, over) => {
      const { ask, signedOut, sessionEnded } = every({ lang })
      for (const [p, line] of [
        [signedOut, out],
        [sessionEnded, over],
      ] as const) {
        expect(dom(p).querySelector('h2')!.nextElementSibling!.textContent).toBe(line)
        expect({ ...p, body: String(p.body).replace(`<p>${line}</p>`, '') }).toEqual({
          ...ask,
          body: String(ask.body),
        })
      }
    },
  )

  test('a reason has no words: any other value draws no line, and the page after a wrong address has none', () => {
    const o = { lang: 'en' as const, ...WHO, ...FORM }
    const { ask, askAgain } = every({ lang: 'en' })
    for (const after of ['removed', 'expired', 'toString', '__proto__', ''])
      expect(String(mailSignInPage({ ...o, after: after as 'sign-out' }).body)).toBe(
        String(ask.body),
      )
    expect(
      String(mailSignInPage({ ...o, email: 'karin@', invalid: true, after: 'sign-out' }).body),
    ).toBe(String(askAgain.body))
  })

  test('something that is not an address: said at the field, the focus there, what was typed kept', () => {
    const p = every({ lang: 'da' }).askAgain
    const f = dom(p).querySelector('input[name=email]')!
    expect(p.status).toBe(422)
    expect(f.getAttribute('value')).toBe('karin@')
    expect(f.getAttribute('aria-invalid')).toBe('true')
    expect(f.hasAttribute('autofocus')).toBe(true)
    expect(dom(p).getElementById(f.getAttribute('aria-describedby')!)!.textContent).toBe(
      'Skriv hele adressen, for eksempel navn@eksempel.dk.',
    )
  })
})

describe('sent', () => {
  test('the code is one field a phone can fill in, and a pasted code with a space is not stopped', () => {
    const d = dom(every({ lang: 'da' }).sent)
    const fields = [...d.querySelectorAll('form input:not([type=hidden])')]
    expect(fields.length).toBe(1)
    const f = fields[0]!
    expect(f.getAttribute('name')).toBe('code')
    expect(f.getAttribute('type')).toBe('text')
    expect(f.getAttribute('autocomplete')).toBe('one-time-code')
    expect(f.getAttribute('inputmode')).toBe('numeric')
    for (const stops of ['pattern', 'maxlength', 'minlength'])
      expect(f.hasAttribute(stops), stops).toBe(false)
    expect(f.hasAttribute('autofocus')).toBe(false)
  })

  test('a wrong code: said at the field with the other way in, the focus there, the field empty', () => {
    const p = every({ lang: 'da' }).wrongCode
    const d = dom(p)
    const f = d.querySelector('input[name=code]')!
    expect(p.status).toBe(422)
    expect(f.hasAttribute('value')).toBe(false)
    expect(f.getAttribute('aria-invalid')).toBe('true')
    expect(f.hasAttribute('autofocus')).toBe(true)
    const said = f
      .getAttribute('aria-describedby')!
      .split(' ')
      .map((i) => d.getElementById(i)!.textContent)
    expect(said).toContain(
      'Koden virker ikke. Tjek de seks tal, eller tryk på linket i mailen i stedet.',
    )
  })

  test('no mail: what to look at, and a way to ask again', () => {
    const d = dom(every({ lang: 'da' }).sent)
    expect(d.body.textContent).toContain('spam')
    const again = d.querySelector('a.button')!
    expect(again.textContent).toBe('Bed om en ny mail')
    expect(again.getAttribute('href')).toBe('/sign-in')
  })

  test('with no address given it reads well without one', () => {
    const p = mailSentPage({ lang: 'da', ...WHO, ...FORM, askHref: '/a' })
    expect(text(p)).toContain('Kender Acme A/S din adresse, er der en mail på vej.')
  })
})

describe('the mail limit in words', () => {
  const LIMIT = {
    da: ['Du kan højst få 1 mail i timen.', 'Du kan højst få 5 mails i timen.'],
    en: ['You can get at most 1 email an hour.', 'You can get at most 5 emails an hour.'],
    es: [
      'Puedes recibir como máximo 1 correo por hora.',
      'Puedes recibir como máximo 5 correos por hora.',
    ],
  } as const
  const sent = (lang: Opts['lang'], mailsPerHour?: number, more = {}) =>
    mailSentPage({ lang, ...WHO, ...FORM, askHref: '/a', mailsPerHour, ...more })
  /** The paragraph right before "ask for a new email". */
  const none = (p: MailSignInPage) =>
    dom(p).querySelector('.actions')!.previousElementSibling!.textContent!

  test('given, it ends the text on a mail that does not come, on the first visit and after a wrong code', () => {
    for (const lang of LANGS)
      for (const wrongCode of [false, true])
        for (const [i, n] of [1, 5].entries())
          expect(none(sent(lang, n, { wrongCode }))).toBe(
            `${none(sent(lang, undefined, { wrongCode }))} ${LIMIT[lang][i]}`,
          )
  })

  test('a value that is not a whole number from 1 is left out, and the page is as without one', () => {
    for (const lang of LANGS)
      for (const bad of [
        0,
        -1,
        2.5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        '5' as never,
        null as never,
      ])
        expect(String(sent(lang, bad).body), String(bad)).toBe(String(sent(lang).body))
  })

  test('with the limit too, the page is the same for a known and an unknown address', () => {
    for (const lang of LANGS)
      for (const wrongCode of [false, true]) {
        const known = sent(lang, 5, { email: 'karin@globex.example', wrongCode })
        const unknown = sent(lang, 5, { email: 'nobody@nowhere.example', wrongCode })
        expect(
          String(known.body).replaceAll('karin@globex.example', 'nobody@nowhere.example'),
        ).toBe(String(unknown.body))
        expect({ ...known, body: '' }).toEqual({ ...unknown, body: '' })
      }
  })
})

describe('link', () => {
  test('whom it signs in, masked, and one button; nothing is used before the press', () => {
    const p = every({ lang: 'da' }).link
    expect(text(p)).toContain('Du logger ind som k***@globex.example.')
    expect(String(p.body)).not.toContain('karin')
    expect(dom(p).querySelectorAll('button, a').length).toBe(1)
    expect(dom(p).querySelector('form button')!.textContent).toBe('Log ind')
    expect(text(p)).toContain('først brugt, når du trykker')
  })

  test('an address that is masked already stays as it is; none, or no address at all, is left out', () => {
    const at = (email?: string) => text(mailLinkPage({ lang: 'en', ...WHO, ...FORM, email }))
    expect(at('k***@globex.example')).toContain('as k***@globex.example.')
    expect(at('å@globex.example')).toContain('as å***@globex.example.')
    for (const none of [undefined, '', 'karin', '@globex.example'])
      expect(at(none), String(none)).toContain('Press the button to sign in.')
    expect(at('karin')).not.toContain('karin')
  })
})

describe('whom to ask', () => {
  const lines = (contact?: string) => {
    const p = every({ lang: 'da', contact })
    return [p.ask, p.sent, p.refused].map((x) => text(x))
  }

  test('a mail address or a phone number, as a link, on ask, sent and refused, not on link', () => {
    for (const t of lines('partner@acme.example'))
      expect(t).toContain('Kan du ikke logge ind? Skriv til partner@acme.example')
    for (const t of lines('+45 70 12 34 56'))
      expect(t).toContain('Kan du ikke logge ind? Ring til +45 70 12 34 56')
    expect(text(every({ lang: 'da', contact: 'partner@acme.example' }).link)).not.toContain(
      'partner@',
    )
    const a = dom(every({ lang: 'da', contact: '+45 70 12 34 56' }).ask).querySelector('p a')!
    expect(a.getAttribute('href')).toBe('tel:+4570123456')
  })

  test('none given: ask your contact at the organisation', () => {
    for (const t of lines())
      expect(t).toContain('Kan du ikke logge ind? Spørg din kontakt hos Acme A/S.')
  })

  test('contactHref() takes a mail address or a phone number and nothing else', () => {
    expect(contactHref('partner@acme.example')).toBe('mailto:partner@acme.example')
    expect(contactHref(' info@bækkelund.example ')).toBe('mailto:info@bækkelund.example')
    expect(contactHref('+45 70 12 34 56')).toBe('tel:+4570123456')
    expect(contactHref('(70) 12-34-56')).toBe('tel:70123456')
    for (const no of [
      '',
      'https://acme.example/help',
      'javascript:alert(1)',
      '<b>partner@acme.example</b>',
      'partner@acme.example?bcc=x@evil.example',
      'partner@acme.example, x@evil.example',
      'Acme <partner@acme.example>',
      'partner@acme',
      'ring til 70123456',
      '12 34',
      '1'.repeat(16),
      '7012\n3456',
    ])
      expect(contactHref(no), no).toBeUndefined()
  })

  test('anything else given as the contact is never drawn: the page names the contact at the organisation', () => {
    for (const t of lines('<a href="https://evil.example">help</a>')) {
      expect(t).toContain('Spørg din kontakt hos Acme A/S.')
      expect(t).not.toContain('evil')
    }
  })
})

test("a customer's text is text: markup in a name, an address, a hidden value or a form's address never becomes markup", () => {
  const evil = `<img src=x onerror="alert(1)">'&`
  const o = { lang: 'da' as const, name: evil, organisation: evil, contact: evil }
  const email = `${evil}@globex.example`
  const form = { action: `javascript:${evil}`, fields: { [evil]: evil } }
  for (const p of [
    mailSignInPage({ ...o, ...form, email, invalid: true }),
    mailSentPage({ ...o, ...form, email, wrongCode: true, askHref: `javascript:${evil}` }),
    mailLinkPage({ ...o, ...form, email }),
    mailRefusedPage({ ...o, askHref: `javascript:${evil}` }),
  ]) {
    const d = dom(p)
    expect(d.querySelectorAll('img').length).toBe(0)
    expect(String(p.body)).not.toContain('<img')
    expect(String(p.body)).not.toContain('javascript:')
    expect(d.querySelector('h1')!.textContent).toBe(evil)
  }
})

test('the pages need no script and no style of their own', () => {
  for (const lang of LANGS)
    for (const [name, p] of Object.entries(every({ lang })))
      expect(String(p.body), name).not.toMatch(/<script|<style| style=| on[a-z]+=/)
})
