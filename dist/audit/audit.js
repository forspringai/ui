// The design audit (hub ui-standard §3, "Enforcement"): every page at desktop and phone width, light
// and dark, measured in Chromium against the tokens. Rules and severities are D-8; the script budget
// is D-9. Playwright is the consumer's (a peer dependency); axe-core is ours, injected from
// node_modules, never a CDN.
var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { consentHeaderGaps } from '../headers.js';
import { FORSPRING, SUITE } from '../suite.js';
import { alignmentFindings, boxesInDetails, closedDetails, collectSymbols, hideUnseen, inkBoxes, measureSource, measureWithin, plainBaselineSpread, redlineCrops, redlineReport, setDetails, showUnseen, symbolFindings, } from './alignment.js';
import { accentHeading, altSaysNothing, assetFormat, barGapFindings, barOneLook, barOverlap, barProbe, barWordCut, blockGap, blockGapMarketing, bounceEasing, buttonGap, canvasMotion, cardFlat, cardPaddingEven, cellBaselines, cellTwoFacts, checkShape, chromeTone, contentWidth, controlHeight, controlPadding, controlRadius, controlWrap, dialogFit, dollMinSize, emptyWidth, faceByRole, focusRing, ghostFilled, gradientText, headingColour, hitArea, iconTileStack, kickerAboveHeading, kitLeak, ladderRole, ladderRoleMarketing, lineClip, loneOffset, looksLikeControl, marketingMotion, marketingType, noticeTouch, oneCta, oneCurrent, oneDarkSurface, oneH1, oneLanguage, oneLockup, oneSidedBorder, orphanGlyph, oversizedH1, pageHead, pageOverflowX, productName, radiusConsistency, reducedMotion, rowActionCentre, rowActionSize, rowControlBaseline, rowOverlap, sectionGrounds, sectionRhythm, shortValueWraps, signInLinks, skipLink, skippedHeading, stackedTouch, statusNeedsWord, stretchedImage, suiteRowCheck, tableHeaderCells, tableLastControlVisible, tableScrollNeedless, measure as textMeasure, textRules, textWrap, tightLeading, vagueLinkText, viewportSpacing, widthMismatch, } from './basics-measures.js';
import { collect, collectLayout, collectPopovers, framesInView, } from './page.js';
import { conclude, waiverLines } from './policy.js';
import { collectSlopBlocks, findSlop, SLOP_BLOCK_CONFIG } from './slop.js';
export const DEFAULT_WIDTHS = [1280, 380];
export const DEFAULT_THEMES = ['light', 'dark'];
/** Below this width the phone floors apply: primary controls 44 px tall (D-5's 560 px breakpoint, the
 * breakpoint.phone token since D-27; test/components.test.ts holds the two equal). */
export const PHONE_WIDTH = 560;
/**
 * The computed accessible name of each control collect() marked (D-106): Chromium's own, from the accessibility tree over CDP,
 * never computed here. A control the tree leaves out (ignored, or gone since) has no name and is not judged. Removes the marks.
 */
async function nameControls(page, controls) {
    if (!controls.length)
        return;
    const cdp = await page.context().newCDPSession(page);
    try {
        const { root } = (await cdp.send('DOM.getDocument', { depth: 0 }));
        for (const c of controls) {
            const q = (await cdp.send('DOM.querySelector', {
                nodeId: root.nodeId,
                selector: `[data-ui-audit-lin="${c.n}"]`,
            }));
            if (!q.nodeId)
                continue;
            const tree = (await cdp.send('Accessibility.getPartialAXTree', {
                nodeId: q.nodeId,
                fetchRelatives: false,
            }));
            const node = tree.nodes[0];
            if (node && !node.ignored && typeof node.name?.value === 'string')
                c.name = node.name.value;
        }
    }
    finally {
        await cdp.detach().catch(() => undefined);
        await page.evaluate(() => document
            .querySelectorAll('[data-ui-audit-lin]')
            .forEach((e) => e.removeAttribute('data-ui-audit-lin')));
    }
}
/** Label in Name (D-106): compare the visible text with the accessible name, case-insensitive, whitespace collapsed, edge punctuation trimmed. */
export function labelInName(text, name) {
    // A <wbr> after a dot, slash, underscore, at or hyphen (a long address or path broken for narrow screens) is a space in
    // Chromium's name and none in the text: a space there is dropped from both.
    const norm = (s) => s
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/([./_@-]) /g, '$1')
        .replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, '');
    const t = norm(text);
    const n = norm(name);
    if (!t)
        return null;
    // Whole words: "DA" is not in "Sprog: Dansk". Letters and digits on either side of the match make it part of another word.
    const at = (from) => from.test(n);
    const e = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!at(new RegExp(`(?<![\\p{L}\\p{N}])${e}(?![\\p{L}\\p{N}])`, 'u')))
        return 'missing';
    return at(new RegExp(`^${e}(?![\\p{L}\\p{N}])`, 'u')) ? null : 'late';
}
/**
 * The condition components.css draws anchored menus under (D-41). Without it the menus take the
 * fallback: absolute under the trigger, clamped to the viewport (Firefox today). A Chromium cannot be
 * told to drop anchor positioning, so a test sees the fallback by rewriting the stylesheet instead.
 */
export const ANCHOR_SUPPORTS = '(position-area: block-end) and (anchor-scope: all)';
/**
 * A condition no browser supports. Not a custom property: `(--x: 1)` is a valid declaration for any
 * value, so @supports would be true (0.27.1 had that bug, found by lead-bench).
 */
export const NO_ANCHOR = '(forspring-no-anchor: 1)';
// ANCHOR_SUPPORTS with any whitespace, so a minified build matches too ("(position-area:block-end) and(anchor-scope:all)").
const ANCHOR_SUPPORTS_ANY = /\(\s*position-area\s*:\s*block-end\s*\)\s*and\s*\(\s*anchor-scope\s*:\s*all\s*\)/g;
/** The stylesheet as a browser without anchor positioning applies it: the anchored block never, the fallback always. */
export const withoutAnchorPositioning = (css) => css.replace(ANCHOR_SUPPORTS_ANY, NO_ANCHOR);
export const FAMILIES = ['Archivo', 'Archivo Condensed', 'Space Mono'];
// Google's button sets its own Roboto, by Google's branding guidelines (D-7).
const GOOGLE_FAMILIES = ['Roboto GSI', 'Roboto'];
/** The package root, from src/audit/ (tests) or dist/audit/ (the bin) alike. */
export function packageRoot() {
    let dir = dirname(fileURLToPath(import.meta.url));
    for (;;) {
        const pkg = join(dir, 'package.json');
        if (existsSync(pkg) && JSON.parse(readFileSync(pkg, 'utf8')).name === '@forspring/ui')
            return dir;
        const up = dirname(dir);
        if (up === dir)
            throw new Error('@forspring/ui: package.json not found above the audit');
        dir = up;
    }
}
export async function loadTokens(root = packageRoot()) {
    return (await import(__rewriteRelativeImportExtension(pathToFileURL(join(root, 'dist/tokens.js')).href)));
}
/** shadcn's data-size values that are the family's small control. */
export const SMALL_SIZES = ['sm', 'xs', 'icon-sm', 'icon-xs'];
/**
 * The shadcn slots the family fixes, and what it fixes on each (D-33). css/shadcn.css sets exactly
 * these values on the same slots; test/components.test.ts holds the two together. A slot not here
 * (layout parts, headers, footers) is the app's own.
 */
export const RICH_SLOTS = {
    button: { radius: 'control', height: 'control', text: 'content.body', small: 'content.small' },
    input: { radius: 'control', height: 'control', text: 'content.body' },
    'select-trigger': {
        radius: 'control',
        height: 'control',
        text: 'content.body',
        small: 'content.small',
    },
    textarea: { radius: 'control', text: 'content.body' },
    label: { text: 'chrome.body' },
    card: { radius: 'card' },
    'card-title': { text: 'chrome.title' },
    'card-description': { text: 'content.small' },
    'dialog-content': { radius: 'panel' },
    'alert-dialog-content': { radius: 'panel' },
    'dialog-title': { text: 'content.h2' },
    'alert-dialog-title': { text: 'content.h2' },
    'dialog-description': { text: 'content.small' },
    'alert-dialog-description': { text: 'content.small' },
    'popover-content': { radius: 'card', text: 'chrome.body' },
    'dropdown-menu-content': { radius: 'card', text: 'chrome.body' },
    'dropdown-menu-sub-content': { radius: 'card', text: 'chrome.body' },
    'select-content': { radius: 'card', text: 'chrome.body' },
    'dropdown-menu-item': { radius: 'button', text: 'chrome.body' },
    'dropdown-menu-checkbox-item': { radius: 'button', text: 'chrome.body' },
    'dropdown-menu-radio-item': { radius: 'button', text: 'chrome.body' },
    'dropdown-menu-sub-trigger': { radius: 'button', text: 'chrome.body' },
    'select-item': { radius: 'button', text: 'chrome.body' },
    'tooltip-content': { radius: 'button', text: 'chrome.body' },
    table: { text: 'chrome.body' },
    'table-head': { text: 'chrome.meta' },
    'table-cell': { text: 'chrome.body' },
    badge: { radius: 'pill', height: 'space.5', text: 'chrome.label' },
};
const hexRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = ([r, g, b]) => '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
// Chromium serialises computed colours as rgb(), rgba() or color(srgb ...); the probe page only
// produces those.
function parseComputed(s) {
    let m = /^rgba?\(([^)]+)\)$/.exec(s);
    if (m) {
        const p = m[1]
            .split(/[\s,/]+/)
            .filter(Boolean)
            .map(Number);
        return [p[0], p[1], p[2]];
    }
    m = /^color\(srgb ([^)]+)\)$/.exec(s);
    if (m) {
        const p = m[1]
            .split(/[\s/]+/)
            .filter(Boolean)
            .map(Number);
        return [p[0] * 255, p[1] * 255, p[2] * 255];
    }
    return null;
}
// Every color-mix() and light-dark() in the component layer, so the shades it derives from the
// roles (links, hover, notice tints, shadows) count as the palette too.
function derivedExpressions(css) {
    const out = new Set();
    for (const start of ['color-mix(', 'light-dark(']) {
        for (let i = css.indexOf(start); i !== -1; i = css.indexOf(start, i + 1)) {
            let depth = 0;
            for (let j = i + start.length - 1; j < css.length; j++) {
                if (css[j] === '(')
                    depth++;
                else if (css[j] === ')' && --depth === 0) {
                    out.add(css.slice(i, j + 1));
                    break;
                }
            }
        }
    }
    return [...out];
}
/** The hex values in a token file, by the theme their path names ("light" or "dark" among the keys); a value under neither is both's. */
function hexesByTheme(json, theme = null, out = { light: new Set(), dark: new Set() }) {
    if (Array.isArray(json))
        for (const v of json)
            hexesByTheme(v, theme, out);
    else if (json && typeof json === 'object')
        for (const [k, v] of Object.entries(json)) {
            if (k === 'hex' && typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))
                for (const t of theme ? [theme] : ['light', 'dark'])
                    out[t].add(v.toLowerCase());
            else
                hexesByTheme(v, k === 'light' || k === 'dark' ? k : theme, out);
        }
    return out;
}
/**
 * The colours a page may use, per theme (D-99): every token value of that theme (tokens/*.json, the product accent of the theme)
 * and the shades components.css derives from the roles (links, hover, notice tints, shadows), resolved in that theme.
 */
export async function palettes(browser, tokens, root, product, 
/** A customer theme's CSS (--theme, D-264): the roles are resolved under it as well, so its accent and shades count. */
themeCss) {
    const hexes = { light: new Set(), dark: new Set() };
    for (const f of readdirSync(join(root, 'tokens'))) {
        if (!f.endsWith('.json') || f === 'accent.json')
            continue;
        const found = hexesByTheme(JSON.parse(readFileSync(join(root, 'tokens', f), 'utf8')));
        for (const t of ['light', 'dark'])
            for (const h of found[t])
                hexes[t].add(h);
    }
    const products = product ? [product] : [...tokens.products];
    for (const p of products)
        for (const t of ['light', 'dark'])
            hexes[t].add(tokens.accents[p][t]);
    const css = readFileSync(join(root, 'dist/tokens.css'), 'utf8') +
        '\n' +
        readFileSync(join(root, 'dist/components.css'), 'utf8');
    const exprs = [
        ...Object.keys(tokens.roles.light).map((r) => `var(--${r})`),
        'var(--_link)',
        'var(--_hover)',
        'var(--_shadow)',
        ...derivedExpressions(readFileSync(join(root, 'dist/components.css'), 'utf8')),
    ];
    const context = await browser.newContext();
    try {
        const page = await context.newPage();
        // The theme's CSS goes in its own <style>, after the kit's, as an app puts it; its selector is customerTheme's default.
        await page.setContent(`<!doctype html><style>${css}</style>${themeCss ? `<style>${themeCss.replaceAll('</', '<\\/')}</style>` : ''}<body></body>`);
        const computed = await page.evaluate(({ products, exprs, themed }) => {
            const out = { light: [], dark: [] };
            for (const p of products)
                for (const t of ['light', 'dark'])
                    for (const customer of themed ? [false, true] : [false]) {
                        const box = document.createElement('div');
                        box.dataset.product = p;
                        box.dataset.theme = t;
                        const span = document.createElement('span');
                        if (customer) {
                            const scope = document.createElement('div');
                            scope.dataset.customerTheme = '';
                            scope.append(span);
                            box.append(scope);
                        }
                        else
                            box.append(span);
                        document.body.append(box);
                        for (const e of exprs) {
                            span.style.color = '';
                            span.style.color = e;
                            if (span.style.color)
                                out[t].push(getComputedStyle(span).color);
                        }
                        box.remove();
                    }
            return out;
        }, { products, exprs, themed: Boolean(themeCss) });
        const result = {
            light: [...hexes.light].map(hexRgb),
            dark: [...hexes.dark].map(hexRgb),
        };
        for (const t of ['light', 'dark'])
            for (const c of computed[t]) {
                const rgb = parseComputed(c);
                if (rgb)
                    result[t].push(rgb);
            }
        return result;
    }
    finally {
        await context.close();
    }
}
/** The colours a page may use in either theme: both themes' palettes together (the audit uses each theme's own, see `palettes`). */
export async function palette(browser, tokens, root, product) {
    const p = await palettes(browser, tokens, root, product);
    return [...p.light, ...p.dark];
}
/**
 * The marketing ladder's sizes and fluid ranges (D-29). A fluid step is two tokens, `<step>-min` and
 * `<step>` (D-22), and a page clamps between them, so the audit measures any px in that range.
 */
