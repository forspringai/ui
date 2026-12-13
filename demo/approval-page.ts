// The approval page (D-148): the partner review's eight points drawn from the kit, with invented data, in Danish and English.
// dist/demo/pages/approval.<lang>.html; a page of its own, kept off the components page so its look (and the visual baselines)
// stay as they are. The audit test runs on it at 390 and 1440, light and dark.
//
// 1 a plain heading and one sentence, the ids under "Tekniske detaljer" (approval({ details }))
// 2 who, when, expires in 7 days (approval's facts)
// 3 the warning that stored data changes (approval's effects, tone warning)
// 4 "Nyt 3" / "Ændret 2", one human line each (approval({ changes: { groups } }))
// 5 approve and put live / reject (approval's buttons)
// 6 who approves (segmented())
// 7 the versions, the one in production tagged, "Gå tilbage hertil" (revisions())
// 8 "Live nu" with "Fortryd" and the page's own words for the undo window (approval({ outcome: { label, undo: { until } } }))

import {
  approval,
  button,
  card,
  type Html,
  html,
  type Lang,
  revisions,
  segmented,
} from '../src/html.ts'

const W = {
  da: {
    h1: 'Godkendelser',
    lede: 'Ændringer, som Spring har gjort klar, og som venter på, at nogen godkender dem.',
    title: 'Spring vil opdatere appen Salg',
    summary:
      'Aftaler får et nyt felt, en ny visning og en ny handling, og tre ting ændres. Forslaget er klar til at gå i drift.',
    by: 'Maria Kexample',
    expires: 'om 7 dage',
    newLabel: 'Nyt',
    changedLabel: 'Ændret',
    // The partner's own sentences (answer of 10 Dec 2026), word for word: `line` is the whole sentence, `name` only the sort key.
    added: [
      { name: 'Aftale', line: 'Nyt felt på Aftale: Forventet lukket (dato).' },
      { name: 'Pipeline', line: 'Ny visning: Pipeline som tavle, sorteret efter fase.' },
      { name: 'Aftale', line: 'Ny handling: Marker aftale som tabt, med en grund.' },
    ],
    changed: [
      { name: 'Tilbud', line: 'Fasen "Tilbud" hedder nu "Tilbud sendt". 4 aftaler flytter med.' },
      { name: 'Aftale', line: 'Feltet "Pris" på Aftale hedder nu "Pris pr. måned".' },
      { name: 'Ret aftale', line: '"Ret aftale" ændrer nu kun de felter, du udfylder.' },
    ],
    effects: [
      {
        text: 'Ændrer gemte data: 4 aftaler flytter til fasen Tilbud sendt',
        tone: 'warning' as const,
      },
      { text: 'Kan fortrydes i op til 7 dage' },
    ],
    ids: [
      { label: 'Forslag', value: 'prop_7f3a91' },
      { label: 'Ændringssæt', value: 'cs_2041' },
      { label: 'App', value: 'app_sales' },
    ],
    approve: 'Godkend og sæt i drift',
    whoTitle: 'Hvem godkender',
    whoText: 'Gælder alle forslag til appen Salg.',
    whoLegend: 'Hvem må godkende',
    who: [
      { value: 'me', label: 'Kun mig' },
      { value: 'admins', label: 'Ejere og administratorer' },
      { value: 'anyone', label: 'Alle med adgang' },
    ],
    save: 'Gem',
    versions: 'Tidligere versioner',
    v: (n: number) => `Version ${n}`,
    vMeta: [
      'Mette Kexample · 10. dec. kl. 14.02',
      'Spring for Maria Kexample · 8. dec. kl. 09.41',
      'Jonas Hexample · 2. dec. kl. 16.10',
    ],
    after: 'Efter godkendelse',
    live: 'Live nu',
    until: 'Fortryd kan bruges i op til 7 dage, eller til en nyere version går i drift.',
    note: 'Ændringen er i drift.',
  },
  en: {
    h1: 'Approvals',
    lede: 'Changes Spring has prepared that wait for someone to approve them.',
    title: 'Spring wants to update the app Sales',
    summary:
      'Deals get a new field, a new view and a new action, and three things change. The proposal is ready to go live.',
    by: 'Maria Kexample',
    expires: 'in 7 days',
    newLabel: 'New',
    changedLabel: 'Changed',
    added: [
      { name: 'Deal', line: 'New field on Deal: Expected close (date).' },
      { name: 'Pipeline', line: 'New view: Pipeline as a board, sorted by stage.' },
      { name: 'Deal', line: 'New action: Mark deal as lost, with a reason.' },
    ],
    changed: [
      {
        name: 'Quote',
        line: 'The stage "Quote" is now called "Quote sent". 4 deals move with it.',
      },
      { name: 'Deal', line: 'The field "Price" on Deal is now called "Price per month".' },
      { name: 'Edit deal', line: '"Edit deal" now changes only the fields you fill in.' },
    ],
    effects: [
      {
        text: 'Changes stored data: 4 deals move to the stage Quote sent',
        tone: 'warning' as const,
      },
      { text: 'Can be undone for up to 7 days' },
    ],
    ids: [
      { label: 'Proposal', value: 'prop_7f3a91' },
      { label: 'Change set', value: 'cs_2041' },
      { label: 'App', value: 'app_sales' },
    ],
    approve: 'Approve and put live',
    whoTitle: 'Who approves',
    whoText: 'Applies to every proposal for the app Sales.',
    whoLegend: 'Who may approve',
    who: [
      { value: 'me', label: 'Only me' },
      { value: 'admins', label: 'Owners and admins' },
      { value: 'anyone', label: 'Anyone with access' },
    ],
    save: 'Save',
    versions: 'Earlier versions',
    v: (n: number) => `Version ${n}`,
    vMeta: [
      'Mette Kexample · 10 Dec, 14:02',
      'Spring for Maria Kexample · 8 Dec, 09:41',
      'Jonas Hexample · 2 Dec, 16:10',
    ],
    after: 'After approval',
    live: 'Live now',
    until: 'Undo works for up to 7 days, or until a newer version goes live.',
    note: 'The change is live.',
  },
} as const

