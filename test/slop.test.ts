// ai-slop (D-100): each pattern finds its phrase, and plain sentences near it are left alone. The examples are invented.
import { describe, expect, test } from 'vitest'
import { findSlop, SLOP_RULES } from '../src/audit/slop.ts'

const ids = (text: string, lang: string) => findSlop(text, lang, 50).map((h) => h.id)

describe('English', () => {
  const hits: [string, string][] = [
    ['em-dash', 'We build it — you run it.'],
    ['spaced-dash', 'We build it – you run it.'],
    ['not-x-but-y', "It's not just a website, it's a growth engine."],
    ['not-x-but-y', "This is not about tools. It's about results."],
    ['not-just-but', 'Not just faster, but also cheaper.'],
    ['x-not-y', 'We sell results, not promises.'],
    ['x-not-y', 'Software built around the way you work, not a standard system.'], // the English of Peter\'s Freetrailer lines, 11 Dec
    ['x-not-y', 'Software built around the way you work, not a standard system'], // no full stop at the end of the block
    ['x-not-y', 'It runs in the daily work, not as a project on the side.'], // "not as" with a longer tail
    ['x-not-y', 'We are a partner, not as a supplier.'],
    ['no-x-no-y', 'No setup, no config, no hassle.'],
    ['in-todays', "In today's fast-paced world, data matters."],
    ['in-a-world', 'In a world where every click counts.'],
    ['lets-dive', "Let's dive in."],
    ['heres-the-thing', "Here's the thing: nobody reads it."],
    ['thats-the-power', "That's the power of automation."],
    ['whether-youre', "Whether you're a bakery or a law firm, it works."],
    ['worth-noting', "It's worth noting that prices vary."],
    ['hope-this-helps', 'I hope this helps!'],
    ['ai-word', 'Delve into a seamless experience.'],
    ['unlock', 'Unlock the full potential of your data.'], // D-127: its own rule now
  ]
  test.each(hits)('%s: %s', (id, text) => expect(ids(text, 'en')).toContain(id))
  const clean = [
    'We build the site and you run it.',
    'Prices start at 1.000 kr. a month, 9–17 on weekdays.',
    'Not every page needs a form.',
    'The order is not ready yet.',
    'Whether it rains is not up to us.',
    'No card needed.',
    'We send nothing, not as a parcel, but by mail.', // the contrast sentence goes on: not the trailing cadence
    'We did not send it as a parcel.',
    'We will not do it as quickly as you want.',
  ]
  test.each(clean)('clean: %s', (text) => expect(ids(text, 'en')).toEqual([]))
})

describe('Danish', () => {
  const hits: [string, string][] = [
    ['em-dash', 'Vi bygger den — I driver den.'],
    ['ikke-x-men-y', 'Det er ikke bare en hjemmeside, men en vækstmotor.'],
    ['x-ikke-y', 'Vi sælger resultater, ikke løfter.'],
    ['x-ikke-y', 'Software bygget til den måde, I arbejder på, ikke et standardsystem.'], // Peter\'s Freetrailer deck, 11 Dec
    ['x-ikke-y', 'Software bygget til den måde, I arbejder på, ikke et standardsystem'], // exactly as Peter quoted it: no full stop at the end of the block
    ['x-ikke-y', 'Det kører i hverdagen, ikke som et projekt ved siden af'], // the same
    ['x-ikke-y', 'Det kører i hverdagen, ikke som et projekt ved siden af.'], // the same, "ikke som" with a longer tail
    ['x-ikke-y', 'Vi er en partner, ikke som en leverandør.'],
    ['handler-ikke-om', 'Det handler ikke om værktøjer. Det handler om resultater.'],
    ['ingen-x-ingen-y', 'Ingen opsætning, ingen besvær.'],
    ['selve', 'Selve løsningen er enkel.'],
    ['i-dagens', 'I dagens digitale verden skal alt gå hurtigt.'],
    ['i-en-verden', 'I en verden hvor alt går hurtigt.'],
    ['dykke-ned', 'Lad os dykke ned i tallene.'],
    ['uanset-om-du', 'Uanset om du er bager eller advokat, virker det.'],
    ['vaerd-at-bemaerke', 'Det er værd at bemærke, at priserne varierer.'],
    ['ai-ord', 'En sømløs og banebrydende oplevelse.'],
    ['ai-ord', 'Løft din forretning til det næste niveau.'],
  ]
  test.each(hits)('%s: %s', (id, text) => expect(ids(text, 'da')).toContain(id))
  const clean = [
    'Vi bygger siden, og I driver den.',
    'Åbent 9–17 på hverdage.',
    'Ordren er ikke klar endnu.',
    'Ikke alle sider skal have en formular.',
    'Vi sender ikke noget, før du har sagt ja.',
    'Vi sender det ikke som pakke.',
    'Hun mødte op, ikke som gæst, så vi bad hende vente.', // the sentence goes on after the contrast: not the trailing cadence
    'Det koster ikke noget at prøve.',
    'Selvfølgelig kan du skrive til os.',
  ]
  test.each(clean)('clean: %s', (text) => expect(ids(text, 'da')).toEqual([]))
})

