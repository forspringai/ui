/// <reference lib="dom" />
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
 * Which elements are read as a block of copy, defined here once (D-100, D-128, D-129); ui-audit and SiteSpring's audit slop both
 * take their blocks from collectSlopBlocks() below, configured with SLOP_BLOCK_CONFIG, so they cannot drift.
 *
 * A listed block: the text tags, and an element with a table role (a span that stands in for a td or th).
 */
export const SLOP_BLOCK_SELECTOR =
  'p, li, h1, h2, h3, h4, h5, h6, td, th, blockquote, figcaption, caption, dd, dt, summary, label, button, legend, [role=cell], [role=gridcell], [role=rowheader], [role=columnheader]'
/** Skipped: code and the like, a marked third-party label, and an element marked data-slop-ok. Used with Element.closest(). */
export const SLOP_SKIP_SELECTOR =
  'code, kbd, samp, pre, script, style, template, noscript, svg, math, select, option, textarea, head, [data-third-party-words], [data-slop-ok]'
/** Transparent inline elements: their text belongs to the parent block (D-129). A span is not transparent. */
export const SLOP_TRANSPARENT_SELECTOR =
  'a, abbr, b, bdi, bdo, cite, data, dfn, em, i, mark, q, s, small, strong, sub, sup, time, u, var, br, wbr'

export type SlopBlockConfig = {
  block: string
  skip: string
  transparent: string
  /** When set, each block's element gets this attribute with the block's `n`, so the caller can find it again (and clear it). */
  mark?: string
  /**
   * Also leave out text the browser does not render (a style sheet's display:none, visibility:hidden), as Element.checkVisibility()
   * says; text in a closed details is still read. A plain boolean, so it survives page.evaluate. Off by default: the default reads
   * the element tree and attributes only, so a DOM without layout (linkedom) gives the same blocks. ui-audit sets it.
   */
  layoutHidden?: boolean
}
/** The three selectors, as collectSlopBlocks() takes them. */
export const SLOP_BLOCK_CONFIG: SlopBlockConfig = {
  block: SLOP_BLOCK_SELECTOR,
  skip: SLOP_SKIP_SELECTOR,
  transparent: SLOP_TRANSPARENT_SELECTOR,
}
/** A block of copy: the element's tag, the nearest lang (lower case), its text (whitespace collapsed, at most 2,000 characters) and its place in the list. */
export type SlopBlock = { n: number; tag: string; lang: string; text: string }

/**
 * The blocks of copy of the document it runs in (D-129), in document order. Self-contained on purpose: it uses nothing outside
 * itself, so a caller can send it to a browser (`page.evaluate(collectSlopBlocks, SLOP_BLOCK_CONFIG)`) or call it where `document`
 * is a DOM (jsdom). It returns plain data. At most 400 blocks; a block is 3 to 2,000 characters.
 *
 * - A listed block (SLOP_BLOCK_SELECTOR) that holds no listed block itself: all its text, except what sits in a skipped element.
 * - A loose block (D-129): an element that is not listed and not transparent, has no listed block, skipped element or hidden
 *   element as an ancestor (or itself), and has own visible text: a non-whitespace text node whose nearest non-transparent
 *   ancestor it is. Its text is those own text nodes plus the text of its transparent descendants, at any depth. A loose
 *   block may hold listed blocks and other loose blocks; each is read with only its own text.
 * - Not read: skipped elements; a hidden element: [hidden], aria-hidden="true" or an inline display:none on it or an ancestor
 *   (listed and loose blocks alike). Only the element tree and attributes are used: no layout, no computed style, so a DOM
 *   without layout (linkedom) gives the same list as a browser. With `layoutHidden` (ui-audit) an element the browser does not
 *   render is also left out, by checkVisibility() when the DOM has it; a closed details' content is still read.
 * - `doc`: the document to read; the global `document` when omitted (a browser through page.evaluate).
 */
