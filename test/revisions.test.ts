// revisions() (D-148): a history of versions, the one in production marked, each other one with a form to go back to it. Generic: an
// app's proposals, a site's published pages, a data model's deploys. Words in Danish and English only, as the kit's other tables.

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { type RevisionsOptions, revisions } from '../src/html.ts'
import { Revisions } from '../src/react.ts'

const HISTORY: RevisionsOptions = {
  lang: 'en',
  id: 'versions',
  items: [
    { title: 'Version 12', meta: 'Mette Kexample · 10 Dec, 14:02', current: true },
    {
      title: 'Version 11',
      meta: 'Spring for Maria · 8 Dec, 09:41',
      restore: { action: '/v/11/restore', fields: { csrf: 'tok-1' } },
    },
    { title: 'Version 10' },
  ],
}

const evil = `x" onfocus="alert(1)<script>`

describe('revisions()', () => {
  const h = String(revisions(HISTORY))

  test("a labelled list in the kit's list look; each row its title and meta", () => {
    expect(h).toMatch(
      /^<ul class="list list-stack revisions" aria-label="Versions"><li><span class="grow"><span class="name" id="versions-0">Version 12<\/span><br><span class="meta">Mette Kexample · 10 Dec, 14:02<\/span><\/span>/,
    )
    expect(h.match(/<li>/g)).toHaveLength(3)
    expect(h).toContain(
      '<li><span class="grow"><span class="name" id="versions-2">Version 10</span></span></li>',
    )
  })

  test('the current one carries the In production tag; another a ghost small Restore this in a POST form, told apart by its row', () => {
    expect(h).toContain(
      'Mette Kexample · 10 Dec, 14:02</span></span><span class="tag success">In production</span></li>',
    )
    expect(h).toContain(
      '<form method="post" action="/v/11/restore"><input type="hidden" name="csrf" value="tok-1"><button class="ghost small" type="submit" aria-describedby="versions-1">Restore this</button></form></li>',
    )
    // the current row has no restore even if one is passed: going back to where it is does nothing
    expect(
      String(
        revisions({
          ...HISTORY,
          items: [{ title: 'v', current: true, restore: { action: '/r' } }],
        }),
      ),
    ).not.toContain('<form')
  })

  test("every row but the current one draws its restore; who may use it is the page's call, so no role option exists", () => {
    const rows = String(
      revisions({
        ...HISTORY,
        lang: 'da',
        items: [
          { title: '12', current: true },
          ...[11, 10, 9].map((n) => ({ title: String(n), restore: { action: `/v/${n}` } })),
        ],
      }),
    )
    expect(rows.match(/>Gå tilbage hertil<\/button>/g)).toHaveLength(3)
    expect(rows.match(/I drift nu/g)).toHaveLength(1)
  })

  test("Danish words; the caller's own words for the list, the tag and the button", () => {
    const da = String(revisions({ ...HISTORY, lang: 'da' }))
    expect(da).toContain('aria-label="Versioner"')
    expect(da).toContain('>I drift nu</span>')
    expect(da).toContain('>Gå tilbage hertil</button>')
    const own = String(
      revisions({
        ...HISTORY,
        label: 'Published pages',
        currentLabel: 'Live',
        items: [
          HISTORY.items[0]!,
          { title: 'v', restore: { action: '/r', label: 'Publish again' } },
        ],
      }),
    )
    expect(own).toContain('aria-label="Published pages"')
    expect(own).toContain('<span class="tag success">Live</span>')
    expect(own).toContain('>Publish again</button>')
  })

  test('no approval words: it is a history, not a request', () => {
    for (const lang of ['da', 'en'] as const)
      expect(String(revisions({ ...HISTORY, lang }))).not.toMatch(/godkend|approv|afvis|reject/i)
  })

  test('escapes everything and drops a javascript: action', () => {
    const out = String(
      revisions({
        lang: 'en',
        id: evil,
        label: evil,
        currentLabel: evil,
        items: [
          { title: evil, meta: evil, current: true },
          {
            title: evil,
            restore: { label: evil, action: 'javascript:alert(1)', fields: { [evil]: evil } },
          },
        ],
      }),
    )
    expect(out).not.toContain('<script>')
    expect(out).not.toContain('" onfocus="')
    expect(out).not.toContain('javascript:')
  })

  test('the React wrapper draws the same bytes', () => {
    expect(renderToStaticMarkup(createElement(Revisions, HISTORY))).toBe(h)
  })
})