// D-133 (tick l5o, from SiteSpring's website check, 7 Dec 2026): the stock phrases the AI paragraphs there kept using. "real" marks a
// sentence from those paragraphs; the clean ones are the sentences that share a word with a rule and must stay quiet.
describe('D-133, Danish stock phrases from the website check', () => {
  const hits: [string, string][] = [
    ['dette-kunne', 'Dette kunne også hjælpe med at fylde huller i hjemmesidens indhold.'], // real
    [
      'dette-kunne',
      'Dette kunne gøres gennem en chatbot, der spørger kunderne om deres specifikke behov.',
    ], // real
    [
      'chatbot-anbefaling',
      'Dette kunne gøres gennem en chatbot, der spørger kunderne om deres specifikke behov.',
    ], // real
    [
      'styrke-position',
      'Ved at integrere AI i deres arbejde kan Acme Energi yderligere styrke sin position som en pålidelig partner i energisektoren.',
    ], // real
    [
      'paalidelig-partner',
      'Ved at integrere AI i deres arbejde kan Acme Energi yderligere styrke sin position som en pålidelig partner i energisektoren.',
    ], // real
    [
      'effektiv-fyld',
      'Derved kunne kunderne få en bedre oplevelse og virksomheden kunne øge sin effektivitet.',
    ], // real
    ['effektiv-fyld', 'så de kan levere mere præcise og effektive løsninger til deres kunder.'], // real
    ['styrke-position', 'Vi styrker jeres position på markedet.'],
    ['paalidelig-partner', 'Vi er en pålidelig partner for jer.'],
    ['chatbot-anbefaling', 'Overvej at implementere en chatbot på siden.'],
    ['effektiv-fyld', 'Hurtige og effektive processer for hele teamet.'],
  ]
  test.each(hits)('%s: %s', (id, text) => expect(ids(text, 'da')).toContain(id))
  const clean = [
    'Pumpen har en effektivitet på 92 procent.',
    'Kurset gør dig mere effektiv i Excel på to dage.',
    'Chatbotten på siden blev lukket i 2024.',
    'Dette kunne vi ikke levere før 1. marts.',
    'Dette kunne ikke være sket uden jer.', // a plain statement: a negation after the verb is not hedged advice
    'Han har styrket sin ryg med øvelser.',
    'Vi sender en partner med erfaring.',
    'Den nye motor er mere effektiv end den gamle: 12 procent mindre strøm.',
  ]
  test.each(clean)('clean: %s', (text) => expect(ids(text, 'da')).toEqual([]))
})

