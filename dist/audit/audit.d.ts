import type { Browser, Page } from 'playwright';
import { type BasicsFinding, contentWidth, marketingMotion } from './basics-measures.js';
import { type ButtonObservation, type ButtonTokens, type FieldEdgeObservation, type FieldObservation, type FormObservation, type LayoutObservations, type Observations, type PopoverObservation, type SlotObservation } from './page.js';
import type { AuditOptions, AuditResult, Finding, Theme } from './types.js';
export type { AuditOptions, AuditResult, Finding, PageResult, Tally, Waiver } from './types.js';
export declare const DEFAULT_WIDTHS: number[];
export declare const DEFAULT_THEMES: Theme[];
/** Below this width the phone floors apply: primary controls 44 px tall (D-5's 560 px breakpoint, the
 * breakpoint.phone token since D-27; test/components.test.ts holds the two equal). */
export declare const PHONE_WIDTH = 560;
/** Label in Name (D-106): compare the visible text with the accessible name, case-insensitive, whitespace collapsed, edge punctuation trimmed. */
export declare function labelInName(text: string, name: string): 'missing' | 'late' | null;
/**
 * The condition components.css draws anchored menus under (D-41). Without it the menus take the
 * fallback: absolute under the trigger, clamped to the viewport (Firefox today). A Chromium cannot be
 * told to drop anchor positioning, so a test sees the fallback by rewriting the stylesheet instead.
 */
export declare const ANCHOR_SUPPORTS = "(position-area: block-end) and (anchor-scope: all)";
/**
 * A condition no browser supports. Not a custom property: `(--x: 1)` is a valid declaration for any
 * value, so @supports would be true (0.27.1 had that bug, found by lead-bench).
 */
export declare const NO_ANCHOR = "(forspring-no-anchor: 1)";
/** The stylesheet as a browser without anchor positioning applies it: the anchored block never, the fallback always. */
export declare const withoutAnchorPositioning: (css: string) => string;
export declare const FAMILIES: string[];
/** The package root, from src/audit/ (tests) or dist/audit/ (the bin) alike. */
export declare function packageRoot(): string;
type Tokens = {
    products: readonly string[];
    accents: Record<string, {
        light: string;
        dark: string;
    }>;
    roles: {
        light: Record<string, string>;
    };
    radius: Record<string, number>;
    control: Record<string, number>;
    space: Record<string, number>;
    rhythm: Record<string, number>;
    text: {
        chrome: Record<string, number>;
        content: Record<string, number>;
        marketing?: Record<string, number>;
    };
};
export declare function loadTokens(root?: string): Promise<Tokens>;
/** A slot's family values (D-33): token names, resolved against tokens.js when the audit runs. */
export type SlotSpec = {
    /** A radius token, or a pill (999px and over). */
    radius?: 'control' | 'button' | 'card' | 'panel' | 'pill';
    /**
     * min-height: "control" is --control-height, --control-height-small at a small data-size, and
     * --control-touch on a phone (D-14); "space.<n>" is that space step at any width.
     */
    height?: 'control' | `space.${number}`;
    /** font-size, a ladder step: "chrome.body", "content.small". */
    text?: string;
    /** font-size at a small data-size. */
    small?: string;
};
/** shadcn's data-size values that are the family's small control. */
export declare const SMALL_SIZES: string[];
/**
 * The shadcn slots the family fixes, and what it fixes on each (D-33). css/shadcn.css sets exactly
 * these values on the same slots; test/components.test.ts holds the two together. A slot not here
 * (layout parts, headers, footers) is the app's own.
 */