export function collectSlopBlocks(cfg: SlopBlockConfig, doc?: Document): SlopBlock[] {
  const MAX_BLOCKS = 400
  const MAX_CHARS = 2000
  const hiddenStatic = (el: Element) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      if (
        n.hasAttribute('hidden') ||
        n.getAttribute('aria-hidden') === 'true' ||
        /(?:^|;)\s*display\s*:\s*none/i.test(n.getAttribute('style') ?? '')
      )
        return true
    }
    return false
  }
  // The element itself is statically hidden (its ancestors are checked where a block is chosen); a hidden descendant adds no text.
  const hiddenSelf = (n: Element) =>
    n.hasAttribute('hidden') ||
    n.getAttribute('aria-hidden') === 'true' ||
    /(?:^|;)\s*display\s*:\s*none/i.test(n.getAttribute('style') ?? '')
  const readable = (el: Element) => {
    if (!cfg.layoutHidden || typeof el.checkVisibility !== 'function') return true
    if (el.checkVisibility({ visibilityProperty: true })) return true
    const d = el.closest('details:not([open])')
    return !!d && d.checkVisibility({ visibilityProperty: true })
  }
  // The text a block reads: its own text nodes, and a transparent child's (any depth); `all`: every text node under it.
  // `first` is the first text node with a word in it, where the block starts for ordering.
  const textOf = (root: Element, all: boolean) => {
    let text = ''
    let first: Node | null = null
    const walk = (n: Node) => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          const t = c.nodeValue ?? ''
          if (!first && /\S/.test(t)) first = c
          text += t
        } else if (c.nodeType === 1) {
          const e = c as Element
          if (e.matches(cfg.skip) || hiddenSelf(e)) continue
          if (all || (e.matches(cfg.transparent) && !e.matches(cfg.block))) {
            if (e.matches('br, wbr')) text += ' '
            else walk(e)
          }
        }
      }
    }
    walk(root)
    return {
      text: text.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS),
      first: first as Node | null,
    }
  }
  const hasOwnText = (e: Element) => {
    const look = (n: Node): boolean => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          if (/\S/.test(c.nodeValue ?? '')) return true
        } else if (
          c.nodeType === 1 &&
          (c as Element).matches(cfg.transparent) &&
          !(c as Element).matches(cfg.block) &&
          !(c as Element).matches(cfg.skip) &&
          !hiddenSelf(c as Element) &&
          look(c)
        )
          return true
      }
      return false
    }
    return look(e)
  }
  const found: { el: Element; text: string; first: Node }[] = []
  const add = (el: Element, read: { text: string; first: Node | null }) => {
    if (read.text.length >= 3 && read.first) found.push({ el, text: read.text, first: read.first })
  }
  const body = (doc ?? document).body
  if (!body) return []
  for (const el of [body, ...body.querySelectorAll('*')]) {
    if (el.matches(cfg.block)) {
      if (el.querySelector(cfg.block) || el.closest(cfg.skip) || hiddenStatic(el) || !readable(el))
        continue
      add(el, textOf(el, true))
    } else if (!el.matches(cfg.transparent) && hasOwnText(el)) {
      if (
        el.closest(cfg.skip) ||
        el.parentElement?.closest(cfg.block) ||
        hiddenStatic(el) ||
        !readable(el)
      )
        continue
      add(el, textOf(el, false))
    }
  }
  // Document order is where a block's first word is: a cell's own text after the "Vores" label inside it comes second.
  // (Ordered by one walk of the tree: compareDocumentPosition is missing or wrong in some small DOMs.)
  const order = new Map<Node, number>()
  let at = 0
  for (let n: Node | null = body; n; ) {
    order.set(n, at++)
    if (n.firstChild) n = n.firstChild
    else {
      while (n && n !== body && !n.nextSibling) n = n.parentNode
      n = n && n !== body ? n.nextSibling : null
    }
  }
  found.sort((x, y) => (order.get(x.first) ?? 0) - (order.get(y.first) ?? 0))
  const blocks: SlopBlock[] = []
  for (const f of found.slice(0, MAX_BLOCKS)) {
    if (cfg.mark) f.el.setAttribute(cfg.mark, String(blocks.length))
    blocks.push({
      n: blocks.length,
      tag: f.el.tagName.toLowerCase(),
      lang: (f.el.closest('[lang]')?.getAttribute('lang') ?? '').toLowerCase(),
      text: f.text,
    })
  }
  return blocks
}

