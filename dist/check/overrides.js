// forspring-ui-check overrides (D-85): a product's own CSS styles the insides of @forspring/ui's components, so a change
// in the package moves the product without a line of the product's changing (the AppSpring shell had 97 of 431 rules naming a
// ui class; on 30 Nov removing one of them broke a dry run). This reads a product's .css files and finds the rules that
// reach into, or restyle, a ui component. No browser, no dependency: a small tokenizer, and the list of ui's classes is
// read from the package's own components.css at run time, never kept by hand. The classes of marketing.css (.price, .quote,
// .hero) count only when one of the files read loads that file: elsewhere they are the product's own words (D-295).
//
// Three rules (the names the allowlist uses):
//   reach-in  a ui class in a NON-last compound of a selector: the rule styles something inside a ui component
//             (`.bar-panel ul a`, `.toast-dismiss > span`, `.strip .x`), whatever it sets.
//   restyle   the selector's subject (its last compound) carries a ui class and the rule sets more than placement. A
//             product's own class composed onto a ui component counts (`.corner-menu .bar-panel { padding }`).
//             Placement is margin*, inset*, top/right/bottom/left, position, z-index, order, grid-area and grid-row/column,
//             align-self/justify-self/place-self, flex and its longhands, width/height/inline-size/block-size with their
//             min- and max-, and `display: none`. Anything else (a custom property, padding, colour, border, font, gap,
//             any other display) is a restyle.
//   important any `!important` in product CSS, one finding per declaration.
// One finding per selector for the first two: a selector that is both reaches in, so it is a reach-in only (an allow file
// would otherwise need two entries). A page-state class ui puts on <body> (has-menu, nav-in-bar) is not a component:
// `.has-menu .wrap { max-width }` is no reach-in, and `.has-menu .wrap { padding }` is a restyle of .wrap.
// Besides .css files, a `<style>` block inside a .ts/.tsx/.js/.jsx/.mjs/.cjs/.html file is read (line numbers from the host).
// Each selector of a list is judged alone. :is() and :where() count as the compound they are in; :not() and :has() do
// not (a ui class inside :has() of a product's own subject is no finding). CSS nesting is resolved (& is the parent, a
// nested selector without & is a descendant); a conditional at-rule nested in a rule styles that rule's selectors.
//
// Exceptions live in the same .forspring-ui-allow.json org-lists reads: [{ file, rule, reason, tick, selector? }]; each check
// ignores the other's rule names. An entry without a tick fails the run.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { BODY_CLASSES } from '../body-classes.js';
import { collect, display } from './paths.js';
export const OVERRIDE_RULES = ['reach-in', 'restyle', 'important'];
const SKIP_DIRS = new Set([
    'node_modules',
    'dist',
    '.git',
    '.wrangler',
    '.turbo',
    'coverage',
    'worktrees',
]);
// --- The tokenizer --------------------------------------------------------------------------------------------
/** `src` with every comment turned into spaces (newlines kept, so offsets and lines stay). */
export function stripComments(src) {
    let out = '';
    let i = 0;
    while (i < src.length) {
        const c = src[i];
        if (c === '"' || c === "'") {
            const e = endOfString(src, i);
            out += src.slice(i, e);
            i = e;
        }
        else if (c === '/' && src[i + 1] === '*') {
            const e = src.indexOf('*/', i + 2);
            const end = e === -1 ? src.length : e + 2;
            out += src.slice(i, end).replace(/[^\n]/g, ' ');
            i = end;
        }
        else {
            out += c;
            i++;
        }
    }
    return out;
}
/** The index after the string that starts at `i` (an unterminated one ends at the line's end). */
function endOfString(src, i) {
    const q = src[i];
    let j = i + 1;
    while (j < src.length) {
        if (src[j] === '\\')
            j += 2;
        else if (src[j] === q)
            return j + 1;
        else if (src[j] === '\n')
            return j;
        else
            j++;
    }
    return src.length;
}
/** The index of the `}` that closes the `{` at `open` (strings skipped). */
function matchBrace(src, open) {
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        const c = src[i];
        if (c === '"' || c === "'")
            i = endOfString(src, i) - 1;
        else if (c === '\\')
            i++;
        else if (c === '{')
            depth++;
        else if (c === '}' && --depth === 0)
            return i;
    }
    return src.length;
}
/** Splits `s` at `sep` outside strings, parentheses and brackets. */
function splitTop(s, sepChar) {
    const out = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '"' || c === "'")
            i = endOfString(s, i) - 1;
        else if (c === '\\')
            i++;
        else if (c === '(' || c === '[')
            depth++;
        else if (c === ')' || c === ']')
            depth--;
        else if (c === sepChar && depth === 0) {
            out.push(s.slice(from, i));
            from = i + 1;
        }
    }
    out.push(s.slice(from));
    return out.map((x) => x.trim()).filter(Boolean);
}
// --- The rules ---------------------------------------------------------------------------------------------
const BLOCK_AT = new Set([
    'media',
    'supports',
    'layer',
    'container',
    'scope',
    'document',
    'starting-style',
]);
const lineAt = (src, at) => src.slice(0, at).split('\n').length;
/** Joins a nested selector list onto its parents: & is the parent, no & is a descendant. */
function nest(parents, children) {
    if (parents === null)
        return children;
    return parents.flatMap((p) => children.map((c) => (c.includes('&') ? c.replaceAll('&', p) : `${p} ${c}`)));
}
// --- The selectors -------------------------------------------------------------------------------------
const IDENT = /(?:[\w-]|\\.|[^\x00-\x7f])+/y;
/** The compounds of one complex selector, split at descendant, child and sibling combinators. */
function compounds(sel) {
    const out = [];
    let depth = 0;
    let cur = '';
    const flush = () => {
        if (cur.trim())
            out.push(cur.trim());
        cur = '';
    };
    for (let i = 0; i < sel.length; i++) {
        const c = sel[i];
        if (c === '"' || c === "'") {
            const e = endOfString(sel, i);
            cur += sel.slice(i, e);
            i = e - 1;
        }
        else if (c === '\\') {
            cur += sel.slice(i, i + 2);
            i++;
        }
        else if (c === '(' || c === '[') {
            depth++;
            cur += c;
        }
        else if (c === ')' || c === ']') {
            depth--;
            cur += c;
        }
        else if (depth === 0 &&
            (c === ' ' || c === '\t' || c === '\n' || c === '>' || c === '+' || c === '~'))
            flush();
        else
            cur += c;
    }
    flush();
    return out;
}
/** The classes a compound carries: its own, and those inside :is()/:where() (not :not(), :has() or the rest). */
function classesOf(compound) {
    const out = [];
    for (let i = 0; i < compound.length; i++) {
        const c = compound[i];
        if (c === '"' || c === "'")
            i = endOfString(compound, i) - 1;
        else if (c === '\\')
            i++;
        else if (c === '[') {
            let depth = 0;
            for (; i < compound.length; i++) {
                if (compound[i] === '[')
                    depth++;
                else if (compound[i] === ']' && --depth === 0)
                    break;
            }
        }
        else if (c === '.') {
            IDENT.lastIndex = i + 1;
            const m = IDENT.exec(compound);
            if (m) {
                out.push(m[0].replace(/\\(.)/g, '$1'));
                i += m[0].length;
            }
        }
        else if (c === ':') {
            const m = /^::?([\w-]+)\(/.exec(compound.slice(i));
            if (!m)
                continue;
            const open = i + m[0].length - 1;
            let depth = 0;
            let close = open;
            for (; close < compound.length; close++) {
                const d = compound[close];
                if (d === '"' || d === "'")
                    close = endOfString(compound, close) - 1;
                else if (d === '(')
                    depth++;
                else if (d === ')' && --depth === 0)
                    break;
            }
            if (['is', 'where', 'matches', '-webkit-any', '-moz-any'].includes(m[1].toLowerCase()))
                for (const s of splitTop(compound.slice(open + 1, close), ','))
                    for (const k of compounds(s))
                        out.push(...classesOf(k));
            i = close;
        }
    }
    return out;
}
// --- ui's classes ---------------------------------------------------------------------------------------
/** Every class a stylesheet of ui names, read from the package's own copy (next to dist/check, or css/ in the source tree). */
export function loadUiClasses(sheet = 'components.css') {
    const here = import.meta.dirname ?? dirname(new URL(import.meta.url).pathname);
    const path = [join(here, '..', sheet), join(here, '..', '..', 'css', sheet)].find((p) => existsSync(p));
    if (!path)
        throw new Error(`forspring-ui-check: ${sheet} not found next to the check`);
    const classes = new Set();
    const src = stripComments(readFileSync(path, 'utf8'));
    const all = (sel) => {
        for (const m of sel.replace(/\[[^\]]*\]/g, '').matchAll(/\.((?:[\w-]|\\.)+)/g))
            classes.add(m[1].replace(/\\(.)/g, '$1'));
    };
    for (const r of parseRulesV(src))
        for (const s of r.selectors)
            all(s);
    return classes;
}
// --- The rules on a file ------------------------------------------------------------------------------------
const BODY = new Set(BODY_CLASSES);
const PLACEMENT = [
    /^margin(-|$)/,
    /^inset(-|$)/,
    /^(top|right|bottom|left)$/,
    /^position$/,
    /^z-index$/,
    /^order$/,
    /^grid-area$/,
    /^grid-(row|column)(-|$)/,
    /^(align|justify|place)-self$/,
    /^flex(-grow|-shrink|-basis)?$/,
    /^(min-|max-)?(width|height|inline-size|block-size)$/,
];
/** Whether a declaration only places the element (see the header). `display` is placement only as `none`. */
function placement(prop, value) {
    if (prop === 'display')
        return /^none$/i.test(value.trim());
    return PLACEMENT.some((p) => p.test(prop));
}
/** Every finding in one file's text (`file` is how it is reported). */
export function scanCss(file, css, ui) {
    const src = stripComments(css);
    const out = [];
    const rules = parseRulesV(src);
    for (const r of rules) {
        for (const d of r.decls)
            if (d.important)
                out.push({
                    file,
                    line: d.line,
                    rule: 'important',
                    selector: r.selectors.join(', '),
                    property: d.prop,
                });
        for (const sel of r.selectors) {
            const cs = compounds(sel);
            if (cs.length === 0)
                continue;
            const isUi = (c) => classesOf(c).some((k) => ui.has(k) && !BODY.has(k));
            if (cs.slice(0, -1).some(isUi))
                out.push({ file, line: r.line, rule: 'reach-in', selector: sel });
            else if (isUi(cs[cs.length - 1]) && r.decls.some((d) => !placement(d.prop, d.value)))
                out.push({ file, line: r.line, rule: 'restyle', selector: sel });
        }
    }
    return out.sort((a, b) => a.line - b.line || OVERRIDE_RULES.indexOf(a.rule) - OVERRIDE_RULES.indexOf(b.rule));
}
/** Every style rule with declarations in `src` (comments stripped): selectors, declarations with values, the prelude's line. */
export function parseRulesV(src) {
    const out = [];
    const firstLine = (at) => lineAt(src, at + (src.slice(at).length - src.slice(at).trimStart().length));
    const walk = (from, to, sels, ruleLine) => {
        const own = sels === null ? null : { selectors: sels, decls: [], line: ruleLine };
        if (own)
            out.push(own);
        let start = from;
        let i = from;
        const statement = (end) => {
            const text = src.slice(start, end);
            if (!own || text.trim() === '' || text.trim().startsWith('@'))
                return;
            const colon = text.indexOf(':');
            if (colon === -1)
                return;
            const prop = text.slice(0, colon).trim();
            const raw = text.slice(colon + 1).trim();
            if (prop === '')
                return;
            own.decls.push({
                prop: prop.startsWith('--') ? prop : prop.toLowerCase(),
                value: raw.replace(/!\s*important\s*$/i, '').trim(),
                important: /!\s*important\s*$/i.test(raw),
                line: firstLine(start),
            });
        };
        while (i < to) {
            const c = src[i];
            if (c === '"' || c === "'")
                i = endOfString(src, i);
            else if (c === '\\')
                i += 2;
            else if (c === '(' || c === '[') {
                let depth = 0;
                for (; i < to; i++) {
                    const d = src[i];
                    if (d === '"' || d === "'")
                        i = endOfString(src, i) - 1;
                    else if (d === '(' || d === '[')
                        depth++;
                    else if (d === ')' || d === ']') {
                        if (--depth === 0) {
                            i++;
                            break;
                        }
                    }
                }
            }
            else if (c === ';') {
                statement(i);
                i++;
                start = i;
            }
            else if (c === '{') {
                const close = Math.min(matchBrace(src, i), to);
                const prelude = src.slice(start, i).trim();
                const line = firstLine(start);
                if (prelude.startsWith('@')) {
                    const name = /^@([\w-]+)/.exec(prelude)?.[1]?.toLowerCase() ?? '';
                    if (BLOCK_AT.has(name))
                        walk(i + 1, close, sels, line);
                }
                else if (prelude !== '')
                    walk(i + 1, close, nest(sels, splitTop(prelude, ',')), line);
                i = close + 1;
                start = i;
            }
            else
                i++;
        }
        statement(Math.min(i, to));
    };
    walk(0, src.length, null, 0);
    return out.filter((r) => r.decls.length > 0);
}
// --- Files, allowlist, result ----------------------------------------------------------------------------
const HOST = /\.(ts|tsx|js|jsx|mjs|cjs|html)$/;
const SKIP_HOST = /\.(test|spec|browser|stories)\.[a-z]+$|\.d\.ts$|\.gen\.[a-z]+$|\.min\.js$/;
/** The CSS of each `<style>` block in a host file (a template literal in TypeScript, or HTML), padded so line numbers are the host's. */
export function styleBlocks(src) {
    const out = [];
    for (const m of src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
        const inner = m[1];
        const at = m.index + m[0].indexOf('>') + 1;
        // a ${…} interpolation is no CSS: same-length filler (newlines kept), so braces in it do not open a block
        const flat = inner.replace(/\$\{[^}]*\}/g, (x) => x.replace(/[^\n]/g, '_'));
        out.push('\n'.repeat(src.slice(0, at).split('\n').length - 1) + flat);
    }
    return out;
}
export function* cssFiles(dir) {
    let names;
    try {
        names = readdirSync(dir);
    }
    catch {
        return;
    }
    for (const n of names.sort()) {
        if (n.startsWith('.'))
            continue;
        const p = join(dir, n);
        let s;
        try {
            s = statSync(p);
        }
        catch {
            continue;
        }
        if (s.isDirectory()) {
            if (!SKIP_DIRS.has(n))
                yield* cssFiles(p);
        }
        else if ((/\.css$/.test(n) && !/\.min\.css$/.test(n)) || (HOST.test(n) && !SKIP_HOST.test(n)))
            yield p;
    }
}
/** Reads the allowlist: this check's entries only; problems for each of them that is malformed or lacks a tick. */
export function readOverridesAllow(path) {
    if (!existsSync(path))
        return { entries: [], problems: [] };
    let raw;
    try {
        raw = JSON.parse(readFileSync(path, 'utf8'));
    }
    catch (e) {
        return { entries: [], problems: [`${path}: not JSON (${e.message})`] };
    }
    if (!Array.isArray(raw))
        return { entries: [], problems: [`${path}: must be an array of { file, rule, reason, tick }`] };
    const entries = [];
    const problems = [];
    raw.forEach((e, i) => {
        if (!e || typeof e !== 'object' || !OVERRIDE_RULES.includes(e.rule))
            return; // another check's entry (org-lists)
        if (typeof e.file !== 'string' || typeof e.reason !== 'string' || !e.reason.trim())
            problems.push(`${path}[${i}]: needs file, rule (reach-in|restyle|important) and reason`);
        else if (typeof e.tick !== 'string' || !e.tick.trim())
            problems.push(`${path}[${i}] ${e.file} (${e.rule}): no tick; every exception names the tick that removes it`);
        else if ('selector' in e && (typeof e.selector !== 'string' || !e.selector.trim()))
            problems.push(`${path}[${i}] ${e.file} (${e.rule}): selector must be the selector text as the finding prints it`);
        else
            entries.push(e);
    });
    return { entries, problems };
}
/** A selector with its whitespace collapsed: how an entry's selector is compared with a finding's. */
export const squash = (s) => s.replace(/\s+/g, ' ').trim();
const zero = () => ({ 'reach-in': 0, restyle: 0, important: 0 });
/** ui's marketing.css as a product loads it: the import, or the link to a copy of the package's dist/. A file of its own with that name is not it. */
const LOADS_MARKETING = /(?:@forspring\/ui|\bdist)\/marketing\.css/;
/** Scans `roots` (paths relative to `cwd`; a directory is walked for .css) and applies the allowlist. */
export function checkOverrides(roots, o) {
    const allowPath = resolve(o.cwd, o.allow ?? '.forspring-ui-allow.json');
    const { entries, problems } = readOverridesAllow(allowPath);
    const all = [];
    const { files, missing } = collect(roots, o.cwd, cssFiles);
    const texts = files.map((f) => ({ f, text: readFileSync(f, 'utf8') }));
    const ui = o.uiClasses ??
        new Set([
            ...loadUiClasses(),
            ...(texts.some((x) => LOADS_MARKETING.test(x.text)) ? loadUiClasses('marketing.css') : []),
        ]);
    for (const { f, text } of texts) {
        const rel = display(o.cwd, f);
        if (f.endsWith('.css'))
            all.push(...scanCss(rel, text, ui));
        else if (text.includes('<style'))
            for (const css of styleBlocks(text))
                all.push(...scanCss(rel, css, ui));
    }
    const counts = { rules: zero(), files: {}, allowed: {} };
    for (const f of all) {
        counts.rules[f.rule]++;
        (counts.files[f.file] ??= zero())[f.rule]++;
    }
    const used = new Set();
    const findings = [];
    const allowed = [];
    for (const f of all) {
        // An entry with a selector covers that selector only; one without covers the whole file and rule.
        const hit = entries.filter((x) => x.file === f.file &&
            x.rule === f.rule &&
            (x.selector === undefined || squash(x.selector) === squash(f.selector)));
        if (hit.length > 0) {
            for (const e of hit)
                used.add(e);
            allowed.push(hit.every((e) => e.selector !== undefined) ? { ...f, bySelector: true } : f);
            counts.allowed[f.file] = (counts.allowed[f.file] ?? 0) + 1;
        }
        else
            findings.push(f);
    }
    return {
        ok: findings.length === 0 && problems.length === 0,
        findings,
        allowed,
        problems,
        unused: entries.filter((e) => !used.has(e)),
        counts,
        scanned: files.length,
        missing,
    };
}
