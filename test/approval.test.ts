// Agent approval, diff and "why it did that" (D-24): the markup a person decides on with no script
// (POST forms with their fields, a closed details), the words in both languages and the same words
// as Spring's Slack cards, the "+k more" count, escaping, and the React wrappers drawing the same bytes.

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import {
  type ApprovalOptions,
  approval,
  type DiffOptions,
  diff,
  type ExplainOptions,
  explain,
} from '../src/html.ts'
import { Approval, Diff, Explain } from '../src/react.ts'

const REMINDERS: ApprovalOptions = {
  lang: 'en',
  id: 'approve-reminders',
  agent: 'Spring',
  onBehalfOf: 'Maria (Finance)',
  title: 'Spring wants to send 14 payment reminders',
  summary: 'Spring prepared reminders for overdue invoices and is waiting for approval.',
  expires: new Date(Date.UTC(2026, 10, 12, 13, 0)),
  why: {
    text: 'Invoices are 14+ days overdue.',
    links: [
      { label: 'the skill Chase overdue invoices, step 3', href: '/skills/chase-overdue#step-3' },
    ],
  },
  changes: {
    items: [
      ['Acme Nord ApS #2041', '33 days', '12,400 kr.'],
      ['Bager Holmen ApS #2038', '21 days', '3,150 kr.'],
      ['Ølstue Globex #2044', '16 days', '8,720 kr.'],
    ],
    total: 14,
    moreHref: '/requests/r-1/items',
  },
  effects: [
    { text: 'Sends 14 emails from finance@' },
    { text: "Can't be undone", tone: 'warning' },
    { text: 'Nothing is charged' },
  ],
  approve: {
    label: 'Approve and send',
    action: '/requests/r-1/approve',
    fields: { csrf: 'tok-1', request: 'r-1' },
  },
  edit: { href: '/requests/r-1/edit' },
  reject: { action: '/requests/r-1/reject', fields: { csrf: 'tok-1', request: 'r-1' } },
  draftHref: '/requests/r-1/draft',
}

const evil = `x" onfocus="alert(1)<script>`
const clean = (out: string) => {
  expect(out).not.toContain('<script>')
  expect(out).not.toContain('" onfocus="')
  expect(out).not.toMatch(/="[^"]*"[^ >/]/)
}