export function marketingLadder(marketing) {
    const ranges = [];
    for (const [step, min] of Object.entries(marketing)) {
        const max = step.endsWith('-min') ? marketing[step.slice(0, -'-min'.length)] : undefined;
        if (max !== undefined)
            ranges.push([min, max]);
    }
    return { sizes: Object.values(marketing), ranges: ranges.sort((a, b) => a[0] - b[0]) };
}
export async function scale(browser, opts, root = packageRoot()) {
    const tokens = await loadTokens(root);
    const { chrome, content } = tokens.text;
    // Marketing pages ask for their ladder; a console's page never sees it, so a hero size on a console
    // still fails.
    const marketing = opts.marketing
        ? marketingLadder(tokens.text.marketing ?? {})
        : { sizes: [], ranges: [] };
    return {
        sizes: [
            ...new Set([...Object.values(chrome), ...Object.values(content), ...marketing.sizes]),
        ].sort((a, b) => a - b),
        // h1 is fluid between its two steps (clamp() in components.css).
        h1: [content['h1-min'], content['h1']],
        ranges: marketing.ranges,
        marketing: opts.marketing,
        radii: [0, ...Object.values(tokens.radius)],
        ...(await (async () => {
            const p = await palettes(browser, tokens, root, opts.product, opts.themeCss);
            const suite = opts.product
                ? await palettes(browser, tokens, root, undefined, opts.themeCss)
                : p;
            return { palette: [...p.light, ...p.dark], palettes: p, suitePalettes: suite };
        })()),
        ...(opts.paletteError ? { paletteError: true } : {}),
        ...(opts.profile === 'site' ? { profile: 'site' } : {}),
        allowSpacing: opts.allowSpacing,
        rich: opts.richApp
            ? { radius: tokens.radius, control: tokens.control, space: tokens.space, text: tokens.text }
            : undefined,
        layout: layoutScale(tokens.rhythm, tokens.space),
        field: fieldScale(tokens),
    };
}
// --- Rules ---------------------------------------------------------------------------------------
const lin = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
const near = (a, b, tol = 0.05) => Math.abs(a - b) < tol;
const px = (n) => `${Math.round(n * 100) / 100}px`;
const colourText = (c) => toHex(c) + (c[3] < 1 ? ` at ${Math.round(c[3] * 100)}%` : '');
/**
 * The UI basics measures as findings: errors, on an author's element as on a platform-drawn part (D-157; before, a warning
 * unless --basics-error, D-110, D-144); kit-class (advisory) is review; block-gap is a warning (D-159). A false alarm is
 * waived in .forspring-ui-allow.json.
 */
export function basicsFindings(list) {
    return list.map((b) => ({
        rule: b.rule,
        severity: b.advisory ? 'review' : b.rule === 'block-gap' ? 'warning' : 'error',
        selector: b.selector,
        value: b.message,
        expected: b.expected,
        note: b.note,
        ...(b.platform ? { platform: true } : {}),
    }));
}
export function findings(obs, sc, width, theme) {
    const out = [];
    const ranges = sc.ranges ?? [];
    const sizesText = sc.sizes.join(', ') + ' px' + ranges.map(([a, b]) => `, ${a} to ${b} px`).join('');
    const inRange = (size, [a, b]) => size >= a - 0.05 && size <= b + 0.05;
    for (const t of obs.texts) {
        // Contrast. Disabled controls are exempt (WCAG 1.4.3).
        if (!t.disabled) {
            if (t.bg === null) {
                out.push({
                    rule: 'contrast',
                    severity: 'review',
                    selector: t.imageOn,
                    value: 'background-image',
                    expected: 'text on a plain background',
                    note: 'needs review: text over a background image or gradient; the audit cannot measure it',
                });
            }
            else {
                const a = t.fg[3];
                const fg = [0, 1, 2].map((i) => t.fg[i] * a + t.bg[i] * (1 - a));
                const large = t.size >= 24 || (t.size >= 18.66 && t.weight >= 700);
                const min = large ? 3 : 4.5;
                const r = ratio(fg, t.bg);
                if (r < min)
                    out.push({
                        rule: 'contrast',
                        severity: 'error',
                        selector: t.selector,
                        value: `${r.toFixed(2)}:1 (${toHex(fg)} on ${toHex(t.bg)})`,
                        expected: `at least ${min}:1${large ? ' (large text)' : ''}`,
                        note: 'WCAG 2.2 AA, 1.4.3',
                    });
            }
        }
        // Type size.
        if (t.size < 11 - 0.05)
            out.push({
                rule: 'text-min',
                severity: 'error',
                selector: t.selector,
                value: px(t.size),
                expected: 'at least 11px',
                note: 'no text under 11px (ui-standard §3)',
            });
        else if (!(t.gsi ||
            sc.sizes.some((s) => near(s, t.size)) ||
            (t.h1 && inRange(t.size, sc.h1)) ||
            ranges.some((r) => inRange(t.size, r))))
            out.push({
                rule: 'font-size',
                severity: 'error',
                selector: t.selector,
                value: px(t.size),
                expected: sizesText,
                note: sc.marketing
                    ? 'a size on none of the type ladders (tokens/geometry.json text.chrome, text.content, text.marketing)'
                    : 'a size on neither type ladder (tokens/geometry.json text.chrome, text.content)',
            });
        // Family.
        const families = t.gsi ? [...FAMILIES, ...GOOGLE_FAMILIES] : FAMILIES;
        if (!families.includes(t.family))
            out.push({
                rule: 'font-family',
                severity: 'error',
                selector: t.selector,
                value: t.family,
                expected: FAMILIES.join(', '),
                note: t.family.startsWith('Roboto')
                    ? "Roboto belongs inside Google's button (.gsi) only"
                    : "the family's fonts only, self-hosted",
            });
    }
    for (const f of obs.fonts)
        if (![...FAMILIES, ...GOOGLE_FAMILIES].includes(f))
            out.push({
                rule: 'font-family',
                severity: 'error',
                selector: 'document.fonts',
                value: f,
                expected: FAMILIES.join(', '),
                note: 'the page loaded a font face outside the family',
            });
    for (const b of obs.boxes) {
        if (!b.gsi) {
            const bad = new Set();
            for (const corner of b.radii)
                for (const part of corner.split(' ')) {
                    const n = parseFloat(part);
                    const ok = part.endsWith('%')
                        ? n === 0 || n === 50
                        : n === 0 || n >= 999 || sc.radii.some((r) => near(r, n));
                    if (!ok)
                        bad.add(part);
                }
            if (bad.size)
                out.push({
                    rule: 'radius',
                    severity: 'error',
                    selector: b.selector,
                    value: [...bad].join(' '),
                    expected: `${sc.radii.join(', ')} px; 50% or a pill (999px) is for tags, badges and avatars only`,
                    note: 'radii are fixed geometry (tokens radius.*)',
                });
            const off = new Map();
            for (const s of b.spacing) {
                const v = Math.round(Math.abs(s.px) * 100) / 100;
                if (near(v % 4, 0, 0.01) ||
                    near(v % 4, 4, 0.01) ||
                    sc.allowSpacing.some((a) => near(a, v, 0.01)))
                    continue;
                const key = px(v);
                off.set(key, [...(off.get(key) ?? []), s.prop]);
            }
            for (const [v, props] of off)
                out.push({
                    rule: 'spacing',
                    severity: 'error',
                    selector: b.selector,
                    value: v,
                    expected: 'a multiple of 4px' +
                        (sc.allowSpacing.length ? ` or ${sc.allowSpacing.join(', ')} (--allow-spacing)` : ''),
                    note: props.join(', '),
                });
            for (const c of b.colours) {
                // The theme's own palette when the page's theme is known (D-99): a light-only colour on a dark page is a finding.
                // A box inside a product scope of its own (a product mark, D-123) may wear that product's colour: the suite's palette.
                const own = b.themed
                    ? sc.suitePalettes
                        ? [...sc.suitePalettes.light, ...sc.suitePalettes.dark]
                        : sc.palette // a box in a theme scope of its own (D-124): either theme's colours
                    : b.scoped && theme && sc.suitePalettes
                        ? sc.suitePalettes[theme]
                        : undefined;
                const colours = own ?? (theme && sc.palettes ? sc.palettes[theme] : undefined) ?? sc.palette;
                if (colours.some((p) => Math.abs(p[0] - c.rgba[0]) <= 2 &&
                    Math.abs(p[1] - c.rgba[1]) <= 2 &&
                    Math.abs(p[2] - c.rgba[2]) <= 2))
                    continue;
                out.push({
                    rule: 'palette',
                    severity: sc.paletteError ? 'error' : 'warning',
                    selector: b.selector,
                    value: colourText(c.rgba),
                    expected: theme && sc.palettes
                        ? `a token colour of the ${theme} theme (any alpha)`
                        : 'a token colour (any alpha)',
                    note: c.prop,
                });
            }
        }
    }
    if (sc.rich)
        out.push(...primitives(obs.slots ?? [], sc.rich, width));
    for (const t of obs.smallTargets)
        out.push({
            rule: 'target-size',
            severity: 'error',
            selector: t.selector,
            value: `${t.width}x${t.height}px`,
            expected: 'at least 24x24px, or 24px clear of other targets',
            note: 'WCAG 2.2 AA, 2.5.8',
        });
    if (width < PHONE_WIDTH)
        for (const t of obs.primaries)
            if (t.height < 43.5)
                out.push({
                    rule: 'target-primary',
                    severity: 'error',
                    selector: t.selector,
                    value: `${t.height}px tall`,
                    expected: 'at least 44px tall on a phone',
                    note: 'primary controls on phones (ui-standard §3)',
                });
    if (!sc.rich && obs.buttons && obs.buttonTokens)
        out.push(...buttonShapes(obs.buttons, obs.buttonTokens, width < PHONE_WIDTH));
    if (!sc.rich && sc.field && obs.fields)
        out.push(...fieldShapes(obs.fields, sc.field, width < PHONE_WIDTH));
    if (obs.fieldEdges)
        out.push(...fieldBorders(obs.fieldEdges));
    for (const g of obs.orgLists ?? [])
        out.push({
            rule: 'own-org-list',
            severity: 'error',
            selector: g.selector,
            value: `${g.orgs} organisations as ${g.kind === 'select' ? 'a select' : g.kind}, drawn by the page`,
            expected: "@forspring/ui's org list: orgList(), orgPicker(), chooseOrgPage() or the bar's org switcher (data-forspring-org-list)",
            note: 'the suite has one org list (D-59); forspring-ui-check org-lists finds the source',
        });
    for (const l of obs.langLinks ?? [])
        out.push({
            rule: 'lang-switch',
            severity: 'review',
            selector: l.selector,
            value: `"${l.text}" on a page in ${l.page}: the other language, shown as a command`,
            expected: "the page's own language shown as state (named e.g. \"Language: English\"), with the other languages linked with hreflang; ui's langSwitch() is one way, a site's own is fine",
            note: 'a language switcher shows the language the page is in, as state, not the other one as a command (D-88)',
        });
    let slop = 0;
    for (const b of obs.textBlocks ?? [])
        for (const h of findSlop(b.text, b.lang, 5)) {
            if (slop++ >= 30)
                break;
            out.push({
                rule: 'ai-slop',
                severity: 'warning',
                selector: b.selector,
                value: `"${h.match}" (${h.id})`,
                expected: h.fix,
                note: 'a phrase that reads as machine-written copy (D-100, brand/voice.md); mark a quote or a deliberate line data-slop-ok',
            });
        }
    for (const c of obs.labelControls ?? []) {
        if (c.name === undefined)
            continue;
        const verdict = labelInName(c.text, c.name);
        if (verdict)
            out.push({
                rule: 'label-in-name',
                severity: 'warning',
                selector: c.selector,
                value: `visible "${c.text}", name "${c.name}"`,
                expected: verdict === 'missing'
                    ? 'a name that contains the visible text, and starts with it'
                    : 'a name that starts with the visible text',
                note: verdict === 'missing'
                    ? 'WCAG 2.5.3 Label in Name: voice control says the words on the control, so the name must hold them (D-106)'
                    : 'the name holds the visible text but does not start with it; start the name with the words on the control (D-106, D-88)',
            });
    }
    for (const g of obs.gridOrphans ?? [])
        out.push({
            rule: 'grid-orphan',
            severity: 'review',
            selector: g.selector,
            value: `${g.items} items in ${g.columns} columns: the last row holds one`,
            expected: `a full last row (a count that ${g.columns} divides), a column count for this width that does, or a last item that spans the row`,
            note: "a lone item in a grid's last row reads as left over (D-97)",
        });
    for (const w of obs.words ?? [])
        out.push({
            rule: 'customer-words',
            severity: 'warning',
            selector: w.selector,
            value: `"${w.word}" in "${w.context}"`,
            expected: w.kind === 'people'
                ? 'Brugere (the people in an organisation; one of them is a bruger); the access levels stay ejer, administrator, medlem, læser'
                : 'Integration: en integration, Integrations, the Shopify integration; da integration, integrationer, Shopify-integrationen. A network failure: "Tjek, at du er online"; an AI client\'s address: "MCP-adresse"',
            note: w.kind === 'people'
                ? 'Danish "folk" as a label: the word is "Brugere" (D-107, brand/voice.md section 6)'
                : "Executor, connector and Danish forbindelse are internal words (D-95, brand/voice.md section 6); mark another product's own label data-third-party-words",
        });
    return out;
}
/**
 * The rich-app check (D-33): each known slot's radius, min-height and font-size against the family's
 * value, which css/shadcn.css sets. The generic rules accept any token (a 6px button, 14px input
 * text); this one knows which token each part takes.
 */
