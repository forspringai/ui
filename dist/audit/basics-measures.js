// UI basics measures (D-108, D-110): three shapes Peter found on a Salg app, measured on a rendered page. Pure DOM and
// getComputedStyle, no imports and no Node: ui-audit runs these functions in the page it audits, and a product imports them
// (`@forspring/ui/basics-measures`) to run in its own frame, such as AppSpring's region check at catalog.apply. One rule set,
// two callers.
//
// Each function is self-contained (its helpers are inside it), because ui-audit sends its source text into the page.
/**
 * check-shape: a checkbox or radio, or a box that draws like one (empty, 8 to 32 px wide, bordered on four sides, by an inset
 * ring `box-shadow: inset 0 0 0 1.5px`, or by an outline), is square: an aspect of 0.8 to 1.25. A box stretched by its row
 * (align-items: stretch) to the height of the text beside it reads as a broken field. A switch is a track and is left out.
 */
export function checkShape(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        const isCheck = el.matches('input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"]');
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!isCheck &&
            (el.children.length > 0 ||
                text !== '' ||
                el.matches('input, select, textarea, img, svg, canvas, video, iframe, hr')))
            continue;
        if (isCheck && el.matches('[role="switch"], .switch'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1)
            continue;
        const cs = getComputedStyle(el);
        const sides = ['top', 'right', 'bottom', 'left'].every((s) => parseFloat(cs.getPropertyValue(`border-${s}-width`)) >= 1 &&
            cs.getPropertyValue(`border-${s}-style`) !== 'none');
        const ring = /inset\s+0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+[1-9]|0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+[1-9][\d.]*px\s+inset/.test(cs.boxShadow.replace(/rgba?\([^)]*\)\s*/g, ''));
        const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1;
        if (!isCheck && !((sides || ring || outline) && r.width >= 8 && r.width <= 32))
            continue;
        const aspect = r.height / r.width;
        if (aspect >= 0.8 && aspect <= 1.25)
            continue;
        out.push({
            rule: 'check-shape',
            selector: path(el),
            message: `${isCheck ? 'a checkbox' : 'an empty bordered box'} ${r1(r.width)}x${r1(r.height)}px (aspect ${aspect.toFixed(2)})`,
            expected: 'square: an aspect of 0.8 to 1.25 (align it to the first line, align-self: start, not stretched by its row)',
            note: 'a box stretched to the text beside it reads as a broken field (D-108)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
        });
    }
    return out;
}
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
export function rowActionCentre(root = document, minGap = 8) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const fill = (el) => (el ? getComputedStyle(el).backgroundColor : '');
    const out = [];
    for (const a of root.querySelectorAll('button, a.button, a.btn, [role="button"]')) {
        if (out.length >= 20)
            break;
        if (!a.checkVisibility({ visibilityProperty: true }))
            continue;
        const ar = a.getBoundingClientRect();
        if (ar.width <= 1 || ar.height <= 1)
            continue;
        let band = null;
        let up = a.parentElement;
        for (let i = 0; up && up !== document.body && i < 4; i++, up = up.parentElement) {
            const cs = getComputedStyle(up);
            const ruled = parseFloat(cs.borderTopWidth) >= 1 || parseFloat(cs.borderBottomWidth) >= 1;
            const filled = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== fill(up.parentElement);
            if ((ruled || filled) &&
                (up.matches('header, [role="toolbar"], .toolbar') ||
                    up.querySelector(':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > * > h1, :scope > * > h2, :scope > * > h3'))) {
                band = up;
                break;
            }
        }
        if (!band)
            continue;
        const br = band.getBoundingClientRect();
        // A band is one row: a section or a card that holds an action is not (its action sits where its content ends).
        if (br.height > Math.min(96, ar.height * 2.5))
            continue;
        const bs = getComputedStyle(band);
        const above = r1(ar.top - br.top - parseFloat(bs.borderTopWidth));
        const below = r1(br.bottom - parseFloat(bs.borderBottomWidth) - ar.bottom);
        if (Math.abs(above - below) <= 2 && Math.min(above, below) >= minGap - 0.5)
            continue;
        out.push({
            rule: 'row-action-centre',
            selector: path(a),
            message: `${above}px above and ${below}px below it in ${path(band)}`,
            expected: `centred in its band (the two within 2px), each at least ${minGap}px (--space-2)`,
            note: 'an action crowded or off centre in its header or toolbar band (D-108)',
            rect: { x: r1(ar.x), y: r1(ar.y), width: r1(ar.width), height: r1(ar.height) },
        });
    }
    // The words of a flex row (D-119): one centre line for a control's, a link's and a text's first lines.
    const CONTROL = 'button, .button, [role="button"], input:not([type="hidden"]), select, textarea';
    const words = (node) => {
        // a bare text node is its own words: a tree walker visits only a node's descendants, so it is read as a Range on the node itself
        const texts = [];
        if (node.nodeType === 3)
            texts.push(node);
        else {
            const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
            while (walker.nextNode())
                texts.push(walker.currentNode);
        }
        const stop = node.nodeType === 3 ? node.parentElement : node;
        const tops = [];
        let first = null;
        for (const t of texts) {
            if ((t.textContent ?? '').trim() === '')
                continue;
            const parent = t.parentElement;
            if (parent && !parent.checkVisibility({ visibilityProperty: true }))
                continue;
            // words in a visually hidden box (a label read by a screen reader) are not drawn where their range says
            let hidden = false;
            for (let e = parent; e && e !== stop && !hidden; e = e.parentElement) {
                const b = e.getBoundingClientRect();
                const st = getComputedStyle(e);
                // and a count or a mark lifted out of the flow onto a corner (the bar's tasks badge, D-143) is not on the row's text line either
                hidden =
                    b.width <= 1.5 || b.height <= 1.5 || st.position === 'absolute' || st.position === 'fixed';
            }
            if (hidden)
                continue;
            const range = document.createRange();
            range.selectNodeContents(t);
            for (const q of range.getClientRects()) {
                if (q.width <= 0 || q.height <= 0)
                    continue;
                if (!first)
                    first = q;
                if (!tops.some((y) => Math.abs(y - q.top) < 4))
                    tops.push(q.top);
            }
        }
        return first ? { rect: first, lines: tops.length } : null;
    };
    for (const row of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        const cs = getComputedStyle(row);
        if (!/flex/.test(cs.display) ||
            !cs.flexDirection.startsWith('row') ||
            /baseline/.test(cs.alignItems))
            continue;
        if (!row.checkVisibility({ visibilityProperty: true }))
            continue;
        const items = [];
        for (const n of row.childNodes) {
            if (n.nodeType === 3) {
                const w = (n.textContent ?? '').trim() === '' ? null : words(n);
                if (w)
                    items.push({
                        label: `"${(n.textContent ?? '').trim().slice(0, 20)}"`,
                        control: false,
                        centre: w.rect.top + w.rect.height / 2,
                        lines: w.lines,
                        top: w.rect.top,
                        bottom: w.rect.bottom,
                    });
                continue;
            }
            if (n.nodeType !== 1)
                continue;
            const el = n;
            if (!el.checkVisibility({ visibilityProperty: true }))
                continue;
            const er = el.getBoundingClientRect();
            if (er.width <= 1 || er.height <= 1)
                continue;
            const isControl = el.matches(CONTROL) || (el.matches('form') && el.querySelector(CONTROL) !== null);
            // an item is a control, a link or a run of words; a container (a div, a nav, a paragraph) is a layout of its own
            if (!isControl && !el.matches('a, span, small, strong, em, b, i'))
                continue;
            const w = words(isControl && el.matches('form') ? el.querySelector(CONTROL) : el);
            if (!w)
                continue;
            items.push({
                label: path(el).split(' > ').pop(),
                control: isControl,
                centre: w.rect.top + w.rect.height / 2,
                lines: w.lines,
                top: er.top,
                bottom: er.bottom,
            });
        }
        if (items.length < 2 || !items.some((i) => i.control) || !items.some((i) => !i.control))
            continue;
        if (items.some((i) => !i.control && i.lines > 1))
            continue;
        // one flex line: the items' boxes share their height range (a row that wraps puts items on different lines)
        if (Math.max(...items.map((i) => i.top)) >= Math.min(...items.map((i) => i.bottom)))
            continue;
        const lo = Math.min(...items.map((i) => i.centre));
        const hi = Math.max(...items.map((i) => i.centre));
        if (hi - lo <= 1)
            continue;
        const rr = row.getBoundingClientRect();
        out.push({
            rule: 'row-action-centre',
            selector: path(row),
            message: `the first lines of its items' words are ${r1(hi - lo)}px apart: ${items.map((i) => `${i.label} ${r1(i.centre - rr.top)}px`).join(', ')} from the row's top`,
            expected: "one centre line for the words of the controls, links and text of a row (within 1px): centre a stretched link's words (display: inline-flex; align-items: center)",
            note: "a link stretched to the height of the button beside it draws its words at the top (Peter, account /admin 'Filtrér' / 'Nulstil', D-119)",
            rect: { x: r1(rr.x), y: r1(rr.y), width: r1(rr.width), height: r1(rr.height) },
        });
    }
    return out;
}
/**
 * control-padding: a pressable one-line control with words (a button, tab or radio segment; not a tag, which labels, and not
 * an icon button's glyph) has balanced padding: the space above and below its text at least half its side padding, and its
 * side padding at least three quarters of that space. A 44 px segment with 8 px sides reads as a narrow pill.
 */
export function controlPadding(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    for (const c of root.querySelectorAll('button, a.button, [role="tab"], [role="radio"]:not(input), .segmented > button, .segmented > a')) {
        if (out.length >= 30)
            break;
        const text = (c.textContent ?? '').replace(/\s+/g, ' ').trim();
        // an icon button's glyph ("…", "×") is not words: its square box has no side padding to measure
        if (!/[\p{L}\p{N}]/u.test(text) ||
            [...text].length < 2 ||
            c.matches('[role="switch"], .switch'))
            continue;
        if (!c.checkVisibility({ visibilityProperty: true }))
            continue;
        const cr = c.getBoundingClientRect();
        if (cr.width <= 1 || cr.height <= 1)
            continue;
        const range = document.createRange();
        range.selectNodeContents(c);
        const lines = [...range.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
        if (lines.length === 0 || new Set(lines.map((x) => Math.round(x.top))).size > 1)
            continue;
        const cs = getComputedStyle(c);
        const font = parseFloat(cs.fontSize);
        // the glyphs' own height (about the font size), not the line box, which a tall line-height stretches to the control
        const mid = (Math.min(...lines.map((x) => x.top)) + Math.max(...lines.map((x) => x.bottom))) / 2;
        const vertical = r1(Math.min(mid - font / 2 - cr.top, cr.bottom - (mid + font / 2)) -
            parseFloat(cs.borderTopWidth));
        const horizontal = r1(parseFloat(cs.paddingInlineStart));
        const thinBlock = horizontal >= 8 && vertical < horizontal / 2;
        const thinSides = vertical >= 8 && horizontal < vertical * 0.75;
        if (!thinBlock && !thinSides)
            continue;
        out.push({
            rule: 'control-padding',
            selector: path(c),
            message: `${vertical}px above and below its text, ${horizontal}px to the side`,
            expected: thinBlock
                ? 'at least half its side padding above and below its text'
                : 'side padding at least three quarters of the space above and below its text',
            note: thinBlock
                ? 'a control with thin vertical padding reads squashed (D-108)'
                : 'a control taller than its sides allow reads as a narrow pill (D-108)',
            rect: { x: r1(cr.x), y: r1(cr.y), width: r1(cr.width), height: r1(cr.height) },
        });
    }
    return out;
}
/**
 * line-clip: a box that clips its text (overflow hidden or clip, or a line clamp) shows whole lines only. overflow clips at the
 * padding box, so a 2-line clamp with 10 px of bottom padding shows the top half of line 3 under the divider (a Salg card's
 * title, 2 Dec). Read from the text's own line boxes: a line that crosses the clip edge with 15 to 85 % of it inside is one.
 * The `clip` rule (D-42) stays for text cut with no ellipsis or clamp; this is the deliberate cut landing mid-line.
 * Not read, by design: a box that clips with `contain: paint` (the fit page's chain, D-268) and no overflow or clamp. It is no
 * scroll container and holds no cut text: what is long scrolls in the page's one region, so the chain stays out of this rule.
 */
export function lineClip(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        const cs = getComputedStyle(el);
        if (!/hidden|clip/.test(cs.overflowY) && cs.getPropertyValue('-webkit-line-clamp') === 'none')
            continue;
        if (!/[\p{L}\p{N}]/u.test(el.textContent ?? '') ||
            !el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1)
            continue;
        // the clip edge: the padding box's bottom (border box less the bottom border)
        const edge = r.bottom - parseFloat(cs.borderBottomWidth);
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = new Map();
        for (const x of range.getClientRects()) {
            if (x.width <= 0 || x.height <= 0)
                continue;
            const key = Math.round(x.top);
            const l = lines.get(key);
            lines.set(key, l
                ? { top: Math.min(l.top, x.top), bottom: Math.max(l.bottom, x.bottom) }
                : { top: x.top, bottom: x.bottom });
        }
        const cut = [...lines.values()].find((l) => l.top < edge && l.bottom > edge);
        if (!cut)
            continue;
        const shown = (edge - cut.top) / (cut.bottom - cut.top);
        if (shown < 0.15 || shown > 0.85)
            continue;
        out.push({
            rule: 'line-clip',
            selector: path(el),
            message: `${Math.round(shown * 100)}% of a line shows under the last whole line (cut at ${r1(edge - r.top)}px of ${r1(r.height)}px)`,
            expected: 'whole lines only: clip at the content box (padding on a wrapper), or a height that is a whole number of lines',
            note: 'a text block cut mid-line shows half a line under its edge (D-110)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
        });
    }
    return out;
}
/**
 * kit-leak: inside a frame of an app's own kit (an element marked `data-kit`, as AppSpring marks a region), ui's element rules
 * (the `forspring.base` and `forspring.components` layers) reach no element of the kit, classed or not, outside a `[data-forspring-ui]` island (D-117; D-112 spared classed elements): the kit draws its own
 * h1, th, p and input. Ui's own markup in a kit sits in a `data-forspring-ui` island and keeps its rules. The nearest ancestor decides: a kit nested inside an island is checked again (the CSS guard cannot say "nearest", D-117's known limit). One finding per leaking rule, naming the rule and how many kit elements it reaches.
 * Read from the page's style sheets (CSSOM); a sheet of another origin that cannot be read is skipped.
 */
export function kitLeak(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the document's own html, head and body carry the inheritance a kit still receives (D-112), wherever the marker sits
    const bare = [...root.querySelectorAll('[data-kit] *')].filter((el) => el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit') &&
        !el.matches('html, head, head *, body, script, style, template, br, wbr'));
    if (bare.length === 0)
        return [];
    // ui's element rules: style rules inside the forspring.base and forspring.components layers, through @media and @supports
    const rules = [];
    const walk = (list, layer) => {
        for (const r of [...list]) {
            if (r instanceof CSSLayerBlockRule)
                walk(r.cssRules, layer ? `${layer}.${r.name}` : r.name);
            else if (r instanceof CSSStyleRule) {
                if (layer === 'forspring.base' || layer === 'forspring.components')
                    rules.push({ sel: r.selectorText, layer });
                if (r.cssRules?.length)
                    walk(r.cssRules, layer);
            }
            else if (r instanceof CSSMediaRule && /prefers-reduced-motion/.test(r.conditionText)) {
                // the user's motion setting reaches every element, a kit's too (D-112): not a leak
            }
            else if ('cssRules' in r && r.cssRules)
                walk(r.cssRules, layer);
        }
    };
    for (const sheet of [...document.styleSheets]) {
        try {
            walk(sheet.cssRules, '');
        }
        catch {
            // another origin's sheet: not ui's
        }
    }
    const out = [];
    // Each selector part is read in every compound (parentheses and brackets blanked): one that names a ui class anywhere is a CLASS rule
    // (kit-class, advisory: the kit may use ui's class on purpose or share its name by chance); one that names none is an ELEMENT rule, the kind that carries the guard (kit-leak).
    const splitTop = (sel) => {
        const out2 = [];
        let depth = 0;
        let cur = '';
        for (const c of sel) {
            if ('(['.includes(c))
                depth++;
            if (')]'.includes(c))
                depth--;
            if (c === ',' && depth === 0) {
                out2.push(cur.trim());
                cur = '';
            }
            else
                cur += c;
        }
        out2.push(cur.trim());
        return out2.filter(Boolean);
    };
    // The selector with its parentheses and brackets blanked, every compound kept: a ui class in ANY compound makes the rule a class rule (".notice > p" is one, not a leak).
    const flatOf = (part) => {
        let depth = 0;
        let flat = '';
        for (const c of part) {
            if ('(['.includes(c))
                depth++;
            else if (')]'.includes(c))
                depth--;
            else if (depth === 0)
                flat += c;
        }
        return flat;
    };
    const leakSeen = new Set();
    const classHits = new Map();
    for (const { sel, layer } of rules) {
        for (const part of splitTop(sel)) {
            const classes = [...flatOf(part).matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]);
            let hits = [];
            try {
                hits = bare.filter((el) => el.matches(part));
            }
            catch {
                continue; // a selector with a pseudo-element or one this browser does not know
            }
            if (hits.length === 0)
                continue;
            if (classes.length) {
                for (const c of classes) {
                    const e = classHits.get(c) ?? { els: new Set(), part, layer };
                    for (const h of hits)
                        e.els.add(h);
                    classHits.set(c, e);
                }
                continue;
            }
            if (leakSeen.has(part) || out.length >= 20)
                continue;
            leakSeen.add(part);
            const first = hits[0];
            const r = first.getBoundingClientRect();
            out.push({
                rule: 'kit-leak',
                selector: path(first),
                message: `ui's rule "${part.replace(/\s+/g, ' ').slice(0, 120)}" reaches ${hits.length} kit element${hits.length === 1 ? '' : 's'} (classed or not) outside a [data-forspring-ui] island`,
                expected: "ui's element rules stop at [data-kit]: the rule's selector carries :where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *) (D-117)",
                note: "an app's own kit draws its bare elements; ui's base on them is what inflated the Salg kit (D-113)",
                rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            });
        }
    }
    // The parts of ui's own blocks (@forspring/ui/blocks) that wear ui's class outside an island on purpose (D-264): AppShell's skip
    // link and main, the hidden words, the icons and the spinner, and RefusedState, which is the kit's notice. A kit cannot have
    // drawn them; the class is ui's on ui's markup. A closed list: test/kit-class-blocks.test.ts holds it equal to what the blocks
    // render outside an island. Selectors only, no quotes (the test reads them from this function's text).
    const BLOCK_PARTS = [
        'a.skip',
        'main#main.wrap',
        'caption.visually-hidden',
        'span.visually-hidden',
        'svg.icon',
        'span.spinner',
        '[data-slot=refused-state].notice.warning',
        '[data-slot=refused-state] > span.icon',
        '[data-slot=refused-state] > .notice-body',
        '[data-slot=refused-state] > .notice-body > .notice-title',
    ].join(', ');
    for (const [c, e] of classHits) {
        // the elements that wear the class: a hit itself, or the nearest ancestor of a hit that wears it (".notice > p" reaches the p; the .notice is the kit's), inside the kit
        const wearing = [
            ...new Set([...e.els]
                .map((el) => el.closest('.' + CSS.escape(c)))
                .filter((w) => w !== null && w.closest('[data-kit]') !== null && !w.matches(BLOCK_PARTS))),
        ];
        if (wearing.length === 0)
            continue;
        const first = wearing[0];
        const r = first.getBoundingClientRect();
        out.push({
            rule: 'kit-class',
            advisory: true,
            selector: path(first),
            message: `uses ui's class .${c} outside a data-forspring-ui island (ui's rule "${e.part.replace(/\s+/g, ' ').slice(0, 100)}", layer ${e.layer}), ${wearing.length} element${wearing.length === 1 ? '' : 's'}`,
            expected: "if it is the kit's own class, rename it; if it is ui's, wrap the markup in a data-forspring-ui island",
            note: "ui cannot tell a kit's own class from its own by name (D-117; the .go collision was one)",
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
        });
    }
    return out;
}
/**
 * control-wrap: a button's label stays on one or two lines; a primary action's on one. A label on three lines (a phone's
 * "Anmod om adgang", 3 Dec) or a primary button on two reads as broken. A primary action: drawn in the page's --primary colour,
 * or marked so (`.primary`, a shadcn `data-variant="default"`), or a filled link. A link counts when it draws as a button (a fill of
 * its own or a border on four sides, and side padding), as a site's "Anmod om adgang" call to action does. Lines are read
 * from the label's own line boxes: the most lines any one run of text takes, so a row built of parts (a name over a role, ui's
 * org picker) is not a wrap (D-116), and aria-hidden decoration (a monogram, an icon) is no text.
 */
export function controlWrap(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the page's --primary as a computed colour, to compare backgrounds with
    let primary = '';
    const probe = document.createElement('span');
    probe.style.color = 'var(--primary)';
    document.body.appendChild(probe);
    if (getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() !== '')
        primary = getComputedStyle(probe).color;
    probe.remove();
    const out = [];
    const opaque = (c) => c !== '' && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);
    for (const c of root.querySelectorAll('button, a[href], [role="button"], input[type="submit"], input[type="button"]')) {
        if (out.length >= 20)
            break;
        if (!c.checkVisibility({ visibilityProperty: true }))
            continue;
        // a link counts when it draws as a button: a fill of its own, or a border on four sides, and side padding
        const ls = getComputedStyle(c);
        const filledLink = c.matches('a') &&
            opaque(ls.backgroundColor) &&
            ls.backgroundColor !== getComputedStyle(c.parentElement ?? c).backgroundColor;
        if (c.matches('a') && !c.matches('.button, .btn')) {
            const boxed = ['top', 'right', 'bottom', 'left'].every((s) => parseFloat(ls.getPropertyValue(`border-${s}-width`)) >= 1);
            if (!((filledLink || boxed) && parseFloat(ls.paddingLeft) >= 8))
                continue;
        }
        const text = (c instanceof HTMLInputElement ? c.value : (c.textContent ?? ''))
            .replace(/\s+/g, ' ')
            .trim();
        if (!/[\p{L}\p{N}]/u.test(text) || [...text].length < 2)
            continue;
        const cr = c.getBoundingClientRect();
        if (cr.width <= 1 || cr.height <= 1)
            continue;
        if (c.matches('.icon-only'))
            continue;
        let lines = 1;
        if (!(c instanceof HTMLInputElement)) {
            // how far the label WRAPS: the most lines any one run of visible text takes (its line boxes, one line per band of
            // vertical overlap). A row built of parts (a name over a role, D-116) is not a wrap; a monogram or an icon
            // (aria-hidden) and a screen-reader-only label are not text a reader sees wrapping.
            const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
            for (let n = tw.nextNode(); n; n = tw.nextNode()) {
                const parent = n.parentElement;
                if (!parent || !/\S/.test(n.nodeValue ?? ''))
                    continue;
                if (parent.closest('[aria-hidden="true"]') || parent.matches('.visually-hidden, .sr-only'))
                    continue;
                const pr = parent.getBoundingClientRect();
                if (pr.width <= 1 || pr.height <= 1)
                    continue;
                const range = document.createRange();
                range.selectNodeContents(n);
                const bands = [];
                for (const x of range.getClientRects()) {
                    if (x.width <= 0 || x.height <= 0)
                        continue;
                    const mid = (x.top + x.bottom) / 2;
                    const band = bands.find((b) => mid >= b.top && mid <= b.bottom);
                    if (band) {
                        band.top = Math.min(band.top, x.top);
                        band.bottom = Math.max(band.bottom, x.bottom);
                    }
                    else
                        bands.push({ top: x.top, bottom: x.bottom });
                }
                lines = Math.max(lines, bands.length);
            }
        }
        const cs = getComputedStyle(c);
        // primary: marked so, drawn in --primary, or a filled link (a call to action like "Anmod om adgang")
        const isPrimary = c.matches('.primary, [data-variant="default"]') ||
            (primary !== '' && cs.backgroundColor === primary) ||
            filledLink;
        const limit = isPrimary ? 1 : 2;
        if (lines <= limit)
            continue;
        out.push({
            rule: 'control-wrap',
            selector: path(c),
            message: `"${text.slice(0, 40)}" on ${lines} lines${isPrimary ? ', a primary action' : ''} (${r1(cr.width)}px wide)`,
            expected: isPrimary
                ? "a primary action's label on one line: a shorter label, or the button the row's width on a phone"
                : "a button's label on at most two lines: a shorter label, or room for it",
            note: 'a label wrapping onto many lines reads as a broken button (D-115)',
            rect: { x: r1(cr.x), y: r1(cr.y), width: r1(cr.width), height: r1(cr.height) },
        });
    }
    return out;
}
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
export function viewportSpacing(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const UNIT = /(?:^|[^\w.-])[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?([sld]?(?:vh|vw|vi|vb|vmin|vmax))(?![\w-])/i;
    const sides = [
        'top',
        'right',
        'bottom',
        'left',
        'block-start',
        'block-end',
        'inline-start',
        'inline-end',
    ];
    const LONG = ['margin', 'padding'].flatMap((p) => sides.map((s) => `${p}-${s}`));
    // shorthands first, so a longhand in the same block is set after them as the cascade would
    const PROPS = [
        'margin',
        'padding',
        'margin-block',
        'margin-inline',
        'padding-block',
        'padding-inline',
        ...LONG,
    ];
    const blocks = [];
    // custom properties declared with a viewport unit anywhere: a var() naming one may carry the unit in
    const viewportVars = new Set();
    const vars = (style) => {
        for (const name of [...style])
            if (name.startsWith('--') && UNIT.test(style.getPropertyValue(name)))
                viewportVars.add(name);
    };
    const walk = (list, parent) => {
        for (const r of [...list]) {
            if (r instanceof CSSStyleRule) {
                // a nested rule's selector is relative to its parent's: & is the parent, no & means a descendant
                const sel = parent === null
                    ? r.selectorText
                    : r.selectorText.includes('&')
                        ? r.selectorText.replaceAll('&', `:is(${parent})`)
                        : `:is(${parent}) ${r.selectorText}`;
                vars(r.style);
                blocks.push({
                    style: r.style,
                    selector: sel,
                    where: `rule "${r.selectorText.replace(/\s+/g, ' ').slice(0, 80)}"`,
                });
                if (r.cssRules?.length)
                    walk(r.cssRules, sel);
            }
            else if (r instanceof CSSImportRule) {
                try {
                    if (r.styleSheet)
                        walk(r.styleSheet.cssRules, parent);
                }
                catch {
                    // another origin's sheet
                }
            }
            else if (!(r instanceof CSSKeyframesRule) &&
                'cssRules' in r &&
                r.cssRules)
                walk(r.cssRules, parent);
        }
    };
    for (const sheet of [...document.styleSheets]) {
        try {
            walk(sheet.cssRules, null);
        }
        catch {
            // another origin's sheet cannot be read
        }
    }
    for (const el of root.querySelectorAll('[style]')) {
        const style = el.style;
        if (!style)
            continue;
        vars(style);
        blocks.push({ style, selector: null, where: 'style attribute', el });
    }
    const varNames = (v) => [...v.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
    const candidate = (v) => v !== '' && (UNIT.test(v) || varNames(v).some((n) => viewportVars.has(n)));
    // a var() resolved against the element's computed custom properties (computed values are substituted already)
    const resolve = (v, el) => {
        const cs = getComputedStyle(el);
        let out = v;
        for (let i = 0; i < 8 && out.includes('var('); i++) {
            const next = out.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/, (_m, name, fb) => cs.getPropertyValue(name).trim() || (fb ?? '').trim());
            if (next === out)
                break;
            out = next;
        }
        return out;
    };
    const inFlow = (el) => {
        if (el === document.documentElement || el === document.body || !el.parentElement)
            return false;
        if (el.matches('.visually-hidden, .sr-only') || !el.checkVisibility())
            return false;
        const cs = getComputedStyle(el);
        return (cs.display !== 'none' &&
            cs.display !== 'contents' &&
            cs.position !== 'absolute' &&
            cs.position !== 'fixed');
    };
    const seen = new Map();
    const hits = [];
    for (const b of blocks) {
        if (hits.length >= 40)
            break;
        const declared = PROPS.map((p) => [p, b.style.getPropertyValue(p)]).filter(([, v]) => candidate(v));
        if (declared.length === 0)
            continue;
        let els = [];
        if (b.selector === null)
            els = [b.el];
        else {
            if (b.selector.includes('::'))
                continue; // a pseudo-element is not an element of the page
            try {
                els = [...root.querySelectorAll(b.selector)];
            }
            catch {
                continue; // a selector this browser does not know
            }
        }
        for (const el of els) {
            if (hits.length >= 40)
                break;
            if (!inFlow(el))
                continue;
            // the declared values, resolved, set on a probe beside the element: a longhand whose value holds a viewport unit and whose px
            // equals the element's is the declaration in force
            const probe = document.createElement('div');
            probe.style.cssText = 'display:block;height:0;overflow:hidden;visibility:hidden;border:0';
            probe.style.fontSize = getComputedStyle(el).fontSize;
            for (const [p, v] of declared)
                probe.style.setProperty(p, resolve(v, el));
            el.parentElement.insertBefore(probe, el);
            const pcs = getComputedStyle(probe);
            const ecs = getComputedStyle(el);
            for (const l of LONG) {
                const spec = probe.style.getPropertyValue(l);
                const unit = UNIT.exec(spec)?.[1];
                if (!unit)
                    continue;
                const px = parseFloat(ecs.getPropertyValue(l));
                if (!(Math.abs(parseFloat(pcs.getPropertyValue(l)) - px) <= 0.5))
                    continue;
                const done = seen.get(el) ?? new Set();
                if (done.has(l))
                    continue;
                done.add(l);
                seen.set(el, done);
                // the declared text for this side: the longhand's own value when the block has one, else the longest shorthand it came from
                // (a shorthand holding a var() leaves its longhands empty in the CSSOM)
                const own = b.style.getPropertyValue(l).trim();
                const short = declared
                    .filter(([p]) => l.startsWith(p + '-'))
                    .sort((x, y) => y[0].length - x[0].length)[0];
                const text = own !== '' ? own : (short?.[1] ?? spec).trim();
                const resolved = resolve(text, el);
                const r = el.getBoundingClientRect();
                hits.push({
                    el,
                    finding: {
                        rule: 'viewport-spacing',
                        selector: path(el),
                        message: `${l} is ${r1(px)}px at this window, declared in ${unit.toLowerCase()}: "${text}"${resolved !== text ? ` = "${resolved}"` : ''} (${b.where})`,
                        expected: 'use a --space token (var(--space-4), var(--space-6) ...)',
                        note: 'spacing in a viewport unit changes with the window, not with the content (D-125)',
                        rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
                    },
                });
            }
            probe.remove();
        }
    }
    // in document order, so a report reads top to bottom
    hits.sort((a, b) => a.el === b.el
        ? 0
        : a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING
            ? -1
            : 1);
    return hits.slice(0, 20).map((h) => h.finding);
}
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
export function radiusConsistency(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the package's radius tokens (tokens/geometry.json radius.*, px; test/basics-measures.test.ts holds them equal): a page or a
    // region frame need not load tokens.css for the nearest token to be named
    // control first and the deprecated aliases (D-155: button and input, both the control's 3 px) last, so a tie names control
    const TOKENS = { control: 3, tile: 8, card: 6, panel: 10, button: 3, input: 3 };
    const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
    // a corner's logical longhand, for a horizontal, left-to-right box
    const LOGICAL = {
        'top-left': 'start-start',
        'top-right': 'start-end',
        'bottom-right': 'end-end',
        'bottom-left': 'end-start',
    };
    // the shorthand first, so a longhand in the same block is set after it as the cascade would
    const PROPS = [
        'border-radius',
        ...CORNERS.map((c) => `border-${LOGICAL[c]}-radius`),
        ...CORNERS.map((c) => `border-${c}-radius`),
    ];
    const blocks = [];
    // custom properties declared anywhere: a var() naming one is followed to its source text
    const customProps = new Set();
    const vars = (style) => {
        for (const name of [...style])
            if (name.startsWith('--'))
                customProps.add(name);
    };
    const walk = (list, parent) => {
        for (const r of [...list]) {
            if (r instanceof CSSStyleRule) {
                // a nested rule's selector is relative to its parent's: & is the parent, no & means a descendant
                const sel = parent === null
                    ? r.selectorText
                    : r.selectorText.includes('&')
                        ? r.selectorText.replaceAll('&', `:is(${parent})`)
                        : `:is(${parent}) ${r.selectorText}`;
                vars(r.style);
                blocks.push({
                    style: r.style,
                    selector: sel,
                    where: `rule "${r.selectorText.replace(/\s+/g, ' ').slice(0, 80)}"`,
                });
                if (r.cssRules?.length)
                    walk(r.cssRules, sel);
            }
            else if (r instanceof CSSImportRule) {
                try {
                    if (r.styleSheet)
                        walk(r.styleSheet.cssRules, parent);
                }
                catch {
                    // another origin's sheet
                }
            }
            else if (!(r instanceof CSSKeyframesRule) &&
                'cssRules' in r &&
                r.cssRules)
                walk(r.cssRules, parent);
        }
    };
    for (const sheet of [...document.styleSheets]) {
        try {
            walk(sheet.cssRules, null);
        }
        catch {
            // another origin's sheet cannot be read
        }
    }
    for (const el of root.querySelectorAll('[style]')) {
        const style = el.style;
        if (!style)
            continue;
        vars(style);
        blocks.push({ style, selector: null, where: 'style attribute', el });
    }
    // a var() resolved against the element's computed custom properties (computed values are substituted already)
    const resolve = (v, el) => {
        const cs = getComputedStyle(el);
        let out = v;
        for (let i = 0; i < 8 && out.includes('var('); i++) {
            const next = out.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/, (_m, name, fb) => cs.getPropertyValue(name).trim() || (fb ?? '').trim());
            if (next === out)
                break;
            out = next;
        }
        return out;
    };
    const applies = (b, el) => {
        if (b.selector === null)
            return b.el === el;
        if (b.selector.includes('::'))
            return false; // a pseudo-element is not an element of the page
        try {
            return el.matches(b.selector);
        }
        catch {
            return false; // a selector this browser does not know
        }
    };
    // true when a declared value is made of --radius-* tokens, 0 and plain numbers only (calc(var(--radius-card) * 2) is); a var() of
    // another custom property is followed to the declaration the element inherits, or to its fallback when the property has no value
    const tokenOnly = (text, el, depth) => {
        if (depth > 8)
            return true;
        let rest = text;
        for (let at = rest.indexOf('var('); at >= 0; at = rest.indexOf('var(')) {
            let open = 0;
            let end = -1;
            for (let j = at + 3; j < rest.length; j++) {
                if (rest[j] === '(')
                    open++;
                else if (rest[j] === ')' && --open === 0) {
                    end = j;
                    break;
                }
            }
            if (end < 0)
                return true;
            const inner = rest.slice(at + 4, end);
            const comma = inner.indexOf(',');
            const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
            const fallback = comma < 0 ? null : inner.slice(comma + 1);
            if (!name.startsWith('--radius-')) {
                let ok = null;
                for (let e = el; e && ok === null && customProps.has(name); e = e.parentElement) {
                    const here = blocks.filter((b) => b.style.getPropertyValue(name) !== '' && applies(b, e));
                    if (here.length === 0)
                        continue;
                    // the one in force: its value, resolved, is the element's computed value (a rule in an @media that does not apply is not)
                    const computed = getComputedStyle(e).getPropertyValue(name).trim();
                    const live = here.filter((b) => resolve(b.style.getPropertyValue(name).trim(), e) === computed);
                    ok = tokenOnly((live.at(-1) ?? here.at(-1)).style.getPropertyValue(name), e, depth + 1);
                }
                if (ok === null)
                    ok =
                        getComputedStyle(el).getPropertyValue(name).trim() === ''
                            ? fallback === null || tokenOnly(fallback, el, depth + 1)
                            : true;
                if (!ok)
                    return false;
            }
            rest = `${rest.slice(0, at)} 0 ${rest.slice(end + 1)}`;
        }
        return ![...rest.matchAll(/(?:^|[^\w.-])([+-]?(?:\d*\.)?\d+)(%|[a-z]+)/gi)].some((m) => parseFloat(m[1]) !== 0);
    };
    const visible = (c) => c !== '' && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);
    const CONTROL = 'button, input, select, textarea, summary, label, option, .button, nav a, [aria-current], [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="menuitem"], [role="option"]';
    const NOT_SURFACE = 'html, body, img, svg, video, canvas, picture, iframe, object, embed, hr, progress, meter, td, th, tr, thead, tbody, tfoot, caption, [role="img"], .tag, .chip, .badge, .pill, .avatar, [data-slot="badge"], [data-slot="avatar"]';
    // what a control group holds: pressable controls, not links (a nav card of links is a surface)
    const GROUPED = 'button, input, select, textarea, .button, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"]';
    const PHRASING = 'span, strong, em, b, i, small, code, kbd, abbr, br, wbr, svg, svg *, img';
    const ground = (el) => {
        for (let e = el.parentElement; e; e = e.parentElement) {
            const bg = getComputedStyle(e).backgroundColor;
            if (visible(bg))
                return bg;
        }
        return 'rgb(255, 255, 255)';
    };
    const surfaces = [];
    const docWidth = document.documentElement.clientWidth;
    for (const el of root.querySelectorAll('*')) {
        if (el.matches(NOT_SURFACE) || el.closest(CONTROL))
            continue;
        // a link that holds words only (no block of its own inside) is a link drawn as a button, a control; a card that is a link is not
        // a box that holds pressable controls only (a segmented control, a button group) is part of them
        if (el.children.length > 0 && [...el.children].every((c) => c.matches(GROUPED)))
            continue;
        const link = el.closest('a');
        if (link && [...link.querySelectorAll('*')].every((c) => c.matches(PHRASING)))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        // a mark, a tag or a rule is not a surface; nor is a band as wide as its document, whose corners do not show
        if (rect.width < 48 || rect.height < 32 || rect.width >= docWidth - 1)
            continue;
        const cs = getComputedStyle(el);
        const border = ['top', 'right', 'bottom', 'left'].every((s) => parseFloat(cs.getPropertyValue(`border-${s}-width`)) >= 1 &&
            !/none|hidden/.test(cs.getPropertyValue(`border-${s}-style`)) &&
            visible(cs.getPropertyValue(`border-${s}-color`)));
        const shadow = cs.boxShadow !== 'none' && cs.boxShadow.split(/,(?![^(]*\))/).some((s) => !/inset/.test(s));
        const fill = (visible(cs.backgroundColor) && cs.backgroundColor !== ground(el)) ||
            cs.backgroundImage !== 'none';
        if (!border && !shadow && !fill)
            continue;
        const corners = CORNERS.map((c) => cs.getPropertyValue(`border-${c}-radius`));
        // the drawn radius: the largest corner, a percentage of the shorter side, never more than half of it (a pill's 999px)
        const half = Math.min(rect.width, rect.height) / 2;
        const radius = Math.max(...corners.map((v) => Math.min(half, v.trim().endsWith('%') ? (parseFloat(v) / 100) * half * 2 : parseFloat(v) || 0)));
        let layer = null;
        for (let e = el; e && !layer; e = e.parentElement) {
            const ps = getComputedStyle(e).position;
            // a dialog floats over the page by meaning, even where a page draws one in flow
            if (ps === 'absolute' ||
                ps === 'fixed' ||
                e.matches('dialog, [role="dialog"], [role="alertdialog"], [popover]'))
                layer = e;
        }
        surfaces.push({ el, rect, corners, radius, layer });
    }
    const hits = [];
    // LITERAL: the blocks that declare a radius, by the elements they reach
    const reach = new Map();
    for (const b of blocks) {
        if (!PROPS.some((p) => b.style.getPropertyValue(p) !== ''))
            continue;
        let els = [];
        if (b.selector === null)
            els = [b.el];
        else {
            if (b.selector.includes('::'))
                continue;
            try {
                els = [...root.querySelectorAll(b.selector)];
            }
            catch {
                continue;
            }
        }
        for (const el of els)
            reach.set(el, [...(reach.get(el) ?? []), b]);
    }
    for (const s of surfaces) {
        const mine = reach.get(s.el);
        if (!mine || s.radius === 0)
            continue;
        const { el } = s;
        // each block's declared values, resolved, set on a probe beside the element: a corner whose value equals the element's is the
        // declaration in force for that corner
        const probe = document.createElement('div');
        const font = getComputedStyle(el).fontSize;
        let literal = null;
        const ok = new Set();
        el.parentElement.insertBefore(probe, el);
        for (const b of mine) {
            probe.style.cssText = 'display:block;height:0;overflow:hidden;visibility:hidden;border:0';
            probe.style.fontSize = font;
            for (const p of PROPS) {
                const v = b.style.getPropertyValue(p);
                if (v !== '')
                    probe.style.setProperty(p, resolve(v, el));
            }
            const pcs = getComputedStyle(probe);
            CORNERS.forEach((c, i) => {
                const want = s.corners[i];
                if (parseFloat(want) === 0 || ok.has(c))
                    return;
                const text = (b.style.getPropertyValue(`border-${c}-radius`) ||
                    b.style.getPropertyValue(`border-${LOGICAL[c]}-radius`) ||
                    b.style.getPropertyValue('border-radius')).trim();
                if (text === '')
                    return;
                const got = pcs.getPropertyValue(`border-${c}-radius`);
                const same = got === want ||
                    (got.endsWith('px') &&
                        want.endsWith('px') &&
                        Math.abs(parseFloat(got) - parseFloat(want)) <= 0.5);
                if (!same)
                    return;
                if (tokenOnly(text, el, 0))
                    ok.add(c);
                else if (!literal || literal.corner === c)
                    literal = { corner: c, text, where: b.where };
            });
        }
        probe.remove();
        const found = literal;
        if (!found || ok.has(found.corner))
            continue;
        const value = s.corners[CORNERS.indexOf(found.corner)].split(' ')[0];
        const px = parseFloat(value);
        const [name, at] = Object.entries(TOKENS).reduce((best, t) => Math.abs(t[1] - px) < Math.abs(best[1] - px) ? t : best);
        const resolved = resolve(found.text, el);
        hits.push({
            el,
            finding: {
                rule: 'radius-consistency',
                selector: path(el),
                message: `border-radius is ${value.endsWith('px') ? `${r1(px)}px` : value}, declared "${found.text}"${resolved !== found.text ? ` = "${resolved}"` : ''} (${found.where}); the nearest token is --radius-${name} (${at}px)`,
                expected: 'use var(--radius-card) (or the --radius-* token of that role)',
                note: "a literal radius drifts from the family's four (3, 6, 8, 10 px) and from the surfaces beside it (D-130)",
                rect: {
                    x: r1(s.rect.x),
                    y: r1(s.rect.y),
                    width: r1(s.rect.width),
                    height: r1(s.rect.height),
                },
            },
        });
    }
    // SIDE BY SIDE
    const roleOf = (el) => /(panel|pane|card|menu|popover|dialog|notice|toast|sheet|drawer)/.exec(`${[...el.classList].join(' ')} ${el.tagName.toLowerCase()} ${el.getAttribute('role') ?? ''}`)?.[1] ?? null;
    const tokenOf = (role) => role === null ? null : /panel|dialog|sheet|drawer/.test(role) ? 'panel' : 'card';
    // peers share the surface that encloses them (or none): an inner box is never set against a surface of another box, a card's
    // tile against the next card's own corners (found on the brand guide, 7 Dec)
    const surfaceEls = new Set(surfaces.map((x) => x.el));
    const outerOf = (el) => {
        for (let p = el.parentElement; p; p = p.parentElement)
            if (surfaceEls.has(p))
                return p;
        return null;
    };
    const outers = new Map(surfaces.map((x) => [x.el, outerOf(x.el)]));
    for (let i = 0; i < surfaces.length; i++) {
        for (let j = i + 1; j < surfaces.length; j++) {
            const a = surfaces[i];
            const b = surfaces[j];
            if (Math.abs(a.radius - b.radius) <= 0.5 ||
                a.layer !== b.layer ||
                a.el.contains(b.el) ||
                b.el.contains(a.el))
                continue;
            if (outers.get(a.el) !== outers.get(b.el))
                continue;
            const rows = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
            const cols = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
            const relation = a.el.parentElement === b.el.parentElement && -rows <= 48 && -cols <= 48
                ? 'siblings in one layout'
                : rows > 0 && -cols <= 48
                    ? 'side by side in one row, within 48px'
                    : cols > 0 && -rows <= 48
                        ? 'one above the other in one column, within 48px'
                        : null;
            if (!relation)
                continue;
            const [ra, rb] = [roleOf(a.el), roleOf(b.el)];
            const [ta, tb] = [tokenOf(ra), tokenOf(rb)];
            const shared = ta === 'card' || tb === 'card' || (ta === null && tb === null) ? 'card' : (ta ?? tb);
            const [pa, pb] = [path(a.el), path(b.el)];
            hits.push({
                el: a.el,
                finding: {
                    rule: 'radius-consistency',
                    selector: pa,
                    message: `${r1(a.radius)}px${ra ? ` (${ra})` : ''}, beside ${pb} at ${r1(b.radius)}px${rb ? ` (${rb})` : ''}: ${relation}`,
                    expected: `one radius for both: var(--radius-${shared}) on ${pa} and on ${pb} (a box nested inside a surface may be smaller; side by side they match)`,
                    note: "two surfaces side by side with different corners read as two kits (Peter, a brand guide's side-nav card and hero panel, D-130)",
                    rect: {
                        x: r1(a.rect.x),
                        y: r1(a.rect.y),
                        width: r1(a.rect.width),
                        height: r1(a.rect.height),
                    },
                },
            });
        }
    }
    // in document order (a literal before its pair), so a report reads top to bottom
    hits.sort((a, b) => a.el === b.el
        ? 0
        : a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING
            ? -1
            : 1);
    return hits.slice(0, 20).map((h) => h.finding);
}
/**
 * measure (D-134): a block of running text sets at most 80 characters on a line. A block is a p, li, dd or blockquote laid out as
 * flow (a flex or grid li is a row of a list, not text), visible, of two lines or more (a line of one character or less does not
 * count; a single long line is a label, not reading). Its text is what sits in it through inline elements only (a nested block
 * is measured on its own; an inline-block such as a tag or button, and a control's words, are not text of the block). Read from
 * the rendered lines: one Range rect per character, a character below the line's bottom starts the next line, and a line counts
 * its drawn characters (spaces too; collapsed white space draws nothing). Not measured: anything in a control, a label, code or
 * pre, a table cell (a row is read across, not down), or a nav. One finding per block, with its longest line's count.
 */
export function measure(root = document) {
    const LIMIT = 80;
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const OUT_BLOCK = 'code, pre, kbd, samp, td, th, [role=cell], [role=gridcell], [role=rowheader], [role=columnheader], nav, button, label, summary, select, textarea, option, [role=button]';
    const OUT_TEXT = 'button, label, summary, select, textarea, option, input, [role=button]';
    const FLOW = new Set(['block', 'list-item', 'flow-root', 'inline-block']);
    const out = [];
    for (const el of root.querySelectorAll('p, li, dd, blockquote')) {
        if (out.length >= 20)
            break;
        if (el.closest(OUT_BLOCK))
            continue;
        const words = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (words.length <= LIMIT)
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const cs = getComputedStyle(el);
        if (!FLOW.has(cs.display))
            continue;
        const box = el.getBoundingClientRect();
        const size = parseFloat(cs.fontSize);
        // no proportional face sets 81 characters in less than a quarter em each
        if (box.width < (LIMIT + 1) * 0.25 * size)
            continue;
        const lines = [];
        let cur = null;
        const range = document.createRange();
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            let inline = true;
            for (let p = t.parentElement; p && p !== el; p = p.parentElement) {
                const d = getComputedStyle(p).display;
                if ((d !== 'inline' && d !== 'contents') || p.matches(OUT_TEXT)) {
                    inline = false;
                    break;
                }
            }
            if (!inline)
                continue;
            for (let i = 0; i < t.data.length; i++) {
                range.setStart(t, i);
                range.setEnd(t, i + 1);
                const rects = range.getClientRects();
                const x = rects[rects.length - 1];
                if (!x || x.width <= 0)
                    continue;
                if (!cur || (x.top + x.bottom) / 2 > cur.bottom) {
                    cur = { bottom: x.bottom, n: 0, text: '' };
                    lines.push(cur);
                }
                cur.n++;
                cur.text += t.data[i];
                cur.bottom = Math.max(cur.bottom, x.bottom);
            }
        }
        const real = lines.filter((l) => l.text.trim().length > 1);
        if (real.length < 2)
            continue;
        const longest = real.reduce((a, b) => (b.n > a.n ? b : a));
        if (longest.n <= LIMIT)
            continue;
        const start = longest.text.trim().replace(/"/g, "'");
        out.push({
            rule: 'measure',
            selector: path(el),
            message: `${longest.n} characters on the longest line (${real.length} lines, ${r1(size)}px text, ${Math.round(box.width)}px wide): "${start.length > 40 ? start.slice(0, 40).trimEnd() + '…' : start}"`,
            expected: `at most ${LIMIT} characters a line: put the text in .prose, or limit its width to var(--layout-measure)`,
            note: "a line much longer than about 65 characters is hard to follow back to the start of the next; ui's paragraphs and .prose stop at --layout-measure (D-134)",
            rect: { x: r1(box.x), y: r1(box.y), width: r1(box.width), height: r1(box.height) },
        });
    }
    return out;
}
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
export function rowActionSize(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the package's geometry (tokens/geometry.json control.height-small, control.touch, breakpoint.phone; test/basics-measures.test.ts
    // holds them equal): a region frame need not load tokens.css
    const GEOMETRY = { small: 32, touch: 44, phone: 560 };
    const CONTROL = 'button, a.button, a.btn, [role="button"], summary, [aria-haspopup]:not([aria-haspopup="false"])';
    const shown = (el) => {
        if (!el.checkVisibility({ visibilityProperty: true }))
            return false;
        const st = getComputedStyle(el);
        if (st.display === 'contents')
            return true;
        const b = el.getBoundingClientRect();
        return (b.width > 1.5 &&
            b.height > 1.5 &&
            !(st.position === 'absolute' && (st.clip !== 'auto' || st.clipPath !== 'none')));
    };
    const centre = (b) => (b.top + b.bottom) / 2;
    // a cell's visible words outside its controls: their line bands, merged over every text, each with its largest line-height
    const textOf = (cell) => {
        const texts = [];
        if (cell.nodeType === 3)
            texts.push(cell);
        else {
            const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
            while (w.nextNode())
                texts.push(w.currentNode);
        }
        const stop = cell.nodeType === 3 ? cell.parentElement : cell;
        const bands = [];
        for (const t of texts) {
            if (!/\S/.test(t.textContent ?? ''))
                continue;
            const parent = t.parentElement;
            if (!parent || !stop)
                continue;
            const control = parent.closest(CONTROL);
            if (control && stop.contains(control))
                continue;
            let hidden = false;
            for (let e = parent; e && !hidden; e = e === stop ? null : e.parentElement)
                hidden = !shown(e);
            if (hidden)
                continue;
            const cs = getComputedStyle(parent);
            const lh = cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.2 : parseFloat(cs.lineHeight);
            const range = document.createRange();
            range.selectNodeContents(t);
            for (const q of range.getClientRects()) {
                if (q.width <= 0 || q.height <= 0)
                    continue;
                const mid = centre(q);
                const band = bands.find((x) => mid >= x.top && mid <= x.bottom);
                if (band) {
                    band.top = Math.min(band.top, q.top);
                    band.bottom = Math.max(band.bottom, q.bottom);
                    band.lh = Math.max(band.lh, lh);
                }
                else
                    bands.push({ top: q.top, bottom: q.bottom, lh });
            }
        }
        if (bands.length === 0)
            return null;
        bands.sort((a, b) => a.top - b.top);
        const first = bands[0];
        const last = bands.at(-1);
        return { bands, top: centre(first) - first.lh / 2, bottom: centre(last) + last.lh / 2 };
    };
    const phone = matchMedia(`(max-width: ${GEOMETRY.phone}px)`).matches;
    const floor = phone ? GEOMETRY.touch : GEOMETRY.small;
    const out = [];
    for (const row of root.querySelectorAll('tr, li, [role="row"]')) {
        if (out.length >= 20)
            break;
        if (!shown(row))
            continue;
        const texts = [];
        const controls = [];
        for (const cell of row.matches('li') ? [...row.childNodes] : [...row.children]) {
            if (cell.nodeType !== 1 && cell.nodeType !== 3)
                continue;
            if (cell.nodeType === 1 && !shown(cell))
                continue;
            const words = textOf(cell);
            if (words) {
                texts.push(words);
                continue;
            }
            if (cell.nodeType !== 1)
                continue;
            const el = cell;
            // the cell's own controls: the outermost, shown
            const own = el.matches(CONTROL)
                ? [el]
                : [...el.querySelectorAll(CONTROL)].filter((c) => !(c.parentElement?.closest(CONTROL) && el.contains(c.parentElement.closest(CONTROL))));
            controls.push(...own.filter(shown));
        }
        if (texts.length === 0 || controls.length === 0)
            continue;
        const ref = texts.reduce((a, b) => (b.bands.length > a.bands.length ? b : a));
        const height = Math.max(...texts.map((t) => t.bottom - t.top));
        const top = Math.min(...texts.map((t) => t.top));
        const bottom = Math.max(...texts.map((t) => t.bottom));
        const line = ref.bands[0];
        const first = centre(line);
        const middle = (first + centre(ref.bands.at(-1))) / 2;
        const lines = ref.bands.length;
        const overhang = Math.max(0, floor - line.lh);
        const allowed = r1(height + overhang + 1);
        for (const c of controls) {
            if (out.length >= 20)
                break;
            const b = c.getBoundingClientRect();
            // beside the text: an action on a line of its own (a stacked row, a card's block) is laid out apart from it
            if (b.bottom <= top || b.top >= bottom)
                continue;
            const mid = centre(b);
            const big = b.height > allowed;
            const d = mid - first;
            const dm = mid - middle;
            const off = Math.min(Math.abs(d), Math.abs(dm)) > 2;
            if (!big && !off)
                continue;
            const label = ((c.textContent ?? '').replace(/\s+/g, ' ').trim() ||
                c.getAttribute('aria-label') ||
                c.getAttribute('title') ||
                '').slice(0, 30);
            const parts = [];
            if (big)
                parts.push(`${r1(b.height)}px tall; the row's text is ${lines === 1 ? 'one line' : `${lines} lines`} (line-height ${r1(line.lh)}px, ${r1(height)}px in all), so a control in the row is at most ${allowed}px (the text's height plus the ${phone ? "44px touch floor's" : "32px small button's"} ${r1(overhang)}px over one line, + 1)`);
            if (off)
                parts.push(`its centre is ${r1(Math.abs(d))}px ${d > 0 ? 'below' : 'above'} the centre of the row's first text line${lines > 1 ? ` and ${r1(Math.abs(dm))}px ${dm > 0 ? 'below' : 'above'} the middle of its text` : ''} (${r1(b.height)}px tall, line-height ${r1(line.lh)}px)`);
            out.push({
                rule: 'row-action-size',
                selector: path(c),
                message: `${label ? `"${label}" ` : ''}${parts.join('; ')}`,
                expected: "use the small button (class small) in rows, centred on the row's first text line or on the middle of its text (ui's cells are vertical-align: middle), never stuck to the cell's top",
                note: "a row's height comes from its content: a control taller than the row's text, or stuck to its cell's top, makes every row as tall as the button (a task table's \"Mark done\", D-135)",
                rect: { x: r1(b.x), y: r1(b.y), width: r1(b.width), height: r1(b.height) },
            });
        }
    }
    return out;
}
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
export function orphanGlyph(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const CONTROL = 'button, a.button, a.btn, [role="button"], summary, select, input, textarea, [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="menuitem"]';
    const shown = (el) => {
        if (!el.checkVisibility({ visibilityProperty: true }))
            return false;
        const st = getComputedStyle(el);
        if (st.display === 'contents')
            return true;
        const b = el.getBoundingClientRect();
        return (b.width > 1.5 &&
            b.height > 1.5 &&
            !(st.position === 'absolute' && (st.clip !== 'auto' || st.clipPath !== 'none')));
    };
    // one or two symbols: arrows, chevrons, triangles, the guillemets; not a currency sign, a letter, a digit or text punctuation
    const glyphText = (s) => {
        const t = s.replace(/[\s ]/g, '');
        const chars = [...t];
        return chars.length >= 1 &&
            chars.length <= 2 &&
            chars.every((ch) => /[‹›«»]/u.test(ch) || (/\p{S}/u.test(ch) && !/\p{Sc}/u.test(ch)))
            ? t
            : null;
    };
    const smallSvg = (el) => {
        if (!el.matches('svg') || (el.textContent ?? '').trim() !== '')
            return false;
        const b = el.getBoundingClientRect();
        return b.width > 1 && b.height > 1 && b.width <= 24 && b.height <= 24;
    };
    // the visible words of a node: how many parts (blocks of words, or a line break), their line bands (merged), the first line-height
    const words = (node) => {
        const texts = [];
        if (node.nodeType === 3)
            texts.push(node);
        else {
            const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
            while (w.nextNode())
                texts.push(w.currentNode);
        }
        const stop = node.nodeType === 3 ? node.parentElement : node;
        const bands = [];
        const blocks = new Set();
        let lh = 0;
        let text = '';
        for (const t of texts) {
            if (!/\S/.test(t.textContent ?? ''))
                continue;
            const parent = t.parentElement;
            if (!parent)
                continue;
            let hidden = false;
            for (let e = parent; e && !hidden; e = e === stop ? null : e.parentElement)
                hidden = !shown(e);
            if (hidden)
                continue;
            const range = document.createRange();
            range.selectNodeContents(t);
            let any = false;
            for (const q of range.getClientRects()) {
                if (q.width <= 0 || q.height <= 0)
                    continue;
                any = true;
                const mid = (q.top + q.bottom) / 2;
                const band = bands.find((x) => mid >= x.top && mid <= x.bottom);
                if (band) {
                    band.top = Math.min(band.top, q.top);
                    band.bottom = Math.max(band.bottom, q.bottom);
                }
                else
                    bands.push({ top: q.top, bottom: q.bottom });
            }
            if (!any)
                continue;
            // the block its words flow in: the nearest box between it and the node that is not inline (a flex item, a block, an inline-block)
            let block = node;
            for (let e = parent; e && node.nodeType === 1 && e !== node; e = e.parentElement) {
                const d = getComputedStyle(e).display;
                if (d !== 'inline' && d !== 'contents') {
                    block = e;
                    break;
                }
            }
            blocks.add(block);
            text += (text ? ' ' : '') + (t.textContent ?? '').replace(/\s+/g, ' ').trim();
            if (lh === 0) {
                const cs = getComputedStyle(parent);
                lh = cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.2 : parseFloat(cs.lineHeight);
            }
        }
        if (bands.length === 0)
            return null;
        const breaks = node.nodeType === 1
            ? [...node.querySelectorAll('br')].filter((br) => br.parentElement && shown(br.parentElement)).length
            : 0;
        bands.sort((a, b) => a.top - b.top);
        return { parts: blocks.size + breaks, bands, lh, text: text.slice(0, 40) };
    };
    const out = [];
    const push = (el, message) => {
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'orphan-glyph',
            selector: path(el),
            message,
            expected: 'keep link and glyph on one line (white-space: nowrap on the link cell)',
            note: 'an arrow in a column of its own, beside a link whose words wrap or on a line of its own, reads as a stray mark (a task table\'s "From meeting" link, D-135)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
        });
    };
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        if (el.closest(CONTROL) || el.matches('svg *, script, style, template, head, head *'))
            continue;
        // an ::after glyph: the element's own words are its text
        const after = getComputedStyle(el, '::after');
        const quoted = after.display !== 'none' ? /^"(.*)"$/s.exec(after.content) : null;
        const afterGlyph = quoted ? glyphText(quoted[1]) : null;
        if (afterGlyph) {
            if (!shown(el))
                continue;
            const w = words(el);
            if (w && w.parts === 1 && w.bands.length > 1)
                push(el, `"${afterGlyph}" (the ::after of ${path(el)}) beside "${w.text}", which wraps onto ${w.bands.length} lines`);
            continue;
        }
        // a glyph element: one or two symbols, a small svg, or an element that holds only a small svg
        let glyph = null;
        if (el.matches('svg')) {
            const p = el.parentElement;
            // an svg alone in its element: the element is the glyph
            if (smallSvg(el) &&
                !(p && p.children.length === 1 && (p.textContent ?? '').trim() === '' && !p.matches('body')))
                glyph = 'an icon';
        }
        else if (el.children.length === 0) {
            glyph = glyphText(el.textContent ?? '');
            if (glyph)
                glyph = `"${glyph}"`;
        }
        else if (el.children.length === 1 &&
            (el.textContent ?? '').trim() === '' &&
            smallSvg(el.children[0]))
            glyph = 'an icon';
        if (!glyph || !shown(el))
            continue;
        let s = el.previousSibling;
        while (s &&
            ((s.nodeType === 3 && !/\S/.test(s.textContent ?? '')) ||
                s.nodeType === 8 ||
                (s.nodeType === 1 && !shown(s))))
            s = s.previousSibling;
        if (!s || (s.nodeType !== 1 && s.nodeType !== 3))
            continue;
        // a glyph beside a glyph (a pair of arrows) is a run of marks, not a text
        if (glyphText(s.textContent ?? ''))
            continue;
        const w = words(s);
        if (!w || w.parts !== 1)
            continue;
        if (w.bands.length > 1) {
            push(el, `${glyph} beside "${w.text}", which wraps onto ${w.bands.length} lines`);
            continue;
        }
        // the glyph's own ink: a text glyph's Range rect, else its box
        let g = el.getBoundingClientRect();
        if (glyph !== 'an icon') {
            const range = document.createRange();
            range.selectNodeContents(el);
            g = [...range.getClientRects()].find((q) => q.width > 0 && q.height > 0) ?? g;
        }
        const band = w.bands[0];
        const d = (g.top + g.bottom) / 2 - (band.top + band.bottom) / 2;
        if (Math.abs(d) <= w.lh / 2 + 2)
            continue;
        push(el, `${glyph} ${r1(Math.abs(d))}px ${d > 0 ? 'below' : 'above'} the centre of the line of "${w.text}" before it, outside that line's box (line-height ${r1(w.lh)}px)`);
    }
    return out;
}
/**
 * button-gap (D-135): the controls of one row's action group (a row, its action cells and the controls beside its text as
 * row-action-size reads them: in a table row each action cell is a group, in a list row every action of the li is one) sit ui's
 * actions gap apart: each gap between two neighbours on one line (sorted by x, their boxes overlapping vertically) is
 * --rhythm-actions (8 px, rhythm.actions, D-41) within 1 px, so every gap of the group is the same. Each gap off it is reported on
 * the control after it, with the measured px and the group's other gaps. Runs in one document: ui-audit runs it in the page and in
 * each frame.
 */
export function buttonGap(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // ui's actions gap (tokens/geometry.json rhythm.actions; test/basics-measures.test.ts holds it equal)
    const ACTIONS = 8;
    const CONTROL = 'button, a.button, a.btn, [role="button"], summary, [aria-haspopup]:not([aria-haspopup="false"])';
    const shown = (el) => {
        if (!el.checkVisibility({ visibilityProperty: true }))
            return false;
        const st = getComputedStyle(el);
        if (st.display === 'contents')
            return true;
        const b = el.getBoundingClientRect();
        return (b.width > 1.5 &&
            b.height > 1.5 &&
            !(st.position === 'absolute' && (st.clip !== 'auto' || st.clipPath !== 'none')));
    };
    // a cell's visible words outside its controls: the top and bottom of their glyph boxes, or null when it has none (an action cell)
    const extent = (cell) => {
        const texts = [];
        if (cell.nodeType === 3)
            texts.push(cell);
        else {
            const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
            while (w.nextNode())
                texts.push(w.currentNode);
        }
        const stop = cell.nodeType === 3 ? cell.parentElement : cell;
        let top = Infinity;
        let bottom = -Infinity;
        for (const t of texts) {
            if (!/\S/.test(t.textContent ?? ''))
                continue;
            const parent = t.parentElement;
            if (!parent || !stop)
                continue;
            const control = parent.closest(CONTROL);
            if (control && stop.contains(control))
                continue;
            let hidden = false;
            for (let e = parent; e && !hidden; e = e === stop ? null : e.parentElement)
                hidden = !shown(e);
            if (hidden)
                continue;
            const range = document.createRange();
            range.selectNodeContents(t);
            for (const q of range.getClientRects()) {
                if (q.width <= 0 || q.height <= 0)
                    continue;
                top = Math.min(top, q.top);
                bottom = Math.max(bottom, q.bottom);
            }
        }
        return Number.isFinite(top) ? { top, bottom } : null;
    };
    const label = (c) => ((c.textContent ?? '').replace(/\s+/g, ' ').trim() ||
        c.getAttribute('aria-label') ||
        c.getAttribute('title') ||
        '').slice(0, 30);
    const out = [];
    for (const row of root.querySelectorAll('tr, li, [role="row"]')) {
        if (out.length >= 20)
            break;
        if (!shown(row))
            continue;
        const isLi = row.matches('li');
        const groups = [];
        let top = Infinity;
        let bottom = -Infinity;
        for (const cell of isLi ? [...row.childNodes] : [...row.children]) {
            if (cell.nodeType !== 1 && cell.nodeType !== 3)
                continue;
            if (cell.nodeType === 1 && !shown(cell))
                continue;
            const e = extent(cell);
            if (e) {
                top = Math.min(top, e.top);
                bottom = Math.max(bottom, e.bottom);
                continue;
            }
            if (cell.nodeType !== 1)
                continue;
            const el = cell;
            const own = (el.matches(CONTROL)
                ? [el]
                : [...el.querySelectorAll(CONTROL)].filter((c) => !(c.parentElement?.closest(CONTROL) && el.contains(c.parentElement.closest(CONTROL))))).filter(shown);
            if (own.length === 0)
                continue;
            if (isLi && groups.length)
                groups[0].push(...own);
            else
                groups.push(own);
        }
        if (!Number.isFinite(top))
            continue;
        for (const group of groups) {
            // beside the text only (row-action-size's rule): an action on a line of its own is laid out apart from it
            const boxes = group
                .map((el) => ({ el, b: el.getBoundingClientRect() }))
                .filter((x) => x.b.bottom > top && x.b.top < bottom)
                .sort((a, b) => a.b.left - b.b.left);
            const gaps = [];
            for (let i = 1; i < boxes.length; i++) {
                const a = boxes[i - 1];
                const b = boxes[i];
                // neighbours on one line: their boxes overlap vertically, and do not overlap sideways
                if (Math.min(a.b.bottom, b.b.bottom) - Math.max(a.b.top, b.b.top) <= 0 ||
                    b.b.left < a.b.right - 0.5)
                    continue;
                gaps.push({ a: a.el, b: b.el, gap: b.b.left - a.b.right, rect: b.b });
            }
            for (const g of gaps) {
                if (out.length >= 20)
                    break;
                if (Math.abs(g.gap - ACTIONS) <= 1)
                    continue;
                const others = gaps.filter((x) => x !== g).map((x) => `${r1(x.gap)}px`);
                out.push({
                    rule: 'button-gap',
                    selector: path(g.b),
                    message: `${r1(g.gap)}px after "${label(g.a)}" (${path(g.a)})${others.length ? `; the group's other gaps: ${others.join(', ')}` : ''}`,
                    expected: `the actions gap, ${ACTIONS}px (--rhythm-actions), between every two controls of a row's action group: one .actions group, no margins of their own`,
                    note: 'uneven or tiny gaps between a row\'s buttons read as one broken control (a task table\'s "Mark done" and "…", D-135)',
                    rect: {
                        x: r1(g.rect.x),
                        y: r1(g.rect.y),
                        width: r1(g.rect.width),
                        height: r1(g.rect.height),
                    },
                });
            }
        }
    }
    return out;
}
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
export function hitArea(root = document) {
    // D-144: was this element drawn by the platform? Inside the kit's bar or one of its overlay parts, under a data-platform-* mark, or (for a
    // control) a kit class on it and no class that is not the kit's. Class names of the kit only, never a product's; self-contained, because
    // ui-audit sends this function's source into the page.
    const KIT_PARTS = 'header.bar, .bar-inner, .sheet, .dialog, .help-panel, .notice, .chip-row, .filter-groups, .menu-panel, .tab-list';
    const KIT_CLASSES = new Set([
        'button',
        'ghost',
        'danger',
        'success',
        'warning',
        'critical',
        'small',
        'wide',
        'icon-only',
        'row-menu',
        'bare',
        'bar-item',
        'page-menu',
        'help-trigger',
        'chip',
        'tag',
        'badge',
        'switch',
        'org-mark',
        'menu-item',
        'menu-item-danger',
        'tab',
    ]);
    const platformDrawn = (el) => {
        if (el.closest(KIT_PARTS))
            return true;
        for (let n = el; n; n = n.parentElement)
            for (const a of n.attributes)
                if (a.name.startsWith('data-platform'))
                    return true;
        const classes = [...el.classList];
        return classes.length > 0 && classes.every((c) => KIT_CLASSES.has(c));
    };
    const r1 = (n) => Math.round(n * 10) / 10;
    const FLOOR = 44; // tokens/geometry.json control.touch; test/basics-measures.test.ts holds them equal
    const PHONE = 560; // breakpoint.phone
    // a box a few px under the floor (a 41 px wide button, or a 32 px one whose hit area stops short of the middle of the 8 px gap: 38) is not a miss: the probes sit SLACK px inside each edge of the 44 px square
    const SLACK = 4;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const touch = matchMedia(`(max-width: ${PHONE}px)`).matches || matchMedia('(pointer: coarse)').matches;
    if (!touch)
        return [];
    const CONTROL = 'button, a.button, a.btn, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="switch"], [role="tab"], [role="menuitem"]';
    const out = [];
    const startX = window.scrollX;
    const startY = window.scrollY;
    const own = (hit, el) => {
        if (!hit)
            return false;
        if (el.contains(hit) || (hit.contains(el) && hit.matches('label, summary, button, a')))
            return true;
        const label = el.labels;
        if (label)
            for (const l of label)
                if (l.contains(hit))
                    return true;
        return false;
    };
    const otherControl = (hit) => !!hit?.closest(`${CONTROL}, a[href], label`);
    const els = [...root.querySelectorAll(CONTROL)];
    for (const el of els) {
        if (out.length >= 20)
            break;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        if (el.disabled || el.closest('[inert]'))
            continue;
        const b0 = el.getBoundingClientRect();
        if (b0.width < 2 || b0.height < 2)
            continue;
        // a visually hidden input is the label's: the label is the control
        if (getComputedStyle(el).clip !== 'auto' || (b0.width <= 1.5 && b0.height <= 1.5))
            continue;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const b = el.getBoundingClientRect();
        if (b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth)
            continue;
        const cx = b.x + b.width / 2;
        const cy = b.y + b.height / 2;
        if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight)
            continue;
        const mid = document.elementFromPoint(cx, cy);
        // the centre is not this control's: covered, clipped or inert; not what the reader taps
        if (!own(mid, el))
            continue;
        const half = FLOOR / 2 - SLACK;
        const missed = [];
        for (const [dx, dy, name] of [
            [-half, 0, 'left'],
            [half, 0, 'right'],
            [0, -half, 'top'],
            [0, half, 'bottom'],
        ]) {
            const x = cx + dx;
            const y = cy + dy;
            if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight)
                continue; // past the window's edge: the screen ends there
            const hit = document.elementFromPoint(x, y);
            if (own(hit, el) || otherControl(hit))
                continue;
            missed.push(name);
        }
        if (missed.length === 0)
            continue;
        // an inline link in a run of text is exempt; a control is not inline
        if (el.matches('a') && getComputedStyle(el).display === 'inline')
            continue;
        if (el.matches('input[type="checkbox"], input[type="radio"]'))
            continue;
        const label = ((el.textContent ?? '').replace(/\s+/g, ' ').trim() ||
            el.getAttribute('aria-label') ||
            el.getAttribute('title') ||
            '').slice(0, 30);
        out.push({
            rule: 'hit-area',
            selector: path(el),
            message: `${label ? `"${label}" ` : ''}drawn ${r1(b.width)} x ${r1(b.height)}px; its hit area is under ${FLOOR}px on the ${missed.join(' and ')} (the ${FLOOR} x ${FLOOR}px around its centre is not its own there)`,
            expected: `a hit area of at least ${FLOOR} x ${FLOOR}px: ui's buttons get it from their ::after at 560px and under and on a coarse pointer; a control drawn in your own CSS needs min-height and min-width of var(--control-touch), or a ::after of that size`,
            note: 'a thumb is about 44px wide; a smaller target is missed, and the control beside it is hit instead (D-138)',
            rect: { x: r1(b.x), y: r1(b.y), width: r1(b.width), height: r1(b.height) },
            ...(platformDrawn(el) ? { platform: true } : {}),
        });
    }
    window.scrollTo(startX, startY);
    return out;
}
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
export function looksLikeControl(root = document) {
    // D-144: was this element drawn by the platform? Inside the kit's bar or one of its overlay parts, under a data-platform-* mark, or (for a
    // control) a kit class on it and no class that is not the kit's. Class names of the kit only, never a product's; self-contained, because
    // ui-audit sends this function's source into the page.
    const KIT_PARTS = 'header.bar, .bar-inner, .sheet, .dialog, .help-panel, .notice, .chip-row, .filter-groups, .menu-panel, .tab-list';
    const KIT_CLASSES = new Set([
        'button',
        'ghost',
        'danger',
        'success',
        'warning',
        'critical',
        'small',
        'wide',
        'icon-only',
        'row-menu',
        'bare',
        'bar-item',
        'page-menu',
        'help-trigger',
        'chip',
        'tag',
        'badge',
        'switch',
        'org-mark',
        'menu-item',
        'menu-item-danger',
        'tab',
    ]);
    const platformDrawn = (el) => {
        if (el.closest(KIT_PARTS))
            return true;
        for (let n = el; n; n = n.parentElement)
            for (const a of n.attributes)
                if (a.name.startsWith('data-platform'))
                    return true;
        const classes = [...el.classList];
        return classes.length > 0 && classes.every((c) => KIT_CLASSES.has(c));
    };
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const probe = document.createElement('span');
    probe.style.cssText =
        'position:absolute;visibility:hidden;border-radius:var(--radius-control, var(--radius-button, 3px))';
    document.body.append(probe);
    const buttonRadius = parseFloat(getComputedStyle(probe).borderTopLeftRadius) || 3;
    probe.remove();
    const CONTROL = 'button, a[href], a.button, input, select, textarea, summary, label, option, [role="button"], [role="switch"], [role="tab"], [role="menuitem"], [role="link"], [role="checkbox"], [role="radio"], [role="option"], [tabindex], [onclick]';
    const FLOATING = '[role="tooltip"], [role="dialog"], [role="menu"], [role="listbox"], dialog, [popover], code, kbd, samp, pre';
    const out = [];
    for (const el of root.querySelectorAll('body *')) {
        if (out.length >= 20)
            break;
        if (el.closest(CONTROL) || el.closest(FLOATING))
            continue;
        // a disabled step drawn as a span (ui's pagination) is a button's own stand-in, not a pretender
        if (el.matches('.button, [aria-disabled="true"]'))
            continue;
        // D-171: a box that holds only radio inputs and the labels of them (a segmented control) is a group of real controls, not a pretender
        if (el.querySelector('input[type="radio"]') &&
            [...el.children].every((c) => c.matches('input[type="radio"]') || (c.tagName === 'LABEL' && c.hasAttribute('for'))))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const st = getComputedStyle(el);
        const sides = [
            st.borderTopWidth,
            st.borderRightWidth,
            st.borderBottomWidth,
            st.borderLeftWidth,
        ].map(parseFloat);
        if (sides.some((w) => !(w >= 1)))
            continue;
        if ([st.borderTopStyle, st.borderRightStyle, st.borderBottomStyle, st.borderLeftStyle].some((v) => v === 'none' || v === 'hidden'))
            continue;
        const colours = [
            st.borderTopColor,
            st.borderRightColor,
            st.borderBottomColor,
            st.borderLeftColor,
        ];
        if (colours.every((c) => /rgba?\(.*,\s*0\)$/.test(c) || c === 'transparent'))
            continue;
        const radii = [
            st.borderTopLeftRadius,
            st.borderTopRightRadius,
            st.borderBottomRightRadius,
            st.borderBottomLeftRadius,
        ].map(parseFloat);
        if (radii.some((r) => Math.abs(r - buttonRadius) > 0.5))
            continue;
        const b = el.getBoundingClientRect();
        const em = parseFloat(st.fontSize) || 16;
        if (b.height > 48 || b.width > 12 * em || b.height < 8)
            continue;
        out.push({
            rule: 'looks-like-control',
            selector: path(el),
            message: `a ${el.tagName.toLowerCase()} that is no control is drawn as one: a ${r1(sides[0])}px border and a ${r1(radii[0])}px radius (the button's), ${r1(b.width)} x ${r1(b.height)}px`,
            expected: "a label or mark with no border and no button radius (ui's orgBadge() for an org's mark, .tag or .chip for a label), or a real button or link",
            note: "a box that looks like a button and does nothing teaches the reader to tap it (an org's mark beside its switcher, RCA D3, D-138)",
            rect: { x: r1(b.x), y: r1(b.y), width: r1(b.width), height: r1(b.height) },
            ...(platformDrawn(el) ? { platform: true } : {}),
        });
    }
    return out;
}
/**
 * bar-overlap (D-142): in the app bar no item's box overlaps another item's box, no item's drawn text (cut by the overflow of its own
 * ancestors, so an ellipsis cuts it) runs under another item, and no item runs past the window. Found from computed boxes alone, never
 * a class name of one product: at 320, 360, 390 and 1440 px a long app name beside a menu button, an org mark, an apps icon and the
 * person has to give way with an ellipsis, not sit under a button (the report of 9 Dec 2026). Always an error. Runs in one document.
 * The bar is `header.bar`, a `[role=banner]` or a page-level `header`; its row is `.bar-inner` when there is one, else the bar itself,
 * descending through a lone wrapper. The items are the row's children, a `display: contents` child replaced by its own children (ui's
 * help wrapper), left out when not drawn or out of flow (a menu panel).
 */
export function barOverlap(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    const bars = [...root.querySelectorAll('header.bar, [role="banner"], body > header')].filter((b, i, all) => !all.some((o) => o !== b && o.contains(b)));
    for (const bar of bars) {
        if (!bar.checkVisibility({ visibilityProperty: true }))
            continue;
        let row = bar.querySelector('.bar-inner') ?? bar;
        for (let n = 0; n < 3 &&
            row.children.length === 1 &&
            row.children[0].children.length > 1 &&
            !row.querySelector(':scope > .bar-inner'); n++)
            row = row.children[0];
        const flat = (el) => [...el.children].flatMap((c) => {
            const st = getComputedStyle(c);
            if (st.display === 'none')
                return [];
            if (st.display === 'contents')
                return flat(c);
            if (st.position === 'absolute' || st.position === 'fixed')
                return [];
            return [c];
        });
        const items = flat(row).flatMap((el) => {
            const box = el.getBoundingClientRect();
            // the text, as drawn: each text node's line boxes cut by every ancestor that clips (up to the item), the clipped-away rest does not count
            const text = [];
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            for (let t = walker.nextNode(); t; t = walker.nextNode()) {
                if (!(t.textContent ?? '').trim())
                    continue;
                const host = t.parentElement;
                if (!host ||
                    host.closest('[role="tooltip"], dialog, [popover], .visually-hidden') ||
                    !host.checkVisibility({ visibilityProperty: true }))
                    continue;
                let skip = false;
                for (let n = host; n && n !== el.parentElement; n = n.parentElement) {
                    const ps = getComputedStyle(n);
                    if (ps.position === 'absolute' ||
                        ps.position === 'fixed' ||
                        (parseFloat(ps.width) <= 2 && ps.overflow !== 'visible') ||
                        ps.clipPath !== 'none')
                        skip = true;
                }
                if (skip)
                    continue;
                const range = document.createRange();
                range.selectNodeContents(t);
                for (const rr of range.getClientRects()) {
                    let l = rr.left, r = rr.right, tp = rr.top, b = rr.bottom;
                    for (let n = host; n && n !== el.parentElement; n = n.parentElement) {
                        const ps = getComputedStyle(n);
                        if (ps.overflowX !== 'visible' || ps.overflowY !== 'visible') {
                            const nb = n.getBoundingClientRect();
                            if (ps.overflowX !== 'visible')
                                (l = Math.max(l, nb.left)), (r = Math.min(r, nb.right));
                            if (ps.overflowY !== 'visible')
                                (tp = Math.max(tp, nb.top)), (b = Math.min(b, nb.bottom));
                        }
                    }
                    if (r - l > 1 && b - tp > 1)
                        text.push(new DOMRect(l, tp, r - l, b - tp));
                }
            }
            return box.width > 0 || box.height > 0 || text.length ? [{ el, box, text }] : [];
        });
        const TOL = 1;
        const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > TOL &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > TOL;
        const name = (el) => ((el.textContent ?? '').replace(/\s+/g, ' ').trim() ||
            el.getAttribute('aria-label') ||
            el.tagName.toLowerCase()).slice(0, 24);
        const say = (a, how, b, expected) => {
            if (out.length >= 20)
                return;
            const ab = a.getBoundingClientRect();
            out.push({
                rule: 'bar-overlap',
                selector: path(a),
                message: `"${name(a)}" ${how}`,
                expected,
                note: 'a bar item under another is cut off or tapped by mistake; the app name gives way with an ellipsis and every control keeps its own box (D-142)',
                rect: {
                    x: r1(Math.min(ab.x, b.x)),
                    y: r1(Math.min(ab.y, b.y)),
                    width: r1(Math.max(ab.right, b.right) - Math.min(ab.x, b.x)),
                    height: r1(Math.max(ab.bottom, b.bottom) - Math.min(ab.y, b.y)),
                },
                error: true,
                platform: true,
            });
        };
        for (const a of items) {
            if (a.box.right > window.innerWidth + 0.5 || a.box.left < -0.5)
                say(a.el, `runs past the window (${r1(a.box.left)} to ${r1(a.box.right)}px in a ${window.innerWidth}px window)`, a.box, "every bar item inside the window: let the app name and the org name shrink with an ellipsis (min-width: 0), keep the controls' widths");
            for (const b of items) {
                if (a === b || a.el.contains(b.el) || b.el.contains(a.el))
                    continue;
                if (a.box.width > 0 &&
                    b.box.width > 0 &&
                    hit(a.box, b.box) &&
                    items.indexOf(a) < items.indexOf(b))
                    say(a.el, `and "${name(b.el)}" overlap (boxes ${r1(a.box.left)} to ${r1(a.box.right)}px and ${r1(b.box.left)} to ${r1(b.box.right)}px)`, b.box, 'no two bar items share a box: give each its width (flex: none) and let only the app name shrink');
                else if (a.text.some((t) => hit(t, b.box)) && !hit(a.box, b.box))
                    say(a.el, `draws its text under "${name(b.el)}"`, b.box, 'text that stops at its own box: overflow hidden, text-overflow ellipsis and min-width: 0 on the app name');
            }
        }
    }
    return out;
}
/**
 * bar-one-look (D-142): the controls in the app bar (buttons, summaries, a.button and role=button inside its items; plain links, fields and
 * the menus' panels are left out) all look the same: all drawn with a border or none of them. A border is a side of 1 px or more, in a
 * colour that shows and is not the box's own fill (a primary button is a fill, not a border). A bar with a boxed menu button, a boxed
 * org mark and a borderless apps icon reads as three looks in one bar (the report of 9 Dec 2026); ui's own are borderless at every
 * width: use `button({ bare: true })` or `.bar-item`. Found from computed styles alone. The minority is reported. Always an error.
 */
export function barOneLook(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    const bars = [...root.querySelectorAll('header.bar, [role="banner"], body > header')].filter((b, i, all) => !all.some((o) => o !== b && o.contains(b)));
    for (const bar of bars) {
        if (!bar.checkVisibility({ visibilityProperty: true }))
            continue;
        const controls = [
            ...bar.querySelectorAll('button, summary, a.button, [role="button"], .bar-item'),
        ].filter((c) => !c.closest('.bar-panel, dialog, [popover], [role="menu"], [role="tooltip"]') &&
            !c.parentElement?.closest('button, summary, a.button, [role=button]') &&
            c.checkVisibility({ visibilityProperty: true }) &&
            c.getBoundingClientRect().width > 0);
        const bordered = (c) => {
            const st = getComputedStyle(c);
            const sides = ['Top', 'Right', 'Bottom', 'Left'];
            return sides.some((s) => {
                const w = parseFloat(st[`border${s}Width`]);
                const colour = st[`border${s}Color`];
                return (w >= 1 &&
                    st[`border${s}Style`] !== 'none' &&
                    st[`border${s}Style`] !== 'hidden' &&
                    !/rgba?\(.*,\s*0\)$/.test(colour) &&
                    colour !== 'transparent' &&
                    colour !== st.backgroundColor);
            });
        };
        const drawn = controls.map((c) => ({ c, b: bordered(c) }));
        const boxed = drawn.filter((d) => d.b), plain = drawn.filter((d) => !d.b);
        if (boxed.length === 0 || plain.length === 0)
            continue;
        const minority = boxed.length <= plain.length ? boxed : plain;
        for (const { c } of minority) {
            if (out.length >= 20)
                break;
            const b = c.getBoundingClientRect();
            const label = ((c.textContent ?? '').replace(/\s+/g, ' ').trim() ||
                c.getAttribute('aria-label') ||
                c.tagName.toLowerCase()).slice(0, 24);
            out.push({
                rule: 'bar-one-look',
                selector: path(c),
                message: `"${label}" is ${boxed.length <= plain.length ? 'drawn with a border' : 'borderless'} where ${boxed.length <= plain.length ? plain.length : boxed.length} of the bar's ${drawn.length} controls are ${boxed.length <= plain.length ? 'borderless' : 'bordered'}`,
                expected: 'one look for every bar control: borderless (button({ bare: true }) or .bar-item), a muted wash on hover',
                note: 'a bar that mixes boxed and borderless controls reads as three looks in one row (D-142)',
                rect: { x: r1(b.x), y: r1(b.y), width: r1(b.width), height: r1(b.height) },
                error: true,
                platform: true,
            });
        }
    }
    return out;
}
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
export function controlRadius(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // The named exemption slot: a control whose corner a vendor's brand rules fix. Empty on purpose: Google's sign-in button (.gsi)
    // takes --radius-control, as Google's guidelines set no radius (D-155). A selector goes here only with a decision that names it.
    const EXEMPT = [];
    const CONTROL = 'button, a.button, a.chip, input, select, textarea, [role="button"]';
    const NOT_A_FIELD = ['hidden', 'checkbox', 'radio', 'range', 'color', 'image'];
    const MARK = '.tag, .badge, .avatar, [data-slot="badge"], [data-slot="avatar"]';
    // Round by design (D-217): a switch and a radio drawn on a button (shadcn's Switch and RadioGroupItem) are pills like the
    // kit's own .switch .track; they leave the group comparison too.
    const ROUND_BY_DESIGN = '[role="switch"], [role="radio"], [data-slot="switch"], [data-slot="radio-group-item"]';
    const probe = document.createElement('span');
    probe.style.cssText =
        'position:absolute;visibility:hidden;height:var(--control-height, 44px);border-radius:var(--radius-control, var(--radius-button, 3px))';
    document.body.append(probe);
    const pcs = getComputedStyle(probe);
    const token = parseFloat(pcs.borderTopLeftRadius) || 3;
    const controlHeight = parseFloat(pcs.height) || 44;
    probe.remove();
    const groups = new Map();
    const seen = new Set();
    for (const part of root.querySelectorAll(CONTROL)) {
        if (part.matches('input') &&
            NOT_A_FIELD.includes((part.getAttribute('type') ?? '').trim().toLowerCase()))
            continue;
        // A composite's parts drawn in one box ([data-control-box]: the multi-select's field, D-154) are one control, and the box is
        // its corner: the input inside has none, the chips' x buttons are round marks.
        const el = part.closest('[data-control-box]') ?? part;
        if (seen.has(el))
            continue;
        seen.add(el);
        if (el.closest(MARK) || el.parentElement?.closest(CONTROL))
            continue;
        if (el.matches(ROUND_BY_DESIGN))
            continue;
        if (EXEMPT.some((s) => el.matches(s)))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        if (!(rect.width >= 2 && rect.height >= 2))
            continue;
        if (!el.matches('textarea') && rect.height > controlHeight * 1.5)
            continue;
        const cs = getComputedStyle(el);
        // a visually hidden input is its label's: the label is what is drawn
        if (cs.clip && cs.clip !== 'auto')
            continue;
        const text = String(cs.borderTopLeftRadius ?? '').trim();
        const n = parseFloat(text);
        const value = Number.isFinite(n) ? (text.endsWith('%') ? (n / 100) * rect.width : n) : 0;
        const key = el.closest('.card, .panel, dialog, main') ?? el.closest('form');
        const list = groups.get(key) ?? [];
        list.push({ el, rect, value, text: text || '0px' });
        groups.set(key, list);
    }
    const out = [];
    // A pill control (D-217): a corner of at least half the height, or 999px, is a finding even alone or when every control is a pill.
    // It is left out of the group comparison below, so one fault gives one finding.
    for (const [key, all] of groups) {
        const list = all.filter((c) => {
            // a corner at the token is never a pill, however short the control (a 6 px grip, a dot pager)
            if (!(c.value >= c.rect.height / 2 - 0.5 || c.value >= 999) || c.value <= token + 0.5)
                return true;
            if (out.length < 20) {
                const label = ((c.el.textContent ?? '').replace(/\s+/g, ' ').trim() ||
                    c.el.getAttribute('aria-label') ||
                    c.el.tagName.toLowerCase()).slice(0, 30);
                out.push({
                    rule: 'control-radius',
                    selector: path(c.el),
                    message: `border-radius ${c.text} on ${path(c.el)} "${label}" draws a pill`,
                    expected: `var(--radius-control) (${r1(token)}px): a control is square-cornered; a pill is for read-only marks (.tag, .badge, an avatar)`,
                    note: 'one control corner across the suite (D-155, D-217)',
                    rect: {
                        x: r1(c.rect.x),
                        y: r1(c.rect.y),
                        width: r1(c.rect.width),
                        height: r1(c.rect.height),
                    },
                    error: true,
                });
            }
            return false;
        });
        groups.set(key, list);
    }
    for (const [key, list] of groups) {
        if (list.length < 2)
            continue;
        const near = (a, b) => Math.abs(a - b) <= 0.5;
        let ref = list[0];
        let best = -1;
        for (const c of list) {
            const count = list.filter((o) => near(o.value, c.value)).length;
            if (count > best ||
                (count === best && Math.abs(c.value - token) < Math.abs(ref.value - token) - 0.5)) {
                best = count;
                ref = c;
            }
        }
        for (const c of list) {
            if (out.length >= 20)
                break;
            if (near(c.value, ref.value))
                continue;
            out.push({
                rule: 'control-radius',
                selector: path(c.el),
                message: `border-radius ${c.text} beside ${path(ref.el)} at ${ref.text}: two control corners in ${key ? path(key) : 'the page'}`,
                expected: `one radius for every control in one form or container: var(--radius-control) (${r1(token)}px)`,
                note: 'a field above a button with another corner reads as two kits on one page; radius-consistency leaves controls out by design, so this is their guard (D-155)',
                rect: {
                    x: r1(c.rect.x),
                    y: r1(c.rect.y),
                    width: r1(c.rect.width),
                    height: r1(c.rect.height),
                },
                error: true,
            });
        }
    }
    return out;
}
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
export function controlHeight(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the kit's own control classes (components.css's button and field box lists, test/button-geometry.test.ts and
    // test/field-geometry.test.ts keep those): a control with any other class is the author's
    const KIT = new Set([
        'button',
        'ghost',
        'danger',
        'success',
        'warning',
        'critical',
        'small',
        'wide',
        'icon-only',
        'row-menu',
        'bare',
        'bar-item',
        'page-menu',
        'help-trigger',
        'chip',
        'switch',
        'gsi',
        'connect-copy',
        'org-picker-row',
        'tooltip-trigger',
        'strip-action',
    ]);
    const CONTROL = 'button, a.button, a.chip, input, select, textarea, [role="button"]';
    const NOT_A_FIELD = ['hidden', 'checkbox', 'radio', 'range', 'color', 'image'];
    const MARK = '.tag, .badge, .avatar, [data-slot="badge"], [data-slot="avatar"]';
    const probe = document.createElement('span');
    probe.style.cssText =
        'position:absolute;visibility:hidden;height:var(--control-height, 44px);width:var(--control-height-small, 32px)';
    document.body.append(probe);
    const pcs = getComputedStyle(probe);
    const control = parseFloat(pcs.height) || 44;
    const small = parseFloat(pcs.width) || 32;
    probe.remove();
    const groups = new Map();
    const seen = new Set();
    for (const part of root.querySelectorAll(CONTROL)) {
        if (part.matches('input') &&
            NOT_A_FIELD.includes((part.getAttribute('type') ?? '').trim().toLowerCase()))
            continue;
        if (part.matches('textarea'))
            continue;
        if (part.matches('select') &&
            (part.getAttribute('multiple') !== null || Number(part.getAttribute('size') ?? 0) > 1))
            continue;
        // A composite's parts drawn in one box ([data-control-box]: the multi-select's field, D-154) are one control: the box is its
        // height, and the box says it is the kit's. Chips wrapped to a second row make it a block (over 1.5 heights, below).
        const box = part.closest('[data-control-box]');
        const el = box ?? part;
        if (seen.has(el))
            continue;
        seen.add(el);
        if (el.closest(MARK) || el.parentElement?.closest(CONTROL))
            continue;
        // an org list's choice row (D-166) is a two-line list row, not a control box
        if (el.matches('.org-picker-row'))
            continue;
        if (!box && ![...el.classList].every((c) => KIT.has(c)))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        if (!(rect.width >= 2 && rect.height >= 2))
            continue;
        if (rect.height > control * 1.5)
            continue;
        const cs = getComputedStyle(el);
        if (cs.clip && cs.clip !== 'auto')
            continue;
        // the documented small variant: its class, or the small control's height
        if ([...el.classList].includes('small') || Math.abs(rect.height - small) <= 0.5)
            continue;
        const key = el.closest('.card, .panel, dialog, main') ?? el.closest('form');
        const list = groups.get(key) ?? [];
        list.push({ el, rect, value: rect.height });
        groups.set(key, list);
    }
    const out = [];
    for (const [key, list] of groups) {
        if (list.length < 2)
            continue;
        const near = (a, b) => Math.abs(a - b) <= 0.5;
        let ref = list[0];
        let best = -1;
        for (const c of list) {
            const count = list.filter((o) => near(o.value, c.value)).length;
            if (count > best ||
                (count === best && Math.abs(c.value - control) < Math.abs(ref.value - control) - 0.5)) {
                best = count;
                ref = c;
            }
        }
        for (const c of list) {
            if (out.length >= 20)
                break;
            if (near(c.value, ref.value))
                continue;
            out.push({
                rule: 'control-height',
                selector: path(c.el),
                message: `${r1(c.value)}px tall beside ${path(ref.el)} at ${r1(ref.value)}px: two control heights in ${key ? path(key) : 'the page'}`,
                expected: `one height for the controls in one form or container: var(--control-height) (${r1(control)}px), or the small variant (class small, var(--control-height-small), ${r1(small)}px)`,
                note: 'a 40 px button beside 44 px fields breaks the row and reads as another kit; controls share one box per size (D-14, D-155)',
                rect: {
                    x: r1(c.rect.x),
                    y: r1(c.rect.y),
                    width: r1(c.rect.width),
                    height: r1(c.rect.height),
                },
                error: true,
            });
        }
    }
    return out;
}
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
export function textWrap(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const HEADING = 'h1, h2, h3, h4, h5, h6, [role="heading"], .notice-title, .data-state-title, .dialog-title, .sheet-title, .approval-title';
    const RUNNING = 'p, li, dd, figcaption, blockquote';
    const OUTSIDE = 'code, pre, kbd, samp, textarea, [contenteditable], svg';
    // the text the element sets itself: its own text nodes and its inline children's, not a block child's (a li that holds a p)
    const ownText = (el) => {
        let text = '';
        for (const n of el.childNodes) {
            if (n.nodeType === 3)
                text += n.textContent ?? '';
            else if (n.nodeType === 1) {
                const c = n;
                if (c.matches(OUTSIDE))
                    continue;
                if (getComputedStyle(c).display.startsWith('inline'))
                    text += c.textContent ?? '';
            }
        }
        return text.replace(/\s+/g, ' ').trim();
    };
    const seen = new Set();
    const out = [];
    for (const el of root.querySelectorAll(`${HEADING}, ${RUNNING}`)) {
        if (out.length >= 20)
            break;
        if (el.closest(OUTSIDE))
            continue;
        if (el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const text = ownText(el);
        if (text.length < 12 || !/\s/.test(text))
            continue;
        const cs = getComputedStyle(el);
        if (cs.getPropertyValue('text-wrap-mode') === 'nowrap')
            continue;
        const heading = el.matches(HEADING);
        // text-wrap-style where the browser has it, the shorthand's own value where it does not
        const style = cs.getPropertyValue('text-wrap-style') || cs.getPropertyValue('text-wrap') || 'wrap';
        if (heading ? style === 'balance' : style === 'pretty' || style === 'balance')
            continue;
        const selector = path(el);
        const key = `${heading ? 'h' : 'p'} ${selector}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'text-wrap',
            selector,
            message: `${heading ? 'a heading' : 'running text'} <${el.tagName.toLowerCase()}> has text-wrap "${cs.getPropertyValue('text-wrap').trim() || style}" (text-wrap-style ${style}): its last line breaks where the window does`,
            expected: heading
                ? 'set text-wrap: balance (headings)'
                : 'set text-wrap: pretty (running text), or balance',
            note: 'a lone last word and lines of uneven length depend on the width, so the kit fixes it once instead of every page (D-162)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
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
export function noticeTouch(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const blockLevel = (el) => !getComputedStyle(el).display.startsWith('inline');
    const drawsBox = (el) => {
        const cs = getComputedStyle(el);
        const border = ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`)) > 0 &&
            cs.getPropertyValue(`border-${s.toLowerCase()}-style`) !== 'none' &&
            !/rgba?\([^)]*,\s*0\)$|^transparent$/.test(cs.getPropertyValue(`border-${s.toLowerCase()}-color`)));
        const fill = !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor);
        return border || fill;
    };
    const out = [];
    for (const el of root.querySelectorAll('.notice, .toast')) {
        if (out.length >= 20)
            break;
        if (el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const prev = el.previousElementSibling;
        if (!prev || !prev.checkVisibility({ visibilityProperty: true }))
            continue;
        const pos = getComputedStyle(prev).position;
        if (pos === 'absolute' || pos === 'fixed')
            continue;
        const b = el.getBoundingClientRect();
        const a = prev.getBoundingClientRect();
        if (b.height < 1 || a.height < 1)
            continue;
        // above it and over it: a sibling beside the notice in a row is not "the element above"
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        if (a.bottom > b.top + 1 || overlapX <= 0)
            continue;
        const gap = b.top - a.bottom;
        const touches = gap <= 1;
        const narrow = drawsBox(prev) && blockLevel(prev) && blockLevel(el) && Math.abs(b.width - a.width) > 1;
        if (!touches && !narrow)
            continue;
        const faults = [
            touches ? `touches it (gap ${r1(gap)}px)` : '',
            narrow ? `is ${r1(b.width)}px wide where it is ${r1(a.width)}px` : '',
        ].filter(Boolean);
        out.push({
            rule: 'notice-touch',
            selector: path(el),
            message: `the notice ${faults.join(' and ')}: it follows ${path(prev)}`,
            expected: `a gap of at least the flow step (var(--rhythm-flow)) under ${path(prev)}, and the container's width (inline-size 100%)`,
            note: "the kit's .notice does both itself (D-233), so a page whose CSS or markup overrides it, or a notice that is not the kit's, shows it as one glued, narrower strip",
            rect: { x: r1(b.x), y: r1(b.y), width: r1(b.width), height: r1(b.height) },
            error: true,
        });
    }
    return out;
}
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
export function stackedTouch(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the kit's rhythm steps (tokens/geometry.json rhythm.*, px; test/basics-measures.test.ts holds them equal)
    const STACK = 16;
    const CONTROL = 'button, a.button, a.btn, .button, .btn, [role="button"], [data-slot="button"], [aria-haspopup]:not([aria-haspopup="false"])';
    const CARDLIKE = '.card, .panel, [data-slot="card"], table, fieldset, .table-wrap, .notice';
    const FORM_CONTROL = 'input, select, textarea, button, summary, option, progress, meter, label';
    const NOT_STACK = 'nav, .bar, [role="navigation"], [role="banner"], [role="menu"], [role="listbox"], [role="tooltip"], [role="dialog"], [role="tablist"], [role="toolbar"], [role="group"], [role="radiogroup"], [role="list"], [role="table"], [role="grid"], [role="row"], [popover], dialog, details, .popover, .menu, .toast, .segmented, table, thead, tbody, tfoot, tr, ul, ol, dl, [data-kit]';
    const SKIP = 'script, style, template, hr, br, wbr, [role="separator"], [hidden]';
    const drawsBox = (el) => {
        const cs = getComputedStyle(el);
        const border = ['top', 'right', 'bottom', 'left'].some((s) => parseFloat(cs.getPropertyValue(`border-${s}-width`)) > 0 &&
            cs.getPropertyValue(`border-${s}-style`) !== 'none' &&
            !/rgba?\([^)]*,\s*0\)$|^transparent$/.test(cs.getPropertyValue(`border-${s}-color`)));
        return border || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor);
    };
    const inFlow = (el) => {
        if (el.matches(SKIP) || !el.checkVisibility({ visibilityProperty: true }))
            return false;
        const cs = getComputedStyle(el);
        if (/^(contents|none)/.test(cs.display) || cs.display === 'inline')
            return false;
        if (/absolute|fixed|sticky/.test(cs.position))
            return false;
        if (cs.float === 'left' || cs.float === 'right')
            return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1;
    };
    // a control, or a block with no box of its own whose last visible child is (one level down at a time, four at most): a row of actions
    const controlBlock = (el, depth = 0) => {
        if (el.matches(CONTROL))
            return true;
        if (depth >= 4 || el.matches(CARDLIKE) || drawsBox(el))
            return false;
        let last = null;
        for (let n = el.lastChild; n; n = n.previousSibling) {
            if (n.nodeType === 3) {
                if (/\S/.test(n.textContent ?? ''))
                    return false;
                continue;
            }
            if (n.nodeType !== 1)
                continue;
            const e = n;
            if (e.matches(SKIP) || !e.checkVisibility({ visibilityProperty: true }))
                continue;
            last = e;
            break;
        }
        return last !== null && controlBlock(last, depth + 1);
    };
    const isControl = (el) => el.matches(`${FORM_CONTROL}, ${CONTROL}`);
    const boxLike = (el) => el.matches(CARDLIKE) || (drawsBox(el) && !isControl(el));
    // two panels of different grounds and no border (a light and a dark swatch side by side, a split-tone figure) are one specimen
    const splitTone = (a, b) => {
        const [x, y] = [getComputedStyle(a), getComputedStyle(b)];
        const bordered = (c) => ['top', 'right', 'bottom', 'left'].some((s) => parseFloat(c.getPropertyValue(`border-${s}-width`)) > 0 &&
            c.getPropertyValue(`border-${s}-style`) !== 'none');
        return x.backgroundColor !== y.backgroundColor && !bordered(x) && !bordered(y);
    };
    // two full-bleed bands of different fills (a website's sections) touch by design (D-247)
    const viewW = document.documentElement.clientWidth;
    const fullBleed = (el) => {
        const q = el.getBoundingClientRect();
        return q.left <= 1 && q.right >= viewW - 1;
    };
    const bands = (a, b) => fullBleed(a) &&
        fullBleed(b) &&
        getComputedStyle(a).backgroundColor !== getComputedStyle(b).backgroundColor;
    const words = (el) => {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        return text === '' ? path(el) : `"${text.length > 28 ? text.slice(0, 27) + '…' : text}"`;
    };
    const out = [];
    const seen = new Set();
    for (const lower of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        const upper = lower.previousElementSibling;
        const parent = lower.parentElement;
        if (!upper || !parent || seen.has(lower))
            continue;
        if (parent.closest(NOT_STACK) || lower.matches(NOT_STACK))
            continue;
        if (!inFlow(lower) || !inFlow(upper))
            continue;
        const a = upper.getBoundingClientRect();
        const b = lower.getBoundingClientRect();
        const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const gap = Math.round((b.top - a.bottom) * 100) / 100;
        // one directly above the other: overlapping sideways, and not overlapping vertically
        if (across < 1 || gap < -1)
            continue;
        const upperControl = controlBlock(upper) && !upper.matches(CARDLIKE) && !drawsBox(upper);
        let why = null;
        if (upperControl && boxLike(lower) && gap < STACK - 1e-6)
            why = `a control is ${r1(gap)} px above a box`;
        else if (gap <= 1 &&
            !drawsBox(parent) &&
            !parent.matches('.card, .panel, [data-slot="card"]') &&
            boxLike(upper) &&
            boxLike(lower) &&
            !splitTone(upper, lower) &&
            !bands(upper, lower) &&
            !/^(inline)/.test(getComputedStyle(upper).display) &&
            !/^(inline)/.test(getComputedStyle(lower).display))
            why = `a box touches a box (${r1(gap)} px)`;
        if (why === null)
            continue;
        seen.add(lower);
        out.push({
            rule: 'stacked-touch',
            selector: path(lower),
            message: `${words(upper)} (${path(upper)}) and ${words(lower)} (${path(lower)}) are stacked with ${r1(gap)} px between them: ${why}`,
            expected: `at least --rhythm-stack (${STACK} px) between a control or an actions row and the box below it, and a gap between two boxes: --rhythm-stack 16, --rhythm-flow 24 or --rhythm-section 48`,
            note: 'a button or a box with nothing between it and the box under it reads as one broken piece; space the stack with gap or margin on --rhythm-* (D-240)',
            rect: {
                x: r1(Math.max(a.left, b.left)),
                y: r1(Math.min(a.bottom, b.top)),
                width: r1(across),
                height: r1(Math.abs(gap)),
            },
            error: true,
        });
    }
    // (3, D-278) the first drawn box in main (a card, notice, table frame or control) touches the bar above it, 0 to 3 px: the bar and
    // the box have different parents, so no pair above sees them. A full-bleed band (no border) under the bar is allowed (D-247); a page
    // whose body does not scroll (fit mode) is not read.
    const bar = root.querySelector('header.bar, .bar');
    const main = root.querySelector('main, [role="main"]');
    const noScroll = (el) => getComputedStyle(el).overflowY === 'hidden';
    if (out.length < 20 &&
        bar &&
        main &&
        !bar.contains(main) &&
        bar.checkVisibility({ visibilityProperty: true }) &&
        !noScroll(document.body) &&
        !noScroll(document.documentElement)) {
        const barBottom = bar.getBoundingClientRect().bottom;
        const first = [...main.querySelectorAll('*')].find((el) => inFlow(el) && (boxLike(el) || isControl(el)) && !el.closest('dialog, [popover]'));
        if (first) {
            const b = first.getBoundingClientRect();
            const gap = Math.round((b.top - barBottom) * 100) / 100;
            const cs = getComputedStyle(first);
            const bordered = ['top', 'right', 'bottom', 'left'].some((s) => parseFloat(cs.getPropertyValue(`border-${s}-width`)) > 0 &&
                cs.getPropertyValue(`border-${s}-style`) !== 'none');
            const band = fullBleed(first) && !bordered;
            if (gap >= -1 && gap <= 3 && !band) {
                out.push({
                    rule: 'stacked-touch',
                    selector: path(first),
                    message: `${words(bar)} (${path(bar)}) and ${words(first)} (${path(first)}) are stacked with ${r1(gap)} px between them: the first box of the page touches the bar`,
                    expected: `a gap under the bar of --page-top-gap (24 px) or more: the first box of main sits a --rhythm-* step below the bar, --rhythm-flow 24 or --rhythm-section 48`,
                    note: "the kit's page frame gives main its top gap; a page whose main has no padding (a data-kit frame, a reset of main's padding) needs the step from a --rhythm token (D-278)",
                    rect: {
                        x: r1(b.left),
                        y: r1(Math.min(barBottom, b.top)),
                        width: r1(b.width),
                        height: r1(Math.abs(gap)),
                    },
                    error: true,
                });
            }
        }
    }
    return out;
}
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
export function loneOffset(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const SKIP = 'script, style, template, hr, br, wbr, [role="separator"], [hidden]';
    // indented or inset on purpose: never the odd one of a stack
    const INSET = 'ul, ol, dl, menu, blockquote, pre, figure, details, dialog, aside, table, form, fieldset, input, select, textarea, button, img, svg, video, picture, canvas, iframe, nav, [role="dialog"], [role="group"], [role="list"], [role="region"], [data-kit]';
    const NOT_COLUMN = 'nav, [role="navigation"], [role="menu"], [role="listbox"], [role="tablist"], [role="toolbar"]';
    const inFlow = (el) => {
        if (el.matches(SKIP) || !el.checkVisibility({ visibilityProperty: true }))
            return false;
        const cs = getComputedStyle(el);
        if (/^(contents|none)/.test(cs.display) || cs.display === 'inline')
            return false;
        if (/absolute|fixed|sticky/.test(cs.position))
            return false;
        if (cs.float === 'left' || cs.float === 'right')
            return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1;
    };
    const drawsBox = (el) => {
        const cs = getComputedStyle(el);
        const border = ['top', 'right', 'bottom', 'left'].some((s) => parseFloat(cs.getPropertyValue(`border-${s}-width`)) > 0 &&
            cs.getPropertyValue(`border-${s}-style`) !== 'none' &&
            !/rgba?\([^)]*,\s*0\)$|^transparent$/.test(cs.getPropertyValue(`border-${s}-color`)));
        return border || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor);
    };
    const words = (el) => {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        return text === '' ? path(el) : `"${text.length > 28 ? text.slice(0, 27) + '…' : text}"`;
    };
    const out = [];
    for (const parent of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        if (parent.matches(SKIP) || parent.matches(NOT_COLUMN) || parent.closest(NOT_COLUMN))
            continue;
        const pcs = getComputedStyle(parent);
        if (!/^(block|flow-root|flex|inline-flex)$/.test(pcs.display))
            continue;
        const kids = [...parent.children].filter(inFlow);
        if (kids.length < 2)
            continue;
        const rects = kids.map((k) => k.getBoundingClientRect());
        const flexRow = /flex/.test(pcs.display) && /^row/.test(pcs.flexDirection);
        if (flexRow) {
            if (/baseline/.test(pcs.alignItems) || pcs.flexWrap !== 'nowrap')
                continue;
            // one line: every item overlaps the first one's vertical span
            const first = rects[0];
            if (!rects.every((r) => Math.min(r.bottom, first.bottom) - Math.max(r.top, first.top) > 1))
                continue;
            const own = kids.map((k) => /^(auto|normal)$/.test(getComputedStyle(k).alignSelf));
            const used = kids.map((_, i) => i).filter((i) => own[i]);
            if (used.length < 2)
                continue;
            const TOL = 1.5;
            const holds = (idx, f) => {
                const v = idx.map((i) => f(rects[i]));
                return Math.max(...v) - Math.min(...v) <= TOL;
            };
            // an icon or a mark beside a paragraph sits on the paragraph's FIRST line: the centre of an item's first
            // line, which for a box with one line (or no text) is its own centre
            const firstLine = (i) => {
                const el = kids[i];
                const r = rects[i];
                const cs = getComputedStyle(el);
                const lh = parseFloat(cs.lineHeight) || 1.2 * parseFloat(cs.fontSize);
                const hasText = (el.textContent ?? '').trim() !== '' && !el.matches('svg, img, canvas, video');
                return hasText && r.height > 1.6 * lh
                    ? r.top + parseFloat(cs.paddingTop) + lh / 2
                    : (r.top + r.bottom) / 2;
            };
            const holdsFirst = (idx) => {
                const v = idx.map(firstLine);
                return Math.max(...v) - Math.min(...v) <= 2;
            };
            const modes = [
                (r) => r.top,
                (r) => (r.top + r.bottom) / 2,
                (r) => r.bottom,
            ];
            const ok = (idx) => modes.some((f) => holds(idx, f)) || holdsFirst(idx);
            if (ok(used))
                continue;
            let odd = -1;
            if (used.length === 2) {
                // two items and no shared alignment: the one set lower is the odd one
                odd =
                    rects[used[1]].top >= rects[used[0]].top
                        ? used[1]
                        : used[0];
            }
            else {
                const causes = used.filter((i) => ok(used.filter((j) => j !== i)));
                if (causes.length === 1)
                    odd = causes[0];
            }
            if (odd < 0)
                continue;
            const others = used.filter((i) => i !== odd);
            const base = rects[others[0]];
            const r = rects[odd];
            const dTop = r1(r.top - base.top);
            const dMid = r1((r.top + r.bottom) / 2 - (base.top + base.bottom) / 2);
            out.push({
                rule: 'row-align',
                selector: path(kids[odd]),
                message: `${words(kids[odd])} (${path(kids[odd])}) is off its row: ${Math.abs(dTop)} px from the others' top and ${Math.abs(dMid)} px from their centre, and no one alignment (tops, centres, bottoms) holds for the row`,
                expected: 'the items of one row share their tops, their centres or their bottoms (align-items), within 1.5 px',
                note: 'one item sitting off its row reads as a slip: drop the margin or padding that moves it, or set align-items on the row (D-249)',
                rect: {
                    x: r1(r.left),
                    y: r1(Math.min(r.top, base.top)),
                    width: r1(r.width),
                    height: r1(Math.abs(dTop)),
                },
                error: true,
            });
            continue;
        }
        // edge-align: a plain block stack of three or more
        if (pcs.display !== 'block' && pcs.display !== 'flow-root')
            continue;
        if (kids.length < 3)
            continue;
        if (!kids.every((k) => /^(block|flow-root|list-item|table)$/.test(getComputedStyle(k).display)))
            continue;
        let stacked = true;
        for (let i = 1; i < rects.length; i++) {
            if (rects[i].top < rects[i - 1].bottom - 1)
                stacked = false;
        }
        if (!stacked)
            continue;
        const edges = rects.map((r) => Math.round(r.left * 2) / 2);
        const common = edges.filter((e) => edges.filter((x) => Math.abs(x - e) <= 1).length === kids.length - 1);
        if (common.length !== kids.length - 1)
            continue;
        const oddIdx = edges.findIndex((e) => !common.some((c) => Math.abs(c - e) <= 1));
        if (oddIdx < 0)
            continue;
        const el = kids[oddIdx];
        const r = rects[oddIdx];
        const edge = common[0];
        const off = r1(r.left - edge);
        if (Math.abs(off) < 4)
            continue;
        if (el.matches(INSET) ||
            drawsBox(el) ||
            (el.querySelector(':scope > :is(ul, ol, dl, blockquote, pre)') !== null &&
                /^(ul|ol|dl)$/i.test(el.tagName)))
            continue;
        const pr = parent.getBoundingClientRect();
        // centred in its parent: equal room on both sides
        if (Math.abs(r.left - pr.left - (pr.right - r.right)) <= 2)
            continue;
        out.push({
            rule: 'edge-align',
            selector: path(el),
            message: `${words(el)} (${path(el)}) starts ${Math.abs(off)} px ${off > 0 ? 'right' : 'left'} of the ${kids.length - 1} blocks around it, which share one left edge`,
            expected: `one left edge for blocks stacked in one column: the others start at ${r1(edge)} px, this one at ${r1(r.left)} px`,
            note: 'a block that starts off the edge of its siblings reads as a mistake: remove the margin or padding that moves it, or make it a list, quote or card if it is meant to stand apart (D-249)',
            rect: {
                x: r1(Math.min(r.left, edge)),
                y: r1(r.top),
                width: r1(Math.abs(off)),
                height: r1(r.height),
            },
            error: true,
        });
    }
    return out;
}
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
export function tableScrollNeedless(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const FREE = 200;
    const docW = document.documentElement.clientWidth;
    /* The table's width with every column at its max-content width (no cell wraps) and no cell minimum. The table's own min width
       stays, so a table an author made wide on purpose is still wide. Set through the CSSOM (a page's CSP allows it), read once, and
       put back as it was, with the frame's scroll position. Undefined for a table of more cells than are quick to probe. */
    const naturalWidth = (frame, table) => {
        const cells = [];
        for (const row of table.rows)
            for (const cell of row.cells)
                cells.push(cell);
        if (cells.length > 4000)
            return undefined;
        const scroll = frame.scrollLeft;
        const saved = [table, ...cells].map((n) => ({
            n,
            attr: n.getAttribute('style'),
            props: ['width', 'min-width', 'min-inline-size'].map((p) => [p, n.style.getPropertyValue(p), n.style.getPropertyPriority(p)]),
        }));
        try {
            table.style.setProperty('width', 'max-content', 'important');
            for (const c of cells) {
                c.style.setProperty('min-width', '0', 'important');
                c.style.setProperty('min-inline-size', '0', 'important');
            }
            return table.getBoundingClientRect().width;
        }
        finally {
            for (const { n, attr, props } of saved) {
                for (const [p, v, prio] of props) {
                    if (v)
                        n.style.setProperty(p, v, prio);
                    else
                        n.style.removeProperty(p);
                }
                if (attr === null) {
                    // Blink writes CSSOM changes back to the attribute lazily: read it first, or the write-back after the removal leaves style=""
                    n.getAttribute('style');
                    n.removeAttribute('style');
                }
            }
            frame.scrollLeft = scroll;
        }
    };
    const out = [];
    for (const el of root.querySelectorAll('.table-wrap, :has(> table)')) {
        if (out.length >= 20)
            break;
        if (!el.checkVisibility())
            continue;
        if (el.scrollWidth <= el.clientWidth + 1)
            continue;
        if (!/^(auto|scroll)$/.test(getComputedStyle(el).overflowX))
            continue;
        // the content fits the frame with every column at its full width, yet the table scrolls: a cell's minimum width forces it (D-262).
        // Read at any window width, a phone's included.
        const table = el.querySelector('table');
        if (table) {
            const cs = getComputedStyle(el);
            const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
            const natural = naturalWidth(el, table);
            if (natural !== undefined && natural <= room + 1) {
                out.push({
                    rule: 'table-scroll-needless',
                    selector: path(el),
                    message: `${path(el)} scrolls sideways (content ${el.scrollWidth} px in a frame of ${el.clientWidth} px) though its columns at their full width, no cell wrapped, need ${r1(natural)} px: a minimum width on a cell makes the table wider than its content`,
                    expected: 'a table whose content fits its frame does not scroll: a column minimum gives way before the table scrolls',
                    note: 'in a table of three columns or fewer the kit caps its first column minimum at a third of the window (min(12rem, 33vw), D-262); a min-width or min-inline-size of your own on a cell (a sticky first column, a name column) needs the same cap',
                    rect: {
                        x: r1(el.getBoundingClientRect().left),
                        y: r1(el.getBoundingClientRect().top),
                        width: r1(el.clientWidth),
                        height: r1(el.getBoundingClientRect().height),
                    },
                    error: true,
                });
                continue;
            }
        }
        let box = null;
        for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
            if (getComputedStyle(n).maxWidth !== 'none') {
                box = n;
                break;
            }
        }
        if (!box)
            continue;
        const br = box.getBoundingClientRect();
        const free = docW - br.right;
        if (free < FREE)
            continue;
        // the window cannot hold the table even with the whole width to the right of it: scrolling is right
        if (el.scrollWidth > docW - el.getBoundingClientRect().left)
            continue;
        out.push({
            rule: 'table-scroll-needless',
            selector: path(el),
            message: `${path(el)} scrolls sideways (content ${el.scrollWidth} px in a frame of ${el.clientWidth} px) inside ${path(box)}, which is capped at ${getComputedStyle(box).maxWidth} and ends ${r1(br.right)} px from the left, while the window leaves ${r1(free)} px free to its right`,
            expected: `a table uses the window's width: it scrolls sideways only when the window is full (under ${FREE} px free to the right of its container)`,
            note: 'a page with a table lifts the reading measure: the kit does it for .app > main and .has-menu .wrap (D-250); a frame of your own that caps a table narrower than the window needs the same lift',
            rect: {
                x: r1(el.getBoundingClientRect().left),
                y: r1(el.getBoundingClientRect().top),
                width: r1(el.clientWidth),
                height: r1(el.getBoundingClientRect().height),
            },
            error: true,
        });
    }
    return out;
}
/**
 * cell-baselines (D-250): in a table cell, the inline items that carry text share one baseline. Always an error. In a `td` or `th`, two or
 * more inline, inline-block or inline-flex children (and the cell's own text counts through them) whose first text sits on one line and
 * whose first-line baselines differ by more than 1.5 px, for example a signal's dot and word beside a link, or a tag, one drawn higher. The
 * baseline is the text range's top plus the font's ascent (read from the font itself), so a different size alone is not a finding. A child that
 * wraps onto a line of its own, and one with no text, are not read. Reported on the cell, naming the two furthest apart. Runs in one document,
 * in the page and in each frame, like stacked-touch.
 */
export function cellBaselines(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const TOL = 1.5;
    const ctx = document.createElement('canvas').getContext('2d');
    const words = (el) => {
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        return text === '' ? path(el) : `"${text.length > 20 ? text.slice(0, 19) + '…' : text}"`;
    };
    // the first visible text of an element: its first line's box and the font's ascent
    const firstLine = (el) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            const parent = t.parentElement;
            if (!parent || (t.textContent ?? '').trim() === '')
                continue;
            if (!parent.checkVisibility({ visibilityProperty: true }))
                continue;
            const range = document.createRange();
            range.selectNodeContents(t);
            const rect = [...range.getClientRects()].find((r) => r.width > 0 && r.height > 0);
            if (!rect)
                continue;
            const cs = getComputedStyle(parent);
            if (!ctx)
                return null;
            ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const ascent = ctx.measureText('x').fontBoundingBoxAscent;
            if (!Number.isFinite(ascent) || ascent <= 0)
                return null;
            return { top: rect.top, bottom: rect.bottom, baseline: rect.top + ascent };
        }
        return null;
    };
    const out = [];
    for (const cell of root.querySelectorAll('td, th')) {
        if (out.length >= 20)
            break;
        if (!cell.checkVisibility({ visibilityProperty: true }))
            continue;
        const items = [];
        for (const kid of cell.children) {
            const cs = getComputedStyle(kid);
            if (!/^(inline|inline-block|inline-flex|inline-grid)$/.test(cs.display))
                continue;
            if (/absolute|fixed/.test(cs.position) || cs.float !== 'none')
                continue;
            const line = firstLine(kid);
            if (line)
                items.push({ el: kid, line });
        }
        if (items.length < 2)
            continue;
        let worst = null;
        for (let i = 0; i < items.length; i++) {
            for (let j = i + 1; j < items.length; j++) {
                const a = items[i];
                const b = items[j];
                // on one line: the two text boxes share vertical room
                const overlap = Math.min(a.line.bottom, b.line.bottom) - Math.max(a.line.top, b.line.top);
                if (overlap <= Math.min(a.line.bottom - a.line.top, b.line.bottom - b.line.top) / 2)
                    continue;
                const d = Math.abs(a.line.baseline - b.line.baseline);
                if (d > TOL && (!worst || d > worst.d))
                    worst = { a, b, d };
            }
        }
        if (!worst)
            continue;
        const r = cell.getBoundingClientRect();
        out.push({
            rule: 'cell-baselines',
            selector: path(cell),
            message: `${path(cell)}: ${words(worst.a.el)} (${path(worst.a.el)}) and ${words(worst.b.el)} (${path(worst.b.el)}) sit on one line but their text baselines are ${r1(worst.d)} px apart (${r1(worst.a.line.baseline)} and ${r1(worst.b.line.baseline)})`,
            expected: `one baseline for the inline items of a cell: the baselines within ${TOL} px`,
            note: 'a mark, a word, a link or a tag in one cell share a baseline: the kit does it for signal() in a cell (D-250); remove the vertical-align, margin or flex alignment that moves one, or put the two facts in separate columns',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * table-last-control-visible (D-257): the last column of a table never has its control cut by the table's scroll area. Always an error. In
 * every `.table-wrap` and `[data-slot="table-container"]`, scrolled to its far right end (scrollLeft = scrollWidth; a table that does not
 * scroll stays at 0, which is the same state), each interactive element (a, button, summary, input, select, textarea, [role=button]) in the
 * LAST cell of a row must lie inside the container's visible box (its padding box) at the end it is scrolled to (the start side is one scroll back, so it is not read) and inside the padding box of every ancestor
 * between it and the container that clips (overflow other than visible; a container that does not clip cuts nothing, D-283). Hidden elements and those of 1 px or less (a visually hidden
 * input) are not read; a half pixel of rounding is allowed. Reported on the element with the container and the clipped px, horizontally and
 * vertically. The container's scroll position is put back. Runs in one document, in the page and in each frame, like stacked-touch.
 */
export function tableLastControlVisible(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const TOL = 0.5;
    const out = [];
    for (const box of root.querySelectorAll('.table-wrap, [data-slot="table-container"]')) {
        if (out.length >= 20)
            break;
        if (!box.checkVisibility())
            continue;
        const before = box.scrollLeft;
        box.scrollLeft = box.scrollWidth;
        const cells = new Set();
        for (const row of box.querySelectorAll('tr')) {
            const last = row.lastElementChild;
            if (last && /^(TD|TH)$/.test(last.tagName))
                cells.add(last);
        }
        for (const cell of cells) {
            const controls = cell.querySelectorAll('a[href], button, summary, input:not([type="hidden"]), select, textarea, [role="button"]');
            for (const el of controls) {
                if (out.length >= 20)
                    break;
                if (!el.checkVisibility({ visibilityProperty: true }))
                    continue;
                const r = el.getBoundingClientRect();
                if (r.width <= 1 || r.height <= 1)
                    continue;
                // the visible box: the container's padding box, then each clipping ancestor's on the way up
                let clipX = 0;
                let clipY = 0;
                let by = box;
                for (let n = el.parentElement; n; n = n.parentElement) {
                    const cs = getComputedStyle(n);
                    const isBox = n === box;
                    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') {
                        // the table's own frame with overflow visible (a table drawn as cards on a phone) cuts nothing (D-283)
                        if (isBox)
                            break;
                        continue;
                    }
                    const nr = n.getBoundingClientRect();
                    const left = nr.left + n.clientLeft;
                    const top = nr.top + n.clientTop;
                    const right = left + n.clientWidth;
                    const bottom = top + n.clientHeight;
                    // the scroll area itself is read at its end only: what lies before its start (under a sticky first column, in a cell wider than the room left) is one scroll back, not cut
                    const x = isBox
                        ? Math.max(0, r.right - right)
                        : Math.max(0, left - r.left, r.right - right);
                    const y = isBox ? 0 : Math.max(0, top - r.top, r.bottom - bottom);
                    if ((cs.overflowX !== 'visible' || isBox) && x > clipX) {
                        clipX = x;
                        by = n;
                    }
                    if (!isBox && cs.overflowY !== 'visible' && y > clipY) {
                        clipY = y;
                        by = n;
                    }
                    if (isBox)
                        break;
                }
                if (clipX <= TOL && clipY <= TOL)
                    continue;
                const what = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
                const label = what === '' ? path(el) : `"${what.length > 20 ? what.slice(0, 19) + '…' : what}"`;
                out.push({
                    rule: 'table-last-control-visible',
                    selector: path(el),
                    message: `${label} (${path(el)}) in the last column of ${path(box)} is cut by ${by === box ? 'the scroll area' : path(by)} at the far right end of the scroll: ${r1(clipX)} px horizontally${clipY > TOL ? `, ${r1(clipY)} px vertically` : ''} (the control is ${r1(r.left)} to ${r1(r.right)}, the visible box ends at ${r1(by.getBoundingClientRect().left + by.clientLeft + by.clientWidth)})`,
                    expected: 'the last column keeps its controls whole: inside the scroll area at its far right end, and inside every ancestor that clips',
                    note: 'the kit gives the last cell room at its inline end and draws a fold marker of its own in a cell (D-257); remove an overflow:hidden or a fixed width on the cell or its box, or a negative margin that pushes the control out',
                    rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
                    error: true,
                });
            }
        }
        box.scrollLeft = before;
    }
    return out;
}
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
export function widthMismatch(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const TOL = 4;
    const WIDE = 1280;
    const CONTROL = 44;
    const vw = window.innerWidth;
    const NOT_A_BLOCK = 'script, style, template, [hidden], dialog, [popover], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [role="tablist"], [role="toolbar"], nav, button, input, select, textarea, label, fieldset, img, svg, picture, video, canvas, iframe, object, figure, progress, meter, [data-ui-audit-specimen]';
    const clear = (c) => /^transparent$|rgba\([^)]*,\s*0\)$|\/\s*0\)$/.test(c);
    const shown = (el) => {
        if (el.matches(NOT_A_BLOCK) || !el.checkVisibility({ visibilityProperty: true }))
            return false;
        const cs = getComputedStyle(el);
        if (/^(inline|contents|none)/.test(cs.display) || cs.float !== 'none')
            return false;
        if (/absolute|fixed/.test(cs.position))
            return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 0;
    };
    /** Does this element draw where it ends: a border, a line above or below it, or a ground of its own? */
    const draws = (el) => {
        if (el.matches('hr, table'))
            return true;
        const cs = getComputedStyle(el);
        const side = (s) => parseFloat(cs.getPropertyValue(`border-${s}-width`)) > 0 &&
            !/none|hidden/.test(cs.getPropertyValue(`border-${s}-style`)) &&
            !clear(cs.getPropertyValue(`border-${s}-color`));
        let ground = 'transparent';
        for (let n = el.parentElement; n && clear(ground); n = n.parentElement)
            ground = getComputedStyle(n).backgroundColor;
        const filled = !clear(cs.backgroundColor) && cs.backgroundColor !== ground;
        // a box no taller than a control is a tag, a badge or a button: as wide as its words
        if (side('right') || filled)
            return el.getBoundingClientRect().height > CONTROL;
        return side('top') || side('bottom');
    };
    const scrolls = (el) => /auto|scroll/.test(getComputedStyle(el).overflowX);
    const content = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
            left: r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth),
            right: r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth),
        };
    };
    const columns = [];
    const groups = [];
    const read = (box, column) => {
        const kids = [...box.children].filter(shown);
        const rects = kids.map((k) => k.getBoundingClientRect());
        const beside = rects.some((a, i) => rects.some((b, j) => j > i &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >
                0.5 * Math.min(a.height, b.height) &&
            (b.left >= a.right - 1 || a.left >= b.right - 1)));
        if (beside) {
            // a row: a group of cards is one block, as wide as the row they make; anything else side by side is two columns
            if (scrolls(box) || !kids.every(draws))
                return;
            const cs = getComputedStyle(box);
            const widths = rects.map((r) => r.width);
            if (kids.length > 2 &&
                /flex/.test(cs.display) &&
                cs.flexWrap !== 'nowrap' &&
                Math.max(...widths) - Math.min(...widths) >= TOL) {
                groups.push(kids);
                return;
            }
            column.blocks.push({
                el: box,
                left: Math.min(...rects.map((r) => r.left)),
                right: Math.max(...rects.map((r) => r.right)),
                cards: kids.length,
            });
            return;
        }
        const own = content(box);
        kids.forEach((k, i) => {
            const r = rects[i];
            // a band painted from one side of the window to the other has no edge in the page: what stands in it is a column of its own
            const band = r.left <= 1 && r.right >= document.documentElement.clientWidth - 1;
            if (!band && draws(k))
                column.blocks.push({ el: k, left: r.left, right: r.right, cards: 0 });
            else if (k.children.length === 0)
                return;
            else if (!band && r.width >= own.right - own.left - TOL)
                read(k, column);
            else {
                const inner = { el: k, ...content(k), blocks: [] };
                columns.push(inner);
                read(k, inner);
            }
        });
    };
    for (const main of root.querySelectorAll('main, [role="main"]')) {
        if (main.parentElement?.closest('main, [role="main"]') || !main.checkVisibility())
            continue;
        const column = { el: main, ...content(main), blocks: [] };
        columns.push(column);
        read(main, column);
    }
    const out = [];
    const name = (b) => b.cards
        ? `the row of ${b.cards} cards in ${path(b.el)}`
        : `<${b.el.tagName.toLowerCase()}> ${path(b.el)}`;
    const box = (left, top, right, height) => ({
        x: r1(left),
        y: r1(top),
        width: r1(right - left),
        height: r1(height),
    });
    let widest;
    for (const c of columns) {
        const blocks = c.blocks.filter((b) => Math.abs(b.left - c.left) < TOL);
        if (blocks.length === 0)
            continue;
        const end = Math.max(...blocks.map((b) => b.right));
        if (!widest || end - c.left > widest.end - widest.column.left)
            widest = { column: c, end };
        const full = blocks.find((b) => b.right === end);
        const short = new Map();
        for (const b of blocks) {
            if (end - b.right < TOL)
                continue;
            const at = Math.round(b.right);
            short.set(at, [...(short.get(at) ?? []), b]);
        }
        for (const same of short.values()) {
            const b = same[0];
            const r = b.el.getBoundingClientRect();
            const more = same.length - 1;
            out.push({
                rule: 'width-mismatch',
                selector: path(b.el),
                message: `${name(b)} ends ${r1(end - b.right)} px before ${name(full)}, in one column (${r1(b.right - b.left)} and ${r1(end - full.left)} px wide)${more ? `; ${more} more block${more === 1 ? '' : 's'} end${more === 1 ? 's' : ''} there too` : ''}`,
                expected: 'every block that draws its edge (a card, a list, a table, a notice, a divider) takes the width of its column, and a group of cards fills it',
                note: 'text keeps its measure and a form its own inside such a block: put the limit on what is inside, not on the box; a line belongs to a box or an hr, not to a paragraph (D-294)',
                rect: box(b.right, r.top, end, r.height),
                error: true,
            });
        }
    }
    for (const cards of groups) {
        const widths = cards.map((c) => c.getBoundingClientRect().width);
        const least = Math.min(...widths);
        const most = Math.max(...widths);
        const odd = cards[widths.indexOf(least)];
        const r = odd.getBoundingClientRect();
        out.push({
            rule: 'width-mismatch',
            selector: path(odd),
            message: `the ${cards.length} cards of ${path(odd.parentElement)} are ${r1(least)} to ${r1(most)} px wide`,
            expected: 'cards in one group have one width: lay them out in a grid of equal columns (.cards)',
            note: 'a wrapping flex row gives each card the width of its words, and the last row what is left (D-294)',
            rect: box(r.left, r.top, r.right, r.height),
            error: true,
        });
    }
    const bar = root.querySelector('.bar .bar-inner');
    if (bar && widest && vw >= WIDE && bar.checkVisibility()) {
        const b = content(bar);
        const { column, end } = widest;
        const off = b.right - end;
        const centred = off > 0 && Math.abs(column.left - b.left - off) < TOL;
        if (Math.abs(off) >= TOL && !centred) {
            const r = column.el.getBoundingClientRect();
            out.push({
                rule: 'width-mismatch',
                selector: path(column.el),
                message: `the page's column (${path(column.el)}) ends ${r1(Math.abs(off))} px ${off > 0 ? 'before' : 'after'} the bar above it (${r1(end)} and ${r1(b.right)} px)`,
                expected: 'the page and its bar share one frame: the column ends where the last thing in the bar ends',
                note: "drop the column's own max-width, or give the bar the same one: main fills what the menu leaves of .wrap (D-294)",
                rect: box(Math.min(end, b.right), r.top, Math.max(end, b.right), Math.min(r.height, 400)),
                error: true,
            });
        }
    }
    return out.slice(0, 20);
}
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
export function emptyWidth(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const WIDE = 1920;
    const SHARE = 0.5;
    const out = [];
    const win = typeof window === 'undefined' ? null : window;
    if (!win || !(win.innerWidth >= WIDE))
        return out;
    const vw = win.innerWidth;
    const mains = [...root.querySelectorAll('main, [role="main"]')].filter((m) => !m.parentElement?.closest('main, [role="main"]'));
    if (!mains.length)
        return out;
    const seen = new Set();
    const blocks = [];
    const add = (el, kind) => {
        if (seen.has(el))
            return;
        if (!el.checkVisibility({ visibilityProperty: true }))
            return;
        // a dialog, a popover, a fixed box or the kit's page chrome is not the page's column
        if (el.closest('dialog, [role="dialog"], [popover], nav, aside, header, footer'))
            return;
        if (el.closest('[data-ui-audit-specimen]'))
            return;
        for (let n = el; n; n = n.parentElement)
            if (getComputedStyle(n).position === 'fixed')
                return;
        seen.add(el);
        blocks.push({ el, kind });
    };
    // a row of a list: a block, list item, flex or grid box that spans its list (an inline chip or a legend entry that flows is not a row), holding
    // more than text
    const isRow = (li, list) => {
        const d = getComputedStyle(li).display;
        if (/^inline/.test(d))
            return false;
        if (li.getBoundingClientRect().width < list.getBoundingClientRect().width * 0.8)
            return false;
        if (/flex|grid/.test(d))
            return true;
        return li.querySelector('button, input, select, textarea, form, .tag, .signal, .badge') !== null;
    };
    // a box the kit makes narrow on purpose: a card on a narrow page (sign-in, org picker, a refusal), a dialog, a menu, a combobox
    const narrowByDesign = (el) => el.closest('.card.std-page, main.narrow, .narrow, .multi-combobox, [role="listbox"], [role="menu"]') !== null;
    for (const main of mains) {
        for (const t of main.querySelectorAll('table')) {
            if (t.parentElement?.closest('table'))
                continue;
            const rows = t.querySelectorAll('tbody tr, :scope > tr');
            if (rows.length < 3 || (rows[0]?.children.length ?? 0) < 2)
                continue;
            add(t.closest('.table-wrap, [data-slot="table-container"]') ?? t, 'table');
        }
        for (const l of main.querySelectorAll('ul, ol')) {
            if (l.parentElement?.closest('ul, ol, table'))
                continue;
            const items = [...l.children].filter((c) => c.tagName === 'LI');
            if (items.length < 3)
                continue;
            if (items.filter((i) => isRow(i, l)).length * 2 < items.length)
                continue;
            if (narrowByDesign(l))
                continue;
            add(l, 'list of rows');
        }
        const grids = new Map();
        for (const c of main.querySelectorAll('.card, [data-slot="card"]'))
            if (c.parentElement)
                grids.set(c.parentElement, (grids.get(c.parentElement) ?? 0) + 1);
        for (const [box, n] of grids)
            if (n >= 3)
                add(box, 'card grid');
        for (const f of main.querySelectorAll('form')) {
            if (f.matches('[role="search"], .table-search, .table-select'))
                continue;
            const fields = [...f.querySelectorAll('input, select, textarea')].filter((e) => !e.matches('[type="hidden"], [type="submit"], [type="button"], [type="reset"]') &&
                e.checkVisibility());
            // a form in a card or on a narrow page is a card's form, narrow on purpose; a form of rows is one whose fields span it
            if (narrowByDesign(f) || f.closest('.card'))
                continue;
            const fw = f.getBoundingClientRect().width;
            if (fields.length >= 4 &&
                fields.filter((e) => e.getBoundingClientRect().width >= fw * 0.6).length >= 3)
                add(f, 'form of rows');
        }
    }
    // blocks that share a row with others (a board's columns, two panes) are read as the row they make: the box that holds them. The kit's
    // own chrome beside a column (a menu, an aside) is not one of them
    const FRAME_CHROME = 'nav, aside, header, footer, script, style, template, .menu-side';
    const rowOf = (el) => {
        for (let n = el; n.parentElement && !mains.includes(n); n = n.parentElement) {
            const nr = n.getBoundingClientRect();
            const beside = [...n.parentElement.children].some((c) => {
                if (c === n || c.matches(FRAME_CHROME) || !c.checkVisibility())
                    return false;
                const pos = getComputedStyle(c).position;
                if (pos === 'absolute' || pos === 'fixed')
                    return false;
                const cr = c.getBoundingClientRect();
                const shared = Math.min(nr.bottom, cr.bottom) - Math.max(nr.top, cr.top);
                return (cr.width > 0 &&
                    shared > 0.5 * Math.min(nr.height, cr.height) &&
                    (cr.right <= nr.left + 1 || cr.left >= nr.right - 1));
            });
            if (beside && n.parentElement !== document.body)
                return n.parentElement;
        }
        return el;
    };
    const columns = new Map();
    for (const { el: block, kind } of blocks) {
        const el = rowOf(block);
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0)
            continue;
        if (r.width >= vw * SHARE)
            continue;
        // something else beside it, not one of its own ancestors: the space is used
        let used = false;
        const free = vw - r.right;
        if (free > 16) {
            for (const g of [0.1, 0.35, 0.6, 0.9])
                for (const f of [0.25, 0.5, 0.75]) {
                    const hit = document.elementFromPoint(r.right + free * g, r.top + r.height * f);
                    if (hit && hit !== document.documentElement && hit !== document.body && !hit.contains(el))
                        used = true;
                }
        }
        if (used)
            continue;
        const key = `${Math.round(r.left)}:${Math.round(r.width)}`;
        const prev = columns.get(key);
        if (prev)
            prev.more++;
        else
            columns.set(key, { el, kind, w: r.width, more: 0 });
    }
    for (const { el, kind, w, more } of columns.values()) {
        if (out.length >= 20)
            break;
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'empty-width',
            selector: path(el),
            message: `${kind} ${path(el)} is ${r1(w)} px wide in a ${vw} px window, ${r1((w / vw) * 100)} percent: its column leaves ${r1(vw - r.right)} px blank to its right${more ? ` (${more} more block${more === 1 ? '' : 's'} in the same column)` : ''}`,
            expected: `a table, list of rows, card grid or form of rows uses at least ${SHARE * 100} percent of a window of ${WIDE} px or more; only reading text keeps a measure of about 65ch`,
            note: 'a page frame capped for reading (920 or 760 px) holds rows in a strip with the window blank beside it: lift the cap for a page with rows, as D-250 and D-254 do for a table, or lay the rows out in more columns (D-259)',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * page-overflow-x (D-259, tick 58a; D-292): the page is never wider than the window. Always an error. Read at every width (at a phone's
 * alone until D-292): `document.scrollingElement.scrollWidth` more than 1 px over the window's client width. The finding names the element that sticks out furthest to the right (a text's own line counts, so a long address in a
 * heading that overflows its box is found), the outermost of those that tie, with how far the page scrolls and where the element ends.
 * An element inside a box that scrolls or clips by itself (overflow-x auto, scroll, hidden or clip on an ancestor below the body, such as a
 * `.table-wrap`) is not read, and neither is anything in a fixed box. A ::before or ::after has no box a script can ask for, so its right
 * edge is worked out from its used width and place; it is named when that edge is where the page ends. When nothing explains the width, the
 * page itself is the finding (D-292): a page that scrolls sideways never passes. Page only, like one-h1: a frame has its own window.
 */
export function pageOverflowX(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    const se = typeof document === 'undefined' ? null : document.scrollingElement;
    if (!se)
        return out;
    const vw = document.documentElement.clientWidth;
    if (se.scrollWidth <= vw + 1)
        return out;
    const body = root instanceof Document ? root.body : document.body;
    if (!body)
        return out;
    const CLIPS = /^(auto|scroll|hidden|clip)$/;
    // right edge of an element's own boxes: its border box, and the lines of its own text (not of a box that scrolls or clips them: a long
    // line in a pre that scrolls was named for a width it did not make, D-292)
    const rightOf = (el) => {
        let right = el.getBoundingClientRect().right;
        if (CLIPS.test(getComputedStyle(el).overflowX))
            return right;
        for (const n of el.childNodes) {
            if (n.nodeType !== 3 || !(n.textContent ?? '').trim())
                continue;
            const rg = document.createRange();
            rg.selectNodeContents(n);
            for (const q of rg.getClientRects())
                if (q.width > 0 && q.right > right)
                    right = q.right;
        }
        return right;
    };
    let best = null;
    let bestRight = vw;
    const PSEUDOS = ['::before', '::after'];
    const px = (v) => Number.parseFloat(v) || 0;
    const pseudos = [];
    // where a pseudo-element's box ends, from its used values: an absolute one from its containing block, one in the flow from its element
    const pseudoRight = (el, ps, block) => {
        const extra = ps.boxSizing === 'border-box'
            ? 0
            : px(ps.paddingLeft) +
                px(ps.paddingRight) +
                px(ps.borderLeftWidth) +
                px(ps.borderRightWidth);
        const width = px(ps.width) + extra;
        const moved = ps.transform && ps.transform !== 'none' ? new DOMMatrix(ps.transform).m41 : 0;
        if (ps.position === 'absolute') {
            const r = block?.getBoundingClientRect();
            const left = r ? r.left + block.clientLeft : -window.scrollX;
            return left + px(ps.left) + px(ps.marginLeft) + width + moved;
        }
        const cs = getComputedStyle(el);
        const left = el.getBoundingClientRect().left + px(cs.borderLeftWidth) + px(cs.paddingLeft);
        const by = ps.position === 'relative' ? px(ps.left) : 0;
        return left + px(ps.marginLeft) + width + by + moved;
    };
    // clipper: the nearest ancestor that scrolls or clips by itself. What is inside it is held, except an absolutely positioned box whose
    // containing block lies outside it (a visually-hidden label in a far cell of a table in a scroll frame that is not positioned): that box
    // is not clipped by the frame and widens the page.
    const walk = (el, clipper) => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.position === 'fixed')
            return;
        let held = clipper;
        if (held && cs.position === 'absolute') {
            const op = el.offsetParent;
            if (!op || op === body || !held.contains(op))
                held = null;
        }
        if (!held && el !== body && !el.matches('script, style, template')) {
            const right = rightOf(el);
            // the first (outermost) element to reach a new furthest edge: a table, not the last cell that ends where it does
            if (right > vw + 1 && right > bestRight + 0.5) {
                best = el;
                bestRight = right;
            }
        }
        const next = el !== body && CLIPS.test(cs.overflowX) ? (held ?? el) : held;
        for (const which of PSEUDOS) {
            const ps = getComputedStyle(el, which);
            if (/^(none|normal)$/.test(ps.content) || ps.display === 'none' || ps.position === 'fixed')
                continue;
            let block = null;
            let clip = next;
            if (ps.position === 'absolute') {
                block = cs.position === 'static' ? el.offsetParent : el;
                if (block === body && getComputedStyle(body).position === 'static')
                    block = null;
                if (clip && (!block || !clip.contains(block)))
                    clip = null;
            }
            if (!clip)
                pseudos.push({ el, which, right: pseudoRight(el, ps, block) });
        }
        for (const c of el.children)
            walk(c, next);
    };
    walk(body, null);
    // the pseudo-element the page ends at: its edge is worked out, so it is named only where it meets the page's own. It goes further than every
    // element, or it ends where the furthest one does and past its own element: it made the column wide, and a sibling fills the column
    const end = se.scrollWidth - window.scrollX;
    const pseudo = pseudos.find((p) => p.right > vw + 1 &&
        Math.abs(p.right - end) <= 2 &&
        (p.right > bestRight + 1 || (p.right > bestRight - 1 && p.right > rightOf(p.el) + 1)));
    const el = best;
    const wide = `the page is ${r1(se.scrollWidth)} px wide in a ${vw} px window (it scrolls sideways by ${r1(se.scrollWidth - vw)} px)`;
    const expected = `no sideways scroll of the page at ${vw} px: every box fits the window, and what is wider (a table, code, a long address) wraps or scrolls inside a box of its own`;
    if (pseudo || !el) {
        // a page that hides what is past its side does not scroll: only an element that sticks out is told of there
        const root = getComputedStyle(document.documentElement).overflowX;
        const shown = root === 'visible' ? getComputedStyle(body).overflowX : root;
        if (/^(hidden|clip)$/.test(shown) && !el)
            return out;
        const at = pseudo?.el ?? document.documentElement;
        const r = at.getBoundingClientRect();
        out.push({
            rule: 'page-overflow-x',
            selector: pseudo ? `${path(at) || 'body'}${pseudo.which}` : 'html',
            message: pseudo
                ? `${wide}; what ends there is the ${pseudo.which} of ${path(at) || 'body'}, at ${r1(pseudo.right)} px`
                : `${wide}; no element ends past the window, so look for a ::before or ::after, or a shape drawn outside its box`,
            expected,
            note: 'give the pseudo-element an inset or a width that stays inside its element (inset-inline: 0, max-width: 100%), or let the element clip it (overflow-x: clip) (D-292)',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
        return out;
    }
    const r = el.getBoundingClientRect();
    const right = rightOf(el);
    out.push({
        rule: 'page-overflow-x',
        selector: path(el),
        message: `${wide}; the widest element is ${path(el)}, which ends at ${r1(right)} px`,
        expected,
        note: 'wrap a table in .table-wrap, let a long address or URL break (overflow-wrap: anywhere), or give the box min-width: 0 in a flex or grid row (D-259)',
        rect: {
            x: r1(r.left),
            y: r1(r.top),
            width: r1(Math.max(r.width, right - r.left)),
            height: r1(r.height),
        },
        error: true,
    });
    return out;
}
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
export function cellTwoFacts(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const MONTH = '(?:jan(?:uary|uar)?|feb(?:ruary|ruar)?|mar(?:ch|ts)?|apr(?:il)?|ma[jy]|jun[ei]?|jul[iy]?|aug(?:ust)?|sep(?:t(?:ember)?)?|o[ck]t(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
    const DATE = new RegExp(`\\b\\d{1,2}\\.?\\s+${MONTH}\\b\\.?(?:\\s+\\d{4})?|\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?|\\b\\d{4}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}[./]\\d{1,2}[./]\\d{2,4}\\b|\\b\\d{1,2}:\\d{2}\\b`, 'gi');
    const AMOUNT = /(?:[€$£]\s?\d)|(?:\d[\d.,]*\s?(?:DKK|EUR|USD|GBP|kr\.?|%|€|\$))|\b\d{1,3}(?:[.,]\d{3})+\b|\b\d+[.,]\d+\b|\b\d{3,}\b/i;
    const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
    const shown = (s) => (s.length > 40 ? s.slice(0, 39) + '…' : s);
    const read = (pieces) => {
        const text = pieces
            .map((p) => p.text)
            .join('')
            .replace(/\s+/g, ' ')
            .trim();
        if (text === '')
            return null;
        const mails = text.match(EMAIL);
        if (mails) {
            const rest = text
                .replace(EMAIL, ' ')
                .replace(/[\s,;:|/()<>[\]·•–—-]+/g, ' ')
                .trim();
            // a label that ends in a colon ("E-mail:") belongs to the address
            const body = text
                .replace(EMAIL, ' ')
                .replace(/^\s*[^\s:]{1,20}(?:\s[^\s:]{1,20})?:\s*/, ' ')
                .replace(/[\s,;:|/()<>[\]·•–—-]+/g, ' ')
                .trim();
            // a sentence that gives an address as an example ("write a whole address, e.g. name@firma.dk") is prose, not two facts: five words or more, or an example marker before the address
            const words = body
                .replace(DATE, 'D')
                .split(' ')
                .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
            const example = /(?:\bfx|f\.eks\.?|e\.g\.?|for (?:example|instance)|such as|\bex\.?)[\s:,]*$/i.test(text.slice(0, text.search(EMAIL)));
            if (rest !== '' && /[\p{L}\p{N}]/u.test(body) && words < 5 && !example)
                return { a: body, b: mails[0] };
            return null;
        }
        // a link that names something, then a date or an amount in the text after it
        const at = pieces.findIndex((p) => p.link &&
            /\p{L}/u.test(p.text.replace(DATE, ' ')) &&
            !/^\s*[\p{N}\s.,:/-]+\s*$/u.test(p.text));
        if (at < 0)
            return null;
        const after = pieces
            .slice(at + 1)
            .filter((p) => !p.link)
            .map((p) => p.text)
            .join('')
            .replace(/\s+/g, ' ')
            .trim();
        const second = after.match(DATE)?.[0] ?? after.match(AMOUNT)?.[0];
        if (!second)
            return null;
        return { a: pieces[at].text.replace(/\s+/g, ' ').trim(), b: second.trim() };
    };
    const out = [];
    for (const cell of root.querySelectorAll('td, th, li')) {
        if (out.length >= 20)
            break;
        if (!cell.checkVisibility({ visibilityProperty: true }))
            continue;
        let hit = null;
        const walk = (block) => {
            let run = [];
            const flush = () => {
                if (!hit)
                    hit = read(run);
                run = [];
            };
            const inline = (el, inLink) => {
                for (const n of el.childNodes) {
                    if (hit)
                        return;
                    if (n.nodeType === Node.TEXT_NODE) {
                        run.push({ text: n.textContent ?? '', link: inLink });
                        continue;
                    }
                    if (n.nodeType !== Node.ELEMENT_NODE)
                        continue;
                    const e = n;
                    const cs = getComputedStyle(e);
                    if (cs.display === 'none' || cs.visibility === 'hidden')
                        continue;
                    if (e.tagName === 'BR') {
                        flush();
                        continue;
                    }
                    if (/^(SCRIPT|STYLE|SVG|IMG|TEMPLATE)$/i.test(e.tagName))
                        continue;
                    if (cs.display === 'inline' || cs.display === 'contents') {
                        inline(e, inLink || (e.tagName === 'A' && e.hasAttribute('href')));
                        continue;
                    }
                    // a block, an inline-block, a flex or grid item or a control: a run of its own
                    flush();
                    // a nested cell or list row is read as a cell of its own
                    if (!/^(BUTTON|SELECT|TEXTAREA|INPUT|LI|TD|TH)$/.test(e.tagName))
                        walk(e);
                }
            };
            inline(block, false);
            flush();
        };
        walk(cell);
        if (!hit)
            continue;
        const { a, b } = hit;
        const r = cell.getBoundingClientRect();
        out.push({
            rule: 'cell-two-facts',
            selector: path(cell),
            message: `"${shown(a)}" and "${shown(b)}" are two facts in one text block of ${path(cell)}`,
            expected: 'one fact per text block: the name on one line and the address or date under it as a block of its own, or each in its own column',
            note: 'a reader scans a cell for one thing; put the second fact in its own block (a div with the muted look under the name) or its own column, and let a long address wrap (overflow-wrap: anywhere) (D-260)',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * table-header-cells (D-273, tick yyk): every column of a table has a heading. Always an error. The header row is the rows of the
 * `thead`, or else the first row made only of `th`. The header's columns (the sum of colspan, rowspan carried down) must equal the
 * columns of every other row, and no header cell may be empty: text, visually hidden text, an aria-label, an aria-labelledby, a title or
 * an image's alt names it. A `role=presentation` or `role=none` table, a table with no `th` and a table with no header row are not read.
 * One finding per table. Runs in one document, in the page and in each frame.
 */
export function tableHeaderCells(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // The width of a run of rows in grid columns: a rowspan above holds its columns in the rows below it.
    const widths = (rows) => {
        const held = [];
        return rows.map((tr) => {
            let col = 0;
            for (const c of tr.cells) {
                while ((held[col] ?? 0) > 0)
                    col++;
                const span = Math.max(1, Number.parseInt(c.getAttribute('colspan') ?? '1', 10) || 1);
                const down = Math.max(1, Number.parseInt(c.getAttribute('rowspan') ?? '1', 10) || 1);
                for (let i = 0; i < span; i++)
                    held[col + i] = down;
                col += span;
            }
            const width = Math.max(col, held.length);
            for (let i = 0; i < held.length; i++)
                held[i] = Math.max(0, (held[i] ?? 0) - 1);
            return width;
        });
    };
    const named = (c) => {
        if ((c.textContent ?? '').trim() !== '')
            return true;
        if ((c.getAttribute('aria-label') ?? '').trim() !== '')
            return true;
        if (c.hasAttribute('aria-labelledby'))
            return true;
        if ((c.getAttribute('title') ?? '').trim() !== '')
            return true;
        return [...c.querySelectorAll('[aria-label], img[alt]')].some((e) => (e.getAttribute('aria-label') ?? e.getAttribute('alt') ?? '').trim() !== '');
    };
    const out = [];
    for (const table of root.querySelectorAll('table')) {
        if (out.length >= 20)
            break;
        const role = table.getAttribute('role');
        if (role === 'presentation' || role === 'none')
            continue;
        if (!table.querySelector('th'))
            continue;
        if (!table.checkVisibility({ visibilityProperty: true }))
            continue;
        const own = [...table.rows];
        let header = own.filter((tr) => tr.parentElement === table.tHead);
        if (header.length === 0) {
            const first = own[0];
            if (first && first.cells.length > 0 && [...first.cells].every((c) => c.tagName === 'TH'))
                header = [first];
        }
        if (header.length === 0)
            continue;
        const body = own.filter((tr) => !header.includes(tr));
        const headWidth = Math.max(...widths(header));
        const bad = [];
        // widths() is run per section so a rowspan never reaches across a tbody
        const sections = new Map();
        for (const tr of body) {
            const key = tr.parentElement ?? table;
            sections.set(key, [...(sections.get(key) ?? []), tr]);
        }
        let wrong = 0;
        let seen = 0;
        for (const rows of sections.values()) {
            for (const w of widths(rows)) {
                if (w !== headWidth && wrong++ === 0)
                    seen = w;
            }
        }
        if (wrong > 0)
            bad.push(`${headWidth} headings over ${seen} cells in ${wrong} rows`);
        const empty = header.flatMap((tr) => [...tr.cells]).filter((c) => !named(c)).length;
        if (empty > 0)
            bad.push(`${empty} header cell${empty === 1 ? '' : 's'} with no text`);
        if (bad.length === 0)
            continue;
        const r = table.getBoundingClientRect();
        out.push({
            rule: 'table-header-cells',
            selector: path(table),
            message: `${path(table)}: ${bad.join('; ')}`,
            expected: 'a heading over every column: the header row has as many columns as each body row, and each header cell has text (visually hidden text or an aria-label if the look has none)',
            note: 'a column with no name has nothing for a screen reader to announce and nothing for a person to scan by (D-273)',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * short-value-wraps (D-274, tick u2j): a short value is read at a glance and never breaks. Always an error. A finding is a `<time>` element in a
 * table cell or a list row (an `li` of the kit's `.list` or `.std-people`, one drawn as a flex or grid row, or one that holds nothing else), or
 * a `td`, `th` or `li` with no `<time>` in it whose whole text is a date, a time, or a number with a unit (12 Dec 2026, 09:30,
 * 2026-12-12, 1,200 DKK, 45 %, 3 MB), drawn on two lines or more (the text's client rects sit at two tops or more). Prose, names, e-mail
 * addresses and codes are not read: a long address may wrap (overflow-wrap: anywhere, D-260), and a name is allowed to. A `<time>` in running
 * text (a paragraph, a bullet of prose) is words like the others and may wrap. Runs in one document.
 */
export function shortValueWraps(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const MONTH = '(?:jan(?:uary|uar)?|feb(?:ruary|ruar)?|mar(?:ch|ts)?|apr(?:il)?|ma[jy]|jun[ei]?|jul[iy]?|aug(?:ust)?|sep(?:t(?:ember)?)?|o[ck]t(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
    const CLOCK = '\\d{1,2}:\\d{2}(?::\\d{2})?';
    const DAY = `(?:\\d{1,2}\\.?\\s+${MONTH}\\.?(?:\\s+\\d{4})?|${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[./]\\d{1,2}[./]\\d{2,4})`;
    const UNIT = '(?:DKK|EUR|USD|GBP|kr\\.?|%|€|\\$|£|[kMG]?B|ms|s|min|h|days?|MB|GB|KB|px|rem)';
    const VALUE = new RegExp(`^(?:${DAY}(?:,?\\s+(?:${CLOCK}))?|${CLOCK}|[€$£]\\s?\\d[\\d.,]*|\\d[\\d.,]*\\s?${UNIT})(?:\\s+(?:[A-Z]{2,5}|[A-Z][a-z]+/[A-Z][A-Za-z_]+))?$`, 'i');
    const lines = (el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const tops = [];
        for (const q of range.getClientRects()) {
            if (q.width === 0 || q.height === 0)
                continue;
            if (!tops.some((t) => Math.abs(t - q.top) < q.height / 2))
                tops.push(q.top);
        }
        return tops.length;
    };
    const out = [];
    for (const el of root.querySelectorAll('time, td, th, li')) {
        if (out.length >= 20)
            break;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text === '')
            continue;
        if (el.tagName === 'TIME') {
            const row = el.closest('td, th, li');
            if (!row)
                continue;
            if (row.tagName === 'LI' &&
                !row.matches('ul.list > li, .std-people > li') &&
                !/flex|grid/.test(getComputedStyle(row).display) &&
                (row.textContent ?? '').replace(/\s+/g, ' ').trim() !== text)
                continue;
        }
        else if (el.querySelector('time') || !VALUE.test(text))
            continue;
        const n = lines(el);
        if (n < 2)
            continue;
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'short-value-wraps',
            selector: path(el),
            message: `"${text.length > 40 ? text.slice(0, 39) + '…' : text}" is a short value drawn on ${n} lines in ${path(el)}`,
            expected: 'a date, a time or a number with a unit on one line: white-space: nowrap on the <time>, and a column that fits it (or a table frame that scrolls)',
            note: 'a reader takes a date or an amount in at a glance; broken over lines it reads as several facts and makes the row tall (D-274)',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * row-overlap (D-275): in a row (a flex or grid container, a list row, a table cell) the drawn text of one child covers the box of a
 * sibling by more than 1 px in both directions. Always an error. The drawn text is the Range rects of the child's text
 * nodes, line by line, outside clipping boxes (so a long address that runs out of its own box is measured where it is drawn); the sibling is its border box when it is a
 * control (button, link, field, select), else its own drawn text. Left out: a child placed absolutely or fixed (a badge on an avatar),
 * visually hidden text (a box of 1 px or less), dialogs, menus, popovers and everything inside them. Reported on the container, naming
 * both children. Runs in one document, in the page and in each frame, like cell-two-facts.
 */
export function rowOverlap(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const SKIP = 'dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [popover]';
    const CONTROL = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/;
    const asBox = (q) => ({ l: q.left, t: q.top, r: q.right, b: q.bottom });
    // where the child's own words are drawn, one box per line (nested clipping boxes and skipped parts excluded). Lines, not their
    // bounding box: a tall block's bounding box covers a sibling that none of its lines touches.
    const textBoxes = (el) => {
        const rects = [];
        const visit = (n) => {
            for (const c of n.childNodes) {
                if (c.nodeType === Node.TEXT_NODE) {
                    if (!(c.textContent ?? '').trim())
                        continue;
                    const range = document.createRange();
                    range.selectNodeContents(c);
                    rects.push(...range.getClientRects());
                }
                else if (c.nodeType === Node.ELEMENT_NODE) {
                    const e = c;
                    if (e.matches(SKIP))
                        continue;
                    const cs = getComputedStyle(e);
                    if (cs.display === 'none' || cs.visibility === 'hidden')
                        continue;
                    if (cs.position === 'absolute' || cs.position === 'fixed')
                        continue;
                    if (/^(SCRIPT|STYLE|SVG)$/i.test(e.tagName))
                        continue;
                    // text under a closed details is not drawn, though its Range still has rects
                    if (!e.checkVisibility({ visibilityProperty: true }))
                        continue;
                    // a box that clips or scrolls its text keeps it inside itself
                    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')
                        continue;
                    visit(e);
                }
            }
        };
        visit(el);
        const boxes = rects.filter((q) => q.width > 1 && q.height > 1).map(asBox);
        // a child that clips its own text (an ellipsis line) draws nothing outside its box
        const cs = getComputedStyle(el);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible')
            return boxes;
        const own = asBox(el.getBoundingClientRect());
        return boxes
            .map((b) => ({
            l: Math.max(b.l, own.l),
            t: Math.max(b.t, own.t),
            r: Math.min(b.r, own.r),
            b: Math.min(b.b, own.b),
        }))
            .filter((b) => b.r - b.l > 1 && b.b - b.t > 1);
    };
    const out = [];
    const rows = root.querySelectorAll('*');
    for (const row of rows) {
        if (out.length >= 20)
            break;
        if (row.closest(SKIP) || !row.checkVisibility({ visibilityProperty: true }))
            continue;
        const cs = getComputedStyle(row);
        const isRow = /flex|grid/.test(cs.display) || row.matches('li, td, th');
        if (!isRow)
            continue;
        const kids = [];
        for (const el of row.children) {
            if (el.matches(SKIP))
                continue;
            const ks = getComputedStyle(el);
            if (ks.display === 'none' || ks.visibility === 'hidden')
                continue;
            if (ks.position === 'absolute' || ks.position === 'fixed')
                continue;
            const q = el.getBoundingClientRect();
            if (q.width <= 1 || q.height <= 1)
                continue;
            const text = textBoxes(el);
            kids.push({ el, text, box: CONTROL.test(el.tagName) ? [asBox(q)] : text });
        }
        let hit = null;
        for (const a of kids) {
            if (hit)
                break;
            const own = a.el.getBoundingClientRect();
            for (const b of kids) {
                if (hit)
                    break;
                if (a === b)
                    continue;
                for (const t of a.text) {
                    // only a line that leaves its own child's box counts: a control's label against the control itself is not an overlap
                    const leaves = t.r > own.right + 1 || t.b > own.bottom + 1 || t.l < own.left - 1 || t.t < own.top - 1;
                    if (!leaves)
                        continue;
                    for (const x of b.box) {
                        const w = Math.min(t.r, x.r) - Math.max(t.l, x.l);
                        const h = Math.min(t.b, x.b) - Math.max(t.t, x.t);
                        // two text lines: their boxes (the font's ascent and descent) touch a little when the lines are tight; the glyphs overlap only past a third of the shorter line
                        const need = CONTROL.test(b.el.tagName) ? 1 : Math.min(t.b - t.t, x.b - x.t) / 3;
                        if (w > 1 && h > need) {
                            hit = { a: a.el, b: b.el, w, h };
                            break;
                        }
                    }
                    if (hit)
                        break;
                }
            }
        }
        if (!hit)
            continue;
        const q = row.getBoundingClientRect();
        out.push({
            rule: 'row-overlap',
            selector: path(row),
            message: `the text of ${path(hit.a)} is drawn over ${path(hit.b)} by ${r1(hit.w)} x ${r1(hit.h)} px in ${path(row)}`,
            expected: 'in a row the text of one child stays inside its own box: the text child shrinks (min-width: 0) and breaks a long address or URL (overflow-wrap: anywhere), and the action goes to its own line when both do not fit',
            note: 'use the kit row, ul.list li with a .grow text and the action beside it; do not give the text a fixed width (D-275)',
            rect: { x: r1(q.left), y: r1(q.top), width: r1(q.width), height: r1(q.height) },
            error: true,
        });
    }
    return out;
}
/**
 * card-padding-even (D-276, tick f12): in a card or panel whose height comes from its content, the space from the top edge to the first
 * drawn line of text and from the last line to the bottom edge differ by 8 px or less. Always an error. The usual cause is the last
 * child's bottom margin added to the padding. Skipped: a card whose height is not its content's (a fixed or minimum height, a grid or flex
 * item stretched to its neighbour; read by setting the height to max-content for a moment and putting it back, on rows of its own when it
 * shares its neighbours' through a subgrid), a card with media or a
 * child that has its own background at its top or bottom edge (an image, a footer band), and a card with no text. Runs in one document.
 */
export function cardPaddingEven(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const out = [];
    for (const card of root.querySelectorAll('.card, .panel, [data-slot="card"]')) {
        if (out.length >= 20)
            break;
        if (!(card instanceof HTMLElement) || !card.checkVisibility({ visibilityProperty: true }))
            continue;
        const box = card.getBoundingClientRect();
        // the height must come from the content
        const before = [card.style.height, card.style.minHeight, card.style.gridTemplateRows];
        card.style.height = 'max-content';
        card.style.minHeight = '0';
        if (getComputedStyle(card).gridTemplateRows.startsWith('subgrid'))
            card.style.gridTemplateRows = 'none';
        const natural = card.getBoundingClientRect().height;
        card.style.height = before[0];
        card.style.minHeight = before[1];
        card.style.gridTemplateRows = before[2];
        if (Math.abs(natural - box.height) > 1)
            continue;
        // the first and the last drawn line of text, and any box that touches an edge
        let top = Number.POSITIVE_INFINITY;
        let bottom = Number.NEGATIVE_INFINITY;
        let edge = false;
        const walker = document.createTreeWalker(card, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (n.nodeType === Node.TEXT_NODE) {
                const p = n.parentElement;
                if (!p || !(n.textContent ?? '').trim() || !p.checkVisibility({ visibilityProperty: true }))
                    continue;
                const range = document.createRange();
                range.selectNodeContents(n);
                for (const rc of range.getClientRects()) {
                    if (rc.height === 0)
                        continue;
                    top = Math.min(top, rc.top);
                    bottom = Math.max(bottom, rc.bottom);
                }
                continue;
            }
            const e = n;
            if (e === card)
                continue;
            const cs = getComputedStyle(e);
            if (cs.display === 'none')
                continue;
            const rc = e.getBoundingClientRect();
            if (rc.width === 0 || rc.height === 0)
                continue;
            const drawn = /^(IMG|VIDEO|SVG|PICTURE|CANVAS|IFRAME)$/i.test(e.tagName) ||
                (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
                cs.backgroundImage !== 'none';
            // a drawn box (a mark, a notice, a field, a button) is content too: the card's space is read to the first and last thing drawn
            const ownBox = drawn ||
                /^(INPUT|SELECT|TEXTAREA|BUTTON|HR)$/.test(e.tagName) ||
                ['Top', 'Bottom', 'Left', 'Right'].some((s) => Number.parseFloat(cs[`border${s}Width`]) > 0);
            if (ownBox) {
                top = Math.min(top, rc.top);
                bottom = Math.max(bottom, rc.bottom);
            }
            if (drawn && (rc.top - box.top < 2 || box.bottom - rc.bottom < 2))
                edge = true;
        }
        // a box with its own padding or border at an edge (a list of padded rows, a form) spaces itself: not the card's padding
        for (const key of ['firstElementChild', 'lastElementChild']) {
            for (let e = card[key]; e; e = e[key]) {
                const cs = getComputedStyle(e);
                const side = key === 'firstElementChild' ? 'Top' : 'Bottom';
                if (cs.display !== 'none' &&
                    (Number.parseFloat(cs[`padding${side}`]) > 0 ||
                        Number.parseFloat(cs[`border${side}Width`]) > 0))
                    edge = true;
            }
        }
        if (edge || !Number.isFinite(top))
            continue;
        const above = top - box.top;
        const below = box.bottom - bottom;
        if (Math.abs(above - below) <= 8)
            continue;
        const id = card.id ? `#${card.id}` : `.${[...card.classList].slice(0, 2).join('.')}`;
        out.push({
            rule: 'card-padding-even',
            selector: `${card.tagName.toLowerCase()}${id}`,
            message: `${card.tagName.toLowerCase()}${id} has ${r1(above)}px above its text and ${r1(below)}px below it`,
            expected: 'the same space above the first line and below the last line, within 8px',
            note: 'the last child of a card adds no bottom margin (margin-block-end: 0), or the padding is not doubled by it (D-276)',
            rect: { x: r1(box.left), y: r1(box.top), width: r1(box.width), height: r1(box.height) },
            error: true,
        });
    }
    return out;
}
/**
 * one-current (D-277, tick 5mk): in one navigation (a `nav`, a `role=navigation`, or a kit `.menu-group` outside any nav) at most one
 * item is marked as the page (`aria-current` page or true) on one level; a parent and its open child may both be marked, they sit on
 * different levels (counted by the lists between the item and its navigation). A second case: an item without that mark whose computed
 * background equals a marked item's, while some other item has a different one, and the pointer and the focus are not on it (a hovered
 * item may share the look). The language switch and the switchers (`.switcher`, `.user-lang`, `[data-lang-switch]`) are groups of their
 * own. Always an error. Runs in one document, in the page and in each frame.
 */
export function oneCurrent(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const own = '.switcher, .user-lang, [data-lang-switch], [data-product-switcher]';
    const unitOf = (el) => el.closest(own) ?? el.closest('nav, [role="navigation"]') ?? el.closest('.menu-group');
    const marked = (el) => /^(page|true)$/.test(el.getAttribute('aria-current') ?? '');
    const groups = new Map();
    for (const el of root.querySelectorAll('a, button, [role="menuitem"], [role="link"]')) {
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const u = unitOf(el);
        if (!u)
            continue;
        groups.set(u, [...(groups.get(u) ?? []), el]);
    }
    const level = (el, u) => {
        let n = 0;
        for (let p = el.parentElement; p && p !== u; p = p.parentElement)
            if (/^(UL|OL)$/.test(p.tagName) || p.getAttribute('role') === 'group')
                n++;
        return n;
    };
    const out = [];
    const add = (el, message) => {
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'one-current',
            selector: path(el),
            message,
            expected: 'exactly one item of a menu is marked and looks like the page the person is on',
            note: 'a person finds the open page by the one marked item; mark one item with aria-current (a parent and its open child sit on two levels), and give no other item the current background (D-277)',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    };
    const bg = (el) => getComputedStyle(el).backgroundColor;
    const clear = (c) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
    for (const [u, items] of groups) {
        const current = items.filter(marked);
        const byLevel = new Map();
        for (const c of current)
            byLevel.set(level(c, u), [...(byLevel.get(level(c, u)) ?? []), c]);
        for (const same of byLevel.values())
            if (same.length > 1)
                add(same[1], `${same.length} items of ${path(u)} are marked as the current page (${same
                    .map((s) => `"${(s.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`)
                    .join(', ')})`);
        if (current.length === 0)
            continue;
        const lit = new Set(current.map(bg).filter((c) => !clear(c)));
        if (lit.size === 0)
            continue;
        for (const el of items) {
            if (marked(el) || !lit.has(bg(el)))
                continue;
            if (items.every((o) => bg(o) === bg(el)))
                continue;
            if (el.matches(':hover, :focus, :focus-within, :focus-visible, :active'))
                continue;
            add(el, `"${(el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24)}" in ${path(u)} has the current page's background but is not marked`);
        }
    }
    return out;
}
/**
 * bar-word-cut (D-279, tick bnc): a name in the bar is shown whole or not at all, and a tab strip that runs past its frame says so.
 * Always an error. Three reads: (1) the text of a brand (`.brand .word`, `.brand .sub`), a bar link (`.bar-nav a`, a direct `a` of
 * `.bar-inner`) or a tab, while visible, is drawn narrower than its content (scrollWidth above clientWidth by more than 1 px in a box that
 * clips, e.g. an ellipsis: "Forsp..."); (2) a brand word that sits partly past the brand's own edge; (3) a `.tab-list` wider than its box
 * (scrollWidth above clientWidth) with no fade on it or on its wrapper (a mask-image, or a gradient background), so nothing shows that
 * there are more tabs. A brand word moved wholly out of the brand's box (the phone bar shows the mark only) is not drawn, so it is not
 * read. Measured in each frame like the other bar rules.
 */
export function barWordCut(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    const push = (el, message, expected) => {
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'bar-word-cut',
            selector: path(el),
            message,
            expected,
            note: "a half word reads as a fault and hides what the product is called; show the whole word, or the mark alone with the full name in the link's accessible name, and give a strip with more tabs than room a fade at its edge (D-279)",
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    };
    const texts = root.querySelectorAll('.brand .word, .brand .sub, .bar-nav a, .bar-inner > a:not(.brand), .tab');
    for (const el of texts) {
        if (out.length >= 20)
            break;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0)
            continue;
        const brand = el.closest('.brand');
        if (brand) {
            const b = brand.getBoundingClientRect();
            // moved out of the brand's box: the mark only, nothing drawn
            if (r.left >= b.right - 1 || r.top >= b.bottom - 1)
                continue;
            if (r.right > b.right + 1) {
                push(el, `"${(el.textContent ?? '').trim()}" in ${path(el)} is drawn ${r1(b.right - r.left)}px wide of ${r1(r.width)}px: part of the word is cut off`, 'the whole word, or the mark alone');
                continue;
            }
        }
        const cs = getComputedStyle(el);
        if (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) {
            push(el, `"${(el.textContent ?? '').trim()}" in ${path(el)} is drawn ${el.clientWidth}px wide of ${el.scrollWidth}px: the text is cut`, 'the whole text, or none of it');
        }
    }
    for (const strip of root.querySelectorAll('.tab-list')) {
        if (out.length >= 20)
            break;
        if (!strip.checkVisibility({ visibilityProperty: true }))
            continue;
        if (strip.scrollWidth <= strip.clientWidth + 1)
            continue;
        let cue = false;
        for (let n = strip, i = 0; n && i < 2; n = n.parentElement, i++) {
            const cs = getComputedStyle(n);
            if (cs.maskImage !== 'none' || cs.backgroundImage.includes('gradient'))
                cue = true;
        }
        if (cue)
            continue;
        push(strip, `${path(strip)} holds ${strip.scrollWidth}px of tabs in ${strip.clientWidth}px and shows no sign that more tabs are out of sight`, "a fade at the strip's edge where it has more to scroll to");
    }
    return out;
}
/**
 * ghost-filled (D-280, tick cqa): a button whose markup says it is the quiet one (`data-variant="ghost"`, or the kit's `ghost` class) is not
 * filled with the primary colour at rest. Always an error. A page with one main action then shows two or more of them, and a person cannot
 * see which to press; one-cta reads marketing pages only and counts what is filled, not what the markup meant. The usual cause is a base
 * rule for a bare button that comes in a later layer than the variant's. Not read: a button the pointer is on or that is pressed. Runs in
 * one document, in the page and in each frame.
 */
export function ghostFilled(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    for (const el of root.querySelectorAll(':is(button, a, [role="button"], .btn, .button):is([data-variant="ghost"], .ghost)')) {
        if (out.length >= 20)
            break;
        if (el.matches(':hover, :active') || !el.checkVisibility({ visibilityProperty: true }))
            continue;
        const bg = getComputedStyle(el).backgroundColor;
        if (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')
            continue;
        // the primary role as this element resolves it: a product, a theme or an island may set its own
        const probe = document.createElement('span');
        probe.style.cssText = 'display:none;background-color:var(--primary)';
        (el.parentElement ?? el).appendChild(probe);
        const primary = getComputedStyle(probe).backgroundColor;
        probe.remove();
        if (bg !== primary)
            continue;
        const r = el.getBoundingClientRect();
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim();
        out.push({
            rule: 'ghost-filled',
            selector: path(el),
            message: `"${name.slice(0, 40)}" (${path(el)}) is marked ghost but filled with the primary colour ${bg}`,
            expected: 'no fill at rest: a transparent background, the text colour and a thin edge',
            note: 'two filled buttons look equally important; load shadcn-theme.css, and let no later rule for a bare button fill a .btn that names a variant (D-280)',
            rect: { x: r1(r.left), y: r1(r.top), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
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
export function productName(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the right spelling of each joined name by its lower-case key; "for" never takes a space
    const NAMES = {
        forspring: 'Forspring',
        sitespring: 'SiteSpring',
        dataspring: 'DataSpring',
        appspring: 'AppSpring',
        pulsespring: 'PulseSpring',
        flowspring: 'FlowSpring',
        brainspring: 'BrainSpring',
    };
    const SKIP = 'code, kbd, samp, pre, script, style, template, noscript, svg, math, textarea, option, head, [data-slop-ok], [data-user-content], [data-example-wrong]';
    // an s after the name is the Danish genitive (Forsprings): the name is read, the s kept
    const NAME = /(?<![\p{L}\p{N}])(for|site|data|app|pulse|flow|brain)([  -]?)spring(s?)(?![\p{L}\p{N}])/giu;
    const seen = new Set();
    const out = [];
    const body = root.body ?? root;
    // one piece of text (a text node, or the value of an alt, title, aria-label or placeholder) of the element `parent`
    const read = (raw, parent, where) => {
        const link = parent.closest('a[href]');
        const text = raw.replace(/\s+/g, ' ').trim();
        // a command: all lower case, starts with the name, a few words, no sentence punctuation
        const words = text.split(' ');
        if (text === text.toLowerCase() &&
            /^(site|data|app|pulse|flow|brain|for)spring$/.test(words[0]) &&
            words.length <= 5 &&
            !/[.!?,;]$/.test(text))
            return;
        for (const m of text.matchAll(NAME)) {
            if (out.length >= 20)
                return;
            const found = m[0];
            const key = (m[1] + 'spring').toLowerCase();
            // "for spring" is English; only the joined "forspring" is the name
            if (key === 'forspring' && m[2] !== '')
                continue;
            const right = NAMES[key] + (m[3] ?? '').toLowerCase();
            if (found === right)
                continue;
            // the word the match sits in, to read an address, a path, a flag or a package name
            const at = m.index ?? 0;
            let from = at;
            while (from > 0 && !/\s/.test(text[from - 1]))
                from--;
            let to = at + found.length;
            while (to < text.length && !/\s/.test(text[to]))
                to++;
            const token = text.slice(from, to).replace(/[.,;:!?)"'”’»]+$/, '');
            const rest = token.replace(found, '');
            if (/[/@:_\\]|\.[a-z]|^[$~]|^--/i.test(token) || rest.includes('-'))
                continue;
            if (link && link.getAttribute('href').toLowerCase().includes(key))
                continue;
            const id = `${found} ${right}`;
            if (seen.has(id))
                continue;
            seen.add(id);
            const r = parent.getBoundingClientRect();
            out.push({
                rule: 'product-name',
                selector: path(parent),
                message: `${where}says "${found}"; write ${right}`,
                expected: `${right}: one word, a capital S in the middle (the suite's product names)`,
                note: 'a product name is written the same way everywhere, never lower case, upper case or split in two (brand/README.md section 2, D-173); a genitive s and an alt, title, aria-label or placeholder are read too (D-256); an address, a command or a link to the lower-case form is not read',
                rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
                error: true,
            });
        }
    };
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (out.length >= 20)
            break;
        const parent = node.parentElement;
        const raw = node.nodeValue ?? '';
        if (!parent || !/spring/i.test(raw))
            continue;
        if (parent.closest(SKIP))
            continue;
        if (!parent.checkVisibility({ visibilityProperty: true }))
            continue;
        read(raw, parent, 'text ');
    }
    // alt, title, aria-label and placeholder of a visible element, and the meta description (D-256)
    for (const el of body.querySelectorAll('[alt], [title], [aria-label], [placeholder]')) {
        if (out.length >= 20)
            break;
        if (el.closest(SKIP) || !el.checkVisibility({ visibilityProperty: true }))
            continue;
        for (const attr of ['alt', 'title', 'aria-label', 'placeholder']) {
            const v = el.getAttribute(attr);
            if (v && /spring/i.test(v))
                read(v, el, `${attr} `);
        }
    }
    const meta = document.querySelector('meta[name="description" i]');
    if (meta && /spring/i.test(meta.getAttribute('content') ?? ''))
        read(meta.getAttribute('content') ?? '', meta, 'meta description ');
    return out;
}
export function chromeTone(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const SKIP = 'code, kbd, samp, pre, script, style, template, noscript, svg, math, select, option, textarea, head, [data-third-party-words], [data-slop-ok], [data-user-content]';
    const CHROME = [
        'button',
        'a[href]',
        '[role="button"]',
        '[role="tab"]',
        '[role="menuitem"]',
        'th',
        '[role="columnheader"]',
        'label',
        'legend',
        'summary',
        'caption',
        '.notice',
        '.toast',
        '[role="alert"]',
        '[role="status"]',
        '.dialog-title',
        '.sheet-title',
        'dialog h1, dialog h2, dialog h3',
        '.data-state',
        '.tab',
        '.chip',
        '.tag',
    ].join(', ');
    const BANG = /[!！]/;
    const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}️/u;
    const seen = new Set();
    const out = [];
    const body = root.body ?? root;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (out.length >= 20)
            break;
        const parent = node.parentElement;
        const raw = node.nodeValue ?? '';
        if (!parent || !(BANG.test(raw) || EMOJI.test(raw)))
            continue;
        if (parent.closest(SKIP))
            continue;
        const chrome = parent.closest(CHROME);
        if (!chrome)
            continue;
        if (!parent.checkVisibility({ visibilityProperty: true }))
            continue;
        const text = raw.replace(/\s+/g, ' ').trim();
        const bang = BANG.test(text);
        const selector = path(chrome);
        const key = `${selector} ${text}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        // the element's name: its role or tag, and its own label
        const kind = chrome.getAttribute('role') ||
            (chrome.matches('.notice') ? 'notice' : '') ||
            (chrome.matches('.toast') ? 'toast' : '') ||
            (chrome.matches('.data-state') ? 'empty state' : '') ||
            chrome.tagName.toLowerCase();
        const label = text.length > 40 ? text.slice(0, 39) + '…' : text;
        const r = chrome.getBoundingClientRect();
        out.push({
            rule: 'chrome-tone',
            selector,
            message: `${kind} "${label}" has ${bang ? 'an exclamation mark' : 'an emoji'}; product text has none (brand/README.md section 7)`,
            expected: 'plain words in product chrome: no exclamation mark, no emoji',
            note: 'the product speaks calmly and plainly; a customer’s own text (data-user-content) and marketing copy are not read (D-173)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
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
export function textRules(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const MARKED = '[data-example-wrong], [data-user-content], [data-third-party-words]';
    const SKIP = `code, kbd, samp, pre, script, style, template, noscript, math, textarea, option, head, svg title, svg desc, ${MARKED}`;
    const body = root.body ?? root;
    const out = [];
    const counts = new Map();
    const seen = new Set();
    const clip = (s) => (s.length > 40 ? s.slice(0, 39) + '…' : s);
    const add = (rule, el, message, expected, note, review = false) => {
        const key = `${rule} ${path(el)} ${message}`;
        if (seen.has(key) || (counts.get(rule) ?? 0) >= 20)
            return;
        seen.add(key);
        counts.set(rule, (counts.get(rule) ?? 0) + 1);
        const r = el.getBoundingClientRect();
        out.push({
            rule,
            selector: path(el),
            message,
            expected,
            note,
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            ...(review ? { advisory: true } : { error: true }),
        });
    };
    const visible = (el) => el.checkVisibility({ visibilityProperty: true });
    // the visible, read text nodes of the document, each with its element
    const nodes = [];
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        const text = n.nodeValue ?? '';
        if (!el || text.trim() === '' || el.closest(SKIP) || !visible(el))
            continue;
        nodes.push({ text, el });
    }
    const BANG = /[!！]/;
    const note = (da, why) => `${why} (Danish rule "${da}", brand/README.md how we write, D-256)`;
    const EMOJI = /(\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}])(️?)/gu;
    const TEXT_MARK = /^[©®™ℹ↔-↪▪▫▶◀◻-◾]$/u;
    const emojiIn = (s) => {
        for (const m of s.matchAll(EMOJI))
            if (m[2] === '️' || !TEXT_MARK.test(m[1]))
                return m[1];
        return null;
    };
    const hex = (s) => `U+${s.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
    // a range of two dates or times (D-283): each side of the spaced en dash is a number with, at most, a month or weekday name, a year,
    // a clock time or am/pm beside it. The names come from Intl, in the kit's languages, so "3 kunder - 2 svar" is no range.
    const names = new Set(['am', 'pm', 'kl']);
    for (const lang of ['da', 'en', 'sv', 'de', 'es'])
        for (const width of ['long', 'short']) {
            const month = new Intl.DateTimeFormat(lang, { month: width, day: 'numeric', timeZone: 'UTC' });
            const weekday = new Intl.DateTimeFormat(lang, { weekday: width, timeZone: 'UTC' });
            for (let i = 0; i < 12; i++)
                for (const p of [
                    ...month.formatToParts(Date.UTC(2026, i, 15)),
                    ...weekday.formatToParts(Date.UTC(2026, 0, 1 + i)),
                ])
                    if (p.type === 'month' || p.type === 'weekday')
                        names.add(p.value.toLowerCase().replace(/\./g, ''));
        }
    const isDatePart = (w) => {
        const t = w.toLowerCase().replace(/[.,()]/g, '');
        return /^\d{1,4}([:/-]\d{1,2})*(st|nd|rd|th|am|pm)?$/.test(t) || names.has(t);
    };
    const dateSide = (words) => {
        const run = [];
        for (const w of words) {
            if (!isDatePart(w))
                break;
            run.push(w);
        }
        return run.some((w) => /\d/.test(w));
    };
    const pauseDash = (flat) => {
        if (/—/.test(flat))
            return true;
        const parts = flat.split(/\s–\s/);
        for (let i = 1; i < parts.length; i++) {
            const before = parts[i - 1].trim().split(' ').reverse();
            const after = parts[i].trim().split(' ');
            // a date has a name, a clock time or a year on one of its sides: "2 – 3" alone stays an error, "26 Oct – 1 Nov" and "9:00 – 17:00" pass
            const near = [...before.slice(0, 4), ...after.slice(0, 4)];
            const dated = near.some((w) => names.has(w.toLowerCase().replace(/[.,()]/g, '')) || /\d[:/]\d|^\d{4}$/.test(w));
            if (!dated || !dateSide(before) || !dateSide(after))
                return true;
        }
        return false;
    };
    for (const { text, el } of nodes) {
        const flat = text.replace(/\s+/g, ' ').trim();
        const cell = el.closest('td, th[scope="row"]');
        const dash = cell
            ? /^[—–-]$/.test((cell.textContent ?? '').replace(/\s+/g, ' ').trim()) && /[—–]/.test(flat)
            : /—|\s–\s/.test(text.replace(/\s+/g, ' ')) && pauseDash(` ${flat} `);
        if (dash)
            add('em-dash', el, `"${clip(flat)}" has ${/—/.test(text) ? 'an em dash' : 'a spaced en dash'}`, 'no em dash and no spaced en dash: a full stop, a colon, a comma or a new sentence; an unspaced range (10–20) and a range of two dates or times are fine; a blank cell stays empty or says so in words', note('tankestreg', 'a dash used as a pause reads as machine copy'));
        if (BANG.test(text))
            add('exclamation-mark', el, `"${clip(flat)}" has an exclamation mark`, 'a full stop: we state, we do not shout', note('udraabstegn', 'the brand voice is calm and plain'));
        const e = emojiIn(text);
        if (e)
            add('emoji', el, `"${clip(flat)}" has an emoji (${hex(e)})`, 'words and the kit icons: no emoji, no flag, no star or check mark pictograph', note('emoji', 'the brand does not use emoji'));
    }
    // attributes of a visible element, and the meta description, for the exclamation mark
    for (const el of body.querySelectorAll('[placeholder], [alt], [title], [aria-label]')) {
        if (el.closest(SKIP) || !visible(el))
            continue;
        for (const attr of ['placeholder', 'alt', 'title', 'aria-label']) {
            const v = el.getAttribute(attr);
            if (v && BANG.test(v))
                add('exclamation-mark', el, `${attr}="${clip(v)}" has an exclamation mark`, 'a full stop: we state, we do not shout', note('udraabstegn', 'the brand voice is calm and plain'));
        }
    }
    const meta = document.querySelector('meta[name="description" i]');
    const desc = meta?.getAttribute('content') ?? '';
    if (meta && BANG.test(desc))
        add('exclamation-mark', meta, `meta description "${clip(desc)}" has an exclamation mark`, 'a full stop: we state, we do not shout', note('udraabstegn', 'the brand voice is calm and plain'));
    // headings: the heading's visible text, found by its tag or its role
    const textOf = (el) => nodes
        .filter((n) => el.contains(n.el))
        .map((n) => n.text)
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
    const MONTH = /^\d{1,2}\.\s+(?:januar|februar|marts|april|maj|juni|juli|august|september|oktober|november|december)\b/i;
    const headingEls = [...body.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')];
    const headingSet = new Set(headingEls);
    for (const h of headingEls) {
        if (h.closest(SKIP) || !visible(h))
            continue;
        const t = textOf(h);
        if (t === '')
            continue;
        if (!MONTH.test(t) && /^(?:\d{1,3}[.)]|\d{1,3}(?:\.\d{1,3})+\.?)(?=\s|$)/.test(t))
            add('heading-number', h, `heading "${clip(t)}" starts with a number and a full stop or bracket`, 'a heading without a list number: the order is the page’s, not the heading’s', note('overskrift-nummer', 'a numbered heading reads as a manual'));
        if (/(?<!\d),|,(?!\d)/.test(t))
            add('heading-comma', h, `heading "${clip(t)}" has a comma`, 'a heading is a short phrase with no comma: split it, or move the second thought into the text below', note('overskrift-komma', 'a comma makes a heading a sentence'), true);
    }
    // many commas: the text of one block (its own text and its inline children, joined), sentence by sentence
    const ABBR = /\b(kr|fx|bl\.a|f\.eks|m\.fl|e\.g|i\.e|etc|vs|ca|osv|dvs|mv)\./gi;
    const blocks = new Map();
    for (const { text, el } of nodes) {
        let b = el;
        while (b && b !== body && /^(inline|contents)/.test(getComputedStyle(b).display))
            b = b.parentElement;
        if (!b || headingSet.has(b) || b.closest('h1, h2, h3, h4, h5, h6, [role="heading"]'))
            continue;
        blocks.set(b, (blocks.get(b) ?? '') + text);
    }
    for (const [b, raw] of blocks) {
        const flat = raw
            .replace(/\s+/g, ' ')
            .replace(ABBR, (m) => m.replace(/\./g, ''))
            .replace(/(\d),(\d)/g, '$1$2')
            .trim();
        for (const sentence of flat.split(/(?<=[.!?…])\s+/)) {
            const bare = sentence.replace(/\([^)]*\)/g, '');
            let n = 0;
            for (let at = bare.indexOf(','); at >= 0; at = bare.indexOf(',', at + 1)) {
                const before = bare.slice(0, at).split(/\s/).pop() ?? '';
                const after = bare
                    .slice(at + 1)
                    .trimStart()
                    .split(/\s/)[0] ?? '';
                if (!/\d/.test(before) && !/\d/.test(after))
                    n++;
            }
            if (n >= 4)
                add('many-commas', b, `a sentence has ${n} commas: "${clip(sentence)}"`, 'a sentence of three commas at most: split it in two (advice)', note('mange-kommaer', 'a long sentence with many commas is hard to read'), true);
        }
    }
    // images
    const gone = (el) => el.closest(`[aria-hidden="true"], ${MARKED}`) !== null || !visible(el);
    const GENERIC = /^(?:image|img|picture|photo|foto|billede|logo|icon|ikon|graphic|grafik|screenshot)(?: \d+)?$|\.(?:png|jpe?g|gif|webp|avif|svg)$/i;
    for (const el of body.querySelectorAll('img, [role="img"], input[type="image" i]')) {
        if (gone(el))
            continue;
        const role = el.getAttribute('role');
        if (el.tagName === 'IMG' && role !== 'img') {
            if (el.getAttribute('alt') === null && role !== 'presentation' && role !== 'none')
                add('alt-text', el, `img has no alt attribute (src ${clip(el.getAttribute('src') ?? '')})`, 'alt with what the image shows or means here, or alt="" when it is only decoration', note('alt-tekst', 'a screen reader reads the alt in place of the image'));
        }
        else if (el.tagName === 'INPUT') {
            const alt = (el.getAttribute('alt') ?? '').trim();
            if (alt === '')
                add('alt-text', el, 'input type=image has no alt', 'alt with what the button does ("Search")', note('alt-tekst', 'an image button is named by its alt'));
            else if (GENERIC.test(alt.replace(/[\s._-]+/g, ' ')))
                add('alt-text', el, `alt="${clip(alt)}" says nothing`, 'alt with what the button does', note('alt-tekst', 'a generic word or file name tells the listener nothing'), true);
        }
        else if (role === 'img') {
            const label = (el.getAttribute('aria-label') ?? '').trim();
            const by = el.getAttribute('aria-labelledby');
            const title = el.tagName.toLowerCase() === 'svg'
                ? el.querySelector(':scope > title')?.textContent?.trim()
                : '';
            if (label === '' && !by && !title)
                add('alt-text', el, `${el.tagName.toLowerCase()} role=img has no aria-label`, 'aria-label with what the image shows or means here', note('alt-tekst', 'an image with no name is skipped or read as "image" by a screen reader'));
            else if (label !== '' && GENERIC.test(label.replace(/[\s._-]+/g, ' ')))
                add('alt-text', el, `aria-label="${clip(label)}" says nothing`, 'aria-label with what the image shows or means here', note('alt-tekst', 'a generic word or file name tells the listener nothing'), true);
        }
    }
    // the one mark: data-example-wrong. data-tjek is no mark at all.
    for (const el of body.querySelectorAll('[data-tjek]'))
        add('text-opt-out', el, 'data-tjek is used', 'no data-tjek: it is not a mark in this kit; fix the text, or mark a wrong example on purpose with data-example-wrong', 'the only way out of the text rules is data-example-wrong on a wrong example the design book shows (D-256)');
    const marked = [...body.querySelectorAll('[data-example-wrong]')].filter((e) => !e.parentElement?.closest('[data-example-wrong]'));
    if (marked.length > 0)
        add('text-opt-out', marked[0], `${marked.length} element${marked.length === 1 ? ' is' : 's are'} marked data-example-wrong: the text rules skip ${marked.length === 1 ? 'it' : 'them'}`, 'data-example-wrong only on a wrong example shown on purpose', 'a count line, so a page that marks too much shows it (D-256)', true);
    return out;
}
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
export function contentWidth(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    // the guideline's content width (brand/README.md, marketing.md: about 1200 px), the wide breakpoint, and a 1 px tolerance
    const CONTENT = 1200;
    const WIDE = 1280;
    const TOLERANCE = 1;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    const win = typeof window === 'undefined' ? null : window;
    if (!win || !(win.innerWidth >= WIDE))
        return out;
    const px = (v) => parseFloat(v) || 0;
    const name = (el) => {
        const label = el.getAttribute('aria-label')?.trim();
        if (label)
            return label.slice(0, 40);
        const h = el.querySelector('h1, h2, h3, h4, h5, h6');
        const t = (h?.textContent ?? '').replace(/\s+/g, ' ').trim();
        return t ? t.slice(0, 40) : path(el);
    };
    // the content width of a box: its border box less its own padding and border
    const content = (r, cs) => r.width -
        px(cs.paddingLeft) -
        px(cs.paddingRight) -
        px(cs.borderLeftWidth) -
        px(cs.borderRightWidth);
    const visibleKids = (el) => [...el.children].filter((c) => {
        if (c.matches('script, style, template'))
            return false;
        const cs = getComputedStyle(c);
        if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed')
            return false;
        return c.getBoundingClientRect().width > 0;
    });
    for (const main of root.querySelectorAll('main')) {
        for (const el of main.children) {
            if (out.length >= 20)
                return out;
            if (el.matches('script, style, template'))
                continue;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.display === 'contents')
                continue;
            if (cs.position === 'absolute' || cs.position === 'fixed')
                continue;
            if (!el.checkVisibility({ visibilityProperty: true }))
                continue;
            const r = el.getBoundingClientRect();
            const own = content(r, cs);
            if (own <= CONTENT + TOLERANCE)
                continue;
            // a band (painted or not: the usual white-on-white section holding a .container): every visible in-flow child's content fits the content width
            const kids = visibleKids(el);
            if (kids.length > 0 &&
                kids.every((k) => content(k.getBoundingClientRect(), getComputedStyle(k)) <= CONTENT + TOLERANCE))
                continue;
            out.push({
                rule: 'content-width',
                selector: path(el),
                message: `block "${name(el)}" is ${r1(r.width)}px wide; content stops at about ${CONTENT}px`,
                expected: `at most ${CONTENT}px of content plus the block's own side padding, centred (a band, painted or not, may be full width if what is inside it stops at ${CONTENT}px)`,
                note: 'content wider than about 1200 px at a desktop width pulls the eye across the window and reads as another site (brand/README.md, marketing.md)',
                rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
                error: true,
            });
        }
    }
    return out;
}
/**
 * one-h1 (D-168): exactly one h1 on a page. Counted in the page document: an h1 that is hidden (display or visibility, so no
 * checkVisibility) or inside [data-ui-audit-specimen] (a specimen the page shows, such as the demo's sign-in card; role=presentation does not remove an h1 from the accessibility tree, so it is no exemption) does not count. Two or more is always the finding; no h1 is the finding only for a page, a document with a main landmark
 * (`main` or `[role=main]`), and a document with no main is a fragment (a partial view) and is exempt from it; it names the
 * count and the first two (a page with none says so). The finding's rect is the first h1's, else the window's top. A page-level rule:
 * ui-audit runs it on the page only, never in a frame (a frame is a region of a page that has its own h1), and `basicsMeasures`
 * leaves it out for the same reason, so a product's own-frame check does not report every region as having no h1. Heading ORDER is
 * skipped-heading's. Error, like text-wrap.
 */
export function oneH1(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const text = (el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const h1s = [...root.querySelectorAll('h1')].filter((h) => !h.closest('[data-ui-audit-specimen]') && h.checkVisibility({ visibilityProperty: true }));
    if (h1s.length === 1)
        return [];
    // No h1 is a finding only for a PAGE (it has a main landmark); a document with no main is a fragment (a partial view, a fixture).
    if (h1s.length === 0 && !root.querySelector('main, [role="main"]'))
        return [];
    const first = h1s[0];
    const r = first ? first.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0 };
    const named = h1s.slice(0, 2).map((h) => `"${text(h)}" (${path(h)})`);
    return [
        {
            rule: 'one-h1',
            selector: first ? path(first) : 'body',
            message: h1s.length === 0
                ? 'the page has no h1; a page has exactly one'
                : `the page has ${h1s.length} h1 elements, the first two ${named.join(' and ')}; a page has exactly one`,
            expected: 'exactly one visible h1, the page title; the other headings step down from it',
            note: 'one h1 names the page for a reader, a screen reader and a search result (axe best-practice page-has-heading-one; heading order is skipped-heading)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        },
    ];
}
/**
 * dialog-fit (D-235): an open dialog fits the window. Read for each open `dialog` (a modal or not) that is visible: (A) it is taller
 * than the window; (B) its actions, `.dialog-actions` or else the last row of buttons, are not fully inside the window or lie
 * outside the dialog's own box (a footer that scrolled away); (C) the window is 1000 px wide or more, the dialog holds more than two
 * fields (input but hidden, select, textarea) and it is narrower than 560 px: the tall narrow modal of D-235. The kit's `.dialog`
 * is 720 px wide at most 90% of the window tall with its body scrolling inside, so only a dialog that undoes that is a finding. A
 * page-level rule, like one-h1: the open dialog sits in the top document and is measured against that window, so ui-audit runs it
 * on the page only and `basicsMeasures` leaves it out. Error.
 */
export function dialogFit(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const box = (r) => ({ x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) });
    const px = (n) => `${Math.round(n)} px`;
    const out = [];
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    for (const dlg of root.querySelectorAll('dialog[open]')) {
        if (!dlg.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = dlg.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1)
            continue;
        const note = 'a form dialog is 720 px wide at most 90% of the window tall, the body scrolling inside, so the buttons are always in reach (D-235)';
        if (r.height > winH + 1) {
            out.push({
                rule: 'dialog-fit',
                selector: path(dlg),
                message: `the dialog is ${px(r.height)} tall in a window ${px(winH)} tall; its buttons can sit below the fold`,
                expected: 'a dialog no taller than the window: max-block-size 90dvh with the body scrolling inside (the kit .dialog does)',
                note,
                rect: box(r),
                error: true,
            });
        }
        const actions = [...dlg.querySelectorAll('.dialog-actions')].filter((a) => a.checkVisibility({ visibilityProperty: true }));
        const last = actions[actions.length - 1];
        if (last) {
            const a = last.getBoundingClientRect();
            const outside = a.top < -1 || a.bottom > winH + 1 || a.left < -1 || a.right > winW + 1;
            const clipped = a.bottom > r.bottom + 1 || a.top < r.top - 1;
            if (outside || clipped) {
                out.push({
                    rule: 'dialog-fit',
                    selector: path(last),
                    message: outside
                        ? `the dialog's actions end at y ${px(a.bottom)} in a window ${px(winH)} tall: they are not fully inside it`
                        : `the dialog's actions lie outside the dialog's own box (y ${px(a.top)} to ${px(a.bottom)}, the dialog ends at ${px(r.bottom)}): scrolled away`,
                    expected: 'the actions fully inside the window, a footer that stays while the body scrolls',
                    note,
                    rect: box(a),
                    error: true,
                });
            }
        }
        const fields = [...dlg.querySelectorAll('input:not([type="hidden"]), select, textarea')].filter((f) => f.checkVisibility({ visibilityProperty: true }));
        if (winW >= 1000 && fields.length > 2 && r.width < 560) {
            out.push({
                rule: 'dialog-fit',
                selector: path(dlg),
                message: `the dialog holds ${fields.length} fields and is ${px(r.width)} wide in a window ${px(winW)} wide: a tall narrow modal`,
                expected: 'a dialog with a form 560 px wide at least in a window of 1000 px or more (the kit takes min(720px, 92vw))',
                note,
                rect: box(r),
                error: true,
            });
        }
    }
    return out;
}
/**
 * one-language (D-212): one language per page (brand/README.md section 7). On a page whose `<html lang>` is `da` or `en`, a block
 * (p, li, td, th, dd, figcaption, blockquote, h1-h6, label, button, a; visible; its own text, inline links and buttons included, nested blocks, `[lang]` descendants
 * and code left out) of 6 words or more that reads as the OTHER language is a review finding: its stop-word hits in that language
 * are at least 2 and at least twice the page language's. An element with its own `lang` is correct markup (WCAG 3.1.2) and is never
 * read; nor is anything in code, pre, kbd, samp, [translate=no], [data-user-content], [data-slop-ok], [data-third-party-words], script, style or template. Identifiers (a token with `_`, `/`, `.`
 * or camelCase) go before the words are split; words with a digit and the suite's product names are not counted. Only da and en are
 * read; aria-label, title, option and image text are not. Self-contained: it runs in the page.
 */
export function oneLanguage(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const page = (document.documentElement.lang || '').toLowerCase().split(/[-_]/)[0] ?? '';
    if (page !== 'da' && page !== 'en')
        return [];
    const DA = new Set('og er det til på med for ikke vi du af der som har kan jeres din dit jer om fra eller skal vil når hvis en et'.split(' '));
    const EN = new Set('the and is to of in for with you we your not this that are it be can will or from if when our an'.split(' '));
    const NAMES = new Set([
        'forspring',
        'dataspring',
        'sitespring',
        'appspring',
        'pulsespring',
        'flowspring',
        'spring',
        'brainspring',
    ]);
    const BLOCK = 'p, li, td, th, dd, figcaption, blockquote, h1, h2, h3, h4, h5, h6, label, button, a';
    // a link or button inside a paragraph is part of its text, so it is a block only on its own (D-212)
    const BIG = 'p, li, td, th, dd, figcaption, blockquote, h1, h2, h3, h4, h5, h6, label';
    // data the product does not control, and quotes marked by hand, are not the page's own words (as product-name, chrome-tone)
    const SKIP = 'code, pre, kbd, samp, [translate="no"], script, style, template, [data-user-content], [data-slop-ok], [data-third-party-words]';
    const tongue = (el) => (el.closest('[lang]')?.getAttribute('lang') || '').toLowerCase().split(/[-_]/)[0];
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the block's own text: its text nodes and its inline descendants; not a nested block, a [lang] element, code or hidden text
    const own = (el) => {
        let s = '';
        for (const n of el.childNodes) {
            if (n.nodeType === 3)
                s += n.textContent ?? '';
            else if (n.nodeType === 1) {
                const c = n;
                if (c.matches(BIG) || c.matches(SKIP) || c.hasAttribute('lang'))
                    continue;
                if (!getComputedStyle(c).display.startsWith('inline'))
                    continue;
                s += own(c);
            }
        }
        return s;
    };
    const words = (text) => text
        .replace(/\b\w*[_./]\w*\b/g, ' ')
        .replace(/\b[a-z]+[A-Z]\w*\b/g, ' ')
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w !== '' && !/\d/.test(w))
        .map((w) => w.toLowerCase())
        .filter((w) => !NAMES.has(w));
    const out = [];
    for (const el of root.querySelectorAll(BLOCK)) {
        if (out.length >= 30)
            break;
        if (el.closest(SKIP) || tongue(el) !== page)
            continue;
        if (el.matches('a, button') &&
            el.parentElement?.closest(BIG) &&
            getComputedStyle(el).display.startsWith('inline'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0)
            continue;
        const text = own(el).replace(/\s+/g, ' ').trim();
        const ws = words(text);
        if (ws.length < 6)
            continue;
        const da = ws.filter((w) => DA.has(w)).length;
        const en = ws.filter((w) => EN.has(w)).length;
        const [mine, other] = page === 'da' ? [da, en] : [en, da];
        if (other < 2 || other < 2 * mine)
            continue;
        const [here, there] = page === 'da' ? ['Danish', 'English'] : ['English', 'Danish'];
        const lead = text.split(' ').slice(0, 3).join(' ');
        out.push({
            rule: 'one-language',
            selector: path(el),
            message: `<${el.tagName.toLowerCase()}> "${lead}" reads as ${there} on ${page === 'en' ? 'an' : 'a'} ${here} page (lang=${page}): translate it or mark it lang="${page === 'da' ? 'en' : 'da'}"`,
            expected: `one language per page: ${here} here, or an element with its own lang`,
            note: 'a stop-word count, so a review: a quote or a name can fool it; an element with its own lang is never read (brand/README.md section 7, WCAG 3.1.2, D-212)',
            rect: { x: r1(rect.x), y: r1(rect.y), width: r1(rect.width), height: r1(rect.height) },
            advisory: true,
        });
    }
    return out;
}
/** All of them, in one list (what ui-audit runs, and what a product's check runs). One-h1 is not here: it is the page's, not a region's. */
export function basicsMeasures(root = document) {
    return [
        ...checkShape(root),
        ...rowActionCentre(root),
        ...controlPadding(root),
        ...lineClip(root),
        ...kitLeak(root),
        ...controlWrap(root),
        ...viewportSpacing(root),
        ...radiusConsistency(root),
        ...measure(root),
        ...rowActionSize(root),
        ...orphanGlyph(root),
        ...buttonGap(root),
        ...hitArea(root),
        ...looksLikeControl(root),
        ...barOverlap(root),
        ...barOneLook(root),
        ...controlRadius(root),
        ...controlHeight(root),
        ...oversizedH1(root),
        ...gradientText(root),
        ...bounceEasing(root),
        ...tightLeading(root),
        ...skippedHeading(root),
        ...cardFlat(root),
        ...ladderRole(root),
        ...textWrap(root),
        ...noticeTouch(root),
        ...stackedTouch(root),
        ...loneOffset(root),
        ...tableScrollNeedless(root),
        ...cellBaselines(root),
        ...tableLastControlVisible(root),
        ...productName(root),
        ...chromeTone(root),
        ...textRules(root),
        ...oneLanguage(root),
        ...blockGap(root),
        ...faceByRole(root),
        ...rowControlBaseline(root),
        ...statusNeedsWord(root),
        ...dollMinSize(root),
        ...oneLockup(root),
        ...vagueLinkText(root),
        ...accentHeading(root),
        // focusRing is not here: it moves focus on the page (blur and focus handlers run), so it is ui-audit only
        ...altSaysNothing(root),
        ...stretchedImage(root),
        // contentWidth is not here: it is a site-profile rule (D-168), and basicsMeasures() stays the app profile
    ];
}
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
export function focusRing(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // any CSS colour to [r, g, b, a] through a canvas pixel, so lab, oklch and color-mix come out as sRGB too
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = (value) => {
        if (!g || !value)
            return null;
        g.clearRect(0, 0, 1, 1);
        g.fillStyle = '#000';
        g.fillStyle = value;
        g.fillRect(0, 0, 1, 1);
        const d = g.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const lum = (c) => {
        const [r, gg, b] = c.map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    };
    const ratio = (a, b) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
    };
    // the token as the element sees it, resolved to a colour through a probe beside it, so light-dark() and var() chains come out as
    // the colour in this theme, and a dark or light island (a section that sets its own --ring) gives its own ring, not the page's
    const ringFor = (el) => {
        const host = el.parentElement ?? document.body;
        const tokenProbe = document.createElement('span');
        tokenProbe.style.cssText = 'position:absolute;visibility:hidden;color:var(--ring, transparent)';
        host.append(tokenProbe);
        const c = rgba(getComputedStyle(tokenProbe).color);
        tokenProbe.remove();
        return c;
    };
    // the surface the indicator is drawn on: the nearest opaque background up the tree, else white. CSS draws an outline outside the
    // border edge, so an outline with an offset of 0 or more, and an outer box-shadow ring, sit on the ground AROUND the element (start
    // at its parent); only a negative outline-offset draws inside the box, against the element's own fill.
    const surface = (el, around) => {
        for (let n = around ? el.parentElement : el; n; n = n.parentElement) {
            const c = rgba(getComputedStyle(n).backgroundColor);
            if (c && c[3] >= 0.99)
                return [c[0], c[1], c[2]];
        }
        return [255, 255, 255];
    };
    // the focus indicators the element draws now: the outline and every outer box-shadow layer with a spread of 2px or more (a
    // Tailwind ring with an offset is two layers, the offset one in the background colour and the ring itself); empty when none
    const indicators = (el) => {
        const found = [];
        const cs = getComputedStyle(el);
        if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) {
            const c = rgba(cs.outlineColor);
            if (c && c[3] > 0)
                found.push({
                    colour: c,
                    what: `outline ${cs.outlineWidth}`,
                    around: parseFloat(cs.outlineOffset) >= 0,
                });
        }
        // a computed box-shadow is a comma list; commas inside a colour function do not split it
        for (const layer of cs.boxShadow.split(/,(?![^(]*\))/)) {
            const s = layer.trim();
            if (s === '' || s === 'none' || /\binset\b/.test(s))
                continue;
            const colourText = /(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/i.exec(s)?.[0] ?? '';
            const [, , , spread = 0] = s
                .replace(colourText, ' ')
                .trim()
                .split(/\s+/)
                .map((t) => parseFloat(t))
                .filter((v) => !Number.isNaN(v));
            const c = rgba(colourText);
            if (c && c[3] > 0 && spread >= 2)
                found.push({ colour: c, what: `box-shadow spread ${spread}px`, around: true });
        }
        return found;
    };
    const indicator = (el) => indicators(el)[0] ?? null;
    const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex^="-"])';
    const before = document.activeElement;
    // focus() restores the element but not the caret or selection of the field the person was in
    const selection = (() => {
        try {
            const f = before;
            return f && typeof f.selectionStart === 'number'
                ? {
                    start: f.selectionStart,
                    end: f.selectionEnd ?? f.selectionStart,
                    dir: f.selectionDirection,
                }
                : null;
        }
        catch {
            return null;
        }
    })();
    const seen = new Set();
    const out = [];
    for (const el of root.querySelectorAll(FOCUSABLE)) {
        if (out.length >= 20)
            break;
        if (el.matches(':disabled, [inert]') || el.closest('[inert]'))
            continue;
        if (!('focus' in el) || !el.checkVisibility({ visibilityProperty: true }))
            continue;
        const selector = path(el);
        if (seen.has(selector))
            continue;
        el.focus({ focusVisible: true, preventScroll: true });
        if (document.activeElement !== el)
            continue;
        const rect = el.getBoundingClientRect();
        // a skip link still parked off the window or 1 px small once focused is not a control anyone sees
        const hidden = rect.width <= 1 ||
            rect.height <= 1 ||
            rect.right <= 0 ||
            rect.bottom <= 0 ||
            rect.left >= document.documentElement.clientWidth;
        if (hidden)
            continue;
        seen.add(selector);
        const own = indicators(el);
        let ok = false;
        let reason = '';
        if (own.length) {
            // any layer that is the --ring colour or has 3:1 is a ring (the others may be a ring-offset layer in the background colour)
            const ring = ringFor(el);
            for (const layer of own) {
                const near = ring
                    ? Math.max(...layer.colour.slice(0, 3).map((v, i) => Math.abs(v - ring[i])))
                    : 255;
                if (near <= 10 || ratio(layer.colour, surface(el, layer.around)) >= 3)
                    ok = true;
            }
            if (!ok)
                reason = `its ${own[0].what} is not the --ring colour and has under 3:1 against the surface`;
        }
        else {
            reason = 'it has no outline of 2px or more and no box-shadow ring';
            if (el.matches('input, select, textarea')) {
                // a field whose wrapper draws the ring: an ancestor in :focus-within with a ring of its own
                for (let n = el.parentElement, i = 0; n && i < 3 && !ok; n = n.parentElement, i++)
                    if (n.matches(':focus-within') && indicator(n))
                        ok = true;
                // or its label draws it (the kit's `.segmented-input:focus-visible + label`): the next sibling label, or label[for]
                const sibling = el.nextElementSibling;
                if (!ok && sibling?.tagName === 'LABEL' && indicator(sibling))
                    ok = true;
                if (!ok && el.id)
                    for (const l of document.querySelectorAll('label'))
                        if (l.htmlFor === el.id && indicator(l))
                            ok = true;
            }
        }
        if (ok)
            continue;
        const name = (el.getAttribute('aria-label') ||
            el.textContent ||
            el.getAttribute('placeholder') ||
            el.getAttribute('name') ||
            '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 40);
        const tag = el.tagName.toLowerCase();
        out.push({
            rule: 'focus-ring',
            selector,
            message: `<${tag}>${name ? ` "${name}"` : ''} shows no focus ring: draw it with --ring (outline: 2px solid var(--ring)); ${reason}`,
            expected: 'on :focus-visible, outline: 2px solid var(--ring) (or a box-shadow ring of 2px or more)',
            note: 'a keyboard user cannot see where they are without it (brand/README.md section 7, D-172)',
            rect: { x: r1(rect.x), y: r1(rect.y), width: r1(rect.width), height: r1(rect.height) },
            error: true,
        });
    }
    const back = before;
    if (back && back !== document.body && typeof back.focus === 'function') {
        back.focus({ preventScroll: true });
        try {
            if (selection)
                back.setSelectionRange(selection.start, selection.end, selection.dir ?? undefined);
        }
        catch {
            // an input type without a selection
        }
    }
    else
        document.activeElement?.blur?.();
    return out;
}
/**
 * accent-heading (D-172): "the accent is for one thing per view: the action or the key word. Never decoration" (brand/README.md
 * section 4). A heading (h1 to h6, [role=heading]) with text of its own whose computed colour is the product accent (`--primary`, or
 * an `--accent-<name>` token the page defines; `--accent` itself is the kit's neutral hover surface and is not read) is a finding,
 * when the heading's whole text is in it: the heading itself is in the accent and no child paints a different colour over a
 * part of its text. A heading with one accented child (span, em, a, mark) among other text is the allowed key word and passes.
 * Left out: a heading inside a notice or a tone-coloured label (`.notice`, `.tag`, `.signal`, `[data-tone]`), and a link heading
 * (`a > h3`, an `a` around the heading, where the link colour is the accent). One finding per distinct selector path. Always an error.
 */
export function accentHeading(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const key = (value) => {
        if (!g || !value)
            return null;
        g.clearRect(0, 0, 1, 1);
        g.fillStyle = '#000';
        g.fillStyle = value;
        g.fillRect(0, 0, 1, 1);
        const d = g.getImageData(0, 0, 1, 1).data;
        return d[3] === 0 ? null : `${d[0]},${d[1]},${d[2]}`;
    };
    // the accent tokens: --primary and every --accent-<name> a stylesheet defines on the page
    const names = new Set(['--primary']);
    for (const sheet of document.styleSheets) {
        let rules;
        try {
            rules = sheet.cssRules;
        }
        catch {
            continue;
        }
        const walk = (list) => {
            for (const rule of list) {
                const style = rule.style;
                if (style)
                    for (const p of style)
                        if (/^--accent-(?!foreground$)/.test(p))
                            names.add(p);
                const inner = rule.cssRules;
                if (inner)
                    walk(inner);
            }
        };
        walk(rules);
    }
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden';
    document.body.append(probe);
    const accents = new Map();
    for (const n of names) {
        probe.style.color = `var(${n}, transparent)`;
        const k = key(getComputedStyle(probe).color);
        if (k && !accents.has(k))
            accents.set(k, n);
    }
    probe.remove();
    // a theme whose --primary is the text colour has no accent to misuse: every heading would be flagged
    const bodyInk = key(getComputedStyle(document.body).color);
    if (bodyInk)
        accents.delete(bodyInk);
    const TONE = '.notice, .tag, .signal, [data-tone]';
    const colourOf = (el) => key(getComputedStyle(el).color);
    const seen = new Set();
    const out = [];
    for (const el of root.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')) {
        if (out.length >= 20)
            break;
        if (el.closest(TONE) || el.closest('a'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text === '')
            continue;
        const own = colourOf(el);
        const token = own ? accents.get(own) : undefined;
        if (!token)
            continue;
        // a child that paints another colour over some of the text makes the accent the exception, not the whole
        const other = [...el.querySelectorAll('*')].some((c) => (c.textContent ?? '').trim() !== '' && colourOf(c) !== own);
        if (other)
            continue;
        const selector = path(el);
        if (seen.has(selector))
            continue;
        seen.add(selector);
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'accent-heading',
            selector,
            message: `heading "${text.slice(0, 40)}" is wholly in the accent colour (${token}); use one accent word, never a whole heading`,
            expected: 'the heading in --foreground, with at most one key word in the accent (a span, em or mark)',
            note: 'the accent is for the action or one key word, never decoration (brand/README.md section 4, D-172)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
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
export function vagueLinkText(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const VAGUE = new Set([
        'klik her',
        'læs mere',
        'læs mere her',
        'se mere',
        'mere',
        'her',
        'link',
        'tryk her',
        'kom i gang her',
        'click here',
        'read more',
        'learn more',
        'more',
        'here',
        'this link',
        'details',
    ]);
    const norm = (s) => s
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase()
        .replace(/[\s→←↗↘↦➜➔➝⟶›»>.…:]+$/u, '');
    // the text a node gives a name: text nodes, an image's alt, a nested aria-label; not what is hidden (a hidden referenced element is
    // read when it is the target of aria-labelledby, as the spec says)
    const textOf = (node, force) => {
        if (node.nodeType === 3)
            return node.textContent ?? '';
        if (node.nodeType !== 1)
            return '';
        const el = node;
        if (!force) {
            if (el.getAttribute('aria-hidden') === 'true')
                return '';
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden')
                return '';
        }
        if (el.tagName === 'IMG')
            return el.getAttribute('alt') ?? '';
        if (el.tagName === 'svg' || el.tagName === 'SVG') {
            return el.getAttribute('aria-label') ?? el.querySelector('title')?.textContent ?? '';
        }
        const own = force ? '' : (el.getAttribute('aria-label') ?? '');
        if (own.trim())
            return ` ${own} `;
        let text = '';
        for (const c of el.childNodes)
            text += textOf(c, false);
        return text;
    };
    const byIds = (ids) => {
        if (!ids)
            return '';
        return ids
            .split(/\s+/)
            .map((id) => {
            const t = id ? document.getElementById(id) : null;
            if (!t)
                return '';
            return (t.getAttribute('aria-label') ?? '').trim() || textOf(t, true);
        })
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
    };
    const nameOf = (el) => {
        const by = byIds(el.getAttribute('aria-labelledby'));
        if (by)
            return by;
        const label = (el.getAttribute('aria-label') ?? '').trim();
        if (label)
            return label;
        if (el.tagName === 'INPUT') {
            const v = el.value.trim();
            if (v)
                return v;
        }
        else {
            const t = textOf(el, true).replace(/\s+/g, ' ').trim();
            if (t)
                return t;
        }
        return (el.getAttribute('title') ?? '').trim();
    };
    const SELECTOR = 'a[href], [role="link"], button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]';
    const seen = new Set();
    const out = [];
    for (const el of root.querySelectorAll(SELECTOR)) {
        if (out.length >= 20)
            break;
        if (el.closest('[data-slop-ok]'))
            continue;
        if (el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        // a row's folded-actions trigger, the "..." named "More" (the kit's `.row-menu`, D-138), or any button that opens a menu: the
        // kebab's name is its role, and the menu it opens says what is in it
        // and an in-place disclosure toggle ("Se mere" with aria-expanded): it is not a link, and 2.4.9 is about links
        if (el.matches('.row-menu, [aria-haspopup]:not([aria-haspopup="false"]), button[aria-expanded]'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const name = nameOf(el);
        if (!VAGUE.has(norm(name)))
            continue;
        // a longer, specific description, or a card whose heading the control sits under (aria-labelledby on the nearest card)
        const desc = byIds(el.getAttribute('aria-describedby'));
        if (desc && desc.length > name.length && !VAGUE.has(norm(desc)))
            continue;
        // only the nearest card (article, list item, .card) counts: a labelled <main>, <section> or <nav> must not exempt every link in it
        const card = el.parentElement?.closest('article, li, [role="article"], [role="listitem"], .card');
        const carded = !!card && !!byIds(card.getAttribute('aria-labelledby'));
        if (carded)
            continue;
        const selector = path(el);
        const key = `${selector} ${norm(name)}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        const r = el.getBoundingClientRect();
        const kind = el.tagName === 'A'
            ? '<a>'
            : el.tagName === 'BUTTON'
                ? '<button>'
                : `<${el.tagName.toLowerCase()}>`;
        out.push({
            rule: 'vague-link-text',
            selector,
            message: `${kind} "${name}" says nothing out of context: name where it goes ("Læs om priserne")`,
            expected: 'say where it goes or what it does in the link itself, or add a visually hidden suffix, aria-label or aria-labelledby that does',
            note: 'a list of links read by a screen reader, or a person scanning the page, hears only the link text (WCAG 2.4.9; brand/README.md: never "Klik her" or "Læs mere", D-174)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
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
export function oneSidedBorder(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const KIT_PARTS = 'header.bar, .bar-inner, .sheet, .dialog, .help-panel, .notice, .chip-row, .filter-groups, .menu-panel, .tab-list';
    const KIT_CLASSES = new Set([
        'button',
        'ghost',
        'danger',
        'success',
        'warning',
        'critical',
        'small',
        'wide',
        'icon-only',
        'row-menu',
        'bare',
        'bar-item',
        'page-menu',
        'help-trigger',
        'chip',
        'tag',
        'badge',
        'switch',
        'org-mark',
        'menu-item',
        'menu-item-danger',
        'tab',
    ]);
    const platformDrawn = (el) => {
        if (el.closest(KIT_PARTS))
            return true;
        for (let n = el; n; n = n.parentElement)
            for (const a of n.attributes)
                if (a.name.startsWith('data-platform'))
                    return true;
        const classes = [...el.classList];
        return classes.length > 0 && classes.every((c) => KIT_CLASSES.has(c));
    };
    // the colour as the browser paints it (rgb), however it was written: a 1px canvas takes any CSS colour
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgba = (c) => {
        if (!ctx)
            return [0, 0, 0, 1];
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#000';
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const NEUTRAL_SPREAD = 24;
    const TABLE = /^(table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|hr)$/;
    const sides = [
        ['Top', 'top'],
        ['Right', 'right'],
        ['Bottom', 'bottom'],
        ['Left', 'left'],
    ];
    const out = [];
    for (const el of root.querySelectorAll('body *')) {
        if (out.length >= 20)
            break;
        if (TABLE.test(el.tagName.toLowerCase()))
            continue;
        const st = getComputedStyle(el);
        const drawn = sides.filter(([S]) => {
            const w = parseFloat(st[`border${S}Width`]);
            const style = st[`border${S}Style`];
            return w >= 1 && style !== 'none' && style !== 'hidden';
        });
        if (drawn.length !== 1)
            continue;
        const [S, name] = drawn[0];
        const w = parseFloat(st[`border${S}Width`]);
        const c = rgba(st[`border${S}Color`]);
        if (c[3] < 0.05)
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const b = el.getBoundingClientRect();
        if (b.width < 1 || b.height < 1)
            continue;
        const spread = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
        const neutral = spread <= NEUTRAL_SPREAD;
        if (w < 2 && neutral) {
            // a 1px neutral line is a divider, except as a quote line: on a left or right side of a box that sets text off (padding on that
            // side, or a fill of its own), outside a bar, nav, header, footer, table or tab list
            if (name !== 'left' && name !== 'right')
                continue;
            const pad = parseFloat(st[`padding${S}`]);
            const fill = rgba(st.backgroundColor)[3] > 0.05;
            if (!(pad > 0 || fill))
                continue;
            if (el.closest('header, [role="banner"], .bar, footer, nav, table, [role="tablist"], [role="table"], [role="grid"]'))
                continue;
        }
        // an underline: the current tab or nav item
        if (name === 'bottom' &&
            (el.matches('a, button, [role="tab"], [role="menuitem"]') ||
                el.closest('nav, [role="tablist"]')))
            continue;
        out.push({
            rule: 'one-sided-border',
            selector: path(el),
            message: `a ${el.tagName.toLowerCase()} with a ${r1(w)}px ${neutral ? 'neutral' : 'coloured'} border on its ${name} side only, ${r1(b.width)} x ${r1(b.height)}px`,
            expected: 'no accent bar: a full border on all four sides with a background, or no border (a 1px neutral line as a divider is fine); mark a state with a tag, an icon or a notice',
            note: 'a stripe on one edge of a card, notice or quote is the generated-page look; the family draws boxes with all four sides (D-144)',
            rect: { x: r1(b.x), y: r1(b.y), width: r1(b.width), height: r1(b.height) },
            ...(platformDrawn(el) ? { platform: true } : {}),
        });
    }
    return out;
}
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
export function blockGap(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the package's rhythm tokens (tokens/geometry.json rhythm.*, px; test/basics-measures.test.ts holds them equal): a page or a region
    // frame need not load tokens.css
    const RHYTHM = { help: 4, field: 8, actions: 8, stack: 16, flow: 24, section: 48 };
    const STEPS = [...new Set(Object.values(RHYTHM))].sort((a, b) => a - b);
    const CONTAINER = 'main, section, article, aside, form, .card, .panel, [data-slot="card"]';
    const NOT_FLOW = 'nav, .bar, [role="navigation"], [role="banner"], [role="menu"], [role="listbox"], [role="tooltip"], [role="dialog"], [popover], dialog, .popover, .menu, .toast, .tooltip, table, ul, ol, dl';
    const HEADING = 'h1, h2, h3, h4, h5, h6, [role="heading"], hgroup, legend, caption';
    const SKIP = 'script, style, template, hr, br, wbr, [role="separator"], [hidden]';
    // "within 1 px" is judged on the gap rounded to 0.01 px (layout rounds to fractions of a px, and positions summed in floats
    // drift by 1e-14: a gap of 49 can read 49.00000000000003), plus 1e-6 for the subtraction; a real 1.5 px miss is still a finding
    const nearest = (gap) => {
        const g = Math.round(gap * 100) / 100;
        return STEPS.find((s) => Math.abs(s - g) <= 1 + 1e-6);
    };
    const words = (el) => {
        const h = el.matches(HEADING) ? el : el.querySelector(HEADING);
        const text = ((h ?? el).textContent ?? '').replace(/\s+/g, ' ').trim();
        return text === ''
            ? path(el).split(' > ').pop()
            : `"${text.length > 28 ? text.slice(0, 27) + '…' : text}"`;
    };
    const out = [];
    for (const box of root.querySelectorAll(CONTAINER)) {
        if (out.length >= 20)
            break;
        if (box.closest(NOT_FLOW) || !box.checkVisibility({ visibilityProperty: true }))
            continue;
        const bs = getComputedStyle(box);
        if (/space-(between|around|evenly)/.test(bs.justifyContent ?? ''))
            continue;
        const blocks = [];
        let rule = false;
        for (const el of box.children) {
            // a rule between two blocks is a divider row: what lies either side of it is not one gap
            if (el.matches('hr, [role="separator"]'))
                rule = true;
            if (el.matches(SKIP) || !el.checkVisibility({ visibilityProperty: true }))
                continue;
            const cs = getComputedStyle(el);
            if (/^(inline|contents|none)/.test(cs.display) || /absolute|fixed/.test(cs.position))
                continue;
            if (cs.float === 'left' || cs.float === 'right')
                continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1)
                continue;
            blocks.push({ el, r, afterRule: rule });
            rule = false;
        }
        const seen = new Map();
        for (let i = 1; i < blocks.length; i++) {
            const [p, c] = [blocks[i - 1], blocks[i]];
            // after a heading the kit sets the margin; a pair side by side or wrapped is not a step down the stack
            if (p.el.matches(HEADING) || c.afterRule)
                continue;
            const across = Math.min(p.r.right, c.r.right) - Math.max(p.r.left, c.r.left);
            const gap = c.r.top - p.r.bottom;
            if (across < 1 || gap <= 1)
                continue;
            const step = nearest(gap);
            const names = `${words(p.el)} and ${words(c.el)}`;
            if (step === undefined) {
                if (out.length >= 20)
                    break;
                out.push({
                    rule: 'block-gap',
                    selector: path(c.el),
                    message: `gap between ${names} is ${r1(gap)} px; the rhythm is 16, 24 or 48 (--rhythm-stack, --rhythm-flow, --rhythm-section)`,
                    expected: `a gap of ${STEPS.join(', ')} px (--rhythm-help, --rhythm-field and --rhythm-actions, --rhythm-stack, --rhythm-flow, --rhythm-section): 16 between a form's blocks, 24 between the blocks of a card or main, 48 between sections`,
                    note: 'blocks one stack apart that no token spaces read as a mistake; space them with gap or margin on --rhythm-* (D-159)',
                    rect: {
                        x: r1(Math.max(p.r.left, c.r.left)),
                        y: r1(p.r.bottom),
                        width: r1(across),
                        height: r1(gap),
                    },
                });
                continue;
            }
            if (!seen.has(step))
                seen.set(step, `${step} px between ${names}`);
        }
        // two tokens in one container: 16 here, 24 there (a gap on no token is its own finding above)
        if (seen.size > 1 && out.length < 20) {
            const r = box.getBoundingClientRect();
            out.push({
                rule: 'block-gap',
                selector: path(box),
                message: `the blocks of ${path(box)} are spaced unevenly: ${[...seen.values()].join(', but ')}`,
                expected: 'one gap between the blocks of a container: --rhythm-stack, --rhythm-flow or --rhythm-section',
                note: 'a stack with one gap here and another there has no rhythm (D-159)',
                rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            });
        }
    }
    return out;
}
/**
 * block-gap, marketing (D-159): under --marketing, a section's own padding above and below is 64 px on a wide window and 40 px on a
 * phone (560 px and under), each side within 1 px (space.16, space.10). A section is a `section` that is a direct child of main or
 * body; a side with no padding of its own is left to the section's content. ui-audit runs it only with --marketing.
 */
export function blockGapMarketing(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // space.16 and space.10 (tokens/geometry.json space.*), and the phone breakpoint: test/basics-measures.test.ts holds them equal
    const SECTION = { wide: 64, phone: 40, breakpoint: 560 };
    const want = document.documentElement.clientWidth <= SECTION.breakpoint ? SECTION.phone : SECTION.wide;
    const out = [];
    for (const el of root.querySelectorAll('main > section, body > section')) {
        if (out.length >= 20)
            break;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1)
            continue;
        const cs = getComputedStyle(el);
        for (const side of ['top', 'bottom']) {
            const have = parseFloat(cs.getPropertyValue(`padding-${side}`));
            if (!(have > 0) || Math.abs(have - want) <= 1)
                continue;
            const h = el.querySelector('h1, h2, h3');
            const text = (h?.textContent ?? '').replace(/\s+/g, ' ').trim();
            out.push({
                rule: 'block-gap',
                selector: path(el),
                message: `${text === '' ? path(el) : `"${text.slice(0, 28)}"`} has ${r1(have)} px of padding ${side === 'top' ? 'above' : 'below'}; a marketing section has 64 px on a wide window and 40 px on a phone`,
                expected: `${want} px (${want === SECTION.wide ? '--space-16' : '--space-10'}), within 1 px`,
                note: "a marketing page's sections keep one rhythm (brand/marketing.md, D-159)",
                rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            });
        }
    }
    return out;
}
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
export function barProbe() {
    const d = document;
    const inFrame = window.self !== window.top;
    const vw = d.documentElement.clientWidth;
    const r1 = (n) => Math.round(n * 10) / 10;
    const label = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList.length ? '.' + e.classList[0] : '');
    const probe = d.createElement('div');
    probe.style.cssText =
        'position:absolute;visibility:hidden;width:var(--page-top-gap, var(--space-6))';
    d.body.appendChild(probe);
    const gapPx = probe.getBoundingClientRect().width;
    probe.remove();
    const gap = gapPx > 0 ? gapPx : 24;
    const narrow = !inFrame && !!d.querySelector('main.narrow');
    const rgba = (c) => {
        const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
        return { r: m[0] ?? 0, g: m[1] ?? 0, b: m[2] ?? 0, a: m.length > 3 ? m[3] : 1 };
    };
    const shown = (e) => {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')
            return false;
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1)
            return false;
        if (r.width <= 1 && r.height <= 1)
            return false;
        if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || /inset\(50%\)/.test(cs.clipPath))
            return false;
        return true;
    };
    // the app bar
    let bar = null;
    if (!inFrame) {
        const cands = [...d.querySelectorAll('header.bar, header, [role=banner]')].filter((e) => {
            const r = e.getBoundingClientRect();
            return shown(e) && r.top <= 1 && r.top >= -1 && r.width >= vw * 0.9 && r.height < 200;
        });
        bar =
            cands.find((e) => e.matches('header.bar')) ??
                cands.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0] ??
                null;
    }
    const start = bar ? bar.getBoundingClientRect().bottom + scrollY : 0;
    const barInfo = bar ? { bottom: r1(start), path: label(bar) } : null;
    const chainOf = (e) => {
        const out = [];
        for (let n = e; n && n !== d.documentElement && n !== d.body; n = n.parentElement) {
            const cs = getComputedStyle(n);
            const mt = parseFloat(cs.marginTop);
            const pt = parseFloat(cs.paddingTop);
            if (mt > 0.5)
                out.unshift(`${label(n)} margin-top ${r1(mt)}px`);
            if (pt > 0.5)
                out.unshift(`${label(n)} padding-top ${r1(pt)}px`);
        }
        return out;
    };
    const pathOf = (e) => {
        const parts = [];
        for (let n = e; n && n !== d.documentElement && parts.length < 3; n = n.parentElement) {
            parts.unshift(label(n));
            if (n.id)
                break;
        }
        return parts.join(' > ');
    };
    // the colour behind an element: the nearest ancestor with a background, else the canvas (html or body, else white)
    const behind = (e) => {
        for (let n = e.parentElement; n; n = n.parentElement) {
            if (n === d.body || n === d.documentElement)
                break;
            const c = rgba(getComputedStyle(n).backgroundColor);
            if (c.a > 0)
                return c;
        }
        for (const n of [d.body, d.documentElement]) {
            const c = rgba(getComputedStyle(n).backgroundColor);
            if (c.a > 0)
                return c;
        }
        return { r: 255, g: 255, b: 255, a: 1 };
    };
    const frames = [];
    const iframes = [...d.querySelectorAll('iframe')];
    // A frame is an opaque island on the page: its own html and body backgrounds are paint (the colour behind the frame is the page's, unknown here), so in a frame
    // any background counts and html and body are candidates. A page's html and body paint the canvas: not ink.
    const all = [
        ...(inFrame ? [d.documentElement, d.body] : []),
        ...d.body.querySelectorAll('*'),
    ].slice(0, 5000);
    // Why an element (and so everything inside it) cannot be first ink: 1 hidden (display none, opacity 0, visually-hidden clip, the bar, script),
    // 2 fixed, 4 absolutely positioned. querySelectorAll is document order, so a parent's verdict is known before its children's (one pass, no walks up).
    const off = new Map();
    const SKIP = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/;
    const REPLACED = /^(IMG|SVG|CANVAS|VIDEO|PICTURE|INPUT|BUTTON|SELECT|TEXTAREA|HR)$/;
    let best = null;
    for (const e of all) {
        const tag = e.tagName.toUpperCase();
        let mask = e.parentElement ? (off.get(e.parentElement) ?? 0) : 0;
        if (mask & 1 || SKIP.test(tag) || e === bar) {
            off.set(e, mask | 1);
            continue;
        }
        const cs = getComputedStyle(e);
        if (cs.display === 'none' ||
            cs.opacity === '0' ||
            cs.clip === 'rect(0px, 0px, 0px, 0px)' ||
            /inset\(50%\)/.test(cs.clipPath))
            mask |= 1;
        else if (cs.position === 'fixed')
            mask |= 2;
        else if (cs.position === 'absolute')
            mask |= 4;
        off.set(e, mask);
        if (mask & 1 || cs.visibility === 'hidden')
            continue;
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || (r.width <= 1 && r.height <= 1))
            continue;
        const top = r.top + scrollY;
        // a region frame may sit absolutely in its slot: only a fixed one (an overlay) is left out
        if (tag === 'IFRAME' && !(mask & 2))
            frames.push({
                index: iframes.indexOf(e),
                x: r1(r.left),
                y: r1(top),
                width: r1(r.width),
                height: r1(r.height),
                path: pathOf(e),
                chain: chainOf(e),
            });
        if (mask)
            continue;
        if (top < start - 0.5 || top >= start + 2000)
            continue; // began behind the bar (a wrapper), or far below
        if (r.right <= 0 || r.left >= vw)
            continue; // off the page sideways
        const text = rgba(cs.color).a > 0 &&
            [...e.childNodes].some((n) => n.nodeType === 3 && /\S/.test(n.nodeValue ?? ''));
        // An inline element's box is its glyph box; its line starts half the leading higher (where a block's own text line starts). Chromium
        // puts the whole px of the half-leading above the glyph box (15/20 Arial: box 17 high, 1 px above, not 1.5), hence the floor.
        let y = top;
        if (text && cs.display === 'inline') {
            const lh = parseFloat(cs.lineHeight);
            const fr = e.getClientRects()[0];
            if (fr && lh > fr.height)
                y = Math.max(start, fr.top + scrollY - Math.floor((lh - fr.height) / 2));
        }
        if (best && y >= best.y)
            continue;
        let ink = text || REPLACED.test(tag);
        if (!ink)
            ink = ['top', 'right', 'bottom', 'left'].some((sd) => parseFloat(cs.getPropertyValue(`border-${sd}-width`)) > 0 &&
                cs.getPropertyValue(`border-${sd}-style`) !== 'none' &&
                rgba(cs.getPropertyValue(`border-${sd}-color`)).a > 0);
        if (!ink)
            ink =
                cs.boxShadow !== 'none' &&
                    cs.boxShadow.split(/,(?![^(]*\))/).some((s) => !/\binset\b/.test(s));
        if (!ink) {
            const bg = rgba(cs.backgroundColor);
            if (bg.a > 0) {
                const bh = inFrame ? { r: -999, g: -999, b: -999, a: 0 } : behind(e);
                ink =
                    Math.abs(bg.r - bh.r) > 1 ||
                        Math.abs(bg.g - bh.g) > 1 ||
                        Math.abs(bg.b - bh.b) > 1 ||
                        bg.a < 0.99;
            }
        }
        if (ink)
            best = { y, el: e };
    }
    const first = best ? { y: r1(best.y), path: pathOf(best.el), chain: chainOf(best.el) } : null;
    return { inFrame, vw, gap, narrow, bar: barInfo, first, frames };
}
/**
 * barGapFindings: combines the page's probe with each direct frame's (its iframe's index among the page's iframes), takes the smallest distance from
 * the bar's bottom to a first ink, and reports a band larger than --page-top-gap (space-6, 24 px) plus 1 px; a narrow card page (main.narrow) is exempt, naming the element that ends it and the chain of
 * margins and paddings between (D-121).
 */
export function barGapFindings(main, frames) {
    if (!main.bar || main.narrow)
        return [];
    let best = main.first ?? { y: Infinity, path: '', chain: [] };
    for (const f of frames) {
        const box = main.frames.find((x) => x.index === f.index);
        const c = f.probe.first;
        if (!box || !c)
            continue;
        const y = box.y + c.y;
        if (y < best.y)
            best = {
                y,
                path: `${box.path} > ${c.path || '(frame)'}`,
                chain: [...box.chain, ...(c.chain.length ? ['(in the frame)', ...c.chain] : [])],
            };
    }
    if (!Number.isFinite(best.y))
        return [];
    const band = Math.round((best.y - main.bar.bottom) * 10) / 10;
    if (band <= main.gap + 1)
        return [];
    return [
        {
            rule: 'bar-gap',
            selector: best.path,
            message: `${band} px of empty page under the app bar before the first content (allowed: --page-top-gap = ${main.gap}): the first content is ${best.path}; the gap is made by ${best.chain.length ? best.chain.join(', ') : "no margin or padding on the way (check the bar's own height)"}`,
            expected: `at most --page-top-gap (${main.gap} px) between the app bar and the first content`,
            note: "an app's own shell or flow spacing stacked under ui's bar reads as dead space (AppSpring 3 Dec: 24 shell padding + 24 flow margin); D-121",
            rect: { x: 0, y: main.bar.bottom, width: main.vw, height: band },
        },
    ];
}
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
export function cardFlat(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const CONTROL = 'button, input, select, textarea, summary, label, option, .button, nav a, [aria-current], [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="menuitem"], [role="option"]';
    const NOT_SURFACE = 'html, body, img, svg, video, canvas, picture, iframe, object, embed, hr, progress, meter, td, th, tr, thead, tbody, tfoot, caption, [role="img"], .tag, .chip, .badge, .pill, .avatar, [data-slot="badge"], [data-slot="avatar"]';
    const GROUPED = 'button, input, select, textarea, .button, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"]';
    const PHRASING = 'span, strong, em, b, i, small, code, kbd, abbr, br, wbr, svg, svg *, img';
    // what floats, by meaning, whatever its position
    const FLOATS = 'dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [popover], .dialog, .popover, .menu, .toast, .tooltip, .sheet';
    const floats = (el) => {
        for (let e = el; e; e = e.parentElement) {
            const ps = getComputedStyle(e).position;
            if (ps === 'absolute' || ps === 'fixed' || e.matches(FLOATS))
                return true;
        }
        return false;
    };
    const focused = (el) => {
        try {
            return el.matches(':focus-visible');
        }
        catch {
            return false;
        }
    };
    const px = (n) => (n === 0 ? '0' : `${r1(n)}px`);
    // a computed box-shadow is a comma list of "colour x y blur spread [inset]"; commas inside rgb() do not split it
    const layers = (value) => value
        .split(/,(?![^(]*\))/)
        .map((s) => s.trim())
        .filter((s) => s !== '' && s !== 'none')
        .map((s) => {
        const inset = /\binset\b/.test(s);
        const n = s
            .replace(/(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/gi, ' ')
            .replace(/\binset\b/g, ' ')
            .trim()
            .split(/\s+/)
            .map((t) => parseFloat(t))
            .filter((v) => !Number.isNaN(v));
        const [x = 0, y = 0, blur = 0, spread = 0] = n;
        return { inset, x, y, blur, spread };
    });
    const label = (el) => {
        const named = el.getAttribute('aria-label')?.trim();
        const head = el.querySelector('h1, h2, h3, h4, h5, h6, legend, [role="heading"]');
        const own = (named || head?.textContent || '').replace(/\s+/g, ' ').trim();
        return own === '' ? null : own.slice(0, 40);
    };
    const docWidth = document.documentElement.clientWidth;
    const out = [];
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        if (el.matches(NOT_SURFACE) || el.closest(CONTROL) || el.closest('.switch'))
            continue;
        if (el.children.length > 0 && [...el.children].every((c) => c.matches(GROUPED)))
            continue;
        const link = el.closest('a');
        if (link && [...link.querySelectorAll('*')].every((c) => c.matches(PHRASING)))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 48 || rect.height < 32 || rect.width >= docWidth - 1)
            continue;
        const cs = getComputedStyle(el);
        const shadows = layers(cs.boxShadow).filter(
        // a focus ring: no offset, no blur, outside the box, on an element that has focus now
        (l) => !(focused(el) && !l.inset && l.x === 0 && l.y === 0 && l.blur === 0 && l.spread > 0));
        const gradient = /gradient\(/.test(cs.backgroundImage) && !/local/.test(cs.backgroundAttachment);
        if (shadows.length === 0 && !gradient)
            continue;
        if (floats(el))
            continue;
        const name = label(el);
        const what = name ? `card "${name}"` : `card ${path(el)}`;
        const box = { x: r1(rect.x), y: r1(rect.y), width: r1(rect.width), height: r1(rect.height) };
        if (shadows.length > 0) {
            const s = shadows[0];
            const geometry = `${s.inset ? 'inset ' : ''}${px(s.x)} ${px(s.y)} ${px(s.blur)}${s.spread !== 0 ? ` ${px(s.spread)}` : ''}`;
            out.push({
                rule: 'card-flat',
                selector: path(el),
                message: `${what} has box-shadow ${geometry}; cards are flat (1 px --border): shadow is for what floats (--shadow-overlay)`,
                expected: 'a flat card: border: 1px solid var(--border) and box-shadow: none',
                note: 'a drop shadow on a card in flow reads as a floating layer and as a second look in one page (brand/README.md section 6, D-158)',
                rect: box,
            });
        }
        if (gradient && out.length < 20) {
            const kind = /((?:repeating-)?(?:linear|radial|conic)-gradient)\(/.exec(cs.backgroundImage);
            out.push({
                rule: 'card-flat',
                selector: path(el),
                message: `${what} has a ${kind?.[1] ?? 'gradient'} background; cards are flat (1 px --border, one plain fill): a gradient is not used on a card`,
                expected: 'a flat card: background: var(--card) and border: 1px solid var(--border)',
                note: 'a gradient fill on a card is decoration, and the contrast check cannot read text on it (brand/README.md section 6, D-158)',
                rect: box,
            });
        }
    }
    return out;
}
/**
 * stretched-image (D-179): an image is drawn at its own proportions. A rendered raster `img` (not an svg file, which keeps its own proportions) whose content box
 * has an aspect ratio more than 2 percent away from the image's natural one is a finding naming both ratios, unless `object-fit`
 * is cover, contain, scale-down or none (each keeps the image's own proportions). An inline `svg` that is content (role img or a title, not aria-hidden) with a viewBox and
 * `preserveAspectRatio="none"` is read the same way, against its viewBox. Not read: an image not yet loaded or broken (no natural
 * size), an image with a box under 8 px a side, a hidden one. It catches a stretched doll, a squeezed logo and every other stretched
 * image; a redrawn doll is not checkable. Computed styles and boxes only; runs in one document.
 */
export function stretchedImage(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const r2 = (n) => Math.round(n * 100) / 100;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const KEEPS = ['cover', 'contain', 'scale-down', 'none'];
    const out = [];
    const seen = new Set();
    for (const el of root.querySelectorAll('img, svg')) {
        if (out.length >= 20)
            break;
        let nw = 0;
        let nh = 0;
        if (el.tagName === 'IMG') {
            const img = el;
            if (!img.complete)
                continue;
            // An svg file keeps its own proportions in any box (preserveAspectRatio defaults to meet) unless the file says none, which the
            // page cannot read without a fetch: not read.
            if (/\.svg([?#]|$)|^data:image\/svg\+xml/i.test(img.currentSrc || img.src))
                continue;
            nw = img.naturalWidth;
            nh = img.naturalHeight;
        }
        else {
            if (el.tagName.toLowerCase() !== 'svg' || el.closest('svg') !== el)
                continue;
            // preserveAspectRatio none is a deliberate stretch; only an svg that is content (a role of img, or a title) is read, never an
            // aria-hidden decoration such as a wave divider.
            if (el.getAttribute('aria-hidden') === 'true')
                continue;
            if (el.getAttribute('role') !== 'img' && !el.querySelector(':scope > title'))
                continue;
            if (!/^none\b/.test(el.getAttribute('preserveAspectRatio')?.trim() ?? ''))
                continue;
            const vb = (el.getAttribute('viewBox') ?? '')
                .trim()
                .split(/[\s,]+/)
                .map(parseFloat);
            if (vb.length !== 4)
                continue;
            nw = vb[2];
            nh = vb[3];
        }
        if (!(nw > 0 && nh > 0))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const cs = getComputedStyle(el);
        if (KEEPS.includes(cs.objectFit))
            continue;
        const rect = el.getBoundingClientRect();
        const side = (a, b) => parseFloat(cs.getPropertyValue(a)) + parseFloat(cs.getPropertyValue(b)) || 0;
        const w = rect.width -
            side('padding-left', 'padding-right') -
            side('border-left-width', 'border-right-width');
        const h = rect.height -
            side('padding-top', 'padding-bottom') -
            side('border-top-width', 'border-bottom-width');
        if (w < 8 || h < 8)
            continue;
        const natural = nw / nh;
        const box = w / h;
        if (Math.abs(box / natural - 1) <= 0.02)
            continue;
        const selector = path(el);
        const key = `${selector} ${r2(box)} ${r2(natural)}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push({
            rule: 'stretched-image',
            selector,
            message: `image ${selector} is drawn ${r1(w)} x ${r1(h)} px (ratio ${r2(box)}) but its natural size is ${nw} x ${nh} (ratio ${r2(natural)}): it is stretched by ${r1(Math.abs(box / natural - 1) * 100)} percent`,
            expected: `a box of ratio ${r2(natural)} (within 2 percent), or object-fit: cover, contain or scale-down`,
            note: 'a stretched image, a squeezed logo or a stretched doll reads as broken; set one dimension and let the other follow (height: auto) or fit it with object-fit (D-179)',
            rect: { x: r1(rect.x), y: r1(rect.y), width: r1(rect.width), height: r1(rect.height) },
            error: true,
        });
    }
    return out;
}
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
export function ladderRole(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const probe = (token, fallback) => {
        const span = document.createElement('span');
        span.style.cssText = `position:absolute;visibility:hidden;font-size:var(${token}, 0px)`;
        (document.body ?? document.documentElement).appendChild(span);
        const v = parseFloat(getComputedStyle(span).fontSize);
        span.remove();
        return v > 0 ? v : fallback;
    };
    const label = probe('--text-chrome-label', 11);
    const meta = probe('--text-chrome-meta', 12);
    const title = probe('--text-chrome-title', 13);
    const h1Max = probe('--text-content-h1', 40);
    const h1Min = Math.min(probe('--text-content-h1-min', 30), h1Max);
    const h2Step = probe('--text-content-h2', 21);
    const h3Step = probe('--text-content-h3', 18);
    const TOL = 0.5;
    const TITLE_CLASS = '.notice-title, .data-state-title, .dialog-title, .sheet-title, .approval-title, .card-title';
    const text = (el) => {
        const t = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        return t.length > 40 ? t.slice(0, 39) + '…' : t;
    };
    const hasOwnText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '');
    // the footer role is the page footer's: a footer inside an article, dialog, card, section, aside or main holds that block's
    // actions (a kit button at its own size), and a control's text has its own step
    const CONTROL = 'button, a.button, [role=button], input, select, textarea, label, .chip';
    const isPageFooter = (f) => f !== null && !f.parentElement?.closest('article, dialog, .card, section, aside, main');
    const seen = new Set();
    const out = [];
    for (const el of root.querySelectorAll('h1, h2, h3, .tag, .hint, footer, footer *')) {
        if (out.length >= 20)
            break;
        if (el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        if (el.closest('.visually-hidden, .sr-only'))
            continue;
        const tag = el.tagName.toLowerCase();
        // the role: the element's own rule first; a footer's text only when nothing else claims the element
        let role = null;
        if (tag === 'h1')
            role = 'h1';
        else if (tag === 'h2')
            role =
                !el.matches(TITLE_CLASS) &&
                    !el.closest('footer') &&
                    el.closest('main, .card, dialog, aside, nav, form')
                    ? 'h2'
                    : null;
        else if (tag === 'h3')
            role = !el.matches(TITLE_CLASS) && !el.closest('footer') && el.closest('main') ? 'h3' : null;
        else if (el.matches('.tag'))
            role = 'tag';
        else if (el.matches('.hint'))
            role = 'hint';
        else if (isPageFooter(el.closest('footer')) && !el.closest(CONTROL) && hasOwnText(el))
            role = 'footer';
        if (!role)
            continue;
        if (role !== 'footer' && text(el) === '')
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0)
            continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        const on = (v) => Math.abs(size - v) <= TOL;
        let message = '';
        let expected = '';
        if (role === 'h1' && !(size >= h1Min - TOL && size <= h1Max + TOL)) {
            message = `<h1> "${text(el)}" is ${r1(size)} px; a page title is the content h1 step, ${r1(h1Min)} to ${r1(h1Max)} px (--text-content-h1-min to --text-content-h1)`;
            expected = 'font-size: var(--text-content-h1), 30 to 40 px (fluid)';
        }
        else if (role === 'h2' && !on(h2Step)) {
            message = `<h2> "${text(el)}" is ${r1(size)} px; a page section heading is the content h2 step, ${r1(h2Step)} px (--text-content-h2)`;
            expected = 'font-size: var(--text-content-h2)';
        }
        else if (role === 'h3' && !on(h3Step)) {
            message = `<h3> "${text(el)}" is ${r1(size)} px; a block heading is the content h3 step, ${r1(h3Step)} px (--text-content-h3)`;
            expected = 'font-size: var(--text-content-h3)';
        }
        else if (role === 'tag' && !on(label) && !on(meta)) {
            message = `.tag "${text(el)}" is ${r1(size)} px; a tag is the chrome label or meta step, ${r1(label)} or ${r1(meta)} px`;
            expected = 'font-size: var(--text-chrome-label) or var(--text-chrome-meta)';
        }
        else if (role === 'hint' && !on(title)) {
            message = `.hint "${text(el)}" is ${r1(size)} px; a hint is the chrome title step, ${r1(title)} px (--text-chrome-title)`;
            expected = 'font-size: var(--text-chrome-title)';
        }
        else if (role === 'footer' && !on(meta)) {
            message = `<footer> text is ${r1(size)} px; footer text is the chrome meta step, ${r1(meta)} px (--text-chrome-meta)`;
            expected = 'font-size: var(--text-chrome-meta)';
        }
        if (!message)
            continue;
        const selector = path(el);
        const key = `${role} ${selector}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push({
            rule: 'ladder-role',
            selector,
            message,
            expected,
            note: 'each role has one type step in the kit (brand/README.md section 5); a size on another step reads as a second look (D-208)',
            rect: { x: r1(rect.x), y: r1(rect.y), width: r1(rect.width), height: r1(rect.height) },
            advisory: true,
        });
    }
    return out;
}
/**
 * ladder-role under --marketing (D-208): the marketing ladder maps by class, which is not built here, so only the h1 is read, against
 * the marketing h1 range (--text-marketing-h1-min to --text-marketing-h1, 48 to 72 px; the same fallback as ladderRole when the
 * probe resolves to 0). Same left-outs, same review severity.
 */
export function ladderRoleMarketing(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const probe = (token, fallback) => {
        const span = document.createElement('span');
        span.style.cssText = `position:absolute;visibility:hidden;font-size:var(${token}, 0px)`;
        (document.body ?? document.documentElement).appendChild(span);
        const v = parseFloat(getComputedStyle(span).fontSize);
        span.remove();
        return v > 0 ? v : fallback;
    };
    const max = probe('--text-marketing-h1', 72);
    const min = Math.min(probe('--text-marketing-h1-min', 48), max);
    const seen = new Set();
    const out = [];
    for (const el of root.querySelectorAll('h1')) {
        if (out.length >= 20)
            break;
        if (el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        if (el.closest('.visually-hidden, .sr-only'))
            continue;
        const t = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (t === '' || !el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0)
            continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size >= min - 0.5 && size <= max + 0.5)
            continue;
        const selector = path(el);
        if (seen.has(selector))
            continue;
        seen.add(selector);
        out.push({
            rule: 'ladder-role',
            selector,
            message: `<h1> "${t.length > 40 ? t.slice(0, 39) + '…' : t}" is ${r1(size)} px; a marketing page title is the marketing h1 step, ${r1(min)} to ${r1(max)} px (--text-marketing-h1-min to --text-marketing-h1)`,
            expected: 'font-size: var(--text-marketing-h1), 48 to 72 px (fluid)',
            note: 'each role has one type step in the kit (brand/README.md section 5); a size on another step reads as a second look (D-208)',
            rect: { x: r1(rect.x), y: r1(rect.y), width: r1(rect.width), height: r1(rect.height) },
            advisory: true,
        });
    }
    return out;
}
// ---------------------------------------------------------------------------------------------------------------------------
// The rule catalogue of Impeccable (https://github.com/pbakaus/impeccable, Apache-2.0) inspired the seven measures below (D-163,
// D-164, see NOTICE). Each is written here from the idea of the rule and our own trial pages, in this engine: computed styles and
// boxes of one document, our thresholds, our words. No code was taken. All seven are errors, with or without --basics-error (D-157).
// ---------------------------------------------------------------------------------------------------------------------------
/**
 * oversized-h1 (D-163): the page's h1 is too big for its place. An error when its computed font size is above the marketing ladder's
 * h1 (72 px), or its box is taller than 45% of the window, or its text is longer than 90 characters at 40 px or more. A 96 px h1 of
 * 95 characters filled 57% of the screen on a customer's site. The kit's own h1 (content ladder, up to 40 px; marketing, up to 72 px)
 * never reaches any of the three. Each visible h1 is read.
 */
export function oversizedH1(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const MAX_SIZE = 72;
    const MAX_SHARE = 0.45;
    const MAX_CHARS = 90;
    const out = [];
    for (const el of root.querySelectorAll('h1')) {
        if (out.length >= 20)
            break;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1)
            continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        const chars = (el.textContent ?? '').replace(/\s+/g, ' ').trim().length;
        const share = r.height / (window.innerHeight || 800);
        const why = [];
        if (size > MAX_SIZE + 0.5)
            why.push(`above the marketing ladder's ${MAX_SIZE}px`);
        if (share > MAX_SHARE)
            why.push(`taller than ${Math.round(MAX_SHARE * 100)}% of the screen`);
        if (chars > MAX_CHARS && size >= 40)
            why.push(`over ${MAX_CHARS} characters at 40px or more`);
        if (!why.length)
            continue;
        out.push({
            rule: 'oversized-h1',
            selector: path(el),
            message: `h1 is ${r1(size)}px, ${chars} characters and fills ${Math.round(share * 100)}% of the screen (${why.join('; ')})`,
            expected: 'shorten it or set it on the marketing ladder (--text-marketing-h1)',
            note: 'a headline that fills the first screen pushes the page itself below the fold (D-163)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * gradient-text (D-163): text painted with a gradient. `background-clip: text` (or the -webkit- form) over a `background-image` that
 * is a gradient of any type, with a transparent text fill. The text takes its colour from a gradient the audit cannot measure
 * for contrast, and the look is a template's. An element inside one that is already reported is not reported again.
 */
export function gradientText(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // a colour is transparent when its alpha is 0: rgba(0, 0, 0, 0), the keyword, or color(... / 0)
    const clear = (c) => c === 'transparent' || /^rgba?\([^)]*[, /]\s*0\)$/.test(c) || /\/\s*0(?:%|)\)$/.test(c);
    const seen = [];
    const out = [];
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        const cs = getComputedStyle(el);
        const clip = cs.backgroundClip || cs.webkitBackgroundClip;
        if (clip !== 'text')
            continue;
        if (!/gradient\(/.test(cs.backgroundImage))
            continue;
        const fill = cs.webkitTextFillColor ?? cs.color;
        if (!clear(fill) && !clear(cs.color))
            continue;
        if (!(el.textContent ?? '').trim())
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        if (seen.some((s) => s.contains(el)))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1)
            continue;
        seen.push(el);
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        out.push({
            rule: 'gradient-text',
            selector: path(el),
            message: `${path(el)} ("${text.length > 40 ? text.slice(0, 39) + '…' : text}") paints its text with a gradient (background-clip: text over ${cs.backgroundImage.split('(')[0]})`,
            expected: 'use a solid colour (--foreground or a role)',
            note: "text in a gradient has no one colour to hold to 4.5:1, and it is a template's look (D-163)",
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * bounce-easing (D-163): a CSS animation or transition whose timing function overshoots. `cubic-bezier(x1, y1, x2, y2)` with y1 or
 * y2 outside 0 to 1, or a `linear()` curve with a stop outside 0 to 1, read from the computed `animation-timing-function` and
 * `transition-timing-function` of an element (and its ::before and ::after) that actually runs one (a duration above 0). Per-keyframe
 * easing inside @keyframes is not read. A spinner, an infinite animation of keyframes that only rotate, is left alone.
 */
export function bounceEasing(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // a list of timing functions, split on the commas outside parentheses
    const split = (s) => {
        const parts = [];
        let depth = 0;
        let cur = '';
        for (const ch of s) {
            if (ch === '(')
                depth++;
            if (ch === ')')
                depth--;
            if (ch === ',' && depth === 0) {
                parts.push(cur.trim());
                cur = '';
            }
            else
                cur += ch;
        }
        if (cur.trim())
            parts.push(cur.trim());
        return parts;
    };
    const secs = (s) => (s.endsWith('ms') ? parseFloat(s) / 1000 : parseFloat(s));
    const overshoots = (fn) => {
        const bez = /^cubic-bezier\(([^)]*)\)$/.exec(fn);
        if (bez) {
            const n = bez[1].split(',').map(Number);
            return n.length === 4 && [n[1], n[3]].some((y) => y < -0.001 || y > 1.001);
        }
        const lin = /^linear\((.*)\)$/.exec(fn);
        if (lin)
            return split(lin[1]).some((stop) => {
                const v = parseFloat(stop);
                return Number.isFinite(v) && (v < -0.001 || v > 1.001);
            });
        return false;
    };
    // an infinite animation whose keyframes only rotate is a spinner, not a bounce
    const spinner = (name) => {
        for (const sheet of document.styleSheets) {
            let rules;
            try {
                rules = sheet.cssRules;
            }
            catch {
                continue;
            }
            for (const rule of rules) {
                if (!(rule instanceof CSSKeyframesRule) || rule.name !== name)
                    continue;
                return [...rule.cssRules].every((k) => {
                    const style = k.style;
                    const props = [...style].filter((p) => p !== 'animation-timing-function');
                    return props.length === 1 && props[0] === 'transform' && /^rotate/.test(style.transform);
                });
            }
        }
        return false;
    };
    const out = [];
    const seen = new Set();
    for (const el of root.querySelectorAll('*')) {
        for (const pseudo of [null, '::before', '::after']) {
            if (out.length >= 20)
                return out;
            const cs = pseudo ? getComputedStyle(el, pseudo) : getComputedStyle(el);
            const hits = [];
            const names = split(cs.animationName);
            const aDur = split(cs.animationDuration);
            const aFn = split(cs.animationTimingFunction);
            const aIter = split(cs.animationIterationCount);
            names.forEach((name, i) => {
                if (name === 'none' || !(secs(aDur[i % aDur.length]) > 0))
                    return;
                const fn = aFn[i % aFn.length];
                if (!overshoots(fn))
                    return;
                if (aIter[i % aIter.length] === 'infinite' && spinner(name))
                    return;
                hits.push({ what: `animation ${name}`, fn });
            });
            const props = split(cs.transitionProperty);
            const tDur = split(cs.transitionDuration);
            const tFn = split(cs.transitionTimingFunction);
            props.forEach((prop, i) => {
                if (prop === 'none' || !(secs(tDur[i % tDur.length]) > 0))
                    return;
                const fn = tFn[i % tFn.length];
                if (overshoots(fn))
                    hits.push({ what: `transition ${prop}`, fn });
            });
            for (const h of hits) {
                const key = `${path(el)}${pseudo ?? ''} ${h.fn}`;
                if (seen.has(key))
                    continue;
                seen.add(key);
                const r = el.getBoundingClientRect();
                out.push({
                    rule: 'bounce-easing',
                    selector: path(el) + (pseudo ?? ''),
                    message: `easing overshoots (${h.fn}) on ${h.what}`,
                    expected: "use the kit's --motion-ease-out",
                    note: 'an easing that goes past its end and back reads as a toy and moves text under the pointer (D-163)',
                    rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
                    error: true,
                });
            }
        }
    }
    return out;
}
/**
 * tight-leading (D-163): running text of two lines or more (p, li, dd, blockquote, figcaption, td) whose computed line-height is
 * below 1.3 times its font size. Headings and one-line chrome are left out (the kit sets 1.05 on big headings on purpose), and so
 * is `line-height: normal`, which is the font's own and not a number to read. A box that holds other blocks (a list item with a
 * sub-list) is not read; its blocks are.
 */
export function tightLeading(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const MIN = 1.3;
    const out = [];
    for (const el of root.querySelectorAll('p, li, dd, blockquote, figcaption, td')) {
        if (out.length >= 20)
            break;
        if (el.querySelector('p, ul, ol, dl, div, table, blockquote, li, figure'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        if (!(el.textContent ?? '').trim())
            continue;
        const cs = getComputedStyle(el);
        const size = parseFloat(cs.fontSize);
        const lh = parseFloat(cs.lineHeight);
        if (!Number.isFinite(lh) || !(size > 0))
            continue;
        const range = document.createRange();
        range.selectNodeContents(el);
        const tops = new Set();
        for (const q of range.getClientRects())
            if (q.width > 0)
                tops.add(Math.round(q.top / 3));
        if (tops.size < 2)
            continue;
        const ratio = lh / size;
        if (ratio >= MIN - 0.005)
            continue;
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'tight-leading',
            selector: path(el),
            message: `line-height ${Math.round(ratio * 100) / 100}x on running text (${r1(lh)}px over ${r1(size)}px, ${tops.size} lines)`,
            expected: 'use --leading-content-body (1.55) or at least 1.3',
            note: 'lines set closer than 1.3 times the size read as a block, not as sentences (D-163)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * skipped-heading (D-163): going down the document a heading level jumps by more than one (an h2, then an h4), and the page's first
 * heading is below level 2. Each jump is reported once, with both headings' texts. Left out: headings inside `[role=presentation]`,
 * hidden ones (display none, the hidden attribute, aria-hidden) and those in a closed `details` (outside its summary). A level
 * back up (h4 to h2) is fine. A region frame that starts at h3 is read as its own document and reported: give it its h2.
 */
export function skippedHeading(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const short = (el) => {
        const t = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        return t.length > 40 ? t.slice(0, 39) + '…' : t;
    };
    const levelOf = (el) => {
        const n = Number(el.getAttribute('aria-level'));
        if (el.getAttribute('role') === 'heading' && n >= 1 && n <= 6)
            return n;
        return Number(el.tagName[1]);
    };
    const counted = (el) => {
        if (el.closest('[role="presentation"], [role="none"], [aria-hidden="true"], [hidden]'))
            return false;
        for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) {
            if (!d.open && !el.closest('summary'))
                return false;
        }
        return el.checkVisibility({ visibilityProperty: true });
    };
    const out = [];
    let prev = null;
    for (const el of root.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')) {
        if (out.length >= 20)
            break;
        if (!counted(el) || !(el.textContent ?? '').trim())
            continue;
        const level = levelOf(el);
        const tag = el.tagName.toLowerCase();
        const r = el.getBoundingClientRect();
        const rect = { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) };
        if (!prev && level > 2)
            out.push({
                rule: 'skipped-heading',
                selector: path(el),
                message: `the first heading is ${tag === 'div' ? `level ${level}` : tag} "${short(el)}"`,
                expected: 'start at h1 (or h2 inside a region): the first heading sets the outline',
                note: 'a screen reader user navigates by heading level; an outline that starts low or jumps has missing parts (D-163)',
                rect,
                error: true,
            });
        else if (prev && level > prev.level + 1)
            out.push({
                rule: 'skipped-heading',
                selector: path(el),
                message: `h${level} "${short(el)}" follows h${prev.level} "${short(prev.el)}": h${prev.level + 1} is skipped`,
                expected: `go down one level at a time (h${prev.level}, then h${prev.level + 1})`,
                note: 'a screen reader user navigates by heading level; an outline that starts low or jumps has missing parts (D-163)',
                rect,
                error: true,
            });
        prev = { level, el };
    }
    return out;
}
/**
 * icon-tile-stack (D-164, site profile): a small (24 to 64 px), rounded-square box that holds an icon and no words, with a fill or a
 * border of its own, sitting directly above a heading (the heading starts within 48 px under it and overlaps it across), repeated in
 * three or more sibling cards. One is a design; three is the template. Reported once per group of cards. Left out: the kit's own
 * `.product-mark`, and anything in a nav, menu or tab list.
 */
export function iconTileStack(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const lca = (a, b) => {
        for (let n = a; n; n = n.parentElement)
            if (n.contains(b))
                return n;
        return null;
    };
    const headings = [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')];
    const groups = new Map();
    for (const tile of root.querySelectorAll('div, span, a, i, figure')) {
        const r = tile.getBoundingClientRect();
        if (r.width < 24 || r.width > 64 || r.height < 24 || r.height > 64)
            continue;
        const aspect = r.height / r.width;
        if (aspect < 0.8 || aspect > 1.25)
            continue;
        if (tile.closest('.product-mark, nav, [role="menu"], [role="tablist"]'))
            continue;
        if (!tile.querySelector('svg, img, i, [data-icon]') || (tile.textContent ?? '').trim())
            continue;
        if (!tile.checkVisibility({ visibilityProperty: true }))
            continue;
        const cs = getComputedStyle(tile);
        const radius = parseFloat(cs.borderTopLeftRadius);
        if (!(radius >= 2) || radius >= r.width * 0.45)
            continue;
        const bg = cs.backgroundColor;
        const filled = bg !== 'transparent' && !/[, /]\s*0\)$/.test(bg);
        const bordered = parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle !== 'none';
        if (!filled && !bordered)
            continue;
        const heading = headings.find((h) => {
            if (!(tile.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING))
                return false;
            if (tile.contains(h))
                return false;
            const q = h.getBoundingClientRect();
            const across = Math.min(q.right, r.right) - Math.max(q.left, r.left);
            return q.top >= r.bottom - 1 && q.top - r.bottom <= 48 && across >= r.width / 2;
        });
        if (!heading)
            continue;
        const card = lca(tile, heading);
        if (!card || !card.parentElement || card === root)
            continue;
        const list = groups.get(card.parentElement) ?? [];
        if (!list.includes(card))
            list.push(card);
        groups.set(card.parentElement, list);
    }
    const out = [];
    for (const cards of groups.values()) {
        if (cards.length < 3)
            continue;
        const r = cards[0].getBoundingClientRect();
        out.push({
            rule: 'icon-tile-stack',
            selector: path(cards[0]),
            message: `${cards.length} cards put an icon tile above the heading (${cards
                .slice(0, 3)
                .map(path)
                .join(', ')}${cards.length > 3 ? ', ...' : ''})`,
            expected: 'put the icon beside the heading or drop it',
            note: 'one icon tile is a design; the same tile over every card is the template (D-164, site profile)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * kicker-above-heading (D-164, site profile): a small label in its own block directly above an h1 to h3, repeated over two sections
 * or more. The label is short (at most 40 characters), small (at most 15 px, or under 0.65 of the heading's size), and tracked
 * (letter-spacing of 0.06em or more) or upper-case, and the heading starts within 40 px under it. A section is the nearest section,
 * article, header, footer, aside or region. Left out: the kit's notices (`.notice`, `.notice-label`), and one hero label in the
 * marketing `eyebrow` class when it is the page's only one.
 */
export function kickerAboveHeading(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const pairs = [];
    for (const h of root.querySelectorAll('h1, h2, h3')) {
        if (!h.checkVisibility({ visibilityProperty: true }))
            continue;
        // the label is the heading's previous sibling, or the previous sibling of the heading's wrapper when it is the wrapper's first child
        let anchor = h;
        let kicker = anchor.previousElementSibling;
        if (!kicker && h.parentElement && h.parentElement.firstElementChild === h) {
            anchor = h.parentElement;
            kicker = anchor.previousElementSibling;
        }
        if (!kicker || /^H[1-6]$/.test(kicker.tagName))
            continue;
        if (kicker.closest('.notice, .notice-label'))
            continue;
        const text = (kicker.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text.length < 2 || text.length > 40)
            continue;
        if (kicker.querySelector('h1, h2, h3, h4, h5, h6, p, ul, ol, img, svg, button, a'))
            continue;
        if (!kicker.checkVisibility({ visibilityProperty: true }))
            continue;
        const cs = getComputedStyle(kicker);
        if (cs.display === 'inline')
            continue;
        const size = parseFloat(cs.fontSize);
        const hSize = parseFloat(getComputedStyle(h).fontSize);
        if (size > 15 || size >= hSize * 0.65)
            continue;
        const tracking = parseFloat(cs.letterSpacing) / size;
        const upper = cs.textTransform === 'uppercase' || (text === text.toUpperCase() && /[A-ZÆØÅ]{3}/.test(text));
        if (!(tracking >= 0.06) && !upper)
            continue;
        const k = kicker.getBoundingClientRect();
        const q = anchor.getBoundingClientRect();
        if (k.height <= 1 || q.top < k.bottom - 1 || q.top - k.bottom > 40)
            continue;
        const section = kicker.closest('section, article, header, footer, aside, [role="region"]') ??
            kicker.parentElement ??
            kicker;
        pairs.push({ kicker, section, eyebrow: /eyebrow/.test(String(kicker.className)) });
    }
    // one marketing eyebrow on the page (the hero's) is the token used as meant
    const eyebrows = pairs.filter((p) => p.eyebrow);
    const counted = eyebrows.length === 1 ? pairs.filter((p) => !p.eyebrow) : pairs;
    const sections = [...new Set(counted.map((p) => p.section))];
    // a label above the page's one eyebrow counts when it is not alone: keep the hero's eyebrow out only when it is the only one
    if (sections.length < 2)
        return [];
    const first = counted[0].kicker;
    const r = first.getBoundingClientRect();
    return [
        {
            rule: 'kicker-above-heading',
            selector: path(first),
            message: `a small label sits above the heading in ${sections.length} sections (${counted
                .slice(0, 3)
                .map((p) => path(p.kicker))
                .join(', ')}${counted.length > 3 ? ', ...' : ''})`,
            expected: 'let the heading carry it',
            note: 'one small label over a hero heading is a design; the same label over every section is the template (D-164, site profile)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        },
    ];
}
/**
 * face-by-role (D-160): each face has one job (brand README section 5, marketing.md). Archivo Condensed is for display: headings at
 * 700 to 900 (and the wordmark, whose paths are not text). It is a finding on an element whose own text is running text (a `p`, `li`,
 * `td`, `dd`, `label`, a button's label, a text node of 40 characters or more, or one that sets on two lines or more) and on a heading
 * (`h1` to `h6`, `[role=heading]`) under weight 700; a heading at 700 to 900 passes, however long. Space Mono is for code and quoted
 * identifiers: a finding outside `code, kbd, samp, pre, [data-mono]` and a measure quoted in a table cell (a few short lines, none a sentence, one with a digit: "height 44px"; a word label in a cell is a finding), except the marketing eyebrow (`.eyebrow`, `[data-eyebrow]`), which
 * must be upper case at 13 px. The face is the FIRST family of the computed `font-family`. Text inside an `svg` is a drawing and is left
 * out, as are hidden and empty elements. One finding per element, at most 20. Read from computed styles and ranges only.
 */
export function faceByRole(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const first = (ff) => ff
        .split(',')[0]
        .trim()
        .replace(/^["']|["']$/g, '')
        .toLowerCase();
    function quotesMeasure(text) {
        const lines = text
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
        return (lines.length > 0 &&
            lines.length <= 8 &&
            lines.every((l) => l.length <= 40 && !/[.!?]$/.test(l)) &&
            /\d/.test(text));
    }
    const DISPLAY_ONLY = 'display only: headings 700 to 900';
    const MONO_ONLY = 'code and identifiers only';
    const out = [];
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        if (el.matches('script, style, noscript, template, head, title'))
            continue;
        if (el.closest('svg'))
            continue;
        const texts = [];
        for (const n of el.childNodes)
            if (n.nodeType === 3 && (n.nodeValue ?? '').trim() !== '')
                texts.push(n);
        if (texts.length === 0)
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0)
            continue;
        const cs = getComputedStyle(el);
        const face = first(cs.fontFamily);
        if (face !== 'archivo condensed' && face !== 'space mono')
            continue;
        // a deliberate type specimen of either face (a brand or type guide): the one skip, for this rule only
        if (el.closest('[data-specimen]'))
            continue;
        const tag = el.tagName.toLowerCase();
        const own = texts
            .map((n) => n.nodeValue ?? '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        const weight = cs.fontWeight === 'bold' ? 700 : parseFloat(cs.fontWeight) || 400;
        const box = { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) };
        const snippet = own.length > 40 ? `${own.slice(0, 40)}...` : own;
        if (face === 'archivo condensed') {
            const heading = el.matches('h1, h2, h3, h4, h5, h6, [role="heading"]');
            let bad = '';
            if (heading) {
                if (weight < 700)
                    bad = ` at weight ${weight}`;
                else
                    continue;
            }
            else {
                let lines = 0;
                for (const n of texts) {
                    const range = document.createRange();
                    range.selectNodeContents(n);
                    const tops = new Set();
                    for (const q of range.getClientRects())
                        if (q.width > 0)
                            tops.add(Math.round(q.top));
                    range.detach();
                    lines = Math.max(lines, tops.size);
                }
                const running = el.matches('p, li, td, dd, label') ||
                    el.closest('button, [role="button"], .button, label') !== null ||
                    own.length >= 40 ||
                    lines >= 2;
                if (!running)
                    continue;
            }
            out.push({
                rule: 'face-by-role',
                selector: path(el),
                message: `${tag} uses Archivo Condensed${bad} (${DISPLAY_ONLY})`,
                expected: `Archivo (--font-sans) for text, labels and buttons; Archivo Condensed (--font-display) only on h1 to h6 at 700 to 900. Text: "${snippet}"`,
                note: 'each face has one job: Condensed is for what you read first, never running text (brand README section 5, D-160)',
                rect: box,
            });
            continue;
        }
        // Space Mono
        if (el.closest('code, kbd, samp, pre, [data-mono]'))
            continue;
        // a measure quoted in a spec table cell ("height 44px", "rgb(58, 79, 209)"): a value to copy, like code
        const cell = el.closest('td, th, [role="cell"], [role="gridcell"]');
        if (cell && quotesMeasure(cell.textContent ?? ''))
            continue;
        if (el.closest('.eyebrow, [data-eyebrow]')) {
            const size = parseFloat(cs.fontSize);
            const upper = cs.textTransform === 'uppercase' || (own === own.toUpperCase() && /[A-Z]/.test(own));
            if (upper && Math.abs(size - 13) <= 0.5)
                continue;
            out.push({
                rule: 'face-by-role',
                selector: path(el),
                message: `${tag} uses Space Mono as an eyebrow at ${r1(size)} px${upper ? '' : ', not upper case'} (the eyebrow is upper case at 13 px)`,
                expected: 'the marketing eyebrow: Space Mono 400, upper case, 13 px (--text-marketing-eyebrow); anything else in Archivo',
                note: `Space Mono is for ${MONO_ONLY}, and the marketing eyebrow (marketing.md, D-160). Text: "${snippet}"`,
                rect: box,
            });
            continue;
        }
        out.push({
            rule: 'face-by-role',
            selector: path(el),
            message: `${tag} uses Space Mono (${MONO_ONLY})`,
            expected: `Archivo (--font-sans), or put the text in code, kbd, samp, pre or [data-mono]. Text: "${snippet}"`,
            note: 'a label or a paragraph in Space Mono is the finding the brand README names; Mono is for what you copy or quote (D-160)',
            rect: box,
        });
    }
    return out;
}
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
export function rowControlBaseline(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const REACH = 24; // px between two controls of one row (rhythm.flow)
    const TOLERANCE = 1; // px between two label centres
    const CONTROL = 'button, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, .button, a.btn, a.chip, [role="button"], [role="combobox"]';
    const GROUP = '[role="group"], [role="radiogroup"], [role="tablist"], [role="toolbar"], .segmented, .button-group';
    const framed = (el) => {
        const s = getComputedStyle(el);
        return ['Top', 'Right', 'Bottom', 'Left'].every((side) => parseFloat(s.getPropertyValue(`border-${side.toLowerCase()}-width`)) >= 1 &&
            !['none', 'hidden'].includes(s.getPropertyValue(`border-${side.toLowerCase()}-style`)));
    };
    const metrics = document.createElement('canvas').getContext('2d');
    const fontOf = (e) => {
        if (!metrics)
            return null;
        const fs = getComputedStyle(e);
        metrics.font = `${fs.fontStyle} ${fs.fontWeight} ${fs.fontSize} ${fs.fontFamily}`;
        const m = metrics.measureText('H');
        return { ascent: m.fontBoundingBoxAscent, cap: m.actualBoundingBoxAscent };
    };
    const words = (el) => ((el.textContent ?? '').replace(/\s+/g, ' ').trim() ||
        el.getAttribute('aria-label') ||
        el.getAttribute('title') ||
        el.getAttribute('placeholder') ||
        el.tagName.toLowerCase()).slice(0, 24);
    // the ink centre of a control's label, or null when it cannot be measured (several lines, nothing drawn)
    const inkCentre = (el, rect) => {
        if (el.matches('input, select'))
            return rect.top + rect.height / 2;
        const bands = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const host = n.parentElement;
            if (!(n.textContent ?? '').trim() || !host)
                continue;
            let hidden = false;
            for (let e = host; e && e !== el.parentElement; e = e.parentElement) {
                const es = getComputedStyle(e);
                const er = e.getBoundingClientRect();
                if (!e.checkVisibility({ visibilityProperty: true }) ||
                    (e !== el && e.getAttribute('aria-hidden') === 'true') ||
                    (es.clip !== 'auto' && es.clip !== '') ||
                    er.width <= 1 ||
                    er.height <= 1)
                    hidden = true;
            }
            if (hidden)
                continue;
            const f = fontOf(host);
            const range = document.createRange();
            range.selectNodeContents(n);
            for (const r of range.getClientRects())
                if (r.width > 0 && r.height > 0)
                    bands.push(f
                        ? { top: r.top + f.ascent - f.cap, bottom: r.top + f.ascent }
                        : { top: r.top, bottom: r.bottom });
        }
        if (!bands.length) {
            // icon only: the glyph
            for (const svg of el.querySelectorAll('svg')) {
                const r = svg.getBoundingClientRect();
                if (r.width > 1 && r.height > 1 && svg.checkVisibility({ visibilityProperty: true }))
                    bands.push({ top: r.top, bottom: r.bottom });
            }
        }
        if (!bands.length)
            return null;
        if (new Set(bands.map((x) => Math.round(x.bottom))).size > 1)
            return null;
        return (Math.min(...bands.map((x) => x.top)) + Math.max(...bands.map((x) => x.bottom))) / 2;
    };
    const byContainer = new Map();
    for (const el of root.querySelectorAll(CONTROL)) {
        const parent = el.parentElement;
        if (!parent || parent.closest(CONTROL))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2)
            continue;
        const list = byContainer.get(parent) ?? [];
        list.push({ el, rect, centre: Number.NaN, small: el.matches('.small') });
        byContainer.set(parent, list);
    }
    const out = [];
    for (const [container, items] of byContainer) {
        if (items.length < 2 || container.matches(GROUP) || framed(container))
            continue;
        // rows: controls whose boxes overlap vertically, at most REACH apart sideways, and not touching (a touching pair is one box)
        const parent = items.map((_, i) => i);
        const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
        for (let i = 0; i < items.length; i++)
            for (let j = i + 1; j < items.length; j++) {
                const [a, b] = [items[i].rect, items[j].rect];
                const sideways = Math.max(b.left - a.right, a.left - b.right);
                const shared = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                if (shared > 0 && sideways >= 1 && sideways <= REACH)
                    parent[find(i)] = find(j);
            }
        const rows = new Map();
        items.forEach((it, i) => rows.set(find(i), [...(rows.get(find(i)) ?? []), it]));
        for (const row of rows.values()) {
            if (out.length >= 20)
                break;
            // a .small control beside a normal one is a height finding (D-155), not a baseline one
            const mixed = row.some((x) => x.small) && row.some((x) => !x.small);
            const measured = [];
            for (const it of row) {
                if (mixed && it.small)
                    continue;
                if (it.el.matches('textarea'))
                    continue;
                const centre = inkCentre(it.el, it.rect);
                if (centre !== null)
                    measured.push({ ...it, centre });
            }
            if (measured.length < 2)
                continue;
            const high = measured.reduce((m, x) => (x.centre < m.centre ? x : m));
            const low = measured.reduce((m, x) => (x.centre > m.centre ? x : m));
            const apart = low.centre - high.centre;
            if (apart <= TOLERANCE + 1e-6)
                continue;
            // named in document order
            const [a, b] = measured.indexOf(high) < measured.indexOf(low) ? [high, low] : [low, high];
            const x0 = Math.min(a.rect.left, b.rect.left);
            const y0 = Math.min(a.rect.top, b.rect.top);
            out.push({
                rule: 'row-control-baseline',
                selector: path(a.el),
                message: `"${words(a.el)}" and "${words(b.el)}" in one row have label centres ${apart.toFixed(1)} px apart (y ${a.centre.toFixed(1)} and ${b.centre.toFixed(1)})`,
                expected: 'one baseline: same control height and padding (--control-height; the label centre within 1 px, as control-text-centre)',
                note: 'controls side by side that sit on different baselines read as misaligned; give them one height, or align the row on its centre (D-161)',
                rect: {
                    x: r1(x0),
                    y: r1(y0),
                    width: r1(Math.max(a.rect.right, b.rect.right) - x0),
                    height: r1(Math.max(a.rect.bottom, b.rect.bottom) - y0),
                },
            });
        }
    }
    return out;
}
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
export function statusNeedsWord(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const TOKENS = [
        ['--success', 'green'],
        ['--warning', 'amber'],
        ['--danger', 'red'],
        ['--destructive', 'red'],
        ['--signal-ok', 'green'],
        ['--signal-warn', 'amber'],
        ['--signal-down', 'red'],
        ['--signal-off', 'grey'],
        ['--strip-warn', 'amber'],
    ];
    const PILL = '.tag, .pill, .badge, .signal, .notice';
    const SKIP = 'html, body, img, svg, video, canvas, picture, iframe, object, embed, input, select, textarea, button, progress, meter, hr';
    const EXEMPT = '[data-slop-ok], [data-swatch], .swatch, [class*="swatch"], .legend, [data-legend], [class*="legend"]';
    // a row, a list or a region says nothing about one mark in it
    const BOUNDARY = 'tr, table, tbody, thead, tfoot, ul, ol, dl, nav, main, body, html';
    const rgba = (v) => {
        const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(v);
        if (!m)
            return null;
        const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), a];
    };
    // the words a person can see: text nodes that are rendered, not clipped to nothing, not in a visually-hidden helper
    const shown = (el) => {
        let n = 0;
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let t = walk.nextNode(); t; t = walk.nextNode()) {
            const s = (t.textContent ?? '').replace(/\s+/g, ' ').trim();
            const p = t.parentElement;
            if (s === '' || !p)
                continue;
            if (p.closest('.visually-hidden, .sr-only'))
                continue;
            if (!p.checkVisibility({ visibilityProperty: true }))
                continue;
            const b = p.getBoundingClientRect();
            if (b.width <= 1 || b.height <= 1)
                continue;
            n += s.length;
        }
        return n;
    };
    const named = (el) => {
        for (const a of [el, ...el.querySelectorAll('*')]) {
            if ((a.getAttribute('aria-label') ?? '').trim() !== '')
                return true;
            if ((a.getAttribute('aria-labelledby') ?? '').trim() !== '')
                return true;
            if ((a.getAttribute('title') ?? '').trim() !== '')
                return true;
            if (a.tagName === 'IMG' && (a.getAttribute('alt') ?? '').trim() !== '')
                return true;
            if (a.tagName === 'svg' && (a.querySelector('title')?.textContent ?? '').trim() !== '')
                return true;
        }
        return (el.textContent ?? '').trim() !== '';
    };
    const out = [];
    const done = new Set();
    // (2) the empty pill
    for (const el of root.querySelectorAll(PILL)) {
        if (out.length >= 20)
            break;
        if (el.closest(EXEMPT) || !el.checkVisibility({ visibilityProperty: true }))
            continue;
        // an empty live region or a loading skeleton is a slot, not a status
        if (el.matches('[aria-live], [role=status], [aria-busy=true]'))
            continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2)
            continue;
        if (shown(el) > 0)
            continue;
        // an icon with a label is the other way to say it
        if ([el, ...el.querySelectorAll('*')].some((a) => ['IMG', 'svg'].includes(a.tagName) && named(a)))
            continue;
        done.add(el);
        const cls = [...el.classList].find((c) => /^(tag|pill|badge|signal|notice)$/.test(c)) ?? 'tag';
        out.push({
            rule: 'status-needs-word',
            selector: path(el),
            message: `an empty .${cls} pill carries a status by colour alone: put the word in it (or an icon with a label)`,
            expected: 'a status is text, or an icon with a word',
            note: 'a status shown by colour only is lost on a colour-blind reader and on a screen reader (brand/README.md, D-176)',
            rect: { x: r1(rect.x), y: r1(rect.y), width: r1(rect.width), height: r1(rect.height) },
            error: true,
        });
    }
    // (1) the bare status mark
    let probe = null;
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        if (done.has(el) || el.matches(SKIP) || el.closest('svg') || el.closest(EXEMPT))
            continue;
        const rect = el.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        if (w < 4 || h < 4 || w > 16 || h > 16 || w / h < 0.7 || w / h > 1.4)
            continue;
        const cs = getComputedStyle(el);
        const bg = rgba(cs.backgroundColor);
        if (!bg || bg[3] < 0.9 || cs.clipPath !== 'none')
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        if (named(el) || shown(el) > 0)
            continue;
        // the accompanying word: the nearest ancestor within two levels that shows 2 characters or more
        let beside = false;
        for (let a = el.parentElement, i = 0; a && i < 2 && !a.matches(BOUNDARY); a = a.parentElement, i++) {
            if (shown(a) >= 2 ||
                (a.getAttribute('aria-label') ?? '').trim() !== '' ||
                (a.getAttribute('aria-labelledby') ?? '').trim() !== '') {
                beside = true;
                break;
            }
        }
        if (beside)
            continue;
        // which status colour: the page's own tokens, read where the mark is (light-dark and [data-theme] resolve there)
        const host = el.parentElement ?? document.body;
        let hit = null;
        try {
            probe ??= document.createElement('span');
            probe.style.cssText =
                'position:absolute;visibility:hidden;pointer-events:none;width:1px;height:1px';
            host.appendChild(probe);
            for (const [token, colour] of TOKENS) {
                probe.style.backgroundColor = `var(${token})`;
                const c = rgba(getComputedStyle(probe).backgroundColor);
                if (c && c[3] > 0 && [0, 1, 2].every((k) => Math.abs(c[k] - bg[k]) <= 3)) {
                    hit = colour;
                    break;
                }
                probe.style.backgroundColor = '';
            }
        }
        finally {
            probe?.remove();
        }
        if (!hit)
            continue;
        const round = parseFloat(cs.borderTopLeftRadius) >= Math.min(w, h) / 2 - 0.5;
        out.push({
            rule: 'status-needs-word',
            selector: path(el),
            message: `a ${Math.round(Math.max(w, h))} px ${hit} ${round ? 'dot' : 'square'} carries a status by colour alone: add the word (or an icon with a label)`,
            expected: 'a status is text, or an icon with a word: the word beside the mark, or an aria-label on an icon',
            note: 'a status shown by colour only is lost on a colour-blind reader and on a screen reader (brand/README.md, D-176)',
            rect: { x: r1(rect.x), y: r1(rect.y), width: r1(w), height: r1(h) },
            error: true,
        });
    }
    return out;
}
/**
 * doll-min-size (D-175): the smallest doll is 16 px tall on a screen (brand/README.md section 2, marketing.md section 5). A rendered
 * doll or product mark under 16 px (0.5 px tolerance) is a finding. A mark is: an inline `svg.mark` (the kit's `mark()`), a
 * `.product-mark` tile (measured as the tile, so the doll inside it is not read twice), anything marked `[data-forspring-mark]`, an
 * `img` whose file is one of the kit's brand files (`/brand/<product>/mark|logo|icon-512`) or has "doll" as a word in its file name, and an element
 * whose background image is one. Not a mark: a favicon `<link>`, an app's own logo (`.app-logo`, the customer's picture), an element
 * that is not rendered (display none, no box), or one inside `defs`, `symbol`, `mask`, `clipPath` or `pattern`. Always an error.
 * Runs in one document: ui-audit runs it in the page and in each of its frames.
 */
export function dollMinSize(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const MIN = 16;
    const TOLERANCE = 0.5;
    // the kit's brand files (dist/brand/<product>/mark.svg, logo.svg, icon-512.png) wherever a product serves them, or a file named doll
    const BRAND_FILE = /\/brand\/[^/]+\/(?:mark|logo|icon-512)[^/]*$/i;
    // "doll" as a word of the file's name (doll.svg, brand-doll@2x.png), not a substring (dollar.svg, dollhouse-hero.webp)
    const DOLL_NAME = /(?:^|[_-])doll(?:[._@-]|$)/i;
    const isBrandUrl = (v) => {
        const file = v.split(/[?#]/)[0] ?? '';
        return BRAND_FILE.test(file) || DOLL_NAME.test(file.split('/').pop() ?? '');
    };
    const out = [];
    const seen = new Set();
    for (const el of root.querySelectorAll('*')) {
        if (out.length >= 20)
            break;
        if (el.closest('defs, symbol, mask, clipPath, pattern'))
            continue;
        // a region's own kit draws its own marks (D-112)
        if (el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        // a tile that holds a doll is read as the tile (the product mark), not as the doll inside it
        if (el.matches('svg.mark') && el.closest('.product-mark'))
            continue;
        if (el.matches('.app-logo'))
            continue;
        let kind = '';
        if (el.matches('.product-mark'))
            kind = 'product mark';
        else if (el.matches('svg.mark, [data-forspring-mark]'))
            kind = 'doll';
        else if (el.tagName === 'IMG') {
            if (isBrandUrl(el.getAttribute('src') ?? ''))
                kind = 'doll';
        }
        else {
            const bg = getComputedStyle(el).backgroundImage;
            if (bg.includes('url(') &&
                isBrandUrl(bg.replace(/^.*?url\(["']?/, '').replace(/["']?\).*$/, '')))
                kind = 'doll';
        }
        if (!kind || seen.has(el))
            continue;
        seen.add(el);
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0)
            continue;
        if (r.height >= MIN - TOLERANCE)
            continue;
        out.push({
            rule: 'doll-min-size',
            selector: path(el),
            message: `the ${kind === 'doll' ? 'doll' : 'product mark'} is ${r1(r.height)} px tall; the smallest is ${MIN} px`,
            expected: `at least ${MIN} px tall (--space-4): the doll is never drawn smaller`,
            note: 'below 16 px the head, the eyes and the coil run together and the doll stops reading as one (brand/README.md section 2, D-175)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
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
export function oneLockup(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the kit's logo file, or a file whose name has "lockup" as a word (brand-lockup.svg), not a substring
    const LOGO_FILE = /\/brand\/[^/]+\/logo[^/]*$/i;
    const LOCKUP_NAME = /(?:^|[_-])lockup(?:[._@-]|$)/i;
    const SKIP = '.bar, footer, [role="contentinfo"], [data-lockup-sample], .product-mark, defs, symbol, mask, clipPath, pattern';
    const units = [
        ...root.querySelectorAll('[data-forspring-lockup], .brand:has(> svg.mark, > .app-icon, > .app-logo), svg:has(> path.word), img'),
    ].filter((el) => {
        if (el.tagName === 'IMG') {
            const file = (el.getAttribute('src') ?? '').split(/[?#]/)[0] ?? '';
            return LOGO_FILE.test(file) || LOCKUP_NAME.test(file.split('/').pop() ?? '');
        }
        return true;
    });
    const lockups = units.filter((el) => {
        // the outermost one only
        if (units.some((o) => o !== el && o.contains(el)))
            return false;
        if (el.closest(SKIP))
            return false;
        if (el.closest('[data-kit]') && !el.closest('[data-forspring-ui]'))
            return false;
        if (!el.checkVisibility({ visibilityProperty: true }))
            return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    });
    if (lockups.length < 2)
        return [];
    const first = lockups[0];
    const r = first.getBoundingClientRect();
    return [
        {
            rule: 'one-lockup',
            selector: path(first),
            message: `${lockups.length} lockups in the page body, outside the bar and the footer (${lockups
                .slice(0, 3)
                .map(path)
                .join(', ')}${lockups.length > 3 ? ', ...' : ''}); one per surface`,
            expected: "one lockup per surface: the bar's own, or one in the body; say the rest in words (a product's page says it is part of Forspring, it does not add Forspring's lockup)",
            note: 'two lockups on one surface say the brand twice and compete for the first look (brand/marketing.md section 5, D-175)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        },
    ];
}
/**
 * alt-says-nothing (D-178): an `img` whose alt is there but says nothing: a filename (ends in an image extension, or is a camera or
 * export name such as IMG_0042), the same text as the src's file name (with or without its extension; only a short or numbered name: at most two words, or 3+ digits), or only a generic word
 * (screenshot, image, picture, photo, logo, icon, graphic, and the Danish billede, skaermbillede, skærmbillede, foto, with an optional
 * number after it: "Screenshot 2"). axe proves an alt exists; this reads it. An empty alt (a decorative image) is fine and so is an
 * image that is hidden, aria-hidden, or has role presentation or none. An img with no alt attribute at all is axe's. The word list is
 * the one `GENERIC` below, in one place. Always an error (D-157: a waiver by named entry only).
 */
export function altSaysNothing(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    // the one word list (English, then Danish); a word may be followed by a number ("screenshot 2") and nothing else
    const GENERIC = [
        'screenshot',
        'image',
        'picture',
        'photo',
        'logo',
        'icon',
        'graphic',
        'img',
        'billede',
        'skaermbillede',
        'skærmbillede',
        'foto',
        'ikon',
        'grafik',
        'banner',
        'hero',
        'placeholder',
        'thumbnail',
        'avatar',
        'untitled',
    ];
    const EXT = /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|tiff?|heic|ico)$/i;
    const CAMERA = /^(?:img|dsc|dscn|dscf|pxl|screenshot|image|photo|billede)[-_ ]?\d[\w-]*$/i;
    // the OS screenshot default with a date-time tail: "Screenshot 2026-01-01 at 10.15.32" (needs a date or time, so "Screenshot 2" stays generic)
    const SHOT = /^(?=.*\d{2}[.:-]\d{2})(?:screenshot|skærmbillede|skaermbillede)\b[\s\d.:-]*(?:at|kl\.?)?[\s\d.:-]*$/i;
    const base = (src) => {
        let s = src.split('#')[0].split('?')[0];
        s = s.slice(s.lastIndexOf('/') + 1);
        try {
            s = decodeURIComponent(s);
        }
        catch {
            // keep the raw name
        }
        return s;
    };
    const norm = (s) => s
        .toLowerCase()
        .replace(/[\s._-]+/g, ' ')
        .trim();
    const out = [];
    for (const el of root.querySelectorAll('img')) {
        if (out.length >= 20)
            break;
        const alt = el.getAttribute('alt');
        if (alt === null || alt.trim() === '')
            continue;
        if (el.closest('[aria-hidden="true"], [hidden]'))
            continue;
        if (['presentation', 'none'].includes(el.getAttribute('role') ?? ''))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const text = alt.replace(/\s+/g, ' ').trim();
        const srcAttr = el.getAttribute('src') ?? '';
        // a data: or blob: URL has no file name
        const file = /^(?:data|blob):/i.test(srcAttr.trim()) ? '' : base(srcAttr);
        const noExt = file.replace(EXT, '');
        let why = '';
        // the src-name branch is for a CMS copying a meaningless name: at most two words, or a run of 3+ digits (hash, camera name);
        // a descriptive slug (team-at-the-spring-meeting) with the same alt is a good alt
        const meaningless = norm(noExt).split(' ').filter(Boolean).length <= 2 || /\d{3,}/.test(noExt);
        if (EXT.test(text) ||
            CAMERA.test(text) ||
            SHOT.test(text) ||
            /^[\w-]+\.(?:png|jpe?g|gif|webp|avif|svg)$/i.test(text))
            why = 'a filename';
        else if (file !== '' &&
            meaningless &&
            (norm(text) === norm(file) || (noExt !== '' && norm(text) === norm(noExt))))
            why = `the same as the src's file name (${file})`;
        else if (new RegExp(`^(?:${GENERIC.join('|')})(?: \\d+)?$`).test(norm(text)))
            why = 'only a generic word';
        if (!why)
            continue;
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'alt-says-nothing',
            selector: path(el),
            message: `alt="${text.slice(0, 60)}" is ${why}`,
            expected: 'say what the image shows or means in this place (alt of a few words), or alt="" when it is only decoration',
            note: 'a screen reader reads the alt in place of the image; a filename or "image" tells the listener nothing (D-178)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * page-head (D-177, site profile): the page's head names it for a search result and a shared link. `meta[name=description]` is there
 * and 1 to 160 characters; `link[rel=canonical]` is there, on the page's origin, with no `.html` and no `index` in its path;
 * `og:url` is there, absolute (http or https) and equals the canonical; `og:image` is there, absolute, not an SVG (no scraper draws
 * one), and, read by loading it (no CORS needed for width and height; from the page's origin or one in `measureOrigins`, the origins the audit lets through: it never fetches another), at least 1200 px wide at a ratio of 1.91:1 (1200 x 630,
 * or 2400 x 1260 for a 2x card). One finding per missing or wrong tag, named in the finding. Not read: that a description is unique
 * across pages (needs a run over many pages). Async: it loads the image. Run in the page only, a frame has no head to hold.
 */
export async function pageHead(measureOrigins = []) {
    const out = [];
    const rect = { x: 0, y: 0, width: 0, height: 0 };
    const add = (selector, message, expected, note) => out.push({ rule: 'page-head', selector, message, expected, note, rect, error: true });
    const meta = (attr, name) => document.head?.querySelector(`meta[${attr}="${name}"]`) ?? null;
    const origin = location.origin;
    // document.baseURI, not location.href: a <base href> moves where a relative address points.
    const resolve = (v) => {
        try {
            return new URL(v, document.baseURI || location.href);
        }
        catch {
            return null;
        }
    };
    const absolute = (v) => /^https?:\/\//i.test(v);
    const desc = (meta('name', 'description')?.getAttribute('content') ?? '').trim();
    if (!desc)
        add('head > meta[name=description]', 'the page has no meta description', 'a meta description of 1 to 160 characters', 'a search result shows it under the title (D-177, site profile)');
    else if (desc.length > 160)
        add('head > meta[name=description]', `the meta description is ${desc.length} characters`, 'at most 160 characters', 'a search result cuts it off (D-177, site profile)');
    const canonRaw = (document.head?.querySelector('link[rel="canonical"]') ?? null)
        ?.getAttribute('href')
        ?.trim();
    const canon = canonRaw ? resolve(canonRaw) : null;
    const canonSel = 'head > link[rel=canonical]';
    if (!canonRaw)
        add(canonSel, 'the page has no canonical link', 'a link rel=canonical to the page on its own origin', 'one address for the page, for a search engine and a shared link (D-177, site profile)');
    else if (!canon || canon.origin !== origin)
        add(canonSel, `the canonical ${canonRaw} is not on the page's origin (${origin})`, 'a canonical on the same origin as the page', 'a canonical on another origin hands the page to that site (D-177, site profile)');
    else if (/\.html?$/i.test(canon.pathname) || /(^|\/)index(\.|\/|$)/i.test(canon.pathname))
        add(canonSel, `the canonical path ${canon.pathname} has .html or index in it`, 'a path without .html or index: / or /name', 'the address people share is the clean one (D-177, site profile)');
    const ogUrlRaw = (meta('property', 'og:url')?.getAttribute('content') ?? '').trim();
    if (!ogUrlRaw)
        add('head > meta[property="og:url"]', 'the page has no og:url', 'og:url equal to the canonical', 'a shared link names the page by it (D-177, site profile)');
    else if (!absolute(ogUrlRaw))
        add('head > meta[property="og:url"]', `og:url ${ogUrlRaw} must be an absolute URL`, 'og:url as a full http(s) address, equal to the canonical', 'Facebook, LinkedIn and Slack do not resolve a relative one (D-177, site profile)');
    else if (canon && resolve(ogUrlRaw)?.href !== canon.href)
        add('head > meta[property="og:url"]', `og:url ${ogUrlRaw} is not the canonical ${canon.href}`, 'og:url equal to the canonical', 'two addresses for one page split its shares (D-177, site profile)');
    const imgSel = 'head > meta[property="og:image"]';
    const imgRaw = (meta('property', 'og:image')?.getAttribute('content') ?? '').trim();
    const img = imgRaw ? resolve(imgRaw) : null;
    const shown = imgRaw.length > 80 ? `${imgRaw.slice(0, 77)}...` : imgRaw;
    if (!imgRaw)
        add(imgSel, 'the page has no og:image', 'og:image of at least 1200 px wide, ratio 1.91:1', 'a shared link shows it as the card picture (D-177, site profile)');
    else if (!absolute(imgRaw) && !/^data:image\//i.test(imgRaw))
        add(imgSel, `og:image ${shown} must be an absolute URL`, 'og:image as a full http(s) address', 'Facebook, LinkedIn and Slack do not resolve a relative one, so the card has no picture (D-177, site profile)');
    else if (/^data:image\/svg\+xml/i.test(imgRaw) || (img && /\.svg$/i.test(img.pathname)))
        add(imgSel, `og:image ${shown} is an SVG`, 'a png or jpeg (webp where supported)', 'no major scraper draws an SVG card image (D-177, site profile)');
    else if (img &&
        /^https?:$/.test(img.protocol) &&
        [location.origin, ...measureOrigins].includes(img.origin)) {
        const size = await new Promise((done) => {
            const el = new Image();
            const timer = setTimeout(() => done(null), 8000);
            el.onload = () => {
                clearTimeout(timer);
                done({ w: el.naturalWidth, h: el.naturalHeight });
            };
            el.onerror = () => {
                clearTimeout(timer);
                done(null);
            };
            el.src = img.href;
        });
        if (size === null)
            add(imgSel, `og:image ${shown} did not load`, 'an image of at least 1200 px wide, ratio 1.91:1', 'a shared link shows no picture (D-177, site profile)');
        else if (size.w < 1200 || size.h === 0 || Math.abs(size.w / size.h - 1.905) > 0.02)
            add(imgSel, `og:image ${shown} is ${size.w} x ${size.h} px`, 'at least 1200 px wide, ratio 1.91:1 (1200 x 630, or 2400 x 1260)', 'a shared link crops or shrinks any other size (D-177, site profile)');
    }
    return out;
}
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
export function assetFormat(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const out = [];
    const none = { x: 0, y: 0, width: 0, height: 0 };
    const faces = new Set();
    for (const face of document.fonts) {
        if (out.length >= 20)
            break;
        if (face.status !== 'loaded')
            continue;
        if (face.display === 'swap' || face.display === 'optional')
            continue;
        // an icon font is block on purpose (Font Awesome, Material Symbols): a ligature name must not flash as text
        if (/icon|symbol|awesome|glyph/i.test(face.family))
            continue;
        const name = `${face.family.replace(/^["']|["']$/g, '')} ${face.weight} ${face.style}`;
        if (faces.has(name))
            continue;
        faces.add(name);
        out.push({
            rule: 'asset-format',
            selector: `@font-face "${name}"`,
            message: `font "${name}" is loaded with font-display "${face.display}": the words wait for it or swap late`,
            expected: 'font-display: swap (or optional) on every @font-face',
            note: 'a font with display auto or block holds the text back until the file arrives (D-180, site profile)',
            rect: none,
            error: true,
        });
    }
    const file = (src) => {
        if (src.startsWith('data:'))
            return { name: 'a data: image', ext: /^data:image\/([\w+.-]+)/i.exec(src)?.[1] ?? '' };
        try {
            const p = new URL(src, document.baseURI).pathname;
            return {
                name: decodeURIComponent(p.split('/').pop() || p),
                ext: /\.([a-z0-9]+)$/i.exec(p)?.[1] ?? '',
            };
        }
        catch {
            return { name: src.slice(0, 60), ext: '' };
        }
    };
    const OLD = /^(png|jpe?g|jfif|pjpeg|pjp|gif|bmp|apng|tiff?|ico|x-icon)$/i;
    const MODERN = /^(svg|svg\+xml|webp|avif)$/i;
    const seen = new Set();
    for (const img of root.querySelectorAll('img')) {
        if (out.length >= 20)
            break;
        const src = img.currentSrc;
        if (!src || !img.complete || !img.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = img.getBoundingClientRect();
        if (r.width < 1 || r.height < 1)
            continue;
        const { name, ext: pathExt } = file(src);
        // the served type wins over the path: an image CDN sends webp or avif for /hero.jpg?fm=webp. Chromium exposes it on the
        // resource timing entry (empty or absent for a data: URL, or when the server hides it); then a CDN format hint in the URL
        // says the file is negotiated and is left out; then the extension.
        const served = performance.getEntriesByName(src)[0]?.contentType;
        const servedExt = /^image\/([\w+.-]+)/i.exec(served ?? '')?.[1] ?? '';
        const negotiated = !servedExt &&
            !src.startsWith('data:') &&
            /[?&/;,](fm|f|format|auto)=(?!jpe?g|png|gif)|[?&]auto=[^&]*format/i.test(src);
        if (negotiated)
            continue;
        const ext = servedExt || pathExt;
        const modern = MODERN.test(ext);
        const rect = { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) };
        if (OLD.test(ext)) {
            const key = `format ${src}`;
            if (seen.has(key))
                continue;
            seen.add(key);
            out.push({
                rule: 'asset-format',
                selector: path(img),
                message: `image ${name} is a ${ext.toLowerCase().replace('x-icon', 'ico')} file (${img.naturalWidth}px wide, drawn ${r1(r.width)}px)`,
                expected: 'an svg, webp or avif file',
                note: 'a png or a jpeg is several times the weight of the same picture as webp or avif (D-180, site profile)',
                rect,
                error: true,
            });
            continue;
        }
        // the size check is for a raster file: an svg has no pixels to waste
        if (modern && /^svg/i.test(ext))
            continue;
        // a type we cannot tell (no extension, no served type) may be an svg whose width says 2400: left out
        if (!OLD.test(ext) && !/^(webp|avif)$/i.test(ext))
            continue;
        // the width the picture is drawn at, not the box: object-fit cover draws it past the box and crops
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        const fit = getComputedStyle(img).objectFit;
        let scale = nw > 0 && nh > 0 ? r.width / nw : 1;
        if (nw > 0 && nh > 0) {
            if (fit === 'cover')
                scale = Math.max(r.width / nw, r.height / nh);
            else if (fit === 'contain')
                scale = Math.min(r.width / nw, r.height / nh);
            else if (fit === 'scale-down')
                scale = Math.min(r.width / nw, r.height / nh, 1);
            else if (fit === 'none')
                scale = 1;
        }
        const drawn = nw * scale;
        if (nw > 2 * drawn + 1) {
            const key = `size ${src}`;
            if (seen.has(key))
                continue;
            seen.add(key);
            out.push({
                rule: 'asset-format',
                selector: path(img),
                message: `image ${name} is ${nw}px wide and drawn ${r1(drawn)}px: more than the 2x a screen shows (${Math.ceil(2 * drawn)}px)`,
                expected: `a file at most ${Math.ceil(2 * drawn)}px wide for this size (2x), or a srcset`,
                note: 'pixels past the screen density are bytes the visitor pays for and never sees (D-180, site profile)',
                rect,
                error: true,
            });
        }
    }
    return out;
}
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
export function oneCta(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const channels = (c) => {
        const m = /^rgba?\(([^)]*)\)$/.exec(c.trim());
        if (!m)
            return null;
        const n = m[1]
            .split(/[\s,/]+/)
            .filter(Boolean)
            .map(parseFloat);
        return n.length >= 3 && n.every((v) => !Number.isNaN(v)) ? n : null;
    };
    // Equal colours serialise alike (both strings come from getComputedStyle), in rgb, oklch or color(srgb ...) alike; the channel
    // tolerance applies only when both parse as rgb.
    const same = (a, b) => {
        if (a === b)
            return true;
        const x = channels(a);
        const y = channels(b);
        return !!x && !!y && [0, 1, 2].every((i) => Math.abs(x[i] - y[i]) <= 2);
    };
    const ctas = [];
    for (const el of root.querySelectorAll('a[href], button, [role="button"], input[type="submit"], input[type="button"]')) {
        if (el.matches('a.sign-in, [role="tab"], [aria-pressed], [aria-current]'))
            continue;
        if (el.closest('.lang-switch'))
            continue;
        // a site's own cookie banner or an open dialog has its own primary action: not the page's call to action
        if (el.closest('dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]'))
            continue;
        if (el.closest('form') &&
            el.matches('button[type="submit"], button:not([type]), input[type="submit"]'))
            continue;
        if (el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const bg = getComputedStyle(el).backgroundColor;
        if (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')
            continue;
        const host = el.parentElement ?? el;
        const probe = document.createElement('span');
        probe.style.cssText = 'display:none;background-color:var(--primary)';
        host.appendChild(probe);
        const primary = getComputedStyle(probe).backgroundColor;
        probe.remove();
        if (!same(bg, primary))
            continue;
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? '')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/[\s→›»>❯.]+$/u, '');
        let dest = '';
        if (el.matches('a[href]')) {
            try {
                const u = new URL(el.href);
                dest = (u.origin + u.pathname).replace(/\/+$/, '');
            }
            catch {
                dest = el.getAttribute('href') ?? '';
            }
        }
        ctas.push({ el, key: `${name.toLowerCase()}\n${dest}`, name, dest });
    }
    const groups = new Map();
    for (const c of ctas) {
        const g = groups.get(c.key);
        if (g)
            g.count++;
        else
            groups.set(c.key, { name: c.name, dest: c.dest, count: 1 });
    }
    if (groups.size < 2)
        return [];
    const shown = [...groups.values()].map((g) => {
        let where = g.dest;
        try {
            if (g.dest)
                where = new URL(g.dest).pathname || '/';
        }
        catch {
            /* keep the raw destination */
        }
        return `"${g.name}" (${where || 'button'})${g.count > 1 ? ` x${g.count}` : ''}`;
    });
    const first = ctas[0].el;
    const r = first.getBoundingClientRect();
    return [
        {
            rule: 'one-cta',
            selector: path(first),
            message: `${groups.size} calls to action on the page: ${shown.join(', ')}: one call to action, the same words and destination wherever it appears`,
            expected: 'one primary-filled action, said the same way',
            note: 'one call to action per page, said the same way everywhere it appears: the same verb, the same words, the same destination (marketing.md section 9; D-203, site profile)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        },
    ];
}
/**
 * suite-row (D-201, site profile): the page's footer holds the suite row exactly as `suiteRow()` in src/suite.ts draws it: Forspring
 * first, then every product in the suite's order, each linked to its site in the page's language, the page's own product plain text
 * with aria-current="page". This function imports nothing: ui-audit passes the list in (`FORSPRING`, `SUITE`, and `current`, the
 * page's own product when it is one of SUITE's), so the check and the generator are one list. The page's language is the html
 * lang: 'en' when it starts with "en", else da. The footer is the last `footer` or `[role=contentinfo]` outside article, section and
 * main. Left out: the row's colour and size (the kit's .suite-row sets them), a second language row on a bilingual page.
 */
export function suiteRowCheck(expected) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const rectOf = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) };
    };
    const collapse = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
    const lang = document.documentElement.lang.toLowerCase().startsWith('en')
        ? 'en'
        : 'da';
    const lead = `${lang === 'en' ? 'Part of' : 'En del af'} ${expected.forspring.name}`;
    const names = expected.suite.map((p) => p.name);
    const footers = [...document.querySelectorAll('footer, [role="contentinfo"]')].filter((f) => !f.closest('article, section, main'));
    const footer = footers[footers.length - 1];
    const note = 'the suite row names every product, so a reader finds the others (brand/marketing.md section 10, D-201, site profile)';
    if (!footer)
        return [
            {
                rule: 'suite-row',
                selector: 'body',
                message: 'page has no footer, so no suite row',
                expected: `add a footer with suiteRow({ lang: '${lang}', current })`,
                note,
                rect: rectOf(document.body),
                error: true,
            },
        ];
    const row = [...footer.querySelectorAll('*')]
        .filter((el) => collapse(el.textContent).startsWith(lead))
        .pop();
    if (!row)
        return [
            {
                rule: 'suite-row',
                selector: path(footer),
                message: `footer has no suite row ("${lead}: ${names.join(' · ')}")`,
                expected: 'add suiteRow() from @forspring/ui/suite',
                note,
                rect: rectOf(footer),
                error: true,
            },
        ];
    const fail = (message) => [
        {
            rule: 'suite-row',
            selector: path(row),
            message,
            expected: `the row as suiteRow({ lang: '${lang}' }) draws it: ${names.join(', ')}, each linked to its ${lang} site, the page's own product plain text with aria-current="page"`,
            note,
            rect: rectOf(row),
            error: true,
        },
    ];
    // the row's items: the links and the aria-current spans, in document order, after the Forspring link
    const href0 = (el) => {
        const h = el.getAttribute('href');
        if (h === null)
            return null;
        try {
            return new URL(h, document.baseURI).href;
        }
        catch {
            return h;
        }
    };
    const forspringHref = new URL(expected.forspring.url).href;
    const isForspring = (el) => href0(el) === forspringHref && collapse(el.textContent) === expected.forspring.name;
    const all = [...row.querySelectorAll('a, [aria-current]')];
    if (all.length && !isForspring(all[0]) && all.some(isForspring))
        return fail(`${expected.forspring.name} is not first in the suite row`);
    const items = all.filter((el) => !isForspring(el));
    const got = items.map((el) => collapse(el.textContent));
    const same = got.length === names.length && got.every((n, i) => n === names[i]);
    if (!same)
        return fail(`suite row lists ${got.join(', ') || 'no products'}; the suite's order is ${names.join(', ')}`);
    for (const [i, p] of expected.suite.entries()) {
        const el = items[i];
        const own = p.key === expected.current;
        const href = el.getAttribute('href');
        if (own) {
            if (href !== null || el.getAttribute('aria-current') !== 'page')
                return fail(`${p.name} is the page's own product: plain text with aria-current="page", not a link`);
            continue;
        }
        if (href === null || el.getAttribute('aria-current') === 'page')
            return fail(`${p.name} has no link to ${p.url[lang]}`);
        let actual;
        try {
            actual = new URL(href, document.baseURI).href;
        }
        catch {
            actual = href;
        }
        const want = new URL(p.url[lang]).href;
        if (actual !== want) {
            const other = actual === new URL(p.url[lang === 'en' ? 'da' : 'en']).href;
            return fail(`${p.name} links to ${actual}${other ? ` on ${lang === 'en' ? 'an English' : 'a Danish'} page` : ''}; expected ${want}`);
        }
    }
    return [];
}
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
export function skipLink(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const visible = (el) => el.checkVisibility({ visibilityProperty: true });
    // An open modal dialog makes the rest of the page inert: Tab cycles inside it and the skip link behind it cannot take focus, so
    // its off-window position is not a finding. The same page without the dialog is read by its own run.
    if (root.querySelector('dialog:modal'))
        return [];
    const landmark = [
        ...root.querySelectorAll('header, nav, [role="banner"], [role="navigation"], .bar'),
    ].some((el) => !el.closest('main') && visible(el));
    if (!landmark)
        return [];
    const TABBABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])';
    const stops = [];
    let order = 0;
    for (const el of root.querySelectorAll(TABBABLE)) {
        order++;
        const attr = el.getAttribute('tabindex');
        const n = attr === null || attr.trim() === '' ? NaN : parseInt(attr, 10);
        if (n < 0)
            continue;
        // a bare [tabindex] or [contenteditable] is a stop only where it says so; the rest are natively focusable
        const native = el.matches('a[href], button, input:not([type="hidden"]), select, textarea, summary');
        if (!native && !(n >= 0) && !el.matches('[contenteditable]:not([contenteditable="false"])'))
            continue;
        if (el.matches(':disabled') || el.closest('[inert]'))
            continue;
        if (!visible(el))
            continue;
        stops.push({ el, index: n > 0 ? n : 0, order });
    }
    stops.sort((a, b) => a.index > 0 && b.index > 0
        ? a.index - b.index || a.order - b.order
        : a.index > 0
            ? -1
            : b.index > 0
                ? 1
                : a.order - b.order);
    const first = stops[0]?.el;
    if (!first)
        return [];
    const name = (first.getAttribute('aria-label') || first.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40);
    const tag = first.tagName.toLowerCase();
    const href = first.tagName === 'A' ? (first.getAttribute('href') ?? '') : '';
    const box = (r) => ({ x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) });
    const expected = 'a skip link as the first tab stop (page() draws one)';
    const note = 'a keyboard user tabs through the whole header before the page starts; a skip link as the first stop is the way past it (brand/README.md section 9, D-200)';
    if (!/^#.+/.test(href)) {
        return [
            {
                rule: 'skip-link',
                selector: path(first),
                message: `the first tab stop is <${tag}>${name ? ` "${name}"` : ''}, not a skip link: put <a class="skip" href="#main">Spring til indhold</a> first in body`,
                expected,
                note,
                rect: box(first.getBoundingClientRect()),
                error: true,
            },
        ];
    }
    const id = href.slice(1);
    let target = null;
    try {
        target = document.getElementById(decodeURIComponent(id));
    }
    catch {
        target = null;
    }
    if (!target) {
        return [
            {
                rule: 'skip-link',
                selector: path(first),
                message: `skip link "${name}" points at #${id}, which is not on the page`,
                expected: 'a skip link whose #id is an element on the page (the main landmark)',
                note,
                rect: box(first.getBoundingClientRect()),
                error: true,
            },
        ];
    }
    // focus it for the reading, then give focus back
    // The kit's .skip:focus sits at the top of the document, so read it with the page at the top (a #fragment URL or scroll
    // restoration would otherwise put it above the window); a real Tab would scroll it into view. Scroll is restored after.
    const before = document.activeElement;
    const { scrollX, scrollY } = window;
    window.scrollTo(0, 0);
    first.focus({ focusVisible: true, preventScroll: true });
    const r = first.getBoundingClientRect();
    if (before && before !== document.body && before !== first)
        before.focus({ preventScroll: true });
    else
        first.blur();
    window.scrollTo(scrollX, scrollY);
    const off = r.right <= 0 || r.left >= window.innerWidth || r.bottom <= 0 || r.top >= window.innerHeight;
    const small = r.width < 24 || r.height < 24;
    if (!off && !small)
        return [];
    const where = r.right <= 0 || r.left >= window.innerWidth ? `x ${Math.round(r.x)}` : `y ${Math.round(r.y)}`;
    return [
        {
            rule: 'skip-link',
            selector: path(first),
            message: off
                ? `skip link "${name}" stays off the window when focused (${where}): show it on :focus`
                : `skip link "${name}" is only ${Math.round(r.width)} x ${Math.round(r.height)} px when focused (24 px at least): show it at full size on :focus`,
            expected: 'a skip link that is inside the window and at least 24 px wide and tall on :focus',
            note: 'a skip link nobody can see is a trap for the keyboard user who tabs onto it (D-169 leaves this case to this rule, D-200)',
            rect: box(r),
            error: true,
        },
    ];
}
/**
 * signin-link (D-202, only with --signin-url): the product's sign-in is linked from the header and from the footer. A link
 * matches when it resolves to the same origin and the same path (a trailing slash, the query and the hash ignored). The header
 * is the first `header`, `[role=banner]` or kit `.bar` outside main, article, section and aside; the footer the last `footer`
 * or `[role=contentinfo]` outside them. A link counts when it is in the DOM and not inside `[hidden]`, `[aria-hidden=true]` or
 * `[inert]`; it need not be visible at this width (a phone menu folds the header's links away). Compares hrefs only, fetches
 * nothing. Always an error.
 */
export function signInLinks(arg) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const expected = new URL(arg.href, location.href);
    const trim = (p) => (p.length > 1 ? p.replace(/\/+$/, '') : p) || '/';
    const wantPath = trim(expected.pathname);
    const matches = (a) => {
        const h = a.getAttribute('href');
        if (h === null)
            return false;
        let u;
        try {
            u = new URL(h, location.href);
        }
        catch {
            return false;
        }
        return u.origin === expected.origin && trim(u.pathname) === wantPath;
    };
    const outside = (el) => !el.closest('main, article, section, aside, dialog, [role="dialog"]');
    const hiddenAway = (el) => !!el.closest('[hidden], [aria-hidden="true"], [inert]');
    const header = [...document.querySelectorAll('header, [role="banner"], .bar')].find(outside) ?? null;
    const footers = [...document.querySelectorAll('footer, [role="contentinfo"]')].filter(outside);
    const footer = footers[footers.length - 1] ?? null;
    const out = [];
    const check = (el, name) => {
        const expectedText = `a link to ${arg.href} in the header and in the footer (signInButton() from @forspring/ui/suite draws the header's)`;
        if (!el) {
            out.push({
                rule: 'signin-link',
                selector: 'body',
                message: `page has no ${name}, so no sign-in link in it`,
                expected: expectedText,
                note: "the product's own sign-in is linked from the header and the footer (D-202)",
                rect: { x: 0, y: 0, width: 0, height: 0 },
                error: true,
            });
            return;
        }
        const found = [...el.querySelectorAll('a[href]')].some((a) => matches(a) && !hiddenAway(a));
        if (found)
            return;
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'signin-link',
            selector: path(el),
            message: `${name} has no link to the sign-in (${arg.href}): link "Log ind" / "Sign in" in the header and the footer`,
            expected: expectedText,
            note: "the product's own sign-in is linked from the header and the footer (D-202)",
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    };
    check(header, 'header');
    check(footer, 'footer');
    return out;
}
/**
 * heading-colour (D-207, site profile, review): every visible h1 to h6 and [role=heading] has the colour of `--foreground` resolved on
 * that element (a hidden probe child with `color: var(--foreground)`), within 2 per channel. Otherwise a finding naming the role the colour
 * matches (muted-foreground, body-foreground, accent-foreground, card-foreground) or "no role". Left out: a heading inside a, summary or
 * button (it takes the control's colour); a heading in --primary (accent-heading reports that, D-172); a kit's own heading ([data-kit]
 * outside a [data-forspring-ui] island, D-112). A heading on a dark surface is checked when the surface sets data-theme (the probe resolves the dark foreground there); a white heading on a photo or brand colour is a finding.
 * One finding per distinct selector path, always advisory.
 */
export function headingColour(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const ROLES = [
        ['muted-foreground', '--muted-foreground'],
        ['body-foreground', '--body-foreground'],
        ['accent-foreground', '--accent-foreground'],
        ['card-foreground', '--card-foreground'],
    ];
    // the colour as the browser paints it (rgb), however it was written (oklch, color(), hex): a 1px canvas takes any CSS colour
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const paint = (c) => {
        if (!ctx)
            return null;
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#000';
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3]];
    };
    const same = (a, b) => {
        const x = paint(a);
        const y = paint(b);
        if (!x || !y)
            return a === b;
        return x.every((v, i) => Math.abs(v - y[i]) <= 2);
    };
    // a token the page does not define would make the declaration invalid and the probe inherit the heading's own colour:
    // a sentinel fallback tells "absent" (null) from "the same colour"
    const SENTINEL = 'rgb(1, 2, 3)';
    const probe = (el, token) => {
        const s = document.createElement('span');
        s.hidden = true;
        s.style.color = `var(${token}, ${SENTINEL})`;
        el.appendChild(s);
        // a hidden element still resolves its colour
        const c = getComputedStyle(s).color;
        s.remove();
        return c === SENTINEL ? null : c;
    };
    const sameAs = (own, token) => {
        const c = probe(h0, token);
        return c !== null && same(own, c);
    };
    let h0 = document.documentElement;
    const seen = new Set();
    const out = [];
    for (const h of root.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')) {
        if (out.length >= 20)
            break;
        if (!h.checkVisibility({ visibilityProperty: true }))
            continue;
        if (h.closest('a, summary, button'))
            continue;
        if (h.closest('details:not([open]), [hidden]'))
            continue;
        if (h.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        const r = h.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0)
            continue;
        if (!getComputedStyle(h).getPropertyValue('--foreground').trim())
            continue;
        const cs = getComputedStyle(h);
        const own = cs.color;
        // transparent text is gradient-text's finding (D-163): one fault, one finding
        const ownRgba = paint(own);
        if (ownRgba && ownRgba[3] === 0)
            continue;
        if (paint(cs.getPropertyValue('-webkit-text-fill-color') || 'black')?.[3] === 0)
            continue;
        h0 = h;
        if (sameAs(own, '--foreground'))
            continue;
        if (sameAs(own, '--primary'))
            continue;
        const sel = path(h);
        if (seen.has(sel))
            continue;
        seen.add(sel);
        let role = '';
        for (const [name, token] of ROLES) {
            if (sameAs(own, token)) {
                role = name;
                break;
            }
        }
        const text = (h.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
        out.push({
            rule: 'heading-colour',
            selector: sel,
            message: `<${h.tagName.toLowerCase()}> "${text}" is ${role || `${own} (no role)`}; a heading is --foreground (brand/README.md: hierarchy by size and weight, not colour)`,
            expected: 'color: var(--foreground) (inherit it: the kit sets no heading colour)',
            note: 'colour is not hierarchy; a grey or tinted heading reads as secondary text (D-207)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            advisory: true,
        });
    }
    return out;
}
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
export function marketingMotion(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const own = (el) => {
        let seg = el.tagName.toLowerCase();
        if (el.id)
            return `${seg}#${el.id}`;
        const classes = [...el.classList].slice(0, 2);
        if (classes.length)
            seg += '.' + classes.join('.');
        return seg;
    };
    const CHROME = 'button, a:not(:has(h1, h2, h3, h4, p, img)), [role="button"], [role="menu"], [role="menuitem"], [role="tooltip"], [role="status"], [role="switch"], [role="tab"], input, select, textarea, label, summary, nav, dialog, .toast, .spinner, .skeleton';
    const easesOut = (e) => {
        const s = e.trim().toLowerCase();
        if (s === 'ease-out')
            return true;
        const m = /^cubic-bezier\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/.exec(s);
        if (!m)
            return false;
        const [x1, y1, x2, y2] = [m[1], m[2], m[3], m[4]].map((v) => parseFloat(v));
        // an ease-out starts no slower than linear and lands flat; ease-in, ease-in-out, linear and `ease` fail
        return y1 >= x1 && x2 < 1 && y2 >= 0.95;
    };
    // a curve with y outside [0, 1] overshoots: bounce-easing's (D-163), not reported here
    const overshoots = (e) => {
        const m = /^cubic-bezier\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/.exec(e.trim().toLowerCase());
        if (!m)
            return false;
        return [m[2], m[4]].some((v) => {
            const n = parseFloat(v);
            return n < 0 || n > 1;
        });
    };
    const out = [];
    const seen = new Set();
    const top = (el) => el.getBoundingClientRect().top + window.scrollY;
    const add = (el, kind, f) => {
        const key = `${path(el)}|${kind}`;
        if (seen.has(key))
            return;
        seen.add(key);
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'marketing-motion',
            selector: path(el),
            rect: { x: r1(r.x), y: r1(r.y + window.scrollY), width: r1(r.width), height: r1(r.height) },
            ...f,
        });
    };
    const recs = [];
    for (const a of document.getAnimations()) {
        const effect = a.effect;
        const el = effect?.target;
        if (!effect || !el)
            continue;
        const t = effect.getTiming();
        recs.push({
            el,
            name: a.animationName ?? '',
            duration: typeof t.duration === 'number' ? t.duration : 0,
            iterations: t.iterations ?? 1,
            easings: effect
                .getKeyframes()
                .slice(0, -1)
                .map((k) => String(k.easing)),
        });
    }
    // animations recorded as they started (audit.ts's init script), deduped by target and name
    const started = window.__fsAnimations ?? [];
    for (const r of started)
        if (!recs.some((x) => x.el === r.el && x.name === r.name))
            recs.push(r);
    for (const { el, name, duration, iterations, easings: all } of recs) {
        if (!root.contains(el) || !el.isConnected)
            continue;
        if (name.startsWith('forspring-') || el.closest(CHROME))
            continue;
        if (duration > 0) {
            if (duration < 400 || duration > 1200)
                add(el, 'duration', {
                    message: `${own(el)} animates ${Math.round(duration)} ms; marketing motion is 400 to 1200 ms (brand/marketing.md)`,
                    expected: 'a duration of 400 to 1200 ms',
                    note: 'marketing motion is slow enough to read and short enough not to wait for (D-209)',
                    error: true,
                });
            const easings = all.filter((e) => !/^steps\(|^step-(start|end)$/.test(e) && !overshoots(e));
            const bad = easings.find((e) => !easesOut(e));
            if (bad !== undefined)
                add(el, 'easing', {
                    message: `${own(el)} eases ${bad}; marketing motion eases out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)`,
                    expected: 'ease-out: var(--motion-ease-out) or cubic-bezier(0.22, 1, 0.36, 1)',
                    note: 'things arrive fast and settle; linear and ease-in start slow and stop hard (D-209)',
                    error: true,
                });
        }
        if (iterations === Infinity && top(el) > 2 * window.innerHeight)
            add(el, 'loop', {
                message: `${own(el)} loops forever ${Math.round(top(el))} px down the page (more than one screen below the fold); stop a loop that is off screen or run it once`,
                expected: 'a loop that is on screen, or one that runs once',
                note: 'an off-screen loop spends the battery for nobody (D-209; review: scroll-triggered starts are not measured)',
                advisory: true,
            });
    }
    return out;
}
/**
 * canvas-motion (D-210, site profile with --marketing): a marketing page's canvas is decoration, drawn once. Three findings, each one per
 * canvas: (a) a getContext('webgl' | 'webgl2' | 'webgpu') call (brand/README.md section 10: no 3D); (b) a canvas width or height write
 * inside the idle window, which audit.ts opens and closes with `window.__fsMotion.base` and `.end` (a redraw at its size with no resize:
 * set the size on resize only); (c) no `aria-hidden="true"` on the canvas or an ancestor (a canvas with no layout box is left out).
 * The context ids and the writes are recorded by audit.ts's init script (it wraps HTMLCanvasElement.prototype.getContext and the
 * width/height setters before the page's own scripts run). With no record the measure still reads (c).
 */
export function canvasMotion(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const own = (el) => {
        let seg = el.tagName.toLowerCase();
        if (el.id)
            return `${seg}#${el.id}`;
        const classes = [...el.classList].slice(0, 2);
        if (classes.length)
            seg += '.' + classes.join('.');
        return seg;
    };
    const rec = window.__fsMotion;
    const out = [];
    const add = (el, f) => {
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'canvas-motion',
            selector: path(el),
            rect: { x: r1(r.x), y: r1(r.y + window.scrollY), width: r1(r.width), height: r1(r.height) },
            ...f,
        });
    };
    if (rec) {
        const asked = new Map();
        for (const c of rec.ctx)
            if (/^(webgl2?|experimental-webgl|webgpu)$/.test(c.id) && !asked.has(c.el))
                asked.set(c.el, c.id);
        for (const [el, id] of asked) {
            if (!root.contains(el))
                continue;
            add(el, {
                message: `${own(el)} asks for a ${id} context; marketing pages draw no 3D (brand/README.md section 10)`,
                expected: 'a 2d canvas, or none',
                note: 'a WebGL canvas costs the battery and is a heavy decoration (D-210)',
                error: true,
            });
        }
        if (rec.base !== undefined) {
            const counts = new Map();
            for (const w of rec.writes) {
                if (w.t < rec.base || (rec.end !== undefined && w.t > rec.end))
                    continue;
                counts.set(w.el, (counts.get(w.el) ?? 0) + 1);
            }
            const secs = Math.round(((rec.end ?? rec.base) - rec.base) / 1000) || 3;
            for (const [el, n] of counts) {
                if (!root.contains(el))
                    continue;
                add(el, {
                    message: `${own(el)} is redrawn at its size ${n} times in ${secs} s with no resize; set its size on resize only (brand README section 10)`,
                    expected: 'no width or height write while the page is idle',
                    note: 'writing width or height clears the canvas and reallocates it; do it when the window resizes (D-210)',
                    error: true,
                });
            }
        }
    }
    for (const el of root.querySelectorAll('canvas')) {
        if (el.getClientRects().length === 0)
            continue;
        if (el.closest('[aria-hidden="true"]'))
            continue;
        add(el, {
            message: `${own(el)} is not hidden from screen readers; a decorative canvas takes aria-hidden="true"`,
            expected: 'aria-hidden="true" on the canvas or an ancestor',
            note: 'a canvas has no text for a screen reader to read (D-210)',
            error: true,
        });
    }
    return out;
}
/**
 * reduced-motion (D-211, site profile with --marketing): with `prefers-reduced-motion: reduce` emulated (audit.ts does that, waits
 * 100 ms, and restores it after), an animation that is not chrome and still `running` is a finding (D-27: durations are 0 and
 * animations off). Left out: transitions, zero-duration animations, animations whose every keyframe easing is `steps()` (a timer
 * such as the org-picker's `forspring-arm`), and chrome by the same two tests as marketing-motion (the name starts `forspring-`,
 * or the target sits inside a control, nav, dialog, toast, spinner or skeleton; keep the CHROME list equal to marketingMotion's,
 * a test holds them). One finding per target and animation name.
 */
export function reducedMotion(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const own = (el) => {
        let seg = el.tagName.toLowerCase();
        if (el.id)
            return `${seg}#${el.id}`;
        const classes = [...el.classList].slice(0, 2);
        if (classes.length)
            seg += '.' + classes.join('.');
        return seg;
    };
    const CHROME = 'button, a:not(:has(h1, h2, h3, h4, p, img)), [role="button"], [role="menu"], [role="menuitem"], [role="tooltip"], [role="status"], [role="switch"], [role="tab"], input, select, textarea, label, summary, nav, dialog, .toast, .spinner, .skeleton';
    const out = [];
    const seen = new Set();
    for (const a of document.getAnimations()) {
        if ('transitionProperty' in a)
            continue;
        const effect = a.effect;
        const el = effect?.target;
        if (!effect || !el || !root.contains(el) || !el.isConnected)
            continue;
        if (a.playState !== 'running')
            continue;
        const name = a.animationName ?? '';
        if (name.startsWith('forspring-') || el.closest(CHROME))
            continue;
        const t = effect.getTiming();
        if (typeof t.duration === 'number' && t.duration === 0)
            continue;
        const easings = effect
            .getKeyframes()
            .slice(0, -1)
            .map((k) => String(k.easing));
        if (easings.length > 0 && easings.every((e) => /^steps\(|^step-(start|end)$/.test(e)))
            continue;
        const key = `${path(el)}|${name}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        const r = el.getBoundingClientRect();
        out.push({
            rule: 'reduced-motion',
            selector: path(el),
            rect: { x: r1(r.x), y: r1(r.y + window.scrollY), width: r1(r.width), height: r1(r.height) },
            message: `${own(el)} animates under prefers-reduced-motion: reduce; stop it or make it instant there (D-27)`,
            expected: 'no running animation under prefers-reduced-motion: reduce',
            note: 'a person who asked for less motion gets none: wrap the animation in @media (prefers-reduced-motion: no-preference) or set it to none under reduce (D-211)',
            error: true,
        });
    }
    return out;
}
/**
 * marketing-type (D-218, --marketing only): the marketing roles' face, weight and colour. Every visible `.eyebrow` / `[data-eyebrow]`
 * is the mono face (--font-mono) and --muted-foreground (within 2 per channel for rgb values, equal strings otherwise); its size and
 * case belong to face-by-role (D-160). An h1, h2 or h3 SET ON THE MARKETING LADDER (h1 at --text-marketing-h1-min or more, h2 from
 * --text-marketing-h2-min to --text-marketing-h2, h3 at --text-marketing-h3 or more, each within 0.5 px) is the display face at weight
 * 900, 800 and 700 or more; a heading on the content ladder (the kit's own h1 to h6) is left to face-by-role. Left out: `[data-specimen]`,
 * and headings in a [data-kit] outside a [data-forspring-ui] island (D-112). If the tokens are not loaded (empty --font-display) the
 * measure gives one finding, "tokens not loaded", since every check would otherwise pass. One finding per element, listing every miss.
 */
export function marketingType(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const path = (el) => {
        const parts = [];
        for (let n = el; n && n !== document.documentElement && parts.length < 3; n = n.parentElement) {
            let seg = n.tagName.toLowerCase();
            if (n.id) {
                parts.unshift(`${seg}#${n.id}`);
                break;
            }
            const classes = [...n.classList].slice(0, 2);
            if (classes.length)
                seg += '.' + classes.join('.');
            parts.unshift(seg);
        }
        return parts.join(' > ');
    };
    const rectOf = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) };
    };
    const first = (family) => (family.split(',')[0] ?? '')
        .trim()
        .replace(/^["']|["']$/g, '')
        .toLowerCase();
    const firstRaw = (family) => (family.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, '');
    const sameColour = (a, b) => {
        const rgb = /^rgba?\(/;
        if (!rgb.test(a) || !rgb.test(b))
            return a === b;
        const ca = a
            .match(/-?\d*\.?\d+/g)
            ?.slice(0, 3)
            .map(Number);
        const cb = b
            .match(/-?\d*\.?\d+/g)
            ?.slice(0, 3)
            .map(Number);
        if (!ca || !cb || ca.length < 3 || cb.length < 3)
            return a === b;
        return ca.every((v, i) => Math.abs(v - cb[i]) <= 2);
    };
    const probe = (el, style) => {
        const s = document.createElement('span');
        s.setAttribute('style', style);
        el.appendChild(s);
        const cs = getComputedStyle(s);
        const copy = {
            fontFamily: cs.fontFamily,
            fontSize: cs.fontSize,
            color: cs.color,
        };
        el.removeChild(s);
        return copy;
    };
    const out = [];
    if (getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() === '') {
        return [
            {
                rule: 'marketing-type',
                selector: 'html',
                message: 'tokens not loaded: --font-display is empty, so the marketing type cannot be measured',
                expected: 'load tokens.css (and fonts.css) before the page is audited',
                note: "the marketing roles' face, weight and colour are tokens (brand/marketing.md; D-218, --marketing)",
                rect: rectOf(document.documentElement),
                error: true,
            },
        ];
    }
    const HEADING_WEIGHT = { H1: 900, H2: 800, H3: 700 };
    const tok = (el, name) => parseFloat(probe(el, `font-size: var(${name})`).fontSize);
    for (const el of root.querySelectorAll('.eyebrow, [data-eyebrow], h1, h2, h3')) {
        if (el.closest('[data-specimen]'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const isEyebrow = el.matches('.eyebrow, [data-eyebrow]');
        const isHeading = !isEyebrow && /^H[1-3]$/.test(el.tagName);
        if (isHeading && el.closest('[data-kit],[data-forspring-ui]')?.hasAttribute('data-kit'))
            continue;
        const cs = getComputedStyle(el);
        const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
        const face = firstRaw(cs.fontFamily);
        let message = '';
        let expected = '';
        if (isEyebrow) {
            const p = probe(el, 'font-family: var(--font-mono); color: var(--muted-foreground)');
            const misses = [];
            if (first(cs.fontFamily) !== first(p.fontFamily))
                misses.push(face);
            if (!sameColour(cs.color, p.color))
                misses.push(`colour ${cs.color}`);
            if (misses.length === 0)
                continue;
            message = `.eyebrow "${text.slice(0, 40)}" is ${misses.join(', ')}; the eyebrow is ${firstRaw(p.fontFamily)} in muted-foreground`;
            expected = `${firstRaw(p.fontFamily)}, muted-foreground`;
        }
        else if (isHeading) {
            const size = parseFloat(cs.fontSize);
            const tag = el.tagName;
            const onLadder = tag === 'H1'
                ? size >= tok(el, '--text-marketing-h1-min') - 0.5
                : tag === 'H2'
                    ? size >= tok(el, '--text-marketing-h2-min') - 0.5 &&
                        size <= tok(el, '--text-marketing-h2') + 0.5
                    : size >= tok(el, '--text-marketing-h3') - 0.5;
            if (!onLadder)
                continue;
            const p = probe(el, 'font-family: var(--font-display)');
            const need = HEADING_WEIGHT[tag];
            const weight = parseInt(cs.fontWeight, 10);
            const display = firstRaw(p.fontFamily);
            if (first(cs.fontFamily) === first(p.fontFamily) && weight >= need)
                continue;
            const t = tag.toLowerCase();
            message = `<${t}> "${text.slice(0, 40)}" is ${face} ${weight}; a marketing ${t} is the display face, ${display} ${need} (brand/marketing.md)`;
            expected = `${display} ${need}`;
        }
        else
            continue;
        out.push({
            rule: 'marketing-type',
            selector: path(el),
            message,
            expected,
            note: "the marketing roles' face, weight and colour are tokens (brand/marketing.md; D-218, --marketing)",
            rect: rectOf(el),
            error: true,
        });
    }
    return out;
}
/**
 * section-rhythm (D-167, site profile; brand README "section rhythm", marketing.md): each `section` that is a direct child of `main`
 * (the body when the page has no main) takes --space-16 (64 px) of padding above and below at a wide window, --space-10 (40 px) at
 * 560 px and under, and --space-6 (24 px) at each side on a phone. The values are read from the page's own tokens (a probe element
 * painted with var(--space-16) and so on); a page that loads no tokens is held to the same numbers (the fallbacks in the probe, which
 * test/basics-measures.test.ts holds to tokens/geometry.json). Tolerance 1 px. Left out: the first section (the hero keeps its own
 * spacing), a section with `data-section-tight`, a band with no background of its own under 160 px tall, and a hidden section. On a
 * phone a section with no side padding of its own is read through its only child (a wrapper that carries the 24 px).
 */
export function sectionRhythm(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const probe = document.createElement('div');
    probe.style.cssText =
        'position:absolute;visibility:hidden;pointer-events:none;box-sizing:content-box;width:0;height:0;border:0;' +
            'padding-top:var(--space-16,64px);padding-right:var(--space-6,24px);padding-bottom:var(--space-10,40px);padding-left:0';
    document.documentElement.appendChild(probe);
    const pcs = getComputedStyle(probe);
    const wide = parseFloat(pcs.paddingTop);
    const side = parseFloat(pcs.paddingRight);
    const phone = parseFloat(pcs.paddingBottom);
    probe.remove();
    const onPhone = window.innerWidth <= 560;
    const want = onPhone ? phone : wide;
    const container = root.querySelector('main') ?? document.body;
    const label = (el) => {
        const aria = el.getAttribute('aria-label');
        if (aria)
            return aria.trim();
        const h = el.querySelector('h1, h2, h3, h4');
        const t = (h?.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (t)
            return t.length > 40 ? t.slice(0, 39) + '…' : t;
        return el.id ? `#${el.id}` : 'section';
    };
    const path = (el) => {
        const seg = el.tagName.toLowerCase();
        if (el.id)
            return `${seg}#${el.id}`;
        const classes = [...el.classList].slice(0, 2);
        const own = classes.length ? `${seg}.${classes.join('.')}` : seg;
        const p = el.parentElement;
        return p && p !== document.documentElement ? `${p.tagName.toLowerCase()} > ${own}` : own;
    };
    const px = (n) => `${Math.round(n * 10) / 10}px`;
    const out = [];
    const bands = [...container.children].filter((el) => el.tagName === 'SECTION' && el.checkVisibility({ visibilityProperty: true }));
    bands.forEach((el, i) => {
        if (i === 0 || out.length >= 20)
            return;
        if (el.hasAttribute('data-section-tight'))
            return;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const bg = cs.backgroundColor;
        const hasBg = cs.backgroundImage !== 'none' ||
            !(bg === 'transparent' || /(?:,|\/)\s*0(?:\.0+)?\s*\)$/.test(bg));
        if (!hasBg && r.height < 160)
            return;
        const top = parseFloat(cs.paddingTop);
        const bottom = parseFloat(cs.paddingBottom);
        let left = parseFloat(cs.paddingLeft);
        let right = parseFloat(cs.paddingRight);
        if (onPhone && el.children.length === 1 && (left < 1 || right < 1)) {
            const ccs = getComputedStyle(el.children[0]);
            left += parseFloat(ccs.paddingLeft) + parseFloat(ccs.marginLeft || '0');
            right += parseFloat(ccs.paddingRight) + parseFloat(ccs.marginRight || '0');
        }
        const rule = `sections take ${px(wide)} (--space-16), ${px(phone)} on a phone`;
        let message = '';
        let expected = '';
        if (Math.abs(top - want) > 1) {
            message = `section "${label(el)}" has ${px(top)} top padding; ${rule}`;
            expected = `${px(want)} top padding`;
        }
        else if (Math.abs(bottom - want) > 1) {
            message = `section "${label(el)}" has ${px(bottom)} bottom padding; ${rule}`;
            expected = `${px(want)} bottom padding`;
        }
        else if (onPhone && (Math.abs(left - side) > 1 || Math.abs(right - side) > 1)) {
            message = `section "${label(el)}" has ${px(left)} left and ${px(right)} right padding; sections take ${px(side)} (--space-6) at each side on a phone`;
            expected = `${px(side)} side padding`;
        }
        if (!message)
            return;
        out.push({
            rule: 'section-rhythm',
            selector: path(el),
            message,
            expected,
            note: 'marketing sections keep one rhythm: the same space above and below each, smaller on a phone (D-167, site profile)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    });
    return out;
}
/**
 * section-grounds (D-167, site profile; brand README "alternate the grounds"): going down the sections of `main`, two in a row on
 * the muted ground is a finding. A section's ground is its own computed background colour (over the page ground when it is
 * translucent); a section with none is on `background`. It is muted when it is within 4 per channel of the page's --muted (read
 * through a probe; a page without that token is not read). A section with a background image or gradient breaks the run and is not
 * judged. One finding for each pair, on the second section.
 */
export function sectionGrounds(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx)
        return [];
    const rgba = (css) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#000';
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const probe = document.createElement('div');
    probe.style.cssText =
        'position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;background-color:var(--muted,transparent)';
    document.documentElement.appendChild(probe);
    const mutedCss = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const muted = rgba(mutedCss);
    if (muted[3] < 0.99)
        return [];
    let page = [255, 255, 255, 1];
    for (const el of [document.body, document.documentElement]) {
        const c = rgba(getComputedStyle(el).backgroundColor);
        if (c[3] >= 0.99) {
            page = c;
            break;
        }
    }
    const container = root.querySelector('main') ?? document.body;
    const label = (el) => {
        const aria = el.getAttribute('aria-label');
        if (aria)
            return aria.trim();
        const t = (el.querySelector('h1, h2, h3, h4')?.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (t)
            return t.length > 40 ? t.slice(0, 39) + '…' : t;
        return el.id ? `#${el.id}` : 'section';
    };
    const path = (el) => {
        const seg = el.tagName.toLowerCase();
        if (el.id)
            return `${seg}#${el.id}`;
        const classes = [...el.classList].slice(0, 2);
        const own = classes.length ? `${seg}.${classes.join('.')}` : seg;
        const p = el.parentElement;
        return p && p !== document.documentElement ? `${p.tagName.toLowerCase()} > ${own}` : own;
    };
    const sections = [...container.children].filter((el) => el.tagName === 'SECTION' && el.checkVisibility({ visibilityProperty: true }));
    // 'muted', 'other' (judged, not muted) or 'unknown' (an image or gradient: breaks the run)
    const kinds = sections.map((el) => {
        const cs = getComputedStyle(el);
        if (cs.backgroundImage !== 'none')
            return 'unknown';
        const c = rgba(cs.backgroundColor);
        if (c[3] === 0)
            return 'other';
        const a = c[3];
        const flat = [0, 1, 2].map((k) => Math.round(c[k] * a + page[k] * (1 - a)));
        return flat.every((v, k) => Math.abs(v - muted[k]) <= 4) ? 'muted' : 'other';
    });
    const out = [];
    for (let i = 1; i < sections.length && out.length < 20; i++) {
        if (kinds[i] !== 'muted' || kinds[i - 1] !== 'muted')
            continue;
        const r = sections[i].getBoundingClientRect();
        out.push({
            rule: 'section-grounds',
            selector: path(sections[i]),
            message: `sections "${label(sections[i - 1])}" and "${label(sections[i])}" are both on the muted ground; alternate background and muted`,
            expected: 'alternate the grounds: background, muted, background',
            note: 'two muted bands in a row read as one band with a gap; the alternation is what separates sections (D-167, site profile)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        });
    }
    return out;
}
/**
 * one-dark-surface (D-167, site profile; brand README "one dark surface"): on a light page (the page ground's relative luminance
 * above 0.5) more than one section of `main` whose ground luminance is under 0.25 is one finding that names the extra ones. The
 * first dark section is the allowed one. The page ground is the body's (or the root's) opaque background, else white; a section's
 * ground is its own background colour, composited over the page ground when translucent, and a section with none is the page
 * ground. A section with a background image or gradient is not judged.
 */
export function oneDarkSurface(root = document) {
    const r1 = (n) => Math.round(n * 10) / 10;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx)
        return [];
    const rgba = (css) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#000';
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const lum = (c) => {
        const [r, g, b] = c.map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let page = [255, 255, 255, 1];
    for (const el of [document.body, document.documentElement]) {
        const c = rgba(getComputedStyle(el).backgroundColor);
        if (c[3] >= 0.99) {
            page = c;
            break;
        }
    }
    if (lum(page) <= 0.5)
        return [];
    const container = root.querySelector('main') ?? document.body;
    const label = (el) => {
        const aria = el.getAttribute('aria-label');
        if (aria)
            return aria.trim();
        const t = (el.querySelector('h1, h2, h3, h4')?.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (t)
            return t.length > 40 ? t.slice(0, 39) + '…' : t;
        return el.id ? `#${el.id}` : 'section';
    };
    const path = (el) => {
        const seg = el.tagName.toLowerCase();
        if (el.id)
            return `${seg}#${el.id}`;
        const classes = [...el.classList].slice(0, 2);
        const own = classes.length ? `${seg}.${classes.join('.')}` : seg;
        const p = el.parentElement;
        return p && p !== document.documentElement ? `${p.tagName.toLowerCase()} > ${own}` : own;
    };
    const dark = [...container.children].filter((el) => {
        if (el.tagName !== 'SECTION' || !el.checkVisibility({ visibilityProperty: true }))
            return false;
        const cs = getComputedStyle(el);
        if (cs.backgroundImage !== 'none')
            return false;
        const c = rgba(cs.backgroundColor);
        if (c[3] === 0)
            return false;
        const flat = [0, 1, 2].map((k) => c[k] * c[3] + page[k] * (1 - c[3]));
        return lum(flat) < 0.25;
    });
    if (dark.length < 2)
        return [];
    const extra = dark.slice(1);
    const r = extra[0].getBoundingClientRect();
    return [
        {
            rule: 'one-dark-surface',
            selector: path(extra[0]),
            message: `${dark.length} sections are dark on a light page (the extra: ${extra
                .slice(0, 3)
                .map((e) => `"${label(e)}"`)
                .join(', ')}${extra.length > 3 ? ', ...' : ''}); at most one dark surface`,
            expected: 'one dark section on a light page: the rest take background or muted',
            note: 'one dark band is the page’s accent of weight; several turn the page into stripes (D-167, site profile)',
            rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            error: true,
        },
    ];
}
