// The sign-in block the promo sites share (cos-approved, 2 Dec): a static "Log ind" link that, once the page has
// loaded, asks its own product's app whether this browser is signed in and, only on a clear yes, becomes "Gå til <Product>".
import { describe, expect, test } from 'vitest'
import { SIGN_IN_AWARE_SCRIPT, signInAware, signInButton } from '../src/suite.ts'

const base = {
  product: 'sitespring',
  lang: 'da',
  signInHref: 'https://app.sitespring.app/sign-in',
  sessionUrl: 'https://app.sitespring.app/.well-known/forspring-session',
} as const

describe('signInButton: static HTML, no script', () => {
  test('a plain link that says Log ind / Sign in, with the session address and the signed-in label as data', () => {
    expect(signInButton(base)).toBe(
      '<a class="sign-in" href="https://app.sitespring.app/sign-in" data-session="https://app.sitespring.app/.well-known/forspring-session" data-signed-in-label="Gå til SiteSpring">Log ind</a>',
    )
    expect(signInButton({ ...base, lang: 'en' })).toBe(
      '<a class="sign-in" href="https://app.sitespring.app/sign-in" data-session="https://app.sitespring.app/.well-known/forspring-session" data-signed-in-label="Go to SiteSpring">Sign in</a>',
    )
    expect(signInButton({ ...base, product: 'dataspring', lang: 'en' })).toContain(
      'data-signed-in-label="Go to DataSpring"',
    )
    expect(signInButton({ ...base, product: 'forspring', lang: 'da' })).toContain(
      'data-signed-in-label="Din konto">Log ind',
    )
    expect(signInButton({ ...base, product: 'forspring', lang: 'en' })).toContain(
      'data-signed-in-label="Your account">Sign in',
    )
  })
  test('it holds no script and escapes every value', () => {
    const evil = `"><script>alert(1)</script>&'`
    const out = signInButton({ ...base, signInHref: evil, sessionUrl: evil })
    expect(out).not.toContain('<script')
    expect(out).not.toMatch(/href="[^"]*"[^>]*"><script/)
    expect(out).toContain('&lt;script&gt;')
    expect(out).toContain('&quot;')
    expect(signInButton(base)).not.toContain('<script')
  })
})