describe('approval()', () => {
  const h = String(approval(REMINDERS))

  test('a section labelled by its heading: who asks, what, and a waiting line', () => {
    expect(h).toMatch(
      /^<section class="approval" id="approve-reminders" aria-labelledby="approve-reminders-title"><p class="approval-kicker"><span class="approval-agent">Spring<\/span> · Waiting for approval<\/p><h2 class="approval-title" id="approve-reminders-title">Spring wants to send 14 payment reminders<\/h2>/,
    )
    expect(h).toContain(
      '<p class="approval-summary">Spring prepared reminders for overdue invoices and is waiting for approval.</p>',
    )
    expect(String(approval({ ...REMINDERS, headingLevel: 3 }))).toContain(
      '<h3 class="approval-title" id="approve-reminders-title">',
    )
  })

  test("the facts are a description list in Spring's words: Asked by … via Spring, Expires, Why, What changes, What it does", () => {
    expect(h).toContain(
      '<dl class="approval-facts"><div><dt>Asked by</dt><dd>Maria (Finance) via Spring</dd></div>',
    )
    expect(h).toContain(
      '<div><dt>Expires</dt><dd><time datetime="2026-11-12T13:00:00.000Z">12 Nov 2026, 14:00</time></dd></div>',
    )
    expect(h).toContain(
      '<div><dt>Why</dt><dd>Invoices are 14+ days overdue. <span class="agent-follows">Follows <a href="/skills/chase-overdue#step-3">the skill Chase overdue invoices, step 3</a></span></dd></div>',
    )
    expect(h).toContain('<dt>What changes</dt>')
    expect(h).toContain(
      '<dt>What it does</dt><dd><ul class="approval-effects"><li>Sends 14 emails from finance@</li><li class="warning"><strong>Can&#39;t be undone</strong></li><li>Nothing is charged</li></ul>',
    )
    const order = ['Asked by', 'Expires', 'Why', 'What changes', 'What it does'].map((w) =>
      h.indexOf(`<dt>${w}</dt>`),
    )
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  test('the first three items, their parts with · between, then +11 more linked', () => {
    expect(h).toContain(
      '<ul class="approval-changes"><li><span class="approval-item-name">Acme Nord ApS #2041</span> · 33 days · 12,400 kr.</li>',
    )
    expect(h).toContain(
      '<li class="approval-more"><a href="/requests/r-1/items">+11 more</a></li></ul>',
    )
    expect(h.match(/<li>/g)?.length).toBe(3 + 2)
  })

  test('+k more is the total less what is drawn, and absent when everything shows', () => {
    const items = ['a', 'b', 'c', 'd', 'e']
    const count = (o: Partial<ApprovalOptions['changes']>) =>
      /\+(\d+) more/.exec(String(approval({ ...REMINDERS, changes: { items, ...o } })))?.[1]
    expect(count({})).toBe('2')
    expect(count({ show: 5 })).toBeUndefined()
    expect(count({ show: 1 })).toBe('4')
    expect(count({ total: 40 })).toBe('37')
    expect(count({ items: ['a'], total: 14 })).toBe('13')
    expect(count({ items: [], total: 3 })).toBe('3')
    const plain = String(approval({ ...REMINDERS, changes: { items, moreHref: undefined } }))
    expect(plain).toContain('<li class="approval-more">+2 more</li>')
    expect(String(approval({ ...REMINDERS, changes: { items: [] } }))).toContain(
      '<dd><p>Nothing changes.</p></dd>',
    )
  })

  test('approve and reject are POST forms with their hidden fields; edit and the draft are links; one row', () => {
    expect(h).toContain(
      '<div class="approval-actions"><form method="post" action="/requests/r-1/approve"><input type="hidden" name="csrf" value="tok-1"><input type="hidden" name="request" value="r-1"><button type="submit" aria-describedby="approve-reminders-title">Approve and send</button></form><a class="button ghost" href="/requests/r-1/edit" aria-describedby="approve-reminders-title">Edit first</a><form method="post" action="/requests/r-1/reject"><input type="hidden" name="csrf" value="tok-1"><input type="hidden" name="request" value="r-1"><button type="submit" class="ghost" aria-describedby="approve-reminders-title">Reject</button></form><a class="go" href="/requests/r-1/draft">See the draft</a></div>',
    )
    const bare = String(
      approval({
        ...REMINDERS,
        approve: { action: '/a' },
        edit: undefined,
        reject: undefined,
        draftHref: undefined,
      }),
    )
    expect(bare).toContain(
      '<div class="approval-actions"><form method="post" action="/a"><button type="submit" aria-describedby="approve-reminders-title">Approve</button></form></div>',
    )
  })

  test('an outcome replaces the buttons and the expiry, as a signal with words', () => {
    const at = new Date(Date.UTC(2026, 10, 11, 13, 2))
    const done = String(
      approval({
        ...REMINDERS,
        outcome: { status: 'approved', by: 'Petra Example', at, note: 'The reminders are sent.' },
      }),
    )
    expect(done).not.toContain('<form')
    expect(done).not.toContain('<button')
    expect(done).not.toContain('Expires')
    expect(done).not.toContain('Waiting for approval')
    expect(done).toContain(
      '<div class="approval-outcome"><p><span class="signal ok"><span class="signal-mark ok" aria-hidden="true"></span><span>Approved by Petra Example · <time datetime="2026-11-11T13:02:00.000Z">11 Nov 2026, 14:02</time></span></span></p><p>The reminders are sent.</p></div></section>',
    )
    expect(
      String(approval({ ...REMINDERS, outcome: { status: 'rejected', by: 'Maria' } })),
    ).toContain(
      '<span class="signal off"><span class="signal-mark off" aria-hidden="true"></span><span>Rejected by Maria</span></span>',
    )
    // Nobody decided an expired request, so it names no one.
    expect(
      String(approval({ ...REMINDERS, outcome: { status: 'expired', by: 'x', at: 'yesterday' } })),
    ).toContain(
      '<span class="signal warn"><span class="signal-mark warn" aria-hidden="true"></span><span>Expired yesterday</span></span>',
    )
  })

  test('Danish words', () => {
    const da = String(
      approval({
        ...REMINDERS,
        lang: 'da',
        onBehalfOf: 'Maria (Økonomi)',
        approve: { action: '/a' },
        edit: { href: '/e' },
        reject: { action: '/r' },
        why: {
          text: 'Fakturaerne er forfaldne.',
          links: [
            { label: 'A', href: '/a' },
            { label: 'B', href: '/b' },
            { label: 'C', href: '/c' },
          ],
        },
      }),
    )
    expect(da).toContain('Spring</span> · Venter på godkendelse</p>')
    expect(da).toContain('<dt>Anmodet af</dt><dd>Maria (Økonomi) via Spring</dd>')
    expect(da).toContain(
      '<dt>Udløber</dt><dd><time datetime="2026-11-12T13:00:00.000Z">12. nov. 2026, 14.00</time></dd>',
    )
    expect(da).toContain(
      '<dt>Hvorfor</dt><dd>Fakturaerne er forfaldne. <span class="agent-follows">Følger <a href="/a">A</a>, <a href="/b">B</a> og <a href="/c">C</a></span>',
    )
    for (const w of [
      '<dt>Hvad ændres</dt>',
      '<dt>Hvad det gør</dt>',
      '+11 flere',
      '>Godkend</button>',
      '>Ret først</a>',
      '>Afvis</button>',
      '>Se udkastet</a>',
    ])
      expect(da).toContain(w)
    const done = String(
      approval({
        ...REMINDERS,
        lang: 'da',
        outcome: { status: 'approved', by: 'Mette', at: new Date(Date.UTC(2026, 10, 4, 9, 41)) },
      }),
    )
    expect(done).toContain('<span>Godkendt af Mette · <time')
    expect(
      String(approval({ ...REMINDERS, lang: 'da', outcome: { status: 'rejected' } })),
    ).toContain('Afvist</span>')
    expect(
      String(approval({ ...REMINDERS, lang: 'da', outcome: { status: 'expired' } })),
    ).toContain('Udløbet</span>')
  })

  test("an expiry in the caller's words, with or without its moment", () => {
    expect(String(approval({ ...REMINDERS, expires: 'in 2 hours' }))).toContain(
      '<dt>Expires</dt><dd>in 2 hours</dd>',
    )
    expect(
      String(
        approval({
          ...REMINDERS,
          expires: { at: new Date(Date.UTC(2026, 0, 1)), label: 'tomorrow' },
        }),
      ),
    ).toContain('<dd><time datetime="2026-01-01T00:00:00.000Z">tomorrow</time></dd>')
  })

  test('escapes everything it is given, and drops a javascript: href', () => {
    const out = String(
      approval({
        lang: 'en',
        id: evil,
        agent: evil,
        onBehalfOf: evil,
        title: evil,
        summary: evil,
        expires: evil,
        why: { text: evil, links: [{ label: evil, href: 'javascript:alert(1)' }] },
        changes: { items: [[evil, evil], evil], total: 9, moreHref: evil },
        effects: [{ text: evil, tone: 'danger' }],
        approve: { label: evil, action: evil, fields: { [evil]: evil } },
        edit: { label: evil, href: evil },
        reject: { label: evil, action: evil, fields: { [evil]: evil } },
        draftHref: 'javascript:alert(1)',
      }),
    )
    clean(out)
    expect(out).not.toContain('javascript:')
    expect(out).toContain(
      '<h2 class="approval-title" id="x&quot; onfocus=&quot;alert(1)&lt;script&gt;-title">x&quot; onfocus=&quot;alert(1)&lt;script&gt;</h2>',
    )
    clean(
      String(
        approval({ ...REMINDERS, outcome: { status: 'approved', by: evil, at: evil, note: evil } }),
      ),
    )
  })
})

describe('diff()', () => {
  const BRIEF: DiffOptions = {
    lang: 'en',
    label: 'Channel #finance',
    fields: [
      { label: 'Owners', before: 'Maria', after: 'Maria, Jonas' },
      { label: 'Procedures', after: 'Chase overdue invoices' },
    ],
    lines: [
      { kind: 'same', text: 'Answer in Danish.' },
      { kind: 'removed', text: 'Never send anything to customers.' },
      { kind: 'added', text: 'Reminders go out only after approval.' },
    ],
  }
  const h = String(diff(BRIEF))

  test('fields are a table of field, before and after; a missing value is None', () => {
    expect(h).toMatch(
      /^<figure class="diff"><figcaption class="diff-label">Channel #finance<\/figcaption><div class="table-wrap" role="region" aria-label="Channel #finance" tabindex="0">/,
    )
    expect(h).toContain(
      '<thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>',
    )
    expect(h).toContain(
      '<tr><td><span class="diff-field">Owners</span></td><td>Maria</td><td>Maria, Jonas</td></tr>',
    )
    expect(h).toContain(
      '<tr><td><span class="diff-field">Procedures</span></td><td><span class="diff-none">None</span></td><td>Chase overdue invoices</td></tr>',
    )
  })

  test('added and removed lines carry a sign and the words, not colour alone', () => {
    expect(h).toContain(
      '<li class="diff-line"><span class="diff-sign" aria-hidden="true"></span><span class="diff-text">Answer in Danish.</span></li>',
    )
    expect(h).toContain(
      '<li class="diff-line removed"><span class="diff-sign" data-mono aria-hidden="true">−</span><del class="diff-text"><span class="visually-hidden">Removed: </span>Never send anything to customers.</del></li>',
    )
    expect(h).toContain(
      '<li class="diff-line added"><span class="diff-sign" data-mono aria-hidden="true">+</span><ins class="diff-text"><span class="visually-hidden">Added: </span>Reminders go out only after approval.</ins></li>',
    )
  })

  test('Danish words, and lines alone with no caption', () => {
    const da = String(diff({ ...BRIEF, lang: 'da' }))
    for (const w of [
      '>Felt</th>',
      '>Før</th>',
      '>Efter</th>',
      '>Ingen</span>',
      '>Fjernet: </span>',
      '>Tilføjet: </span>',
    ])
      expect(da).toContain(w)
    const lines = String(diff({ lang: 'da', lines: BRIEF.lines }))
    expect(lines).toMatch(/^<figure class="diff"><ul class="diff-lines">/)
    expect(lines).not.toContain('<table')
  })

  test('escapes everything it is given', () => {
    const out = String(
      diff({
        lang: 'en',
        label: evil,
        fields: [{ label: evil, before: evil, after: evil }],
        lines: [
          { kind: 'added', text: evil },
          { kind: 'removed', text: evil },
          { kind: 'same', text: evil },
        ],
      }),
    )
    clean(out)
  })
})

describe('explain()', () => {
  const TRAIL: ExplainOptions = {
    lang: 'en',
    agent: 'Spring',
    steps: [
      {
        text: 'Found 14 invoices more than 14 days overdue',
        used: { label: 'e-conomic: open invoices', href: '/sources/economic' },
        at: new Date(Date.UTC(2026, 10, 11, 8, 2)),
      },
      {
        text: 'Checked that no customer agreed a later payment',
        used: { label: 'customer notes' },
      },
      { text: 'Wrote a reminder to each', at: '08:05' },
    ],
    follows: [
      { label: 'the skill Chase overdue invoices, step 3', href: '/skills/chase-overdue#step-3' },
    ],
  }
  const h = String(explain(TRAIL))

  test("a closed details titled with the agent's name, the steps an ordered list", () => {
    expect(h).toMatch(
      /^<details class="explain"><summary>Why Spring did this<\/summary><div class="explain-body"><ol class="explain-steps"><li>/,
    )
    expect(h).not.toMatch(/<details[^>]* open/)
    expect(h.match(/<li>/g)).toHaveLength(3)
    expect(String(explain({ ...TRAIL, lang: 'da', agent: 'Hugo' }))).toContain(
      '<summary>Hvorfor Hugo gjorde det</summary>',
    )
  })

  test('each step: what it did, what it used (linked when it can be opened), and when', () => {
    expect(h).toContain(
      '<li><span class="explain-text">Found 14 invoices more than 14 days overdue</span><span class="explain-meta">Based on <a href="/sources/economic">e-conomic: open invoices</a> · <time datetime="2026-11-11T08:02:00.000Z">09:02</time></span></li>',
    )
    expect(h).toContain(
      '<li><span class="explain-text">Checked that no customer agreed a later payment</span><span class="explain-meta">Based on customer notes</span></li>',
    )
    expect(h).toContain(
      '<li><span class="explain-text">Wrote a reminder to each</span><span class="explain-meta">08:05</span></li>',
    )
    expect(h).toContain(
      '<p class="explain-follows"><span class="agent-follows">Follows <a href="/skills/chase-overdue#step-3">the skill Chase overdue invoices, step 3</a></span></p></div></details>',
    )
    const da = String(explain({ ...TRAIL, lang: 'da' }))
    expect(da).toContain('Ud fra <a')
    expect(da).toContain('>09.02</time>')
    expect(da).toContain('Følger <a')
  })

  test('escapes everything it is given', () => {
    const out = String(
      explain({
        lang: 'en',
        agent: evil,
        steps: [{ text: evil, used: { label: evil, href: 'javascript:alert(1)' }, at: evil }],
        follows: [{ label: evil, href: evil }],
      }),
    )
    clean(out)
    expect(out).not.toContain('javascript:')
  })

  test('inside an approval, after the facts and before the buttons', () => {
    const a = String(approval({ ...REMINDERS, explain: explain(TRAIL) }))
    expect(a.indexOf('</dl>')).toBeLessThan(a.indexOf('<details class="explain">'))
    expect(a.indexOf('</details>')).toBeLessThan(a.indexOf('<div class="approval-actions">'))
  })
})

describe("React wrappers draw the helpers' bytes", () => {
  test.each([
    REMINDERS,
    {
      ...REMINDERS,
      lang: 'da' as const,
      title: `a"<b>'c`,
      explain: explain({ lang: 'da', agent: 'Spring', steps: [{ text: 'x' }] }),
    },
    {
      ...REMINDERS,
      outcome: { status: 'approved' as const, by: 'Peter', at: new Date(Date.UTC(2026, 10, 11)) },
    },
  ])('Approval %#', (o) => {
    expect(renderToStaticMarkup(createElement(Approval, o))).toBe(String(approval(o)))
  })

  test('Diff and Explain', () => {
    const d: DiffOptions = {
      lang: 'da',
      label: 'Brief',
      fields: [{ label: 'Ejere', before: 'A', after: 'B' }],
      lines: [{ kind: 'added', text: '<x>' }],
    }
    expect(renderToStaticMarkup(createElement(Diff, d))).toBe(String(diff(d)))
    const e: ExplainOptions = {
      lang: 'en',
      agent: 'Spring',
      steps: [{ text: 'Read', used: { label: 'a', href: '/a' } }],
      follows: [{ label: 's', href: '/s' }],
    }
    expect(renderToStaticMarkup(createElement(Explain, e))).toBe(String(explain(e)))
  })
})

// D-148: the approval page partner review's kit parts. A plain heading and one sentence stay in view; the technical ids fold away.
describe('approval({ details }) (D-148)', () => {
  const DETAILS = {
    items: [
      { label: 'Proposal', value: 'prop_7f3a' },
      { label: 'Change set', value: 'cs_2041' },
    ],
  }

  test('a closed details after the facts and before the buttons, ids in code, the heading and summary still in view', () => {
    const a = String(approval({ ...REMINDERS, details: DETAILS }))
    expect(a).toContain(
      '<details class="approval-details"><summary>Technical details</summary><dl class="approval-details-list"><div><dt>Proposal</dt><dd><code>prop_7f3a</code></dd></div><div><dt>Change set</dt><dd><code>cs_2041</code></dd></div></dl></details>',
    )
    expect(a).not.toMatch(/<details[^>]* open/)
    expect(a.indexOf('<dl class="approval-facts">')).toBeLessThan(
      a.indexOf('<details class="approval-details">'),
    )
    expect(a.indexOf('<details class="approval-details">')).toBeLessThan(
      a.indexOf('<div class="approval-actions">'),
    )
    // the heading and the sentence come before it, outside the fold
    expect(a.indexOf('<p class="approval-summary">')).toBeLessThan(a.indexOf('<details'))
  })

  test("after an explain trail, and kept once decided; Danish words; a label of the caller's own", () => {
    const a = String(
      approval({
        ...REMINDERS,
        explain: explain({ lang: 'en', agent: 'Spring', steps: [{ text: 'x' }] }),
        details: DETAILS,
      }),
    )
    expect(a.indexOf('<details class="explain">')).toBeLessThan(
      a.indexOf('<details class="approval-details">'),
    )
    const done = String(
      approval({ ...REMINDERS, details: DETAILS, outcome: { status: 'approved' } }),
    )
    expect(done.indexOf('<details class="approval-details">')).toBeLessThan(
      done.indexOf('<div class="approval-outcome">'),
    )
    expect(String(approval({ ...REMINDERS, lang: 'da', details: DETAILS }))).toContain(
      '<summary>Tekniske detaljer</summary>',
    )
    expect(String(approval({ ...REMINDERS, details: { ...DETAILS, label: 'Ids' } }))).toContain(
      '<summary>Ids</summary>',
    )
    expect(String(approval({ ...REMINDERS, details: { items: [] } }))).not.toContain('<details')
    expect(String(approval(REMINDERS))).not.toContain('approval-details')
  })

  test('escapes everything', () => {
    clean(
      String(
        approval({ ...REMINDERS, details: { label: evil, items: [{ label: evil, value: evil }] } }),
      ),
    )
  })
})

// D-148: "Nyt 3", "Ændret 3": what changes, grouped, one sentence per change. The sentence is the whole line: it already names the
// thing, so the kit draws `line` alone; `name` is only the caller's key for grouping and sorting, never drawn. The group's count is
// its number of items (or the caller's `total`); the kit never counts inside a sentence. The flat `items` stays the simple case.
const NEW_DA = [
  { name: 'Aftale', line: 'Nyt felt på Aftale: Forventet lukket (dato).' },
  { name: 'Pipeline', line: 'Ny visning: Pipeline som tavle, sorteret efter fase.' },
  { name: 'Aftale', line: 'Ny handling: Marker aftale som tabt, med en grund.' },
]
const CHANGED_DA = [
  { name: 'Tilbud', line: 'Fasen "Tilbud" hedder nu "Tilbud sendt". 4 aftaler flytter med.' },
  { name: 'Aftale', line: 'Feltet "Pris" på Aftale hedder nu "Pris pr. måned".' },
  { name: 'Ret aftale', line: '"Ret aftale" ændrer nu kun de felter, du udfylder.' },
]

describe('approval({ changes: { groups } }) (D-148)', () => {
  const GROUPS: ApprovalOptions['changes'] = {
    groups: [
      { label: 'Nyt', items: NEW_DA },
      { label: 'Ændret', items: CHANGED_DA },
      { label: 'Fjernet', items: [] },
    ],
  }
  const a = String(approval({ ...REMINDERS, lang: 'da', id: 'p-1', changes: GROUPS }))
  const h0 = String(approval(REMINDERS))

  test('one labelled box per group with its count, each change its sentence alone, under Hvad ændres', () => {
    expect(a).toContain(
      '<dt>Hvad ændres</dt><dd><div class="approval-groups"><div class="approval-group"><p class="approval-group-label" id="p-1-changes-0">Nyt <span class="approval-group-count">3</span></p><ul class="approval-changes" aria-labelledby="p-1-changes-0"><li>Nyt felt på Aftale: Forventet lukket (dato).</li><li>Ny visning: Pipeline som tavle, sorteret efter fase.</li><li>Ny handling: Marker aftale som tabt, med en grund.</li></ul></div>',
    )
    expect(a).toContain(
      '<p class="approval-group-label" id="p-1-changes-1">Ændret <span class="approval-group-count">3</span></p><ul class="approval-changes" aria-labelledby="p-1-changes-1"><li>Fasen &quot;Tilbud&quot; hedder nu &quot;Tilbud sendt&quot;. 4 aftaler flytter med.</li><li>Feltet &quot;Pris&quot; på Aftale hedder nu &quot;Pris pr. måned&quot;.</li><li>&quot;Ret aftale&quot; ændrer nu kun de felter, du udfylder.</li></ul></div></div></dd>',
    )
    // an empty group is left out, not drawn as "0"
    expect(a).not.toContain('Fjernet')
  })

  test("the name is never drawn: not before the line, not as a heading; the count is the items', never read from a sentence", () => {
    const one = String(
      approval({
        ...REMINDERS,
        lang: 'da',
        id: 'p-1',
        changes: {
          groups: [{ label: 'Ændret', items: [{ name: 'Tilbud', line: CHANGED_DA[0]!.line }] }],
        },
      }),
    )
    expect(one).toContain('Ændret <span class="approval-group-count">1</span>')
    expect(one).not.toContain('>Tilbud<')
    expect(one).not.toContain('approval-item-name')
    expect(
      String(
        approval({
          ...REMINDERS,
          id: 'p-1',
          changes: { groups: [{ label: 'New', items: [{ line: 'A line with no name.' }] }] },
        }),
      ),
    ).toContain('<li>A line with no name.</li>')
  })

  test("a group's total beyond the items drawn: the count is the total, then +k more, linked", () => {
    const g = String(
      approval({
        ...REMINDERS,
        id: 'p-1',
        changes: {
          groups: [
            { label: 'Changed', items: [{ line: 'x' }], total: 1248, moreHref: '/p/1/changed' },
          ],
        },
      }),
    )
    expect(g).toContain('Changed <span class="approval-group-count">1,248</span>')
    expect(g).toContain('<li class="approval-more"><a href="/p/1/changed">+1247 more</a></li>')
    const da = String(
      approval({
        ...REMINDERS,
        lang: 'da',
        id: 'p-1',
        changes: { groups: [{ label: 'Ændret', items: [{ line: 'x' }], total: 1248 }] },
      }),
    )
    expect(da).toContain('Ændret <span class="approval-group-count">1.248</span>')
    expect(da).toContain('<li class="approval-more">+1247 flere</li>')
  })

  test('no group with anything in it: Nothing changes', () => {
    expect(String(approval({ ...REMINDERS, changes: { groups: [] } }))).toContain(
      '<dd><p>Nothing changes.</p></dd>',
    )
    expect(
      String(approval({ ...REMINDERS, changes: { groups: [{ label: 'New', items: [] }] } })),
    ).toContain('<dd><p>Nothing changes.</p></dd>')
  })

  test('the flat items list still draws as before', () => {
    expect(h0).toContain(
      '<ul class="approval-changes"><li><span class="approval-item-name">Acme Nord ApS #2041</span> · 33 days · 12,400 kr.</li>',
    )
  })

  test('escapes everything', () => {
    clean(
      String(
        approval({
          ...REMINDERS,
          id: evil,
          changes: {
            groups: [
              { label: evil, items: [{ name: evil, line: evil }], total: 9, moreHref: evil },
            ],
          },
        }),
      ),
    )
  })
})

// D-148: "Live nu" with "Fortryd" after it: a POST form that works with no script, the button the kit's own.
describe('approval({ outcome: { undo } }) (D-148)', () => {
  const at = new Date(Date.UTC(2026, 11, 10, 13, 2))
  const live = String(
    approval({
      ...REMINDERS,
      outcome: {
        status: 'approved',
        label: 'Live now',
        at,
        undo: { action: '/p/1/undo', fields: { csrf: 'tok-1' } },
        note: 'You can undo for 30 minutes.',
      },
    }),
  )

  test('the green line, then Undo as a ghost small kit button in a POST form, the note under them', () => {
    expect(live).toContain(
      '<div class="approval-outcome"><div class="approval-outcome-line"><p><span class="signal ok"><span class="signal-mark ok" aria-hidden="true"></span><span>Live now <time datetime="2026-12-10T13:02:00.000Z">10 Dec 2026, 14:02</time></span></span></p><form method="post" action="/p/1/undo"><input type="hidden" name="csrf" value="tok-1"><button class="ghost small" type="submit" aria-describedby="approve-reminders-title">Undo</button></form></div><p>You can undo for 30 minutes.</p></div>',
    )
  })

  test("the label replaces the status word only; by still follows; Danish Fortryd; a label of the caller's own", () => {
    expect(
      String(
        approval({ ...REMINDERS, outcome: { status: 'approved', label: 'Live', by: 'Mette' } }),
      ),
    ).toContain('<span>Live by Mette</span>')
    const da = String(
      approval({
        ...REMINDERS,
        lang: 'da',
        outcome: { status: 'approved', label: 'Live nu', undo: { action: '/u' } },
      }),
    )
    expect(da).toContain('<span>Live nu</span>')
    expect(da).toContain('>Fortryd</button>')
    expect(
      String(
        approval({
          ...REMINDERS,
          outcome: { status: 'approved', undo: { action: '/u', label: 'Take it back' } },
        }),
      ),
    ).toContain('>Take it back</button>')
  })

  test("the undo window in the page's words under the line, before the note; the kit computes no window", () => {
    const da = String(
      approval({
        ...REMINDERS,
        lang: 'da',
        outcome: {
          status: 'approved',
          label: 'Live nu',
          undo: {
            action: '/u',
            until: 'Fortryd kan bruges i op til 7 dage, eller til en nyere version går i drift.',
          },
          note: 'Ændringen er i drift.',
        },
      }),
    )
    expect(da).toContain(
      '<form method="post" action="/u"><button class="ghost small" type="submit" aria-describedby="approve-reminders-title">Fortryd</button></form></div><p class="approval-undo-until">Fortryd kan bruges i op til 7 dage, eller til en nyere version går i drift.</p><p>Ændringen er i drift.</p></div>',
    )
    expect(
      String(approval({ ...REMINDERS, outcome: { status: 'approved', undo: { action: '/u' } } })),
    ).not.toContain('approval-undo-until')
    // no undo drawn, so no window either
    expect(
      String(
        approval({
          ...REMINDERS,
          outcome: { status: 'rejected', undo: { action: '/u', until: '7 days' } },
        }),
      ),
    ).not.toContain('7 days')
    clean(
      String(
        approval({
          ...REMINDERS,
          outcome: { status: 'approved', undo: { action: '/u', until: evil } },
        }),
      ),
    )
  })

  test('no undo on a rejected or expired request, and none unless asked', () => {
    expect(
      String(approval({ ...REMINDERS, outcome: { status: 'rejected', undo: { action: '/u' } } })),
    ).not.toContain('<form')
    expect(
      String(approval({ ...REMINDERS, outcome: { status: 'expired', undo: { action: '/u' } } })),
    ).not.toContain('<form')
    expect(String(approval({ ...REMINDERS, outcome: { status: 'approved' } }))).not.toContain(
      'approval-outcome-line',
    )
  })

  test('escapes everything and drops a javascript: action', () => {
    const out = String(
      approval({
        ...REMINDERS,
        outcome: {
          status: 'approved',
          label: evil,
          undo: { label: evil, action: 'javascript:alert(1)', fields: { [evil]: evil } },
        },
      }),
    )
    clean(out)
    expect(out).not.toContain('javascript:')
  })
})