export declare const RICH_SLOTS: Record<string, SlotSpec>;
type Scale = {
    sizes: number[];
    h1: [number, number];
    /** Fluid steps any text may sit inside, min to max: the marketing ladder's, under --marketing (D-29). */
    ranges?: [number, number][];
    marketing?: boolean;
    radii: number[];
    /** Every theme's token colours together: what a page passes against when no theme is given (the old behaviour). */
    palette: [number, number, number][];
    /** The token colours of each theme (D-99): a page audited in theme T passes only a colour of T. */
    palettes?: Record<Theme, [number, number, number][]>;
    /** Every product's token colours per theme (D-123): what a box inside its own [data-product] scope passes against, as a
     *  product mark shows another product's colour on purpose. The same as `palettes` when no product is named. */
    suitePalettes?: Record<Theme, [number, number, number][]>;
    /** Palette findings are errors (--palette-error), not warnings. */
    paletteError?: boolean;
    /** The site profile (--profile site, D-164): adds icon-tile-stack, kicker-above-heading and one-cta (D-203). */
    profile?: 'app' | 'site';
    allowSpacing: number[];
    /** The token values RICH_SLOTS names, under --rich-app only (D-33). */
    rich?: Pick<Tokens, 'radius' | 'control' | 'space' | 'text'>;
    /** The layout rules' thresholds (D-41); scale() always sets them. */
    layout?: LayoutScale;
    /** The field sizes field-shape holds a text field to; scale() always sets them. */
    field?: FieldScale;
};
type Rgb = [number, number, number];
/**
 * The colours a page may use, per theme (D-99): every token value of that theme (tokens/*.json, the product accent of the theme)
 * and the shades components.css derives from the roles (links, hover, notice tints, shadows), resolved in that theme.
 */
export declare function palettes(browser: Browser, tokens: Tokens, root: string, product?: string, 
/** A customer theme's CSS (--theme, D-264): the roles are resolved under it as well, so its accent and shades count. */
themeCss?: string): Promise<Record<Theme, Rgb[]>>;
/** The colours a page may use in either theme: both themes' palettes together (the audit uses each theme's own, see `palettes`). */
export declare function palette(browser: Browser, tokens: Tokens, root: string, product?: string): Promise<Rgb[]>;
/**
 * The marketing ladder's sizes and fluid ranges (D-29). A fluid step is two tokens, `<step>-min` and
 * `<step>` (D-22), and a page clamps between them, so the audit measures any px in that range.
 */
export declare function marketingLadder(marketing: Record<string, number>): {
    sizes: number[];
    ranges: [number, number][];
};
export declare function scale(browser: Browser, opts: AuditOptions, root?: string): Promise<Scale>;
export declare const ratio: (a: readonly number[], b: readonly number[]) => number;
/**
 * The UI basics measures as findings: errors, on an author's element as on a platform-drawn part (D-157; before, a warning
 * unless --basics-error, D-110, D-144); kit-class (advisory) is review; block-gap is a warning (D-159). A false alarm is
 * waived in .forspring-ui-allow.json.
 */
export declare function basicsFindings(list: readonly BasicsFinding[]): Finding[];
export declare function findings(obs: Observations, sc: Scale, width: number, theme?: Theme): Finding[];
/**
 * The rich-app check (D-33): each known slot's radius, min-height and font-size against the family's
 * value, which css/shadcn.css sets. The generic rules accept any token (a 6px button, 14px input
 * text); this one knows which token each part takes.
 */
