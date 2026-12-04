/**
 * Which elements ui-audit (and SiteSpring's audit slop) read as a block of copy (D-100, D-128): the text tags, and an element
 * with a table role (a div or span that stands in for a td or th). Defined here once; page.ts gets it as an argument.
 */
export declare const SLOP_BLOCK_SELECTOR = "p, li, h1, h2, h3, h4, h5, h6, td, th, blockquote, figcaption, caption, dd, dt, summary, label, button, legend, [role=cell], [role=gridcell], [role=rowheader], [role=columnheader]";
/** What a block's text skips: code, a marked third-party label (the words are another product's own). Used with Element.closest(). */
export declare const SLOP_SKIP_SELECTOR = "code, kbd, samp, pre, script, style, template, noscript, [data-third-party-words]";
export type SlopLang = "en" | "da";
/** A rule's fix: one text for a one-language rule; for a rule of any language, the fix in each (D-104). */
export type SlopRule = {
    id: string;
    lang: SlopLang | "any";
    re: RegExp;
    fix: string | Record<SlopLang, string>;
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
