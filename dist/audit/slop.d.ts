export type SlopLang = "en" | "da";
export type SlopRule = {
    id: string;
    lang: SlopLang | "any";
    re: RegExp;
    fix: string;
};
export declare const SLOP_RULES: readonly SlopRule[];
export type SlopHit = {
    id: string;
    match: string;
    fix: string;
};
/** The slop in one block of text in `lang` (a page's or the block's own; anything else is read as English). At most `max`. */
export declare function findSlop(text: string, lang: string, max?: number): SlopHit[];
