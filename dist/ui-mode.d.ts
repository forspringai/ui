export type UiMode = 'kit' | 'barecn';
/** The process-wide default for the markup helpers (buttons only so far). A Worker sets it once at module start. */
export declare function setUi(mode: UiMode): void;
/** The default now. */
export declare const getUi: () => UiMode;
export type BtnSpec = {
    /** The kit's variant word; 'primary', 'secondary' (react), undefined are the bare button. */
    variant?: string | null;
    small?: boolean;
    iconOnly?: boolean;
    wide?: boolean;
    /** Classes that stay in both modes (row-menu, bare, bar-item, a caller's className, toast-dismiss...). */
    keep?: (string | false | null | undefined)[];
};
/** The barecn class and data-* attributes for a button spec: class `btn` (+ `wide`, + kept classes), data-variant, data-size. */
export declare function barecnButton(s: BtnSpec): {
    class: string;
    'data-variant'?: string;
    'data-size'?: string;
};
