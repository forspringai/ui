/*
This oracle owns ai-slop's promise that a listed phrase is found and nothing else is: `findSlop(text, lang)` reports the
rule of every listed entry in the text, in any case, apostrophe or spacing, and reports nothing for plain text. It owns
`src/audit/slop.ts`.

```ts
findSlop("In today’s world, data matters.", "en") // → [{ id: "in-todays", … }]: ’ reads as '
findSlop("IN TODAY'S WORLD.", "en") // → [{ id: "in-todays", … }]: any case
findSlop("the next level", "en") // → [{ id: "ai-word", … }]: any whitespace between the words
findSlop("Det er søselve.", "da") // → []: a listed word inside a longer word, whatever letter touches it
findSlop("Vi sender ordren i dag.", "da") // → []: plain text
```

A listed word is a word, so `holistic` must not match inside `unholistic`, and nobody doubts that. The case that is easy
to get wrong is the Danish one: `søfolk` and `småfolk` are words, and JavaScript's `\b` (even under the `u` flag) treats ø
and å as non-letters, so a pattern written `\bselve\b` finds "selve" inside "øselve". The same goes for typeset copy: a
page renders `It’s`, with U+2019, and a pattern written `it'?s` never sees it.

Three parts make the behaviour: the list (each rule's phrases, by language; a rule of language `any` applies to every
page), the language (the block's tag; its primary subtag `da` selects Danish, anything else is English), and the boundary
(where a listed word starts and ends: next to anything that is not a letter, a mark, a digit or `_`).

The laws, each its own property below:
- S1 caught: for every text made of listed entries and plain sentences, in any case, with ' or ’ wherever the entry has an
  apostrophe, and with any whitespace between its words, findSlop reports exactly one hit of each entry's rule per entry.
- S2 boundary: for every listed word that touches a letter on a side where the list puts a word boundary (æ, ø, å, é,
  ñ, ж, or any other Unicode letter), findSlop reports nothing for it.
- S3 clean: for every text made only of plain words (a vocabulary with no listed word, no commas and no dashes, with and
  without Danish letters, in any case), findSlop reports nothing.
- S4 listed: for every entry of the list, alone in its own sentence in its language, findSlop reports exactly its rule.
- S5 at most max: for every max from 0, findSlop returns min(max, n) hits for a text of n listed entries, each the rule
  of one of them (src/audit/slop.ts:132, "At most `max`").
- S6 fix in the block's language: every hit's fix is a non-empty text, and a rule of language `any` gives the block's own
  language's fix (D-104, src/audit/slop.ts:132-133).
Authority: src/audit/slop.ts:1-5 (D-100: "the phrases that mark machine-written copy … found in a page's rendered text"),
and the decision by lead-ui, 2026-12-04, on behalf of pengelbrecht: these four laws, any case, either apostrophe, any
whitespace, a Unicode-aware boundary. A caller who sees a law break gets a page whose generated cadence passes the
audit, or a Danish word flagged as slop.

How the oracle knows: the model is the catalog below, written from the list in slop.ts by hand, one concrete sentence per
listed form, each with its rule id and which of its edges are word boundaries. A history picks entries and plain
sentences, a case, an apostrophe and a whitespace; the model predicts the sorted rule ids from those picks alone. The
driver calls the real `findSlop` with max 50 and observes the sorted ids of its hits. The check compares them exactly.

Limits: only the listed forms count (decision by lead-ui, 2026-12-04, on behalf of pengelbrecht: `leveraged`,
`synergien`, `dykkede ned i` and other forms the list does not name are not slop). The hit's `match` text is not
checked (decision by lead-ui, 2026-12-04, on behalf of pengelbrecht: a limit), and a one-language rule's fix only as a
non-empty text. A language tag whose first two letters are `da` but whose primary
subtag is not (`dav`, `day`) is read as Danish today; it is a known bug, and the histories use only real `da`/`en` tags.
*/

import { differs, oracleProperty, pass } from '@tanstack/oracles'
import fc from 'fast-check'

type Lang = 'en' | 'da'
// One listed form in its own sentence. ⟨ and ⟩ mark where the listed words start and end inside the sentence; start/end
// say whether the list puts a word boundary there, so a letter glued there must stop the match (S2). Written from the
// patterns in src/audit/slop.ts, not from its output.
type Entry = { id: string; lang: Lang | 'any'; text: string; start: boolean; end: boolean }
const phrase = (id: string, lang: Lang | 'any', text: string, start = true, end = true): Entry => ({
  id,
  lang,
  text,
  start,
  end,
})
const words = (id: string, lang: Lang, template: string, ws: string[]): Entry[] =>
  ws.map((w) => ({ id, lang, text: template.replace('{}', w), start: true, end: true }))