// D-127: the patterns cos checked by hand on forspring.ai (3 Dec 2026), each with a hit and a near miss. "real" marks a sentence
// taken from forspring.ai's live copy; the others are invented, as the site has no such sentence (it was clean of them).
describe('D-127, the hand-checked patterns', () => {
  const hits: [string, string, string][] = [
    ['da', 'det-handler-om', 'Det handler om at give jer tid til det, der betyder noget.'],
    [
      'da',
      'det-handler-om',
      'Vi har bygget det sammen med jer. Det handler i bund og grund om tillid.',
    ],
    ['da', 'kort-sagt', 'Kort sagt: I får mere tid.'],
    ['da', 'nemt-og-enkelt', 'Det er nemt og enkelt at komme i gang.'],
    ['da', 'nemt-og-enkelt', 'Hurtigt og nemt, uden besvær.'],
    ['da', 'loefte', 'Vi løfter jeres forretning med AI.'],
    ['da', 'loefte', 'Løft jeres salg til et nyt niveau.'],
    ['da', 'ai-ord', 'Skræddersyet integration fra 10.000 kr.'], // real (forspring.ai, a comparison page)
    ['da', 'ai-ord', 'Vi skræddersyr løsningen til jer.'],
    ['da', 'ai-ord', 'En sømløs overgang.'],
    ['da', 'ai-ord', 'Det er en game changer for små virksomheder.'],
    ['da', 'i-en-verden', 'I en verden hvor alt går hurtigt, skal I kunne svare.'],
    ['da', 'gaeldet-stavefejl', 'Aftalen har gældet siden januar.'],
    ['da', 'gaeldet-stavefejl', 'Reglen har galdt i to år.'],
    ['da', 'ikke-x-men-y', 'Det er ikke kun et værktøj, men en kollega.'],
    ['en', 'isnt-just', "Spring isn't just a chatbot."],
    ['en', 'isnt-just', 'Spring isn’t just a chatbot.'],
    ['en', 'isnt-just', 'This is not just another dashboard.'],
    // Two sentences that are not one contrast (seed -791181152): the next one points back or prefaces.
    ['en', 'isnt-just', "This is not just another dashboard. That's the power of automation."],
    ['en', 'isnt-just', "This is not just another dashboard. It's worth noting that prices vary."],
    ['en', 'isnt-just', 'This is not just another dashboard. This is not just another dashboard.'],
    ['en', 'unlock', 'Unlock new growth with your data.'],
    ['en', 'unlock', 'Unlocking the hidden value in your numbers.'],
    ['en', 'empower', 'We empower your team with AI.'],
    ['en', 'empower', 'Empowered teams ship faster.'],
    ['en', 'ai-word', 'A seamless handover.'],
    ['en', 'ai-word', 'Seamlessly connected.'],
  ]
  test.each(hits)('%s %s: %s', (lang, id, text) => expect(ids(text, lang)).toContain(id))
  const clean: [string, string][] = [
    ['da', '7 handler om levering, 3 om faktura og 1 er en klage.'], // real (forspring.ai, an integration page)
    ['da', 'Mødet handler om budgettet.'],
    ['da', 'Spørg, hvis du er i tvivl om, hvad det handler om.'],
    ['da', 'Hun har sagt op med kort varsel.'],
    ['da', 'Pakken er let og vejer to kilo.'],
    ['da', 'Løftet skrevet ind i jeres aftale'], // real (forspring.ai: the training promise, a noun)
    ['da', 'Vi løfter kassen op på bordet.'],
    ['da', 'Er det ikke bare outsourcing?'], // real (forspring.ai FAQ)
    [
      'da',
      'Vi skriver træningsløftet ind i aftalen med jer, så det ikke kun står på en hjemmeside.',
    ], // real (forspring.ai)
    ['da', 'Vi bygger hjemmesider, apps og agenter.'], // the brief: no rule for three-item lists
    ['da', 'Aftalen har gjaldt siden januar.'],
    ['da', 'Det gælder alle kunder.'],
    ['en', 'This is not justified by the numbers.'],
    ['en', 'The invoice is just below the limit.'],
    ['en', 'Unlock the door with the app.'],
    ['en', 'Unlock your phone to approve.'],
    ['en', "The board is empowered to sign on the company's behalf."],
  ]
  test.each(clean)('clean %s: %s', (lang, text) => expect(ids(text, lang)).toEqual([]))
})

// D-124: machine text in front of a person (Peter, 4 Dec 2026: "never lead with JSON for humans"), in any language.
describe('machine-text', () => {
  const hits: [string, string][] = [
    ['en', 'The flow finished: {"status":"ok","sent":12}'],
    ['da', 'Svar: [{"id": 1}]'],
    ['en', 'Proposal flw_01m8xmwznzv19b4v2fzts3txfs was approved.'],
    ['da', 'Se audit_event_id i loggen.'],
    [
      'en',
      'Deployed 9fe26ea060e3caa379cb092d13d1d8dcd8729e2019807b028c4c26d5d4c72f0e to production.',
    ],
    ['en', 'Run $ pnpm publish to ship it.'],
    ['da', 'Kør sitespring deploy --site-id forspring for at udgive.'],
  ]
  test.each(hits)('%s: %s', (lang, text) => expect(ids(text, lang)).toContain('machine-text'))
  const clean: [string, string][] = [
    ['en', 'The flow ran and sent 12 mails.'],
    ['da', 'Flowet kørte og sendte 12 mails.'],
    ['da', 'Prisen er 1.234,50 kr. om måneden {inkl. moms}.'],
    ['en', 'Your user id is on the settings page.'],
    ['en', 'We use git to keep every version of your site.'],
    ['da', 'Mødet er kl. 14:00, lokale 2.'],
    ['en', 'Order 2026-12-04, invoice 17.'],
  ]
  test.each(clean)('clean %s: %s', (lang, text) => expect(ids(text, lang)).toEqual([]))
})