describe('signInAware: the script', () => {
  test("a tag, with the page's nonce when it has one (sanitised); the script as text for a file", () => {
    expect(signInAware()).toBe(`<script>${SIGN_IN_AWARE_SCRIPT}</script>`)
    expect(signInAware('abc+/=_-123')).toBe(
      `<script nonce="abc+/=_-123">${SIGN_IN_AWARE_SCRIPT}</script>`,
    )
    expect(signInAware('x"><b>')).toContain('nonce="xb"')
    expect(() => new Function(SIGN_IN_AWARE_SCRIPT)).not.toThrow()
  })

  const SESSION = 'https://app.sitespring.app/.well-known/forspring-session'
  type Answer = { ok?: boolean; json?: () => Promise<unknown>; reject?: boolean; hang?: boolean }
  /** Runs the script against one link and a fake fetch; returns the link afterwards and what the fetch saw. */
  const run = async (answer: Answer, o: { session?: string } = {}) => {
    const link = {
      attrs: {
        href: 'https://app.sitespring.app/sign-in',
        'data-session': o.session ?? SESSION,
        'data-signed-in-label': 'Gå til SiteSpring',
      } as Record<string, string>,
      textContent: 'Log ind',
      getAttribute(a: string) {
        return this.attrs[a] ?? null
      },
      setAttribute(a: string, v: string) {
        this.attrs[a] = v
      },
    }
    const seen: {
      url?: string
      init?: {
        credentials?: string
        signal?: { aborted: boolean; addEventListener: (e: string, f: () => void) => void }
      }
    } = {}
    let timer: { fn: () => void; ms: number } | undefined
    const fetchFake = (url: string, init: NonNullable<typeof seen.init>) => {
      seen.url = url
      seen.init = init
      if (answer.reject) return Promise.reject(new Error('blocked'))
      if (answer.hang)
        return new Promise((_, reject) =>
          init.signal!.addEventListener('abort', () => reject(new Error('aborted'))),
        )
      return Promise.resolve({
        ok: answer.ok ?? true,
        json: answer.json ?? (() => Promise.resolve({})),
      })
    }
    class AC {
      signal = {
        aborted: false,
        listeners: [] as (() => void)[],
        addEventListener(_e: string, f: () => void) {
          this.listeners.push(f)
        },
      }
      abort() {
        this.signal.aborted = true
        this.signal.listeners.forEach((f) => f())
      }
    }
    new Function(
      'document',
      'fetch',
      'AbortController',
      'setTimeout',
      'clearTimeout',
      'URL',
      SIGN_IN_AWARE_SCRIPT,
    )(
      { querySelectorAll: () => [link] },
      fetchFake,
      AC,
      (fn: () => void, ms: number) => ((timer = { fn, ms }), 1),
      () => undefined,
      URL,
    )
    if (answer.hang) timer!.fn()
    for (let i = 0; i < 10; i++) await Promise.resolve()
    return { link, seen, timer }
  }
  const yes = (href: string, extra: object = {}) => ({
    json: () => Promise.resolve({ signed_in: true, href, ...extra }),
  })
  const unchanged = (r: Awaited<ReturnType<typeof run>>) => {
    expect(r.link.textContent).toBe('Log ind')
    expect(r.link.attrs.href).toBe('https://app.sitespring.app/sign-in')
  }

  test('signed in, with a same-origin https href: the label and the link change', async () => {
    const r = await run(yes('https://app.sitespring.app/'))
    expect(r.link.textContent).toBe('Gå til SiteSpring')
    expect(r.link.attrs.href).toBe('https://app.sitespring.app/')
  })
  test("it asks with credentials 'include', for the session address, with a 2 second timeout that aborts", async () => {
    const r = await run(yes('https://app.sitespring.app/'))
    expect(r.seen.url).toBe(SESSION)
    expect(r.seen.init?.credentials).toBe('include')
    expect(r.timer?.ms).toBe(2000)
    const hung = await run({ hang: true })
    expect(hung.seen.init?.signal?.aborted).toBe(true)
    unchanged(hung)
  })
  test.each([
    [
      'signed_in false',
      { json: () => Promise.resolve({ signed_in: false, href: 'https://app.sitespring.app/' }) },
    ],
    [
      'signed_in the string true',
      { json: () => Promise.resolve({ signed_in: 'true', href: 'https://app.sitespring.app/' }) },
    ],
    [
      'signed_in 1',
      { json: () => Promise.resolve({ signed_in: 1, href: 'https://app.sitespring.app/' }) },
    ],
    [
      'a 500 that says yes',
      {
        ok: false,
        json: () => Promise.resolve({ signed_in: true, href: 'https://app.sitespring.app/' }),
      },
    ],
    ['invalid JSON', { json: () => Promise.reject(new SyntaxError('bad')) }],
    ['null', { json: () => Promise.resolve(null) }],
    ['no href', { json: () => Promise.resolve({ signed_in: true }) }],
    ['a cross-origin href', yes('https://evil.example/')],
    ['another subdomain of the same site', yes('https://customer.sites.sitespring.app/')],
    ['an http href', yes('http://app.sitespring.app/')],
    ['a javascript: href', yes('javascript:alert(1)')],
    ['a relative href', yes('/console')],
    ['a request that is blocked', { reject: true }],
  ] as [string, Answer][])('%s: nothing changes', async (_n, answer) => {
    unchanged(await run(answer))
  })
  test('the label is set as text, never as HTML; nothing else in the answer is read', async () => {
    const r = await run(
      yes('https://app.sitespring.app/', { label: '<b>x</b>', email: 'a@b.c', text: 'Hacked' }),
    )
    expect(r.link.textContent).toBe('Gå til SiteSpring')
    expect(Object.keys(r.link.attrs).sort()).toEqual([
      'data-session',
      'data-signed-in-label',
      'href',
    ])
  })
  test('a session address that is not an https URL is not asked', async () => {
    for (const session of [
      '/relative',
      'http://app.sitespring.app/.well-known/forspring-session',
    ]) {
      const r = await run(yes('https://app.sitespring.app/'), { session })
      expect(r.seen.url, session).toBeUndefined()
      unchanged(r)
    }
  })
})
