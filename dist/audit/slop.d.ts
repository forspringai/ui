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
