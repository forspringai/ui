export type BasicsRule = "check-shape" | "row-action-centre" | "control-padding" | "line-clip" | "kit-leak" | "kit-class" | "control-wrap" | "bar-gap" | "viewport-spacing" | "radius-consistency" | "measure";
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
 * viewport-spacing: a margin or padding (any side, physical or logical) declared in a viewport unit (vh, vw, vi, vb, vmin, vmax and
 * their s, l and d forms), alone or inside calc(), clamp(), min() or max(), or through a custom property that holds one, on an in-flow
 * block: spacing that changes with the window (a CRM kit's greeting, `margin: 7vh 0 18px`, 4 Dec). The computed value is always px, so
 * the unit is read from the source: every style rule of the page's readable sheets (through @media, @layer, @supports, @import and
 * nesting) and every style attribute. Only the declaration in force counts (the same value set on a probe beside the element gives the
 * element's computed px), so a rule another rule overrides is not reported. Left out: display none or contents, position absolute or
 * fixed, the html and body roots, a visually hidden box, pseudo-elements, and height or min-height in vh (a hero that sizes itself).
 * One finding per element and property. Runs in one document: ui-audit runs it in the page and in each of its frames.
 */
export declare function viewportSpacing(root?: ParentNode): BasicsFinding[];
/**
 * radius-consistency (D-130): the corners of a box SURFACE, an element that draws a box (a fill that differs from the ground behind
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
 * nested in another is not compared with it, nor with a surface that has another enclosing surface (an inner box may be smaller by design, a card's own header shares its corners), and a
 * floating layer (absolute, fixed, a dialog, a popover) is compared only with what floats in it. Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function radiusConsistency(root?: ParentNode): BasicsFinding[];
/**
 * measure (D-134): a block of running text sets at most 80 characters on a line. A block is a p, li, dd or blockquote laid out as
 * flow (a flex or grid li is a row of a list, not text), visible, of two lines or more (a line of one character or less does not
 * count; a single long line is a label, not reading). Its text is what sits in it through inline elements only (a nested block
 * is measured on its own; an inline-block such as a tag or button, and a control's words, are not text of the block). Read from
 * the rendered lines: one Range rect per character, a character below the line's bottom starts the next line, and a line counts
 * its drawn characters (spaces too; collapsed white space draws nothing). Not measured: anything in a control, a label, code or
 * pre, a table cell (a row is read across, not down), or a nav. One finding per block, with its longest line's count.
 */
export declare function measure(root?: ParentNode): BasicsFinding[];
/** All nine, in one list (what ui-audit runs, and what a product's check runs). */
export declare function basicsMeasures(root?: ParentNode): BasicsFinding[];
/** What bar-gap reads in one document (the page or one frame): see barProbe(). */
export type BarProbe = {
    /** True in a frame: there is no bar to look for, the search starts at the frame's top. */
    inFrame: boolean;
    vw: number;
    /** The page's --page-top-gap in px (D-121; --space-6, else 24, when the page does not define it). */
    gap: number;
    /** A narrow card page (main.narrow keeps its own larger top, 72 px): exempt from the rule. */
    narrow: boolean;
    bar: {
        bottom: number;
        path: string;
    } | null;
    /** The first ink at or below the start (the smallest top over every ink-bearing element, 0.95.1): its y (document coordinates), path, and the margins and paddings that make the way to it; null when there is none. */
    first: {
        y: number;
        path: string;
        chain: string[];
    } | null;
    /** The page's visible iframes (index = its place among all of the document's iframes): their boxes and the margin and padding chain above each. */
    frames: {
        index: number;
        x: number;
        y: number;
        width: number;
        height: number;
        path: string;
        chain: string[];
    }[];
};
/**
 * bar-gap (D-121): about 48 px of empty page under an app bar before the app starts (AppSpring: 24 shell padding + 24 flow margin,
 * the first ink inside a region iframe). barProbe() reads one document: the app bar (ui's `header.bar`, or the top-most full-width
 * `header` / `[role=banner]` at the viewport's top; none in a frame), and the first INK below it: the smallest top over EVERY
 * ink-bearing element on the page (0.95.1: no sampled columns, so a short breadcrumb line or a short left heading counts wherever
 * it sits). Ink: an element with visible text in its own text nodes (an inline one from the top of its line, half the leading above
 * its glyph box), an img, svg, canvas, video, picture, input, button, select, textarea or hr, a visible border, an outer box-shadow, or
 * a background different from the colour behind it. The bar and what is inside it, fixed and absolutely positioned elements (overlays)
 * and what is inside them, display none, visibility hidden, opacity 0, visually-hidden (clipped) and zero-size elements, and elements
 * off the page sideways do not count. One pass over the elements, reads only (the one write, the gap probe, comes first), so the
 * browser lays the page out once. ui-audit runs it in the page and in each direct frame (Playwright evaluates in the frame, so a
 * sandboxed region frame is read too); barGapFindings() combines the answers.
 */
export declare function barProbe(): BarProbe;
/**
 * barGapFindings: combines the page's probe with each direct frame's (its iframe's index among the page's iframes), takes the smallest distance from
 * the bar's bottom to a first ink, and reports a band larger than --page-top-gap (space-6, 24 px) plus 1 px; a narrow card page (main.narrow) is exempt, naming the element that ends it and the chain of
 * margins and paddings between (D-121).
 */
export declare function barGapFindings(main: BarProbe, frames: {
    index: number;
    probe: BarProbe;
}[]): BasicsFinding[];