const CATALOG: Entry[] = [
  phrase('em-dash', 'any', 'We build it — you run it.', false, false),
  phrase('spaced-dash', 'any', 'We build it – you run it.', false, false),
  phrase('not-x-but-y', 'en', "⟨It's not just a website, it's a growth engine.", true, false),
  phrase('not-x-but-y', 'en', "⟨That's not only fast, that's cheap.", true, false),
  phrase('not-just-but', 'en', '⟨Not just faster, but also cheaper.', true, false),
  phrase('x-not-y', 'en', 'We sell results, not promises.', false, false),
  // Open at the start: with a letter glued to the first "No", "no config, no hassle" is still the listed cadence.
  phrase('no-x-no-y', 'en', 'No setup, no config, no hassle.', false, false),
  phrase('in-todays', 'en', "⟨In today's world⟩, data matters."),
  phrase('in-todays', 'en', '⟨In todays fast-paced landscape⟩.'),
  phrase('in-a-world', 'en', '⟨In a world where⟩ every click counts.'),
  phrase('lets-dive', 'en', "⟨Let's dive in⟩."),
  phrase('lets-dive', 'en', '⟨Lets dig deeper⟩.'),
  phrase('heres-the-thing', 'en', "⟨Here's the thing: nobody reads it.", true, false),
  phrase('heres-the-thing', 'en', "⟨Here's why this matters⟩."),
  phrase('thats-the-power', 'en', "⟨That's the power of⟩ automation."),
  phrase('whether-youre', 'en', "⟨Whether you're a bakery or a law firm, it works.", true, false),
  phrase('worth-noting', 'en', "⟨It's worth noting⟩ that prices vary."),
  phrase('worth-noting', 'en', "⟨It's important to note⟩ that prices vary."),
  phrase('hope-this-helps', 'en', 'I ⟨hope this helps⟩.', false, true),
  phrase('hope-this-helps', 'en', '⟨Feel free to reach out⟩.'),
  ...words('ai-word', 'en', 'We offer ⟨{}⟩ today.', [
    'delve',
    'delves',
    'delved',
    'delving',
    'tapestry',
    'seamless',
    'seamlessly',
    'supercharge',
    'supercharged',
    'game-changer',
    'game changer',
    'revolutionize',
    'revolutionises',
    'revolutionized',
    'revolutionary',
    'cutting-edge',
    'cutting edge',
    'harness the power',
    'harnessing the power',
    'unleash',
    'unleashes',
    'unleashing',
    'elevate your',
    'elevate the',
    'navigate the complexities',
    'testament to',
    'in the realm of',
    'embark on',
    'next level',
    'leverage',
    'leverages',
    'leveraging',
    'utilize',
    'utilise',
    'utilizes',
    'utilising',
    'synergy',
    'synergies',
    'holistic',
    'transformative',
    'robust and scalable',
  ]),
  // D-127: the hand-checked patterns.
  ...words('unlock', 'en', 'We ⟨{}⟩ today.', [
    'unlock the full potential',
    'unlocks your potential',
    'unlocking the power',
    'unlock new growth',
    'unlocked hidden value',
  ]),
  ...words('empower', 'en', 'We ⟨{}⟩ you today.', ['empower', 'empowers', 'empowering']),
  phrase('empower', 'en', '⟨Empowered⟩ teams ship.', true, true),
  phrase('isnt-just', 'en', "Spring ⟨isn't just⟩ a chatbot.", true, true),
  phrase('isnt-just', 'en', 'This ⟨is not just⟩ another dashboard.', true, true),
  phrase('ikke-x-men-y', 'da', '⟨Ikke bare hurtigt, men også billigt.', true, false),
  phrase('x-ikke-y', 'da', 'Vi sælger resultater, ikke løfter.', false, false),
  phrase('handler-ikke-om', 'da', '⟨Det handler ikke om værktøjer. Det handler om⟩ resultater.'),
  phrase('ingen-x-ingen-y', 'da', '⟨Ingen opsætning, ingen besvær.', true, false),
  phrase('selve', 'da', 'Det er ⟨selve⟩ kernen.'),
  phrase('det-handler-om', 'da', '⟨Det handler om⟩ tid.'),
  phrase('det-handler-om', 'da', '⟨Det handler i bund og grund om⟩ tillid.'),
  phrase('kort-sagt', 'da', '⟨Kort sagt⟩ virker det.'),
  ...words('nemt-og-enkelt', 'da', 'Det er ⟨{}⟩ at bruge.', [
    'nemt og enkelt',
    'hurtigt og nemt',
    'let og bekvemt',
    'enkelt og smertefrit',
  ]),
  phrase('loefte', 'da', 'Vi ⟨løfter jeres forretning⟩ med data.'),
  phrase('loefte', 'da', 'Vi ⟨løfte din virksomhed⟩ nu.'),
  phrase('loefte', 'da', '⟨Løft kvaliteten til et nyt niveau⟩ i år.'),
  phrase('i-dagens', 'da', '⟨I dagens digitale verden⟩.'),
  phrase('i-en-verden', 'da', '⟨I en verden hvor⟩ alt går hurtigt.'),
  phrase('dykke-ned', 'da', 'Lad os ⟨dykke ned i⟩ tallene.'),
  phrase('dykke-ned', 'da', 'Vi ⟨dykker dybere i⟩ det.'),
  phrase(
    'uanset-om-du',
    'da',
    '⟨Uanset om du er en bager eller en advokat, virker det.',
    true,
    false,
  ),
  phrase('vaerd-at-bemaerke', 'da', '⟨Det er værd at bemærke⟩ at priserne varierer.'),
  phrase('vaerd-at-bemaerke', 'da', '⟨Det er vigtigt at huske⟩ prisen.'),
  ...words('ai-ord', 'da', 'Vi tilbyder ⟨{}⟩ nu.', [
    'sømløs',
    'sømløst',
    'sømløse',
    'banebrydende',
    'revolutionerende',
    'skræddersy',
    'skræddersyr',
    'skræddersyes',
    'skræddersyet',
    'skræddersyede',
    'frigør potentialet',
    'frigøre jeres potentiale',
    'frigør dit potentiale',
    'på det næste niveau',
    'til det næste niveau',
    'gamechanger',
    'game-changer',
    'game changer',
    'holistisk',
    'holistiske',
    'synergi',
    'synergier',
    'i hjertet af',
    'nøglen til succes',
    'en verden af muligheder',
  ]),
  // machine-text (D-124, any language): one sentence per kind the rule lists. Appended last, so the picks of the
  // constructed histories above keep their entries. An id's prefix and tail and an id field's name are letter classes, not
  // fixed words: a letter glued there makes a longer id, still an id, so only the fixed edges are bounded (an id field's
  // "_id" end, a hash's ends, a tool name's start).
  phrase('machine-text', 'any', 'The answer was {"status": "ok"} today.', false, false),
  phrase('machine-text', 'any', 'The list came back as [{ }] today.', false, false),
  phrase('machine-text', 'any', 'Your flow is flw_01m8xmwz5k7q now.', false, false),
  phrase('machine-text', 'any', 'Look up the audit_event_id⟩ first.', false, true),
  phrase('machine-text', 'any', 'The file hash is ⟨3f2a9c4e1b7d8f0a6c5e3b2d1f4a7c9e⟩ here.'),
  phrase(
    'machine-text',
    'any',
    'The file hash is ⟨sha256:3f2a9c4e1b7d8f0a6c5e3b2d1f4a7c9e⟩ here.',
    false,
    true,
  ),
  phrase('machine-text', 'any', 'Then type $ deploy and wait.', false, false),
  phrase('machine-text', 'any', 'Run ⟨pnpm deploy --prod today.', true, false),
  // The "ikke som" / "not as" forms of x-ikke-y / x-not-y (11 Dec). At the END: constructed histories above pick entries by index.
  phrase('x-not-y', 'en', 'It runs in the daily work, not as a project on the side.', false, false),
  phrase(
    'x-ikke-y',
    'da',
    'Det kører i hverdagen, ikke som et projekt ved siden af.',
    false,
    false,
  ),
]
// Plain words: none is a listed word or part of a listed phrase, and no sentence gets a comma or a dash, so the
// contrast patterns ("X, not Y", "no X, no Y") cannot form. No word has a digit, an underscore, a brace, a bracket, a
// quote or a $, and none is a tool name machine-text knows (pnpm, git, canon, ...), so plain text cannot look like JSON,
// an id, a hash or a command.
const PLAIN: Record<Lang, string[]> = {
  en: [
    'we',
    'ship',
    'the',
    'order',
    'on',
    'time',
    'our',
    'team',
    'builds',
    'pages',
    'for',
    'shops',
    'prices',
    'start',
    'at',
    'ten',
    'a',
    'month',
    'data',
    'stays',
    'in',
    'your',
    'account',
    'every',
    'week',
    'report',
    'lists',
    'sales',
    'and',
    'costs',
    'invoice',
    'sent',
    'today',
    'plan',
    'works',
    'well',
    'café',
    'naïve',
  ],
  da: [
    'vi',
    'sender',
    'ordren',
    'til',
    'tiden',
    'holdet',
    'bygger',
    'sider',
    'for',
    'butikker',
    'prisen',
    'starter',
    'ved',
    'ti',
    'kroner',
    'om',
    'måneden',
    'data',
    'bliver',
    'på',
    'kontoen',
    'hver',
    'uge',
    'rapporten',
    'viser',
    'salg',
    'og',
    'udgifter',
    'fakturaen',
    'er',
    'sendt',
    'i',
    'dag',
    'planen',
    'virker',
    'godt',
    'kø',
    'både',
    'løn',
    'år',
    'øl',
    'ærlig',
    'søfolk',
  ],
}
const TAGS = ['en', 'da', 'en-GB', 'da-DK', 'DA', 'EN', ''] as const
// Whitespace a page or a caller may put between words: space, no-break space, two spaces, tab, newline, thin space.
const WS = [' ', ' ', '  ', '\t', '\n', ' '] as const
const CASES = ['as written', 'lower', 'upper'] as const
const APOS = ["'", '’'] as const
// Letters a listed word can touch inside a longer word: Danish, other Latin, Cyrillic, and ASCII for contrast.
const GLUE = ['æ', 'ø', 'å', 'é', 'ñ', 'ж', 'x'] as const