export function primitives(slots, t, width) {
    const out = [];
    const step = (name) => {
        const [ladder, key] = name.split('.');
        return { px: t.text[ladder][key], token: `--text-${ladder}-${key}` };
    };
    for (const o of slots) {
        const spec = RICH_SLOTS[o.slot];
        if (!spec)
            continue;
        const small = o.size !== null && SMALL_SIZES.includes(o.size);
        const note = `data-slot="${o.slot}"${o.size ? ` data-size="${o.size}"` : ''}: @forspring/ui/shadcn.css sets it; keep the copied component's classes off it (D-33)`;
        const add = (value, expected) => out.push({
            rule: 'primitive',
            severity: 'error',
            selector: o.selector,
            value,
            expected,
            note,
        });
        if (spec.radius) {
            const want = spec.radius === 'pill' ? null : t.radius[spec.radius];
            const bad = new Set();
            for (const corner of o.radii)
                for (const part of corner.split(' ')) {
                    const n = parseFloat(part);
                    if (part.endsWith('%') || (want === null ? n < 999 : !near(n, want)))
                        bad.add(part);
                }
            if (bad.size)
                add(`border-radius ${[...bad].join(' ')}`, want === null ? 'a pill (999px)' : `${want}px (--radius-${spec.radius})`);
        }
        if (spec.height) {
            let want;
            let token;
            if (spec.height === 'control') {
                ;
                [want, token] =
                    width < PHONE_WIDTH
                        ? [t.control.touch, '--control-touch, on a phone']
                        : small
                            ? [t.control['height-small'], '--control-height-small']
                            : [t.control.height, '--control-height'];
            }
            else {
                const n = spec.height.slice('space.'.length);
                [want, token] = [t.space[n], `--space-${n}`];
            }
            if (!near(o.minHeight, want, 0.5) || o.height < want - 0.5)
                add(`min-height ${px(o.minHeight)}, ${px(o.height)} tall`, `min-height ${want}px (${token})`);
        }
        const text = small && spec.small ? spec.small : spec.text;
        if (text) {
            const s = step(text);
            if (!near(o.fontSize, s.px))
                add(`font-size ${px(o.fontSize)}`, `${s.px}px (${s.token})`);
        }
    }
    return out;
}
export function layoutScale(rhythm, space = {}) {
    const steps = [...new Set(Object.values(rhythm))].sort((a, b) => a - b);
    const scale = [...new Set(Object.values(space))].sort((a, b) => a - b);
    // form-rhythm's thresholds are the tokens, never a copy of their values: a token change must not test old numbers (D-87).
    for (const name of ['stack', 'field'])
        if (typeof rhythm[name] !== 'number')
            throw new Error(`tokens/geometry.json has no rhythm.${name}: form-rhythm reads it (D-87)`);
    return {
        rhythm: steps,
        minGap: Math.max(8, steps[0] ?? 0),
        anchorGap: 8,
        fillStep: 0.02,
        borderStep: 0.04,
        space: scale,
        stack: rhythm.stack,
        field: rhythm.field,
    };
}
/** OKLab lightness of an sRGB colour (0 to 255 per channel), 0 to 1. */
export function oklabL([r, g, b]) {
    const [lr, lg, lb] = [lin(r), lin(g), lin(b)];
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s2 = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s2;
}
const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
const r1 = (n) => Math.round(n * 10) / 10;
/**
 * form-rhythm (D-87): a form's fields are one --rhythm-stack apart, the last field is one --rhythm-stack above the
 * submit row, a field's label is --rhythm-field from its own control (and nearer than the field above), and the
 * controls of several label+control rows share a left edge. ui spaces a class-less form and a .form or .stack; a form
 * with any other class (a product's own) takes none of it, and a button flush under a select, a label that reads as the
 * field above's, or inputs on two left edges is what comes out. Measured on the boxes, so a form spaced by gap,
 * margin or padding passes when the distances are right. Errors: it is the basic a form must meet.
 */
export function formFindings(forms, t) {
    const out = [];
    const seen = new Set();
    const note = "space fields with ui's form rhythm (D-41); a form with a class gets ui's form rhythm only as .form or .stack (D-87)";
    const add = (form, a, b, value, expected) => {
        const key = `${form.selector}|${a}|${b}|${expected}`;
        if (seen.has(key))
            return;
        seen.add(key);
        out.push({
            rule: 'form-rhythm',
            severity: 'error',
            selector: form.selector,
            value: `${value}: ${a} | ${b}`,
            expected,
            note,
        });
    };
    for (const form of forms) {
        const rows = [];
        for (const it of form.items) {
            const [top, bottom, left, right] = [
                it.box.y,
                it.box.y + it.box.h,
                it.box.x,
                it.box.x + it.box.w,
            ];
            const row = rows[rows.length - 1];
            if (row && overlap(row.top, row.bottom, top, bottom) >= 1) {
                row.items.push(it);
                [row.top, row.bottom, row.left, row.right] = [
                    Math.min(row.top, top),
                    Math.max(row.bottom, bottom),
                    Math.min(row.left, left),
                    Math.max(row.right, right),
                ];
            }
            else
                rows.push({ items: [it], top, bottom, left, right });
        }
        const first = (r) => r.items[0].selector;
        const last = (r) => r.items[r.items.length - 1].selector;
        // A label beside its control makes a table row, not a stacked field (D-87): (a) is for stacked fields.
        const beside = (it) => !!it.label &&
            !!it.control &&
            overlap(it.label.box.y, it.label.box.y + it.label.box.h, it.control.box.y, it.control.box.y + it.control.box.h) >= 1;
        const table = (r) => r.items.every(beside);
        // a) one stacked field (or row of fields) to the next.
        for (let i = 1; i < rows.length; i++) {
            const [p, c] = [rows[i - 1], rows[i]];
            // Only two fields with nothing visible between them: a heading or a note is not measured across (D-87).
            if (table(p) ||
                table(c) ||
                p.items.some((x) => x.breakAfter) ||
                overlap(p.left, p.right, c.left, c.right) < 1)
                continue;
            const gap = c.top - p.bottom;
            if (Math.abs(gap - t.stack) > 1)
                add(form, last(p), first(c), `${r1(gap)}px between fields`, `--rhythm-stack (${t.stack}px) between fields`);
        }
        // a2) rows of label-beside pairs with nothing between them: equal gaps, to the pixel.
        let runGap = null;
        for (let i = 1; i < rows.length; i++) {
            const [p, c] = [rows[i - 1], rows[i]];
            if (!table(p) ||
                !table(c) ||
                p.items.some((x) => x.breakAfter) ||
                overlap(p.left, p.right, c.left, c.right) < 1) {
                runGap = null;
                continue;
            }
            const gap = c.top - p.bottom;
            if (runGap === null)
                runGap = gap;
            else if (Math.abs(gap - runGap) > 1)
                add(form, last(p), first(c), `${r1(gap)}px between rows, ${r1(runGap)}px before`, 'equal gaps between the rows of one grid');
        }
        // b) the last field to the submit row, unless the button sits beside it.
        const tail = rows[rows.length - 1];
        const act = form.actions;
        if (tail &&
            act &&
            !form.breakBeforeActions &&
            act.box.y >= tail.bottom - 1 &&
            overlap(tail.left, tail.right, act.box.x, act.box.x + act.box.w) >= 1) {
            const gap = act.box.y - tail.bottom;
            if (Math.abs(gap - t.stack) > 1)
                add(form, last(tail), act.selector, `${r1(gap)}px from the last field to the actions`, `--rhythm-stack (${t.stack}px) above the actions`);
        }
        // c) a stacked label: --rhythm-field to its own control, and nearer than the field above.
        rows.forEach((row, ri) => {
            for (const it of row.items) {
                const { label, control } = it;
                if (!label || !control)
                    continue;
                const [lb, cb] = [label.box, control.box];
                if (lb.y + lb.h > cb.y + 1 || overlap(lb.x, lb.x + lb.w, cb.x, cb.x + cb.w) < 1)
                    continue;
                const own = cb.y - (lb.y + lb.h);
                const prev = ri > 0 ? lb.y - rows[ri - 1].bottom : Infinity;
                if (Math.abs(own - t.field) > 1)
                    add(form, label.selector, control.selector, `${r1(own)}px from its label to its control`, `--rhythm-field (${t.field}px)`);
                else if (own >= prev)
                    add(form, label.selector, control.selector, `${r1(own)}px to its own control, ${r1(prev)}px from the field above (the label reads as that field's)`, `a label nearer its own control than the field above`);
            }
        });
        // d) rows of several label+control pairs: the controls of one column share a left edge.
        for (let ri = 1; ri < rows.length; ri++) {
            const [p, c] = [rows[ri - 1], rows[ri]];
            if (p.items.length < 2 || p.items.length !== c.items.length)
                continue;
            p.items.forEach((pi, k) => {
                const ci = c.items[k];
                const [px, cx] = [pi.control?.box.x ?? pi.box.x, ci.control?.box.x ?? ci.box.x];
                if (Math.abs(px - cx) > 1)
                    add(form, pi.control?.selector ?? pi.selector, ci.control?.selector ?? ci.selector, `${r1(Math.abs(px - cx))}px apart at the left edge (column ${k + 1})`, 'one left edge for a column of controls across rows');
            });
        }
    }
    return out;
}
/**
 * The layout rules (D-41, D-42), written once here so the screens bench runs the same ones
 * (lead-bench's definitions, D-41). control-gap, stack-rhythm and surface-distinct are taste-class
 * warnings; control-text-centre, off-scale and clip are basics and errors (D-42). ui's own tests hold
 * the demo to none of either.
 */
