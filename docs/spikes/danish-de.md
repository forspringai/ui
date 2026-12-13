# Spike: can "never De" be checked with almost no false alarms? (inventory row 22)

Date: 11 Dec 2026. No D-number: a spike changes no rule. If BUILD, the next plan numbers it from D-188 up.
Policy being checked: brand/README.md section 7, "in Danish, 'I/jer' for the customer company in marketing and sales,
'du' for the person on product screens, never 'De'" (hub D-118). No src or test change in this spike.

## Verdict: DROP for now (build only when real formal-De text exists to measure)

The pattern is precise on invented text (10 of 10 formal found, 0 of 10 not-formal flagged), but our own Danish text
contains **no** formal De at all, so there is nothing to catch and no measured recall on real copy. The only hit in
our own text is a false alarm. A rule would earn nothing today. Revisit if the corpus (D-149) gains labelled formal-De
blocks, or if a Danish page from a translator or a customer-facing flow starts to use "De". Section 7 and D-118 stay
the control; a reviewer reads Danish copy anyway.

Caveat on the verdict: the hand set is written by the same person who wrote the pattern, so its 100% says only that
the pattern is coherent, not how it does on unseen copy.

## Pattern(s) tried

Run by a throwaway script (scratchpad, not committed). A hit is a capital-D word that is a whole word (not Det, Dette,
Der, Dag):

- **A (all three)**: `De`, `Dem`, `Deres`; flagged when the previous non-space character is not one of `. ! ? : " “ ” „ « » ' ‘ ’`
  and not the start of the text, and the next word is not capitalised (rules out names like "De Grønne Hjem ApS").
- **B (Dem alone)**: A restricted to `Dem`. Nearly always formal mid-sentence.
- **C (Deres alone)**: A restricted to `Deres`. Same.
- (**De alone** is also reported, as it is the noisy one: it is also "they" at a sentence start.)

The script treats the whole text as one stream. A real rule must also skip the start of a block element (heading, li,
td, button, label) using the DOM, which the plain-text run below could not do (see the one hit in source 2).

## Corpus

Read first: test/evals/slop-corpus.json is 93 labelled blocks (47 da, 46 en), loaded by test/evals/slop.eval.test.ts
(the brief said test/slop.eval.test.ts; the file is under test/evals/). The corpus is invented text (D-55).

