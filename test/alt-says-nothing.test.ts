/*
alt-says-nothing (D-178) in Node: the rule is a plain DOM function (src/audit/basics-measures.ts), so a tiny fake DOM runs it here.
The browser run is test/audit-words-browser.test.ts, "alt-says-nothing", on test/fixtures/alt-says-nothing-red.html and alt-says-nothing-green.html.

Examples: a filename, a camera name, the src's own file name, one generic word (English or Danish, with or without a number) are
findings that name the alt; a real alt, an alt of several words that holds a generic one, an empty alt, no alt, role=presentation,
aria-hidden and a hidden image are not.
*/
import { afterEach, expect, test } from 'vitest'
import { altSaysNothing } from '../src/audit/basics-measures.ts'

class Fake {
  tagName = 'IMG'
  id = ''
  classList: string[] = []
  attrs = new Map<string, string>()
  visible = true
  hiddenAncestor = false
  constructor(alt: string | null, src = '/img/x.jpg') {
    if (alt !== null) this.attrs.set('alt', alt)
    this.attrs.set('src', src)
  }
  get parentElement() {
    return null
  }
  getAttribute(n: string) {
    return this.attrs.get(n) ?? null
  }
  closest() {
    return this.hiddenAncestor ? this : null
  }
  checkVisibility() {
    return this.visible
  }
  getBoundingClientRect() {
    return { x: 0, y: 0, width: 100, height: 60 }
  }
}

afterEach(() => {
  const g = globalThis as Record<string, unknown>
  delete g.document
})

const run = (imgs: Fake[]) => {
  const g = globalThis as Record<string, unknown>
  g.document = { documentElement: {} }
  return altSaysNothing({ querySelectorAll: () => imgs } as never)
}

test('red: a filename, a camera name, the src file name and a generic word are findings that name the alt', () => {
  const f = run([
    new Fake('acme-team-photo.png'),
    new Fake('IMG_0042'),
    new Fake('Hero banner', '/assets/hero-banner.webp?v=3'),
    new Fake('hero_banner', '/assets/hero-banner.webp'),
    new Fake('Screenshot'),
    new Fake('Skærmbillede 2'),
    new Fake('skaermbillede'),
    new Fake('Logo'),
    new Fake('  Foto  '),
    new Fake('Billede'),
    new Fake('Screenshot 2026-01-01 at 10.15.32'),
    new Fake('Hero'),
    new Fake('Team 2024 photo', '/img/team-2024-photo.webp'),
  ])
  expect(f.map((x) => x.message)).toEqual([
    'alt="acme-team-photo.png" is a filename',
    'alt="IMG_0042" is a filename',
    `alt="Hero banner" is the same as the src's file name (hero-banner.webp)`,
    `alt="hero_banner" is the same as the src's file name (hero-banner.webp)`,
    'alt="Screenshot" is only a generic word',
    'alt="Skærmbillede 2" is only a generic word',
    'alt="skaermbillede" is only a generic word',
    'alt="Logo" is only a generic word',
    'alt="Foto" is only a generic word',
    'alt="Billede" is only a generic word',
    'alt="Screenshot 2026-01-01 at 10.15.32" is a filename',
    'alt="Hero" is only a generic word',
    `alt="Team 2024 photo" is the same as the src's file name (team-2024-photo.webp)`,
  ])
  expect(f.every((x) => x.rule === 'alt-says-nothing' && x.error === true)).toBe(true)
})

test('green: a real alt, a generic word among others, an empty alt, no alt give nothing', () => {
  expect(
    run([
      new Fake('The Acme support team at the spring meeting'),
      new Fake('Screenshot of the Acme inbox with three open cases'),
      new Fake('Acme logo, a spring in a circle'),
      new Fake('Acme'),
      new Fake('Team at the spring meeting', '/img/team-at-the-spring-meeting.webp'),
      new Fake('Acme', "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/Acme'/>"),
      new Fake(''),
      new Fake('   '),
      new Fake(null),
    ]),
  ).toEqual([])
})

test('not read: role presentation or none, aria-hidden or hidden ancestors, an invisible image', () => {
  const pres = new Fake('Image')
  pres.attrs.set('role', 'presentation')
  const none = new Fake('Image')
  none.attrs.set('role', 'none')
  const hid = new Fake('Image')
  hid.hiddenAncestor = true
  const inv = new Fake('Image')
  inv.visible = false
  expect(run([pres, none, hid, inv])).toEqual([])
})