export declare function primitives(slots: SlotObservation[], t: NonNullable<Scale['rich']>, width: number): Finding[];
/** The thresholds the layout rules read: the rhythm tokens, and the surface steps in OKLab L. */
export type LayoutScale = {
    /** The rhythm tokens in px (tokens.rhythm); a stack whose every gap is one of them is on the rhythm. */
    rhythm: number[];
    /** The least gap two controls may have: 8 px, or the smallest rhythm token if that is larger. */
    minGap: number;
    /** A popover's nearest edge from its trigger, at most (px). */
    anchorGap: number;
    /** A region's fill from the surface behind it, at least (OKLab L). */
    fillStep: number;
    /** A region's four-sided border from the surface behind it, at least (OKLab L). */
    borderStep: number;
    /** The space scale in px (tokens.space): a gap between two siblings is one of them, or none (D-42). */
    space: number[];
    /** --rhythm-stack: between fields, and from the last field to a form's actions (D-87). */
    stack: number;
    /** --rhythm-field: a field's label to its control (D-87). */
    field: number;
};
export declare function layoutScale(rhythm: Record<string, number>, space?: Record<string, number>): LayoutScale;
/** OKLab lightness of an sRGB colour (0 to 255 per channel), 0 to 1. */
export declare function oklabL([r, g, b]: readonly number[]): number;
/**
 * form-rhythm (D-87): a form's fields are one --rhythm-stack apart, the last field is one --rhythm-stack above the
 * submit row, a field's label is --rhythm-field from its own control (and nearer than the field above), and the
 * controls of several label+control rows share a left edge. ui spaces a class-less form and a .form or .stack; a form
 * with any other class (a product's own) takes none of it, and a button flush under a select, a label that reads as the
 * field above's, or inputs on two left edges is what comes out. Measured on the boxes, so a form spaced by gap,
 * margin or padding passes when the distances are right. Errors: it is the basic a form must meet.
 */
export declare function formFindings(forms: FormObservation[], t: LayoutScale): Finding[];
/**
 * The layout rules (D-41, D-42), written once here so the screens bench runs the same ones
 * (lead-bench's definitions, D-41). control-gap, stack-rhythm and surface-distinct are taste-class
 * warnings; control-text-centre, off-scale and clip are basics and errors (D-42). ui's own tests hold
 * the demo to none of either.
 */
export declare function layoutFindings(obs: LayoutObservations, t: LayoutScale): Finding[];
/**
 * popover-anchor: an open popover within anchorGap of its trigger, across its inline span, inside the
 * window. Past the window's bottom is how a menu that should have flipped up shows: lead-bench's rule
 * is that with no room below it opens upward, so inside the window is the whole of that check. An open
 * popover with no trigger to measure against is a finding of its own, never skipped.
 */
export declare function popoverFindings(list: PopoverObservation[], t: LayoutScale): Finding[];
/**
 * button-shape (D-78): every button that draws a box is one of the button inventory's shapes (ui.appspring.app/buttons),
 * in the page's own tokens. On a phone a small control keeps its box and takes the touch floor through its hit area (D-138; D-65 grew the box).
 * The table is what the inventory itself measures; test/buttons-browser.test.ts holds the two to each other, so a
 * size added to components.css and not here fails ui's own CI. A rich app (--rich-app) is held by its slots instead.
 */
type ShapeToken = keyof ButtonTokens;
export type ButtonShape = {
    name: string;
    height: ShapeToken;
    padY?: ShapeToken;
    padX?: ShapeToken | 'square';
    radius: ShapeToken | 'round';
    font?: ShapeToken;
    weight?: string;
    border: number;
};
export declare const BUTTON_SHAPES: {
    desktop: readonly ButtonShape[];
    phone: readonly ButtonShape[];
};
/** What keeps a button from a shape, in words ([] when it is that shape). */
export declare function shapeMisses(b: ButtonObservation, s: ButtonShape, t: ButtonTokens): string[];
/**
 * field-shape: every text field that draws a box (an input, select or textarea) is one of ui's field sizes, in the
 * tokens of tokens/geometry.json, never literals: height (a textarea's min-height; a list box's, and a date or time field's, at least the default: Chromium draws the time field 47.8px),
 * corner, border, type and inline padding. The size is the default (--control-height), the small (--control-height-small,
 * a toolbar's, the bar's), or on a phone the touch floor. A rich app is held by its slots instead.
 */
