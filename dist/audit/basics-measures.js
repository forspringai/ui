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
                seg += "." + classes.join(".");
            parts.unshift(seg);
        }
        return parts.join(" > ");
    };
    const out = [];
    for (const el of root.querySelectorAll("*")) {
        if (out.length >= 20)
            break;
        const isCheck = el.matches('input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"]');
        const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
        if (!isCheck && (el.children.length > 0 || text !== "" || el.matches("input, select, textarea, img, svg, canvas, video, iframe, hr")))
            continue;
        if (isCheck && el.matches('[role="switch"], .switch'))
            continue;
        if (!el.checkVisibility({ visibilityProperty: true }))
            continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1)
            continue;
        const cs = getComputedStyle(el);
        const sides = ["top", "right", "bottom", "left"].every((s) => parseFloat(cs.getPropertyValue(`border-${s}-width`)) >= 1 && cs.getPropertyValue(`border-${s}-style`) !== "none");
        const ring = /inset\s+0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+[1-9]|0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+[1-9][\d.]*px\s+inset/.test(cs.boxShadow.replace(/rgba?\([^)]*\)\s*/g, ""));
        const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 1;
        if (!isCheck && !((sides || ring || outline) && r.width >= 8 && r.width <= 32))
            continue;
        const aspect = r.height / r.width;
        if (aspect >= 0.8 && aspect <= 1.25)
            continue;
        out.push({
            rule: "check-shape",
            selector: path(el),
            message: `${isCheck ? "a checkbox" : "an empty bordered box"} ${r1(r.width)}x${r1(r.height)}px (aspect ${aspect.toFixed(2)})`,
            expected: "square: an aspect of 0.8 to 1.25 (align it to the first line, align-self: start, not stretched by its row)",
            note: "a box stretched to the text beside it reads as a broken field (D-108)",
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
                seg += "." + classes.join(".");
            parts.unshift(seg);
        }
        return parts.join(" > ");
    };
    const fill = (el) => (el ? getComputedStyle(el).backgroundColor : "");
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
            const filled = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== fill(up.parentElement);
            if ((ruled || filled) && (up.matches('header, [role="toolbar"], .toolbar') || up.querySelector(":scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > * > h1, :scope > * > h2, :scope > * > h3"))) {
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
            rule: "row-action-centre",
            selector: path(a),
            message: `${above}px above and ${below}px below it in ${path(band)}`,
            expected: `centred in its band (the two within 2px), each at least ${minGap}px (--space-2)`,
            note: "an action crowded or off centre in its header or toolbar band (D-108)",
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
            if ((t.textContent ?? "").trim() === "")
                continue;
            const parent = t.parentElement;
            if (parent && !parent.checkVisibility({ visibilityProperty: true }))
                continue;
            // words in a visually hidden box (a label read by a screen reader) are not drawn where their range says
            let hidden = false;
            for (let e = parent; e && e !== stop && !hidden; e = e.parentElement) {
                const b = e.getBoundingClientRect();
                const st = getComputedStyle(e);
                hidden = b.width <= 1.5 || b.height <= 1.5 || (st.position === "absolute" && (st.clip !== "auto" || st.clipPath !== "none"));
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
    for (const row of root.querySelectorAll("*")) {
        if (out.length >= 20)
            break;
        const cs = getComputedStyle(row);
        if (!/flex/.test(cs.display) || !cs.flexDirection.startsWith("row") || /baseline/.test(cs.alignItems))
            continue;
        if (!row.checkVisibility({ visibilityProperty: true }))
            continue;
        const items = [];
        for (const n of row.childNodes) {
            if (n.nodeType === 3) {
                const w = (n.textContent ?? "").trim() === "" ? null : words(n);
                if (w)
                    items.push({ label: `"${(n.textContent ?? "").trim().slice(0, 20)}"`, control: false, centre: w.rect.top + w.rect.height / 2, lines: w.lines, top: w.rect.top, bottom: w.rect.bottom });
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
            const isControl = el.matches(CONTROL) || (el.matches("form") && el.querySelector(CONTROL) !== null);
            // an item is a control, a link or a run of words; a container (a div, a nav, a paragraph) is a layout of its own
            if (!isControl && !el.matches("a, span, small, strong, em, b, i"))
                continue;
            const w = words(isControl && el.matches("form") ? el.querySelector(CONTROL) : el);
            if (!w)
                continue;
            items.push({ label: path(el).split(" > ").pop(), control: isControl, centre: w.rect.top + w.rect.height / 2, lines: w.lines, top: er.top, bottom: er.bottom });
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
            rule: "row-action-centre",
            selector: path(row),
            message: `the first lines of its items' words are ${r1(hi - lo)}px apart: ${items.map((i) => `${i.label} ${r1(i.centre - rr.top)}px`).join(", ")} from the row's top`,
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
                seg += "." + classes.join(".");
            parts.unshift(seg);
        }
        return parts.join(" > ");
    };
    const out = [];
    for (const c of root.querySelectorAll('button, a.button, [role="tab"], [role="radio"]:not(input), .segmented > button, .segmented > a')) {
        if (out.length >= 30)
            break;
        const text = (c.textContent ?? "").replace(/\s+/g, " ").trim();
        // an icon button's glyph ("…", "×") is not words: its square box has no side padding to measure
        if (!/[\p{L}\p{N}]/u.test(text) || [...text].length < 2 || c.matches('[role="switch"], .switch'))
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
        const vertical = r1(Math.min(mid - font / 2 - cr.top, cr.bottom - (mid + font / 2)) - parseFloat(cs.borderTopWidth));
        const horizontal = r1(parseFloat(cs.paddingInlineStart));
        const thinBlock = horizontal >= 8 && vertical < horizontal / 2;
        const thinSides = vertical >= 8 && horizontal < vertical * 0.75;
        if (!thinBlock && !thinSides)
            continue;
        out.push({
            rule: "control-padding",
            selector: path(c),
            message: `${vertical}px above and below its text, ${horizontal}px to the side`,
            expected: thinBlock ? "at least half its side padding above and below its text" : "side padding at least three quarters of the space above and below its text",
            note: thinBlock ? "a control with thin vertical padding reads squashed (D-108)" : "a control taller than its sides allow reads as a narrow pill (D-108)",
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
                seg += "." + classes.join(".");
            parts.unshift(seg);
        }
        return parts.join(" > ");
    };
    const out = [];
    for (const el of root.querySelectorAll("*")) {
        if (out.length >= 20)
            break;
        const cs = getComputedStyle(el);
        if (!/hidden|clip/.test(cs.overflowY) && cs.getPropertyValue("-webkit-line-clamp") === "none")
            continue;
        if (!/[\p{L}\p{N}]/u.test(el.textContent ?? "") || !el.checkVisibility({ visibilityProperty: true }))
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
            lines.set(key, l ? { top: Math.min(l.top, x.top), bottom: Math.max(l.bottom, x.bottom) } : { top: x.top, bottom: x.bottom });
        }
        const cut = [...lines.values()].find((l) => l.top < edge && l.bottom > edge);
        if (!cut)
            continue;
        const shown = (edge - cut.top) / (cut.bottom - cut.top);
        if (shown < 0.15 || shown > 0.85)
            continue;
        out.push({
            rule: "line-clip",
            selector: path(el),
            message: `${Math.round(shown * 100)}% of a line shows under the last whole line (cut at ${r1(edge - r.top)}px of ${r1(r.height)}px)`,
            expected: "whole lines only: clip at the content box (padding on a wrapper), or a height that is a whole number of lines",
            note: "a text block cut mid-line shows half a line under its edge (D-110)",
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
                seg += "." + classes.join(".");
            parts.unshift(seg);
        }
        return parts.join(" > ");
    };
    // the document's own html, head and body carry the inheritance a kit still receives (D-112), wherever the marker sits
    const bare = [...root.querySelectorAll("[data-kit] *")].filter((el) => el.closest("[data-kit],[data-forspring-ui]")?.hasAttribute("data-kit") && !el.matches("html, head, head *, body, script, style, template, br, wbr"));
    if (bare.length === 0)
        return [];
    // ui's element rules: style rules inside the forspring.base and forspring.components layers, through @media and @supports
    const rules = [];
    const walk = (list, layer) => {
        for (const r of [...list]) {
            if (r instanceof CSSLayerBlockRule)
                walk(r.cssRules, layer ? `${layer}.${r.name}` : r.name);
            else if (r instanceof CSSStyleRule) {
                if (layer === "forspring.base" || layer === "forspring.components")
                    rules.push({ sel: r.selectorText, layer });
                if (r.cssRules?.length)
                    walk(r.cssRules, layer);
            }
            else if (r instanceof CSSMediaRule && /prefers-reduced-motion/.test(r.conditionText)) {
                // the user's motion setting reaches every element, a kit's too (D-112): not a leak
            }
            else if ("cssRules" in r && r.cssRules)
                walk(r.cssRules, layer);
        }
    };
    for (const sheet of [...document.styleSheets]) {
        try {
            walk(sheet.cssRules, "");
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
        let cur = "";
        for (const c of sel) {
            if ("([".includes(c))
                depth++;
            if (")]".includes(c))
                depth--;
            if (c === "," && depth === 0) {
                out2.push(cur.trim());
                cur = "";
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
        let flat = "";
        for (const c of part) {
            if ("([".includes(c))
                depth++;
            else if (")]".includes(c))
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
                rule: "kit-leak",
                selector: path(first),
                message: `ui's rule "${part.replace(/\s+/g, " ").slice(0, 120)}" reaches ${hits.length} kit element${hits.length === 1 ? "" : "s"} (classed or not) outside a [data-forspring-ui] island`,
                expected: "ui's element rules stop at [data-kit]: the rule's selector carries :where(:not([data-kit] *), [data-forspring-ui], [data-forspring-ui] *) (D-117)",
                note: "an app's own kit draws its bare elements; ui's base on them is what inflated the Salg kit (D-113)",
                rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
            });
        }
    }
    for (const [c, e] of classHits) {
        // the elements that wear the class: a hit itself, or the nearest ancestor of a hit that wears it (".notice > p" reaches the p; the .notice is the kit's), inside the kit
        const wearing = [...new Set([...e.els].map((el) => el.closest("." + CSS.escape(c))).filter((w) => w !== null && w.closest("[data-kit]") !== null))];
        if (wearing.length === 0)
            continue;
        const first = wearing[0];
        const r = first.getBoundingClientRect();
        out.push({
            rule: "kit-class",
            advisory: true,
            selector: path(first),
            message: `uses ui's class .${c} outside a data-forspring-ui island (ui's rule "${e.part.replace(/\s+/g, " ").slice(0, 100)}", layer ${e.layer}), ${wearing.length} element${wearing.length === 1 ? "" : "s"}`,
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
                seg += "." + classes.join(".");
            parts.unshift(seg);
        }
        return parts.join(" > ");
    };
    // the page's --primary as a computed colour, to compare backgrounds with
    let primary = "";
    const probe = document.createElement("span");
    probe.style.color = "var(--primary)";
    document.body.appendChild(probe);
    if (getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() !== "")
        primary = getComputedStyle(probe).color;
    probe.remove();
    const out = [];
    const opaque = (c) => c !== "" && c !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(c);
    for (const c of root.querySelectorAll('button, a[href], [role="button"], input[type="submit"], input[type="button"]')) {
        if (out.length >= 20)
            break;
        if (!c.checkVisibility({ visibilityProperty: true }))
            continue;
        // a link counts when it draws as a button: a fill of its own, or a border on four sides, and side padding
        const ls = getComputedStyle(c);
        const filledLink = c.matches("a") && opaque(ls.backgroundColor) && ls.backgroundColor !== getComputedStyle(c.parentElement ?? c).backgroundColor;
        if (c.matches("a") && !c.matches(".button, .btn")) {
            const boxed = ["top", "right", "bottom", "left"].every((s) => parseFloat(ls.getPropertyValue(`border-${s}-width`)) >= 1);
            if (!((filledLink || boxed) && parseFloat(ls.paddingLeft) >= 8))
                continue;
        }
        const text = (c instanceof HTMLInputElement ? c.value : (c.textContent ?? "")).replace(/\s+/g, " ").trim();
        if (!/[\p{L}\p{N}]/u.test(text) || [...text].length < 2)
            continue;
        const cr = c.getBoundingClientRect();
        if (cr.width <= 1 || cr.height <= 1)
            continue;
        if (c.matches(".icon-only"))
            continue;
        let lines = 1;
        if (!(c instanceof HTMLInputElement)) {
            // how far the label WRAPS: the most lines any one run of visible text takes (its line boxes, one line per band of
            // vertical overlap). A row built of parts (a name over a role, D-116) is not a wrap; a monogram or an icon
            // (aria-hidden) and a screen-reader-only label are not text a reader sees wrapping.
            const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
            for (let n = tw.nextNode(); n; n = tw.nextNode()) {
                const parent = n.parentElement;
                if (!parent || !/\S/.test(n.nodeValue ?? ""))
                    continue;
                if (parent.closest('[aria-hidden="true"]') || parent.matches(".visually-hidden, .sr-only"))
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
        const isPrimary = c.matches('.primary, [data-variant="default"]') || (primary !== "" && cs.backgroundColor === primary) || filledLink;
        const limit = isPrimary ? 1 : 2;
        if (lines <= limit)
            continue;
        out.push({
            rule: "control-wrap",
            selector: path(c),
            message: `"${text.slice(0, 40)}" on ${lines} lines${isPrimary ? ", a primary action" : ""} (${r1(cr.width)}px wide)`,
            expected: isPrimary ? "a primary action's label on one line: a shorter label, or the button the row's width on a phone" : "a button's label on at most two lines: a shorter label, or room for it",
            note: "a label wrapping onto many lines reads as a broken button (D-115)",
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
                seg += "." + classes.join(".");
            parts.unshift(seg);
        }
        return parts.join(" > ");
    };
    const UNIT = /(?:^|[^\w.-])[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?([sld]?(?:vh|vw|vi|vb|vmin|vmax))(?![\w-])/i;
    const sides = ["top", "right", "bottom", "left", "block-start", "block-end", "inline-start", "inline-end"];
    const LONG = ["margin", "padding"].flatMap((p) => sides.map((s) => `${p}-${s}`));
    // shorthands first, so a longhand in the same block is set after them as the cascade would
    const PROPS = ["margin", "padding", "margin-block", "margin-inline", "padding-block", "padding-inline", ...LONG];
    const blocks = [];
    // custom properties declared with a viewport unit anywhere: a var() naming one may carry the unit in
    const viewportVars = new Set();
    const vars = (style) => {
        for (const name of [...style])
            if (name.startsWith("--") && UNIT.test(style.getPropertyValue(name)))
                viewportVars.add(name);
    };
    const walk = (list, parent) => {
        for (const r of [...list]) {
            if (r instanceof CSSStyleRule) {
                // a nested rule's selector is relative to its parent's: & is the parent, no & means a descendant
                const sel = parent === null ? r.selectorText : r.selectorText.includes("&") ? r.selectorText.replaceAll("&", `:is(${parent})`) : `:is(${parent}) ${r.selectorText}`;
                vars(r.style);
                blocks.push({ style: r.style, selector: sel, where: `rule "${r.selectorText.replace(/\s+/g, " ").slice(0, 80)}"` });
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
            else if (!(r instanceof CSSKeyframesRule) && "cssRules" in r && r.cssRules)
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
    for (const el of root.querySelectorAll("[style]")) {
        const style = el.style;
        if (!style)
            continue;
        vars(style);
        blocks.push({ style, selector: null, where: "style attribute", el });
    }
    const varNames = (v) => [...v.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
    const candidate = (v) => v !== "" && (UNIT.test(v) || varNames(v).some((n) => viewportVars.has(n)));
    // a var() resolved against the element's computed custom properties (computed values are substituted already)
    const resolve = (v, el) => {
        const cs = getComputedStyle(el);
        let out = v;
        for (let i = 0; i < 8 && out.includes("var("); i++) {
            const next = out.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/, (_m, name, fb) => cs.getPropertyValue(name).trim() || (fb ?? "").trim());
            if (next === out)
                break;
            out = next;
        }
        return out;
    };
    const inFlow = (el) => {
        if (el === document.documentElement || el === document.body || !el.parentElement)
            return false;
        if (el.matches(".visually-hidden, .sr-only") || !el.checkVisibility())
            return false;
        const cs = getComputedStyle(el);
        return cs.display !== "none" && cs.display !== "contents" && cs.position !== "absolute" && cs.position !== "fixed";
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
            if (b.selector.includes("::"))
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
            const probe = document.createElement("div");
            probe.style.cssText = "display:block;height:0;overflow:hidden;visibility:hidden;border:0";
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
                const short = declared.filter(([p]) => l.startsWith(p + "-")).sort((x, y) => y[0].length - x[0].length)[0];
                const text = own !== "" ? own : (short?.[1] ?? spec).trim();
                const resolved = resolve(text, el);
                const r = el.getBoundingClientRect();
                hits.push({
                    el,
                    finding: {
                        rule: "viewport-spacing",
                        selector: path(el),
                        message: `${l} is ${r1(px)}px at this window, declared in ${unit.toLowerCase()}: "${text}"${resolved !== text ? ` = "${resolved}"` : ""} (${b.where})`,
                        expected: "use a --space token (var(--space-4), var(--space-6) ...)",
                        note: "spacing in a viewport unit changes with the window, not with the content (D-125)",
                        rect: { x: r1(r.x), y: r1(r.y), width: r1(r.width), height: r1(r.height) },
                    },
                });
            }
            probe.remove();
        }
    }
    // in document order, so a report reads top to bottom
    hits.sort((a, b) => (a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return hits.slice(0, 20).map((h) => h.finding);
}
/** All seven, in one list (what ui-audit runs, and what a product's check runs). */
export function basicsMeasures(root = document) {
    return [...checkShape(root), ...rowActionCentre(root), ...controlPadding(root), ...lineClip(root), ...kitLeak(root), ...controlWrap(root), ...viewportSpacing(root)];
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
    const label = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.classList.length ? "." + e.classList[0] : "");
    const probe = d.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;width:var(--page-top-gap, var(--space-6))";
    d.body.appendChild(probe);
    const gapPx = probe.getBoundingClientRect().width;
    probe.remove();
    const gap = gapPx > 0 ? gapPx : 24;
    const narrow = !inFrame && !!d.querySelector("main.narrow");
    const rgba = (c) => {
        const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
        return { r: m[0] ?? 0, g: m[1] ?? 0, b: m[2] ?? 0, a: m.length > 3 ? m[3] : 1 };
    };
    const shown = (e) => {
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0")
            return false;
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1)
            return false;
        if (r.width <= 1 && r.height <= 1)
            return false;
        if (cs.clip === "rect(0px, 0px, 0px, 0px)" || /inset\(50%\)/.test(cs.clipPath))
            return false;
        return true;
    };
    // the app bar
    let bar = null;
    if (!inFrame) {
        const cands = [...d.querySelectorAll("header.bar, header, [role=banner]")].filter((e) => {
            const r = e.getBoundingClientRect();
            return shown(e) && r.top <= 1 && r.top >= -1 && r.width >= vw * 0.9 && r.height < 200;
        });
        bar = cands.find((e) => e.matches("header.bar")) ?? cands.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0] ?? null;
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
        return parts.join(" > ");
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
    const iframes = [...d.querySelectorAll("iframe")];
    // A frame is an opaque island on the page: its own html and body backgrounds are paint (the colour behind the frame is the page's, unknown here), so in a frame
    // any background counts and html and body are candidates. A page's html and body paint the canvas: not ink.
    const all = [...(inFrame ? [d.documentElement, d.body] : []), ...d.body.querySelectorAll("*")].slice(0, 5000);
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
        if (cs.display === "none" || cs.opacity === "0" || cs.clip === "rect(0px, 0px, 0px, 0px)" || /inset\(50%\)/.test(cs.clipPath))
            mask |= 1;
        else if (cs.position === "fixed")
            mask |= 2;
        else if (cs.position === "absolute")
            mask |= 4;
        off.set(e, mask);
        if (mask & 1 || cs.visibility === "hidden")
            continue;
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || (r.width <= 1 && r.height <= 1))
            continue;
        const top = r.top + scrollY;
        // a region frame may sit absolutely in its slot: only a fixed one (an overlay) is left out
        if (tag === "IFRAME" && !(mask & 2))
            frames.push({ index: iframes.indexOf(e), x: r1(r.left), y: r1(top), width: r1(r.width), height: r1(r.height), path: pathOf(e), chain: chainOf(e) });
        if (mask)
            continue;
        if (top < start - 0.5 || top >= start + 2000)
            continue; // began behind the bar (a wrapper), or far below
        if (r.right <= 0 || r.left >= vw)
            continue; // off the page sideways
        const text = rgba(cs.color).a > 0 && [...e.childNodes].some((n) => n.nodeType === 3 && /\S/.test(n.nodeValue ?? ""));
        // An inline element's box is its glyph box; its line starts half the leading higher (where a block's own text line starts). Chromium
        // puts the whole px of the half-leading above the glyph box (15/20 Arial: box 17 high, 1 px above, not 1.5), hence the floor.
        let y = top;
        if (text && cs.display === "inline") {
            const lh = parseFloat(cs.lineHeight);
            const fr = e.getClientRects()[0];
            if (fr && lh > fr.height)
                y = Math.max(start, fr.top + scrollY - Math.floor((lh - fr.height) / 2));
        }
        if (best && y >= best.y)
            continue;
        let ink = text || REPLACED.test(tag);
        if (!ink)
            ink = ["top", "right", "bottom", "left"].some((sd) => parseFloat(cs.getPropertyValue(`border-${sd}-width`)) > 0 && cs.getPropertyValue(`border-${sd}-style`) !== "none" && rgba(cs.getPropertyValue(`border-${sd}-color`)).a > 0);
        if (!ink)
            ink = cs.boxShadow !== "none" && cs.boxShadow.split(/,(?![^(]*\))/).some((s) => !/\binset\b/.test(s));
        if (!ink) {
            const bg = rgba(cs.backgroundColor);
            if (bg.a > 0) {
                const bh = inFrame ? { r: -999, g: -999, b: -999, a: 0 } : behind(e);
                ink = Math.abs(bg.r - bh.r) > 1 || Math.abs(bg.g - bh.g) > 1 || Math.abs(bg.b - bh.b) > 1 || bg.a < 0.99;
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
    let best = main.first ?? { y: Infinity, path: "", chain: [] };
    for (const f of frames) {
        const box = main.frames.find((x) => x.index === f.index);
        const c = f.probe.first;
        if (!box || !c)
            continue;
        const y = box.y + c.y;
        if (y < best.y)
            best = { y, path: `${box.path} > ${c.path || "(frame)"}`, chain: [...box.chain, ...(c.chain.length ? ["(in the frame)", ...c.chain] : [])] };
    }
    if (!Number.isFinite(best.y))
        return [];
    const band = Math.round((best.y - main.bar.bottom) * 10) / 10;
    if (band <= main.gap + 1)
        return [];
    return [
        {
            rule: "bar-gap",
            selector: best.path,
            message: `${band} px of empty page under the app bar before the first content (allowed: --page-top-gap = ${main.gap}): the first content is ${best.path}; the gap is made by ${best.chain.length ? best.chain.join(", ") : "no margin or padding on the way (check the bar's own height)"}`,
            expected: `at most --page-top-gap (${main.gap} px) between the app bar and the first content`,
            note: "an app's own shell or flow spacing stacked under ui's bar reads as dead space (AppSpring 3 Dec: 24 shell padding + 24 flow margin); D-121",
            rect: { x: 0, y: main.bar.bottom, width: main.vw, height: band },
        },
    ];
}
