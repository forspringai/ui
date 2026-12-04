export type BasicsRule = "check-shape" | "row-action-centre" | "control-padding" | "line-clip" | "kit-leak" | "kit-class" | "control-wrap" | "radius-consistency";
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
    /** Always a review finding, whatever --basics-error says (kit-class: ui cannot tell intent by a class name). */
    advisory?: boolean;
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
 * Also (D-119): in a flex row (a row direction, align-items not baseline) that holds a control (a button, .button, input,
 * select or a form with one) AND a link or text, the first lines of their words sit on one centre line, within 1 px. A link
 * stretched to its button's height (align-items: stretch) draws its words at the top of the stretched box, beside the
 * button's centred words (account /admin "Filtrér" / "Nulstil"). A row whose plain text wraps onto more than one line is a
 * layout of its own and is left out, as is an item with no words (an icon).
 */
export declare function rowActionCentre(root?: ParentNode, minGap?: number): BasicsFinding[];
/**
 * control-padding: a pressable one-line control with words (a button, tab or radio segment; not a tag, which labels, and not
 * an icon button's glyph) has balanced padding: the space above and below its text at least half its side padding, and its
 * side padding at least three quarters of that space. A 44 px segment with 8 px sides reads as a narrow pill.
 */
export declare function controlPadding(root?: ParentNode): BasicsFinding[];
/**
 * line-clip: a box that clips its text (overflow hidden or clip, or a line clamp) shows whole lines only. overflow clips at the
 * padding box, so a 2-line clamp with 10 px of bottom padding shows the top half of line 3 under the divider (a Salg card's
 * title, 2 Dec). Read from the text's own line boxes: a line that crosses the clip edge with 15 to 85 % of it inside is one.
 * The `clip` rule (D-42) stays for text cut with no ellipsis or clamp; this is the deliberate cut landing mid-line.
 */
export declare function lineClip(root?: ParentNode): BasicsFinding[];
/**
 * kit-leak: inside a frame of an app's own kit (an element marked `data-kit`, as AppSpring marks a region), ui's element rules
 * (the `forspring.base` and `forspring.components` layers) reach no element of the kit, classed or not, outside a `[data-forspring-ui]` island (D-117; D-112 spared classed elements): the kit draws its own
 * h1, th, p and input. Ui's own markup in a kit sits in a `data-forspring-ui` island and keeps its rules. The nearest ancestor decides: a kit nested inside an island is checked again (the CSS guard cannot say "nearest", D-117's known limit). One finding per leaking rule, naming the rule and how many kit elements it reaches.
 * Read from the page's style sheets (CSSOM); a sheet of another origin that cannot be read is skipped.
 */
export declare function kitLeak(root?: ParentNode): BasicsFinding[];
/**
 * control-wrap: a button's label stays on one or two lines; a primary action's on one. A label on three lines (a phone's
 * "Anmod om adgang", 3 Dec) or a primary button on two reads as broken. A primary action: drawn in the page's --primary colour,
 * or marked so (`.primary`, a shadcn `data-variant="default"`), or a filled link. A link counts when it draws as a button (a fill of
 * its own or a border on four sides, and side padding), as a site's "Anmod om adgang" call to action does. Lines are read
 * from the label's own line boxes: the most lines any one run of text takes, so a row built of parts (a name over a role, ui's
 * org picker) is not a wrap (D-116), and aria-hidden decoration (a monogram, an icon) is no text.
 */
export declare function controlWrap(root?: ParentNode): BasicsFinding[];
/**
 * radius-consistency (D-128): the corners of a box SURFACE, an element that draws a box (a fill that differs from the ground behind
 * it, a border on four sides, or an outer shadow), at least 48 by 32 px and narrower than its document. Controls (button, input,
 * select, textarea, summary, label, .button, a link in a nav, a link that holds words only, the control roles), anything inside one
 * and a box that holds controls only (a segmented control), tags, chips, badges,
 * avatars, images, table cells, pseudo-elements and boxes that draw nothing are not surfaces. Two checks:
 * LITERAL: the radius declaration in force is a --radius-* token, a custom property that resolves to one, calc() of those, or 0; a
 * literal (px, rem, em, %) is reported, even on a token's value, with the nearest token. The computed value is px, so the declaration
 * is read from the source like viewport-spacing (D-124): every readable style rule and style attribute, the declaration in force found
 * with a probe beside the element. A declaration the audit cannot read (another origin's sheet) is not reported.
 * SIDE BY SIDE: two surfaces that are siblings at most 48 px apart (a grid's diagonal too), or neighbours in one row or one column
 * (their bands overlap and they are at most 48 px apart), with radii more than 0.5 px apart, are reported once per pair. A surface
 * nested in another is not compared with it (an inner box may be smaller by design, a card's own header shares its corners), and a
 * floating layer (absolute, fixed, a dialog, a popover) is compared only with what floats in it. Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function radiusConsistency(root?: ParentNode): BasicsFinding[];
/** All seven, in one list (what ui-audit runs, and what a product's check runs). */
export declare function basicsMeasures(root?: ParentNode): BasicsFinding[];