const langOf = (tag: string): Lang => (tag.split('-')[0]!.toLowerCase() === 'da' ? 'da' : 'en')
const listFor = (lang: Lang) => CATALOG.filter((e) => e.lang === lang || e.lang === 'any')
const recase = (s: string, c: (typeof CASES)[number]) =>
  c === 'lower' ? s.toLowerCase() : c === 'upper' ? s.toUpperCase() : s
const bare = (text: string) => text.replace(/[⟨⟩]/gu, '')
const dress = (text: string, c: (typeof CASES)[number], apos: string, ws: string) =>
  recase(bare(text), c).replaceAll("'", apos).replaceAll(' ', ws)

// ── Histories ──────────────────────────────────────────────────────────────────────────────────────────────────────
// A sentence is an entry (an index into the language's list, wrapped) or a plain sentence (indexes into the plain words).
const caseArb = fc.constantFrom(...CASES)
const entryArb = fc.record({
  kind: fc.constant('entry' as const),
  pick: fc.nat(10_000),
  case: caseArb,
  apos: fc.constantFrom(...APOS),
  ws: fc.constantFrom(...WS),
})
const plainArb = fc.record({
  kind: fc.constant('plain' as const),
  picks: fc.array(fc.nat(10_000), { minLength: 2, maxLength: 7 }),
  case: caseArb,
})
const glueArb = fc.record({
  kind: fc.constant('glued' as const),
  pick: fc.nat(10_000),
  letter: fc.constantFrom(...GLUE),
  side: fc.constantFrom('start' as const, 'end' as const),
  case: caseArb,
})
type Sentence =
  | { kind: 'entry'; pick: number; case: (typeof CASES)[number]; apos: string; ws: string }
  | { kind: 'plain'; picks: number[]; case: (typeof CASES)[number] }
  | {
      kind: 'glued'
      pick: number
      letter: string
      side: 'start' | 'end'
      case: (typeof CASES)[number]
    }