const FIELDS = { csrf: 'demo', proposal: 'prop_7f3a91' }

// The demo is drawn in Danish and English only; Spanish is in the kit's tables, not in the demo pages.
export function approvalPageBody(lang: Exclude<Lang, 'es'>): Html {
  const w = W[lang]
  const common = {
    lang,
    agent: 'Spring',
    onBehalfOf: w.by,
    headingLevel: 2 as const,
    title: w.title,
    summary: w.summary,
    changes: {
      groups: [
        { label: w.newLabel, items: [...w.added] },
        { label: w.changedLabel, items: [...w.changed] },
      ],
    },
    effects: [...w.effects],
    details: { items: [...w.ids] },
    approve: { label: w.approve, action: '#', fields: FIELDS },
    reject: { action: '#', fields: FIELDS },
  }
  const waiting = approval({
    ...common,
    id: 'proposal-2041',
    expires: { at: new Date(Date.UTC(2026, 11, 17, 13, 0)), label: w.expires },
  })
  const who = card(
    html`<h2>${w.whoTitle}</h2><p>${w.whoText}</p><form method="post" action="#"><input type="hidden" name="csrf" value="demo">${segmented({ name: 'approver', legend: w.whoLegend, value: 'admins', options: [...w.who] })}<div class="actions">${button({ label: w.save, variant: 'ghost' })}</div></form>`,
  )
  const history = html`<section><h2>${w.versions}</h2>${revisions({
    lang,
    id: 'versions',
    items: [
      { title: w.v(12), meta: w.vMeta[0], current: true },
      {
        title: w.v(11),
        meta: w.vMeta[1],
        restore: { action: '#', fields: { csrf: 'demo', version: '11' } },
      },
      {
        title: w.v(10),
        meta: w.vMeta[2],
        restore: { action: '#', fields: { csrf: 'demo', version: '10' } },
      },
    ],
  })}</section>`
  const live = approval({
    ...common,
    id: 'proposal-2040',
    headingLevel: 3,
    outcome: {
      status: 'approved',
      label: w.live,
      at: new Date(Date.UTC(2026, 11, 10, 13, 2)),
      undo: { action: '#', fields: FIELDS, until: w.until },
      note: w.note,
    },
  })
  return html`<h1>${w.h1}</h1><p class="lede">${w.lede}</p>${waiting}${who}${history}<section><h2>${w.after}</h2>${live}</section>`
}
