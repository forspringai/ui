# Spike: a stop-word detector for "one language per page" (inventory row 25)

Status: finished 11 Dec 2026. No D-number: a spike changes no rule. No src or test change.

Question: can a simple stop-word detector find a block in the wrong language on a page without flagging names and terms? brand/README.md section 7 says customer-facing copy is Danish with English available, one language per page; internal docs and operator screens may be English. An element with its own `lang` is correct markup for a quote (WCAG 3.1.2) and is never a finding.

## Method

A throwaway Playwright script (kept in scratch, not committed) loaded each page in Chromium and collected blocks.

**Block:** `p, li, td, th, dd, figcaption, blockquote, h1-h6, label, button, a`. Visible only (not `display:none`, not `visibility:hidden`, not zero-size). Own text only: text nodes plus inline descendants, with nested blocks, `[lang]` descendants and code left out. Whitespace collapsed. Left out: anything inside `code, pre, kbd, samp, [translate=no]`, and any element whose nearest `lang` differs from the `<html lang>` (that is correct markup).

**Words:** lower-case, split on non-letters (so `not_signed_in` becomes three words), words with a digit dropped, and the names forspring, dataspring, sitespring, appspring, pulsespring, flowspring, spring, brainspring dropped.

**Danish stop words (29):** og, er, det, at, en, et, til, på, med, for, ikke, vi, du, af, der, som, har, kan, jeres, din, dit, jer, om, fra, eller, skal, vil, når, hvis.

**English stop words (25):** the, and, is, to, of, in, for, with, you, we, your, not, this, that, are, it, be, can, will, or, from, if, when, our, an.

(`for` sits in both lists and counts for both, as briefed.)

**Classification:** a block with at least N words is `da` if Danish hits are at least 2 and at least twice the English hits, `en` the other way round, otherwise `unsure`. Blocks under N words are not classified (`short`). N = 4, 6, 8 were tried.

## Pages measured

Counts are blocks classified `da / en / unsure` at N = 4, 6, 8. "Blocks" is all collected blocks (the rest are `short`).

| Page | html lang | Blocks | N=4 | N=6 | N=8 |
|---|---|---|---|---|---|
| kit pages, 14 Danish (`dist/demo/pages/*.da.html`), summed | da | 340 | 42/0/107 | 41/0/48 | 31/0/22 |
| kit pages, 14 English + lead.en (15 files, `*.en.html`), summed | en | 351 | 0/65/87 | 0/60/31 | 0/40/14 |
| e.g. approval.da / approval.en | da / en | 69 | 8/0/28 · 0/19/17 | 8/0/19 · 0/18/10 | 6/0/12 · 0/13/5 |
| e.g. connect.da / connect.en | da / en | 35 | 4/0/10 · 0/7/7 | 4/0/5 · 0/6/3 | 4/0/2 · 0/5/1 |
| kit demo `dist/demo/index.html` | da | 413 | 52/**1**/56 | 44/0/15 | 36/0/7 |
| kit demo with data-product = spring, sitespring, dataspring, appspring, pulsespring, flowspring | da | 413 each | identical to above | identical | identical |
| `dist/demo/brand/index.html` | **en** | 799 | **10**/253/98 | **9**/242/63 | **9**/232/40 |
| `dist/demo/brand/one-page.html` | en | 38 | 0/11/4 | 0/11/3 | 0/9/1 |
| `dist/demo/buttons.html` | en | 131 | 0/15/27 | 0/11/7 | 0/7/5 |
| `test/fixtures/tasks.da.html` | da | 47 | 4/0/4 | 4/0/2 | 4/0/2 |
| `bar-tasks`, `bar-one-look`, `bar-phone` (`.da` and `.en`), each | da / en | 21 / 8 / 11 | 0/0/1 | 0/0/0 | 0/0/0 |
| scratch fixture `mixed.da.html` (planted) | da | 5 | 2/**2**/0 | 2/**2**/0 | 2/**2**/0 |

Per-page rows for all 29 kit pages are in the script's output; the sums above are over them. Every Danish kit page classifies only `da` or `unsure`, every English one only `en` or `unsure`: the detector never disagreed with `<html lang>` on a kit page, at any N.

Notes:
- The kit demo has no language toggle and no per-product text: the radio only sets `data-product`, so the six product runs are the same text and the same numbers. The demo is Danish (`lang="da"`); its English is in `lang="en"` spans and linked pages, which are exempt.
- `dist/demo/brand/index.html` has `lang="en"` (an internal brand document, so English is allowed by section 7). `brand/one-page.html` and `buttons.html` are `lang="en"` too.
- The six `bar-*` fixtures and `tasks.da.html` are small and mostly short labels, so nearly everything is `short`.
- Our own suite sites (forspring.ai, sitespring.app, dataspring.app, appspring.app, pulsespring.app, www.flowspring.app) were **not measured**: the box has no internet (`curl https://forspring.ai` fails at the TLS handshake). That is a gap: the sites are where mixed copy is most likely, and this spike says nothing about them.

## Blocks that disagree with the page's lang, judged

Only blocks classified the other way round can be judged: a block agreeing with the page is correct by definition, and an `unsure` block has no verdict. (The `unsure` pile is large, 14% (demo) to 31% (kit pages) of blocks at N=4, which is the recall cost; I did not hand-read it.)