type History = { tag: string; sentences: Sentence[]; joiner: string; max?: number }
const historyArb = (sentence: fc.Arbitrary<Sentence>) =>
  fc.record({
    tag: fc.constantFrom(...TAGS),
    sentences: fc.array(sentence, { minLength: 1, maxLength: 6 }),
    joiner: fc.constantFrom(...WS),
  })

// The plan: the text, and what the model needs from the picks. A glued entry only ever uses an edge the list bounds.
type Plan = { text: string; tag: string; lang: Lang; entries: Entry[]; states: string[] }
function resolve(h: History): Plan {
  const lang = langOf(h.tag)
  const list = listFor(lang)
  const glueable = list.filter((e) => e.start || e.end)
  const entries: Entry[] = []
  const states = new Set<string>()
  const parts = h.sentences.map((s) => {
    if (s.kind === 'plain') {
      const ws = PLAIN[lang]
      const t = s.picks.map((p) => ws[p % ws.length]!).join(' ')
      return recase(`${t[0]!.toUpperCase()}${t.slice(1)}.`, s.case)
    }
    if (s.kind === 'entry') {
      const e = list[s.pick % list.length]!
      entries.push(e)
      if (s.case === 'upper') states.add('upper case')
      if (s.apos === '’' && e.text.includes("'")) states.add('typographic apostrophe')
      if (s.ws !== ' ' && e.text.includes(' ')) states.add('other whitespace')
      return dress(e.text, s.case, s.apos, s.ws)
    }
    const e = glueable[s.pick % glueable.length]!
    const side = e[s.side] ? s.side : s.side === 'start' ? 'end' : 'start'
    if (s.letter !== 'x') states.add('non-ASCII letter glued')
    // Glue the letter to the first or the last listed word, at the marker; the case applies to the letter too.
    return recase(
      bare(
        side === 'start'
          ? e.text.replace('⟨', `⟨${s.letter}`)
          : e.text.replace('⟩', `${s.letter}⟩`),
      ),
      s.case,
    )
  })
  if (lang === 'da') states.add('danish')
  if (new Set(entries.map((e) => e.id)).size < entries.length) states.add('same rule twice')
  const text = parts.join(h.joiner)
  // D-216: a contrast entry after a ; or : in its own sentence, a sentence of more than 12 words, is a definition, not
  // owed as a hit. The sentence is the part of the text from the last '. ', '! ' or '? ' before the entry to its end mark.
  const owed: Entry[] = []
  h.sentences.forEach((s, i) => {
    if (s.kind !== 'entry') return
    const e = list[s.pick % list.length]!
    // The text up to this entry, with the joiner: the full stop that ends the sentence before is followed by it, and
    // that is what makes it a sentence end ('. ' in the rule's flat text). Without it, a ':' of the sentence before
    // (a JSON entry's '"status": ') looked like part of this entry's sentence, and the model skipped a hit the rule owes.
    const before = `${parts.slice(0, i).join(h.joiner)}${i > 0 ? h.joiner : ''}`
    const own = parts[i]!
    const full = `${before}${own}`
    const ends = [...before.matchAll(/[.!?]\s/gu)].map((m) => m.index + 2)
    const start = Math.max(0, ...ends)
    const tail = own.search(/[.!?](\s|$)/u)
    const end = tail < 0 ? full.length : before.length + tail + 1
    const words = full.slice(start, end).split(/\s+/u).filter(Boolean).length
    const lead = before.slice(start).replace(/\d:\d/gu, '')
    const skipped =
      (e.id === 'x-not-y' || e.id === 'x-ikke-y') && words > 12 && /;|:(?!\/\/)/u.test(lead)
    if (!skipped) owed.push(e)
  })
  return { text, tag: h.tag, lang, entries: owed, states: [...states] }
}

