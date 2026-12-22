// The help button and its panel (D-136): "Hjælp" beside the person in the bar, "Hvad skete der?" with one text field, the
// context it sends shown read-only, an optional screenshot only when the product can take one, the confirmation, a failed
// send that keeps the text, and "Mine sager". The markup and its words here; the behaviour (the client script) is driven in
// Chromium in test/audit-bar-browser.test.ts ("the help panel (D-136)").

import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import {
  type BarOptions,
  bar,
  HELP_CASE_STATUSES,
  HELP_SCRIPT,
  type HelpOptions,
  type HelpResult,
  help,
  helpScript,
} from '../src/html.ts'
import { Bar, Help, helpConfigOf } from '../src/react.ts'
import { helpPage } from './fixtures/help.page.ts'

const evil = `<script>alert("x")</script>&'`

const base: HelpOptions = {
  lang: 'da',
  product: 'SiteSpring',
  org: 'Acme Energi',
  appVersion: '4.2.0',
}

const words = {
  da: {
    trigger: 'Hjælp',
    title: 'Hvad skete der?',
    sent: 'Tak, vi vender tilbage',
    cases: 'Mine sager',
    close: 'Luk',
    send: 'Send',
  },
  en: {
    trigger: 'Help',
    title: 'What happened?',
    sent: 'Thank you, we will get back to you',
    cases: 'My cases',
    close: 'Close',
    send: 'Send',
  },
  es: {
    trigger: 'Ayuda',
    title: '¿Qué pasó?',
    sent: 'Gracias, te vamos a responder',
    cases: 'Mis casos',
    close: 'Cerrar',
    send: 'Enviar',
  },
} as const

