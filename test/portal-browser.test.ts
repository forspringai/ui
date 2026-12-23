// A portal for people from outside, on a phone (D-293): the small bar and the four pages for signing in by mail, with a short
// name, a long one and one long word, at 320 and 390 px. The portal's name is always there and whole, nothing lies over
// anything, a finger hits every control, the keyboard goes through the page in the order a person reads it, and the focus ring
// is drawn on every side. ui-audit finds nothing on any of the pages. The pages are demo/portal.ts's own, drawn with other
// names by the test server (/portal/...), so they cannot drift. Runs in Chromium. Invented names.
import type { Page } from 'playwright'
import { describe, expect, test } from 'vitest'
import { PORTAL_NAMES, PORTAL_STEPS, type PortalNames } from '../demo/portal.ts'
import { audit } from '../src/audit/audit.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

const LONG = 'Partnerportal for forhandlere og værksteder i'
const WORD = 'Samarbejdspartnerportalløsning'
const NAMES: Record<string, PortalNames> = {
  short: PORTAL_NAMES,
  long: {
    name: LONG,
    organisation: 'Globex Handel og Service Nordvestjylland A/S',
    person: 'Anne-Katrine Margrethe Hexample-Rexampelsen',
    email: 'anne-katrine.margrethe.hexample@globex-handel-og-service.example',
    contact: 'partnerservice.nordvestjylland@globex-handel-og-service.example',
  },
  word: {
    name: WORD,
    organisation: 'Erhvervsejendomsadministration',
    person: 'Hexamplerexampelkexamplesen',
    email: 'samarbejdspartnerportalansvarlig@globex.example',
  },
}
const PAGES = ['portal', ...PORTAL_STEPS] as const
type Name = (typeof PAGES)[number]

const url = (page: Name, names = 'short', lang = 'da') =>
  `${base}/portal/${page}.${lang}.html?names=${encodeURIComponent(JSON.stringify(NAMES[names]))}`

async function open(at: string, width: number, run: (p: Page) => Promise<void>): Promise<void> {
  const p = await browser.newPage({ viewport: { width, height: 800 } })
  try {
    await p.goto(at)
    await p.evaluate(() => document.fonts.ready)
    await run(p)
  } finally {
    await p.close()
  }
}

test('the names are the lengths the rule speaks of', () => {
  expect([LONG.length, WORD.length]).toEqual([45, 30])
})

/** How an element's words are drawn: their text, their lines, and whether every line is inside the window and every box that clips. */
const words = (p: Page, selector: string) =>
  p.evaluate((s) => {
    const el = document.querySelector<HTMLElement>(s)!
    const range = document.createRange()
    range.selectNodeContents(el)
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    let whole = rects.length > 0 && getComputedStyle(el).textOverflow !== 'ellipsis'
    for (let b: Element | null = el; b; b = b.parentElement) {
      const c = getComputedStyle(b)
      if (c.visibility !== 'visible' || c.display === 'none' || c.opacity !== '1') whole = false
      if (c.overflowX === 'visible' && c.overflowY === 'visible') continue
      const box = b.getBoundingClientRect()
      for (const r of rects)
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1)
          whole = false
    }
    return {
      text: el.innerText.replace(/\s+/g, ' ').trim(),
      whole: whole && rects.every((r) => r.left >= 0 && r.right <= innerWidth),
      lines: new Set(rects.map((r) => Math.round(r.top))).size,
      scrolls: document.documentElement.scrollWidth > innerWidth,
    }
  }, selector)

describe('the name of the portal is always there, and whole', () => {
  for (const width of [320, 390, 1440])
    for (const [key, n] of Object.entries(NAMES)) {
      test(
        `the bar, ${key}, ${width} px`,
        () =>
          open(url('portal', key), width, async (p) => {
            const name = await words(p, '.bar .brand .word')
            expect(name).toEqual({
              text: n.name,
              whole: true,
              lines: expect.any(Number),
              scrolls: false,
            })
            // two lines for a long name, and one word is not broken where it has room
            const most = key === 'long' && width < 560 ? 2 : 1
            expect(name.lines).toBeLessThanOrEqual(most)
            expect(await words(p, '.bar .who')).toMatchObject({ whole: true })
            expect(await words(p, '.bar form button')).toMatchObject({ text: 'Log ud', lines: 1 })
            const boxes = await p.evaluate(() =>
              ['.brand', '.who', '.bar form button'].map((s) => {
                const r = document.querySelector(s)!.getBoundingClientRect()
                return { s, l: r.left, r: r.right, t: r.top, b: r.bottom }
              }),
            )
            for (const [i, a] of boxes.entries())
              for (const b of boxes.slice(i + 1)) {
                const over =
                  Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 &&
                  Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5
                expect(over, `${a.s} over ${b.s}`).toBe(false)
              }
          }),
        60_000,
      )

      test(`the pages for signing in, ${key}, ${width} px`, async () => {
        for (const page of PORTAL_STEPS)
          await open(url(page, key), width, async (p) => {
            expect(await words(p, 'h1'), page).toMatchObject({
              text: n.name,
              whole: true,
              scrolls: false,
            })
            expect(await words(p, 'h1 + p'), page).toMatchObject({
              text: n.organisation,
              whole: true,
            })
          })
      }, 60_000)
    }
})

