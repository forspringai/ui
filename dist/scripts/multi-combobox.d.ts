export interface McOption {
    value: string;
    label: string;
    hint?: string | undefined;
    disabled?: boolean | undefined;
}
/** The control's words. {label}, {n} and {max} are filled in. */
export interface McWords {
    noMatches: string;
    remove: string;
    count: string;
    selected: string;
    removed: string;
    results: string;
    result: string;
    atMost: string;
    more: string;
}
/** English, for a control drawn without its words (src/html.ts draws them for its lang). */
export declare const DEFAULT_WORDS: McWords;
/** At most this many matches are shown; the rest are counted ("{n} more: type to narrow"). */
export declare const SHOWN_MAX = 100;
export interface McModel {
    readonly options: readonly McOption[];
    readonly max: number | undefined;
    readonly words: McWords;
    /** Value to option, built once in createModel (a speed aid; options stays the order and the truth). */
    readonly byValue: ReadonlyMap<string, McOption>;
    /** Per option, in the order of options: its folded text and the folded words of it (built once). */
    readonly folded: readonly {
        text: string;
        words: readonly string[];
    }[];
}
export interface McState {
    /** Chosen values, in order of choice. */
    readonly chosen: readonly string[];
    readonly query: string;
    /** Index into view().shown, or -1 for none. */
    readonly active: number;
    readonly open: boolean;
    /** What the status line says after this step ('' when nothing changed that is worth saying). */
    readonly said: string;
}
export type McAction = {
    type: 'type';
    text: string;
} | {
    type: 'open';
} | {
    type: 'close';
} | {
    type: 'next';
} | {
    type: 'prev';
} | {
    type: 'first';
} | {
    type: 'last';
} | {
    type: 'enter';
} | {
    type: 'backspace';
} | {
    type: 'escape';
} | {
    type: 'toggle';
    value: string;
} | {
    type: 'remove';
    value: string;
};
export declare const fill: (template: string, vars: Record<string, string | number>) => string;
/** Case- and accent-free text for matching: "Ærø Øst" and "aero ost" match. */
export declare const fold: (s: string) => string;
/** An option with an empty or blank label is never drawn blank: its value stands in (the platform fixes the data). */
export declare const isUnnamed: (o: McOption) => boolean;
export declare const textOf: (o: McOption) => string;
/** Later duplicates of a value are dropped; the first one stands. */
export declare function uniqueOptions(options: readonly McOption[]): McOption[];
/** A prefix of the text or of one of its words, both folded. An empty query matches everything. */
export declare function matches(text: string, query: string): boolean;
export declare function createModel(options: readonly McOption[], max?: number, words?: McWords): McModel;
/** Known values only, each once, at most max, in the order given. */
export declare function cleanSelection(model: McModel, selected: readonly string[]): string[];
export declare function initState(model: McModel, selected?: readonly string[]): McState;
/** The options the list shows for the query (chosen ones stay, marked), and how many more match. */
export declare function view(model: McModel, query: string): {
    shown: McOption[];
    more: number;
};
/** Disabled, or the limit is reached and it is not one of the chosen. */
export declare function blocked(model: McModel, chosen: readonly string[], o: McOption): boolean;
export declare function reduce(model: McModel, s0: McState, a: McAction): McState;
