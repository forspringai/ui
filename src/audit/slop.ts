// ai-slop (D-100): the phrases that mark machine-written copy, in English and Danish, found in a page's rendered text.
// It does not detect who wrote a text; it flags the patterns readers have learned to read as filler, so a person can
// rewrite them. The voice behind it is brand/voice.md; the list is short on purpose (each pattern earns its place by being
// common in generated copy and rare in plain writing), and every finding is a warning: a quote, a name or a deliberate
// line can keep its words.
//
// English patterns: several are ported from vale-ai-tells (https://github.com/tbhb/vale-ai-tells, MIT, (c) 2025-2026 Tony
// Burns): ContrastiveFormulas, ContrastiveNegation, AffirmativeFormulas, ClosingPleasantries, VocabularySwap, EmDashUsage,
// narrowed to what a product page says. The Danish patterns are ours (no maintained linter has Danish ones).

/**
 * Which elements ui-audit (and SiteSpring's audit slop) read as a block of copy (D-100, D-128): the text tags, and an element
 * with a table role (a div or span that stands in for a td or th). Defined here once; page.ts gets it as an argument.
 */
export const SLOP_BLOCK_SELECTOR =
  "p, li, h1, h2, h3, h4, h5, h6, td, th, blockquote, figcaption, caption, dd, dt, summary, label, button, legend, [role=cell], [role=gridcell], [role=rowheader], [role=columnheader]";
/** What a block's text skips: code, a marked third-party label (the words are another product's own). Used with Element.closest(). */
export const SLOP_SKIP_SELECTOR = "code, kbd, samp, pre, script, style, template, noscript, [data-third-party-words]";

export type SlopLang = "en" | "da";
/** A rule's fix: one text for a one-language rule; for a rule of any language, the fix in each (D-104). */
export type SlopRule = { id: string; lang: SlopLang | "any"; re: RegExp; fix: string | Record<SlopLang, string> };

const w = (words: string[]) => words.join("|");

// JavaScript's \b is ASCII-only, even under the u flag, so "\bselve\b" finds "selve" inside "øselve". Every rule's \b
// becomes a boundary between a word character (a letter, mark or digit in any script, or _) and anything else.
const W = "[\\p{L}\\p{M}\\p{N}_]";
const unicodeWords = (r: SlopRule): SlopRule => ({ ...r, re: new RegExp(r.re.source.replaceAll("\\b", `(?:(?<!${W})(?=${W})|(?<=${W})(?!${W}))`), r.re.flags) });