export type FieldScale = {
    control: number;
    small: number;
    touch: number;
    radius: number;
    border: number;
    padX: number;
    body: number;
    smallText: number;
    textarea: number;
};
/** The field sizes from the tokens; a token that is missing throws, naming it, so a token change cannot test old numbers. */
export declare function fieldScale(t: Pick<Tokens, 'radius' | 'control' | 'space' | 'text'>): FieldScale;
/**
 * field-border (D-265, WCAG 1.4.11): a field's edge, its border or, with no border, its fill, is at least 3:1 against what
 * it sits on. The edge is the only thing that says "type here"; the kit's own field is 3.6:1 on the card and 3.2:1 on the
 * page in light (role input, line-input). A disabled field is exempt, as disabled text is.
 */
export declare const FIELD_EDGE_MIN = 3;
export declare function fieldBorders(list: readonly FieldEdgeObservation[]): Finding[];
export declare function fieldShapes(list: readonly FieldObservation[], t: FieldScale, phone: boolean): Finding[];
export declare function buttonShapes(list: readonly ButtonObservation[], t: ButtonTokens, phone: boolean): Finding[];
/**
 * menu-row-inset (D-76): in an open menu, every row and control that spans it (half its inner width or
 * more) sits on one inline inset, start and end, within 1px: the rows' hover and chosen surfaces, a
 * toggle, a sign-out button. The inset most of them share is the menu's; a row off it is the finding.
 * From the 0.51.0 red-line triage (D-74): the user menu's sign-out sat 4px further in than the rows above
 * it, and no rule saw it. Menus only (a positioned panel: a details menu or an open popover): a content
 * disclosure's links and fields are inline in prose and hold no such line.
 */
export declare function rowInsetFindings(p: PopoverObservation): Finding[];
/**
 * Opens every menu and popover trigger on the page in turn, measures it open, and closes it (D-41).
 * Exported for a probe of its own (the screens bench): call it on a loaded page.
 */
export declare function probePopovers(page: Page, t: LayoutScale): Promise<Finding[]>;
/** One finding per distinct (rule, selector, value), with a count, errors first. */
export declare function dedupe(list: Finding[]): Finding[];
/**
 * --format text: one line per page, one per finding (a waived one says so, with its reason), the waivers applied and the
 * stale ones, the headline (D-157), then ok or failed.
 */
export declare function formatText(result: AuditResult): string;
/** A page is settled when no request is open and neither the network nor the DOM has changed for this long (D-16). */
export declare const SETTLE_QUIET = 300;
/** The most the audit waits for a page to settle after load before measuring it anyway. */
export declare const SETTLE_MAX = 10000;
/** How long --wait-for waits by default. */
export declare const WAIT_TIMEOUT = 30000;
/**
 * The last path segment of a link that names an action: never opened by --crawl, whatever it is called on the page (D-87).
 * The list is the owner-audit guard's (coordinator/bin/test-owner-audit), copied; test/audit-crawl.test.ts pins it.
 */
export declare const ACTION_SEGMENT: RegExp;
/** --crawl visits this many pages at once by default (a crawl is a heavy job), and at most CRAWL_PARALLEL_MAX. */
export declare const CRAWL_PARALLEL = 2;
export declare const CRAWL_PARALLEL_MAX = 4;
/** --crawl stops at this many pages in all (the given ones included). */
export declare const CRAWL_CAP = 50;
/**
 * The pages --crawl opens from the links found on `from`: same host, http(s), no fragment, not the page itself, never a
 * link whose last path segment names an action or that carries an `action` parameter. GET only: they are only ever
 * navigated to. In the order the links stand, each once.
 */
export declare function crawlTargets(links: readonly string[], from: string): string[];
/** The measures only `--profile site` runs, in the page and each frame (D-164 on). SITE_PROFILE_RULES in policy.ts names the same rules, in the same order. */
export declare const SITE_MEASURES: (typeof contentWidth)[];
/** The site-profile measures that run only with `--marketing` too (D-209). */
export declare const SITE_MARKETING_MEASURES: (typeof marketingMotion)[];
export declare function audit(opts: AuditOptions, browser: Browser): Promise<AuditResult>;