test("a language's patterns stay in it: Danish selve is not read on an English page, and vice versa", () => {
  expect(ids('Selve løsningen.', 'en')).toEqual([])
  expect(ids("Let's dive in.", 'da')).toEqual([])
})

test('at most `max` hits, each match trimmed to 80 characters', () => {
  const many = 'We build it — you run it. '.repeat(20)
  expect(findSlop(many, 'en', 5)).toHaveLength(5)
  for (const h of findSlop("It's not just " + 'a'.repeat(55) + ", it's " + 'b'.repeat(55), 'en'))
    expect(h.match.length).toBeLessThanOrEqual(80)
})

test("D-104: a hit's fix is in the block's language", () => {
  const danish = /[æøå]|\b(?:sig|slet|start|brug|punktum|et almindeligt ord|én)\b/i
  for (const text of [
    'Vi bygger den — I driver den.',
    'Vi bygger den – I driver den.',
    'Selve løsningen.',
    'Resultater, ikke løfter.',
  ])
    for (const h of findSlop(text, 'da')) expect(h.fix, `${h.id}: ${h.fix}`).toMatch(danish)
  expect(findSlop('We build it — you run it.', 'en')[0]!.fix).toMatch(/^a full stop/)
  for (const r of SLOP_RULES)
    if (r.lang === 'any') expect(typeof r.fix === 'object' && r.fix.da && r.fix.en).toBeTruthy()
  for (const r of SLOP_RULES) if (r.lang === 'da') expect(typeof r.fix).toBe('string')
})

test('every rule has an id, a global regex and a fix', () => {
  const seen = new Set<string>()
  for (const r of SLOP_RULES) {
    expect(r.re.flags).toContain('g')
    for (const f of typeof r.fix === 'string' ? [r.fix] : Object.values(r.fix))
      expect(f.length).toBeGreaterThan(5)
    seen.add(r.id)
  }
  expect(seen.size).toBe(SLOP_RULES.length)
})

