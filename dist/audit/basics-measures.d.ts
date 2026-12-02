export type BasicsRule = "check-shape" | "row-action-centre" | "control-padding";
export type BasicsFinding = {
    rule: BasicsRule;
    /** A short CSS path to the element (tag#id, or up to three tag.class steps). */
    selector: string;
    /** What was measured, in words. */
    message: string;
    /** What it should be. */
    expected: string;
    /** Why it matters, for a reader of the report. */
    note: string;
    rect: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
};
/**
 * check-shape: a checkbox or radio, or a box that draws like one (empty, 8 to 32 px wide, bordered on four sides, by an inset
 * ring `box-shadow: inset 0 0 0 1.5px`, or by an outline), is square: an aspect of 0.8 to 1.25. A box stretched by its row
 * (align-items: stretch) to the height of the text beside it reads as a broken field. A switch is a track and is left out.
 */
export declare function checkShape(root?: ParentNode): BasicsFinding[];
/**
 * row-action-centre: an action in a band (the nearest ancestor, up to 4 levels, with its own fill or a top or bottom rule,
 * that holds a heading or is a header or toolbar, and is one row: at most 96 px and 2.5 times the action's height) has the
 * same space above and below it within 2 px, each at least `minGap` px (--space-2, 8).
 */
export declare function rowActionCentre(root?: ParentNode, minGap?: number): BasicsFinding[];
/**
 * control-padding: a pressable one-line control with words (a button, tab or radio segment; not a tag, which labels, and not
 * an icon button's glyph) has balanced padding: the space above and below its text at least half its side padding, and its
 * side padding at least three quarters of that space. A 44 px segment with 8 px sides reads as a narrow pill.
 */
export declare function controlPadding(root?: ParentNode): BasicsFinding[];
/** All three, in one list (what ui-audit runs, and what a product's check runs). */
export declare function basicsMeasures(root?: ParentNode): BasicsFinding[];
