/**
 * Which elements are read as a block of copy, defined here once (D-100, D-128, D-129); ui-audit and SiteSpring's audit slop both
 * take their blocks from collectSlopBlocks() below, configured with SLOP_BLOCK_CONFIG, so they cannot drift.
 *
 * A listed block: the text tags, and an element with a table role (a span that stands in for a td or th).
 */
export declare const SLOP_BLOCK_SELECTOR = "p, li, h1, h2, h3, h4, h5, h6, td, th, blockquote, figcaption, caption, dd, dt, summary, label, button, legend, [role=cell], [role=gridcell], [role=rowheader], [role=columnheader]";
/** Skipped: code and the like, a marked third-party label, and an element marked data-slop-ok. Used with Element.closest(). */
export declare const SLOP_SKIP_SELECTOR = "code, kbd, samp, pre, script, style, template, noscript, svg, math, select, option, textarea, head, [data-third-party-words], [data-slop-ok]";
/** Transparent inline elements: their text belongs to the parent block (D-129). A span is not transparent. */
export declare const SLOP_TRANSPARENT_SELECTOR = "a, abbr, b, bdi, bdo, cite, data, dfn, em, i, mark, q, s, small, strong, sub, sup, time, u, var, br, wbr";
export type SlopBlockConfig = {
    block: string;
    skip: string;
    transparent: string;
    /** When set, each block's element gets this attribute with the block's `n`, so the caller can find it again (and clear it). */
    mark?: string;
    /**
     * Also leave out text the browser does not render (a style sheet's display:none, visibility:hidden), as Element.checkVisibility()
     * says; text in a closed details is still read. A plain boolean, so it survives page.evaluate. Off by default: the default reads
     * the element tree and attributes only, so a DOM without layout (linkedom) gives the same blocks. ui-audit sets it.
     */
    layoutHidden?: boolean;
};
/** The three selectors, as collectSlopBlocks() takes them. */
export declare const SLOP_BLOCK_CONFIG: SlopBlockConfig;
/** A block of copy: the element's tag, the nearest lang (lower case), its text (whitespace collapsed, at most 2,000 characters) and its place in the list. */
export type SlopBlock = {
    n: number;
    tag: string;
    lang: string;
    text: string;
};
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
export declare function collectSlopBlocks(cfg: SlopBlockConfig, doc?: Document): SlopBlock[];
export type SlopLang = 'en' | 'da';
/** A rule's fix: one text for a one-language rule; for a rule of any language, the fix in each (D-104). */
export type SlopRule = {
    id: string;
    lang: SlopLang | 'any';
    re: RegExp;
    fix: string | Record<SlopLang, string>;
    /** A match this returns true for is not a hit: `flat` is the whole block, `index` where the match starts. */
    skipIf?: (flat: string, index: number) => boolean;
};
export declare const SLOP_RULES: readonly SlopRule[];
export type SlopHit = {
    id: string;
    match: string;
    fix: string;
};
/** The slop in one block of text in `lang` (a page's or the block's own; anything else is read as English). At most `max`.
 * Each hit's fix is in the block's language: a Danish block gets a Danish fix (D-104). */
export declare function findSlop(text: string, lang: string, max?: number): SlopHit[];
