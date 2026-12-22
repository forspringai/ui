// The audit's rules on the bar and its panels: the gap under it, its words, the help panel, the suite row, the skip link.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import { type BasicsFinding, oneCurrent } from '../src/audit/basics-measures.ts'
import type { AuditOptions, AuditResult } from '../src/audit/types.ts'
import { helpConfigOf } from '../src/react.ts'
import { all, base, browser, options, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

// D-121 (cos order, 3 Dec): about 48 px of empty page under the app bar before the app starts (AppSpring: 24 shell padding + 24 flow margin, the
// first ink inside a region iframe). ui-audit reads the band from the bar's bottom to the first ink, in the page and in its frames.
describe('bar-gap (D-121)', () => {
  const run = async (name: string, width: number) => {
    const r = await audit(
      options([`${base}/test/fixtures/${name}.html`], { widths: [width], themes: ['light'] }),
      browser,
    )
    return all(r).filter((f) => f.rule === 'bar-gap')
  }
  test.each([1280, 380])(
    "at %i px: 48 px (24 + 24, ink in an iframe) is reported with its chain; 24 px, a title at 24, a 48 px tinted band, a page with no bar, a page whose --page-top-gap is 40 with a 40 band and a narrow card page at 72 are not; ui's old main at 44 is",
    async (w) => {
      const red = await run('bar-gap-48', w)
      expect(red).toHaveLength(1)
      expect(red[0]!.severity).toBe('error')
      expect(red[0]!.value).toContain(
        '48 px of empty page under the app bar before the first content (allowed: --page-top-gap = 24)',
      )
      expect(red[0]!.value).toContain('iframe#frame')
      expect(red[0]!.value).toContain('div.sp padding-top 24px')
      expect(red[0]!.value).toContain('div#region margin-top 24px')
      const old = await run('bar-gap-44', w)
      expect(old.map((f) => f.value.slice(0, 20))).toEqual(['44 px of empty page '])
      expect(old[0]!.value).toContain('main padding-top 44px')
      const fixedToast = await run('bar-gap-fixed', w)
      expect(fixedToast.map((f) => f.value.slice(0, 20))).toEqual(['48 px of empty page '])
      for (const name of [
        'bar-gap-24',
        'bar-gap-title',
        'bar-gap-tint',
        'bar-gap-none',
        'bar-gap-token',
        'bar-gap-narrow',
      ])
        expect(await run(name, w), name).toEqual([])
    },
    60_000,
  )
  // 0.95.1 (lead-sitespring): the first ink is the smallest top over every ink-bearing element, not five sampled columns. A short breadcrumb line or
  // a short left h2 at the left edge of a 920 px main (centred at 1280) fell between the columns, so the h1 or list further down was taken as the first ink.
  test.each([1280, 380])(
    'at %i px: short crumbs or a short h2 at 24 px in a 920 px main are not reported; short crumbs at 48 px are, naming the crumbs',
    async (w) => {
      for (const name of ['bar-gap-crumbs', 'bar-gap-heading'])
        expect(await run(name, w), name).toEqual([])
      const red = await run('bar-gap-crumbs-48', w)
      expect(red.map((f) => f.value.slice(0, 20))).toEqual(['48 px of empty page '])
      expect(red[0]!.value).toContain('the first content is main#main > nav.crumbs > a')
      expect(red[0]!.value).toContain('main#main padding-top 48px')
    },
    60_000,
  )
  test('the finding is an error with or without --basics-error (D-157: the flag changes nothing)', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/bar-gap-48.html`], {
        widths: [1280],
        themes: ['light'],
        basicsError: true,
      }),
      browser,
    )
    expect(
      all(r)
        .filter((f) => f.rule === 'bar-gap')
        .map((f) => f.severity),
    ).toEqual(['error'])
  }, 60_000)
})

// The label's ink (D-42). Peter found day chips with the words 2 px high that the old line-box measure
// passed. The measure (cap top to baseline, from the DOM) must be what a screenshot shows, and ui's
// fonts must centre it.
// own-org-list (D-59): an org list the page draws itself, outside the package's data-forspring-org-list.
describe('own-org-list', () => {
  test("a hand-drawn list of org links, a select of orgs and radios named org are errors; the package's list and one org's pages are not", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/own-org-list.html`], { widths: [1280], themes: ['light'] }),
      browser,
    )
    const own = all(r).filter((f) => f.rule === 'own-org-list')
    expect(own.map((f) => [f.selector, f.value, f.severity]).sort()).toEqual(
      [
        ['fieldset#radios', '2 organisations as choices, drawn by the page', 'error'],
        ['section#links > ul', '2 organisations as links, drawn by the page', 'error'],
        ['form#sel > select', '2 organisations as a select, drawn by the page', 'error'],
      ].sort(),
    )
  }, 60_000)

  test("the package's org lists pass: the picker in both modes' demo, choose an org", async () => {
    const r = await audit(
      options(
        [
          `${base}/dist/demo/pages/org-picker.en.html`,
          `${base}/dist/demo/pages/choose-org.en.html`,
        ],
        { widths: [1280], themes: ['light'] },
      ),
      browser,
    )
    expect(all(r).filter((f) => f.rule === 'own-org-list')).toEqual([])
  }, 60_000)
})