export type SlopLang = 'en' | 'da'
/** A rule's fix: one text for a one-language rule; for a rule of any language, the fix in each (D-104). */
export type SlopRule = {
  id: string
  lang: SlopLang | 'any'
  re: RegExp
  fix: string | Record<SlopLang, string>
  /** A match this returns true for is not a hit: `flat` is the whole block, `index` where the match starts. */
  skipIf?: (flat: string, index: number) => boolean
}

/**
 * D-216: a 'X, not Y' clause after a ';' or ':' in the same sentence, a sentence of more than 12 words, is a definition
 * in a spec line. The sentence is the one holding the match (it runs from the last '. ', '! ' or '? ' before it to the
 * next end mark); a colon in a time (9:00) or a URL (://) is not a break.
 */
const afterSpecBreak = (flat: string, index: number): boolean => {
  const ends = [...flat.slice(0, index).matchAll(/[.!?]\s/gu)].map((m) => m.index + 2)
  const start = Math.max(0, ...ends)
  const sentence = flat.slice(start, index)
  const tail = flat.slice(index).search(/[.!?](\s|$)/u)
  const words = flat
    .slice(start, tail < 0 ? undefined : index + tail + 1)
    .split(' ')
    .filter(Boolean).length
  return /;|:(?!\/\/)/u.test(sentence.replace(/\d:\d/gu, '')) && words > 12
}

const w = (words: string[]) => words.join('|')

// JavaScript's \b is ASCII-only, even under the u flag, so "\bselve\b" finds "selve" inside "øselve". Every rule's \b
// becomes a boundary between a word character (a letter, mark or digit in any script, or _) and anything else.
const W = '[\\p{L}\\p{M}\\p{N}_]'
const unicodeWords = (r: SlopRule): SlopRule => ({
  ...r,
  re: new RegExp(
    r.re.source.replaceAll('\\b', `(?:(?<!${W})(?=${W})|(?<=${W})(?!${W}))`),
    r.re.flags,
  ),
})