describe('help(): the trigger and the panel', () => {
  test.each(['da', 'en', 'es'] as const)(
    "%s: the trigger's word, the panel's title, the confirmation and My cases",
    (lang) => {
      const out = String(help({ ...base, lang }))
      const w = words[lang]
      expect(out).toMatch(
        new RegExp(
          `^<div class="help"><button type="button" class="ghost small help-trigger" data-help-open="forspring-help" aria-haspopup="dialog"><svg[^>]*class="icon"[^>]*aria-hidden="true"[\\s\\S]*?</svg><span class="help-trigger-word">${w.trigger}</span></button><dialog class="dialog help-panel" id="forspring-help" aria-labelledby="forspring-help-report-title" data-help`,
        ),
      )
      expect(out).toContain(
        `<h2 class="dialog-title" id="forspring-help-report-title">${w.title}</h2>`,
      )
      expect(out).toContain(
        `<h2 class="dialog-title" id="forspring-help-sent-title" tabindex="-1">${w.sent}</h2>`,
      )
      expect(out).toContain(
        `<h2 class="dialog-title" id="forspring-help-cases-title" tabindex="-1">${w.cases}</h2>`,
      )
      expect(out).toContain(`>${w.close}</button>`)
      expect(out).toContain(`>${w.send}</button>`)
      expect(out.endsWith('</dialog></div>')).toBe(true)
    },
  )

  test('one text field: a labelled, required textarea; the form validates in its own words (novalidate)', () => {
    const out = String(help(base))
    expect(out.match(/<textarea/g)).toHaveLength(1)
    expect(out.match(/<input(?![^>]*type="checkbox")/g)).toBeNull()
    expect(out).toContain('<form class="help-form" novalidate data-help-form>')
    expect(out).toContain(
      '<label for="forspring-help-text">Fortæl os, hvad der skete</label><textarea id="forspring-help-text" name="text" required maxlength="4000" autofocus></textarea>',
    )
    expect(out).toContain(
      '<p class="field-error" id="forspring-help-text-error" data-help-text-error hidden>Skriv, hvad der skete.</p>',
    )
  })

  test('the context is read-only text rows: product, org and version from the options, url, time and browser filled by the script', () => {
    const out = String(help(base))
    const dl = /<dl[^>]*>([\s\S]*?)<\/dl>/.exec(out)![1]!
    expect(dl).toBe(
      '<div><dt>Produkt</dt><dd>SiteSpring</dd></div>' +
        '<div><dt>Side</dt><dd data-help-fill="url"></dd></div>' +
        '<div><dt>Organisation</dt><dd>Acme Energi</dd></div>' +
        '<div><dt>Tidspunkt</dt><dd data-help-fill="time"></dd></div>' +
        '<div><dt>Browser</dt><dd data-help-fill="browser"></dd></div>' +
        '<div><dt>Version</dt><dd>4.2.0</dd></div>',
    )
    expect(out).toContain(
      'data-help-lang="da" data-help-locale="da-DK" data-help-product="SiteSpring" data-help-org="Acme Energi" data-help-version="4.2.0"',
    )
    // no org, no version: those rows are left out, and the script sends them as ""
    const bare = String(help({ lang: 'en', product: 'DataSpring' }))
    expect(bare).not.toContain('<dt>Organisation</dt>')
    expect(bare).not.toContain('<dt>App version</dt>')
    expect(bare).toContain('<dt>Product</dt><dd>DataSpring</dd>')
  })

  test('the screenshot box is only a template: nothing is drawn until the product passes capture()', () => {
    const out = String(help(base))
    const outsideTemplates = out.replace(/<template[\s\S]*?<\/template>/g, '')
    expect(outsideTemplates).not.toContain('type="checkbox"')
    expect(out).toContain('<div class="help-shot" data-help-shot hidden></div>')
    const tpl = /<template data-help-shot-tpl>([\s\S]*?)<\/template>/.exec(out)![1]!
    expect(tpl).toContain(
      '<input type="checkbox" name="screenshot" id="forspring-help-shot" aria-describedby="forspring-help-shot-note"><label for="forspring-help-shot">Vedhæft et skærmbillede af siden</label>',
    )
    expect(tpl).not.toContain('checked')
    expect(tpl).toContain(
      '<p class="hint" id="forspring-help-shot-note">Skærmbilledet kan vise data, der står på siden, fx navne og beløb.</p>',
    )
  })

  test("the failed send is an error notice, hidden until a send fails, with the words the script needs for the server's note; the button's words for sending and retry ride on it", () => {
    const out = String(help(base))
    expect(out).toMatch(
      /<div class="help-error" data-help-error data-kept="Din tekst er her stadig\." data-sign-in="Log ind igen, og send den så\." data-wait="Prøv igen om \{n\} min\." hidden><div class="notice error" role="alert">[\s\S]*?<strong class="notice-title">Vi kunne ikke sende din besked<\/strong><span data-help-error-text>Din tekst er her stadig\.<\/span>[\s\S]*?<\/div><\/div>/,
    )
    expect(out).toContain(
      '<button type="submit" data-help-send data-send="Send" data-sending="Sender…" data-retry="Prøv igen">Send</button>',
    )
  })

  test("My cases: the button is hidden until the product passes list(); loading and empty are ui's state() patterns, failed the panel's error notice", () => {
    const out = String(help(base))
    expect(out).toContain(
      '<button type="button" class="ghost" data-help-cases-open hidden>Mine sager</button>',
    )
    expect(out).toMatch(
      /<template data-help-tpl="loading"><div class="data-state loading" role="status" aria-live="polite"><span class="visually-hidden">Henter dine sager…<\/span>/,
    )
    expect(out).toMatch(
      /<template data-help-tpl="empty"><div class="data-state empty"><p class="data-state-title">Du har ingen sager endnu<\/p>/,
    )
    // a failed list is the same error notice as a failed send, words only; its retry is the foot's primary, hidden until then
    expect(out).toMatch(
      /<template data-help-tpl="failed"><div class="notice error" role="alert"><svg[^>]*>[\s\S]*?<\/svg><div class="notice-body"><span class="notice-label">Fejl<\/span><strong class="notice-title">Vi kunne ikke hente dine sager<\/strong>Dine sager er ikke væk\. Prøv igen om lidt\.<\/div><\/div><\/template>/,
    )
    expect(out).toContain(
      '<div class="help-foot"><div class="dialog-actions"><button type="button" class="ghost" data-help-report-open>Ny sag</button><button type="button" class="ghost" data-help-close>Luk</button><button type="button" data-help-cases-retry hidden>Prøv igen</button></div></div>',
    )
    expect(out.match(/data-help-cases-retry/g)).toHaveLength(1)
    expect(out).toContain(
      '<template data-help-tpl="list"><ul class="list help-cases-list" aria-labelledby="forspring-help-cases-title"></ul></template>',
    )
    expect(out).toContain(
      '<template data-help-tpl="row"><li><span class="grow"><span class="name"></span><span class="help-case-status"></span><span class="help-case-answer" data-asked-lead="Vi har stillet dig et spørgsmål:" data-asked-open="åbn sagen" hidden><span class="help-case-answer-label" data-question="Vores spørgsmål">Vores svar</span><span data-help-answer></span></span></span></li></template>',
    )
  })

  test.each([
    ['da', ['Modtaget', 'Vi arbejder på den', 'Besvaret', 'Venter på dig', 'Løst', 'Lukket']],
    [
      'en',
      ['Received', 'We are working on it', 'Answered', 'Waiting for you', 'Resolved', 'Closed'],
    ],
    [
      'es',
      ['Recibido', 'En proceso', 'Respondido', 'Esperando tu respuesta', 'Resuelto', 'Cerrado'],
    ],
  ] as const)(
    "%s: a word for each of the six case statuses, in the intake's order; one outline tag for all, no dot: waiting for you the warning outline, resolved success",
    (lang, w) => {
      const tpl = /<template data-help-tpl="statuses">([\s\S]*?)<\/template>/.exec(
        String(help({ ...base, lang })),
      )![1]!
      expect(HELP_CASE_STATUSES).toEqual([
        'received',
        'in_progress',
        'answered',
        'waiting_for_you',
        'resolved',
        'closed',
      ])
      expect(
        [
          ...tpl.matchAll(
            /<span class="([^"]+)"><span data-status="([a-z_]+)">([^<]+)<\/span><\/span>/g,
          ),
        ].map((m) => [m[2], m[3], m[1]]),
      ).toEqual([
        ['received', w[0], 'tag'],
        ['in_progress', w[1], 'tag'],
        ['answered', w[2], 'tag'],
        ['waiting_for_you', w[3], 'tag warning'],
        ['resolved', w[4], 'tag success'],
        ['closed', w[5], 'tag'],
      ])
    },
  )

  test("Spanish is Mexican Spanish (the brand's es voice is es-MX) and has every string (help strings only: the bar stays da/en)", () => {
    const out = String(help({ ...base, lang: 'es' }))
    for (const w of [
      '¿Qué pasó?',
      'Cuéntanos qué pasó',
      'Escribe qué pasó.',
      'Se envía con tu mensaje',
      'Producto',
      'Página',
      'Organización',
      'Hora',
      'Navegador',
      'Versión',
      'Adjuntar una captura de pantalla de la página',
      'La captura puede mostrar datos de la página, como nombres y montos.',
      'Enviando…',
      'Intentar de nuevo',
      'No pudimos enviar tu mensaje',
      'Tu texto sigue aquí. Envíalo de nuevo con el botón de abajo.',
      'Vuelve a iniciar sesión y envíalo.',
      'Intenta de nuevo en {n} min.',
      'Gracias, te vamos a responder',
      'Recibimos tu mensaje.',
      'Nuevo caso',
      'Cargando tus casos…',
      'Todavía no tienes casos',
      'No pudimos cargar tus casos',
      'Nuestra respuesta',
    ]) {
      expect(out, w).toContain(w)
    }
    // Spain's forms: the perfect for a finished past ("hemos podido", "ha pasado"), vosotros, importes, ordenador, Reintentar
    expect(out).not.toMatch(
      /\b(hemos|ha pasado|vosotros|vuestr[oa]s?|importes?|ordenador|Reintentar|os )\b/i,
    )
    expect(out).not.toMatch(/\busted\b/i)
    expect(out).not.toMatch(/Hjælp|Luk<|Send</)
  })

  test('the before slot (Ask Spring first): empty by default, drawn above the field when given', () => {
    expect(String(help(base))).not.toContain('help-before')
    const out = String(help({ ...base, before: 'Spring kan måske svare med det samme.' }))
    expect(out).toContain(
      '<div class="dialog-body"><div class="help-before">Spring kan måske svare med det samme.</div><div class="field">',
    )
  })

  test('with href, the trigger is a link there for a browser with no script; the script opens the panel instead', () => {
    const out = String(help({ ...base, href: 'mailto:support@example.com' }))
    expect(out).toContain(
      '<a class="button ghost small help-trigger" href="mailto:support@example.com" data-help-open="forspring-help" aria-haspopup="dialog">',
    )
    expect(String(help({ ...base, href: 'javascript:alert(1)' }))).toContain('href="#"')
  })

  test.each([
    ['da', 'Vores svar', 'Vores spørgsmål', 'Vi har stillet dig et spørgsmål:', 'åbn sagen'],
    ['en', 'Our answer', 'Our question', 'We have asked you something:', 'open the case'],
    ['es', 'Nuestra respuesta', 'Nuestra pregunta', 'Te hicimos una pregunta:', 'abre el caso'],
  ] as const)(
    "%s: support's text under a case is labelled as an answer, and as a question for a case waiting for the person, with a fixed line for a waiting case with no question",
    (lang, answer, question, lead, open) => {
      expect(String(help({ ...base, lang }))).toContain(
        `<span class="help-case-answer" data-asked-lead="${lead}" data-asked-open="${open}" hidden><span class="help-case-answer-label" data-question="${question}">${answer}</span>`,
      )
    },
  )

  test('signInHref: an https URL or a path on this site becomes a hidden Log ind link beside Send (the script shows it on a 401); anything else is left out', () => {
    const link = (href: string) =>
      /<a class="button" href="([^"]*)" data-help-sign-in hidden>([^<]*)<\/a>/
        .exec(String(help({ ...base, signInHref: href })))
        ?.slice(1)
    expect(link('/log-ind')).toEqual(['/log-ind', 'Log ind'])
    expect(link('https://account.example.com/sign-in?next=%2F')).toEqual([
      'https://account.example.com/sign-in?next=%2F',
      'Log ind',
    ])
    expect(
      /data-help-sign-in hidden>([^<]*)</.exec(
        String(help({ ...base, lang: 'es', signInHref: '/entrar' })),
      )![1],
    ).toBe('Iniciar sesión')
    for (const bad of [
      'http://account.example.com/',
      '//evil.example/',
      '/\\evil.example',
      'javascript:alert(1)',
      'mailto:a@b.c',
      'log-ind',
      ' /log-ind',
    ])
      expect(link(bad), bad).toBeUndefined()
    expect(String(help(base))).not.toContain('data-help-sign-in')
    expect(String(help({ ...base, signInHref: '/log-ind' }))).toContain(
      'data-retry="Prøv igen">Send</button><a class="button" href="/log-ind" data-help-sign-in hidden>Log ind</a></div>',
    )
  })

  test('its own id: every id in the panel derives from it', () => {
    const out = String(help({ ...base, id: 'acme-help' }))
    expect(out).toContain('data-help-open="acme-help"')
    expect(out).toContain('id="acme-help"')
    expect(out).not.toContain('forspring-help')
  })

  test('escapes what it is given', () => {
    const out = String(
      help({ lang: 'en', product: evil, org: evil, appVersion: evil, href: evil, id: 'x' }),
    )
    expect(out).not.toContain('<script>')
    expect(out).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;')
  })
})

