// A minimal, deterministic CSS rule reader for forspring-ui-lint (D-251): style rules with their selector list and
// the count of declarations that are not custom properties, through @media, @layer, @supports, @container, @scope
// and CSS nesting. At-rules that hold no style rules for a product's markup (@keyframes, @font-face, @property,
// @page) are skipped.
const GROUPING = new Set([
    'media',
    'layer',
    'supports',
    'container',
    'scope',
    'document',
    'starting-style',
]);
/** The text with comments blanked to spaces (newlines kept, so offsets and lines stay the same). */
const blankComments = (src) => {
    let out = '';
    let i = 0;
    while (i < src.length) {
        const c = src[i];
        if (c === '"' || c === "'") {
            let j = i + 1;
            while (j < src.length && src[j] !== c && src[j] !== '\n')
                j += src[j] === '\\' ? 2 : 1;
            out += src.slice(i, j + 1);
            i = j + 1;
        }
        else if (c === '/' && src[i + 1] === '*') {
            const end = src.indexOf('*/', i + 2);
            const stop = end < 0 ? src.length : end + 2;
            out += src.slice(i, stop).replace(/[^\n]/g, ' ');
            i = stop;
        }
        else {
            out += c;
            i++;
        }
    }
    return out;
};
/** Non-blank, non-comment lines of a CSS text. */
export const countCssLines = (src) => blankComments(src)
    .split('\n')
    .filter((l) => l.trim() !== '').length;
const skipString = (t, i) => {
    const q = t[i];
    let j = i + 1;
    while (j < t.length && t[j] !== q && t[j] !== '\n')
        j += t[j] === '\\' ? 2 : 1;
    return j + 1;
};
/** The index of the first of `stops` at paren/bracket depth 0 from i, or t.length. */
const scanTo = (t, i, stops) => {
    let depth = 0;
    while (i < t.length) {
        const c = t[i];
        if (c === '"' || c === "'") {
            i = skipString(t, i);
            continue;
        }
        if (c === '(' || c === '[')
            depth++;
        else if (c === ')' || c === ']')
            depth = Math.max(0, depth - 1);
        else if (depth === 0 && stops.includes(c))
            return i;
        i++;
    }
    return t.length;
};
/** The index of the } closing the { at i (or t.length). */
const matchBrace = (t, i) => {
    let depth = 0;
    while (i < t.length) {
        const c = t[i];
        if (c === '"' || c === "'") {
            i = skipString(t, i);
            continue;
        }
        if (c === '{')
            depth++;
        else if (c === '}' && --depth === 0)
            return i;
        i++;
    }
    return t.length;
};
const splitList = (prelude) => {
    const out = [];
    let from = 0;
    while (from <= prelude.length) {
        const to = scanTo(prelude, from, ',');
        const raw = prelude.slice(from, to);
        const lead = raw.length - raw.trimStart().length;
        if (raw.trim() !== '')
            out.push({ text: raw.trim().replace(/\s+/g, ' '), at: from + lead });
        from = to + 1;
    }
    return out;
};
export const parseCss = (source, baseLine = 1) => {
    const t = blankComments(source);
    const nl = [];
    for (let i = 0; i < t.length; i++)
        if (t[i] === '\n')
            nl.push(i);
    const lineAt = (off) => {
        let lo = 0;
        let hi = nl.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (nl[mid] < off)
                lo = mid + 1;
            else
                hi = mid;
        }
        return baseLine + lo;
    };
    const out = [];
    // One block's statements, from..to. parents is null at the top (a list of rules) and the rule's own selectors
    // inside a style rule, where a statement without { is a declaration. Returns the declaration count.
    const block = (from, to, parents) => {
        let decls = 0;
        let i = from;
        while (i < to) {
            while (i < to && /\s/.test(t[i]))
                i++;
            if (i >= to)
                break;
            const stop = Math.min(scanTo(t, i, '{;}'), to);
            const c = t[stop];
            if (c !== '{') {
                const stmt = t.slice(i, stop).trim();
                if (parents && stmt && !stmt.startsWith('@')) {
                    const name = stmt.split(':')[0].trim();
                    if (/^[-\w]+$/.test(name) && !name.startsWith('--') && stmt.includes(':'))
                        decls++;
                }
                i = stop + 1;
                continue;
            }
            const close = Math.min(matchBrace(t, stop), to);
            const prelude = t.slice(i, stop);
            if (prelude.trimStart().startsWith('@')) {
                const name = /^@([\w-]+)/.exec(prelude.trimStart())?.[1]?.toLowerCase() ?? '';
                if (GROUPING.has(name)) {
                    const inner = block(stop + 1, close, parents);
                    if (parents)
                        decls += inner;
                }
            }
            else {
                const own = [];
                for (const s of splitList(prelude)) {
                    const composed = parents
                        ? parents.map((p) => s.text.includes('&') ? s.text.replaceAll('&', p) : `${p} ${s.text}`)
                        : [s.text];
                    for (const sel of composed)
                        own.push({ selector: sel, at: i + s.at });
                }
                const n = block(stop + 1, close, own.map((o) => o.selector));
                for (const o of own)
                    out.push({ selector: o.selector, line: lineAt(o.at), declarations: n });
            }
            i = close + 1;
        }
        return decls;
    };
    block(0, t.length, null);
    return out.sort((a, b) => a.line - b.line || a.selector.localeCompare(b.selector));
};