export const SLOP_RULES: readonly SlopRule[] = (
  [
  // --- Punctuation, any language -------------------------------------------------------------------------------------
  {
    id: "em-dash",
    lang: "any",
    re: /—/gu,
    fix: {
      en: "a full stop, comma, colon or parentheses (an en dash only in a range: 9–17)",
      da: "punktum, komma, kolon eller parentes (tankestreg kun i et interval: 9–17)",
    },
  },
  {
    id: "spaced-dash",
    lang: "any",
    re: /\s–\s/gu,
    fix: {
      en: "a full stop, comma, colon or parentheses: a dash between clauses reads as generated",
      da: "punktum, komma, kolon eller parentes: en tankestreg mellem to led læses som genereret",
    },
  },

  // --- Machine text in front of a person (D-124, Peter 4 Dec 2026: "never lead with JSON for humans") ----------------
  // Raw JSON, a record's id (flw_01..., msg_...), an id field's name (audit_event_id), a hash or a command line is for a
  // machine; a person reads the result in plain words. Code blocks (code, pre, kbd, samp) are not read by the check.
  {
    id: "machine-text",
    lang: "any",
    re: new RegExp(
      [
        String.raw`[{\[]\s*"[\w$-]+"\s*:`, // a JSON object (or an array of them) with a quoted key
        String.raw`\[\s*\{`, // an array of objects
        String.raw`\b[a-z]{2,6}_(?=[0-9a-z]*\d)[0-9a-z]{12,}\b`, // a prefixed id with a digit in it: flw_01m8xmwz...
        String.raw`\b[a-z]+(?:_[a-z]+)*_id\b`, // an id field: audit_event_id, user_id
        String.raw`\b(?:sha256[:-])?[0-9a-f]{32,}\b`, // a hash
        String.raw`(?:^|\s)\$ [a-z][\w.-]*`, // a shell prompt: "$ pnpm deploy"
        String.raw`\b(?:pnpm|npx|npm|yarn|bun|curl|git|wrangler|doppler|sitespring|appspring|dataspring|canon)(?: [\w:./@=-]+){0,4} --?[a-z][\w-]*`, // a command with a flag
      ].join("|"),
      "giu",
    ),
    fix: {
      en: "say the result in plain words; JSON, ids, hashes and commands are for machines",
      da: "sig resultatet med almindelige ord; JSON, id'er, hashes og kommandoer er til maskiner",
    },
  },

  // --- English: contrast formulas ("X, not Y") -----------------------------------------------------------------------
  // Across a full stop the second sentence is the contrast only when it opens "It's"/"This is" and says what it is:
  // "That's ..." points back ("That's the power of"), "It's worth/important" is a preface, "This is not" is a new claim.
  // isnt-just's lookahead mirrors this hinge, so a sentence is one rule's hit or the other's, never both or neither.
  {
    id: "not-x-but-y",
    lang: "en",
    re: /\b(?:it|this|that)(?:'s| is|’s) not (?:just |only |merely |simply |really |about |just about )[^.!?;:—]{1,60}?(?:[,;:—] (?:it|this|that)(?:'s| is|’s) |\. (?:it|this)(?:'s| is|’s) (?!(?:worth|important|not)\b))[^.!?]{1,60}/giu,
    fix: "say what it is; drop the thing it is not",
  },
  { id: "not-just-but", lang: "en", re: /\bnot (?:just|only|merely|simply) [^,.;:!?]{1,50}, but (?:also )?/giu, fix: "say what it is; drop the thing it is not" },
  { id: "x-not-y", lang: "en", re: /\b[\p{L}-]+, not (?:a |an |the )?[\p{L}-]+(?: [\p{L}-]+){0,2}[.!?]/giu, fix: "say what it is; the contrast is a generated cadence" },
  { id: "no-x-no-y", lang: "en", re: /\bno [\p{L}-]+(?: [\p{L}-]+)?, no [\p{L}-]+(?: [\p{L}-]+)?(?:, no [\p{L}-]+)?/giu, fix: "one plain sentence about what there is" },

  // --- English: openers, flourishes, closers -------------------------------------------------------------------------
  { id: "in-todays", lang: "en", re: /\bin today['’]?s (?:fast-paced |digital |modern |ever-changing |competitive )?(?:world|landscape|age|era|market|business environment)\b/giu, fix: "start with the point" },
  { id: "in-a-world", lang: "en", re: /\bin a world (?:where|of)\b/giu, fix: "start with the point" },
  { id: "lets-dive", lang: "en", re: /\blet['’]?s (?:dive|delve|dig) (?:in|into|deeper)\b/giu, fix: "start with the point" },
  { id: "heres-the-thing", lang: "en", re: /\bhere['’]?s (?:the thing|the deal|the kicker|the secret|why (?:this|that|it) matters)\b/giu, fix: "state the point" },
  { id: "thats-the-power", lang: "en", re: /\bthat['’]?s the (?:power|beauty|magic|essence|heart) of\b/giu, fix: "state the point plainly" },
  { id: "whether-youre", lang: "en", re: /\bwhether you['’]?re (?:a |an )?[^,.;:!?]{1,40} or (?:a |an )?[^,.;:!?]{1,40}/giu, fix: "name who it is for" },
  { id: "worth-noting", lang: "en", re: /\bit['’]?s (?:important|worth) (?:to note|noting|mentioning|remembering)\b/giu, fix: "say it; the preface adds nothing" },
  { id: "hope-this-helps", lang: "en", re: /\b(?:i hope this helps|hope this helps|feel free to (?:reach out|ask|contact))\b/giu, fix: "end with the content" },
  // The hand-checked patterns (D-127, cos 3 Dec 2026: a pattern an agent checks by hand becomes a rule with tests).
  { id: "isnt-just", lang: "en", re: /\b(?:it|this|that)(?:['’]s| is) not just\b(?![^.!?;:—]{1,60}(?:[,;:—] (?:it|this|that)(?:['’]s| is) |\. (?:it|this)(?:['’]s| is) (?!(?:worth|important|not)\b)))|\b(?:is|are|was|were)n['’]t just\b|\b(?:are|was|were) not just\b|(?<!\b(?:it|this|that) )\bis not just\b/giu, fix: "say what it is; drop the 'just'" },
  { id: "unlock", lang: "en", re: /\bunlock(?:s|ed|ing)? (?:(?:the|your|new|more|real|hidden|its|their|full) )*(?:power|potential|growth|insights?|value|opportunit(?:y|ies)|revenue|efficienc(?:y|ies)|possibilit(?:y|ies)|success|productivity)\b/giu, fix: "say what they get: 'see', 'find', 'sell more'" },
  { id: "empower", lang: "en", re: /\bempower(?:s|ing|ment)?\b|\bempowered\b(?! (?:to|by)\b)/giu, fix: "say what they can do now" },
  {
    id: "ai-word",
    lang: "en",
    re: new RegExp(
      `\\b(?:${w([
        "delve[sd]?",
        "delving",
        "tapestry",
        "seamless(?:ly)?",
        "supercharge[sd]?",
        "game[- ]changer",
        "revolutioni[sz]e[sd]?",
        "revolutionary",
        "cutting[- ]edge",
        "harness(?:ing)? the power",
        "unleash(?:es|ing)?",
        "elevate (?:your|the)",
        "navigate the complexities",
        "testament to",
        "in the realm of",
        "embark on",
        "next level",
        "leverag(?:e|es|ing)",
        "utili[sz](?:e|es|ing)",
        "synerg(?:y|ies)",
        "holistic",
        "transformative",
        "robust and scalable",
      ])})\\b`,
      "giu",
    ),
    fix: "a plain word (brand/voice.md: no hype)",
  },

  // --- Danish ---------------------------------------------------------------------------------------------------------
  { id: "ikke-x-men-y", lang: "da", re: /\bikke (?:bare |kun |blot |længere bare )?[^,.;:!?]{1,50}, men (?:også )?/giu, fix: "sig, hvad det er; drop det, det ikke er" },
  { id: "x-ikke-y", lang: "da", re: /\b[\p{L}-]+, ikke (?:en |et |de |den |det )?[\p{L}-]+(?: [\p{L}-]+){0,2}[.!?]/giu, fix: "sig, hvad det er; kontrasten er en genereret kadence" },
  { id: "handler-ikke-om", lang: "da", re: /\bdet handler ikke (?:bare |kun )?om [^.!?]{1,60}[.!?,;:—–] ?det handler om\b/giu, fix: "sig, hvad det handler om" },
  { id: "ingen-x-ingen-y", lang: "da", re: /\bingen [\p{L}-]+, ingen [\p{L}-]+(?:, ingen [\p{L}-]+)?/giu, fix: "én almindelig sætning om, hvad der er" },
  { id: "selve", lang: "da", re: /\bselve\b/giu, fix: "slet 'selve': det forstærker ingenting" },
  { id: "i-dagens", lang: "da", re: /\bi dagens (?:digitale |moderne |travle |hurtige |konkurrenceprægede )?(?:verden|samfund|marked|landskab|erhvervsliv)\b/giu, fix: "start med pointen" },
  { id: "i-en-verden", lang: "da", re: /\bi en verden (?:hvor|af|fuld af)\b/giu, fix: "start med pointen" },
  { id: "dykke-ned", lang: "da", re: /\b(?:lad os )?dykke(?:r)? (?:ned|dybere) (?:i|ned)\b/giu, fix: "start med pointen" },
  { id: "uanset-om-du", lang: "da", re: /\buanset om du er (?:en |et )?[^,.;:!?]{1,40} eller (?:en |et )?[^,.;:!?]{1,40}/giu, fix: "sig, hvem det er til" },
  { id: "vaerd-at-bemaerke", lang: "da", re: /\bdet er (?:værd|vigtigt) at (?:bemærke|nævne|understrege|huske)\b/giu, fix: "sig det; indledningen tilføjer intet" },
  // The hand-checked patterns (D-127).
  { id: "det-handler-om", lang: "da", re: /(?<!det handler ikke (?:bare |kun )?om [^.!?]{1,60})(?:^|[.!?:]\s+)det handler (?:i bund og grund |egentlig |grundlæggende |simpelthen |altså )?om\b/giu, fix: "sig det direkte; 'Det handler om' er en indledning" },
  { id: "kort-sagt", lang: "da", re: /\bkort sagt\b/giu, fix: "slet 'kort sagt': sig pointen" },
  { id: "nemt-og-enkelt", lang: "da", re: /\b(?:nemt|let|enkelt|hurtigt|simpelt) og (?:nemt|let|enkelt|hurtigt|simpelt|bekvemt|smertefrit|ubesværet)\b/giu, fix: "sig, hvad der er nemt, og hvor lang tid det tager" },
  { id: "loefte", lang: "da", re: /\bløft(?:e|er|es|ede|et)? (?:din|dit|dine|jeres|vores|deres|virksomhedens|forretningens|kundernes) (?:forretning|virksomhed|salg|omsætning|brand|marketing|kundeoplevelse|indsats|bundlinje|resultater|synlighed|hjemmeside)\b|\bløft(?:e|er|es|ede|et)? [^.!?]{0,40}?til (?:et nyt|næste|det næste) niveau\b/giu, fix: "sig, hvad der bliver bedre, og hvor meget" },
  {
    id: "ai-ord",
    lang: "da",
    re: new RegExp(
      `\\b(?:${w([
        "sømløs(?:t|e)?",
        "banebrydende",
        "revolutionerende",
        "skræddersy(?:r|e|es|et|ede)?",
        "frigør(?:e)? (?:potentialet|jeres potentiale|dit potentiale)",
        "(?:på|til) det næste niveau",
        "game[- ]?changer",
        "holistisk(?:e)?",
        "synergi(?:er)?",
        "i hjertet af",
        "nøglen til succes",
        "en verden af muligheder",
      ])})\\b`,
      "giu",
    ),
    fix: "et almindeligt ord (brand/voice.md: ingen hype)",
  },
  ] as SlopRule[]
).map(unicodeWords);

export type SlopHit = { id: string; match: string; fix: string };

/** The slop in one block of text in `lang` (a page's or the block's own; anything else is read as English). At most `max`.
 * Each hit's fix is in the block's language: a Danish block gets a Danish fix (D-104). */
export function findSlop(text: string, lang: string, max = 10): SlopHit[] {
  const l: SlopLang = lang.slice(0, 2).toLowerCase() === "da" ? "da" : "en";
  const out: SlopHit[] = [];
  // Any whitespace between words reads as one space (a no-break space, a tab, a line break in the source).
  const flat = text.replace(/\s+/gu, " ");
  for (const r of SLOP_RULES) {
    if (r.lang !== "any" && r.lang !== l) continue;
    for (const m of flat.matchAll(r.re)) {
      if (out.length >= max) return out;
      out.push({ id: r.id, match: m[0].trim().replace(/\s+/g, " ").slice(0, 80), fix: typeof r.fix === "string" ? r.fix : r.fix[l] });
    }
  }
  return out;
}
