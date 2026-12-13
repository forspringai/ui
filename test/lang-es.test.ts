// Mexican Spanish (es-MX, written `es`) in every table keyed by Lang (D-233): each table has an es entry with the same keys as
// da and en, a function entry takes the same arguments in all three, no es text is an English fall-back, the register is tú
// (never vosotros or usted), and every exported component that takes `lang` draws an es page with no unfilled {placeholder},
// no "undefined" and no "[object". The words were reviewed by the customer's reviewer; "Basado en" is their one change.

import { describe, expect, test } from 'vitest'
import { CONNECT_WORDS_FOR_TEST, connectPanel } from '../src/connect.ts'
import {
  ACCESS_LEVEL_NAMES,
  approval,
  bar,
  button,
  chipFilter,
  confirmDestructive,
  cutoff,
  diff,
  errorRef,
  errorState,
  errorSummary,
  explain,
  field,
  type Html,
  help,
  holdToConfirm,
  LANG_TABLES_FOR_TEST,
  type Lang,
  multiCombobox,
  notice,
  orgList,
  pagination,
  revisions,
  shell,
  state,
  table,
  taskRow,
  timeLeft,
  toast,
  toastRegion,
} from '../src/html.ts'
import {
  accountUnavailablePage,
  chooseOrgPage,
  noOrgPage,
  orgPicker,
  PAGES_WORDS_FOR_TEST,
  refusedPage,
  signInFailedPage,
} from '../src/pages.ts'
import {
  agentFix,
  REFUSAL_REASONS,
  REFUSALS,
  SIGN_IN_REFUSAL_FALLBACK,
  SIGN_IN_REFUSAL_REASONS,
  SIGN_IN_REFUSALS,
  signInRefusal,
} from '../src/refusals.ts'

const LANGS = ['da', 'en', 'es'] as const

/** The shape of a value: object keys recursively; a function is "fn" with its arity; any other leaf is its type. */
function shape(v: unknown): unknown {
  if (typeof v === 'function') return `fn/${v.length}`
  if (typeof v === 'object' && v !== null)
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]))
  return typeof v
}

/** Calls a words function with ARG0, ARG1...; connect's last argument is sometimes its en() marker, so a call that
 *  throws is made again with a function there. */
function call(f: (...a: unknown[]) => unknown): string {
  const args: unknown[] = Array.from({ length: f.length }, (_, i) => `ARG${i}`)
  try {
    return String(f(...args))
  } catch {
    args[args.length - 1] = (s: string) => `ARGEN(${s})`
    return String(f(...args))
  }
}

/** Every leaf (string or called function) of a words table, with its path, so the checks read the real words. */
function leaves(v: unknown, path = ''): [string, string][] {
  if (typeof v === 'string') return [[path, v]]
  if (typeof v === 'function') return [[`${path}()`, call(v as (...a: unknown[]) => unknown)]]
  if (typeof v === 'object' && v !== null)
    return Object.entries(v).flatMap(([k, x]) => leaves(x, path ? `${path}.${k}` : k))
  return []
}

