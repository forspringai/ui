// Which kit family a selector (or an element) styles by hand, for forspring-ui-lint (D-251): table, tag, button, header
// or form. The class is read from the LAST compound of a selector (the element the declarations land on).
export const CATEGORIES = ['table', 'tag', 'button', 'header', 'form'];
const TABLE_TAGS = new Set([
    'table',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'th',
    'td',
    'caption',
    'colgroup',
]);
const FORM_TAGS = new Set(['form', 'input', 'select', 'textarea', 'label', 'fieldset', 'legend']);
const TABLE_CLASSES = ['table', 'table-wrap', 'data-table'];
const TAG_CLASSES = ['tag', 'badge', 'chip', 'pill', 'status', 'signal', 'label-tag'];
const BUTTON_CLASSES = ['btn', 'button'];
const FORM_CLASSES = [
    'form',
    'field',
    'input',
    'select',
    'textarea',
    'alert',
    'notice',
    'error-summary',
];
const HEADER_CLASSES = ['header', 'page-title', 'topbar', 'pagehead'];
/** The class is one of the names, or one of them followed by -something (.btn-primary, .tag-green). */
const named = (cls, names) => cls.some((c) => names.some((n) => c === n || c.startsWith(`${n}-`)));
const stripPseudos = (s) => {
    let out = '';
    for (let i = 0; i < s.length; i++) {
        if (s[i] === '[') {
            const end = s.indexOf(']', i);
            const stop = end < 0 ? s.length : end + 1;
            out += s.slice(i, stop);
            i = stop - 1;
        }
        else if (s[i] === ':') {
            i++;
            if (s[i] === ':')
                i++;
            while (i < s.length && /[\w-]/.test(s[i]))
                i++;
            if (s[i] === '(') {
                let depth = 0;
                for (; i < s.length; i++) {
                    if (s[i] === '(')
                        depth++;
                    else if (s[i] === ')' && --depth === 0)
                        break;
                }
            }
            else
                i--;
        }
        else
            out += s[i];
    }
    return out;
};
/** A selector's compounds, split on descendant, >, + and ~ combinators outside brackets and parentheses. */
const compounds = (selector) => {
    const out = [];
    let cur = '';
    let depth = 0;
    for (const c of selector.trim()) {
        if (c === '(' || c === '[')
            depth++;
        else if (c === ')' || c === ']')
            depth = Math.max(0, depth - 1);
        if (depth === 0 && /[\s>+~]/.test(c)) {
            if (cur)
                out.push(cur);
            cur = '';
        }
        else
            cur += c;
    }
    if (cur)
        out.push(cur);
    return out;
};
export const parseCompound = (raw) => {
    const s = stripPseudos(raw);
    const attrs = new Map();
    for (const m of s.matchAll(/\[\s*([\w-]+)\s*(?:[~|^$*]?=\s*["']?([^"'\]\s]*)["']?)?[^\]]*\]/g))
        attrs.set(m[1].toLowerCase(), (m[2] ?? '').toLowerCase());
    const bare = s.replace(/\[[^\]]*\]/g, '');
    const classes = [...bare.matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\/g, ''));
    const tag = /^[a-zA-Z][\w-]*/.exec(bare)?.[0]?.toLowerCase() ?? '';
    return { tag, classes, attrs };
};
const inList = (v, list) => v !== undefined && list.includes(v);
export const classifyCompound = (c) => {
    const type = c.attrs.get('type');
    const role = c.attrs.get('role');
    if (c.tag === 'button' ||
        named(c.classes, BUTTON_CLASSES) ||
        inList(type, ['submit', 'button', 'reset']) ||
        role === 'button')
        return 'button';
    if (TABLE_TAGS.has(c.tag) ||
        named(c.classes, TABLE_CLASSES) ||
        inList(role, ['table', 'grid', 'row', 'cell', 'gridcell', 'columnheader']))
        return 'table';
    if (named(c.classes, TAG_CLASSES) || (c.tag === 'span' && c.attrs.has('data-variant')))
        return 'tag';
    if (c.tag === 'header' ||
        named(c.classes, HEADER_CLASSES) ||
        c.classes.some((x) => x.startsWith('page-header')))
        return 'header';
    if (FORM_TAGS.has(c.tag) || named(c.classes, FORM_CLASSES))
        return 'form';
    return null;
};
/** The category of a whole selector: its last compound, or an h1 anywhere under a header compound. */
export const classifySelector = (selector) => {
    const parts = compounds(selector);
    const last = parts.at(-1);
    if (!last)
        return null;
    const c = parseCompound(last);
    const own = classifyCompound(c);
    if (own)
        return own;
    if (c.tag === 'h1' &&
        parts.slice(0, -1).some((p) => classifyCompound(parseCompound(p)) === 'header'))
        return 'header';
    return null;
};