// The model: one hit of each entry's rule per entry, nothing for plain or glued sentences. Sorted, since the law makes
// no claim about the order of hits.
const model = (p: Plan) => p.entries.map((e) => e.id).sort()
// The module is loaded here, not at the top, so that a module that fails to load is an observed error, as is a call
// that throws: either differs from the owed list of rule ids.
const driver = async (p: Plan, observe: (checkpoint: string, value: unknown) => void) => {
  for (const s of p.states) observe('reach', s)
  try {
    const { findSlop } = await import('../src/audit/slop.ts')
    observe(
      'hits',
      findSlop(p.text, p.tag, 50)
        .map((h) => h.id)
        .sort(),
    )
  } catch (error) {
    observe('hits', { error: String(error) })
  }
}
const hitsOf = (o: readonly { checkpoint: string; value: unknown }[]) =>
  o.find((x) => x.checkpoint === 'hits')?.value
const dropFirstHit = (t: readonly { checkpoint: string; value: unknown }[]) =>
  t.map((o) => (o.checkpoint === 'hits' ? { ...o, value: (o.value as string[]).slice(1) } : o))
const addHit = (t: readonly { checkpoint: string; value: unknown }[]) =>
  t.map((o) =>
    o.checkpoint === 'hits' ? { ...o, value: [...(o.value as string[]), 'ai-word'].sort() } : o,
  )

const DECISION = 'Decision by lead-ui (GitHub pengelbrecht), 2026-12-04, on behalf of pengelbrecht'