// D-132 (ticks rsz, olx; t46, the account's phone-width reach-ins). test/fixtures/phone-rows.html is shell()'s own output
// (test/bar.test.ts holds it so): bar({ oneRow }), list(items, { stack }) and a default list() row whose name is a long tag.
describe('phone-width bar and list options (D-132)', () => {
  const at = async <T>(
    file: string,
    width: number,
    fn: () => T,
    theme: 'light' | 'dark' = 'light',
  ): Promise<T> => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme })
    try {
      await page.goto(`${base}/test/fixtures/${file}`)
      await page.evaluate(() => document.fonts.ready)
      return await page.evaluate(fn)
    } finally {
      await page.close()
    }
  }

  // olx: a tag is white-space: nowrap; in a row's name at 380 a long one ran out of .grow and under the action (list-baseline
  // #terms: the tag to x 345, .grow ending at 197, the button at 213-347). Every box inside .grow stays inside it and off the action.
  const rowBoxes = () =>
    [...document.querySelectorAll('ul.list > li')]
      .map((li, n) => {
        const grow = li.querySelector(':scope > .grow')!
        const action = [...li.children].filter((c) => c !== grow).pop()
        const g = grow.getBoundingClientRect()
        const a = action?.getBoundingClientRect()
        const out = [...grow.querySelectorAll('*')].filter((el) => {
          const r = el.getBoundingClientRect()
          if (r.width === 0) return false
          const overAction =
            a !== undefined &&
            r.left < a.right &&
            r.right > a.left &&
            r.top < a.bottom &&
            r.bottom > a.top
          return r.right > g.right + 0.5 || r.left < g.left - 0.5 || overAction
        })
        return `${li.closest('[id]')?.id ?? n}:${n}: ${out.map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} to x ${Math.round(el.getBoundingClientRect().right)} (.grow ends at ${Math.round(g.right)}, action from ${Math.round(a?.left ?? 0)})`).join(', ')}`
      })
      .filter((s) => !s.endsWith(': '))

  test.each([380, 1280])(
    "olx: at %i px no box in a row's name runs out of .grow or under the action (list-baseline and phone-rows)",
    async (width) => {
      expect(await at('list-baseline.html', width, rowBoxes)).toEqual([])
      expect(await at('phone-rows.html', width, rowBoxes)).toEqual([])
    },
    60_000,
  )

  test("olx: at 380 the long tag in a row's name wraps inside .grow; a tag elsewhere stays one line", async () => {
    const r = await at('phone-rows.html', 380, () => {
      const h = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().height)
      return {
        row: h('#orgs .grow .tag'),
        lone: h('#status .tag'),
        nowrap: getComputedStyle(document.querySelector('#status .tag')!).whiteSpace,
      }
    })
    expect(r.lone).toBe(20)
    expect(r.nowrap).toBe('nowrap')
    expect(r.row).toBeGreaterThan(20)
  }, 60_000)

  // rsz 1: the one-row bar. Brand and avatar share a row; the brand keeps its width; nothing runs past the bar. Since D-236 the
  // org switcher has its own row under them on a phone and its name is whole (D-132 cut it with an ellipsis). Without bar-one-row
  // the same bar wraps at 380 (the default is unchanged).
  const barRow = () => {
    const inner = document.querySelector('.bar-inner')!
    const parts = ['.brand', '.org-switcher > summary', '.user-menu > summary'].map(
      (s) => inner.querySelector(s)!,
    )
    const measure = () => {
      const r = parts.map((p) => p.getBoundingClientRect())
      const brand = parts[0] as HTMLElement
      const before = brand.getBoundingClientRect().width
      brand.style.flex = 'none'
      const natural = brand.getBoundingClientRect().width
      brand.style.flex = ''
      const name = inner.querySelector<HTMLElement>('.org-switcher .bar-menu-name')!
      const pad = parseFloat(getComputedStyle(inner).paddingRight)
      return {
        oneRow: r.every((a) => r.every((b) => a.top < b.bottom && b.top < a.bottom)),
        orgBelow: r[1]!.top >= r[0]!.bottom && r[1]!.top >= r[2]!.bottom,
        brandKept: Math.abs(before - natural) < 0.5,
        cut:
          name.scrollWidth > name.clientWidth + 0.5 &&
          getComputedStyle(name).textOverflow === 'ellipsis',
        inside:
          r[2]!.right <= inner.getBoundingClientRect().right - pad + 0.5 &&
          inner.scrollWidth <= inner.clientWidth &&
          document.documentElement.scrollWidth <= window.innerWidth,
      }
    }
    const option = measure()
    document.querySelector('.bar')!.classList.remove('bar-one-row')
    const plain = measure()
    return { option, plain }
  }

  test.each(['light', 'dark'] as const)(
    'rsz, D-236: at 380 px (%s) bar({ oneRow }) keeps brand and avatar on one row, the org switcher on its own row under them with the whole name; the plain bar still wraps',
    async (theme) => {
      const r = await at('phone-rows.html', 380, barRow, theme)
      expect(r.option).toEqual({
        oneRow: false,
        orgBelow: true,
        brandKept: true,
        cut: false,
        inside: true,
      })
      expect(r.plain.oneRow).toBe(false)
    },
    60_000,
  )

  test('rsz: at 1280 px the one-row bar shows the whole org name', async () => {
    const r = await at('phone-rows.html', 1280, barRow)
    expect(r.option).toEqual({
      oneRow: true,
      orgBelow: false,
      brandKept: true,
      cut: false,
      inside: true,
    })
  }, 60_000)

  // D-141 bar-one-row: an app's bar with the wordmark, the product switcher, the help button and the person, and no option set,
  // is one row at 320, 360 and 390 px in both languages; the switcher and the help are 44 px squares there, their words kept as
  // the accessible name; at 1440 the words show. Nothing runs past the window.
  const appBar = () => {
    const inner = document.querySelector('.bar-inner')!
    const parts = [
      '.brand',
      '.product-switcher > summary',
      '.help-trigger',
      '.user-menu > summary',
    ].map((s) => inner.querySelector<HTMLElement>(s)!.getBoundingClientRect())
    const word = (s: string) =>
      inner.querySelector<HTMLElement>(s)!.getBoundingClientRect().width > 1
    return {
      oneRow: parts.every((a) => parts.every((b) => a.top < b.bottom && b.top < a.bottom)),
      order: parts.every((p, i) => i === 0 || p.left >= parts[i - 1]!.right),
      squares: [parts[1]!, parts[2]!].map((r) => [Math.round(r.width), Math.round(r.height)]),
      words: [word('.product-switcher .bar-menu-word'), word('.help-trigger-word')],
      inside:
        parts[3]!.right <= window.innerWidth &&
        document.documentElement.scrollWidth <= window.innerWidth,
    }
  }

  test.each([320, 360, 390].flatMap((w) => (['en', 'da'] as const).map((l) => [w, l] as const)))(
    "bar-one-row: at %i px (%s) the app's bar is one row, products and help icon only",
    async (w, l) => {
      const r = await at(`bar-phone.${l}.html`, w, appBar)
      expect(r).toEqual({
        oneRow: true,
        order: true,
        squares: [
          [44, 44],
          [44, 44],
        ],
        words: [false, false],
        inside: true,
      })
    },
    60_000,
  )

  test('bar-one-row: at 1440 px the product switcher and the help show their words', async () => {
    const r = await at('bar-phone.en.html', 1440, appBar)
    expect(r).toMatchObject({ oneRow: true, words: [true, true], inside: true })
  }, 60_000)

  // D-142 bar-overlap and bar-one-look: always errors (no --basics-error), found from computed boxes and styles only. The red page is a
  // product's own bar (its own classes): a boxed burger over the end of the app name, a boxed org chip, a borderless apps icon. The
  // green pages are the same bar from ui's helpers (a long app name, a ghost burger, a ghost org chip, a bare apps icon, help, the
  // person), which on 0.107.2 drew boxes and ran past the window (proved red against that CSS, see D-142).
  const barFound = (r: AuditResult) =>
    all(r).filter((f) => f.rule === 'bar-overlap' || f.rule === 'bar-one-look')
  const BAR_WIDTHS = [320, 360, 390, 1440]

  test("D-142: a product's own bar with a boxed burger over the app name, a boxed org chip and a borderless apps icon fails both rules as errors at 320, 360, 390 and 1440", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/bar-one-look-red.html`], {
        widths: BAR_WIDTHS,
        themes: ['light'],
      }),
      browser,
    )
    expect(barFound(r).map((f) => `${f.width} ${f.rule} ${f.severity}`)).toEqual(
      BAR_WIDTHS.flatMap((w) => [`${w} bar-overlap error`, `${w} bar-one-look error`]),
    )
    expect(barFound(r)[0]!.value).toMatch(/^"Acme CRM Support" and "\S+" overlap/)
    expect(barFound(r)[1]!.value).toMatch(
      /is borderless where 2 of the bar's 3 controls are bordered$/,
    )
    expect(r.ok).toBe(false)
  }, 60_000)

  test.each(['en', 'da'] as const)(
    "D-142: ui's bar with a long app name, a burger, an org chip, an apps icon, help and the person (%s) has no bar-overlap or bar-one-look finding at 320, 360, 390 and 1440, light and dark",
    async (l) => {
      const r = await audit(
        options([`${base}/test/fixtures/bar-one-look.${l}.html`], {
          widths: BAR_WIDTHS,
          themes: ['light', 'dark'],
          basicsError: true,
        }),
        browser,
      )
      expect(barFound(r).map((f) => `${f.width} ${f.theme} ${f.rule}: ${f.value}`)).toEqual([])
    },
    120_000,
  )

  // D-143 the tasks item: the app's bar with the wordmark, the product switcher, "Mine opgaver" at its widest count (99+), the help button
  // and the person stays one row at 320, 360 and 390 px in both languages, every item a 44 px square, the badge inside the window and
  // clear of the neighbours' boxes by the bar's gap.
  const tasksBar = () => {
    const inner = document.querySelector('.bar-inner')!
    const box = (s: string) => inner.querySelector<HTMLElement>(s)!.getBoundingClientRect()
    const parts = [
      '.brand',
      '.product-switcher > summary',
      '.bar-tasks',
      '.help-trigger',
      '.user-menu > summary',
    ].map(box)
    const b = box('.bar-tasks > .badge')
    const t = parts[2]!
    return {
      oneRow: parts.every((p) => parts.every((q) => p.top < q.bottom && q.top < p.bottom)),
      order: parts.every((p, i) => i === 0 || p.left >= parts[i - 1]!.right),
      squares: parts.slice(1, 4).map((r) => [Math.round(r.width), Math.round(r.height)]),
      badge: inner.querySelector('.bar-tasks > .badge')!.textContent,
      badgeInside:
        b.right <= window.innerWidth &&
        b.top >= 0 &&
        b.left >= parts[1]!.right &&
        b.right <= parts[3]!.left,
      badgeOnCorner:
        b.left + b.width / 2 > t.left + t.width / 2 && b.top + b.height / 2 < t.top + t.height / 2,
      inside:
        parts[4]!.right <= window.innerWidth &&
        document.documentElement.scrollWidth <= window.innerWidth,
    }
  }

  test.each([320, 360, 390].flatMap((w) => (['en', 'da'] as const).map((l) => [w, l] as const)))(
    "D-143: at %i px (%s) the bar with products, tasks (99+), help and the person is one row, 44 px squares, the badge on the icon's corner",
    async (w, l) => {
      const r = await at(`bar-tasks.${l}.html`, w, tasksBar)
      expect(r).toEqual({
        oneRow: true,
        order: true,
        squares: [
          [44, 44],
          [44, 44],
          [44, 44],
        ],
        badge: '99+',
        badgeInside: true,
        badgeOnCorner: true,
        inside: true,
      })
    },
    60_000,
  )

  test('D-143: the tasks item is borderless like every bar item, and the badge takes no tap (the link under it answers)', async () => {
    const r = await at('bar-tasks.da.html', 390, () => {
      const t = document.querySelector<HTMLElement>('.bar-tasks')!
      const b = t.querySelector<HTMLElement>('.badge')!.getBoundingClientRect()
      return {
        border: getComputedStyle(t).borderTopColor,
        name: t.getAttribute('aria-label'),
        hit:
          document
            .elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
            ?.closest('.bar-tasks') === t,
      }
    })
    expect(r).toEqual({ border: 'rgba(0, 0, 0, 0)', name: 'Mine opgaver, 99+', hit: true })
  }, 60_000)

  // The fixture pages pass the audit, basics as errors, with bar-overlap and bar-one-look among them: the list page at a phone, a tablet
  // and a desktop width, light and dark; the bar fixtures at the phone widths.
  test.each([
    ['tasks.da.html', [320, 390, 820, 1440]],
    ['bar-tasks.da.html', BAR_WIDTHS],
    ['bar-tasks.en.html', BAR_WIDTHS],
  ] as const)(
    'D-143: %s passes the audit with the basics as errors, light and dark',
    async (file, widths) => {
      const r = await audit(
        options([`${base}/test/fixtures/${file}`], {
          widths: [...widths],
          themes: ['light', 'dark'],
          basicsError: true,
        }),
        browser,
      )
      expect(
        all(r).map((f) => `${f.width} ${f.theme} ${f.severity} ${f.rule}: ${f.value}`),
      ).toEqual([])
      expect(r.ok).toBe(true)
    },
    180_000,
  )

  // One look: every control in the bar is borderless, the same box, 44 px square on a phone (the hit area), a wash on hover; the name
  // is cut with an ellipsis, never under a button.
  const oneLook = () => {
    const inner = document.querySelector('.bar-inner')!
    const controls = [...inner.querySelectorAll<HTMLElement>('button, summary')].filter(
      (c) => !c.closest('.bar-panel, dialog'),
    )
    const look = controls.map((c) => {
      const st = getComputedStyle(c),
        r = c.getBoundingClientRect()
      return { border: st.borderTopColor, w: Math.round(r.width), h: Math.round(r.height) }
    })
    const brand = inner.querySelector<HTMLElement>('.brand')!.getBoundingClientRect()
    return {
      n: controls.length,
      borders: [...new Set(look.map((l) => l.border))],
      heights: [...new Set(look.map((l) => l.h))],
      squares: look.filter((l) => l.w !== l.h).length,
      brandRight: Math.round(brand.right),
      firstControlLeft: Math.round(controls[0]!.getBoundingClientRect().left),
    }
  }

  test.each([320, 360, 390].map((w) => [w] as const))(
    'D-142: at %i px every bar control is borderless and 44 px high, and the name ends before the first control',
    async (w) => {
      const r = await at('bar-one-look.da.html', w, oneLook)
      expect(r.n).toBe(5)
      expect(r.borders).toEqual(['rgba(0, 0, 0, 0)'])
      expect(r.heights).toEqual([44])
      expect(r.brandRight).toBeLessThanOrEqual(r.firstControlLeft)
    },
    60_000,
  )

  test("D-142: at 1440 px every bar control is borderless and the small control's 32 px high", async () => {
    const r = await at('bar-one-look.da.html', 1440, oneLook)
    expect(r.borders).toEqual(['rgba(0, 0, 0, 0)'])
    expect(r.heights).toEqual([32])
  }, 60_000)

  // D-279 supersedes D-142's ellipsis: the long app name is shown whole or not at all (the mark only), never cut.
  test('D-279: at 360 px the long app name is not cut by an ellipsis: its box holds all its text, or it is out of the brand', async () => {
    const r = await at('bar-one-look.da.html', 360, () => {
      const word = document.querySelector<HTMLElement>('.brand .word')!
      const b = word.closest('.brand')!.getBoundingClientRect()
      return {
        cut: word.scrollWidth > word.clientWidth + 0.5,
        ellipsis: getComputedStyle(word).textOverflow,
        drawn: word.getBoundingClientRect().top < b.bottom - 1,
      }
    })
    // at 360 this bar has room for the whole word (drawn); the mark-only look is read in bar-word-cut's tests
    expect(r).toEqual({ cut: false, ellipsis: 'clip', drawn: true })
  }, 60_000)

  test("D-142: the page header's pageMenu button has no border at 390 and 1440", async () => {
    for (const w of [390, 1440]) {
      const r = await at('bar-one-look.en.html', w, () => {
        const m = document.querySelector<HTMLElement>('button.page-menu')!
        const st = getComputedStyle(m)
        return { border: st.borderTopColor, bg: st.backgroundColor }
      })
      expect(r).toEqual({ border: 'rgba(0, 0, 0, 0)', bg: 'rgba(0, 0, 0, 0)' })
    }
  }, 60_000)

  // rsz 2: list(items, { stack }): at 380 each row's action is on a line of its own under the text, at the row's start, the
  // text the row's full width; at 1280 it stays beside. Without list-stack the same rows keep the action beside at 380.
  const stackRows = () => {
    const rows = () =>
      [...document.querySelectorAll('#attention ul.list > li')].map((li) => {
        const g = li.querySelector(':scope > .grow')!.getBoundingClientRect()
        const a = li.lastElementChild!.getBoundingClientRect()
        const cs = getComputedStyle(li)
        const content =
          li.getBoundingClientRect().width -
          parseFloat(cs.paddingLeft) -
          parseFloat(cs.paddingRight)
        return a.top >= g.bottom - 0.5 &&
          Math.abs(a.left - g.left) < 0.5 &&
          Math.abs(g.width - content) < 0.5
          ? 'under'
          : a.top < g.bottom && a.left >= g.right
            ? 'beside'
            : 'other'
      })
    const option = rows()
    document.querySelector('#attention ul.list')!.classList.remove('list-stack')
    return { option, plain: rows() }
  }

  test('rsz: list(items, { stack }) puts the action under the text at 380 and beside it at 1280; the plain list keeps it beside at 380', async () => {
    expect(await at('phone-rows.html', 380, stackRows)).toEqual({
      option: ['under', 'under'],
      plain: ['beside', 'beside'],
    })
    expect((await at('phone-rows.html', 1280, stackRows)).option).toEqual(['beside', 'beside'])
  }, 60_000)

  test('the three together pass ui-audit at 1280 and 380, light and dark, with --basics-error: no finding at all', async () => {
    const r = await audit(
      options([`${base}/test/fixtures/phone-rows.html`], {
        widths: [1280, 380],
        themes: ['light', 'dark'],
        basicsError: true,
      }),
      browser,
    )
    expect(r.pages).toHaveLength(4)
    expect(all(r).map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`)).toEqual(
      [],
    )
    expect(r.ok).toBe(true)
  }, 120_000)
})

// D-136: the suite's help. test/fixtures/help.html is shell()'s own output with bar({ oneRow, help }) and the real HELP_SCRIPT
// (test/help.test.ts holds it so); its ?state= lines stand in for a product and drive the panel to each state.
describe('the help panel (D-136)', () => {
  type Body = {
    kind: string
    submission_id: string
    text: string
    language: string
    page_url?: string
    app_version?: string
    browser?: string
  }
  type W = Window & {
    forspringHelp: { configure: (c: object) => void }
    calls: [Body, { screenshot?: string }][]
    shots: boolean[]
    done: (rows: unknown) => void
  }
  const url = (q = '') => `${base}/test/fixtures/help.html${q}`
  const open = async (
    width: number,
    q = '',
    theme: 'light' | 'dark' = 'light',
    init?: () => void,
  ) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme })
    if (init) await page.addInitScript(init)
    await page.goto(url(q))
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  const OK = { ok: true, case_id: 'hel_9', created: true }

  test('keyboard: Enter on the trigger opens a modal with the focus in the text field and the context filled in; Escape closes it and the focus goes back', async () => {
    const page = await open(1280, '?x=1#y')
    try {
      await page.focus('.help-trigger')
      await page.keyboard.press('Enter')
      const r = await page.evaluate(() => {
        const d = document.querySelector<HTMLDialogElement>('#forspring-help')!
        const fill = (k: string) => d.querySelector(`[data-help-fill="${k}"]`)!.textContent
        const t = d.querySelector('[data-help-fill="time"]')!
        return {
          open: d.open,
          modal: d.matches(':modal'),
          focus: document.activeElement?.id,
          label: d.getAttribute('aria-labelledby'),
          url: fill('url'),
          time: fill('time'),
          iso: t.getAttribute('title'),
          local: new Intl.DateTimeFormat('da-DK', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(t.getAttribute('title')!)),
          browser: fill('browser'),
          title: document.getElementById(d.getAttribute('aria-labelledby')!)!.textContent,
        }
      })
      // the page without its query or fragment, as the intake keeps it
      expect(r).toMatchObject({
        open: true,
        modal: true,
        focus: 'forspring-help-text',
        label: 'forspring-help-report-title',
        url: url(),
        title: 'Hvad skete der?',
      })
      // the time in Danish words, "7. dec. 2026 16.14"; the ISO instant as the row's title
      expect(r.iso).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
      expect(r.time).toBe(r.local)
      expect(r.time).toMatch(/^\d{1,2}\. [a-zæøå]+\.? \d{4}/)
      // a short label, never the User-Agent
      expect(r.browser).toMatch(/^[A-Za-z][\w ]* \d+, Linux$/)
      expect(r.browser).not.toContain('Mozilla/')
      await page.keyboard.press('Escape')
      expect(
        await page.evaluate(() => ({
          open: document.querySelector<HTMLDialogElement>('#forspring-help')!.open,
          back: document.activeElement?.classList.contains('help-trigger'),
        })),
      ).toEqual({ open: false, back: true })
    } finally {
      await page.close()
    }
  }, 60_000)

  test('without capture() there is no screenshot box, without list() no My cases; an empty Send says what is missing in its own words and calls nothing', async () => {
    const page = await open(1280)
    try {
      await page.evaluate((ok) => {
        const w = window as unknown as W
        w.calls = []
        w.forspringHelp.configure({
          submit: (b: Body, x: { screenshot?: string }) => (w.calls.push([b, x]), ok),
        })
      }, OK)
      await page.click('.help-trigger')
      await page.click('[data-help-send]')
      const r = await page.evaluate(() => {
        const d = document.querySelector('#forspring-help')!
        const ta = d.querySelector('textarea')!
        const cases = [...d.querySelectorAll<HTMLElement>('[data-help-cases-open]')].map((e) =>
          e.checkVisibility(),
        )
        return {
          boxes: d.querySelectorAll('input[type="checkbox"]').length,
          cases,
          invalid: ta.getAttribute('aria-invalid'),
          described: ta.getAttribute('aria-describedby'),
          error: d.querySelector<HTMLElement>('[data-help-text-error]')!.checkVisibility(),
          focus: document.activeElement?.id,
          calls: (window as unknown as W).calls.length,
        }
      })
      expect(r).toEqual({
        boxes: 0,
        cases: [false, false],
        invalid: 'true',
        described: 'forspring-help-text-error',
        error: true,
        focus: 'forspring-help-text',
        calls: 0,
      })
    } finally {
      await page.close()
    }
  }, 60_000)

  test("a send: submit() gets the intake's HelpBody (no org, product, name or email; an http page sends no page_url) and the screenshot apart; capture() runs only when ticked; then the confirmation", async () => {
    const page = await open(1280)
    try {
      await page.evaluate((ok) => {
        const w = window as unknown as W
        w.calls = []
        w.shots = []
        w.forspringHelp.configure({
          submit: (b: Body, x: { screenshot?: string }) => (w.calls.push([b, x]), ok),
          capture: (o: { panel: unknown }) => (
            w.shots.push(o.panel === document.getElementById('forspring-help')),
            'data:image/png;base64,AAAA'
          ),
        })
      }, OK)
      await page.click('.help-trigger')
      const box = await page.evaluate(() => {
        const c = document.querySelector<HTMLInputElement>(
          '#forspring-help input[type="checkbox"]',
        )!
        return {
          visible: c.checkVisibility(),
          checked: c.checked,
          label: c.labels?.[0]?.textContent,
          note: document.getElementById(c.getAttribute('aria-describedby')!)!.textContent,
        }
      })
      expect(box).toEqual({
        visible: true,
        checked: false,
        label: 'Vedhæft et skærmbillede af siden',
        note: 'Skærmbilledet kan vise data, der står på siden, fx navne og beløb.',
      })
      await page.fill('#forspring-help-text', '  Siden bliver hvid, når jeg trykker Gem.  ')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      const r = await page.evaluate(() => {
        const w = window as unknown as W
        const d = document.querySelector('#forspring-help')!
        return {
          calls: w.calls,
          shots: w.shots,
          focus: document.activeElement?.id,
          label: d.getAttribute('aria-labelledby'),
          text: d.querySelector('textarea')!.value,
          shown: d.querySelector('[data-help-fill="browser"]')!.textContent,
        }
      })
      expect(r.calls).toHaveLength(1)
      const [body, extra] = r.calls[0]!
      expect(Object.keys(body).sort()).toEqual([
        'app_version',
        'browser',
        'kind',
        'language',
        'submission_id',
        'text',
      ])
      expect(body).toMatchObject({
        kind: 'help',
        text: 'Siden bliver hvid, når jeg trykker Gem.',
        language: 'da',
        app_version: '2026.12.1',
        browser: r.shown,
      })
      expect(body.submission_id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      )
      expect(extra).toEqual({})
      expect(r).toMatchObject({
        shots: [],
        focus: 'forspring-help-sent-title',
        label: 'forspring-help-sent-title',
        text: '',
      })
      // Again, with the box ticked: capture() runs with the panel to leave out, its picture rides apart, and a new report has a new id.
      await page.keyboard.press('Escape')
      await page.click('.help-trigger')
      expect(
        await page.evaluate(() =>
          document.querySelector('[data-help-view="report"]')!.checkVisibility(),
        ),
      ).toBe(true)
      await page.check('#forspring-help input[type="checkbox"]')
      await page.fill('#forspring-help-text', 'Igen.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      const again = await page.evaluate(() => ({
        calls: (window as unknown as W).calls,
        shots: (window as unknown as W).shots,
      }))
      expect(again.calls[1]![1]).toEqual({ screenshot: 'data:image/png;base64,AAAA' })
      expect(again.shots).toEqual([true])
      expect(again.calls[1]![0].submission_id).not.toBe(again.calls[0]![0].submission_id)
    } finally {
      await page.close()
    }
  }, 60_000)

  test('a 401 on a page with no signInHref keeps the words and the retry: no Log ind link', async () => {
    const page = await open(1280)
    try {
      await page.evaluate(() => {
        document.querySelector('[data-help-sign-in]')!.remove()
        ;(window as unknown as W).forspringHelp.configure({
          submit: () => ({
            ok: false,
            status: 401,
            reason: 'not_signed_in',
            note: 'Du er ikke logget ind.',
          }),
        })
      })
      await page.click('.help-trigger')
      await page.fill('#forspring-help-text', 'Hej.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-error]:not([hidden])')
      expect(
        await page.evaluate(() => [
          document.querySelector<HTMLElement>('[data-help-send]')!.checkVisibility(),
          document.querySelector('[data-help-send]')!.textContent,
          document.querySelector('[data-help-error-text]')!.textContent,
        ]),
      ).toEqual([
        true,
        'Prøv igen',
        'Du er ikke logget ind. Log ind igen, og send den så. Din tekst er her stadig.',
      ])
    } finally {
      await page.close()
    }
  }, 60_000)

  // Fable (D-136): a case reads title, status, answer at both widths; the foot has a clear top edge over a scrolling body.
  test.each([1280, 380])(
    'at %i px each case is its title, then its status under it, then the answer; one outline tag for every status',
    async (width) => {
      const page = await open(width, '?state=cases-all')
      try {
        await page.waitForSelector('.help-cases-list li')
        const rows = await page.evaluate(() =>
          [...document.querySelectorAll('.help-cases-list li')].map((li) => {
            const box = (s: string) => li.querySelector<HTMLElement>(s)?.getBoundingClientRect()
            const name = box('.name')!,
              tag = box('.tag')!,
              answer = li.querySelector<HTMLElement>('.help-case-answer')!.checkVisibility()
                ? box('.help-case-answer')!
                : null
            const cs = getComputedStyle(li.querySelector('.tag')!, '::before')
            return {
              order:
                tag.top >= name.bottom - 0.5 &&
                Math.abs(tag.left - name.left) < 0.5 &&
                (!answer || answer.top >= tag.bottom - 0.5),
              dot: cs.content !== 'none' && cs.content !== 'normal',
              tag: li.querySelector('.tag')!.className,
            }
          }),
        )
        expect(rows.map((r) => r.order)).toEqual([true, true, true, true, true, true])
        expect(rows.map((r) => r.dot)).toEqual([false, false, false, false, false, false])
        // received, answered, waiting for you, in progress, resolved, closed (the fixture's order)
        expect(rows.map((r) => r.tag)).toEqual([
          'tag',
          'tag',
          'tag warning',
          'tag',
          'tag success',
          'tag',
        ])
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  // D-144: support's answer is a subtle box, never a quote line at one side: a muted fill, no border, the card radius.
  test.each([1280, 380])(
    "at %i px support's answer sits in a muted box with no border and the card radius",
    async (width) => {
      const page = await open(width, '?state=cases-all')
      try {
        await page.waitForSelector('.help-cases-list li')
        const m = await page.evaluate(() => {
          const a = [...document.querySelectorAll<HTMLElement>('.help-case-answer')].find((e) =>
            e.checkVisibility(),
          )!
          const st = getComputedStyle(a)
          const probe = document.createElement('span')
          probe.style.cssText = 'background: var(--muted); border-radius: var(--radius-card)'
          document.body.append(probe)
          const ps = getComputedStyle(probe)
          const want = { bg: ps.backgroundColor, radius: ps.borderTopLeftRadius }
          probe.remove()
          return {
            widths: [
              st.borderTopWidth,
              st.borderRightWidth,
              st.borderBottomWidth,
              st.borderLeftWidth,
            ],
            bg: st.backgroundColor,
            radius: st.borderTopLeftRadius,
            want,
          }
        })
        expect(m.widths).toEqual(['0px', '0px', '0px', '0px'])
        expect(m.bg).toBe(m.want.bg)
        expect(m.radius).toBe(m.want.radius)
        expect(m.radius).not.toBe('0px')
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test.each(['light', 'dark'] as const)(
    'on a short window (%s) the foot sticks with a 1px top edge and a fade above it; with nothing scrolled the fade lies over empty card',
    async (theme) => {
      const page = await browser.newPage({
        viewport: { width: 380, height: 640 },
        colorScheme: theme,
      })
      try {
        await page.goto(url('?state=failed'))
        await page.evaluate(() => document.fonts.ready)
        const r = await page.evaluate(() => {
          const d = document.querySelector<HTMLDialogElement>('#forspring-help')!
          const foot = d.querySelector<HTMLElement>('[data-help-view="report"] .help-foot')!
          const edge = getComputedStyle(foot, '::before')
          const f = foot.getBoundingClientRect(),
            dr = d.getBoundingClientRect()
          const fadeAt = () => parseFloat(getComputedStyle(foot, '::before').height)
          const scrolling = fadeAt()
          d.scrollTop = d.scrollHeight
          return {
            scrolls: d.scrollHeight > d.clientHeight,
            sticky: getComputedStyle(foot).position,
            edge: edge.borderBottomWidth,
            fade: edge.backgroundImage.startsWith('linear-gradient'),
            atBottom: Math.abs(f.bottom - dr.bottom + 1) < 1.5,
            buttons: [...foot.querySelectorAll<HTMLElement>('button')]
              .filter((b) => b.checkVisibility())
              .every((b) => b.getBoundingClientRect().bottom <= dr.bottom),
            scrolling,
          }
        })
        // the fade is 32px tall while there is more below (scroll-state queries), the foot's 16px margin otherwise
        expect(r).toEqual({
          scrolls: true,
          sticky: 'sticky',
          edge: '1px',
          fade: true,
          atBottom: true,
          buttons: true,
          scrolling: 32,
        })
        await page.waitForFunction(
          () =>
            getComputedStyle(
              document.querySelector('#forspring-help [data-help-view="report"] .help-foot')!,
              '::before',
            ).height === '16px',
        )
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test('a plain resolve with no value is a success (a simple product that only throws on failure)', async () => {
    const page = await open(1280)
    try {
      await page.evaluate(() =>
        (window as unknown as W).forspringHelp.configure({ submit: async () => undefined }),
      )
      await page.click('.help-trigger')
      await page.fill('#forspring-help-text', 'Hej.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      expect(
        await page.evaluate(() => document.querySelector<HTMLElement>('[data-help-error]')!.hidden),
      ).toBe(true)
    } finally {
      await page.close()
    }
  }, 60_000)

  // lead-brand (t23): the React hook handed configure() undefined for the callbacks a Help was not given, which cleared them.
  // helpConfigOf (the hook's builder) runs here against the real script: submit set by the product's own script stays.
  test('a React Help with only list keeps the submit the product set elsewhere (helpConfigOf against the real script)', async () => {
    const page = await open(1280)
    try {
      await page.addScriptTag({ content: `window.helpConfigOf = ${helpConfigOf.toString()};` })
      await page.evaluate(() => {
        const w = window as unknown as W & { helpConfigOf: (p: object) => object }
        w.calls = []
        w.forspringHelp.configure({
          submit: (b: Body, x: { screenshot?: string }) => (
            w.calls.push([b, x]), { ok: true, case_id: 'hel_1', created: true }
          ),
        })
        w.forspringHelp.configure(
          w.helpConfigOf({ lang: 'da', product: 'SiteSpring', list: () => [] }),
        )
      })
      await page.click('.help-trigger')
      expect(
        await page.evaluate(() =>
          document
            .querySelector<HTMLElement>('[data-help-view="report"] [data-help-cases-open]')!
            .checkVisibility(),
        ),
      ).toBe(true)
      await page.fill('#forspring-help-text', 'Hej.')
      await page.click('[data-help-send]')
      await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
      expect(await page.evaluate(() => (window as unknown as W).calls.length)).toBe(1)
    } finally {
      await page.close()
    }
  }, 60_000)

  // A failure keeps the text and shows the server's note, with what to do: the intake's reasons, and a throw.
  test.each([
    [
      '502 intake_unavailable',
      {
        ok: false,
        status: 502,
        reason: 'intake_unavailable',
        note: 'Supporten svarer ikke lige nu.',
      },
      'Supporten svarer ikke lige nu. Din tekst er her stadig.',
    ],
    [
      '429 with retry_after_s',
      {
        ok: false,
        status: 429,
        reason: 'person_rate_limited',
        note: 'Du har sendt mange beskeder.',
        retry_after_s: 1500,
      },
      'Du har sendt mange beskeder. Prøv igen om 25 min. Din tekst er her stadig.',
    ],
    [
      '401 not_signed_in',
      { ok: false, status: 401, reason: 'not_signed_in', note: 'Du er ikke logget ind.' },
      'Du er ikke logget ind. Log ind igen, og send den så. Din tekst er her stadig.',
    ],
    ['a throw', 'throw', 'Din tekst er her stadig.'],
  ] as const)(
    'a failed send (%s) shows the note inline, keeps the text and offers a retry, which sends the same submission_id',
    async (_name, result, words) => {
      const page = await open(1280)
      try {
        await page.evaluate((res) => {
          const w = window as unknown as W
          w.calls = []
          w.forspringHelp.configure({
            submit: (b: Body, x: { screenshot?: string }) => {
              w.calls.push([b, x])
              if (res === 'throw') throw new Error('network')
              return res
            },
          })
        }, result)
        await page.click('.help-trigger')
        await page.fill('#forspring-help-text', 'Eksporten stopper.')
        await page.click('[data-help-send]')
        await page.waitForSelector('[data-help-error]:not([hidden])')
        const r = await page.evaluate(() => {
          const d = document.querySelector('#forspring-help')!
          return {
            text: d.querySelector('textarea')!.value,
            button: d.querySelector('[data-help-send]')!.textContent,
            title: d.querySelector('[data-help-error] .notice-title')!.textContent,
            words: d.querySelector('[data-help-error-text]')!.textContent,
            alert: !!d.querySelector('[data-help-error] [role=alert]'),
            report: d.querySelector<HTMLElement>('[data-help-view="report"]')!.checkVisibility(),
          }
        })
        expect(r).toEqual({
          text: 'Eksporten stopper.',
          button: 'Prøv igen',
          title: 'Vi kunne ikke sende din besked',
          words,
          alert: true,
          report: true,
        })
        // the foot: a 429 takes Send away (the words say when), a 401 puts "Log ind" in its place; the focus is never lost
        const foot = await page.evaluate(() => {
          const d = document.querySelector('#forspring-help')!
          const shown = (s: string) => d.querySelector<HTMLElement>(s)!.checkVisibility()
          return {
            send: shown('[data-help-send]'),
            signIn: shown('[data-help-sign-in]'),
            focus: document.activeElement?.matches('[data-help-close]')
              ? 'close'
              : document.activeElement?.matches('[data-help-sign-in]')
                ? 'sign-in'
                : document.activeElement?.matches('[data-help-send]')
                  ? 'send'
                  : document.activeElement?.tagName,
          }
        })
        const kind = typeof result === 'object' ? result.status : 0
        expect(foot).toEqual(
          kind === 429
            ? { send: false, signIn: false, focus: 'close' }
            : kind === 401
              ? { send: false, signIn: true, focus: 'sign-in' }
              : { send: true, signIn: false, focus: 'send' },
        )
        if (kind === 401)
          expect(await page.getAttribute('[data-help-sign-in]', 'href')).toBe('/log-ind')
        // opening the panel again brings Send back, as a retry of the same report
        await page.keyboard.press('Escape')
        await page.click('.help-trigger')
        expect(
          await page.evaluate(() => [
            document.querySelector<HTMLElement>('[data-help-send]')!.checkVisibility(),
            document.querySelector('[data-help-send]')!.textContent,
            document.querySelector<HTMLElement>('[data-help-sign-in]')!.checkVisibility(),
          ]),
        ).toEqual([true, 'Prøv igen', false])
        await page.evaluate((ok) => {
          const w = window as unknown as W
          w.forspringHelp.configure({
            submit: (b: Body, x: { screenshot?: string }) => (w.calls.push([b, x]), ok),
          })
        }, OK)
        await page.click('[data-help-send]')
        await page.waitForSelector('[data-help-view="sent"]:not([hidden])')
        const calls = await page.evaluate(() =>
          (window as unknown as W).calls.map(([b]) => [b.text, b.submission_id]),
        )
        expect(calls).toHaveLength(2)
        expect(calls[1]).toEqual(calls[0])
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test("My cases: loading, then each case's title, its status in words and support's answer once sent, as text; empty; failed with a retry; New case goes back to the field", async () => {
    // configured before the script runs, through the queue
    const page = await open(1280, '', 'light', () => {
      const w = window as unknown as { forspringHelp: unknown }
      w.forspringHelp = [
        {
          submit: () => undefined,
          list: () => new Promise((ok) => ((window as unknown as W).done = ok)),
        },
      ]
    })
    try {
      await page.click('.help-trigger')
      await page.click('[data-help-view="report"] [data-help-cases-open]')
      const loading = await page.evaluate(() => ({
        focus: document.activeElement?.id,
        loading: !!document.querySelector('[data-help-cases] .data-state.loading'),
        busy: document.querySelector('[data-help-cases]')!.getAttribute('aria-busy'),
      }))
      expect(loading).toEqual({ focus: 'forspring-help-cases-title', loading: true, busy: 'true' })
      const seen = { first_seen: '2026-12-01T09:00:00Z', last_seen: '2026-12-02T09:00:00Z' }
      await page.evaluate(
        (s) =>
          (window as unknown as W).done([
            {
              id: 'a',
              title: 'Fakturaen viser forkert moms',
              status: 'answered',
              answer: 'Rettet.\nFakturaen er sendt igen.',
              href: '#sag-a',
              ...s,
            },
            {
              id: 'b',
              title: '<b>Logo</b>',
              status: 'waiting_for_you',
              answer: 'Hvilket format har logoet?',
              ...s,
            },
            {
              id: 'c',
              title: 'Eksport',
              status: 'something_new',
              answer: '  ',
              href: 'javascript:alert(1)',
            },
            // waiting for you with no question (the intake never sends one; the panel's fixed line is the fallback)
            {
              id: 'd',
              title: 'Domænet',
              status: 'waiting_for_you',
              answer: '',
              href: '#sag-d',
              ...s,
            },
            { id: 'e', title: 'Fakturaadresse', status: 'waiting_for_you', ...s },
          ]),
        seen,
      )
      await page.waitForSelector('.help-cases-list li')
      const rows = await page.evaluate(() =>
        [...document.querySelectorAll('.help-cases-list li')].map((li) => {
          const a = li.querySelector<HTMLElement>('.help-case-answer')!
          const link = a.querySelector('[data-help-answer] a')
          return [
            li.querySelector('.name')!.textContent,
            li.querySelector('.name a')?.getAttribute('href') ?? null,
            li.querySelector('.tag')!.textContent,
            li.querySelector('.tag')!.className,
            a.checkVisibility()
              ? `${a.querySelector('.help-case-answer-label')!.textContent}: ${a.querySelector('[data-help-answer]')!.textContent}${link ? ` [${link.textContent} -> ${link.getAttribute('href')}]` : ''}`
              : null,
            li.querySelector('b') ? 'markup!' : '',
          ]
        }),
      )
      expect(rows).toEqual([
        [
          'Fakturaen viser forkert moms',
          '#sag-a',
          'Besvaret',
          'tag',
          'Vores svar: Rettet.\nFakturaen er sendt igen.',
          '',
        ],
        // waiting for you: support's text is a question to the person, and its label says so
        [
          '<b>Logo</b>',
          null,
          'Venter på dig',
          'tag warning',
          'Vores spørgsmål: Hvilket format har logoet?',
          '',
        ],
        // a status the panel has no word for reads as received, as the intake maps it; a script href becomes "#"
        ['Eksport', '#', 'Modtaget', 'tag', null, ''],
        // the fallback: "åbn sagen" a link to the case's page when it has one, plain words when not
        [
          'Domænet',
          '#sag-d',
          'Venter på dig',
          'tag warning',
          'Vores spørgsmål: Vi har stillet dig et spørgsmål: åbn sagen [åbn sagen -> #sag-d]',
          '',
        ],
        [
          'Fakturaadresse',
          null,
          'Venter på dig',
          'tag warning',
          'Vores spørgsmål: Vi har stillet dig et spørgsmål: åbn sagen',
          '',
        ],
      ])
      await page.click('[data-help-report-open]')
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('forspring-help-text')
      await page.evaluate(() =>
        (window as unknown as W).forspringHelp.configure({ list: () => [] }),
      )
      await page.click('[data-help-view="report"] [data-help-cases-open]')
      await page.waitForSelector('[data-help-cases] .data-state.empty')
      expect(await page.textContent('[data-help-cases] .data-state-title')).toBe(
        'Du har ingen sager endnu',
      )
      await page.click('[data-help-report-open]')
      await page.evaluate(() =>
        (window as unknown as W).forspringHelp.configure({
          list: () => Promise.reject(new Error('offline')),
        }),
      )
      await page.click('[data-help-view="report"] [data-help-cases-open]')
      await page.waitForSelector('[data-help-cases] .notice.error')
      expect(await page.textContent('[data-help-cases] .notice-title')).toBe(
        'Vi kunne ikke hente dine sager',
      )
      // one retry look: no button in the notice; the foot's primary "Prøv igen" takes the focus, and Luk stays
      const foot = await page.evaluate(() => {
        const v = document.querySelector('[data-help-view="cases"]')!
        const retry = v.querySelector<HTMLElement>('.help-foot [data-help-cases-retry]')!
        return {
          inNotice: v.querySelectorAll('[data-help-cases] button').length,
          retry: retry.checkVisibility(),
          primary: !retry.className,
          focus: document.activeElement === retry,
          close: v.querySelector<HTMLElement>('.help-foot [data-help-close]')!.checkVisibility(),
        }
      })
      expect(foot).toEqual({ inNotice: 0, retry: true, primary: true, focus: true, close: true })
      await page.evaluate(
        (s) =>
          (window as unknown as W).forspringHelp.configure({
            list: () => [{ id: 'd', title: 'Ny eksport', status: 'received', ...s }],
          }),
        seen,
      )
      await page.click('[data-help-cases-retry]')
      await page.waitForSelector('.help-cases-list li')
      expect(
        await page.evaluate(() => ({
          n: document.querySelectorAll('.help-cases-list li').length,
          focus: document.activeElement?.id,
          retry: document.querySelector<HTMLElement>('[data-help-cases-retry]')!.checkVisibility(),
        })),
      ).toEqual({ n: 1, focus: 'forspring-help-cases-title', retry: false })
    } finally {
      await page.close()
    }
  }, 60_000)

  // The bar: next to the person. At 380 in the one-row bar the trigger is a touch-floor square, its word its accessible name,
  // and brand, help and avatar share the row inside the window, the org switcher on its own row under them (D-236); at 1280 the
  // word shows and all four share the row.
  const barParts = () => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)!
    const parts = [
      '.brand',
      '.org-switcher > summary',
      '.help-trigger',
      '.user-menu > summary',
    ].map((s) => q(s).getBoundingClientRect())
    const t = parts[2]!
    const word = q('.help-trigger-word').getBoundingClientRect()
    // D-236: on a phone the org switcher has its own row under the others, so the row is brand, help and avatar.
    const org = parts[1]!
    const orgBelow = org.top >= parts[0]!.bottom
    const row = orgBelow ? [parts[0]!, t, parts[3]!] : parts
    return {
      oneRow: row.every((a) => row.every((b) => a.top < b.bottom && b.top < a.bottom)),
      order: row.every((p, i) => i === 0 || p.left >= row[i - 1]!.right),
      orgBelow,
      nextToPerson: parts[3]!.left - t.right,
      size: [Math.round(t.width), Math.round(t.height)],
      wordShown: word.width > 1,
      inside:
        parts[3]!.right <= window.innerWidth &&
        document.documentElement.scrollWidth <= window.innerWidth,
    }
  }

  test.each(['light', 'dark'] as const)(
    'at 380 px (%s) the one-row bar keeps brand, help and avatar on one row, the org switcher under them (D-236); the help is a 44 px square named Hjælp',
    async (theme) => {
      const page = await open(380, '', theme)
      try {
        expect(await page.evaluate(barParts)).toEqual({
          oneRow: true,
          order: true,
          orgBelow: true,
          nextToPerson: 8,
          size: [44, 44],
          wordShown: false,
          inside: true,
        })
        expect(await page.getByRole('button', { name: 'Hjælp', exact: true }).count()).toBe(1)
      } finally {
        await page.close()
      }
    },
    60_000,
  )

  test('at 1280 px the help shows its word, a small control, right before the avatar', async () => {
    const page = await open(1280)
    try {
      const r = await page.evaluate(barParts)
      expect(r).toMatchObject({
        oneRow: true,
        order: true,
        nextToPerson: 16,
        wordShown: true,
        inside: true,
      })
      expect(r.size[1]).toBe(32)
    } finally {
      await page.close()
    }
  }, 60_000)

  const STATES = [
    '',
    '?state=form',
    '?state=invalid',
    '?state=sent',
    '?state=failed',
    '?state=limited',
    '?state=signin',
    '?state=form&capture=0&list=0',
  ]
  const CASES = [
    '?state=cases',
    '?state=cases-all',
    '?state=empty',
    '?state=cases-failed',
    '?state=loading',
  ]
  test.each([
    ['closed, form, invalid, sent, failed, limited, signin', STATES],
    ['my cases: list, all six statuses, empty, failed, loading', CASES],
  ] as const)(
    'ui-audit with --basics-error on the help (%s) at 1280 and 380, light and dark: no finding',
    async (_name, qs) => {
      const r = await audit(
        options(
          qs.map((q) => url(q)),
          {
            widths: [1280, 380],
            themes: ['light', 'dark'],
            basicsError: true,
            product: 'sitespring',
          },
        ),
        browser,
      )
      expect(r.pages).toHaveLength(qs.length * 4)
      expect(
        all(r).map((f) => `${f.width} ${f.theme} ${f.rule} ${f.selector}: ${f.value}`),
      ).toEqual([])
      expect(r.ok).toBe(true)
    },
    400_000,
  )
})

// D-200: a page with a header or nav starts its tab order with a working, visible skip link (brand/README.md section 9).
describe('skip-link (D-200)', () => {
  const found = (r: AuditResult) => all(r).filter((f) => f.rule === 'skip-link')
  const run = (name: string, widths = [1280]) =>
    audit(options([`${base}/test/fixtures/${name}.html`], { widths, themes: ['light'] }), browser)

  test('a header and nav with no skip link: the first tab stop is the logo', async () => {
    const f = found(await run('skip-link-missing'))
    expect(f.map((x) => [x.severity, x.selector, x.value, x.expected])).toEqual([
      [
        'error',
        'header.bar.bar-one-row > div.wrap.bar-inner > a.brand',
        'the first tab stop is <a> "Forspring", not a skip link: put <a class="skip" href="#main">Spring til indhold</a> first in body',
        'a skip link as the first tab stop (page() draws one)',
      ],
    ])
  }, 60_000)

  test('a skip link whose fragment names no element', async () => {
    const f = found(await run('skip-link-target'))
    expect(f.map((x) => [x.severity, x.value])).toEqual([
      ['error', 'skip link "Spring til indhold" points at #indhold, which is not on the page'],
    ])
  }, 60_000)

  test('a skip link parked off the window with no :focus rule', async () => {
    const f = found(await run('skip-link-hidden'))
    expect(f.map((x) => [x.severity, x.value])).toEqual([
      [
        'error',
        'skip link "Spring til indhold" stays off the window when focused (x -9999): show it on :focus',
      ],
    ])
  }, 60_000)

  test('a skip link that shows on focus but is only about 16 px tall gives the size message', async () => {
    const f = found(await run('skip-link-small'))
    expect(f.map((x) => [x.severity, x.selector, x.value, x.expected])).toEqual([
      [
        'error',
        'body > a.skip',
        expect.stringMatching(
          /^skip link "Spring til indhold" is only \d+ x \d+ px when focused \(24 px at least\): show it at full size on :focus$/,
        ),
        'a skip link that is inside the window and at least 24 px wide and tall on :focus',
      ],
    ])
  }, 60_000)

  test("the kit's skip link on a page audited at #end, scrolled to the bottom: nothing", async () => {
    const r = await audit(
      options([`${base}/test/fixtures/skip-link-scrolled-green.html#end`], {
        widths: [1280],
        themes: ['light'],
      }),
      browser,
    )
    expect(found(r)).toEqual([])
  }, 60_000)

  test('a modal dialog open over a page whose skip link is hidden: nothing, the page behind is inert', async () => {
    expect(found(await run('skip-link-modal-green'))).toEqual([])
  }, 60_000)

  test("the kit's skip link, and a page with no header or nav, give nothing, at 1280 and 380", async () => {
    for (const name of ['skip-link-green', 'skip-link-nonav-green'])
      expect(found(await run(name, [1280, 380]))).toEqual([])
  }, 60_000)
})