export function layoutFindings(obs, t) {
    const out = [];
    const warn = (rule, selector, value, expected, note) => out.push({ rule, severity: 'warning', selector, value, expected, note });
    // control-gap: two controls whose boxes overlap by 1 px or more on one axis need minGap on the other.
    const skip = new Set(obs.composite.map(([i, j]) => `${i} ${j}`));
    for (let i = 0; i < obs.controls.length; i++)
        for (let j = i + 1; j < obs.controls.length; j++) {
            if (skip.has(`${i} ${j}`))
                continue;
            const [a, b] = [obs.controls[i].box, obs.controls[j].box];
            const ox = overlap(a.x, a.x + a.w, b.x, b.x + b.w);
            const oy = overlap(a.y, a.y + a.h, b.y, b.y + b.h);
            let gap = null;
            let axis = '';
            if (ox >= 1 && oy >= 1)
                [gap, axis] = [-Math.min(ox, oy), 'overlapping'];
            else if (ox >= 1)
                [gap, axis] = [-oy, 'one above the other'];
            else if (oy >= 1)
                [gap, axis] = [-ox, 'side by side'];
            if (gap === null || gap >= t.minGap - 0.01)
                continue;
            const names = `${obs.controls[i].selector} | ${obs.controls[j].selector}`;
            warn('control-gap', names, gap <= 0
                ? `${gap < 0 ? 'overlapping' : 'touching'} (${r1(gap)}px, ${axis})`
                : `${r1(gap)}px apart, ${axis}`, `at least ${t.minGap}px between two controls (--rhythm-actions)`, "space controls on the rhythm: put buttons in actions(), or let the container's rhythm part them (D-41)");
        }
    // control-text-centre (D-42): the label's ink, cap top to baseline, in the middle of the padding
    // box: as much room above it as below, to 1 px. Measured on the ink, not the line box, which a font
    // with more ascent than descent centres while its letters sit high. The ink's centre may sit up to
    // 0.75 px from the box's (above and below up to 1.5 px apart): two platforms rasterise the same font
    // half a pixel apart, so ui's own bar summary measured 11.1 above and 10 below on macOS Chromium and
    // passed on Linux (D-81). A label a whole pixel off (2 px apart) still fails.
    for (const c of obs.texts) {
        const off = (c.inkTop + c.inkBottom) / 2 - (c.boxTop + c.boxBottom) / 2;
        if (Math.abs(off) <= 0.75)
            continue;
        const [above, below] = [c.inkTop - c.boxTop, c.boxBottom - c.inkBottom];
        out.push({
            rule: 'control-text-centre',
            severity: 'error',
            selector: c.selector,
            value: `${r1(above)}px above the label, ${r1(below)}px below${c.lines > 1 ? ` (${c.lines} lines)` : ''}`,
            expected: "the label's ink (cap top to baseline) in the middle of the control: above and below within 1.5px (a whole pixel off fails)",
            note: "size the control from --control-height with ui's font faces (fonts.css or fontFaces()), whose metrics centre the cap band; never nudge with padding alone (D-14, D-42)",
        });
    }
    // stack-rhythm: the gaps between a stack's children equal (within 1 px), or each a rhythm token.
    for (const st of obs.stacks) {
        const gaps = [];
        for (let i = 1; i < st.children.length; i++) {
            const [p, c] = [st.children[i - 1], st.children[i]];
            // Deliberately apart (an auto margin), or on another line of a wrapped row: not a rhythm gap.
            if (p.autoAfter || c.autoBefore)
                continue;
            const cross = st.axis === 'block'
                ? overlap(p.box.x, p.box.x + p.box.w, c.box.x, c.box.x + c.box.w)
                : overlap(p.box.y, p.box.y + p.box.h, c.box.y, c.box.y + c.box.h);
            if (cross < 1)
                continue;
            const gap = st.axis === 'block' ? c.box.y - (p.box.y + p.box.h) : c.box.x - (p.box.x + p.box.w);
            // Side by side in a block flow (two buttons on one line) is not a step down the stack.
            if (st.axis === 'block' &&
                c.box.y < p.box.y + p.box.h - 1 &&
                overlap(p.box.y, p.box.y + p.box.h, c.box.y, c.box.y + c.box.h) >= 1)
                continue;
            gaps.push({ gap, a: p.selector, b: c.selector });
        }
        if (gaps.length < 2)
            continue;
        const vals = gaps.map((g) => g.gap);
        if (Math.max(...vals) - Math.min(...vals) <= 1)
            continue;
        const onRhythm = (g) => t.rhythm.some((r) => Math.abs(r - g) <= 1);
        for (const g of gaps.filter((x) => !onRhythm(x.gap)))
            warn('stack-rhythm', st.selector, `${r1(g.gap)}px between ${g.a} and ${g.b}`, `equal gaps, or each a rhythm token (${t.rhythm.join(', ')} px)`, "space a stack's children with --rhythm-* (D-41)");
    }
    out.push(...formFindings(obs.forms ?? [], t));
    // off-scale (D-42): the room between two siblings, edge to edge along the stack, is a step of the
    // space scale (within 1 px) or none. Not where a grid's tracks or shared-out free space set it,
    // nor across an auto margin or a wrap.
    for (const st of obs.stacks) {
        if (st.laidOut)
            continue;
        for (let i = 1; i < st.children.length; i++) {
            const [p, c] = [st.children[i - 1], st.children[i]];
            if (p.autoAfter || c.autoBefore)
                continue;
            const cross = st.axis === 'block'
                ? overlap(p.box.x, p.box.x + p.box.w, c.box.x, c.box.x + c.box.w)
                : overlap(p.box.y, p.box.y + p.box.h, c.box.y, c.box.y + c.box.h);
            if (cross < 1)
                continue;
            if (st.axis === 'block' &&
                c.box.y < p.box.y + p.box.h - 1 &&
                overlap(p.box.y, p.box.y + p.box.h, c.box.y, c.box.y + c.box.h) >= 1)
                continue;
            const gap = st.axis === 'block' ? c.box.y - (p.box.y + p.box.h) : c.box.x - (p.box.x + p.box.w);
            if (gap <= 1 || t.space.some((v) => Math.abs(v - gap) <= 1))
                continue;
            out.push({
                rule: 'off-scale',
                severity: 'error',
                selector: st.selector,
                value: `${r1(gap)}px between ${p.selector} and ${c.selector}`,
                expected: `a step of the space scale (${t.space.join(', ')} px), within 1px, or none`,
                note: 'space siblings with gap or margin on --space-* or --rhythm-*; a gap no token makes reads as a mistake (D-42)',
            });
        }
    }
    // clip (D-42): text cut by its box with no ellipsis or clamp, text out of the box it is written in,
    // and anything past the window's sides.
    for (const c of obs.clips) {
        const what = c.kind === 'viewport'
            ? `${c.by}px past the window's ${c.sides.join(' and ')}`
            : c.kind === 'scroll'
                ? `${c.by}px more below, and nothing shows it`
                : `"${c.text}" ${c.kind === 'cut' ? 'cut' : 'out of its box'} by ${c.by}px at the ${c.sides.join(', ')}`;
        const fix = {
            cut: 'let it wrap, or say the cut is meant: text-overflow: ellipsis across, a line clamp down, or a scroller',
            spill: 'let the box grow with its words (min-height, not height; no fixed width on a label), or wrap them',
            viewport: 'keep the page inside the window at every width: let it wrap, or give the wide part a scroller of its own',
            scroll: 'let the box grow to its content, or show there is more: a shadow that scrolls with it (background-attachment: local, as .table-wrap); a scrollbar is no cue, an overlay one is not drawn until the reader scrolls',
        }[c.kind];
        const expected = {
            cut: 'every word inside the box it is written in',
            spill: 'every word inside the box it is written in',
            viewport: "nothing past the window's sides",
            scroll: 'a scroller with more below shows it',
        }[c.kind];
        out.push({
            rule: 'clip',
            severity: 'error',
            selector: c.selector,
            value: what,
            expected,
            note: `${fix} (D-42)`,
        });
    }
    for (const r of obs.regions) {
        const behind = oklabL(r.behind);
        const fill = r.fill ? Math.abs(oklabL(r.fill) - behind) : 0;
        const border = r.border ? Math.abs(oklabL(r.border) - behind) : 0;
        if (fill >= t.fillStep - 1e-4 || border >= t.borderStep - 1e-4)
            continue;
        const what = `${r.fill ? `fill ${fill.toFixed(3)} L` : 'no fill'}, ${r.border ? `border ${border.toFixed(3)} L` : 'no four-sided border'} from the surface behind (${toHex(r.behind)})`;
        warn('surface-distinct', r.selector, what, `a fill at least ${t.fillStep} L, or a border on all four sides at least ${t.borderStep} L, from the surface behind`, 'a pane reads as a pane: the card surface on the page, or a border (D-41)');
    }
    return out;
}
/**
 * popover-anchor: an open popover within anchorGap of its trigger, across its inline span, inside the
 * window. Past the window's bottom is how a menu that should have flipped up shows: lead-bench's rule
 * is that with no room below it opens upward, so inside the window is the whole of that check. An open
 * popover with no trigger to measure against is a finding of its own, never skipped.
 */
export function popoverFindings(list, t) {
    const out = [];
    const edge = (b) => ({ l: b.x, r: b.x + b.w, t: b.y, b: b.y + b.h });
    for (const p of list)
        out.push(...rowInsetFindings(p));
    for (const p of list) {
        if (!p.triggerBox || !p.trigger) {
            out.push({
                rule: 'popover-anchor',
                severity: 'warning',
                selector: p.selector,
                value: 'no trigger found',
                expected: 'a trigger that names it (popovertarget, aria-controls, a summary) or an anchor',
                note: 'open a popover from the button it belongs to, so it can be anchored to it (D-41)',
            });
            continue;
        }
        const [o, g] = [edge(p.box), edge(p.triggerBox)];
        const problems = [];
        const below = o.t >= g.t;
        const dist = below ? o.t - g.b : g.t - o.b;
        if (dist > t.anchorGap + 0.5)
            problems.push(`${r1(dist)}px ${below ? 'below' : 'above'} its trigger`);
        if (overlap(o.l, o.r, g.l, g.r) < 1)
            problems.push("outside its trigger's inline span");
        const outside = [
            o.l < -0.5 && 'start',
            o.r > p.viewport.w + 0.5 && 'end',
            o.t < -0.5 && 'top',
            o.b > p.viewport.h + 0.5 && 'bottom',
        ].filter(Boolean);
        if (outside.length)
            problems.push(`past the window's ${outside.join(', ')}`);
        if (problems.length)
            out.push({
                rule: 'popover-anchor',
                severity: 'warning',
                selector: `${p.selector} (trigger ${p.trigger})`,
                value: problems.join('; '),
                expected: `within ${t.anchorGap}px of its trigger, across its inline span, inside the window`,
                note: "anchor a menu to its trigger: ui's details menus and tooltips do (D-41)",
            });
    }
    return out;
}
export const BUTTON_SHAPES = {
    desktop: [
        {
            name: 'default',
            height: 'control',
            padY: 'space3',
            padX: 'space5',
            radius: 'radius',
            font: 'body',
            weight: '600',
            border: 1,
        },
        {
            name: 'small',
            height: 'controlSmall',
            padY: 'space1',
            padX: 'space3',
            radius: 'radius',
            font: 'small',
            weight: '600',
            border: 1,
        },
        { name: 'icon-small', height: 'controlSmall', padX: 'square', radius: 'radius', border: 1 },
        { name: 'tag-x', height: 'space6', padX: 'square', radius: 'round', border: 0 },
    ],
    phone: [
        {
            name: 'default',
            height: 'control',
            padY: 'space3',
            padX: 'space5',
            radius: 'radius',
            font: 'body',
            weight: '600',
            border: 1,
        },
        // D-138: a small button keeps its drawn box on a phone and takes the touch floor through its hit area (hit-area)
        {
            name: 'small',
            height: 'controlSmall',
            padY: 'space1',
            padX: 'space3',
            radius: 'radius',
            font: 'small',
            weight: '600',
            border: 1,
        },
        { name: 'icon-small', height: 'controlSmall', padX: 'square', radius: 'radius', border: 1 },
        // the help button in a one-row bar is a bar control: its icon alone, a touch-floor square (D-136)
        { name: 'icon-touch', height: 'touch', padX: 'square', radius: 'radius', border: 1 },
        { name: 'tag-x', height: 'touch', padX: 'square', radius: 'round', border: 0 },
    ],
};
/** What keeps a button from a shape, in words ([] when it is that shape). */
export function shapeMisses(b, s, t) {
    const off = (a, e) => Math.abs(a - e) > 0.5;
    const miss = [];
    const h = t[s.height];
    // A label that wraps makes the button taller than its size; it is not shorter.
    if (b.lines > 1 ? b.height < h - 0.5 : off(b.height, h))
        miss.push(`height ${b.height}px (${h})`);
    if (s.padX === 'square') {
        if (off(b.width, b.height))
            miss.push(`${b.width}x${b.height}px, not square`);
    }
    else if (s.padX !== undefined && off(b.padX, t[s.padX]))
        miss.push(`padding x ${b.padX}px (${t[s.padX]})`);
    if (s.padY !== undefined && off(b.padY, t[s.padY]))
        miss.push(`padding y ${b.padY}px (${t[s.padY]})`);
    if (s.radius === 'round'
        ? b.radius < Math.min(b.width, b.height) / 2 - 0.5
        : off(b.radius, t[s.radius]))
        miss.push(`radius ${b.radius}px (${s.radius === 'round' ? 'round' : t[s.radius]})`);
    if (s.font !== undefined && off(b.font, t[s.font]))
        miss.push(`type ${b.font}px (${t[s.font]})`);
    if (s.weight !== undefined && b.weight !== s.weight)
        miss.push(`weight ${b.weight} (${s.weight})`);
    if (off(b.border, s.border))
        miss.push(`border ${b.border}px (${s.border})`);
    return miss;
}
/** The field sizes from the tokens; a token that is missing throws, naming it, so a token change cannot test old numbers. */
export function fieldScale(t) {
    const need = (v, name) => {
        if (typeof v !== 'number')
            throw new Error(`tokens/geometry.json has no ${name}: field-shape reads it`);
        return v;
    };
    return {
        control: need(t.control['height'], 'control.height'),
        small: need(t.control['height-small'], 'control.height-small'),
        touch: need(t.control['touch'], 'control.touch'),
        // one control radius for fields and buttons (D-155; radius.input is its deprecated alias)
        radius: need(t.radius['control'], 'radius.control'),
        // The 1px hairline is a literal in components.css (not a token), like button-shape's.
        border: 1,
        padX: need(t.space['3'], 'space.3'),
        body: need(t.text.content['body'], 'text.content.body'),
        smallText: need(t.text.content['small'], 'text.content.small'),
        // components.css: textarea min-height is twice --space-16.
        textarea: need(t.space['16'], 'space.16') * 2,
    };
}
/**
 * field-border (D-265, WCAG 1.4.11): a field's edge, its border or, with no border, its fill, is at least 3:1 against what
 * it sits on. The edge is the only thing that says "type here"; the kit's own field is 3.6:1 on the card and 3.2:1 on the
 * page in light (role input, line-input). A disabled field is exempt, as disabled text is.
 */