const clean = (raw: string, what: string) => {
  // A data-* attribute carries "{n}" on purpose where a script fills the number in (the help panel's data-wait, the
  // selectable table's data-select-text, the multi-combobox's data-words).
  const out = raw.replace(/ data-[a-z-]+="[^"]*\{[a-z]+\}[^"]*"/g, '')
  expect(
    out.match(/.{0,40}\{[A-Za-z]+\}.{0,20}/)?.[0],
    `${what}: an unfilled {placeholder}`,
  ).toBeUndefined()
  expect(
    out.match(/.{0,40}(undefined|\[object |NaN).{0,20}/)?.[0],
    `${what}: undefined`,
  ).toBeUndefined()
}

// Words an es text may share with the English one: the same word in both languages, a unit, or a name.
const SAME_AS_EN = new Set(['Error', 'd', 'h', 'min'])
// English words that would mean an es text fell back to English (names like "Claude Code" and "GitHub Actions" are not here).
const ENGLISH =
  /\b(the|and|you|your|with|this|that|please|sign|click|choose|try|again|not|here|of)\b/i
// The register: tú, never vosotros (os, vuestro, -áis/-éis) and never usted.
const NOT_TU =
  /\b(vosotros|vosotras|vuestro|vuestra|vuestros|vuestras|os|usted|ustedes|\w+áis|\w+éis)\b/i
// Spain's words where Mexico says another: computadora, celular, monto, agregar.
const NOT_MX = /\b(ordenador|móvil|importe|importes|añadir|añade|añadido|vale|coger)\b/i

/** Every es table with its English twin, as [name, es, en]. */
const ES_TABLES: [string, unknown, unknown][] = [
  ...Object.entries(LANG_TABLES_FOR_TEST).map(([n, t]) => {
    const r = t as Record<Lang, unknown>
    return [n, r.es, r.en] as [string, unknown, unknown]
  }),
  ['pages T', PAGES_WORDS_FOR_TEST.T.es, PAGES_WORDS_FOR_TEST.T.en],
  ['connect T', CONNECT_WORDS_FOR_TEST.es, CONNECT_WORDS_FOR_TEST.en],
  ...REFUSAL_REASONS.map(
    (r) => [`REFUSALS.${r}`, REFUSALS[r].es, REFUSALS[r].en] as [string, unknown, unknown],
  ),
  ...SIGN_IN_REFUSAL_REASONS.map(
    (r) =>
      [`SIGN_IN_REFUSALS.${r}`, SIGN_IN_REFUSALS[r].es, SIGN_IN_REFUSALS[r].en] as [
        string,
        unknown,
        unknown,
      ],
  ),
  ['SIGN_IN_REFUSAL_FALLBACK', SIGN_IN_REFUSAL_FALLBACK.es, SIGN_IN_REFUSAL_FALLBACK.en],
]

describe('every Lang table has da, en and es with the same keys', () => {
  for (const [name, t] of Object.entries(LANG_TABLES_FOR_TEST)) {
    test(name, () => {
      const table = t as Record<Lang, unknown>
      for (const lang of LANGS) expect(table[lang], `${name}.${lang}`).toBeDefined()
      expect(Object.keys(table).sort(), `${name}: exactly da, en, es`).toEqual([...LANGS])
      expect(shape(table.es), `${name}: es against da`).toEqual(shape(table.da))
      expect(shape(table.en), `${name}: en against da`).toEqual(shape(table.da))
      // HELP.waitMinutes and MULTI_COMBOBOX hold "{n}", "{label}", "{max}" on purpose (the scripts fill them in).
      if (name === 'MULTI_COMBOBOX') return
      for (const [path, text] of leaves(table.es))
        if (!(name === 'HELP' && path === 'waitMinutes'))
          clean(text.replace(/ARG\d/g, 'x'), `${name}.es.${path}`)
    })
  }

  test("the standard pages' words (pages.ts) and the connect panel's (connect.ts)", () => {
    for (const [name, t] of [
      ['pages T', PAGES_WORDS_FOR_TEST.T],
      ['pages LOCALE', PAGES_WORDS_FOR_TEST.LOCALE],
      ['connect T', CONNECT_WORDS_FOR_TEST],
    ] as const) {
      const table = t as unknown as Record<Lang, unknown>
      expect(Object.keys(table).sort(), `${name}: exactly da, en, es`).toEqual([...LANGS])
      expect(shape(table.es), `${name}: es against da`).toEqual(shape(table.da))
      expect(shape(table.en), `${name}: en against da`).toEqual(shape(table.da))
    }
  })

  test('the refusals (refusals.ts): every reason has da, en and es text with the same keys', () => {
    for (const r of REFUSAL_REASONS) {
      for (const lang of LANGS)
        expect(Object.keys(REFUSALS[r][lang]).sort(), `${r}.${lang}`).toEqual(
          Object.keys(REFUSALS[r].da).sort(),
        )
      const es = REFUSALS[r].es as { fix: string; agent?: string }
      expect(agentFix(r, 'es')).toBe(es.agent ? `${es.fix} ${es.agent}` : es.fix)
    }
    for (const r of SIGN_IN_REFUSAL_REASONS) {
      for (const lang of LANGS)
        expect(Object.keys(SIGN_IN_REFUSALS[r][lang]).sort(), `${r}.${lang}`).toEqual([
          'fix',
          'text',
          'title',
        ])
      expect(signInRefusal(r, 'es').title).toBe(SIGN_IN_REFUSALS[r].es.title)
    }
    expect(signInRefusal('nope', 'es').title).toBe(SIGN_IN_REFUSAL_FALLBACK.es.title)
  })

  test("the locale is es-MX, the access levels and the language's own name are Spanish", () => {
    expect(LANG_TABLES_FOR_TEST.LOCALE.es).toBe('es-MX')
    expect(LANG_TABLES_FOR_TEST.HELP_LOCALE.es).toBe('es-MX')
    expect(PAGES_WORDS_FOR_TEST.LOCALE.es).toBe('es-MX')
    expect(LANG_TABLES_FOR_TEST.LANG_NAMES.es).toBe('Español')
    expect(ACCESS_LEVEL_NAMES.es).toEqual({
      owner: 'propietario',
      admin: 'administrador',
      member: 'miembro',
      viewer: 'lector',
    })
  })

  test('the selected counts are one invariant template', () => {
    expect(LANG_TABLES_FOR_TEST.SELECT.es.count(3)).toBe('Seleccionados: 3')
    expect(LANG_TABLES_FOR_TEST.SELECT.es.count(1)).toBe('Seleccionados: 1')
    expect(LANG_TABLES_FOR_TEST.MULTI_COMBOBOX.es.count).toBe('{n} en la selección')
  })
})

describe('the Spanish words themselves', () => {
  test('"Based on" is "Basado en", with a capital B: it starts the meta line (the reviewer\'s one change)', () => {
    expect(LANG_TABLES_FOR_TEST.AGENT.es.basedOn).toBe('Basado en')
    const out = String(
      explain({
        lang: 'es',
        agent: 'Spring',
        steps: [{ text: 'Leyó la factura', used: { label: 'Factura 1', href: '/f' } }],
      }),
    )
    expect(out).toContain('Basado en')
    expect(out).not.toContain('Con base en')
  })

  for (const [name, es, en] of ES_TABLES) {
    test(`${name}: no English fall-back, tú, Mexican words`, () => {
      const enLeaves = new Map(leaves(en))
      for (const [path, text] of leaves(es)) {
        const words = text.replace(/ARG\d|ARGEN\([^)]*\)/g, '').replace(/<[^>]+>/g, ' ')
        if (!SAME_AS_EN.has(text) && !/^[a-z]{2}-[A-Z]{2}$/.test(text))
          expect(text, `${name}.es.${path} is the English text`).not.toBe(enLeaves.get(path))
        expect(
          words.match(ENGLISH)?.[0],
          `${name}.es.${path}: an English word in "${words}"`,
        ).toBeUndefined()
        expect(words.match(NOT_TU)?.[0], `${name}.es.${path}: not tú in "${words}"`).toBeUndefined()
        expect(
          words.match(NOT_MX)?.[0],
          `${name}.es.${path}: not Mexican in "${words}"`,
        ).toBeUndefined()
      }
    })
  }

  test('the tú form where a sentence speaks to the person', () => {
    const t = LANG_TABLES_FOR_TEST
    expect(t.FORM.es.summary).toBe('Corrige estos campos')
    expect(t.FORM.es.refHint).toBe('Menciónala si nos escribes.')
    expect(t.CONFIRM.es.typeName('acme').toString()).toContain('Escribe')
    expect(t.HOLD.es).toBe('Mantén presionado')
    expect(t.BAR.es.orgs).toBe('Tus organizaciones')
    expect(t.HELP.es.field).toBe('Cuéntanos qué pasó')
    expect(t.MULTI_COMBOBOX.es.more).toBe('{n} más: escribe para filtrar')
    expect(REFUSALS.role_too_low.es.fix).toContain('Pide a')
    expect(SIGN_IN_REFUSALS.rate_limited.es.fix).toBe('Espera un minuto e intenta de nuevo.')
  })

  test('the words new since the first Spanish sheet: the error state and the multi-combobox', () => {
    expect(LANG_TABLES_FOR_TEST.ERROR_STATE.es).toEqual({
      details: 'Detalles',
      retry: 'Intentar de nuevo',
    })
    expect(LANG_TABLES_FOR_TEST.MULTI_COMBOBOX.es.noMatches).toBe('Sin coincidencias')
  })
})