oracleProperty({
  id: 'slop-caught',
  owns: ['src/audit/slop.ts'],
  law: {
    statement:
      "S1 caught: for every text of listed entries and plain sentences, in any case, with ' or ’ and any whitespace between words, findSlop reports exactly one hit of each entry's rule per entry.",
    authority: `src/audit/slop.ts:1-5 (D-100); ${DECISION}: any case, either apostrophe, any whitespace.`,
    limits: 'Only the listed forms; match text, fix and max are not checked.',
  },
  histories: {
    arbitrary: historyArb(fc.oneof(entryArb, plainArb)),
    runs: 100,
    fixedSeeds: [20261204],
    states: [
      'upper case',
      'typographic apostrophe',
      'other whitespace',
      'danish',
      'same rule twice',
    ],
    measured: [],
    constructed: [
      {
        name: 'an entry in upper case',
        enters: ['upper case'],
        build: (h: History): History => ({
          ...h,
          tag: 'en',
          sentences: [
            { kind: 'entry', pick: 5, case: 'upper', apos: "'", ws: ' ' },
            ...h.sentences.slice(1),
          ],
        }),
      },
      {
        name: 'an entry with ’',
        enters: ['typographic apostrophe'],
        build: (h: History): History => ({
          ...h,
          tag: 'en',
          sentences: [
            { kind: 'entry', pick: 7, case: 'as written', apos: '’', ws: ' ' },
            ...h.sentences.slice(1),
          ],
        }),
      },
      {
        name: 'an entry with a no-break space',
        enters: ['other whitespace'],
        build: (h: History): History => ({
          ...h,
          sentences: [
            { kind: 'entry', pick: 9, case: 'as written', apos: "'", ws: ' ' },
            ...h.sentences.slice(1),
          ],
        }),
      },
      // Two contrast sentences in a row are two entries, so two hits (a greedy first part once ran over the full stop).
      {
        name: 'one contrast sentence after another',
        enters: ['same rule twice'],
        build: (h: History): History => ({
          ...h,
          tag: 'en',
          sentences: [2, 2].map((pick) => ({
            kind: 'entry' as const,
            pick,
            case: 'as written' as const,
            apos: "'",
            ws: ' ',
          })),
        }),
      },
      {
        name: 'a Danish page',
        enters: ['danish'],
        build: (h: History): History => ({
          ...h,
          tag: 'da-DK',
          sentences: [
            { kind: 'entry', pick: 3, case: 'as written', apos: "'", ws: ' ' },
            ...h.sentences.slice(1),
          ],
        }),
      },
      // Counterexample of seed -47104717 (tick 213): a JSON entry (its '"status": ' holds a colon), then an "ikke som" entry in
      // the next sentence, then an em dash. The colon belongs to the sentence before, so the x-ikke-y is owed; the model
      // once counted it into the next sentence and skipped the hit.
      {
        name: 'a colon in the sentence before a contrast',
        enters: ['danish'],
        build: (h: History): History => ({
          ...h,
          tag: 'da-DK',
          joiner: ' ',
          sentences: [
            'The answer was {"status": "ok"} today.',
            'Det kører i hverdagen, ikke som et projekt ved siden af.',
            'We build it — you run it.',
          ].map((text) => ({
            kind: 'entry' as const,
            pick: listFor('da').findIndex((e) => bare(e.text) === text),
            case: 'as written' as const,
            apos: "'",
            ws: ' ',
          })),
        }),
      },
    ],
  },
  resolve,
  model,
  driver,
  check: (_p, o, expected) => differs('hits', 'S1 caught', hitsOf(o), expected) ?? pass,
  calibrations: [
    {
      name: 'a lost hit',
      law: 'S1 caught',
      history: { constructed: 'an entry in upper case' },
      corrupt: dropFirstHit,
    },
  ],
})

oracleProperty({
  id: 'slop-boundary',
  owns: ['src/audit/slop.ts'],
  law: {
    statement:
      'S2 boundary: for every listed word that touches a letter (any Unicode letter) where the list puts a word boundary, findSlop reports nothing for it.',
    authority: `src/audit/slop.ts:1-5 (D-100: phrases, so words); ${DECISION}: the boundary is Unicode-aware.`,
    limits:
      'Only edges the list bounds with \\b; a pattern whose edge is open ("X, not Y") is not glued.',
  },
  histories: {
    arbitrary: historyArb(fc.oneof(glueArb, plainArb)),
    runs: 100,
    fixedSeeds: [20261204],
    states: ['non-ASCII letter glued', 'danish'],
    measured: [],
    constructed: [
      {
        name: 'ø glued to a Danish word',
        enters: ['non-ASCII letter glued', 'danish'],
        build: (h: History): History => ({
          ...h,
          tag: 'da',
          sentences: [
            { kind: 'glued', pick: 4, letter: 'ø', side: 'start', case: 'as written' },
            ...h.sentences.slice(1),
          ],
        }),
      },
      {
        name: 'é glued to an English word',
        enters: ['non-ASCII letter glued'],
        build: (h: History): History => ({
          ...h,
          tag: 'en',
          sentences: [
            { kind: 'glued', pick: 20, letter: 'é', side: 'end', case: 'as written' },
            ...h.sentences.slice(1),
          ],
        }),
      },
    ],
  },
  resolve,
  model,
  driver,
  check: (_p, o, expected) => differs('hits', 'S2 boundary', hitsOf(o), expected) ?? pass,
  calibrations: [
    {
      name: 'a glued word flagged',
      law: 'S2 boundary',
      history: { constructed: 'é glued to an English word' },
      corrupt: addHit,
    },
  ],
})

