export type CssRule = {
    selector: string;
    line: number;
    declarations: number;
};
/** Non-blank, non-comment lines of a CSS text. */
export declare const countCssLines: (src: string) => number;
export declare const parseCss: (source: string, baseLine?: number) => CssRule[];