| Page | N it appears at | Block | Judgement |
|---|---|---|---|
| kit demo | 4 only | `<li>` "Afvist: not_signed_in" (read as en) | **False alarm: code identifier.** `not_signed_in` is a reason code; splitting on underscores gives "not", "in". Gone at N=6. |
| brand/index | 4, 6, 8 | 8 table cells and list items holding Danish copy examples ("ikke bare X, men Y", "Spring er AI-kollegaen i jeres Slack...", "BrainSpring samler det, ...", and the like) on an English page | **True mix, not a fault by policy.** They are quotes of Danish copy and should carry `lang="da"` (WCAG 3.1.2), but the page is an internal English doc (section 7). |
| brand/index | 4, 6, 8 | "Owner, Admin, Member, Viewer / Ejer, Administrator, Medlem, Læser ..." | **True mix, exempt:** a bilingual glossary on an internal page. |
| brand/index | 4 only | "Tjek, at du er online" (read as da) | **True mix, exempt:** a Danish example, internal page. |
| brand/index | 4, 6, 8 | "WCAG 2.2 AA on every surface, both themes. Text at least 4.5:1, marks and other non-text graphics at least 3:1." (read as da) | **False alarm: stop-word collision.** "at" (twice, "at least") is a Danish stop word, "and" and "on" are not enough on the English side. A swap of the language was not in the page. |
| scratch mixed.da | 4, 6, 8 | two English paragraphs on a Danish page (one with no `lang`, one worded like a quote) | **True positive** (planted). The paragraph with its own `lang="en"` was exempt; the Danish paragraph with "Single Sign-On" and "e-mail" was not flagged. |

Customer pages (29 kit pages, the Danish demo, the fixtures): **0 true faults found, 1 false alarm at N=4, 0 at N=6 and N=8.** So the detector found nothing on our customer-facing pages, which is the good news (they are clean), but it also means precision on real faults rests on the planted fixture.

## Precision at three thresholds

Precision here = flagged blocks that really were in the other language / flagged blocks. Real pages only (the planted fixture left out; with it, add 2 true to each cell).

| N | Flagged | True mix | False alarms | Precision (any real mix) | Precision counting only blocks that would be a fault by policy (customer-facing page) |
|---|---|---|---|---|---|
| 4 | 11 | 9 | 2 (identifier, "at least") | 82% | n/a: 0 flagged on customer pages that were true; 1 false |
| 6 | 9 | 8 | 1 ("at least") | 89% | n/a: 0 flagged on customer pages |
| 8 | 9 | 8 | 1 ("at least") | 89% | n/a: 0 flagged on customer pages |

The honest reading: on customer pages the count is 0 faults and 0 to 1 false alarms, so false alarms are rare (1 on all customer-facing pages at N=4, 0 at N=6). The two false alarms were of two kinds: a code identifier with underscores split into words, and English text containing "at" (Danish `at` = "that", here "at least"). Names, product words, English terms in Danish sentences ("Single Sign-On", "e-mail") did **not** cause a false alarm: the two-hits-and-twice-the-other rule plus a 4-word minimum absorbs a lone term.

The worry in triage row 25 (products quote English names and terms) did not show up in the data. The weakness is the other end: a block with only one or two stop words, or short UI labels, is `unsure` or `short`, so a short English sentence on a Danish page is missed (recall is bounded by N).

## Verdict: BUILD, narrow, as a review finding

The detector is cheap (about 60 lines of script), false alarms are low (0 on the 29 kit pages at any N), and a planted mixed paragraph is caught. The risk is the suite sites and real copy, which this box could not measure. So build it narrow, as **review**, and widen only after a run over the suite sites. If the lead would rather not build without the site numbers, DROP is also defensible: run this script over the six sites first (it is one line to add the URLs) and decide then.

Proposed rule (next plan numbers it from D-188 up):

- **Rule id:** `one-language`.
- **Severity:** `review` (as `lang-switch` is), not `error`: a stop-word list can be fooled by a quote, and the author decides.
- **Minimum words:** 6 (after dropping names and words with a digit). N=4 added one false alarm for no extra true hit on customer pages.
- **Ratio:** classify as the other language only when its stop-word hits are at least 2 and at least twice the page language's hits (as measured).
- **Scope:** only pages whose `<html lang>` is `da` or `en`; the language to compare is `<html lang>`.
- **Exempt:** `code, pre, kbd, samp, [translate=no]`, any element whose nearest `lang` differs from the page, `script, style, template`, hidden elements; words with a digit; the product and suite names listed above; identifiers (tokens with `_`, `/`, `.` or camelCase are removed before tokenising, so `not_signed_in` stays out of the count). Suggested tweak, not measured: drop `at` from the Danish list (it caused the "at least" false alarm) and re-measure before shipping.
- **Internal pages:** skip pages the profile marks internal or operator (section 7), or the rule flags the brand doc on the Danish examples. The ui-audit site profile (D-164) is where that would be set.
- **Finding text:** `<p> "We build ..." reads as English on a Danish page (lang=da): translate it or mark it lang="en"` (first 3 words quoted, tag name first, page language in brackets).

Caveats for the build tick: measure the six suite sites (both languages) before turning it on by default; test fixtures needed: a green page with a `lang="en"` quote, a red page with a bare English paragraph, a page with `Afvist: not_signed_in`-style identifiers, and an English page with "at least". Not covered here: languages other than da and en, text in images, `aria-label` and `title` text, and `<option>` text.