oracleProperty({
  id: 'slop-clean',
  owns: ['src/audit/slop.ts'],
  law: {
    statement:
      'S3 clean: for every text made only of plain words (no listed word, no comma, no dash), in any case, findSlop reports nothing.',
    authority: `src/audit/slop.ts:3-4 ("each pattern earns its place by being … rare in plain writing"); ${DECISION}.`,
    limits:
      'The plain vocabulary is a fixed list of English and Danish words, with and without Danish and accented letters.',
  },
  histories: {
    arbitrary: historyArb(plainArb),
    runs: 100,
    fixedSeeds: [20261204],
    states: ['danish'],
    measured: [],
    constructed: [
      {
        name: 'a Danish plain page',
        enters: ['danish'],
        build: (h: History): History => ({
          ...h,
          tag: 'da',
          sentences: [{ kind: 'plain', picks: [42, 1, 2], case: 'upper' }, ...h.sentences.slice(1)],
        }),
      },
    ],
  },
  resolve,
  model,
  driver,
  check: (_p, o, expected) => differs('hits', 'S3 clean', hitsOf(o), expected) ?? pass,
  calibrations: [
    {
      name: 'plain text flagged',
      law: 'S3 clean',
      history: { constructed: 'a Danish plain page' },
      corrupt: addHit,
    },
  ],
})

// S4 runs every entry of the catalog, once per language it applies to.
const listed: History[] = CATALOG.flatMap((e) =>
  (e.lang === 'any' ? (['en', 'da'] as const) : [e.lang]).map((tag) => ({
    tag,
    sentences: [
      {
        kind: 'entry' as const,
        pick: listFor(tag).indexOf(e),
        case: 'as written' as const,
        apos: "'",
        ws: ' ',
      },
    ],
    joiner: ' ',
  })),
)

oracleProperty({
  id: 'slop-listed',
  owns: ['src/audit/slop.ts'],
  law: {
    statement:
      'S4 listed: for every entry of the list, alone in its own sentence in its language, findSlop reports exactly its rule.',
    authority: `src/audit/slop.ts:17-128 (the list, D-100); ${DECISION}.`,
    limits: 'One concrete sentence per listed form; the catalog is written by hand from the list.',
  },
  histories: listed,
  label: (h) => `${h.tag} ${resolve(h).text}`,
  resolve,
  model,
  driver,
  check: (_p, o, expected) => differs('hits', 'S4 listed', hitsOf(o), expected) ?? pass,
  calibrations: [
    {
      name: 'an entry missed',
      law: 'S4 listed',
      history: { enumerated: 0 },
      corrupt: dropFirstHit,
    },
  ],
})

// ── S5 and S6: the cut, and the fix in the block's language ────────────────────────────────────────────────────────
// The two rules of language any carry a fix per language (D-104); one word of each tells the languages apart.
const FIX_WORD: Record<string, Record<Lang, string>> = {
  'em-dash': { en: 'full stop', da: 'punktum' },
  'spaced-dash': { en: 'full stop', da: 'punktum' },
  'machine-text': { en: 'plain words', da: 'almindelige ord' },
}
const cappedArb = fc.record({
  tag: fc.constantFrom(...TAGS),
  sentences: fc.array(fc.oneof(entryArb, plainArb), { minLength: 1, maxLength: 6 }),
  joiner: fc.constantFrom(...WS),
  max: fc.nat(6),
}) as fc.Arbitrary<History>
type Hit = { id: string; fix: unknown }
const callHits = async (
  p: Plan,
  max: number,
  observe: (checkpoint: string, value: unknown) => void,
) => {
  for (const s of p.states) observe('reach', s)
  try {
    const { findSlop } = await import('../src/audit/slop.ts')
    const hits = findSlop(p.text, p.tag, max)
    observe(
      'hits',
      Array.isArray(hits)
        ? hits.map((h) => ({ id: h.id, fix: h.fix }))
        : { returned: String(hits) },
    )
  } catch (error) {
    observe('hits', { error: String(error) })
  }
}