// One call per exported component that takes `lang`, drawn in Spanish.
const org = { slug: 'acme', name: 'Acme', role: 'owner' } as const
const BAR_OPTS = {
  lang: 'es' as const,
  product: 'sitespring' as const,
  productLabel: 'SiteSpring',
  org: {
    current: org,
    orgs: [org, { slug: 'globex', name: 'Globex', role: 'viewer' as const }],
    path: '/o/acme/runs',
    peopleHref: '/o/acme/people',
  },
  products: {
    items: [
      { name: 'SiteSpring', href: '/', current: true },
      { name: 'DataSpring', href: '/d' },
    ],
    accountHref: '/o/acme',
  },
  userMenu: {
    name: 'Ana Example',
    email: 'ana@example.com',
    accountHref: '/account',
    agentsHref: '/agents',
    languages: { da: '?lang=da', en: '?lang=en', es: '?lang=es' },
    signOut: { action: '/out', fields: { csrf: 'x' } },
  },
  tasks: { count: 3, href: '/tasks' },
  help: { lang: 'es' as const, product: 'SiteSpring', org: 'Acme' },
}
const NOW = new Date(Date.UTC(2026, 11, 10, 12, 0))
const CALLS: Record<string, () => Html | string> = {
  bar: () => bar(BAR_OPTS),
  'bar without org': () =>
    bar({
      lang: 'es',
      productLabel: 'Forspring',
      userMenu: { ...BAR_OPTS.userMenu, languages: { es: '?lang=es' } },
      products: { items: [], accountHref: '/a' },
    } as never),
  shell: () => shell({ ...BAR_OPTS, title: 'Inicio', body: 'Hola' } as never),
  orgList: () =>
    orgList({
      lang: 'es',
      links: [
        { name: 'Acme', role: 'admin', href: '/o/acme' },
        { name: 'Globex', role: 'member', href: '/o/globex' },
      ],
    } as never),
  'button progress': () =>
    [
      button({ label: 'Publicar', progress: { lang: 'es' } }),
      button({ label: 'Publicar', progress: { lang: 'es', state: 'done' } }),
    ]
      .map(String)
      .join(''),
  'field required': () => field({ name: 'n', label: 'Nombre', lang: 'es', required: true }),
  'field optional': () => field({ name: 'n', label: 'Nombre', lang: 'es', optional: true }),
  errorRef: () => errorRef({ lang: 'es', ref: '4bf92f35' }),
  notice: () =>
    (['info', 'success', 'warning', 'error'] as const)
      .map((tone) =>
        String(
          notice({
            tone,
            text: 'Texto',
            lang: 'es',
            ref: tone === 'error' ? '4bf92f35' : undefined,
          }),
        ),
      )
      .join(''),
  errorSummary: () =>
    errorSummary({ lang: 'es', errors: [{ field: 'n', message: 'Escribe un nombre.' }] }),
  errorState: () =>
    errorState({
      lang: 'es',
      text: 'No pudimos guardar tus cambios.',
      trace: '4bf92f3577b34da6a3ce929d0e0e4736',
      retry: { href: '/r', safe: true },
    }),
  multiCombobox: () =>
    multiCombobox({
      lang: 'es',
      name: 'tags',
      label: 'Etiquetas',
      required: true,
      max: 1,
      selected: ['a'],
      options: [
        { value: 'a', label: 'Rojo' },
        { value: 'b', label: 'Azul' },
      ],
    }),
  state: () => state({ kind: 'failed', title: 'No se pudo', ref: '4bf92f35', lang: 'es' }),
  taskRow: () => {
    const r = taskRow({
      lang: 'es',
      id: 't-1',
      title: 'Nuevo color',
      source: 'AppSpring',
      by: 'Pedido por Ana',
      detailHref: '/d',
      high: true,
      approve: { action: '/go' },
      reject: { action: '/no' },
    })
    return String(r.name) + String(r.meta) + String(r.action)
  },
  revisions: () =>
    revisions({
      lang: 'es',
      id: 'v',
      items: [
        { title: 'Versión 12', current: true },
        { title: 'Versión 11', restore: { action: '/r' } },
      ],
    } as never),
  chipFilter: () =>
    chipFilter({
      lang: 'es',
      label: 'Tipo',
      items: [{ label: 'Todos', href: '?', count: 1248, current: true }],
    } as never),
  pagination: () =>
    pagination({ lang: 'es', from: 1, to: 6, total: 1248, nextHref: '?page=2' } as never),
  table: () =>
    table({
      label: 'Páginas',
      columns: [
        { label: 'Nombre', sort: { href: '?s=n', dir: 'asc' } },
        { label: 'Total', num: true },
      ],
      rows: [
        ['A', '1'],
        ['B', '2'],
      ],
      controls: {
        lang: 'es',
        search: {},
        filters: [{ label: 'Todos', href: '?', count: 2, current: true }],
        paging: { from: 1, to: 2, total: 1248, nextHref: '?page=2' },
      },
    } as never),
  'table selectable': () =>
    table({
      label: 'Páginas',
      columns: [{ label: 'Nombre' }],
      rows: [['Holm Snedkeri'], ['Acme']],
      selectable: {
        lang: 'es',
        name: 'ids',
        ids: ['1', '2'],
        labels: ['Holm Snedkeri', 'Acme'],
        form: { action: '/x' },
        actions: button({ label: 'Borrar', type: 'submit' } as never),
        selected: ['1'],
      },
    } as never),
  confirmDestructive: () =>
    [
      confirmDestructive({
        lang: 'es',
        id: 'd',
        title: '¿Eliminar?',
        losses: ['181 páginas', '4 formularios', '62 redirecciones'],
        irreversible: true,
        confirmName: 'acme.example',
        action: '/del',
        confirmLabel: 'Eliminar',
      } as never),
      confirmDestructive({
        lang: 'es',
        id: 'd2',
        title: '¿Eliminar?',
        losses: ['a', 'b', 'c', 'd', 'e'],
        action: '/del',
        confirmLabel: 'Eliminar',
      } as never),
    ]
      .map(String)
      .join(''),
  help: () =>
    help({
      lang: 'es',
      product: 'SiteSpring',
      org: 'Acme',
      appVersion: '1.0.0',
      signInHref: '/in',
    }),
  toast: () =>
    (['success', 'warning', 'danger', 'info'] as const)
      .map((tone) =>
        String(
          toast({ lang: 'es', tone, text: 'Hecho.', dismissHref: '/', id: `t-${tone}` } as never),
        ),
      )
      .join('') +
    String(
      toast({
        lang: 'es',
        text: 'Hecho.',
        dismissHref: '/',
        undo: { action: '/u' },
        id: 't-u',
      } as never),
    ),
  toastRegion: () => toastRegion({ lang: 'es', toasts: '' }),
  approval: () =>
    approval({
      lang: 'es',
      id: 'a',
      agent: 'Spring',
      onBehalfOf: 'Ana (Finanzas)',
      title: 'Spring quiere enviar 14 recordatorios',
      expires: NOW,
      why: {
        text: 'Hay facturas vencidas.',
        links: [
          { label: 'la regla A', href: '/a' },
          { label: 'la regla B', href: '/b' },
        ],
      },
      changes: {
        items: [
          ['A', '1'],
          ['B', '2'],
        ],
        total: 14,
        moreHref: '/all',
      },
      effects: [{ text: 'Envía 14 correos' }],
      approve: { action: '/ok' },
      edit: { href: '/edit' },
      reject: { action: '/no' },
      draftHref: '/draft',
    } as never),
  'approval decided': () =>
    (['approved', 'rejected', 'expired'] as const)
      .map((status) =>
        String(
          approval({
            lang: 'es',
            id: `a-${status}`,
            agent: 'Spring',
            title: 'T',
            changes: { items: [] },
            approve: { action: '/ok' },
            outcome: { status, by: 'Ana', at: NOW },
          } as never),
        ),
      )
      .join(''),
  diff: () =>
    diff({
      lang: 'es',
      fields: [
        { label: 'Nombre', before: 'A' },
        { label: 'Plan', after: 'B' },
      ],
      lines: [
        { kind: 'same', text: 'x' },
        { kind: 'added', text: 'y' },
        { kind: 'removed', text: 'z' },
      ],
    } as never),
  explain: () =>
    explain({
      lang: 'es',
      agent: 'Spring',
      steps: [{ text: 'Leyó la factura', used: { label: 'Factura 1', href: '/f' }, at: NOW }],
      follows: [
        { label: 'A', href: '/a' },
        { label: 'B', href: '/b' },
        { label: 'C', href: '/c' },
      ],
    } as never),
  holdToConfirm: () =>
    holdToConfirm({
      lang: 'es',
      id: 'h',
      label: 'Eliminar el sitio',
      dialog: 'd',
      href: '/c',
      action: '/del',
    } as never),
  cutoff: () =>
    [
      cutoff({ lang: 'es', at: new Date(NOW.getTime() + 80 * 60000), now: NOW }),
      cutoff({ lang: 'es', at: new Date(NOW.getTime() - 60000), now: NOW }),
      cutoff({ lang: 'es', at: new Date(NOW.getTime() + 30000), now: NOW }),
    ]
      .map(String)
      .join(''),
  timeLeft: () =>
    [
      timeLeft(0, 'es'),
      timeLeft(20 * 60000, 'es'),
      timeLeft(80 * 60000, 'es'),
      timeLeft((2 * 1440 + 3 * 60) * 60000, 'es'),
    ].join(' | '),
  chooseOrgPage: () =>
    String(
      chooseOrgPage({
        lang: 'es',
        orgs: [
          { ...org, href: '/o/acme', lastUsed: NOW },
          { slug: 'g', name: 'Globex', role: 'member', href: '/o/g' },
        ],
        product: 'DataSpring',
        lastHere: 'acme',
      } as never).body,
    ),
  orgPicker: () =>
    orgPicker({
      lang: 'es',
      links: [{ name: 'Acme', role: 'owner', href: '/o/acme' }],
      connecting: { kind: 'Slack', name: 'Acme' },
    } as never),
  'orgPicker empty': () => orgPicker({ lang: 'es', links: [] } as never),
  noOrgPage: () =>
    [
      noOrgPage({
        lang: 'es',
        email: 'ana@example.com',
        product: 'DataSpring',
        accountHref: '/a',
        ask: [{ email: 'boss@example.com' }],
      } as never),
      noOrgPage({ lang: 'es', accountHref: '/a' } as never),
    ]
      .map((p) => String(p.body))
      .join(''),
  accountUnavailablePage: () =>
    String(accountUnavailablePage({ lang: 'es', ref: '4bf92f35', command: 'x auth login' }).body),
  signInFailedPage: () =>
    [
      signInFailedPage({ lang: 'es', reason: 'expired', retryHref: '/s' }),
      signInFailedPage({ lang: 'es', reason: 'unknown-thing', retryHref: '/s', ref: '4bf92f35' }),
    ]
      .map((p) => String(p.body))
      .join(''),
  connectPanel: () =>
    connectPanel({
      lang: 'es',
      product: 'sitespring',
      org: { slug: 'acme', name: 'Acme' },
      mcpUrl: 'https://example.com/mcp',
      keysHref: '/keys',
      createKey: { action: '/k' },
    } as never),
}