| Source | Content | Words |
|---|---|---|
| 1. slop corpus, Danish blocks | 47 blocks | 511 |
| 1b. slop corpus, English blocks (control) | 46 blocks | 595 |
| 2a. dist/demo/pages/*.da.html | 14 Danish pages, tags/script/style stripped | 2016 |
| 2b. src/refusals.ts, src/pages.ts, src/connect.ts | whole files (Danish and English strings and code) | 2072 / 2232 / 1800 |
| 3. hand set | 20 sentences, labelled by the spike author | about 150 |

## Results

Columns: capital-De words in the source / flagged by A / of those flagged: true formal address / false alarm.

| Source | Cap. De/Dem/Deres | A hits | B (Dem) | C (Deres) | De alone | True formal | False alarm |
|---|---|---|---|---|---|---|---|
| 1. slop corpus, da | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1b. slop corpus, en | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2a. kit pages `*.da.html` | 1 | 1 | 0 | 0 | 1 | 0 | 1 (element start) |
| 2b. src/refusals.ts | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2b. src/pages.ts | 1 | 0 (the string starts a literal) | 0 | 0 | 0 | 0 | 0 |
| 2b. src/connect.ts | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3. hand set, 10 formal | 10 | 10 | 3 | 4 | 4 (De) | 10 | 0 |
| 3. hand set, 10 not formal | 7 cap. De, all sentence start, quote, colon or name | 0 | 0 | 0 | 0 | 0 | 0 |

The one real hit: `src/pages.ts:54`, `canAdd: 'De kan invitere dig'` ("They can invite you", the admins who can
invite). It is a label that begins with De, meaning "they", so it is a sentence/element start and a false alarm. It
shows up in the stripped page text (pattern A, "De" alone) because stripping tags removes the block boundary; with the
DOM-aware start-of-block exclusion the rule must have, it is not flagged.
Precision and recall, where a labelled set exists (source 3 only, 20 sentences): precision 10/10 = 100%, recall
10/10 = 100%, with the list of cases in the script run: the 10 formal were `Vi sender Dem en faktura`, `Har De
spørgsmål, så ring`, `hvis De ønsker det`, `Deres oplysninger`, `Tak for Deres henvendelse`, `Vi kontakter Dem`, `Hvis
De ikke kan logge ind`, `Log ind med Deres e-mail`, `hjælpe Dem videre`, `at De opdaterer Deres kodeord`; the 10 not
formal were `De fleste kunder vælger ...` (sentence start), `Vi hjælper. De Grønne Hjem ApS ...` and `Kunden De Grønne
Hjem ApS ...` (invented names), `Læs mere om de nye regler`, `de fleste vælger os`, `"De bedste resultater ..."` (quote),
`Spørgsmål? De fleste svar ...`, `Han sagde: De er velkomne` (colon), `hvad de andre siger`, `hos De Små Virksomheder A/S`.
Not measured: precision and recall on real Danish copy, because the real corpus has zero formal-De positives.

Weak spots seen while writing the set, to carry into any build: (a) a formal De after a colon or a quote opening a
sentence is missed (recall loss, by design); (b) "Dem" and "Deres" are never "they", so B and C alone have almost no
false-alarm risk, whereas "De" alone is the only ambiguous word; (c) a name with a lowercase second word ("De
danske ...") would be a false alarm for the `De` word.

## Own suite sites (forspring.ai, sitespring.app, dataspring.app, appspring.app, pulsespring.app, www.flowspring.app)

Not run: the box cannot reach the internet (`curl https://forspring.ai/da/` fails with exit 35, SSL_ERROR_SYSCALL).
No customer site was tried and none will be (D-55). The lead can run the same pattern on the sites' Danish pages from a
box that is online.

## If BUILD later (not now): proposed shape, for the next plan

- Rule id `formal-de-da`, in src/audit/slop.ts next to the others (em-dash is near line 210), same shape, same
  per-page cap of 30. Severity: **warning**, like the other ai-slop ids: a capital De can be a name.
- Tier 1 (very low noise): `Dem`, `Deres` mid-sentence on lang=da. Tier 2: `De` only with a lowercase next word, not at the
  start of a block, not after `. ! ? : "`.
- Ten labelled cases to add to slop-corpus.json (invented names only; each is a block with lang `da`):

| # | Text | Label | Why |
|---|---|---|---|
| 1 | Vi sender Dem en faktura, så snart ordren er pakket. | slop | formal Dem |
| 2 | Har De spørgsmål, så ring til os. | slop | formal De |
| 3 | Tak for Deres henvendelse. Vi svarer inden for en dag. | slop | formal Deres |
| 4 | Log ind med Deres e-mail og vælg en organisation. | slop | formal Deres |
| 5 | Hvis De ikke kan logge ind, kan vi hjælpe Dem videre. | slop | formal De and Dem |
| 6 | De fleste kunder vælger den årlige plan. | clean | De = "most", sentence start |
| 7 | Kunden De Grønne Hjem ApS bruger tjenesten hver dag. | clean | invented name |
| 8 | Læs mere om de nye regler for fakturering. | clean | lower case de |
| 9 | "De bedste resultater kommer først," siger Jonas. | clean | quote start |
| 10 | Du kan invitere dem, der skal være med. | clean | lower case dem, du-form |

Mind the eval floors (D-149): adding slop blocks the list misses lowers recall until the rule lands, so the five slop
blocks go in together with the rule.