oracleProperty({
  id: 'slop-max',
  owns: ['src/audit/slop.ts'],
  law: {
    statement:
      'S5 at most max: for every text and every max from 0, findSlop returns the slop in the text cut to max: min(max, n) hits for a text of n listed entries, each the rule of one of them.',
    authority: `src/audit/slop.ts:132 ("At most \`max\`"); ${DECISION}: the max cut is a law.`,
    limits:
      'Which of the hits survive the cut is not checked, only how many and that each belongs to an entry.',
  },
  histories: {
    arbitrary: cappedArb,
    runs: 100,
    fixedSeeds: [20261204],
    states: ['cut'],
    measured: [
      'upper case',
      'typographic apostrophe',
      'other whitespace',
      'danish',
      'same rule twice',
    ],
    constructed: [
      {
        name: 'three entries, max 1',
        enters: ['cut'],
        build: (h: History): History => ({
          ...h,
          tag: 'en',
          max: 1,
          sentences: [0, 1, 2].map((pick) => ({
            kind: 'entry' as const,
            pick,
            case: 'as written' as const,
            apos: "'",
            ws: ' ',
          })),
        }),
      },
    ],
  },
  resolve: (h: History) => ({ ...resolve(h), max: h.max ?? 0 }),
  model: (p) => ({ count: Math.min(p.max, p.entries.length), ids: p.entries.map((e) => e.id) }),
  driver: (p, observe) => {
    if (p.entries.length > p.max) observe('reach', 'cut')
    return callHits({ ...p, states: p.states.filter((s) => s !== 'cut') }, p.max, observe)
  },
  check: (_p, o, expected) => {
    const hits = hitsOf(o) as Hit[] | object
    if (!Array.isArray(hits))
      return differs('hits', 'S5 at most max', hits, `${expected.count} hits`) ?? pass
    const pool = [...expected.ids]
    const strays = hits.filter((h) => {
      const i = pool.indexOf(h.id)
      if (i < 0) return true
      pool.splice(i, 1)
      return false
    })
    return (
      differs(
        'hits',
        'S5 at most max',
        { count: hits.length, strays: strays.map((h) => h.id) },
        { count: expected.count, strays: [] },
      ) ?? pass
    )
  },
  calibrations: [
    {
      name: 'one hit past the cut',
      law: 'S5 at most max',
      history: { constructed: 'three entries, max 1' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'hits'
            ? { ...x, value: [...(x.value as Hit[]), ...(x.value as Hit[])] }
            : x,
        ),
    },
  ],
})

oracleProperty({
  id: 'slop-fix-language',
  owns: ['src/audit/slop.ts'],
  law: {
    statement:
      "S6 fix in the block's language: for every hit, its fix is a non-empty text; for a rule of language any it is the fix in the block's language (English for an English block, Danish for a Danish one).",
    authority: `src/audit/slop.ts:12 and 132-133 (D-104: "Each hit's fix is in the block's language"); ${DECISION}: the fix language is a law.`,
    limits:
      "A one-language rule's fix is checked to be a non-empty text, not word for word; the hit's match text is not checked.",
  },
  histories: {
    arbitrary: historyArb(fc.oneof(entryArb, plainArb)),
    runs: 100,
    fixedSeeds: [20261204],
    states: ['any-language rule', 'danish'],
    measured: ['upper case', 'typographic apostrophe', 'other whitespace', 'same rule twice'],
    constructed: [
      {
        name: 'an em dash on a Danish page',
        enters: ['any-language rule', 'danish'],
        build: (h: History): History => ({
          ...h,
          tag: 'da',
          sentences: [
            { kind: 'entry', pick: 0, case: 'as written', apos: "'", ws: ' ' },
            ...h.sentences.slice(1),
          ],
        }),
      },
      {
        name: 'a spaced dash on an English page',
        enters: ['any-language rule'],
        build: (h: History): History => ({
          ...h,
          tag: 'en',
          sentences: [
            { kind: 'entry', pick: 1, case: 'as written', apos: "'", ws: ' ' },
            ...h.sentences.slice(1),
          ],
        }),
      },
    ],
  },
  resolve,
  model: (p) => p.lang,
  driver: (p, observe) => {
    if (p.entries.some((e) => e.lang === 'any')) observe('reach', 'any-language rule')
    return callHits(p, 50, observe)
  },
  check: (_p, o, lang) => {
    const hits = hitsOf(o) as Hit[] | object
    if (!Array.isArray(hits))
      return differs('hits', "S6 fix in the block's language", hits, 'a list of hits') ?? pass
    for (const h of hits) {
      const word = FIX_WORD[h.id]?.[lang]
      const ok = typeof h.fix === 'string' && h.fix.length > 0 && (!word || h.fix.includes(word))
      if (!ok)
        return (
          differs(
            `fix of ${h.id}`,
            "S6 fix in the block's language",
            h.fix,
            word ? `a ${lang} fix (with "${word}")` : 'a non-empty fix',
          ) ?? pass
        )
    }
    return pass
  },
  calibrations: [
    {
      name: 'the English fix on a Danish page',
      law: "S6 fix in the block's language",
      history: { constructed: 'an em dash on a Danish page' },
      corrupt: (t) =>
        t.map((x) =>
          x.checkpoint === 'hits'
            ? {
                ...x,
                value: (x.value as Hit[]).map((h) => ({
                  ...h,
                  fix: 'a full stop, comma, colon or parentheses',
                })),
              }
            : x,
        ),
    },
  ],
})
