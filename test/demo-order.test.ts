// The demo's section order is recorded (D-199). A section put in the middle of the page shifts
// every later section's screenshot by a fraction of a pixel and changes about 80 visual
// baselines (D-32); new sections go last. No browser: the page string is parsed in Node.
import { Window } from 'happy-dom'
import { describe, expect, test } from 'vitest'
import { demoPage } from '../demo/index.ts'

// The h2 of every top-level section of main, in page order, as on main. A new section goes at
// the end of this list in the same PR that adds it.
const DEMO_ORDER: readonly string[] = [
  'Beskeder',
  'Signaler',
  'Knapper og mærker',
  'Værktøjslinje',
  'Lister',
  'Tabeller',
  'Tabel med mange rækker',
  'Formular',
  'Tomt, henter og fejl',
  'Dialog og bekræftelse før sletning',
  'Toast, værktøjstip og ikoner',
  'Agentgodkendelse',
  'Forbind en agent',
  'Sider omkring log ind',
  'Log ind',
  'Små bevægelser',
  'Produktmærker',
  'Flervalg med søgning',
  'Menu og faner',
  'React-knap og dialog',
  'Valg fra liste',
  'Fejl med detaljer',
  'Topbjælke på telefon',
  'Tabel i fuld bredde',
  'Kompakt sidehoved',
]

function pageOrder(): string[] {
  const window = new Window()
  window.document.write(demoPage())
  const main = window.document.querySelector('main')
  if (!main) throw new Error('the demo page has no main')
  const order: string[] = []
  for (const child of Array.from(main.children)) {
    if (child.tagName !== 'SECTION') continue
    const h2 = child.querySelector('h2')
    if (h2) order.push((h2.textContent ?? '').trim())
  }
  window.close()
  return order
}

describe('demo section order (D-199)', () => {
  const page = pageOrder()

  test('the page has sections', () => {
    expect(page.length).toBeGreaterThan(0)
  })

  test('the recorded list is a prefix of the page: new sections go last', () => {
    for (const [i, name] of DEMO_ORDER.entries()) {
      if (page[i] === name) continue
      const where = page.indexOf(name)
      const reason =
        where === -1
          ? `is missing from the page (the page has "${page[i] ?? 'nothing'}" at position ${i + 1})`
          : `is at position ${where + 1} on the page, recorded at ${i + 1} (the page has "${page[i]}" there)`
      throw new Error(
        `demo section ${name} moved: new demo sections go last (D-32, AGENTS.md). It ${reason}.`,
      )
    }
  })

  test('a section after the recorded ones is added to DEMO_ORDER', () => {
    const extra = page.slice(DEMO_ORDER.length)
    expect(
      extra,
      `demo section ${extra.join(', ')} is not in DEMO_ORDER in test/demo-order.test.ts: add it at the end, in the same PR`,
    ).toEqual([])
  })
})
