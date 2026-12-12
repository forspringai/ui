/** Which arrows move: a menu's rows go down, a tab row goes along the line. */
export type Orientation = 'vertical' | 'horizontal';
/**
 * The index a key moves to among `count` items, or null when the key is not a move. The arrows of the orientation step one
 * and wrap at the ends (in a right-to-left tab row ArrowLeft is the next tab); Home and End go to the first and the last.
 * Nothing is skipped: a disabled menu row is still reached, it only does nothing when chosen (the WAI-ARIA menu pattern).
 */
export declare function moveIndex(key: string, from: number, count: number, orientation: Orientation, rtl?: boolean): number | null;
/** A key that types: one printable character, no Ctrl, Alt or Meta held. */
export declare function isTypeAhead(e: {
    key: string;
    ctrlKey: boolean;
    altKey: boolean;
    metaKey: boolean;
}): boolean;
/**
 * Type-ahead: the next item after `from` whose words start with what was typed (the search wraps round). The same
 * letter typed again steps through the items that start with it, as a native select does. Null when none matches.
 */
export declare function typeAheadIndex(labels: readonly string[], from: number, typed: string): number | null;
export type Box = {
    top: number;
    bottom: number;
    left: number;
    right: number;
};
/** Where a menu panel goes: its top-left corner in the window, the side it opened on, and the height it may take. */
export type Placement = {
    top: number;
    left: number;
    side: 'below' | 'above';
    maxHeight: number;
};
/**
 * A menu under its trigger, `gap` px below it, its start edge on the trigger's start edge. When the window has no room
 * below and more above, it opens upward (flips). When it would run past the window's end it lines up on the trigger's
 * end edge instead, and it never leaves the window by more than `margin`. `maxHeight` is the room on the chosen side, so
 * a long menu scrolls inside itself rather than past the window.
 */
export declare function placePanel(trigger: Box, panel: {
    width: number;
    height: number;
}, view: {
    width: number;
    height: number;
}, gap: number, margin: number, rtl?: boolean): Placement;
/** A value as part of an id: anything but letters, digits and - written as `_<hex code>_`, so two values never share one
 *  and the id holds no space (aria-controls and aria-labelledby are space-separated lists of ids). */
export declare function idPart(value: string): string;