// D-201: the footer holds the suite row exactly as suiteRow() draws it (site profile only)
describe('suite-row (D-201)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)
  const site = {
    widths: [1280],
    themes: ['light' as const],
    profile: 'site' as const,
    product: 'sitespring',
  }

  test('the green rows, Danish and English, give nothing', async () => {
    const r = await audit(
      options([fx('suite-row-green.da'), fx('suite-row-green.en')], site),
      browser,
    )
    expect(of(r, 'suite-row')).toEqual([])
  }, 60_000)

  test('a footer with links and no row is one error', async () => {
    const r = await audit(options([fx('suite-row-missing.da')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual(['error body > footer'])
    expect(f[0]!.value).toMatch(/^footer has no suite row \("En del af Forspring: DataSpring · /)
    expect(f[0]!.expected).toBe('add suiteRow() from @forspring/ui/suite')
  }, 60_000)

  test('names out of order: one error naming the list and the suite order', async () => {
    const r = await audit(options([fx('suite-row-wrong.da')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => x.severity)).toEqual(['error'])
    expect(f[0]!.value).toBe(
      "suite row lists DataSpring, AppSpring, SiteSpring, PulseSpring, FlowSpring; the suite's order is DataSpring, SiteSpring, AppSpring, PulseSpring, FlowSpring",
    )
  }, 60_000)

  test('a Danish address on an English page: one error naming the link and the expected address', async () => {
    const r = await audit(options([fx('suite-row-wrong.en')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => x.severity)).toEqual(['error'])
    expect(f[0]!.value).toBe(
      'AppSpring links to https://appspring.app/ on an English page; expected https://appspring.app/en/',
    )
  }, 60_000)

  test('a Forspring link with a trailing slash is still the Forspring link', async () => {
    const r = await audit(options([fx('suite-row-green-slash.da')], site), browser)
    expect(of(r, 'suite-row')).toEqual([])
  }, 60_000)

  test('Forspring after the products: one error saying it is not first', async () => {
    const r = await audit(options([fx('suite-row-forspring-last.da')], site), browser)
    const f = of(r, 'suite-row')
    expect(f.map((x) => x.value)).toEqual(['Forspring is not first in the suite row'])
  }, 60_000)

  test('the same pages under the default app profile give no suite-row finding', async () => {
    const r = await audit(
      options(
        [
          fx('suite-row-green.da'),
          fx('suite-row-missing.da'),
          fx('suite-row-wrong.da'),
          fx('suite-row-wrong.en'),
        ],
        { widths: [1280], themes: ['light'], product: 'sitespring' },
      ),
      browser,
    )
    expect(of(r, 'suite-row')).toEqual([])
  }, 60_000)
})

// D-202: the product's sign-in linked from the header and the footer, only with --signin-url
describe('signin-link (D-202)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const of = (r: AuditResult, rule: string) => all(r).filter((f) => f.rule === rule)

  test('red with --signin-url /login: the header and the footer each have no link to it', async () => {
    const r = await audit(
      options([fx('signin-link-red')], {
        widths: [1280],
        themes: ['light'],
        signinUrl: '/login',
      }),
      browser,
    )
    const f = of(r, 'signin-link')
    // the selector is the element's path from body, as the other basics rules write it
    expect(f.map((x) => `${x.severity} ${x.selector}`)).toEqual([
      'error body > header.bar.bar-one-row',
      'error body > footer',
    ])
    expect(f[0]!.value).toMatch(/^header has no link to the sign-in \(\/login\)/)
    expect(f[1]!.value).toMatch(/^footer has no link to the sign-in \(\/login\)/)
    expect(f[0]!.expected).toMatch(/^a link to \/login in the header and in the footer/)
  }, 60_000)

  test('green: the kit sign-in link in the header and /login?next= in the footer give nothing at 1280 and 380', async () => {
    const r = await audit(
      options([fx('signin-link-green')], {
        widths: [1280, 380],
        themes: ['light'],
        signinUrl: '/login',
      }),
      browser,
    )
    expect(of(r, 'signin-link')).toEqual([])
  }, 60_000)

  test('red without --signin-url: the rule is silent', async () => {
    const r = await audit(
      options([fx('signin-link-red')], { widths: [1280], themes: ['light'] }),
      browser,
    )
    expect(of(r, 'signin-link')).toEqual([])
  }, 60_000)

  test('--signin-url takes a path or an http(s) URL; javascript: and ftp: are refused', async () => {
    const { parseArgs } = await import('../src/audit/args.ts')
    const ok = (a: string[]) => parseArgs(['http://127.0.0.1:1/', ...a], ['forspring'])
    expect((ok(['--signin-url', '/login']) as { opts: AuditOptions }).opts.signinUrl).toBe('/login')
    expect(
      (ok(['--signin-url', 'https://app.example.com/login']) as { opts: AuditOptions }).opts
        .signinUrl,
    ).toBe('https://app.example.com/login')
    expect((ok([]) as { opts: AuditOptions }).opts.signinUrl).toBeUndefined()
    for (const v of [
      'javascript:alert(1)',
      'ftp://example.com/login',
      'login',
      '//evil.example/x',
    ]) {
      const bad = ok(['--signin-url', v])
      expect('refusal' in bad && bad.refusal.reason).toBe('invalid_signin_url')
    }
  })
})

// one-current (D-277): one item of a menu is marked as the page. Always an error.
describe('one-current (D-277)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const one = (r: AuditResult) => all(r).filter((f) => f.rule === 'one-current')

  test('two items marked in one nav, and one item that only looks current, are an error each', async () => {
    const r = await audit(
      options([fx('one-current-red')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const width of [1280, 380])
      for (const theme of ['light', 'dark']) {
        const f = one(r).filter((x) => x.width === width && x.theme === theme)
        expect(f.map((x) => x.selector.split(' > ').pop()).sort()).toEqual(['a', 'a'])
        expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      }
  }, 60_000)

  test('one marked item, aria-current=false, a parent and child on two levels, the language switch and the product switcher have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('one-current-green')], { widths: [1280, 380], themes: ['light', 'dark'] }),
      browser,
    )
    expect(one(r).map((f) => `${f.width} ${f.selector}: ${f.value}`)).toEqual([])
  }, 60_000)

  test('a hovered item that shares the current look is not named', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    try {
      await page.goto(fx('one-current-green'))
      await page.hover('#hover-me')
      expect(await page.evaluate(oneCurrent as () => BasicsFinding[])).toEqual([])
    } finally {
      await page.close()
    }
  }, 60_000)
})

// bar-word-cut (D-279): a brand word cut by an ellipsis, or a tab strip cut with no fade. Always an error.
describe('bar-word-cut (D-279)', () => {
  const fx = (name: string) => `${base}/test/fixtures/${name}.html`
  const cut = (r: AuditResult) => all(r).filter((f) => f.rule === 'bar-word-cut')
  const WIDTHS = [1280, 390, 380]

  test('a brand word cut by an ellipsis and a tab strip with no fade are one error each, at every width', async () => {
    const r = await audit(
      options([fx('bar-word-cut-red')], { widths: WIDTHS, themes: ['light', 'dark'] }),
      browser,
    )
    expect(r.ok).toBe(false)
    for (const w of WIDTHS) {
      for (const t of ['light', 'dark']) {
        const f = cut(r).filter((x) => x.width === w && x.theme === t)
        expect(f.map((x) => x.selector.split(' > ').pop()).sort(), `${w} ${t}`).toEqual([
          'div#strip',
          'span.word',
        ])
        expect(new Set(f.map((x) => x.severity))).toEqual(new Set(['error']))
      }
    }
  }, 120_000)

  test('the mark only, the whole word and a tab strip with its fade have no finding, light and dark', async () => {
    const r = await audit(
      options([fx('bar-word-cut-green')], { widths: WIDTHS, themes: ['light', 'dark'] }),
      browser,
    )
    expect(cut(r).map((f) => `${f.width} ${f.theme} ${f.selector}: ${f.value}`)).toEqual([])
  }, 120_000)

  test('the brand link has the same accessible name with the word shown and with the mark only', async () => {
    const page = await browser.newPage()
    try {
      const names: string[] = []
      const shown: boolean[] = []
      for (const w of [1280, 320]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.goto(fx('bar-word-cut-green'))
        await page.evaluate(() => document.fonts.ready)
        names.push((await page.locator('a.brand').getAttribute('aria-label')) ?? '')
        shown.push(
          await page.locator('a.brand .word').evaluate((el) => {
            const b = el.closest('.brand')!.getBoundingClientRect()
            const r = el.getBoundingClientRect()
            return r.left < b.right - 1 && r.top < b.bottom - 1
          }),
        )
      }
      expect(shown).toEqual([true, false])
      expect(names[0]).toBe('Acme Fakturering og Betalinger')
      expect(names[1]).toBe(names[0])
      expect(await page.getByRole('link', { name: names[0]! }).count()).toBe(1)
    } finally {
      await page.close()
    }
  }, 60_000)
})