export const FIELD_EDGE_MIN = 3;
export function fieldBorders(list) {
    const out = [];
    for (const f of list) {
        if (!f.edge || !f.ground)
            continue;
        const r = ratio(f.edge, f.ground);
        if (r < FIELD_EDGE_MIN)
            out.push({
                rule: 'field-border',
                severity: 'error',
                selector: f.selector,
                value: `${r.toFixed(2)}:1 (${f.from === 'border' ? 'border' : 'fill'} ${toHex(f.edge)} on ${toHex(f.ground)})`,
                expected: `at least ${FIELD_EDGE_MIN}:1`,
                note: "a field's edge is a UI component boundary, WCAG 2.2 1.4.11; use ui's field (border var(--input))",
            });
    }
    return out;
}
export function fieldShapes(list, t, phone) {
    const off = (a, e) => Math.abs(a - e) > 0.5;
    const out = [];
    const note = "use ui's field (field(), .field, or the shadcn slot), not a hand-built one";
    for (const f of list) {
        const add = (property, measured, expected) => out.push({
            rule: 'field-shape',
            severity: 'warning',
            selector: f.selector,
            value: `${property} ${measured}`,
            expected,
            note,
        });
        if (f.kind === 'textarea') {
            if (f.height < t.textarea - 0.5)
                add('min-height', `${f.height}px`, `at least ${t.textarea}px (twice --space-16)`);
        }
        else if (f.list) {
            if (f.height < t.control - 0.5)
                add('height', `${f.height}px`, `at least ${t.control}px (--control-height)`);
        }
        else {
            const heights = phone ? [t.touch, t.control] : [t.control, t.small];
            if (!heights.some((h) => !off(f.height, h)))
                add('height', `${f.height}px`, `${[...new Set(heights)].join(' or ')}px (--control-height${phone ? '/--control-touch' : ', --control-height-small'})`);
        }
        if (off(f.radius, t.radius))
            add('radius', `${f.radius}px`, `${t.radius}px (--radius-control)`);
        if (off(f.border, t.border))
            add('border', `${f.border}px`, `${t.border}px`);
        if (off(f.font, t.body) && off(f.font, t.smallText))
            add('font-size', `${f.font}px`, `${t.body}px (--text-content-body) or ${t.smallText}px (--text-content-small)`);
        if (off(f.padX, t.padX))
            add('padding-inline-start', `${f.padX}px`, `${t.padX}px (--space-3)`);
    }
    return out;
}
export function buttonShapes(list, t, phone) {
    const shapes = phone ? BUTTON_SHAPES.phone : BUTTON_SHAPES.desktop;
    const out = [];
    for (const b of list) {
        const tries = shapes
            .map((s) => ({ s, miss: shapeMisses(b, s, t) }))
            .sort((a, c) => a.miss.length - c.miss.length);
        if (tries[0].miss.length === 0)
            continue;
        const near = tries[0];
        out.push({
            rule: 'button-shape',
            severity: 'warning',
            selector: b.selector,
            value: `nearest the ${near.s.name} size: ${near.miss.join(', ')}`,
            expected: `one of the button inventory's sizes (${shapes.map((s) => s.name).join(', ')}) in the page's tokens`,
            note: "draw buttons with ui's button() or its classes (.small, .icon-only); never a size of your own (ui.appspring.app/buttons, D-69, D-78)",
        });
    }
    return out;
}
/**
 * menu-row-inset (D-76): in an open menu, every row and control that spans it (half its inner width or
 * more) sits on one inline inset, start and end, within 1px: the rows' hover and chosen surfaces, a
 * toggle, a sign-out button. The inset most of them share is the menu's; a row off it is the finding.
 * From the 0.51.0 red-line triage (D-74): the user menu's sign-out sat 4px further in than the rows above
 * it, and no rule saw it. Menus only (a positioned panel: a details menu or an open popover): a content
 * disclosure's links and fields are inline in prose and hold no such line.
 */
export function rowInsetFindings(p) {
    if (p.rows.length < 2)
        return [];
    const usual = (side) => {
        const counts = new Map();
        for (const r of p.rows)
            counts.set(Math.round(r[side]), (counts.get(Math.round(r[side])) ?? 0) + 1);
        // The inset most rows share; on a tie, the smaller (the panel's own padding, before any extra).
        return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    };
    const [start, end] = [usual('start'), usual('end')];
    return p.rows
        .filter((r) => Math.abs(r.start - start) > 1 || Math.abs(r.end - end) > 1)
        .map((r) => ({
        rule: 'menu-row-inset',
        severity: 'error',
        selector: `${r.selector} (in ${p.selector})`,
        value: `inset ${r1(r.start)}px at the start and ${r1(r.end)}px at the end; the menu's other rows ${start}px and ${end}px`,
        expected: "every row and control across a menu on the menu's one inset, start and end, within 1px",
        note: "a menu's rows, toggles and buttons share its inner edge: take the panel's padding, add none of your own (D-74, D-76)",
    }));
}
/**
 * Opens every menu and popover trigger on the page in turn, measures it open, and closes it (D-41).
 * Exported for a probe of its own (the screens bench): call it on a loaded page.
 */
export async function probePopovers(page, t) {
    const t0 = popoverFindings(await page.evaluate(collectPopovers), t);
    const count = await page.evaluate(() => {
        // Summaries, popover buttons, and script-driven menu buttons (aria-haspopup with aria-controls).
        const triggers = [
            ...document.querySelectorAll("details:not([open]) > summary, [popovertarget], [aria-controls][aria-haspopup]:not([aria-haspopup='false'])"),
        ].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 1);
        triggers.forEach((e, i) => e.setAttribute('data-ui-audit-trigger', String(i)));
        return triggers.length;
    });
    // What is open at rest is measured first: a popover a script opened, with or without a trigger.
    const out = [...t0];
    for (let i = 0; i < count; i++) {
        const opened = await page.evaluate(async (i) => {
            const e = document.querySelector(`[data-ui-audit-trigger="${i}"]`);
            if (!e)
                return false;
            e.scrollIntoView({ block: 'center', inline: 'nearest' });
            if (e.tagName === 'SUMMARY')
                e.parentElement.open = true;
            // Already open (a script opened it at rest): measured above, and a press would close it.
            else if (e.popoverTargetElement?.matches(':popover-open') ||
                document.getElementById(e.getAttribute('aria-controls') ?? '')?.matches(':popover-open'))
                return false;
            // A popover opened by its button takes the button as its implicit anchor, as a press does; a
            // script-driven menu button runs its own script.
            else
                e.click();
            await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
            return true;
        }, i);
        if (!opened)
            continue;
        out.push(...popoverFindings(await page.evaluate(collectPopovers), t));
        // Close as a person would (Escape), then make sure: a details element and a native popover by the DOM.
        await page.keyboard.press('Escape');
        await page.evaluate((i) => {
            const e = document.querySelector(`[data-ui-audit-trigger="${i}"]`);
            if (e?.tagName === 'SUMMARY')
                e.parentElement.open = false;
            else if (e) {
                const target = document.getElementById(e.getAttribute('popovertarget') ?? e.getAttribute('aria-controls') ?? '');
                if (target?.matches(':popover-open'))
                    target.hidePopover();
            }
        }, i);
    }
    await page.evaluate(() => document
        .querySelectorAll('[data-ui-audit-trigger]')
        .forEach((e) => e.removeAttribute('data-ui-audit-trigger')));
    return out;
}
/** One finding per distinct (rule, selector, value), with a count, errors first. */
export function dedupe(list) {
    const seen = new Map();
    for (const f of list) {
        const key = JSON.stringify([f.rule, f.severity, f.selector, f.value, f.expected, f.note]);
        const had = seen.get(key);
        if (had)
            had.count = (had.count ?? 1) + 1;
        else
            seen.set(key, { ...f });
    }
    const order = { error: 0, warning: 1, review: 2 };
    return [...seen.values()].sort((a, b) => order[a.severity] - order[b.severity]);
}
/**
 * --format text: one line per page, one per finding (a waived one says so, with its reason), the waivers applied and the
 * stale ones, the headline (D-157), then ok or failed.
 */
export function formatText(result) {
    const lines = [];
    for (const p of result.pages) {
        const errors = p.findings.filter((f) => f.severity === 'error' && !f.waived).length;
        lines.push(`${p.url}  ${p.width}px ${p.theme}  ${errors ? `${errors} error${errors === 1 ? '' : 's'}` : 'ok'}`);
        for (const f of p.findings)
            lines.push(`  ${(f.waived ? 'waived' : f.severity).padEnd(7)} ${f.rule.padEnd(14)} ${f.selector}  ${f.value}  (expected ${f.expected})${f.count ? ` x${f.count}` : ''}${f.note ? `  ${f.note}` : ''}${f.waived ? `  [was ${f.severity}; waived: ${f.waived.reason} (owner ${f.waived.owner}, tick ${f.waived.tick})]` : ''}`);
    }
    lines.push(...waiverLines(result));
    lines.push(result.headline);
    lines.push(result.ok ? 'ok: no errors' : 'failed: see the errors above');
    return lines.join('\n');
}
// --- Running pages ---------------------------------------------------------------------------------
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
function axeSource() {
    return readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
}
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
/** A page is settled when no request is open and neither the network nor the DOM has changed for this long (D-16). */
export const SETTLE_QUIET = 300;
/** The most the audit waits for a page to settle after load before measuring it anyway. */
export const SETTLE_MAX = 10_000;
/** How long --wait-for waits by default. */
export const WAIT_TIMEOUT = 30_000;
/**
 * Waits for the page to go quiet: a single-page app draws after load, from lazy chunks and API
 * calls, so the load event alone measures an empty shell. A static page is quiet at once and costs
 * SETTLE_QUIET. Returns whether the page went quiet (false when it was still busy at SETTLE_MAX: a poll, an animation) and how long it waited.
 */
async function settled(page, open, lastNet) {
    // The observer only notes the time of the last change; it is the audit's, set after load.
    await page.evaluate(() => {
        const w = window;
        w.__forspringAuditQuiet = performance.now();
        new MutationObserver(() => (w.__forspringAuditQuiet = performance.now())).observe(document, {
            subtree: true,
            childList: true,
            attributes: true,
            characterData: true,
        });
    });
    const start = Date.now();
    for (;;) {
        const domQuiet = await page.evaluate(() => performance.now() -
            window.__forspringAuditQuiet);
        if (open.size === 0 && Date.now() - lastNet() >= SETTLE_QUIET && domQuiet >= SETTLE_QUIET)
            return { quiet: true, ms: Date.now() - start };
        if (Date.now() - start >= SETTLE_MAX)
            return { quiet: false, ms: Date.now() - start };
        await page.waitForTimeout(50);
    }
}
/**
 * The alignment findings of one page (D-66, D-74): measure.js and the symbol rule with every closed
 * menu closed (their items left out), then once more for each closed menu with only it open (only
 * its items kept). `crop` draws each pass's red-lines while that pass's menu is open.
 */
async function measureAlignment(page, measure, crop) {
    const pass = async (only) => {
        await page.evaluate(measureWithin, only ?? null);
        let aligned;
        try {
            aligned = [
                ...alignmentFindings((await page.evaluate(measure)).findings),
                ...symbolFindings(await page.evaluate(collectSymbols, only ?? null)),
            ];
        }
        finally {
            await page.evaluate(measureWithin, null);
        }
        const ink = aligned.filter((f) => f.rule === 'alignment-ink-centre');
        const keep = await page.evaluate(inkBoxes, ink.map((f) => f.box));
        aligned = aligned.filter((f) => f.rule !== 'alignment-ink-centre' || keep[ink.indexOf(f)]);
        const where = await page.evaluate(boxesInDetails, { boxes: aligned.map((f) => f.box), only });
        aligned = aligned.filter((_, k) => (only === undefined ? where[k] === -1 : where[k] === only));
        // A shared baseline is held between plain texts only (D-66). When none of two sizes is left outside controls, the
        // row was a wordmark beside controls' labels, each centred in its own box: Peter kept the bar's wordmark centred
        // (2026-11-30), so that is not a finding at all, not even for review. D-126: the same holds for review findings (ui's
        // list() rows: a name over its meta line beside the action, and an action wrapped onto a flex line of its own); the
        // re-measure only drops or lowers a finding, never raises one.
        const dropped = new Set();
        for (const f of aligned)
            if (f.rule === 'alignment-shared-baseline') {
                const spread = await page.evaluate(plainBaselineSpread, f.box);
                if (spread === null)
                    dropped.add(f);
                else if (spread < 2 && f.severity === 'error')
                    Object.assign(f, {
                        severity: 'review',
                        note: `${f.note}; text in a control or on a surface, which centres in its own box (D-66)`,
                    });
            }
        aligned = aligned.filter((f) => !dropped.has(f));
        if (crop && aligned.length)
            await crop(aligned);
        return aligned;
    };
    // The labels only a screen reader reads stay hidden for every pass; hidden, they move nothing and show nothing.
    await page.evaluate(hideUnseen);
    try {
        const out = await pass();
        for (const i of await page.evaluate(closedDetails)) {
            await page.evaluate(setDetails, { i, open: true });
            try {
                out.push(...(await pass(i)));
            }
            finally {
                await page.evaluate(setDetails, { i, open: false });
            }
        }
        return out;
    }
    finally {
        await page.evaluate(showUnseen);
    }
}
/** With a session, the least time between two page loads (D-79). */
const SESSION_PACE_MS = 500;
let lastGoto = 0;
/**
 * The last path segment of a link that names an action: never opened by --crawl, whatever it is called on the page (D-87).
 * The list is the owner-audit guard's (coordinator/bin/test-owner-audit), copied; test/audit-crawl.test.ts pins it.
 */