describe('bar({ help }): next to the person', () => {
  const opts: BarOptions = {
    lang: 'da',
    product: 'sitespring',
    productLabel: 'SiteSpring',
    org: { current: { slug: 'acme', name: 'Acme Energi', role: 'owner' } },
    userMenu: {
      name: 'Karen Holm',
      email: 'karen@example.com',
      accountHref: '#',
      signOut: { action: '#' },
    },
  }

  test('the help sits right before the user menu, in both bar layouts; without it the bar is unchanged', () => {
    const plain = String(bar(opts))
    expect(plain).not.toContain('help')
    const withHelp = String(bar({ ...opts, help: base }))
    expect(withHelp).toContain(`</dialog></div><details class="switcher bar-menu user-menu">`)
    expect(withHelp.replace(String(help(base)), '')).toBe(plain)
    const nav = {
      label: 'Sider',
      toggle: 'Menu',
      items: [
        { label: 'A', href: '#a', current: true },
        { label: 'B', href: '#b' },
      ],
    }
    expect(String(bar({ ...opts, nav, help: base }))).toContain(
      `</dialog></div><details class="switcher bar-menu user-menu">`,
    )
  })
})

describe('the client script', () => {
  test("helpScript() writes HELP_SCRIPT with the page's nonce, cleaned", () => {
    expect(String(helpScript())).toBe(`<script>${HELP_SCRIPT}</script>`)
    expect(String(helpScript(`n0nce"><b>`))).toBe(`<script nonce="n0nceb">${HELP_SCRIPT}</script>`)
  })

  test('it parses, defines window.forspringHelp with configure and push, and posts nothing itself', () => {
    expect(() => new Function(HELP_SCRIPT)).not.toThrow()
    expect(HELP_SCRIPT).toContain('forspringHelp')
    expect(HELP_SCRIPT).toContain('configure')
    expect(HELP_SCRIPT).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|html2canvas|toDataURL/)
  })
})