export const SLOP_RULES: readonly SlopRule[] = (
  [
    // --- Punctuation, any language -------------------------------------------------------------------------------------
    {
      id: 'em-dash',
      lang: 'any',
      re: /—/gu,
      fix: {
        en: 'a full stop, comma, colon or parentheses (an en dash only in a range: 9–17)',
        da: 'punktum, komma, kolon eller parentes (tankestreg kun i et interval: 9–17)',
      },
    },
    {
      id: 'spaced-dash',
      lang: 'any',
      re: /\s–\s/gu,
      fix: {
        en: 'a full stop, comma, colon or parentheses: a dash between clauses reads as generated',
        da: 'punktum, komma, kolon eller parentes: en tankestreg mellem to led læses som genereret',
      },
    },

    // --- Machine text in front of a person (D-124, Peter 4 Dec 2026: "never lead with JSON for humans") ----------------
    // Raw JSON, a record's id (flw_01..., msg_...), an id field's name (audit_event_id), a hash or a command line is for a
    // machine; a person reads the result in plain words. Code blocks (code, pre, kbd, samp) are not read by the check.
    {
      id: 'machine-text',
      lang: 'any',
      re: new RegExp(
        [
          String.raw`[{\[]\s*"[\w$-]+"\s*:`, // a JSON object (or an array of them) with a quoted key
          String.raw`\[\s*\{`, // an array of objects
          String.raw`\b[a-z]{2,6}_(?=[0-9a-z]*\d)[0-9a-z]{12,}\b`, // a prefixed id with a digit in it: flw_01m8xmwz...
          String.raw`\b[a-z]+(?:_[a-z]+)*_id\b`, // an id field: audit_event_id, user_id
          String.raw`\b(?:sha256[:-])?[0-9a-f]{32,}\b`, // a hash
          String.raw`(?:^|\s)\$ [a-z][\w.-]*`, // a shell prompt: "$ pnpm deploy"
          String.raw`\b(?:pnpm|npx|npm|yarn|bun|curl|git|wrangler|doppler|sitespring|appspring|dataspring|canon)(?: [\w:./@=-]+){0,4} --?[a-z][\w-]*`, // a command with a flag
        ].join('|'),
        'giu',
      ),
      fix: {
        en: 'say the result in plain words; JSON, ids, hashes and commands are for machines',
        da: "sig resultatet med almindelige ord; JSON, id'er, hashes og kommandoer er til maskiner",
      },
    },

    // --- English: contrast formulas ("X, not Y") -----------------------------------------------------------------------
    // Across a full stop the second sentence is the contrast only when it opens "It's"/"This is" and says what it is:
    // "That's ..." points back ("That's the power of"), "It's worth/important" is a preface, "This is not" is a new claim.
    // isnt-just's lookahead mirrors this hinge, so a sentence is one rule's hit or the other's, never both or neither.
    {
      id: 'not-x-but-y',
      lang: 'en',
      re: /\b(?:it|this|that)(?:'s| is|’s) not (?:just |only |merely |simply |really |about |just about )[^.!?;:—]{1,60}?(?:[,;:—] (?:it|this|that)(?:'s| is|’s) |\. (?:it|this)(?:'s| is|’s) (?!(?:worth|important|not)\b))[^.!?]{1,60}/giu,
      fix: 'say what it is; drop the thing it is not',
    },
    {
      id: 'not-just-but',
      lang: 'en',
      re: /\bnot (?:just|only|merely|simply) [^,.;:!?]{1,50}, but (?:also )?/giu,
      fix: 'say what it is; drop the thing it is not',
    },
    {
      id: 'x-not-y',
      lang: 'en',
      re: /\b[\p{L}-]+, not (?:(?:a |an |the )?[\p{L}-]+(?: [\p{L}-]+){0,2}|as (?:a |an |the )?[\p{L}-]+(?: [\p{L}-]+){0,4})(?:[.!?]|$)/giu,
      fix: 'say what it is; the contrast is a generated cadence',
      skipIf: afterSpecBreak,
    },
    {
      id: 'no-x-no-y',
      lang: 'en',
      re: /\bno [\p{L}-]+(?: [\p{L}-]+)?, no [\p{L}-]+(?: [\p{L}-]+)?(?:, no [\p{L}-]+)?/giu,
      fix: 'one plain sentence about what there is',
    },

    // --- English: openers, flourishes, closers -------------------------------------------------------------------------
    {
      id: 'in-todays',
      lang: 'en',
      re: /\bin today['’]?s (?:fast-paced |digital |modern |ever-changing |competitive )?(?:world|landscape|age|era|market|business environment)\b/giu,
      fix: 'start with the point',
    },
    {
      id: 'in-a-world',
      lang: 'en',
      re: /\bin a world (?:where|of)\b/giu,
      fix: 'start with the point',
    },
    {
      id: 'lets-dive',
      lang: 'en',
      re: /\blet['’]?s (?:dive|delve|dig) (?:in|into|deeper)\b/giu,
      fix: 'start with the point',
    },
    {
      id: 'heres-the-thing',
      lang: 'en',
      re: /\bhere['’]?s (?:the thing|the deal|the kicker|the secret|why (?:this|that|it) matters)\b/giu,
      fix: 'state the point',
    },
    {
      id: 'thats-the-power',
      lang: 'en',
      re: /\bthat['’]?s the (?:power|beauty|magic|essence|heart) of\b/giu,
      fix: 'state the point plainly',
    },
    {
      id: 'whether-youre',
      lang: 'en',
      re: /\bwhether you['’]?re (?:a |an )?[^,.;:!?]{1,40} or (?:a |an )?[^,.;:!?]{1,40}/giu,
      fix: 'name who it is for',
    },
    {
      id: 'worth-noting',
      lang: 'en',
      re: /\bit['’]?s (?:important|worth) (?:to note|noting|mentioning|remembering)\b/giu,
      fix: 'say it; the preface adds nothing',
    },
    {
      id: 'hope-this-helps',
      lang: 'en',
      re: /\b(?:i hope this helps|hope this helps|feel free to (?:reach out|ask|contact))\b/giu,
      fix: 'end with the content',
    },
    // The hand-checked patterns (D-127, cos 3 Dec 2026: a pattern an agent checks by hand becomes a rule with tests).
    {
      id: 'isnt-just',
      lang: 'en',
      re: /\b(?:it|this|that)(?:['’]s| is) not just\b(?![^.!?;:—]{1,60}(?:[,;:—] (?:it|this|that)(?:['’]s| is) |\. (?:it|this)(?:['’]s| is) (?!(?:worth|important|not)\b)))|\b(?:is|are|was|were)n['’]t just\b|\b(?:are|was|were) not just\b|(?<!\b(?:it|this|that) )\bis not just\b/giu,
      fix: "say what it is; drop the 'just'",
    },
    {
      id: 'unlock',
      lang: 'en',
      re: /\bunlock(?:s|ed|ing)? (?:(?:the|your|new|more|real|hidden|its|their|full) )*(?:power|potential|growth|insights?|value|opportunit(?:y|ies)|revenue|efficienc(?:y|ies)|possibilit(?:y|ies)|success|productivity)\b/giu,
      fix: "say what they get: 'see', 'find', 'sell more'",
    },
    {
      id: 'empower',
      lang: 'en',
      re: /\bempower(?:s|ing|ment)?\b|\bempowered\b(?! (?:to|by)\b)/giu,
      fix: 'say what they can do now',
    },
    {
      id: 'ai-word',
      lang: 'en',
      re: new RegExp(
        `\\b(?:${w([
          'delve[sd]?',
          'delving',
          'tapestry',
          'seamless(?:ly)?',
          'supercharge[sd]?',
          'game[- ]changer',
          'revolutioni[sz]e[sd]?',
          'revolutionary',
          'cutting[- ]edge',
          'harness(?:ing)? the power',
          'unleash(?:es|ing)?',
          'elevate (?:your|the)',
          'navigate the complexities',
          'testament to',
          'in the realm of',
          'embark on',
          'next level',
          'leverag(?:e|es|ing)',
          'utili[sz](?:e|es|ing)',
          'synerg(?:y|ies)',
          'holistic',
          'transformative',
          'robust and scalable',
        ])})\\b`,
        'giu',
      ),
      fix: 'a plain word (brand/voice.md: no hype)',
    },

    // --- Danish ---------------------------------------------------------------------------------------------------------
    {
      id: 'ikke-x-men-y',
      lang: 'da',
      re: /\bikke (?:bare |kun |blot |længere bare )?[^,.;:!?]{1,50}, men (?:også )?/giu,
      fix: 'sig, hvad det er; drop det, det ikke er',
    },
    {
      id: 'x-ikke-y',
      lang: 'da',
      re: /\b[\p{L}-]+, ikke (?:(?:en |et |de |den |det )?[\p{L}-]+(?: [\p{L}-]+){0,2}|som (?:en |et |de |den |det )?[\p{L}-]+(?: [\p{L}-]+){0,4})(?:[.!?]|$)/giu,
      fix: 'sig, hvad det er; kontrasten er en genereret kadence',
      skipIf: afterSpecBreak,
    },
    {
      id: 'handler-ikke-om',
      lang: 'da',
      re: /\bdet handler ikke (?:bare |kun )?om [^.!?]{1,60}[.!?,;:—–] ?det handler om\b/giu,
      fix: 'sig, hvad det handler om',
    },
    {
      id: 'ingen-x-ingen-y',
      lang: 'da',
      re: /\bingen [\p{L}-]+, ingen [\p{L}-]+(?:, ingen [\p{L}-]+)?/giu,
      fix: 'én almindelig sætning om, hvad der er',
    },
    { id: 'selve', lang: 'da', re: /\bselve\b/giu, fix: "slet 'selve': det forstærker ingenting" },
    {
      id: 'i-dagens',
      lang: 'da',
      re: /\bi dagens (?:digitale |moderne |travle |hurtige |konkurrenceprægede )?(?:verden|samfund|marked|landskab|erhvervsliv)\b/giu,
      fix: 'start med pointen',
    },
    {
      id: 'i-en-verden',
      lang: 'da',
      re: /\bi en verden (?:hvor|af|fuld af)\b/giu,
      fix: 'start med pointen',
    },
    {
      id: 'dykke-ned',
      lang: 'da',
      re: /\b(?:lad os )?dykke(?:r)? (?:ned|dybere) (?:i|ned)\b/giu,
      fix: 'start med pointen',
    },
    {
      id: 'uanset-om-du',
      lang: 'da',
      re: /\buanset om du er (?:en |et )?[^,.;:!?]{1,40} eller (?:en |et )?[^,.;:!?]{1,40}/giu,
      fix: 'sig, hvem det er til',
    },
    {
      id: 'vaerd-at-bemaerke',
      lang: 'da',
      re: /\bdet er (?:værd|vigtigt) at (?:bemærke|nævne|understrege|huske)\b/giu,
      fix: 'sig det; indledningen tilføjer intet',
    },
    // The hand-checked patterns (D-127).
    {
      id: 'det-handler-om',
      lang: 'da',
      re: /(?<!det handler ikke (?:bare |kun )?om [^.!?]{1,60})(?:^|[.!?:]\s+)det handler (?:i bund og grund |egentlig |grundlæggende |simpelthen |altså )?om\b/giu,
      fix: "sig det direkte; 'Det handler om' er en indledning",
    },
    { id: 'kort-sagt', lang: 'da', re: /\bkort sagt\b/giu, fix: "slet 'kort sagt': sig pointen" },
    {
      id: 'nemt-og-enkelt',
      lang: 'da',
      re: /\b(?:nemt|let|enkelt|hurtigt|simpelt) og (?:nemt|let|enkelt|hurtigt|simpelt|bekvemt|smertefrit|ubesværet)\b/giu,
      fix: 'sig, hvad der er nemt, og hvor lang tid det tager',
    },
    {
      id: 'loefte',
      lang: 'da',
      re: /\bløft(?:e|er|es|ede|et)? (?:din|dit|dine|jeres|vores|deres|virksomhedens|forretningens|kundernes) (?:forretning|virksomhed|salg|omsætning|brand|marketing|kundeoplevelse|indsats|bundlinje|resultater|synlighed|hjemmeside)\b|\bløft(?:e|er|es|ede|et)? [^.!?]{0,40}?til (?:et nyt|næste|det næste) niveau\b/giu,
      fix: 'sig, hvad der bliver bedre, og hvor meget',
    },
    // D-133 (tick l5o): stock phrases from the website check's AI paragraphs. "Dette kunne" opens a hedged suggestion; with a pronoun
    // or "ikke" after the verb it is a plain statement ("Dette kunne vi ikke levere"), which stays quiet.
    {
      id: 'dette-kunne',
      lang: 'da',
      re: /(?:^|[.!?:]\s+)dette kunne(?!\s+(?:vi|jeg|du|han|hun|de|man|i|jer|dem|os|ikke)\b)/giu,
      fix: "sig, hvad der skal gøres, uden 'Dette kunne'",
    },
    {
      id: 'styrke-position',
      lang: 'da',
      re: /\bstyrk(?:e|er|es|ede|et)\s+(?:yderligere\s+)?(?:sin|deres|din|jeres|vores|virksomhedens)\s+position\b/giu,
      fix: 'sig, hvad positionen er, og hvad der gør den stærkere',
    },
    {
      id: 'paalidelig-partner',
      lang: 'da',
      re: /\bpålidelig(?:e)?\s+partner(?:e|en|s)?\b/giu,
      fix: 'vis beviset (år, kunder, tal) i stedet for at kalde jer pålidelige',
    },
    // "effektiv" as filler: a noun phrase of the stock kind, or a pair of stock adjectives. A figure or a concrete task keeps the word quiet.
    {
      id: 'effektiv-fyld',
      lang: 'da',
      re: /\b(?:(?:øge|øger|øgede|øget|forbedre|forbedrer|forbedrede|forbedret|maksimere|maksimerer|styrke|styrker)\s+(?:sin|deres|din|jeres|vores|virksomhedens)\s+effektivitet|effektiv(?:e|t)?\s+(?:og\s+\p{L}+\s+)?(?:løsning(?:er)?|processer?|værktøj(?:er)?|arbejdsgange?|workflows?|platforme?|systemer?)|(?:præcis|præcise|pålidelig|pålidelige|hurtig|hurtige|fleksibel|fleksible|skalerbar|skalerbare|intelligent|intelligente|enkel|enkle|smart|smarte|nem|nemme)\s+og\s+effektiv(?:e|t)?)\b/giu,
      fix: 'sig, hvad der bliver hurtigere eller billigere, og hvor meget',
    },
    {
      id: 'chatbot-anbefaling',
      lang: 'da',
      re: /\b(?:gennem|via|ved hjælp af|med|implementer\p{L}*|indfør\p{L}*|integrer\p{L}*|opret\p{L}*|bruge|anvend\p{L}*|tilføj\p{L}*)\s+(?:en|en ny|en simpel|en intelligent|en ai-?)\s*(?:ai-?)?chatbot\b/giu,
      fix: 'sig, hvad kunden får hjælp til, ikke hvilket værktøj der kan bygges',
    },
    // D-140: a misspelt past participle of "gælde" (found in AI-written copy): the right form is "har gjaldt".
    {
      id: 'gaeldet-stavefejl',
      lang: 'da',
      re: /\b(?:gældet|galdt)\b/giu,
      fix: "skriv 'har gjaldt' (datid af gælde)",
    },
    {
      id: 'ai-ord',
      lang: 'da',
      re: new RegExp(
        `\\b(?:${w([
          'sømløs(?:t|e)?',
          'banebrydende',
          'revolutionerende',
          'skræddersy(?:r|e|es|et|ede)?',
          'frigør(?:e)? (?:potentialet|jeres potentiale|dit potentiale)',
          '(?:på|til) det næste niveau',
          'game[- ]?changer',
          'holistisk(?:e)?',
          'synergi(?:er)?',
          'i hjertet af',
          'nøglen til succes',
          'en verden af muligheder',
        ])})\\b`,
        'giu',
      ),
      fix: 'et almindeligt ord (brand/voice.md: ingen hype)',
    },
  ] as SlopRule[]
).map(unicodeWords)

export type SlopHit = { id: string; match: string; fix: string }

/** The slop in one block of text in `lang` (a page's or the block's own; anything else is read as English). At most `max`.
 * Each hit's fix is in the block's language: a Danish block gets a Danish fix (D-104). */
export function findSlop(text: string, lang: string, max = 10): SlopHit[] {
  const l: SlopLang = lang.slice(0, 2).toLowerCase() === 'da' ? 'da' : 'en'
  const out: SlopHit[] = []
  // Any whitespace between words reads as one space (a no-break space, a tab, a line break in the source).
  const flat = text.replace(/\s+/gu, ' ')
  for (const r of SLOP_RULES) {
    if (r.lang !== 'any' && r.lang !== l) continue
    for (const m of flat.matchAll(r.re)) {
      if (out.length >= max) return out
      if (r.skipIf?.(flat, m.index ?? 0)) continue
      out.push({
        id: r.id,
        match: m[0].trim().replace(/\s+/g, ' ').slice(0, 80),
        fix: typeof r.fix === 'string' ? r.fix : r.fix[l],
      })
    }
  }
  return out
}