describe('every component that takes lang draws Spanish', () => {
  for (const [name, draw] of Object.entries(CALLS)) {
    test(name, () => {
      const out = String(draw())
      expect(out.length, name).toBeGreaterThan(0)
      clean(out, name)
    })
  }

  for (const reason of REFUSAL_REASONS) {
    test(`refusedPage: ${reason}`, () => {
      const p = refusedPage({
        lang: 'es',
        reason,
        org: 'Acme',
        roleNeeded: 'admin',
        credentialOrg: 'Globex',
        people: [{ name: 'Ana', email: 'ana@example.com' }],
        orgs: [{ ...org, href: '/o/acme' }],
        billingHref: '/b',
        signInHref: '/s',
        command: 'x auth login',
        ref: '4bf92f35',
      } as never)
      expect(p.title).toBe(REFUSALS[reason].es.title)
      clean(String(p.body), `refusedPage ${reason}`)
    })
  }
})

describe('the places where the code chooses a form', () => {
  test('the Spanish words come out as written', () => {
    const b = String(bar(BAR_OPTS))
    expect(b).toContain('propietario en Acme')
    expect(b).toContain('Español')
    expect(b).toContain('Cerrar sesión en Forspring')
    expect(
      String(
        table({
          label: 'T',
          columns: [{ label: 'N', sort: { href: '?s=n', dir: 'desc' } }],
          rows: [['a']],
          controls: { lang: 'es', paging: { from: 1, to: 1, total: 1248 } },
        } as never),
      ),
    ).toContain('ordenado por N, descendente')
    expect(String(pagination({ lang: 'es', from: 1, to: 6, total: 1248 } as never))).toContain(
      '1–6 de 1,248',
    )
    expect(
      String(cutoff({ lang: 'es', at: new Date(NOW.getTime() + 80 * 60000), now: NOW })),
    ).toContain('Vence en 1 h 20 min')
    expect(timeLeft(0, 'es')).toBe('menos de 1 min')
    expect(String(notice({ tone: 'warning', text: 'x', lang: 'es' }))).toContain('Advertencia')
    expect(String(shell({ ...BAR_OPTS, title: 'Inicio', body: 'Hola' } as never))).toContain(
      'Saltar al contenido',
    )
  })

  test('the user menu links only the languages the page has', () => {
    const out = String(
      bar({
        ...BAR_OPTS,
        userMenu: { ...BAR_OPTS.userMenu, languages: { da: '?lang=da', es: '?lang=es' } },
      }),
    )
    expect(out).toContain('hreflang="es"')
    expect(out).toContain('hreflang="da"')
    expect(out).not.toContain('hreflang="en"')
  })

  test('the approval joins its rules with "y"', () => {
    const out = String(CALLS.approval?.())
    expect(out).toMatch(/la regla A<\/a> y <a/)
  })

  test('the connect panel marks Claude\'s English labels lang="en" on a Spanish page', () => {
    expect(String(CALLS.connectPanel?.())).toContain('<i lang="en" data-third-party-words>')
  })

  test('a help panel in Spanish draws its error notices in Spanish too (notice() is given es)', () => {
    const out = String(help({ lang: 'es', product: 'SiteSpring' }))
    expect(out).toContain('No pudimos enviar tu mensaje')
    expect(out).toContain('No pudimos cargar tus casos')
    expect(out).not.toContain('Fejl')
  })
})