test('D-103: the rule is exported as @forspring/ui/slop, and its built file imports nothing (it runs in a Worker)', async () => {
  const { readFileSync } = await import('node:fs')
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  expect(pkg.exports['./slop']).toEqual({
    types: './dist/audit/slop.d.ts',
    default: './dist/audit/slop.js',
  })
  const built = readFileSync(new URL('../dist/audit/slop.js', import.meta.url), 'utf8')
  expect(built).not.toMatch(/^\s*import\b|\brequire\(|\bimport\(/m)
  const mod = await import('../dist/audit/slop.js')
  expect(
    mod.findSlop('Vi sælger resultater, ikke løfter.', 'da').map((h: { id: string }) => h.id),
  ).toEqual(['x-ikke-y'])
  expect(mod.SLOP_RULES.length).toBeGreaterThan(20)
})

describe('D-216: x-not-y after a semicolon or colon in a long block is a definition', () => {
  const ids = (t: string, l: string) => findSlop(t, l).map((h) => h.id)
  test('English: skipped after ; or : in more than 12 words', () => {
    expect(
      ids(
        'A filter chip: a toggle that stays pressed, so a control, not a pill; 500 at 14px, a filter, not an action.',
        'en',
      ),
    ).not.toContain('x-not-y')
    expect(
      ids(
        'Status badge: shows where an invoice stands and never takes a click, a label, not a button.',
        'en',
      ),
    ).not.toContain('x-not-y')
  })
  test('Danish: skipped after ; in more than 12 words', () => {
    expect(
      ids(
        'Filterchip: en knap der bliver trykket ned og bliver stående, så den er en kontrol; 500 ved 14px, et filter, ikke en handling.',
        'da',
      ),
    ).not.toContain('x-ikke-y')
  })
  test('a colon in an earlier sentence, a time or a URL does not switch the rule off', () => {
    const cases: [string, string, string][] = [
      [
        'Pricing: three plans for every team, billed monthly. We sell results, not promises.',
        'en',
        'x-not-y',
      ],
      [
        'Open 9:00 to 17:00 every weekday for your whole team. Built for people, not paperwork.',
        'en',
        'x-not-y',
      ],
      [
        'Read more at https://example.com about our company and our team. Software for humans, not machines.',
        'en',
        'x-not-y',
      ],
      [
        'Fra kl. 9:00 til 17:00 hver hverdag for hele dit team og dig. Bygget til mennesker, ikke papirarbejde.',
        'da',
        'x-ikke-y',
      ],
    ]
    for (const [t, l, id] of cases) expect(ids(t, l)).toContain(id)
  })
  test('still fires in a short block, and when the clause opens the block', () => {
    expect(ids('Note: fast, not slow.', 'en')).toContain('x-not-y')
    expect(ids('Fast, not slow.', 'en')).toContain('x-not-y')
    expect(ids('Tools, not toys', 'en')).toContain('x-not-y')
    expect(
      ids(
        'We sell results, not promises. Then: a long tail of plain words follows here to pass twelve words in total.',
        'en',
      ),
    ).toContain('x-not-y')
  })
})

// D-128: the block selector and its skip list are exported once; page.ts takes them as arguments, so SiteSpring can import them.
describe('block selector (D-128)', () => {
  test('the exports are strings with the table roles', async () => {
    const { SLOP_BLOCK_SELECTOR, SLOP_SKIP_SELECTOR } = await import('../src/audit/slop.ts')
    for (const role of ['cell', 'gridcell', 'rowheader', 'columnheader'])
      expect(SLOP_BLOCK_SELECTOR).toContain(`[role=${role}]`)
    for (const tag of ['p', 'li', 'td', 'th', 'button', 'legend'])
      expect(SLOP_BLOCK_SELECTOR.split(', ')).toContain(tag)
    expect(SLOP_SKIP_SELECTOR).toContain('code')
    expect(SLOP_SKIP_SELECTOR).toContain('[data-third-party-words]')
  })

  test('D-129: the config is the three selectors, and the transparent list has no span', async () => {
    const {
      SLOP_BLOCK_CONFIG,
      SLOP_BLOCK_SELECTOR,
      SLOP_SKIP_SELECTOR,
      SLOP_TRANSPARENT_SELECTOR,
    } = await import('../src/audit/slop.ts')
    expect(SLOP_BLOCK_CONFIG).toEqual({
      block: SLOP_BLOCK_SELECTOR,
      skip: SLOP_SKIP_SELECTOR,
      transparent: SLOP_TRANSPARENT_SELECTOR,
    })
    expect(SLOP_TRANSPARENT_SELECTOR.split(', ')).toEqual(
      expect.arrayContaining(['a', 'strong', 'em', 'br', 'wbr']),
    )
    expect(SLOP_TRANSPARENT_SELECTOR.split(', ')).not.toContain('span')
    for (const x of ['svg', 'math', 'select', 'option', 'textarea', 'head', '[data-slop-ok]'])
      expect(SLOP_SKIP_SELECTOR.split(', ')).toContain(x)
  })

  test('audit.ts hands page.ts the blocks collectSlopBlocks reads with the exported config; page.ts has no selector of its own', async () => {
    const { readFileSync } = await import('node:fs')
    const page = readFileSync(new URL('../src/audit/page.ts', import.meta.url), 'utf8')
    const audit = readFileSync(new URL('../src/audit/audit.ts', import.meta.url), 'utf8')
    expect(page).not.toContain('noscript, svg')
    expect(page).not.toMatch(/\bBLOCK\b/)
    // Any whitespace between the tokens: the formatter breaks the call over lines.
    expect(audit).toMatch(/page\.evaluate\(collectSlopBlocks,\s*\{\s*\.\.\.SLOP_BLOCK_CONFIG,/)
  })
})

// A "not just" sentence is one contrast rule's hit or the other's, never both or neither (seed -791181152, D-127).
describe('isnt-just and not-x-but-y share one hinge', () => {
  const which = (text: string) =>
    ids(text, 'en').filter((id) => id === 'isnt-just' || id === 'not-x-but-y')
  test.each([
    ["It's not just a tool. It's a platform.", 'not-x-but-y'],
    ['This is not just a report. This is your week.', 'not-x-but-y'],
    ["This isn't just a chart — it's the answer.", 'isnt-just'],
    ["It's not just a website, it's a growth engine.", 'not-x-but-y'],
    ["This is not just another dashboard. That's the power of automation.", 'isnt-just'],
    ["This is not just another dashboard. It's worth noting that prices vary.", 'isnt-just'],
    ["This is not just another dashboard. It's important to note that prices vary.", 'isnt-just'],
    [
      'This is not just another dashboard. This is not just another dashboard.',
      'isnt-just,isnt-just',
    ],
  ])('%s', (text, want) => expect(which(text).join(',')).toBe(want))
})