/** What Tab reaches, in order, by the words a person sees (a field by its label). */
async function tabOrder(p: Page): Promise<string[]> {
  const out: string[] = []
  for (let i = 0; i < 30; i++) {
    await p.keyboard.press('Tab')
    const at = await p.evaluate(() => {
      const e = document.activeElement as HTMLElement | null
      if (!e || e === document.body) return ''
      const label = (e as HTMLInputElement).labels?.[0]
      return (label ?? e).innerText.replace(/\s+/g, ' ').trim()
    })
    if (!at) break
    out.push(at)
  }
  return out
}

describe('the keyboard goes through the page as it reads', () => {
  test('the bar: the name, the pages, sign out; on a phone the pages come after, under "Menu"', async () => {
    await open(url('portal'), 1440, async (p) => {
      expect((await tabOrder(p)).slice(0, 6)).toEqual([
        'Spring til indhold',
        'Partnerportal',
        'Overblik',
        'Ordrer',
        'Fakturaer',
        'Log ud',
      ])
    })
    await open(url('portal'), 390, async (p) => {
      expect((await tabOrder(p)).slice(0, 4)).toEqual([
        'Spring til indhold',
        'Partnerportal',
        'Log ud',
        'Menu Overblik',
      ])
    })
  }, 60_000)

  test('the pages for signing in: the field, its button, then the other ways on', async () => {
    const order = async (page: Name) => {
      let out: string[] = []
      await open(url(page), 390, async (p) => {
        out = (await tabOrder(p)).slice(1)
      })
      return out
    }
    expect(await order('portal-ask')).toEqual([
      'E-mailadresse',
      'Send mig en mail',
      'partner@acme.example',
    ])
    expect(await order('portal-sent')).toEqual([
      'Koden fra mailen',
      'Log ind',
      'Bed om en ny mail',
      'partner@acme.example',
    ])
    expect(await order('portal-link')).toEqual(['Log ind'])
    expect(await order('portal-refused')).toEqual(['Bed om en ny mail', 'partner@acme.example'])
  }, 60_000)
})

test('after an error the focus is in the field that has it; on a first visit it is nowhere', async () => {
  for (const [page, at] of [
    ['portal-ask', 'BODY'],
    ['portal-ask-again', 'email'],
    ['portal-sent', 'BODY'],
    ['portal-wrong-code', 'code'],
  ] as const)
    await open(url(page), 390, async (p) => {
      const focus = await p.evaluate(() => {
        const e = document.activeElement!
        return e.getAttribute('name') ?? e.tagName
      })
      expect(focus, page).toBe(at)
    })
}, 60_000)

test(
  'a code pasted with a space goes in whole, and the browser does not stop it',
  () =>
    open(url('portal-sent'), 390, async (p) => {
      await p.locator('input[name=code]').focus()
      await p.evaluate(() => document.execCommand('insertText', false, '123 456'))
      const f = p.locator('input[name=code]')
      expect(await f.inputValue()).toBe('123 456')
      expect(await f.evaluate((e: HTMLInputElement) => e.checkValidity())).toBe(true)
    }),
  60_000,
)

const CONTROLS =
  'main a, main button, main summary, main input:not([type=hidden]), .bar a, .bar button'