export const ACTION_SEGMENT = /sign-?out|logout|log-?ud|delete|slet|remove|fjern|approve|godkend|promote|reset|rewind|revoke|invite|accept|decline|export|download/i;
/** --crawl visits this many pages at once by default (a crawl is a heavy job), and at most CRAWL_PARALLEL_MAX. */
export const CRAWL_PARALLEL = 2;
export const CRAWL_PARALLEL_MAX = 4;
/** --crawl stops at this many pages in all (the given ones included). */
export const CRAWL_CAP = 50;
/**
 * The pages --crawl opens from the links found on `from`: same host, http(s), no fragment, not the page itself, never a
 * link whose last path segment names an action or that carries an `action` parameter. GET only: they are only ever
 * navigated to. In the order the links stand, each once.
 */
export function crawlTargets(links, from) {
    const self = new URL(from);
    const out = [];
    const seen = new Set([`${self.origin}${self.pathname}${self.search}`]);
    for (const href of links) {
        let u;
        try {
            u = new URL(href, self);
        }
        catch {
            continue;
        }
        if (!/^https?:$/.test(u.protocol) || u.host !== self.host)
            continue;
        const segments = u.pathname.split('/').filter(Boolean);
        if (ACTION_SEGMENT.test(segments[segments.length - 1] ?? ''))
            continue;
        if ([...u.searchParams.keys()].some((k) => k.toLowerCase() === 'action'))
            continue;
        u.hash = '';
        const key = `${u.origin}${u.pathname}${u.search}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push(u.href);
    }
    return out;
}
/** `head-unique` findings: across the pages of one run, no two share a meta description or a share image. */
function headUnique(pages, read) {
    const seenCanonical = new Set();
    const distinct = [];
    // Queue order (pages), not the order the parallel crawl finished in, so the page that carries the error is the same on every run.
    for (const p of pages) {
        const h = read.get(p);
        if (!h)
            continue;
        if (p.findings.some((f) => f.rule === 'page-load' && f.severity === 'error'))
            continue;
        if (h.canonical) {
            if (seenCanonical.has(h.canonical))
                continue;
            seenCanonical.add(h.canonical);
        }
        distinct.push([p, h]);
    }
    if (distinct.length < 2)
        return;
    const path = (u) => {
        try {
            return new URL(u).pathname;
        }
        catch {
            return u;
        }
    };
    // Language versions of one page list each other in link[rel=alternate][hreflang]; they may share one share image (the
    // description is text and differs by language, so it is still compared).
    const norm = (u) => {
        try {
            const x = new URL(u);
            return `${x.origin}${x.pathname.replace(/\/$/, '')}`;
        }
        catch {
            return u;
        }
    };
    const heads = new Map(distinct);
    const sameWork = (a, b) => !!heads.get(a)?.alternates.some((u) => norm(u) === norm(b.url)) ||
        !!heads.get(b)?.alternates.some((u) => norm(u) === norm(a.url));
    const cut = (v) => (v.length > 60 ? `${v.slice(0, 60)}...` : v);
    for (const kind of ['description', 'ogImage']) {
        const seenOf = new Map();
        for (const [p, h] of distinct) {
            const v = h[kind];
            if (!v)
                continue;
            const earlier = seenOf.get(v) ?? [];
            seenOf.set(v, [...earlier, p]);
            const f = kind === 'ogImage' ? earlier.find((e) => !sameWork(e, p)) : earlier[0];
            if (!f)
                continue;
            p.findings.push({
                rule: 'head-unique',
                severity: 'error',
                selector: kind === 'description' ? 'meta[name="description"]' : 'meta[property="og:image"]',
                value: `${kind === 'description' ? 'description' : 'share image'} is the same as on ${path(f.url)}: "${cut(v)}"`,
                expected: kind === 'description'
                    ? 'each page its own description, 160 characters or fewer'
                    : 'each page its own 1200 x 630 share image',
                note: 'a search result and a shared link show this text; two pages with one text read as one page (brand/README.md section 10)',
            });
        }
    }
}
/** The measures only `--profile site` runs, in the page and each frame (D-164 on). SITE_PROFILE_RULES in policy.ts names the same rules, in the same order. */
export const SITE_MEASURES = [
    iconTileStack,
    kickerAboveHeading,
    sectionRhythm,
    sectionGrounds,
    oneDarkSurface,
    headingColour,
    assetFormat,
    oneCta,
    contentWidth,
];
/** The site-profile measures that run only with `--marketing` too (D-209). */
export const SITE_MARKETING_MEASURES = [marketingMotion, canvasMotion, reducedMotion];
async function auditPage(browser, url, width, theme, sc, opts, axe, measure, redlines, pageShots = [], links, head) {
    const origin = new URL(url).origin;
    // The page's own origin and the ones the run allows (its API on another port): requests to these
    // go through, and are not third-party (D-16).
    const own = new Set([origin, ...(opts.allowOrigins ?? []).map((o) => new URL(o).origin)]);
    // bypassCSP lets the audit inject axe into a page whose strict CSP (as it should be) forbids it.
    const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: theme,
        bypassCSP: true,
        serviceWorkers: 'block',
        deviceScaleFactor: opts.redlines ? 2 : 1,
    });
    const found = [];
    let settleMs;
    // url -> resource type, and whether Chromium fetched it (a redirect hop) or the audit answered it.
    const offOrigin = new Map();
    const scripts = [];
    // Where the page went if a script took it elsewhere after load (D-78).
    let navigatedTo = null;
    let current = null;
    try {
        // Off-origin requests are recorded and answered empty, never fetched: the run stays offline
        // and the same in CI as on a laptop, and the finding does not depend on the third party.
        await context.route('**/*', (route) => {
            const req = route.request();
            const u = new URL(req.url());
            if (/^https?:$/.test(u.protocol) && !own.has(u.origin)) {
                offOrigin.set(req.url(), { type: req.resourceType(), fetched: false });
                return route.fulfill({ status: 204, body: '' });
            }
            return route.continue();
        });
        if (opts.cookie) {
            // Over https the session goes into the browser's own jar, one host-only, HttpOnly, Secure cookie per pair for each
            // audited and allowed origin (D-79): a page's script cannot read it, and the cookies the product sets or rotates
            // as it answers (a language, a refreshed session) are kept, as a person's browser keeps them. A fixed header
            // overrode them, so a product that rotated its session saw every later request signed out, and each one started
            // a new sign-in (SiteSpring's limit stopped the live pass, 27 Nov). Over local http, where Secure and __Host-
            // cookies cannot be set, it stays a header (route.continue cannot set Cookie; Chromium drops it). Either way it
            // reaches the audited origin and the allowed ones only: every other HTTP request is answered above without
            // leaving the browser, and a WebSocket to anywhere else is closed unopened (D-10, D-16).
            const pairs = opts.cookie
                .split(';')
                .map((p) => p.trim())
                .filter(Boolean)
                .map((p) => [p.slice(0, p.indexOf('=')).trim(), p.slice(p.indexOf('=') + 1).trim()])
                .filter(([n]) => n !== '');
            if ([...own].every((o) => o.startsWith('https:')))
                await context.addCookies([...own].flatMap((o) => pairs.map(([name, value]) => ({
                    name,
                    value,
                    url: `${o}/`,
                    httpOnly: true,
                    secure: true,
                    sameSite: 'Lax',
                }))));
            else
                await context.setExtraHTTPHeaders({ cookie: opts.cookie });
            const hosts = new Set([...own].map((o) => new URL(o).host));
            await context.routeWebSocket((u) => !hosts.has(u.host), (ws) => ws.close());
        }
        const page = await context.newPage();
        // marketing-motion (D-209): record each CSS animation as it starts, so a short one without fill-mode forwards (gone from
        // document.getAnimations() by the time the rule reads) is still seen
        if (opts.profile === 'site' && opts.marketing)
            await page.addInitScript(() => {
                const w = window;
                w.__fsAnimations = [];
                document.addEventListener('animationstart', (e) => {
                    const t = e.target;
                    if (!t || !t.getAnimations)
                        return;
                    for (const a of t.getAnimations()) {
                        if (a.animationName !== e.animationName)
                            continue;
                        const fx = a.effect;
                        if (!fx)
                            continue;
                        const d = fx.getTiming().duration;
                        w.__fsAnimations.push({
                            el: t,
                            name: a.animationName,
                            duration: typeof d === 'number' ? d : 0,
                            iterations: fx.getTiming().iterations,
                            easings: fx
                                .getKeyframes()
                                .slice(0, -1)
                                .map((k) => String(k.easing)),
                        });
                    }
                }, true);
            });
        // canvas-motion (D-210): record the context ids each canvas is asked for and every width/height write, before the page's own
        // scripts run (in every frame; the measure reads window.__fsMotion)
        if (opts.profile === 'site' && opts.marketing)
            await page.addInitScript(() => {
                const rec = {
                    ctx: [],
                    writes: [],
                };
                window.__fsMotion = rec;
                const proto = HTMLCanvasElement.prototype;
                const get = proto.getContext;
                proto.getContext = function (id, ...rest) {
                    rec.ctx.push({ el: this, id: String(id) });
                    return get.call(this, id, ...rest);
                };
                for (const k of ['width', 'height']) {
                    const d = Object.getOwnPropertyDescriptor(proto, k);
                    if (!d?.set)
                        continue;
                    const set = d.set;
                    Object.defineProperty(proto, k, {
                        ...d,
                        set(v) {
                            rec.writes.push({ el: this, t: performance.now() });
                            set.call(this, v);
                        },
                    });
                }
            });
        // Open requests and the time of the last network event, for settled().
        const open = new Set();
        let lastNet = Date.now();
        page.on('request', (req) => (open.add(req), (lastNet = Date.now())));
        const done = (req) => (open.delete(req), (lastNet = Date.now()));
        page.on('requestfinished', done);
        page.on('requestfailed', done);
        // Playwright routes only the first URL of a redirect chain, so a same-origin URL that redirects
        // off-origin is followed by Chromium itself, past the route above (checked with Playwright 1.64,
        // 2026-10-10). Hosts are not resolved (cli.ts), but an IP literal needs no resolving. The hop
        // cannot be stopped from here; it is recorded and fails like any other third-party request (D-12).
        page.on('request', (req) => {
            if (!req.redirectedFrom())
                return;
            const u = new URL(req.url());
            if (/^https?:$/.test(u.protocol) && !own.has(u.origin))
                offOrigin.set(req.url(), { type: req.resourceType(), fetched: true });
        });
        page.on('response', (res) => {
            if (res.request().resourceType() !== 'script' || !own.has(new URL(res.url()).origin))
                return;
            scripts.push((async () => {
                try {
                    const body = await res.body();
                    if (res.headers()['content-encoding'])
                        return (await res.request().sizes()).responseBodySize;
                    // Served uncompressed (a local dev server): count what it gzips to, since production
                    // serves it compressed and the budget is in gzipped bytes (ui-standard §3, D-9).
                    return gzipSync(body).length;
                }
                catch {
                    return 0;
                }
            })());
        });
        let res;
        try {
            // With a session, pages open at most two a second (D-79): a product's sign-in limits count each page that
            // bounces to it.
            if (opts.cookie) {
                const wait = lastGoto + SESSION_PACE_MS - Date.now();
                if (wait > 0)
                    await page.waitForTimeout(wait);
                lastGoto = Date.now();
            }
            res = await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
            current = page;
            page.on('framenavigated', (f) => {
                if (f === page.mainFrame())
                    navigatedTo = f.url();
            });
        }
        catch (e) {
            found.push({
                rule: 'page-load',
                severity: 'error',
                selector: 'document',
                value: e.message.split('\n')[0],
                expected: 'the page loads',
                note: 'check the URL and that the server is running',
            });
            return { url, width, theme, findings: found };
        }
        // A refusal page (403, 503) is a page people see and is audited like any other, when the run
        // says that status is expected (--allow-status, D-10).
        if (!res || (res.status() >= 400 && !(opts.allowStatus ?? []).includes(res.status()))) {
            found.push({
                rule: 'page-load',
                severity: 'error',
                selector: 'document',
                value: `HTTP ${res?.status() ?? 'no response'}`,
                expected: `HTTP 200${opts.allowStatus?.length ? ` or ${opts.allowStatus.join(', ')} (--allow-status)` : ''}`,
                note: 'the audit measures the page the server returns',
            });
            return { url, width, theme, findings: found };
        }
        // A redirected page is not the page asked for, and Chromium sends --cookie-env's header on the
        // first request only, so a signed-in URL that redirects would be audited signed out and could
        // pass as someone else's page. Give the audit the final URL instead (D-12).
        if (res.request().redirectedFrom()) {
            found.push({
                rule: 'page-load',
                severity: 'error',
                selector: 'document',
                value: `redirected to ${res.url()}`,
                expected: 'the page itself, not a redirect',
                note: 'audit the URL the redirect leads to; a redirect drops the --cookie-env session',
            });
            return { url, width, theme, findings: found };
        }
        // A single-page app draws after load: wait for the element the run names, then for the page to
        // go quiet, then for any fixed --settle (D-16).
        if (opts.waitFor) {
            const timeout = opts.waitTimeout ?? WAIT_TIMEOUT;
            try {
                await page.waitForSelector(opts.waitFor, { state: 'visible', timeout });
            }
            catch (e) {
                const timedOut = e.name === 'TimeoutError';
                found.push({
                    rule: 'page-load',
                    severity: 'error',
                    selector: opts.waitFor,
                    value: timedOut
                        ? `${opts.waitFor} not visible on ${url} after ${timeout} ms`
                        : `${opts.waitFor} on ${url}: ${e.message.split('\n')[0]}`,
                    expected: 'the --wait-for element, visible',
                    note: timedOut
                        ? 'check the selector, and that the page draws it (its API answered, it is signed in)'
                        : '--wait-for takes a CSS selector',
                });
                return { url, width, theme, findings: found };
            }
        }
        const settle = await settled(page, open, () => lastNet);
        settleMs = settle.ms;
        if (!settle.quiet)
            found.push({
                rule: 'page-load',
                severity: 'review',
                selector: 'document',
                value: `still changing ${SETTLE_MAX / 1000} s after load`,
                expected: `no requests or DOM changes for ${SETTLE_QUIET} ms`,
                note: 'measured anyway; give --wait-for the element that shows the page is drawn',
            });
        if (opts.settle)
            await page.waitForTimeout(opts.settle);
        // marketing-motion (D-209) reads document.getAnimations() in one synchronous pass: let the animations start (the settle above
        // is 300 ms of quiet, and a running animation is no DOM change)
        if (opts.profile === 'site' && opts.marketing)
            await page.waitForTimeout(1000);
        // canvas-motion (D-210): the idle window, 3 s with no viewport change; the page and each frame mark its start and end on their own
        // clocks (the writes are timed there too). Costs 3 s a view, and only under both flags.
        if (opts.profile === 'site' && opts.marketing) {
            const mark = (key) => {
                const m = window.__fsMotion;
                if (m)
                    m[key] = performance.now();
            };
            for (const f of page.frames())
                await f.evaluate(mark, 'base').catch(() => { });
            await page.waitForTimeout(3000);
            for (const f of page.frames())
                await f.evaluate(mark, 'end').catch(() => { });
        }
        // --crawl: the links this page, as drawn, leads to (D-87).
        if (links)
            for (const h of await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href)))
                links.add(h);
        // A page that a script took elsewhere is not the page asked for: say so rather than measure another page under its
        // address (D-78). A change of fragment, or of the query alone by history.replaceState, is the same page.
        const here = new URL(page.url());
        const asked = new URL(res.url());
        if (here.origin !== asked.origin || here.pathname !== asked.pathname)
            throw new Error('because of a navigation');
        // head-unique (D-204): the head, read once per page, kept off the output.
        if (head) {
            const h = await page.evaluate(() => {
                const attr = (sel, a) => document.querySelector(sel)?.getAttribute(a) ?? '';
                const abs = (v) => {
                    try {
                        return v ? new URL(v, document.baseURI).href : '';
                    }
                    catch {
                        return '';
                    }
                };
                return {
                    description: attr('meta[name="description"]', 'content').replace(/\s+/g, ' ').trim(),
                    ogImage: abs(attr('meta[property="og:image"]', 'content').trim()),
                    canonical: abs(attr('link[rel="canonical"]', 'href').trim()),
                    alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => abs(l.getAttribute('href')?.trim() ?? '')),
                };
            });
            Object.assign(head, h);
        }
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const slopBlocks = await page.evaluate(collectSlopBlocks, {
            ...SLOP_BLOCK_CONFIG,
            mark: 'data-ui-audit-slop',
            layoutHidden: true,
        });
        const obs = await page.evaluate(collect, slopBlocks);
        await nameControls(page, obs.labelControls ?? []);
        found.push(...findings(obs, sc, width, theme));
        // UI basics (D-108): the same functions a product imports from @forspring/ui/basics-measures, run in the page (D-110)
        const inPage = (f) => page.evaluate(f);
        const basics = [
            ...(await inPage(checkShape)),
            ...(await inPage(rowActionCentre)),
            ...(await inPage(controlPadding)),
            ...(await inPage(lineClip)),
            ...(await inPage(kitLeak)),
            ...(await inPage(controlWrap)),
        ];
        // bar-gap (D-121): the page's probe, and each direct frame's (a sandboxed region frame too: Playwright evaluates in it)
        const mainProbe = await page.evaluate(barProbe);
        if (mainProbe.bar)
            basics.push(...barGapFindings(mainProbe, (await framesInView(page, barProbe)).map((f) => ({ index: f.index, probe: f.result }))));
        // viewport-spacing (D-125): the page's sheets, and each direct frame's (a sandboxed region frame too), named under its iframe
        basics.push(...(await inPage(viewportSpacing)));
        for (const f of await framesInView(page, viewportSpacing)) {
            if (f.result.length === 0)
                continue;
            const at = await page.evaluate((i) => {
                const el = document.querySelectorAll('iframe')[i];
                if (!el)
                    return 'iframe';
                return el.id
                    ? `iframe#${el.id}`
                    : `iframe:nth-of-type(${[...(el.parentElement?.children ?? [])].filter((c) => c.tagName === 'IFRAME').indexOf(el) + 1})`;
            }, f.index);
            basics.push(...f.result.map((b) => ({ ...b, selector: `${at} > ${b.selector}` })));
        }
        // radius-consistency (D-130): the page's surfaces, and each direct frame's (a sandboxed region frame too), named under its iframe
        basics.push(...(await inPage(radiusConsistency)));
        for (const f of await framesInView(page, radiusConsistency)) {
            if (f.result.length === 0)
                continue;
            const at = await page.evaluate((i) => {
                const el = document.querySelectorAll('iframe')[i];
                if (!el)
                    return 'iframe';
                return el.id
                    ? `iframe#${el.id}`
                    : `iframe:nth-of-type(${[...(el.parentElement?.children ?? [])].filter((c) => c.tagName === 'IFRAME').indexOf(el) + 1})`;
            }, f.index);
            basics.push(...f.result.map((b) => ({ ...b, selector: `${at} > ${b.selector}` })));
        }
        // measure (D-134): the page's running text, and each direct frame's (a sandboxed region frame too), named under its iframe
        basics.push(...(await inPage(textMeasure)));
        for (const f of await framesInView(page, textMeasure)) {
            if (f.result.length === 0)
                continue;
            const at = await page.evaluate((i) => {
                const el = document.querySelectorAll('iframe')[i];
                if (!el)
                    return 'iframe';
                return el.id
                    ? `iframe#${el.id}`
                    : `iframe:nth-of-type(${[...(el.parentElement?.children ?? [])].filter((c) => c.tagName === 'IFRAME').indexOf(el) + 1})`;
            }, f.index);
            basics.push(...f.result.map((b) => ({ ...b, selector: `${at} > ${b.selector}` })));
        }
        // row-action-size, orphan-glyph, button-gap (D-135): the page's rows, and each direct frame's (an AppSpring region frame draws its
        // tables there), named under its iframe
        for (const measure of [
            rowActionSize,
            orphanGlyph,
            buttonGap,
            hitArea,
            looksLikeControl,
            barOverlap,
            barOneLook,
            oneSidedBorder,
            // control-radius, control-height (D-155): always errors, like bar-overlap
            controlRadius,
            controlHeight,
            cardFlat,
            // text-wrap (D-162): always an error too
            textWrap,
            // notice-touch (D-233): always an error
            noticeTouch,
            // stacked-touch (D-240): always an error
            stackedTouch,
            // edge-align, row-align (D-249): always errors
            loneOffset,
            // table-scroll-needless, cell-baselines (D-250): always errors
            tableScrollNeedless,
            cellBaselines,
            // table-last-control-visible (D-257): always an error
            tableLastControlVisible,
            // cell-two-facts (D-260): always an error
            cellTwoFacts,
            // table-header-cells (D-273): always an error
            tableHeaderCells,
            // short-value-wraps (D-274): always an error
            shortValueWraps,
            // row-overlap (D-275): always an error
            rowOverlap,
            // card-padding-even (D-276): always an error
            cardPaddingEven,
            // one-current (D-277): always an error
            oneCurrent,
            // bar-word-cut (D-279): always an error
            barWordCut,
            // ghost-filled (D-280): always an error
            ghostFilled,
            // doll-min-size, one-lockup (D-175): always errors
            dollMinSize,
            oneLockup,
            // vague-link-text (D-174): always an error
            vagueLinkText,
            // stretched-image (D-179): always an error too
            stretchedImage,
            // oversized-h1, gradient-text, bounce-easing, tight-leading, skipped-heading (D-163): errors; the site profile's rules are SITE_MEASURES below (keep SITE_PROFILE_RULES in policy.ts in step: --help and a test read it)
            oversizedH1,
            gradientText,
            bounceEasing,
            tightLeading,
            skippedHeading,
            // status-needs-word (D-176): always an error
            statusNeedsWord,
            // alt-says-nothing (D-178): always an error
            altSaysNothing,
            // marketing-motion (D-209): the site profile with --marketing only
            ...(sc.profile === 'site' && sc.marketing
                ? SITE_MARKETING_MEASURES.filter((m) => m !== reducedMotion)
                : []),
            // marketing-type (D-218): an error, --marketing only
            ...(sc.marketing ? [marketingType] : []),
            // ladder-role (D-208): review; under --marketing only the h1, against the marketing range
            sc.marketing || sc.profile === 'site' ? ladderRoleMarketing : ladderRole,
            // product-name and chrome-tone (D-173): always errors
            productName,
            chromeTone,
            // em-dash, exclamation-mark, emoji, heading-number, heading-comma, alt-text, text-opt-out (D-256): errors; many-commas and the
            // count of data-example-wrong are review
            textRules,
            faceByRole,
            rowControlBaseline,
            // accent-heading (D-172): always an error too (focus-ring runs after axe, below)
            accentHeading,
            // icon-tile-stack, kicker-above-heading, heading-colour, asset-format, one-cta, content-width (D-168, a marketing-page rule,
            // brand/README.md): the site profile only, in the page and each frame; errors
            ...(sc.profile === 'site' ? SITE_MEASURES : []),
            // one-language (D-212): a review finding
            oneLanguage,
        ]) {
            basics.push(...(await inPage(measure)));
            for (const f of await framesInView(page, measure)) {
                if (f.result.length === 0)
                    continue;
                const at = await page.evaluate((i) => {
                    const el = document.querySelectorAll('iframe')[i];
                    if (!el)
                        return 'iframe';
                    return el.id
                        ? `iframe#${el.id}`
                        : `iframe:nth-of-type(${[...(el.parentElement?.children ?? [])].filter((c) => c.tagName === 'IFRAME').indexOf(el) + 1})`;
                }, f.index);
                basics.push(...f.result.map((b) => ({ ...b, selector: `${at} > ${b.selector}` })));
            }
        }
        // page-head (D-177): the site profile only, the page's own head (async: it loads the og:image, from the page's origin or an
        // origin the run allows: any other is answered empty and recorded, never fetched), no frames
        if (sc.profile === 'site')
            basics.push(...(await page.evaluate(pageHead, [...own])));
        // suite-row (D-201): the site profile only, the page only; the list is src/suite.ts's own, passed in
        if (sc.profile === 'site')
            basics.push(...(await page.evaluate(suiteRowCheck, {
                forspring: FORSPRING,
                suite: SUITE,
                current: SUITE.find((p) => p.key === opts.product)?.key,
            })));
        // skip-link (D-200): the page's tab order only, a frame has its own and no skip link is expected there; always an error
        basics.push(...(await inPage(skipLink)));
        // signin-link (D-202): only with --signin-url, the page only (not its frames); always an error
        if (opts.signinUrl !== undefined)
            basics.push(...(await page.evaluate(signInLinks, { href: opts.signinUrl })));
        // one-h1 (D-168): a page's rule, so the page only; a frame is a region of a page that has its own h1
        basics.push(...(await inPage(oneH1)));
        // empty-width (D-259), at a window of 1920 px or wider, and page-overflow-x (D-259), at a phone width: page rules, the page only; always errors
        basics.push(...(await inPage(emptyWidth)));
        basics.push(...(await inPage(pageOverflowX)));
        // width-mismatch (D-294): one page column and the bar above it, so the page only; always an error
        basics.push(...(await inPage(widthMismatch)));
        // width-mismatch (D-294): one page column and the bar above it, so the page only; always an error
        basics.push(...(await inPage(widthMismatch)));
        // dialog-fit (D-235): an open dialog is measured against the top window, so the page only; always an error
        basics.push(...(await inPage(dialogFit)));
        found.push(...basicsFindings(opts.commaAdvice
            ? basics
            : basics.filter((b) => b.rule !== 'heading-comma' && b.rule !== 'many-commas')));
        // reduced-motion (D-211): with the reduce preference emulated, in the page and each frame; after the other measures, so they
        // read the animations as the page runs them; the preference is restored after
        if (sc.profile === 'site' && sc.marketing) {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.waitForTimeout(100);
            const reduced = [...(await inPage(reducedMotion))];
            for (const f of await framesInView(page, reducedMotion)) {
                if (f.result.length === 0)
                    continue;
                const at = await page.evaluate((i) => {
                    const el = document.querySelectorAll('iframe')[i];
                    if (!el)
                        return 'iframe';
                    return el.id
                        ? `iframe#${el.id}`
                        : `iframe:nth-of-type(${[...(el.parentElement?.children ?? [])].filter((c) => c.tagName === 'IFRAME').indexOf(el) + 1})`;
                }, f.index);
                reduced.push(...f.result.map((b) => ({ ...b, selector: `${at} > ${b.selector}` })));
            }
            await page.emulateMedia({ reducedMotion: null });
            found.push(...basicsFindings(reduced));
        }
        // block-gap (D-159): a warning until the count per product is known; the page's blocks, and each
        // direct frame's, named under its iframe. The marketing section padding is read only under --marketing.
        const gaps = [];
        for (const measure of sc.marketing ? [blockGap, blockGapMarketing] : [blockGap]) {
            gaps.push(...(await inPage(measure)));
            for (const f of await framesInView(page, measure)) {
                if (f.result.length === 0)
                    continue;
                const at = await page.evaluate((i) => {
                    const el = document.querySelectorAll('iframe')[i];
                    if (!el)
                        return 'iframe';
                    return el.id
                        ? `iframe#${el.id}`
                        : `iframe:nth-of-type(${[...(el.parentElement?.children ?? [])].filter((c) => c.tagName === 'IFRAME').indexOf(el) + 1})`;
                }, f.index);
                gaps.push(...f.result.map((b) => ({ ...b, selector: `${at} > ${b.selector}` })));
            }
        }
        found.push(...basicsFindings(gaps));
        found.push(...layoutFindings(await page.evaluate(collectLayout), sc.layout));
        await page.addScriptTag({ content: axe });
        const violations = await page.evaluate(async (tags) => {
            const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
            // Experimental rules stay off, as in axe's own default run (label-content-name-mismatch flagged
            // the demo's "Log ud" button, whose label starts with its visible text, as 2.5.3 allows).
            return r.violations
                .filter((v) => !v.tags.includes('experimental'))
                .map((v) => ({
                id: v.id,
                help: v.help,
                impact: v.impact,
                targets: v.nodes.map((n) => n.target.map(String).join(' ')),
            }));
        }, AXE_TAGS);
        for (const v of violations)
            for (const target of v.targets)
                found.push({
                    rule: 'axe',
                    severity: 'error',
                    selector: target,
                    value: v.id,
                    expected: 'no violation',
                    note: `${v.help} (${v.impact})`,
                });
        // focus-ring (D-172): always an error. Last of the DOM measures, since it focuses every control and so runs the page's focus and
        // blur handlers; layout and axe have read the page as it was drawn. The page's and each direct frame's, named under its iframe.
        const ringFindings = [...(await inPage(focusRing))];
        for (const f of await framesInView(page, focusRing)) {
            if (f.result.length === 0)
                continue;
            const at = await page.evaluate((i) => {
                const el = document.querySelectorAll('iframe')[i];
                if (!el)
                    return 'iframe';
                return el.id
                    ? `iframe#${el.id}`
                    : `iframe:nth-of-type(${[...(el.parentElement?.children ?? [])].filter((c) => c.tagName === 'IFRAME').indexOf(el) + 1})`;
            }, f.index);
            ringFindings.push(...f.result.map((b) => ({ ...b, selector: `${at} > ${b.selector}` })));
        }
        found.push(...basicsFindings(ringFindings));
        // consent-headers (D-77): a page with a choice list (one click gives consent or picks the org to
        // sign in with) is never framed and never stored. Checked once the page has drawn, since a console
        // may insert its rows by script. A list whose forms post to "#" (ui's own demo sample, which the
        // theme preview frames) gives nothing and is not held.
        if (await page.evaluate(() => [...document.querySelectorAll('.org-picker-choices form')].some((f) => (f.getAttribute('method') ?? '').toLowerCase() === 'post' &&
            f.getAttribute('action') !== '#'))) {
            const headers = await res.allHeaders();
            const gaps = consentHeaderGaps((name) => headers[name]);
            if (gaps.length)
                found.push({
                    rule: 'consent-headers',
                    severity: 'error',
                    selector: 'document',
                    value: gaps.join('; '),
                    expected: "Content-Security-Policy frame-ancestors 'none' and Cache-Control: no-store",
                    note: 'answer a consent or org-choice page with consentHeaders() from @forspring/ui/html: never in a frame, never in a cache (D-77)',
                });
        }
        // Alignment (D-66), before the popover probe opens anything: measured from the top of the page,
        // first with every menu closed, then each closed menu or disclosure open on its own (D-74), with
        // the labels only a screen reader reads hidden throughout.
        await page.evaluate(() => scrollTo(0, 0));
        const aligned = await measureAlignment(page, measure, opts.redlines
            ? (f) => redlineCrops(page, f, width).then((cs) => {
                for (const c of cs)
                    redlines.push({ url, width, theme, ...c });
            })
            : null);
        // Its review findings are for the red-line report, where a person sees them on a crop; a run without
        // --redlines carries only the errors (D-66).
        found.push(...aligned
            .filter((f) => opts.redlines || f.severity === 'error')
            .map(({ box: _box, measured: _measured, ...f }) => f));
        // The page as audited (D-79), light only, at most 4000 px down: the before picture for every finding without a crop.
        if (opts.redlines && theme === 'light') {
            await page.evaluate(() => scrollTo(0, 0));
            const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 4000);
            pageShots.push({
                url,
                width,
                jpeg: await page.screenshot({
                    type: 'jpeg',
                    quality: 70,
                    fullPage: true,
                    clip: { x: 0, y: 0, width, height },
                }),
            });
        }
        // Last, since it opens things: every menu and popover, one at a time (D-41).
        found.push(...(await probePopovers(page, sc.layout)));
        for (const [u, { type, fetched }] of offOrigin)
            found.push({
                rule: 'third-party',
                severity: 'error',
                selector: type,
                value: u,
                expected: `same origin as the page (${origin})${own.size > 1 ? ` or ${[...own].filter((o) => o !== origin).join(', ')} (--allow-origin)` : ''}`,
                note: `no fonts, analytics or CDN requests (ui-standard §3); ${fetched ? 'reached through a same-origin redirect, which the browser followed' : 'the audit answered it empty'}`,
            });
        const bytes = (await Promise.all(scripts)).reduce((a, b) => a + b, 0);
        if (bytes > opts.budgetJs)
            found.push({
                rule: 'js-budget',
                severity: 'error',
                selector: 'script',
                value: `${kb(bytes)} gzipped in ${scripts.length} file${scripts.length === 1 ? '' : 's'}`,
                expected: `at most ${kb(opts.budgetJs)} (--budget-js)`,
                note: 'console pages ship no script files by default; htmx pages about 20 KB',
            });
    }
    catch (e) {
        // A page that leaves itself by script after load (a redirect to sign-in, a client router) ends that page's audit,
        // not the run (D-78): before, the whole audit died and wrote no report.
        const message = e?.message ?? String(e);
        if (!/Execution context was destroyed|because of a navigation|frame was detached/.test(message))
            throw e;
        // The error can come before the navigation commits: give it a moment, then the page's own address says where it went.
        const left = current;
        await left
            ?.waitForURL((u) => u.href !== url, { timeout: 5_000, waitUntil: 'commit' })
            .catch(() => undefined);
        const to = navigatedTo ?? (left && left.url() !== url ? left.url() : undefined);
        found.push({
            rule: 'page-load',
            severity: 'error',
            selector: 'document',
            value: `left for ${to ?? 'another page'} after load`,
            expected: 'the page itself, not a script redirect',
            note: 'a script navigated away while the audit measured: audit the page it goes to, or give --wait-for the element that shows it is drawn; with --cookie-env, check the session is one the page accepts',
        });
    }
    finally {
        await context.close();
    }
    return {
        url,
        width,
        theme,
        findings: dedupe(found),
        ...(settleMs === undefined ? {} : { settleMs }),
    };
}
export async function audit(opts, browser) {
    const sc = await scale(browser, opts);
    const axe = axeSource();
    const measure = measureSource();
    const redlines = [];
    const pageShots = [];
    const pages = [];
    // head-unique (D-204): the head of each page, by its first PageResult; never part of the output.
    const heads = new Map();
    // With a session, two pages in a row that bounce to a sign-in (redirected, or left by script, to another origin or a
    // sign-in path) mean the session no longer reaches the pages: the run stops there rather than send each remaining
    // page into the product's sign-in (D-79). A redirect within the product to a page that is not a sign-in (an org
    // chooser with one org going to its home) is the product's design, not a lost session (0.56.1).
    const signIn = (to, from) => {
        try {
            const t = new URL(to);
            return t.origin !== new URL(from).origin || /sign-?in|log-?in|auth|oidc/i.test(t.pathname);
        }
        catch {
            return true;
        }
    };
    let bounced = 0;
    let stopped = false;
    // --crawl: the given pages, then the pages linked from them (breadth first, at most CRAWL_CAP in all), each audited at
    // every width and theme; the links are read once per page, at its first width and theme. Pages of one level are visited
    // CRAWL_PARALLEL at a time (--crawl-parallel, at most CRAWL_PARALLEL_MAX), one at a time with a session cookie, whose
    // pages are paced and whose two bounces in a row stop the run. Results are kept in queue order.
    const queue = opts.urls.map((url) => ({ url, depth: 0 }));
    const queued = new Set(queue.map((q) => q.url));
    const parallel = opts.crawl && !opts.cookie
        ? Math.max(1, Math.min(opts.crawlParallel ?? CRAWL_PARALLEL, CRAWL_PARALLEL_MAX))
        : 1;
    const visit = async (url, depth) => {
        const found = depth < (opts.crawl ?? 0) ? new Set() : undefined;
        const mine = [];
        let first = true;
        const head = { description: '', ogImage: '', canonical: '', alternates: [] };
        for (const width of opts.widths)
            for (const theme of opts.themes) {
                if (stopped)
                    return { pages: mine, ...(found ? { found } : {}) };
                const r = await auditPage(browser, url, width, theme, sc, opts, axe, measure, redlines, pageShots, first ? found : undefined, first && opts.profile === 'site' ? head : undefined);
                if (first && opts.profile === 'site')
                    heads.set(r, head);
                first = false;
                mine.push(r);
                bounced =
                    opts.cookie &&
                        r.findings.some((f) => f.rule === 'page-load' &&
                            /^(redirected to|left for) /.test(f.value) &&
                            signIn(f.value.replace(/^(redirected to|left for) /, '').replace(/ after load$/, ''), url))
                        ? bounced + 1
                        : 0;
                if (bounced >= 2) {
                    r.findings.push({
                        rule: 'page-load',
                        severity: 'error',
                        selector: 'document',
                        value: 'stopped: two pages in a row bounced to a sign-in',
                        expected: 'a session that reaches the pages',
                        note: 'the --cookie-env session no longer reaches the audited pages, so the run stopped rather than start a sign-in for each page left; check the session, then run again (D-79)',
                    });
                    stopped = true;
                    return { pages: mine, ...(found ? { found } : {}) };
                }
            }
        return { pages: mine, ...(found ? { found } : {}) };
    };
    let from = 0;
    while (from < queue.length && !stopped) {
        const level = queue.slice(from);
        from = queue.length;
        const done = new Array(level.length);
        let nextIndex = 0;
        const worker = async () => {
            for (;;) {
                const i = nextIndex++;
                if (i >= level.length || stopped)
                    return;
                done[i] = await visit(level[i].url, level[i].depth);
            }
        };
        await Promise.all(Array.from({ length: Math.min(parallel, level.length) }, worker));
        level.forEach((entry, i) => {
            const d = done[i];
            if (!d)
                return;
            pages.push(...d.pages);
            if (d.found)
                for (const next of crawlTargets([...d.found], entry.url))
                    if (!queued.has(next) && queue.length < CRAWL_CAP) {
                        queued.add(next);
                        queue.push({ url: next, depth: entry.depth + 1 });
                    }
        });
    }
    // D-204: also after a crawl that stopped at CRAWL_CAP, the pages it audited are compared.
    if (opts.profile === 'site')
        headUnique(pages, heads);
    // D-157: the waivers mark the findings they name; the counts, the headline and ok come from every finding that is left.
    const result = conclude(pages, opts.waivers);
    if (opts.redlines) {
        const { html, files } = redlineReport(redlines, new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', pageShots, result);
        mkdirSync(opts.redlines, { recursive: true });
        writeFileSync(join(opts.redlines, 'index.html'), html);
        for (const [name, png] of files)
            writeFileSync(join(opts.redlines, name), png);
    }
    return result;
}