// The script in a sandbox: a window and a document that hold nothing, so it only defines forspringHelp. Its browserLabel()
// is what the panel sends as `browser` (the intake refuses a full User-Agent: anything holding "Mozilla/").
const sandbox = () => {
  const win: Record<string, unknown> = {}
  const doc = { addEventListener: () => undefined, querySelectorAll: () => [] }
  new Function('window', 'document', HELP_SCRIPT)(win, doc)
  return win.forspringHelp as {
    browserLabel: (ua: string, data?: unknown) => string
    configure: unknown
    push: unknown
  }
}

describe('the browser label', () => {
  const UA = {
    chromeMac:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    edgeWin:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.86',
    firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    safariIphone:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    safariMac:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
    chromeIos:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
    samsung:
      'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
    headless:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/156.0.8078.4 Safari/537.36',
    opera:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0',
    chromeos:
      'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  }
  test.each([
    [UA.chromeMac, undefined, 'Chrome 131, macOS'],
    [UA.edgeWin, undefined, 'Edge 131, Windows'],
    [UA.firefoxLinux, undefined, 'Firefox 133, Linux'],
    [UA.safariIphone, undefined, 'Safari 18, iOS'],
    [UA.safariMac, undefined, 'Safari 18, macOS'],
    [UA.chromeIos, undefined, 'Chrome 131, iOS'],
    [UA.samsung, undefined, 'Samsung Internet 26, Android'],
    [UA.headless, undefined, 'Chrome 156, Linux'],
    [UA.opera, undefined, 'Opera 115, Windows'],
    [UA.chromeos, undefined, 'Chrome 131, ChromeOS'],
    // userAgentData wins where the browser has it: the named brand over Chromium, never the "Not A Brand" filler
    [
      UA.chromeMac,
      {
        brands: [
          { brand: 'Not_A Brand', version: '24' },
          { brand: 'Chromium', version: '131' },
          { brand: 'Google Chrome', version: '131' },
        ],
        platform: 'macOS',
      },
      'Chrome 131, macOS',
    ],
    [
      UA.edgeWin,
      {
        brands: [
          { brand: 'Microsoft Edge', version: '131' },
          { brand: 'Chromium', version: '131' },
          { brand: 'Not?A_Brand', version: '99' },
        ],
        platform: 'Windows',
      },
      'Edge 131, Windows',
    ],
    [
      UA.headless,
      {
        brands: [
          { brand: 'Chromium', version: '156' },
          { brand: 'Not)A;Brand', version: '8' },
        ],
        platform: 'Linux',
      },
      'Chromium 156, Linux',
    ],
    ['', undefined, ''],
    ['Mozilla/5.0 (compatible; Some odd bot)', undefined, ''],
  ])('%s -> %s', (ua, data, label) => {
    const out = sandbox().browserLabel(ua, data)
    expect(out).toBe(label)
    expect(out.length).toBeLessThanOrEqual(80)
    expect(out.toLowerCase()).not.toContain('mozilla/')
  })

  test('a long brand is cut to 80 characters, never a User-Agent', () => {
    const out = sandbox().browserLabel('x', {
      brands: [{ brand: 'Mozilla/'.repeat(20), version: '1' }],
      platform: 'Linux',
    })
    expect(out.length).toBeLessThanOrEqual(80)
    expect(out.toLowerCase()).not.toContain('mozilla/')
  })

  test('the queue: a config pushed before the script is taken, and push is configure after it', () => {
    const win: Record<string, unknown> = { forspringHelp: [{ submit: () => undefined }] }
    new Function('window', 'document', HELP_SCRIPT)(win, {
      addEventListener: () => undefined,
      querySelectorAll: () => [],
    })
    const api = win.forspringHelp as { configure: unknown; push: unknown }
    expect(typeof api.configure).toBe('function')
    expect(api.push).toBe(api.configure)
  })
})

describe('React', () => {
  test('helpConfigOf hands configure() only the callbacks given, so a Help with only list keeps a submit set elsewhere', () => {
    const list = () => []
    const submit = () => undefined
    expect(helpConfigOf({ list })).toEqual({ list })
    expect(Object.keys(helpConfigOf({ list, submit: undefined, capture: undefined })!)).toEqual([
      'list',
    ])
    expect(helpConfigOf({ submit, id: 'acme-help' })).toEqual({ submit, id: 'acme-help' })
    expect(helpConfigOf({ id: 'acme-help' })).toBeNull()
  })

  test("Help and Bar draw the helpers' own markup", () => {
    expect(renderToStaticMarkup(createElement(Help, base))).toBe(String(help(base)))
    const submit = async (): Promise<HelpResult> => ({ ok: true, case_id: 'hel_1', created: true })
    expect(renderToStaticMarkup(createElement(Help, { ...base, submit }))).toBe(String(help(base)))
    const b: BarOptions = {
      lang: 'en',
      productLabel: 'DataSpring',
      product: 'dataspring',
      help: { ...base, lang: 'en' },
    }
    expect(renderToStaticMarkup(createElement(Bar, b))).toBe(String(bar(b)))
  })
})

describe('the fixture', () => {
  test("test/fixtures/help.html is the helpers' own output (node test/fixtures/help.page.ts writes it)", () => {
    expect(readFileSync(new URL('./fixtures/help.html', import.meta.url), 'utf8')).toBe(helpPage())
  })
})

describe('no raw reason code reaches the page (t4f, account#160)', () => {
  // A product's test greps the whole signed-in page for machine words ("a raw code must not reach a person"); the panel decides by the HTTP status only.
  const CODES =
    /rate_limited|not_signed_in|help\.unavailable|org_unknown|invalid_body|org_required|not_a_member|product_off|org_suspended|role_too_low|org_mismatch|account_unavailable|[a-z]+_(?:limited|signed_in|unknown|unavailable|suspended|mismatch)\b/

  test('HELP_SCRIPT, help() and a bar with help carry none of them, in any language', () => {
    expect(HELP_SCRIPT).not.toMatch(CODES)
    for (const lang of ['da', 'en', 'es'] as const) {
      expect(String(help({ ...base, lang }))).not.toMatch(CODES)
      expect(
        String(
          bar({
            lang: lang === 'es' ? 'en' : lang,
            productLabel: 'DataSpring',
            product: 'dataspring',
            help: { ...base, lang },
          }),
        ),
      ).not.toMatch(CODES)
    }
    expect(String(helpScript())).not.toMatch(CODES)
  })

  test('the failure handler reads status 401 and 429 and never the reason', () => {
    const failure = HELP_SCRIPT.slice(
      HELP_SCRIPT.indexOf('const failure ='),
      HELP_SCRIPT.indexOf('const failure =') + 1800,
    )
    expect(failure).toContain('r.status === 429')
    expect(failure).toContain('r.status === 401')
    expect(failure).not.toContain('r.reason')
  })
})