test('a finger hits every control: 44 px from top to bottom, and from side to side where the words are that wide', async () => {
  const short: string[] = []
  for (const names of Object.keys(NAMES))
    for (const page of PAGES)
      await open(url(page, names), 390, async (p) => {
        const found = await p.evaluate((controls) => {
          const out: string[] = []
          for (const e of document.querySelectorAll<HTMLElement>(controls)) {
            if (!e.checkVisibility()) continue
            e.scrollIntoView({ block: 'center' })
            const r = e.getBoundingClientRect()
            const [x, y] = [r.left + r.width / 2, r.top + r.height / 2]
            const hit = (dx: number, dy: number) => {
              const at = document.elementFromPoint(x + dx, y + dy)
              return e.contains(at)
            }
            const side = Math.min(21, r.width / 2 - 1)
            for (const [dx, dy] of [
              [0, -21],
              [0, 21],
              [-side, 0],
              [side, 0],
            ] as const)
              if (!hit(dx, dy)) out.push(`${e.innerText || e.getAttribute('name')} at ${dx},${dy}`)
          }
          return out
        }, CONTROLS)
        short.push(...found.map((f) => `${page} ${names}: ${f}`))
      })
  // the links of the demo's own list inside the portal are the page's text, not the kit's controls
  expect(
    short.filter(
      (s) =>
        !/^portal (short|long|word): (Skriv|Adressen|Koden|Linket|Afvist|Logget ud|Log ind igen)/.test(
          s,
        ),
    ),
  ).toEqual([])
}, 120_000)

/** The largest difference of one colour channel between two pictures of one size. */
const farthest = (p: Page, a: string, b: string) =>
  p.evaluate(
    async ([x, y]) => {
      const pixels = async (png: string) => {
        const img = new Image()
        img.src = `data:image/png;base64,${png}`
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, c.width, c.height).data
      }
      const [m, n] = [await pixels(x!), await pixels(y!)]
      let most = 0
      for (let i = 0; i < m.length; i++) most = Math.max(most, Math.abs(m[i]! - n[i]!))
      return most
    },
    [a, b],
  )

test('the focus ring is drawn on all four sides of every control, in the bar and on the pages', async () => {
  for (const [page, names, width] of [
    ['portal', 'short', 390],
    ['portal', 'word', 320],
    ['portal', 'short', 1440],
    ['portal-ask', 'word', 320],
    ['portal-sent', 'short', 390],
    ['portal-link', 'short', 390],
  ] as const)
    await open(url(page, names), width, async (p) => {
      const count = await p.evaluate(
        (c) =>
          [...document.querySelectorAll<HTMLElement>(c)].filter((e) => e.checkVisibility()).length,
        '.bar a, .bar button, .bar-portal + * summary, .mail-sign-in :is(a, button, input:not([type=hidden]))',
      )
      expect(count).toBeGreaterThan(0)
      await p.keyboard.press('Tab') // the skip link
      for (let i = 0; i < count; i++) {
        await p.keyboard.press('Tab')
        const at = await p.evaluate(() => {
          const e = document.activeElement as HTMLElement
          const r = e.getBoundingClientRect()
          return { x: r.x, y: r.y, w: r.width, h: r.height, words: e.innerText || e.id }
        })
        const strips = {
          top: { x: at.x, y: at.y - 5, width: at.w, height: 5 },
          bottom: { x: at.x, y: at.y + at.h, width: at.w, height: 5 },
          left: { x: at.x - 5, y: at.y, width: 5, height: at.h },
          right: { x: at.x + at.w, y: at.y, width: 5, height: at.h },
        }
        const shoot = async () => {
          const out: Record<string, string> = {}
          for (const [k, clip] of Object.entries(strips))
            out[k] = (await p.screenshot({ clip })).toString('base64')
          return out
        }
        const focused = await shoot()
        const style = await p.addStyleTag({
          content: ':focus-visible { outline: none !important }',
        })
        const rest = await shoot()
        await style.evaluate((s) => (s as HTMLElement).remove())
        for (const side of Object.keys(strips))
          expect(
            await farthest(p, focused[side]!, rest[side]!),
            `${page} ${names} ${width}: ${at.words}, ${side}`,
          ).toBeGreaterThan(60)
      }
    })
}, 120_000)

describe('ui-audit finds nothing: no error, no warning, nothing for review, and no waiver', () => {
  for (const lang of ['da', 'en'] as const)
    test(`every page, 320, 390 and 1440 px, light and dark (${lang})`, async () => {
      const r = await audit(
        options(
          PAGES.map((p) => `${base}/dist/demo/pages/${p}.${lang}.html`),
          { product: 'appspring', widths: [320, 390, 1440] },
        ),
        browser,
      )
      expect(r.pages).toHaveLength(PAGES.length * 6)
      expect(all(r)).toEqual([])
      expect(r.ok).toBe(true)
    }, 300_000)

  test('every page with a long name and with one long word, 320 px, light and dark', async () => {
    const r = await audit(
      options(
        ['long', 'word'].flatMap((n) => PAGES.map((p) => url(p, n))),
        { product: 'appspring', widths: [320] },
      ),
      browser,
    )
    expect(all(r)).toEqual([])
  }, 300_000)
})
