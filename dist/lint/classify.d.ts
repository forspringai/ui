export declare const CATEGORIES: readonly ['table', 'tag', 'button', 'header', 'form'];
export type Category = (typeof CATEGORIES)[number];
export type Compound = {
    tag: string;
    classes: string[];
    attrs: Map<string, string>;
};
export declare const parseCompound: (raw: string) => Compound;
export declare const classifyCompound: (c: Compound) => Category | null;
/** The category of a whole selector: its last compound, or an h1 anywhere under a header compound. */
export declare const classifySelector: (selector: string) => Category | null;
