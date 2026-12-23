export type BasicsRule = 'check-shape' | 'row-action-centre' | 'control-padding' | 'line-clip' | 'kit-leak' | 'kit-class' | 'control-wrap' | 'bar-gap' | 'viewport-spacing' | 'radius-consistency' | 'measure' | 'row-action-size' | 'orphan-glyph' | 'button-gap' | 'hit-area' | 'looks-like-control' | 'bar-overlap' | 'bar-one-look' | 'one-sided-border' | 'control-radius' | 'control-height' | 'oversized-h1' | 'gradient-text' | 'bounce-easing' | 'tight-leading' | 'skipped-heading' | 'icon-tile-stack' | 'kicker-above-heading' | 'marketing-type' | 'marketing-motion' | 'canvas-motion' | 'reduced-motion' | 'one-cta' | 'suite-row' | 'signin-link' | 'heading-colour' | 'card-flat' | 'text-wrap' | 'product-name' | 'chrome-tone' | 'ladder-role' | 'block-gap' | 'face-by-role' | 'row-control-baseline' | 'status-needs-word' | 'doll-min-size' | 'one-lockup' | 'vague-link-text' | 'focus-ring' | 'accent-heading' | 'alt-says-nothing' | 'page-head' | 'asset-format' | 'stretched-image' | 'skip-link' | 'content-width' | 'one-h1' | 'dialog-fit' | 'one-language' | 'section-rhythm' | 'section-grounds' | 'one-dark-surface' | 'notice-touch' | 'stacked-touch' | 'edge-align' | 'row-align' | 'table-scroll-needless' | 'cell-baselines' | 'table-last-control-visible' | 'empty-width' | 'page-overflow-x' | 'width-mismatch' | 'cell-two-facts' | 'table-header-cells' | 'short-value-wraps' | 'row-overlap' | 'card-padding-even' | 'one-current' | 'bar-word-cut' | 'ghost-filled' | 'em-dash' | 'exclamation-mark' | 'emoji' | 'heading-number' | 'heading-comma' | 'many-commas' | 'alt-text' | 'text-opt-out';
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
    /** A review finding, not an error (kit-class: ui cannot tell intent by a class name). Every other basics finding is an error in ui-audit (D-157). */
    advisory?: boolean;
    /** Always an error, whatever --basics-error says (bar-overlap, bar-one-look: a bar that overlaps itself is a broken page, not a style note, D-142; control-radius and control-height, D-155; text-wrap, D-162; product-name and chrome-tone, D-173; skip-link, D-200; content-width and one-h1, D-168; notice-touch, D-233; dialog-fit, D-235; stacked-touch, D-240; table-scroll-needless and cell-baselines, D-250; table-last-control-visible, D-257; empty-width and page-overflow-x, D-259; cell-two-facts, D-260; table-header-cells, D-273; short-value-wraps, D-274; row-overlap, D-275; card-padding-even, D-276; one-current, D-277; bar-word-cut, D-279; ghost-filled, D-280; width-mismatch, D-294). */
    error?: boolean;
    /**
     * The platform drew this element (D-144): it is inside the kit's bar, panel, sheet, dialog or notice, carries a `data-platform-*`
     * mark, or has only the kit's own classes. ui-audit makes every basics finding an error (D-157) and marks these `platform: true`.
     */
    platform?: boolean;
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
 * Not read, by design: a box that clips with `contain: paint` (the fit page's chain, D-268) and no overflow or clamp. It is no
 * scroll container and holds no cut text: what is long scrolls in the page's one region, so the chain stays out of this rule.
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
/**
 * row-action-size (D-135): the actions of a row, a table row (tr, role="row") or a list row (li, ui's list()). A row's cells are its
 * td/th children (a tr) or its child nodes (an li); a cell whose visible words all sit inside controls is an ACTION cell and its
 * controls (button, a.button, role="button", summary, an aria-haspopup menu trigger) act on the row; a cell with words of its own is a
 * TEXT cell. A text cell's lines are its words' line bands (Range rects, merged by line), each with the largest computed line-height
 * of its words (normal is 1.2 x the font size); its height runs from the first line box's top to the last one's bottom. The row's
 * text is its tallest text cell; its first line is the first line of the text cell with the most lines. Only a control BESIDE the
 * text is checked: its box overlaps the text cells' height (an action on a line of its own under the text, a stacked row (D-132) or
 * a card's block, is not). Two checks per control:
 * SIZE: its border-box height is at most the row's text height plus the OVERHANG of ui's small control over one line (32 px,
 * control.height-small, less the first line's line-height; 44 px, control.touch, at 560 px and under, where every control grows to
 * the touch floor), plus 1 px. So ui's small button in a one-line row passes and the full-size 44 px button fails; a row whose text
 * is several lines may hold a control up to its text's height plus the same overhang.
 * CENTRE: its centre is within 2 px of the centre of the row's first text line, or of the middle of that cell's text (a control
 * centred on a row of several lines, ui's vertical-align: middle). A control stuck to the cell's top beside one line is neither.
 * Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function rowActionSize(root?: ParentNode): BasicsFinding[];
/**
 * orphan-glyph (D-135): a GLYPH is an element that holds only one or two symbol characters (an arrow, a chevron: ›, », →, ▸; any
 * Unicode symbol but a currency sign, and the guillemets ‹ › « »; not letters, digits or text punctuation such as * · |), an
 * element that holds only a small svg (24 px or less), such an svg itself, or an element's ::after whose content is such a text
 * (ui's a.go draws its › so). A glyph inside a control (a button's own icon) is the control's and is left out. The glyph's TEXT is
 * the words just before it: the previous sibling with words (an element or a bare text node), or for an ::after the element's own
 * words. A text of several parts (words in more than one block, or a line break: a name over a meta line, a list row whose trailing
 * chevron centres on the row, D-69) is the row's and is not checked. A text of one part orphans its glyph when it wraps onto more
 * than one line (an inline-flex link whose words wrap leaves its ::after in a column of its own), or, for a glyph element beside one
 * line, when the glyph's centre is outside that line's box (the line's centre +- half its line-height, + 2 px): dropped onto a line
 * of its own. Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function orphanGlyph(root?: ParentNode): BasicsFinding[];
/**
 * button-gap (D-135): the controls of one row's action group (a row, its action cells and the controls beside its text as
 * row-action-size reads them: in a table row each action cell is a group, in a list row every action of the li is one) sit ui's
 * actions gap apart: each gap between two neighbours on one line (sorted by x, their boxes overlapping vertically) is
 * --rhythm-actions (8 px, rhythm.actions, D-41) within 1 px, so every gap of the group is the same. Each gap off it is reported on
 * the control after it, with the measured px and the group's other gaps. Runs in one document: ui-audit runs it in the page and in
 * each frame.
 */
export declare function buttonGap(root?: ParentNode): BasicsFinding[];
/**
 * hit-area (D-138): on a phone (560 px and under) or a coarse pointer, every interactive element's HIT AREA is at least 44 x 44 px
 * (control.touch). The hit area is what takes the tap, not what is drawn: ui's small, ghost and icon-only buttons and chips are drawn
 * 32 px and take 44 px through an invisible ::after, like .tag-remove's overhang (D-65). It is measured as a person's thumb finds
 * it: the five points of the 44 x 44 square around the control's centre (the centre and the middle of each side, 4 px
 * inside, so a 36 px box passes; not the corners, which a rounded box does not take) go to elementFromPoint, and the square counts when each point lands on the control itself, a part of it, its label (a
 * checkbox, a radio) or, where two hit areas overlap, another control. A point that lands on the page or on a non-control is a gap.
 * A bare checkbox or radio is left out (its label is the target, and ui's labels are a text line tall: a later step). The controls are button, a.button, a.btn, input (not hidden), select, textarea, summary, [role=button] and [tabindex] with a
 * click role; a link inside a run of text is exempt (WCAG 2.5.8's inline exception), and so is a control that is not shown or whose
 * centre another element covers (it is not what the reader taps). Scrolls each control to the middle of the window and puts the
 * scroll back. Wider than 560 px with a fine pointer it reads nothing. Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function hitArea(root?: ParentNode): BasicsFinding[];
/**
 * looks-like-control (D-138): a box that is NOT a control but is drawn like one. A control is a button, a.button, a link with an href,
 * input, select, textarea, summary, label, or an element with a button-like role (button, switch, tab, menuitem, link, checkbox,
 * radio, option), a tabindex or an onclick; an element inside one is its part. Drawn like a control: a border of at least 1 px on all
 * four sides, in a colour that shows, and a corner radius of the button's (--radius-control, D-155, or the older --radius-button, read
 * from the page's tokens, 3 px if it has none), and small, 48 px tall at most and 12 em wide at most (a button's size, so a card, a panel, a code block or a pill is not one).
 * A box whose children are only radio inputs and labels with a for (a segmented control, D-171) is a group of controls and is left out.
 * A pill (999 px, ui's .tag and .chip) and a card's 10 px are not the button's radius. A span drawn with ui's .button class or aria-disabled (a disabled step) stands in for a button on purpose. Left out: a tooltip, a dialog, a menu and a
 * popover (they float and are not tapped), code, kbd and samp. The shell's org mark beside its switcher (a bordered chip with the button's radius with
 * role=img that did nothing, RCA D3) is the case: use ui's orgBadge() or a plain label. Runs in one document.
 */
export declare function looksLikeControl(root?: ParentNode): BasicsFinding[];
/**
 * bar-overlap (D-142): in the app bar no item's box overlaps another item's box, no item's drawn text (cut by the overflow of its own
 * ancestors, so an ellipsis cuts it) runs under another item, and no item runs past the window. Found from computed boxes alone, never
 * a class name of one product: at 320, 360, 390 and 1440 px a long app name beside a menu button, an org mark, an apps icon and the
 * person has to give way with an ellipsis, not sit under a button (the report of 9 Dec 2026). Always an error. Runs in one document.
 * The bar is `header.bar`, a `[role=banner]` or a page-level `header`; its row is `.bar-inner` when there is one, else the bar itself,
 * descending through a lone wrapper. The items are the row's children, a `display: contents` child replaced by its own children (ui's
 * help wrapper), left out when not drawn or out of flow (a menu panel).
 */
export declare function barOverlap(root?: ParentNode): BasicsFinding[];
/**
 * bar-one-look (D-142): the controls in the app bar (buttons, summaries, a.button and role=button inside its items; plain links, fields and
 * the menus' panels are left out) all look the same: all drawn with a border or none of them. A border is a side of 1 px or more, in a
 * colour that shows and is not the box's own fill (a primary button is a fill, not a border). A bar with a boxed menu button, a boxed
 * org mark and a borderless apps icon reads as three looks in one bar (the report of 9 Dec 2026); ui's own are borderless at every
 * width: use `button({ bare: true })` or `.bar-item`. Found from computed styles alone. The minority is reported. Always an error.
 */
export declare function barOneLook(root?: ParentNode): BasicsFinding[];
/**
 * control-radius (D-155): one corner for every control. The controls are button, a.button, a pressable chip (a.chip), input (not
 * hidden, checkbox, radio, range, color or image), select, textarea and [role=button]; one inside another is its part, one inside a
 * read-only mark (.tag, .badge, .avatar, a shadcn badge or avatar) is the mark's (a pill there is a mark, not a control). A control
 * taller than one and a half control heights that is not a textarea is a block drawn as one control (a card or a row with
 * role=button) and is left to radius-consistency. The controls of one container agree: the container is the nearest .card, .panel,
 * dialog or main, else the nearest form, else the page (a form does not split its field from the sign-in button beside it in the
 * same card). In each container the radius most of them share (a tie goes to the one nearest --radius-control, then to the first)
 * is the reference; every control whose computed border-top-left-radius is more than 0.5 px from it is a finding that names both
 * radii and both elements. A pill (a corner of half the height or more, or 999 px, above the token) on a control is a finding on its
 * own, alone or in a group of pills (D-217); a button-drawn switch or radio ([role=switch], [role=radio]) is round by design and
 * left out. Always an error: radius-consistency leaves controls out by design, so this is their guard. Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function controlRadius(root?: ParentNode): BasicsFinding[];
/**
 * control-height (D-155): one height for the kit's controls side by side. The controls are control-radius's (button, a.button, a.chip,
 * input that is a field, select, [role=button]; not a textarea, nor a select that shows a list), drawn by the kit: no class, or only
 * the kit's own control classes (an author's own classed control sets its own box, D-109, D-111). The documented small variant is
 * left out: class small, or as tall as --control-height-small (32 px), so a small button beside a 44 px field is fine. A control
 * taller than one and a half control heights is a block drawn as one (a row) and is left out. The same container as control-radius
 * (the nearest .card, .panel, dialog or main, else form, else the page); the height most of them share (a tie goes to the one
 * nearest --control-height) is the reference, and every control more than 0.5 px from it is a finding naming both heights and
 * both elements: the sign-in page's 40 px Google button beside a 44 px field and a 44 px submit. Always an error. Runs in one
 * document.
 */
export declare function controlHeight(root?: ParentNode): BasicsFinding[];
/**
 * text-wrap (D-162): where a line breaks depends on the window, so the kit sets it and the audit holds the computed value. A heading
 * (h1 to h6, [role=heading], and the kit's title classes: .notice-title, .data-state-title, .dialog-title, .sheet-title,
 * .approval-title) has text-wrap-style balance; running text (p, li, dd, figcaption, blockquote) has pretty, or balance. Read from the
 * computed style, so it holds at any width and whatever sets it (the kit's base, a product's own CSS, an inherited value). One finding
 * per distinct selector path and kind on a page, naming the element and its computed value. Left out: an element inside code, pre,
 * kbd, samp, textarea, [contenteditable] or svg; one that cannot wrap (text-wrap-mode nowrap); one with no text of its own (a li that
 * holds only a p: the p is read); text of a single word or under 12 characters (nothing to balance); anything in a region's own kit
 * ([data-kit], outside a [data-forspring-ui] island: that kit draws its own text, D-112). Always an error. Runs in one document.
 */
export declare function textWrap(root?: ParentNode): BasicsFinding[];
/**
 * notice-touch (D-233): a notice (.notice, .toast) that follows a box in the same container is not glued to it and is as wide as it.
 * A visible .notice or .toast whose previous sibling element is visible, above it and over it (a notice beside a box, in a row, is
 * not read) is a finding when (1) its top edge is within 1 px of the sibling's bottom edge (a notice that touches the card, list or
 * table above it), or (2) the sibling draws a box (a border or a fill: a card, panel, table wrapper; running text has no box to
 * match) and both are block-level and their widths differ by more than 1 px (a notice narrower than the card above it). One finding
 * per notice, naming both. Left out: an empty notice (no height: a live region the page fills later), a notice with no previous
 * sibling, and anything in a region's own kit ([data-kit], outside a [data-forspring-ui] island, D-112). Always an error. Runs in
 * one document.
 */
export declare function noticeTouch(root?: ParentNode): BasicsFinding[];
/**
 * stacked-touch (D-240): two stacked sibling blocks in one container do not touch. Two faults, one rule, always an error:
 * (1) a control or a row of actions (a block whose last visible child is a button or a link-button, and that draws no box itself)
 * above a card, panel, table, fieldset or other drawn box with less than --rhythm-stack (16 px) between them; (2) a box on a box
 * (both draw a border or a fill, both block-level, neither a form control or a button, not two unbordered panels of different grounds, a light and a dark swatch, two full-bleed bands of different fills, D-247) with 1 px or less between them. Pairs are consecutive in-flow
 * visible siblings, one directly above the other and overlapping sideways (a pair side by side, wrapped, absolute, fixed or sticky is
 * not read). Left out: a pair inside a box (the rows of a card, a list in a panel: the parent draws a border or a fill), a table,
 * row, list, definition list, .segmented, details, tab list, toolbar, group, menu, bar, nav, dialog or popover, a region's own kit
 * ([data-kit]), and a pair that overlaps. The measured gap is the drawn one, so a margin collapse is read as drawn. Reported on
 * the lower block, naming both, the gap and the tokens. A third fault (D-278): the first drawn box in main (a card, notice, table frame or
 * control) 0 to 3 px under the app bar, which is no sibling of it; a full-bleed band without a border is allowed, a page whose body does
 * not scroll (fit mode) is not read. Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function stackedTouch(root?: ParentNode): BasicsFinding[];
/**
 * edge-align and row-align (D-249, tick 1bv: the alignment check's rule F): the two faults the alignment skill's own rules do not see,
 * ONE item off its siblings. Always errors. (1) edge-align: in a plain block container three or more in-flow blocks stacked one under
 * the other, all but one starting on the same left edge, the one starting 4 px or more to the right or the left of it. Left out: a
 * list, definition list, blockquote, pre, figure, details, dialog, aside, table, form control, media or drawn box as the odd one
 * (those are indented or inset on purpose), a block centred in its parent, a container that is flex or grid (not a stack), and a stack
 * that is not one column (a pair side by side, floated, wrapped, absolute). (2) row-align: in a flex row two or more items on one
 * line (a wrapping row is left out) of which no single alignment holds for all (tops, centres or bottoms within 1.5 px, or the centres of their first lines within 2 px), where one
 * item is the cause: taking it out makes one alignment hold (two items: the lower-placed one). Left out: align-items baseline (the
 * author chose it), an item with its own align-self, and an item that is out of flow or hidden. Reported on the odd item, naming
 * the others. Runs in one document, in the page and in each frame, like stacked-touch.
 */
export declare function loneOffset(root?: ParentNode): BasicsFinding[];
/**
 * table-scroll-needless (D-250): a table that scrolls sideways inside a container capped narrower than the window. Always an error.
 * A `.table-wrap`, or any element whose scroll port holds a table (overflow-x auto or scroll, a `table` as its child), whose scrollWidth
 * is more than 1 px over its clientWidth, while its container, the nearest ancestor up to the body with a max-width, leaves 200 px or
 * more of the window free to its right. A phone (the container is as wide as the window's content box, under 200 px free) and a
 * window that really cannot hold the table are not read. Reported on the scroller with the numbers and the container. Runs in one
 * document, in the page and in each frame, like stacked-touch.
 * Second case (D-262), at any width: the table scrolls although, with every column at its max-content width and no cell minimum, it
 * fits the frame's content box (1 px tolerance): a cell minimum (a sticky first column's) forces the scroll. Measured by setting the
 * table's width and the cells' minimums through the CSSOM for one read and putting them back.
 */
export declare function tableScrollNeedless(root?: ParentNode): BasicsFinding[];
/**
 * cell-baselines (D-250): in a table cell, the inline items that carry text share one baseline. Always an error. In a `td` or `th`, two or
 * more inline, inline-block or inline-flex children (and the cell's own text counts through them) whose first text sits on one line and
 * whose first-line baselines differ by more than 1.5 px, for example a signal's dot and word beside a link, or a tag, one drawn higher. The
 * baseline is the text range's top plus the font's ascent (read from the font itself), so a different size alone is not a finding. A child that
 * wraps onto a line of its own, and one with no text, are not read. Reported on the cell, naming the two furthest apart. Runs in one document,
 * in the page and in each frame, like stacked-touch.
 */
export declare function cellBaselines(root?: ParentNode): BasicsFinding[];
/**
 * table-last-control-visible (D-257): the last column of a table never has its control cut by the table's scroll area. Always an error. In
 * every `.table-wrap` and `[data-slot="table-container"]`, scrolled to its far right end (scrollLeft = scrollWidth; a table that does not
 * scroll stays at 0, which is the same state), each interactive element (a, button, summary, input, select, textarea, [role=button]) in the
 * LAST cell of a row must lie inside the container's visible box (its padding box) at the end it is scrolled to (the start side is one scroll back, so it is not read) and inside the padding box of every ancestor
 * between it and the container that clips (overflow other than visible; a container that does not clip cuts nothing, D-283). Hidden elements and those of 1 px or less (a visually hidden
 * input) are not read; a half pixel of rounding is allowed. Reported on the element with the container and the clipped px, horizontally and
 * vertically. The container's scroll position is put back. Runs in one document, in the page and in each frame, like stacked-touch.
 */
export declare function tableLastControlVisible(root?: ParentNode): BasicsFinding[];
/**
 * width-mismatch (D-294, ticks lys, ghi and tbo): the blocks of one page column end at one edge, and the column ends where the bar ends.
 * Always an error. Read in `main`, down through wrappers that draw nothing; a wrapper narrower than its parent is a column of its own.
 * Only a block that DRAWS its edge is read (a card, a list, a table, a notice, a divider): the end of a paragraph, a button, a heading
 * or an open form is no edge an eye sees, so the reading measure (D-134) and `.form`'s fields never count. Three cases: (1) a drawn
 * block starts on the column's edge and ends 4 px or more before another drawn block that starts there too; a group of cards is read
 * as the row it makes; (2) the cards of one wrapping row have different widths; (3) in a window of 1280 px or wider, under ui's bar,
 * the column's drawn blocks end 4 px or more from the bar's content edge. Left out: a block that does not start on the column's edge
 * (centred, inset, or a band to the window's sides), columns side by side, a box no taller than a control (a tag, a button), media, dialogs, menus and controls, a
 * box that scrolls sideways, and a narrow column centred under the bar (a sign-in card).
 */
export declare function widthMismatch(root?: ParentNode): BasicsFinding[];
/**
 * empty-width (D-259, tick nal): at a wide window the page's main column is not left to a narrow strip. Always an error. Read only when the
 * window is 1920 px or wider (run with `--widths 1920,2560`; the default audit widths never reach it). In `main` (or `[role=main]`; a
 * document with none is a fragment and is not read), each block that is not reading text is measured: a table (3 or more body rows, in its
 * `.table-wrap` or `[data-slot=table-container]` frame), a list of rows (a `ul` or `ol` with 3 or more items, most of them rows: a flex or
 * grid item, or one holding a control, tag or signal), a card grid (3 or more `.card` or `[data-slot=card]` children of one box) and a
 * form of rows (4 or more fields). Paragraphs, headings and a list of plain sentences are reading text: their measure is capped for reading
 * (about 65ch) on purpose and is never read. A block narrower than 50 percent of the window is a finding, unless something other than its
 * own ancestors fills the space to its right (a chart or a second column beside it, found by looking at points to its right). Blocks
 * in one column are one finding, naming the first and counting the rest. Reported with the element and its measured width. Page only,
 * like one-h1.
 */
export declare function emptyWidth(root?: ParentNode): BasicsFinding[];
/**
 * page-overflow-x (D-259, tick 58a; D-292): the page is never wider than the window. Always an error. Read at every width (at a phone's
 * alone until D-292): `document.scrollingElement.scrollWidth` more than 1 px over the window's client width. The finding names the element that sticks out furthest to the right (a text's own line counts, so a long address in a
 * heading that overflows its box is found), the outermost of those that tie, with how far the page scrolls and where the element ends.
 * An element inside a box that scrolls or clips by itself (overflow-x auto, scroll, hidden or clip on an ancestor below the body, such as a
 * `.table-wrap`) is not read, and neither is anything in a fixed box. A ::before or ::after has no box a script can ask for, so its right
 * edge is worked out from its used width and place; it is named when that edge is where the page ends. When nothing explains the width, the
 * page itself is the finding (D-292): a page that scrolls sideways never passes. Page only, like one-h1: a frame has its own window.
 */
export declare function pageOverflowX(root?: ParentNode): BasicsFinding[];
/**
 * cell-two-facts (D-260, tick kpj): a table cell or a list row holds one fact per text block. Always an error. In each `td`, `th` and `li`,
 * the text is read in runs: a run is the inline content of one block (text, and inline elements such as a, span, strong, small, code, whose
 * computed display is inline); a block child, a `br`, an inline-block, a flex or grid item or a control ends the run and is read as a run of
 * its own, so a name over a muted e-mail (two blocks) is two runs. A run is a finding when it packs (1) an e-mail address together with
 * other words or numbers (a name before it, a date after it; punctuation and a label ending in a colon do not count), or (2) a link whose
 * text names something, followed in the same run, outside the link, by a date or an amount. A single address, a single date (with its time or
 * a time zone), two addresses in a row and a link on its own are one fact each and are not read. Reported on the cell or row, quoting the run.
 * Runs in one document, in the page and in each frame, like stacked-touch.
 */
export declare function cellTwoFacts(root?: ParentNode): BasicsFinding[];
/**
 * table-header-cells (D-273, tick yyk): every column of a table has a heading. Always an error. The header row is the rows of the
 * `thead`, or else the first row made only of `th`. The header's columns (the sum of colspan, rowspan carried down) must equal the
 * columns of every other row, and no header cell may be empty: text, visually hidden text, an aria-label, an aria-labelledby, a title or
 * an image's alt names it. A `role=presentation` or `role=none` table, a table with no `th` and a table with no header row are not read.
 * One finding per table. Runs in one document, in the page and in each frame.
 */
export declare function tableHeaderCells(root?: ParentNode): BasicsFinding[];
/**
 * short-value-wraps (D-274, tick u2j): a short value is read at a glance and never breaks. Always an error. A finding is a `<time>` element in a
 * table cell or a list row (an `li` of the kit's `.list` or `.std-people`, one drawn as a flex or grid row, or one that holds nothing else), or
 * a `td`, `th` or `li` with no `<time>` in it whose whole text is a date, a time, or a number with a unit (12 Dec 2026, 09:30,
 * 2026-12-12, 1,200 DKK, 45 %, 3 MB), drawn on two lines or more (the text's client rects sit at two tops or more). Prose, names, e-mail
 * addresses and codes are not read: a long address may wrap (overflow-wrap: anywhere, D-260), and a name is allowed to. A `<time>` in running
 * text (a paragraph, a bullet of prose) is words like the others and may wrap. Runs in one document.
 */
export declare function shortValueWraps(root?: ParentNode): BasicsFinding[];
/**
 * row-overlap (D-275): in a row (a flex or grid container, a list row, a table cell) the drawn text of one child covers the box of a
 * sibling by more than 1 px in both directions. Always an error. The drawn text is the Range rects of the child's text
 * nodes, line by line, outside clipping boxes (so a long address that runs out of its own box is measured where it is drawn); the sibling is its border box when it is a
 * control (button, link, field, select), else its own drawn text. Left out: a child placed absolutely or fixed (a badge on an avatar),
 * visually hidden text (a box of 1 px or less), dialogs, menus, popovers and everything inside them. Reported on the container, naming
 * both children. Runs in one document, in the page and in each frame, like cell-two-facts.
 */
export declare function rowOverlap(root?: ParentNode): BasicsFinding[];
/**
 * card-padding-even (D-276, tick f12): in a card or panel whose height comes from its content, the space from the top edge to the first
 * drawn line of text and from the last line to the bottom edge differ by 8 px or less. Always an error. The usual cause is the last
 * child's bottom margin added to the padding. Skipped: a card whose height is not its content's (a fixed or minimum height, a grid or flex
 * item stretched to its neighbour; read by setting the height to max-content for a moment and putting it back, on rows of its own when it
 * shares its neighbours' through a subgrid), a card with media or a
 * child that has its own background at its top or bottom edge (an image, a footer band), and a card with no text. Runs in one document.
 */
export declare function cardPaddingEven(root?: ParentNode): BasicsFinding[];
/**
 * one-current (D-277, tick 5mk): in one navigation (a `nav`, a `role=navigation`, or a kit `.menu-group` outside any nav) at most one
 * item is marked as the page (`aria-current` page or true) on one level; a parent and its open child may both be marked, they sit on
 * different levels (counted by the lists between the item and its navigation). A second case: an item without that mark whose computed
 * background equals a marked item's, while some other item has a different one, and the pointer and the focus are not on it (a hovered
 * item may share the look). The language switch and the switchers (`.switcher`, `.user-lang`, `[data-lang-switch]`) are groups of their
 * own. Always an error. Runs in one document, in the page and in each frame.
 */
export declare function oneCurrent(root?: ParentNode): BasicsFinding[];
/**
 * bar-word-cut (D-279, tick bnc): a name in the bar is shown whole or not at all, and a tab strip that runs past its frame says so.
 * Always an error. Three reads: (1) the text of a brand (`.brand .word`, `.brand .sub`), a bar link (`.bar-nav a`, a direct `a` of
 * `.bar-inner`) or a tab, while visible, is drawn narrower than its content (scrollWidth above clientWidth by more than 1 px in a box that
 * clips, e.g. an ellipsis: "Forsp..."); (2) a brand word that sits partly past the brand's own edge; (3) a `.tab-list` wider than its box
 * (scrollWidth above clientWidth) with no fade on it or on its wrapper (a mask-image, or a gradient background), so nothing shows that
 * there are more tabs. A brand word moved wholly out of the brand's box (the phone bar shows the mark only) is not drawn, so it is not
 * read. Measured in each frame like the other bar rules.
 */
export declare function barWordCut(root?: ParentNode): BasicsFinding[];
/**
 * ghost-filled (D-280, tick cqa): a button whose markup says it is the quiet one (`data-variant="ghost"`, or the kit's `ghost` class) is not
 * filled with the primary colour at rest. Always an error. A page with one main action then shows two or more of them, and a person cannot
 * see which to press; one-cta reads marketing pages only and counts what is filled, not what the markup meant. The usual cause is a base
 * rule for a bare button that comes in a later layer than the variant's. Not read: a button the pointer is on or that is pressed. Runs in
 * one document, in the page and in each frame.
 */
export declare function ghostFilled(root?: ParentNode): BasicsFinding[];
/**
 * product-name (D-173): the suite's product names are written Forspring, Spring, SiteSpring, DataSpring, AppSpring, PulseSpring,
 * FlowSpring and BrainSpring: one word, a capital S in the middle (brand/README.md section 2). In the visible text of the page, a
 * case-insensitive match of a joined name (forspring, site-spring, SITESPRING, Data Spring, Pulse spring, Flow spring) whose spelling
 * differs from the right one is a finding naming both. "for spring" is left alone (plain English: "for spring break"), "Spring" and
 * "spring" alone are left alone (a valid name, a season), and so is "Springs". A Danish genitive s after the name is part of it (Forsprings,
 * D-256): "forsprings" is a finding, "Forsprings" is not. Left out: text in code, pre, kbd, samp, script, style,
 * template, noscript, svg, textarea, option, [data-slop-ok] (the slop lint's skip rules) and [data-user-content] (a customer's own
 * words) and [data-example-wrong] (a wrong example shown on purpose, D-256); URLs and every attribute but alt, title, aria-label and
 * placeholder of a visible element (those and the meta description are read since D-256, with the same skips); a word that is an address, a path, an e-mail, a flag, a repo or
 * package name (it holds a dot and a letter after it, a slash, an @, a colon, a hyphen or an underscore beside the name, or starts with
 * $ ~ or --); a command, a text node that is all lower case, starts with the name and has at most five words and no sentence
 * punctuation (`sitespring deploy`); and the text of a link whose href holds the lower-case form (`<a href="https://sitespring.app">
 * sitespring.app</a>`). One finding per distinct (spelling found, right spelling) on a page, naming the first element. Always an
 * error. Runs in one document.
 */
export declare function productName(root?: ParentNode): BasicsFinding[];
export declare function chromeTone(root?: ParentNode): BasicsFinding[];
/**
 * text-rules (D-256): seven brand text checks ported from a brand checker (the Forspring Visual Identity V1, how we write), run on the
 * page's real DOM: visible text nodes (getComputedStyle visibility), not source. One function, seven rules, errors but heading-comma and many-commas (review):
 * - `em-dash` (Danish rule "tankestreg"): an em dash anywhere in visible text, or an en dash with a space on both sides; an unspaced
 *   numeric range (10-20 with an en dash) passes, and so does a range of two dates or times with a spaced en dash, as Intl writes it
 *   ("26 Oct - 1 Nov"). In a data cell (td, th scope=row) the words are a person's data: there only a cell that holds nothing but a dash is an error (a
 *   placeholder for a blank value), D-283.
 * - `exclamation-mark` ("udraabstegn"): an exclamation mark (also the full-width one) in visible text, and in a visible element's
 *   placeholder, alt, title or aria-label, and in the page's meta description. chrome-tone (D-173) also reads product chrome: a button
 *   with a mark gives both findings.
 * - `emoji` ("emoji"): the Unicode Extended_Pictographic property and the regional indicators (flags), so a star, a bolt, a heart, a check
 *   mark and a flag are all found. Not read: the text symbols the kit draws as marks (the copyright, registered and trade mark signs, the
 *   information sign, arrows, the small geometric play and square marks), unless U+FE0F follows (the emoji form).
 * - `heading-number` ("overskrift-nummer"): an h1 to h6 or role=heading that starts with a number and a full stop or a bracket
 *   ("1.", "2)", "1.1"). "3 ting du skal vide", "24 timer" and a date ("24. december") are not.
 * - `heading-comma` ("overskrift-komma", review): a comma in a heading; a decimal comma ("2,5 mio. kr.") is not. Review, not an error:
 *   the kit's own Danish demo has five headings with a comma (a list, a clause), so the rule is advice (calibration, D-256).
 * - `many-commas` ("mange-kommaer", review): a sentence with four commas or more, outside decimals and abbreviations (kr., fx., bl.a.,
 *   f.eks., m.fl., e.g., i.e., etc.). The text of a block is read whole, so a sentence broken by an inline tag counts as one. Not
 *   counted (the one tuning round): a comma inside parentheses, and a comma beside a number (a list of measures or a colour value,
 *   "12px by 20px of padding, 600 at 14px").
 * - `alt-text` ("alt-tekst"): an img with no alt attribute, a role=img with no aria-label, aria-labelledby or (svg) title, and an
 *   input type=image with no alt are errors; an alt on an input type=image, or an aria-label on a role=img, that says nothing (image,
 *   billede, foto, img, logo alone, a file name) is review. An img's own meaningless alt is alt-says-nothing (D-178, an error).
 * - `text-opt-out`: the only mark is `data-example-wrong`: an element (and everything in it) that shows a wrong example on purpose is
 *   not read, and the run says how many such elements there are (review). `data-tjek` is not an escape hatch: any use is an error.
 * Skipped: code, kbd, samp, pre, script, style, template, noscript, math, textarea, option, head, `[data-user-content]` and
 * `[data-third-party-words]` (a customer's or another's words, as chrome-tone), and a hidden element. At most 20 findings per rule.
 * Runs in one document.
 */
export declare function textRules(root?: ParentNode): BasicsFinding[];
/**
 * content-width (D-168; brand/README.md section on marketing, "Content width about 1200 px", and marketing.md): at the desktop audit
 * width (the window is 1280 px or wider, the wide breakpoint) a direct child block of main is at most 1200 px of content, plus its own
 * side padding and border. No token holds the 1200 (the wide breakpoint's description says "about 1200 px"), so it is a named constant
 * here, as the guideline gives it. Only the BLOCK is read: the length of a LINE is `measure`'s (80 characters), and the paragraph width
 * is D-134's, so neither is repeated. A block that is a full-bleed band (everything visible inside it, in flow, has at most the 1200 of content; it
 * need not paint a ground) is the page's band-and-container pattern and is left out; so is anything out of flow (absolute, fixed),
 * hidden, display: contents, or a script, style or template. A block is named by its aria-label or first heading, else its path.
 * Runs in one document; nothing to read when there is no main. Error, like text-wrap.
 * A SITE-profile rule (D-168): brand/README.md lists it under marketing pages, so ui-audit runs it only with `--profile site`, and
 * it is not in `basicsMeasures()`, which stays the app profile.
 */
export declare function contentWidth(root?: ParentNode): BasicsFinding[];
/**
 * one-h1 (D-168): exactly one h1 on a page. Counted in the page document: an h1 that is hidden (display or visibility, so no
 * checkVisibility) or inside [data-ui-audit-specimen] (a specimen the page shows, such as the demo's sign-in card; role=presentation does not remove an h1 from the accessibility tree, so it is no exemption) does not count. Two or more is always the finding; no h1 is the finding only for a page, a document with a main landmark
 * (`main` or `[role=main]`), and a document with no main is a fragment (a partial view) and is exempt from it; it names the
 * count and the first two (a page with none says so). The finding's rect is the first h1's, else the window's top. A page-level rule:
 * ui-audit runs it on the page only, never in a frame (a frame is a region of a page that has its own h1), and `basicsMeasures`
 * leaves it out for the same reason, so a product's own-frame check does not report every region as having no h1. Heading ORDER is
 * skipped-heading's. Error, like text-wrap.
 */
export declare function oneH1(root?: ParentNode): BasicsFinding[];
/**
 * dialog-fit (D-235): an open dialog fits the window. Read for each open `dialog` (a modal or not) that is visible: (A) it is taller
 * than the window; (B) its actions, `.dialog-actions` or else the last row of buttons, are not fully inside the window or lie
 * outside the dialog's own box (a footer that scrolled away); (C) the window is 1000 px wide or more, the dialog holds more than two
 * fields (input but hidden, select, textarea) and it is narrower than 560 px: the tall narrow modal of D-235. The kit's `.dialog`
 * is 720 px wide at most 90% of the window tall with its body scrolling inside, so only a dialog that undoes that is a finding. A
 * page-level rule, like one-h1: the open dialog sits in the top document and is measured against that window, so ui-audit runs it
 * on the page only and `basicsMeasures` leaves it out. Error.
 */
export declare function dialogFit(root?: ParentNode): BasicsFinding[];
/**
 * one-language (D-212): one language per page (brand/README.md section 7). On a page whose `<html lang>` is `da` or `en`, a block
 * (p, li, td, th, dd, figcaption, blockquote, h1-h6, label, button, a; visible; its own text, inline links and buttons included, nested blocks, `[lang]` descendants
 * and code left out) of 6 words or more that reads as the OTHER language is a review finding: its stop-word hits in that language
 * are at least 2 and at least twice the page language's. An element with its own `lang` is correct markup (WCAG 3.1.2) and is never
 * read; nor is anything in code, pre, kbd, samp, [translate=no], [data-user-content], [data-slop-ok], [data-third-party-words], script, style or template. Identifiers (a token with `_`, `/`, `.`
 * or camelCase) go before the words are split; words with a digit and the suite's product names are not counted. Only da and en are
 * read; aria-label, title, option and image text are not. Self-contained: it runs in the page.
 */
export declare function oneLanguage(root?: ParentNode): BasicsFinding[];
/** All of them, in one list (what ui-audit runs, and what a product's check runs). One-h1 is not here: it is the page's, not a region's. */
export declare function basicsMeasures(root?: ParentNode): BasicsFinding[];
/**
 * focus-ring (D-172): "focus is always visible, drawn with --ring" (brand/README.md section 7). Each focusable control (a[href],
 * button, input except hidden, select, textarea, summary, [tabindex >= 0]) is focused in the page with keyboard modality
 * (`focus({ focusVisible: true })`, so `:focus-visible` rules apply), its computed outline and box-shadow are read, and focus goes
 * back to where it was. A visible indicator is an outline of 2 px or more in a colour that is not transparent, or an outer box-shadow
 * layer with a spread of 2 px or more; and its colour is within 10 (largest sRGB channel difference) of `--ring`, or reaches 3:1
 * against the surface behind it. `outline: none` with no replacement is a finding. A field whose wrapper draws the ring (an ancestor
 * within three levels with `:focus-within` and an outline or box-shadow ring of its own) passes. A visually hidden control (a skip
 * link) is read once it is focused; one that is still parked off the window or 1 px small then is left out. One finding per distinct
 * selector path. Always an error. Runs in one document. ui-audit only, not in basicsMeasures(): focus and blur handlers on the page
 * do run (blur validation, a combobox that opens), so a product's own check on a live page must not call it. Focus, and the caret
 * and selection of a field, go back afterwards.
 */
export declare function focusRing(root?: ParentNode): BasicsFinding[];
/**
 * accent-heading (D-172): "the accent is for one thing per view: the action or the key word. Never decoration" (brand/README.md
 * section 4). A heading (h1 to h6, [role=heading]) with text of its own whose computed colour is the product accent (`--primary`, or
 * an `--accent-<name>` token the page defines; `--accent` itself is the kit's neutral hover surface and is not read) is a finding,
 * when the heading's whole text is in it: the heading itself is in the accent and no child paints a different colour over a
 * part of its text. A heading with one accented child (span, em, a, mark) among other text is the allowed key word and passes.
 * Left out: a heading inside a notice or a tone-coloured label (`.notice`, `.tag`, `.signal`, `[data-tone]`), and a link heading
 * (`a > h3`, an `a` around the heading, where the link colour is the accent). One finding per distinct selector path. Always an error.
 */
export declare function accentHeading(root?: ParentNode): BasicsFinding[];
/**
 * vague-link-text (D-174): a link or a button whose accessible name says nothing out of context ("Læs mere", "Click here"): a screen
 * reader's list of links reads them one after the other, and WCAG 2.4.9 (Link Purpose, Link Only) asks for a purpose a reader can tell (brand/README.md: never
 * "Klik her" or "Læs mere"). Read: a[href], [role=link], button, [role=button], input[type=button|submit|reset] by their accessible name
 * (aria-labelledby, else aria-label, else the visible text with images' alt and a visually hidden suffix included, else the value of
 * an input, else title), lower-cased, trimmed, a trailing arrow, chevron, ellipsis or full stop taken off, and compared with a short list,
 * Danish and English: klik her, læs mere, læs mere her, se mere, mere, her, link, tryk her, kom i gang her, click here, read more, learn
 * more, more, here, this link, details. So `<a>Læs mere <span class="sr-only">om priser</span></a>` is fine, and so is an aria-label or
 * aria-labelledby that names the target. Left out: the kit's `.row-menu` kebab and any control with aria-haspopup (a menu button named
 * "More" is the convention, and it says what it is); a control whose aria-describedby text is longer than its name and not vague itself, one
 * inside an ancestor that points at its heading with aria-labelledby (a card), [data-slop-ok], a hidden one, and anything in a region's own
 * kit ([data-kit] outside a [data-forspring-ui] island). One finding per distinct selector path and text on a page. Always an error.
 */
export declare function vagueLinkText(root?: ParentNode): BasicsFinding[];
/**
 * one-sided-border (D-144): no accent bar. A box whose border is drawn on ONE side only (a card with `border-left: 3px solid amber`, a
 * notice with a coloured start bar, a quote with a grey `border-inline-start: 4px`) reads as a left-edge stripe, the look of a generated
 * page. Flagged: exactly one side drawn (a width of 1 px or more, a style that shows, a visible colour) and either 2 px or wider, in any
 * colour (a grey bar is still a bar), or of any width in a colour that is not neutral (a channel spread over 24 of 255), or a 1 px neutral
 * line on the left or right of a box that sets its text off (padding on that side or a fill of its own): a quote line is a bar. Allowed: a
 * 1 px neutral line as a divider (table row rules, separators, list dividers, top and bottom rules, anything inside a bar, header, nav,
 * footer or table, such as the bar's product-word divider); the underline of a tab or a
 * nav link (the bottom side of a link, button, `[role=tab]` or `[role=menuitem]`, or of anything inside a `nav` or `[role=tablist]`, which
 * marks the current item); table parts (`table`, `thead`, `tbody`, `tfoot`, `tr`, `td`, `th`, `caption`) and `hr`. A focus ring is an
 * outline, not a border, so it is never read. Computed styles and boxes only. Severity: an error on a platform-drawn part, a warning on an
 * author's element (an error with --basics-error). Runs in one document.
 */
export declare function oneSidedBorder(root?: ParentNode): BasicsFinding[];
/**
 * block-gap (D-159): the drawn vertical gap between two consecutive blocks of a section, article, aside, form, main, card or panel is
 * one of the rhythm tokens (rhythm.help 4, field 8 and actions 8, stack 16, flow 24, section 48; within 1 px), and the gaps of one
 * container are one token ("16 here, 24 there" is a finding too). Measured on the boxes, so a margin collapse is read as drawn. Two
 * blocks are compared with the token set, not with each other.
 * Blocks: the in-flow, visible, block-level element children of the container. Left out: a pair that is side by side or wrapped
 * (no horizontal overlap, or the next starts before the previous ends), a gap of 1 px or less (blocks that touch), the gap after a
 * heading (the kit sets a heading's margin), a rule (`hr`, a separator), a container the kit draws as a table or list, a floating layer
 * (a menu, popover, tooltip, dialog), a bar or a nav, and a container whose free space is shared out (justify-content space-between,
 * space-around or space-evenly). Runs in one document: ui-audit runs it in the page and in each frame.
 * Severity: ui-audit reports it as a warning, whatever --basics-error says, until the count per product is known.
 */
export declare function blockGap(root?: ParentNode): BasicsFinding[];
/**
 * block-gap, marketing (D-159): under --marketing, a section's own padding above and below is 64 px on a wide window and 40 px on a
 * phone (560 px and under), each side within 1 px (space.16, space.10). A section is a `section` that is a direct child of main or
 * body; a side with no padding of its own is left to the section's content. ui-audit runs it only with --marketing.
 */
export declare function blockGapMarketing(root?: ParentNode): BasicsFinding[];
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
/**
 * card-flat (D-158): cards are flat, a 1 px border and no drop shadow, no gradient; shadow is for what floats (brand/README.md
 * section 6). A SURFACE (the definition radius-consistency uses, D-130: an element that draws a box, at least 48 by 32 px and
 * narrower than its document; not a control, a tag, a chip, an image or a table part, and nothing inside a control) that does not
 * float and has an outer `box-shadow` or a gradient `background-image` is a finding. Floating is: the element or an ancestor is
 * absolute or fixed, a dialog, a popover, a menu, a tooltip, a toast or a sheet. Not read: the kit's switch (`.switch`,
 * `[role=switch]`: its thumb has `--shadow-raised`); a scroll cue (a gradient with `background-attachment: local`, the kit's
 * `.table-wrap`); a focus ring on an element that is `:focus-visible` now (`0 0 0 Npx`: no offset, no blur). An inset shadow is
 * NOT exempt: an inset 1 px edge is a border drawn the wrong way. Computed styles and boxes only; runs in one document, so ui-audit
 * runs it in the page and in each frame.
 */
export declare function cardFlat(root?: ParentNode): BasicsFinding[];
/**
 * stretched-image (D-179): an image is drawn at its own proportions. A rendered raster `img` (not an svg file, which keeps its own proportions) whose content box
 * has an aspect ratio more than 2 percent away from the image's natural one is a finding naming both ratios, unless `object-fit`
 * is cover, contain, scale-down or none (each keeps the image's own proportions). An inline `svg` that is content (role img or a title, not aria-hidden) with a viewBox and
 * `preserveAspectRatio="none"` is read the same way, against its viewBox. Not read: an image not yet loaded or broken (no natural
 * size), an image with a box under 8 px a side, a hidden one. It catches a stretched doll, a squeezed logo and every other stretched
 * image; a redrawn doll is not checkable. Computed styles and boxes only; runs in one document.
 */
export declare function stretchedImage(root?: ParentNode): BasicsFinding[];
/**
 * ladder-role (D-208, review): six roles whose type step is certain sit on it, within 0.5 px. `.tag` on the chrome label or meta
 * step (11 or 12 px), `.hint` on chrome title (13), text a `footer` element owns on chrome meta (12), `h1` on the content h1 range
 * (30 to 40), `h2` in main or in a .card, dialog, aside, nav or form on content h2 (21), `h3` in main on content h3 (18). The sizes
 * are read from the tokens through a hidden probe span per token (`font-size: var(--text-chrome-label, 0px)` and so on), never
 * copied; a probe that resolves to 0 (a page without the kit's tokens) falls back to the spike's px (11, 12, 13, 30 to 40, 21, 18).
 * Left out: hidden, zero-size and `.visually-hidden` elements; a region's own kit ([data-kit] outside a [data-forspring-ui]
 * island, D-112); an h2 or h3 with a D-162 title class (`.notice-title`, `.data-state-title`, `.dialog-title`, `.sheet-title`,
 * `.approval-title`, which set their own step) or `.card-title`; a footer inside an article, dialog, card, section, aside or main (its
 * actions), a control's text in a footer, and a footer's nav headings. th, td, .meta, .chip and every p are not read (the README and the
 * kit disagree on them). One finding per selector path and role; always review (advisory). Runs in one document. Under
 * --marketing ui-audit runs `ladderRoleMarketing` instead.
 */
export declare function ladderRole(root?: ParentNode): BasicsFinding[];
/**
 * ladder-role under --marketing (D-208): the marketing ladder maps by class, which is not built here, so only the h1 is read, against
 * the marketing h1 range (--text-marketing-h1-min to --text-marketing-h1, 48 to 72 px; the same fallback as ladderRole when the
 * probe resolves to 0). Same left-outs, same review severity.
 */
export declare function ladderRoleMarketing(root?: ParentNode): BasicsFinding[];
/**
 * oversized-h1 (D-163): the page's h1 is too big for its place. An error when its computed font size is above the marketing ladder's
 * h1 (72 px), or its box is taller than 45% of the window, or its text is longer than 90 characters at 40 px or more. A 96 px h1 of
 * 95 characters filled 57% of the screen on a customer's site. The kit's own h1 (content ladder, up to 40 px; marketing, up to 72 px)
 * never reaches any of the three. Each visible h1 is read.
 */
export declare function oversizedH1(root?: ParentNode): BasicsFinding[];
/**
 * gradient-text (D-163): text painted with a gradient. `background-clip: text` (or the -webkit- form) over a `background-image` that
 * is a gradient of any type, with a transparent text fill. The text takes its colour from a gradient the audit cannot measure
 * for contrast, and the look is a template's. An element inside one that is already reported is not reported again.
 */
export declare function gradientText(root?: ParentNode): BasicsFinding[];
/**
 * bounce-easing (D-163): a CSS animation or transition whose timing function overshoots. `cubic-bezier(x1, y1, x2, y2)` with y1 or
 * y2 outside 0 to 1, or a `linear()` curve with a stop outside 0 to 1, read from the computed `animation-timing-function` and
 * `transition-timing-function` of an element (and its ::before and ::after) that actually runs one (a duration above 0). Per-keyframe
 * easing inside @keyframes is not read. A spinner, an infinite animation of keyframes that only rotate, is left alone.
 */
export declare function bounceEasing(root?: ParentNode): BasicsFinding[];
/**
 * tight-leading (D-163): running text of two lines or more (p, li, dd, blockquote, figcaption, td) whose computed line-height is
 * below 1.3 times its font size. Headings and one-line chrome are left out (the kit sets 1.05 on big headings on purpose), and so
 * is `line-height: normal`, which is the font's own and not a number to read. A box that holds other blocks (a list item with a
 * sub-list) is not read; its blocks are.
 */
export declare function tightLeading(root?: ParentNode): BasicsFinding[];
/**
 * skipped-heading (D-163): going down the document a heading level jumps by more than one (an h2, then an h4), and the page's first
 * heading is below level 2. Each jump is reported once, with both headings' texts. Left out: headings inside `[role=presentation]`,
 * hidden ones (display none, the hidden attribute, aria-hidden) and those in a closed `details` (outside its summary). A level
 * back up (h4 to h2) is fine. A region frame that starts at h3 is read as its own document and reported: give it its h2.
 */
export declare function skippedHeading(root?: ParentNode): BasicsFinding[];
/**
 * icon-tile-stack (D-164, site profile): a small (24 to 64 px), rounded-square box that holds an icon and no words, with a fill or a
 * border of its own, sitting directly above a heading (the heading starts within 48 px under it and overlaps it across), repeated in
 * three or more sibling cards. One is a design; three is the template. Reported once per group of cards. Left out: the kit's own
 * `.product-mark`, and anything in a nav, menu or tab list.
 */
export declare function iconTileStack(root?: ParentNode): BasicsFinding[];
/**
 * kicker-above-heading (D-164, site profile): a small label in its own block directly above an h1 to h3, repeated over two sections
 * or more. The label is short (at most 40 characters), small (at most 15 px, or under 0.65 of the heading's size), and tracked
 * (letter-spacing of 0.06em or more) or upper-case, and the heading starts within 40 px under it. A section is the nearest section,
 * article, header, footer, aside or region. Left out: the kit's notices (`.notice`, `.notice-label`), and one hero label in the
 * marketing `eyebrow` class when it is the page's only one.
 */
export declare function kickerAboveHeading(root?: ParentNode): BasicsFinding[];
/**
 * face-by-role (D-160): each face has one job (brand README section 5, marketing.md). Archivo Condensed is for display: headings at
 * 700 to 900 (and the wordmark, whose paths are not text). It is a finding on an element whose own text is running text (a `p`, `li`,
 * `td`, `dd`, `label`, a button's label, a text node of 40 characters or more, or one that sets on two lines or more) and on a heading
 * (`h1` to `h6`, `[role=heading]`) under weight 700; a heading at 700 to 900 passes, however long. Space Mono is for code and quoted
 * identifiers: a finding outside `code, kbd, samp, pre, [data-mono]` and a measure quoted in a table cell (a few short lines, none a sentence, one with a digit: "height 44px"; a word label in a cell is a finding), except the marketing eyebrow (`.eyebrow`, `[data-eyebrow]`), which
 * must be upper case at 13 px. The face is the FIRST family of the computed `font-family`. Text inside an `svg` is a drawing and is left
 * out, as are hidden and empty elements. One finding per element, at most 20. Read from computed styles and ranges only.
 */
export declare function faceByRole(root?: ParentNode): BasicsFinding[];
/**
 * row-control-baseline (D-161): a row of controls shares one baseline. Controls (button, input, select, combobox, a `.button` or a
 * `[role=button]`, a link drawn as a button, a pressable chip) in one container whose boxes overlap on the vertical axis and are at most
 * 24 px apart horizontally are one ROW; the label's ink centre (cap top to baseline, the ink `control-text-centre` measures; an
 * icon-only control uses its icon's centre, an input or select its box's middle) of each is compared, and a row whose centres are more
 * than 1 px apart is one finding, naming the lowest and the highest. Controls on different lines of a wrapping row do not overlap
 * vertically, so they are not one row (D-126); controls stacked within 24 px and overlapping horizontally are a column of fields and
 * are not compared. Left out: controls that touch (gap under 1 px: a segmented control or button group drawn as one box) and a
 * container that is one (a `role=group|radiogroup|tablist|toolbar`, `.segmented`, `.button-group`, or a box framed on four sides);
 * a `.small` control beside a normal one (a height finding, not a baseline one); a textarea and a control whose label runs over more
 * than one line. Runs in one document: ui-audit runs it in the page and in each frame.
 */
export declare function rowControlBaseline(root?: ParentNode): BasicsFinding[];
/**
 * status-needs-word (D-176): a status is never colour alone (brand/README.md "a status is text or an icon with a word"). Two finds.
 * (1) A STATUS MARK: an element at most 16 px wide and high (and at least 4), roughly round or square (side ratio 0.7 to 1.4),
 * with a solid background (alpha 0.9 or more) equal, within 3 per channel, to a status colour read through a probe on the page's own
 * custom properties (--success, --warning, --danger, --destructive, --signal-ok, --signal-warn, --signal-down, --signal-off,
 * --strip-warn), that has no text of its own, no accessible name (aria-label, aria-labelledby, title, an img alt, an svg title), and
 * no visible word beside it: the nearest ancestor within two levels (a table row, a list, a nav or main does not count) shows 2
 * characters or more, or carries an aria-label or aria-labelledby (an icon-only button names its dot). A mark whose clip-path is
 * not none is a shape (the kit's triangle and diamond), not a dot, and is left out.
 * (2) An EMPTY PILL: `.tag`, `.pill`, `.badge`, `.signal` or `.notice` that is visible and shows no text and holds no labelled
 * icon; an `[aria-live]`, `[role=status]` or `[aria-busy=true]` slot is left out. Left out: a swatch (`[data-swatch]`, `.swatch`, a
 * class with "swatch"), a chart legend, `[data-slop-ok]`. Computed styles and boxes only, so it runs in the page and in each frame.
 * Unlike the other basics it WRITES to the DOM: one probe span is appended beside a candidate mark (after the size and alpha
 * gates) to resolve the status tokens there, and removed at once, so a page's MutationObserver may see it.
 */
export declare function statusNeedsWord(root?: ParentNode): BasicsFinding[];
/**
 * doll-min-size (D-175): the smallest doll is 16 px tall on a screen (brand/README.md section 2, marketing.md section 5). A rendered
 * doll or product mark under 16 px (0.5 px tolerance) is a finding. A mark is: an inline `svg.mark` (the kit's `mark()`), a
 * `.product-mark` tile (measured as the tile, so the doll inside it is not read twice), anything marked `[data-forspring-mark]`, an
 * `img` whose file is one of the kit's brand files (`/brand/<product>/mark|logo|icon-512`) or has "doll" as a word in its file name, and an element
 * whose background image is one. Not a mark: a favicon `<link>`, an app's own logo (`.app-logo`, the customer's picture), an element
 * that is not rendered (display none, no box), or one inside `defs`, `symbol`, `mask`, `clipPath` or `pattern`. Always an error.
 * Runs in one document: ui-audit runs it in the page and in each of its frames.
 */
export declare function dollMinSize(root?: ParentNode): BasicsFinding[];
/**
 * one-lockup (D-175): one lockup per surface (brand/marketing.md section 5). A lockup is the doll plus the wordmark, or the wordmark
 * alone: a `.brand` link holding a doll, an `img` of the kit's `logo` file (`/brand/<product>/logo.svg` or `-1200x300.png`), `[data-forspring-lockup]`,
 * or the inline logo (`svg` with a `path.word`). A bare `.brand` or `.word` is not one: split-text headings and "brands we carry"
 * grids use those names. A `.brand` counts when it holds the doll or an app icon. More than one in the page body is a finding naming the count and
 * where they are. NOT counted: the bar's own (`.bar`, one by construction), the footer's (`footer`, `[role=contentinfo]`, whose suite row is
 * a list of product names), a lockup shown as a sample (`[data-lockup-sample]`, the brand guide's light and dark pair), a region's own
 * kit (`[data-kit]` outside a `[data-forspring-ui]` island), and the product marks of a suite grid (`.product-mark`, a tile with a
 * doll and no wordmark: it is never a lockup here). A doll alone is not a lockup either, so only marks with a wordmark are counted.
 * Hidden ones are not counted. Always an error. Runs in one document, so a region frame is its own surface.
 */
export declare function oneLockup(root?: ParentNode): BasicsFinding[];
/**
 * alt-says-nothing (D-178): an `img` whose alt is there but says nothing: a filename (ends in an image extension, or is a camera or
 * export name such as IMG_0042), the same text as the src's file name (with or without its extension; only a short or numbered name: at most two words, or 3+ digits), or only a generic word
 * (screenshot, image, picture, photo, logo, icon, graphic, and the Danish billede, skaermbillede, skærmbillede, foto, with an optional
 * number after it: "Screenshot 2"). axe proves an alt exists; this reads it. An empty alt (a decorative image) is fine and so is an
 * image that is hidden, aria-hidden, or has role presentation or none. An img with no alt attribute at all is axe's. The word list is
 * the one `GENERIC` below, in one place. Always an error (D-157: a waiver by named entry only).
 */
export declare function altSaysNothing(root?: ParentNode): BasicsFinding[];
/**
 * page-head (D-177, site profile): the page's head names it for a search result and a shared link. `meta[name=description]` is there
 * and 1 to 160 characters; `link[rel=canonical]` is there, on the page's origin, with no `.html` and no `index` in its path;
 * `og:url` is there, absolute (http or https) and equals the canonical; `og:image` is there, absolute, not an SVG (no scraper draws
 * one), and, read by loading it (no CORS needed for width and height; from the page's origin or one in `measureOrigins`, the origins the audit lets through: it never fetches another), at least 1200 px wide at a ratio of 1.91:1 (1200 x 630,
 * or 2400 x 1260 for a 2x card). One finding per missing or wrong tag, named in the finding. Not read: that a description is unique
 * across pages (needs a run over many pages). Async: it loads the image. Run in the page only, a frame has no head to hold.
 */
export declare function pageHead(measureOrigins?: string[]): Promise<BasicsFinding[]>;
/**
 * asset-format (D-180, site profile): the files a page loads are the cheap kind. Two reads, no Lighthouse run.
 * FONTS: every FontFace the document has loaded (`document.fonts`, status loaded) has `font-display` swap or optional; auto, block and
 * fallback hold the words back or swap late. IMAGES: every drawn `img` has a `currentSrc` that is svg, webp or avif (a png, jpeg, gif
 * or bmp is named by its extension, or by the mime type of a data: URL; a URL with no extension says nothing and is left out), and a
 * raster one's natural width is at most twice the width it is drawn at (a 2x screen shows no more; the drawn width follows object-fit). The type is the
 * one the server sent (resource timing) before the extension; a CDN format hint in the URL with no served type is left out. Faces of an icon
 * font (icon, symbol, awesome, glyph in the family) may be font-display block and are left out. Left out: an img not drawn
 * (display none, no box), one not loaded yet (natural width 0, which includes a loading=lazy image the audit has not scrolled to), an svg or an
 * unknown type for the size check. One finding per font face and per distinct
 * file and kind. A font finding names the face and has the rect of the document's root. Always an error. Runs in one document.
 */
export declare function assetFormat(root?: ParentNode): BasicsFinding[];
/**
 * one-cta (D-203, site profile): a page's primary-filled actions are one call to action, said one way. A call to action is a visible
 * `a[href]`, `button` or `[role=button]` whose background is the element's own `--primary` (resolved by a hidden probe, channels
 * within 2) and not transparent. Its key is its name (aria-label, else text; lower-cased, spaces collapsed, a trailing arrow, chevron or
 * full stop removed) plus its destination (origin + path of the href, no trailing slash; '' for a button). Two or more distinct keys
 * are one finding on the first call to action. The same one repeated (hero, middle, footer) is fine. Left out: the kit's
 * `a.sign-in`, a submit button in a form (the form's own action), `[role=tab]`, `[aria-pressed]`, `[aria-current]`, `.lang-switch`,
 * anything in a `[data-kit]` outside a `[data-forspring-ui]` island (D-112), and anything inside a dialog, `[role=dialog]`,
 * `[role=alertdialog]` or `[aria-modal=true]`. A colour in any space compares as its computed string. The probe is appended to the
 * element's parent and removed at once; a MutationObserver on the audited page sees that one insertion and removal.
 */
export declare function oneCta(root?: ParentNode): BasicsFinding[];
/**
 * suite-row (D-201, site profile): the page's footer holds the suite row exactly as `suiteRow()` in src/suite.ts draws it: Forspring
 * first, then every product in the suite's order, each linked to its site in the page's language, the page's own product plain text
 * with aria-current="page". This function imports nothing: ui-audit passes the list in (`FORSPRING`, `SUITE`, and `current`, the
 * page's own product when it is one of SUITE's), so the check and the generator are one list. The page's language is the html
 * lang: 'en' when it starts with "en", else da. The footer is the last `footer` or `[role=contentinfo]` outside article, section and
 * main. Left out: the row's colour and size (the kit's .suite-row sets them), a second language row on a bilingual page.
 */
export declare function suiteRowCheck(expected: {
    forspring: {
        name: string;
        url: string;
    };
    suite: readonly {
        key: string;
        name: string;
        url: {
            da: string;
            en: string;
        };
    }[];
    current?: string;
}): BasicsFinding[];
/**
 * skip-link (D-200): a page with a header or nav starts its tab order with a working, visible skip link (brand/README.md section 9:
 * "A skip link on every page"). Read only on a page that has a visible `header`, `nav`, `[role=banner]`, `[role=navigation]` or the
 * kit's `.bar` outside `main`; a page with none (a single sign-in card) gets nothing. The tab order is the browser's: positive
 * tabindex first (ascending), then document order of a[href], button, input (not hidden), select, textarea, summary,
 * [tabindex="0"] and [contenteditable]; a disabled element, one under an `[inert]` ancestor, and one that is `display: none` or
 * `visibility: hidden` are not tab stops. An element off the window is one (the kit's `.skip` waits at left: -9999px until
 * :focus). Three findings, each an error: (A) the first tab stop is not an `a` whose href is `#` plus an id; (B) that id names no
 * element; (C) focused, the link's box is outside the window or under 24 px wide or tall (it is focused for the reading and the
 * previous focus is restored, and the scroll position too: it is read with the page at the top, where the kit's `.skip:focus`
 * sits). Runs in the page only: a frame has its own tab order and no skip link is expected there. It reads the top document
 * (getElementById, activeElement, innerWidth) and moves focus, so it is its own export, not part of `basicsMeasures()`.
 */
export declare function skipLink(root?: ParentNode): BasicsFinding[];
/**
 * signin-link (D-202, only with --signin-url): the product's sign-in is linked from the header and from the footer. A link
 * matches when it resolves to the same origin and the same path (a trailing slash, the query and the hash ignored). The header
 * is the first `header`, `[role=banner]` or kit `.bar` outside main, article, section and aside; the footer the last `footer`
 * or `[role=contentinfo]` outside them. A link counts when it is in the DOM and not inside `[hidden]`, `[aria-hidden=true]` or
 * `[inert]`; it need not be visible at this width (a phone menu folds the header's links away). Compares hrefs only, fetches
 * nothing. Always an error.
 */
export declare function signInLinks(arg: {
    href: string;
}): BasicsFinding[];
/**
 * heading-colour (D-207, site profile, review): every visible h1 to h6 and [role=heading] has the colour of `--foreground` resolved on
 * that element (a hidden probe child with `color: var(--foreground)`), within 2 per channel. Otherwise a finding naming the role the colour
 * matches (muted-foreground, body-foreground, accent-foreground, card-foreground) or "no role". Left out: a heading inside a, summary or
 * button (it takes the control's colour); a heading in --primary (accent-heading reports that, D-172); a kit's own heading ([data-kit]
 * outside a [data-forspring-ui] island, D-112). A heading on a dark surface is checked when the surface sets data-theme (the probe resolves the dark foreground there); a white heading on a photo or brand colour is a finding.
 * One finding per distinct selector path, always advisory.
 */
export declare function headingColour(root?: ParentNode): BasicsFinding[];
/**
 * marketing-motion (D-209, site profile with --marketing): the page's running animations, read with `document.getAnimations()`.
 * Check 1 (error): an animation that is not chrome lasts 400 to 1200 ms inclusive and eases out (`ease-out`, the motion.ease.out
 * value `cubic-bezier(0.22, 1, 0.36, 1)`, or a cubic-bezier with y1 >= x1, x2 < 1 and y2 >= 0.95). The easing is read from
 * `getKeyframes()[].easing`, never `getTiming().easing` (always 'linear' for a CSS animation); the last keyframe is left out, as no
 * interval follows it. `steps()` easings and zero-duration animations are skipped. Check 2 (advisory, review): an infinite animation
 * on a target whose top is more than 2 x innerHeight down the page. Chrome is left out by two tests, either one enough: an animation
 * name starting `forspring-`, or a target inside a button, link, menu, tab, field, label, summary, nav, dialog, `.toast`,
 * `.spinner` or `.skeleton`. Transitions are not read: they exist only after a state change. A bounce easing is bounce-easing's
 * (D-163) and is reported there, not here. One finding per target and kind. The caller waits for the animations to start.
 */
export declare function marketingMotion(root?: ParentNode): BasicsFinding[];
/**
 * canvas-motion (D-210, site profile with --marketing): a marketing page's canvas is decoration, drawn once. Three findings, each one per
 * canvas: (a) a getContext('webgl' | 'webgl2' | 'webgpu') call (brand/README.md section 10: no 3D); (b) a canvas width or height write
 * inside the idle window, which audit.ts opens and closes with `window.__fsMotion.base` and `.end` (a redraw at its size with no resize:
 * set the size on resize only); (c) no `aria-hidden="true"` on the canvas or an ancestor (a canvas with no layout box is left out).
 * The context ids and the writes are recorded by audit.ts's init script (it wraps HTMLCanvasElement.prototype.getContext and the
 * width/height setters before the page's own scripts run). With no record the measure still reads (c).
 */
export declare function canvasMotion(root?: ParentNode): BasicsFinding[];
/**
 * reduced-motion (D-211, site profile with --marketing): with `prefers-reduced-motion: reduce` emulated (audit.ts does that, waits
 * 100 ms, and restores it after), an animation that is not chrome and still `running` is a finding (D-27: durations are 0 and
 * animations off). Left out: transitions, zero-duration animations, animations whose every keyframe easing is `steps()` (a timer
 * such as the org-picker's `forspring-arm`), and chrome by the same two tests as marketing-motion (the name starts `forspring-`,
 * or the target sits inside a control, nav, dialog, toast, spinner or skeleton; keep the CHROME list equal to marketingMotion's,
 * a test holds them). One finding per target and animation name.
 */
export declare function reducedMotion(root?: ParentNode): BasicsFinding[];
/**
 * marketing-type (D-218, --marketing only): the marketing roles' face, weight and colour. Every visible `.eyebrow` / `[data-eyebrow]`
 * is the mono face (--font-mono) and --muted-foreground (within 2 per channel for rgb values, equal strings otherwise); its size and
 * case belong to face-by-role (D-160). An h1, h2 or h3 SET ON THE MARKETING LADDER (h1 at --text-marketing-h1-min or more, h2 from
 * --text-marketing-h2-min to --text-marketing-h2, h3 at --text-marketing-h3 or more, each within 0.5 px) is the display face at weight
 * 900, 800 and 700 or more; a heading on the content ladder (the kit's own h1 to h6) is left to face-by-role. Left out: `[data-specimen]`,
 * and headings in a [data-kit] outside a [data-forspring-ui] island (D-112). If the tokens are not loaded (empty --font-display) the
 * measure gives one finding, "tokens not loaded", since every check would otherwise pass. One finding per element, listing every miss.
 */
export declare function marketingType(root?: ParentNode): BasicsFinding[];
/**
 * section-rhythm (D-167, site profile; brand README "section rhythm", marketing.md): each `section` that is a direct child of `main`
 * (the body when the page has no main) takes --space-16 (64 px) of padding above and below at a wide window, --space-10 (40 px) at
 * 560 px and under, and --space-6 (24 px) at each side on a phone. The values are read from the page's own tokens (a probe element
 * painted with var(--space-16) and so on); a page that loads no tokens is held to the same numbers (the fallbacks in the probe, which
 * test/basics-measures.test.ts holds to tokens/geometry.json). Tolerance 1 px. Left out: the first section (the hero keeps its own
 * spacing), a section with `data-section-tight`, a band with no background of its own under 160 px tall, and a hidden section. On a
 * phone a section with no side padding of its own is read through its only child (a wrapper that carries the 24 px).
 */
export declare function sectionRhythm(root?: ParentNode): BasicsFinding[];
/**
 * section-grounds (D-167, site profile; brand README "alternate the grounds"): going down the sections of `main`, two in a row on
 * the muted ground is a finding. A section's ground is its own computed background colour (over the page ground when it is
 * translucent); a section with none is on `background`. It is muted when it is within 4 per channel of the page's --muted (read
 * through a probe; a page without that token is not read). A section with a background image or gradient breaks the run and is not
 * judged. One finding for each pair, on the second section.
 */
export declare function sectionGrounds(root?: ParentNode): BasicsFinding[];
/**
 * one-dark-surface (D-167, site profile; brand README "one dark surface"): on a light page (the page ground's relative luminance
 * above 0.5) more than one section of `main` whose ground luminance is under 0.25 is one finding that names the extra ones. The
 * first dark section is the allowed one. The page ground is the body's (or the root's) opaque background, else white; a section's
 * ground is its own background colour, composited over the page ground when translucent, and a section with none is the page
 * ground. A section with a background image or gradient is not judged.
 */
export declare function oneDarkSurface(root?: ParentNode): BasicsFinding[];
