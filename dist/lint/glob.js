// A small glob matcher and directory walk for forspring-ui-lint (D-251). Patterns use / and match the path
// relative to the repo root. `*` is within a segment, `**` crosses segments, `?` is one character, `{a,b}`
// alternates. A pattern with no / matches the file name anywhere (like .gitignore), so `*.css` means `**/*.css`.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
export const globToRegExp = (glob) => {
    const g = glob.includes('/') ? glob.replace(/^\.\//, '') : `**/${glob}`;
    let out = '';
    let braces = 0;
    for (let i = 0; i < g.length; i++) {
        const c = g[i];
        if (c === '*') {
            if (g[i + 1] === '*') {
                i++;
                if (g[i + 1] === '/') {
                    i++;
                    out += '(?:.*/)?';
                }
                else
                    out += '.*';
            }
            else
                out += '[^/]*';
        }
        else if (c === '?')
            out += '[^/]';
        else if (c === '{') {
            braces++;
            out += '(?:';
        }
        else if (c === '}' && braces > 0) {
            braces--;
            out += ')';
        }
        else if (c === ',' && braces > 0)
            out += '|';
        else
            out += c.replace(/[.+^$()|[\]\\{}]/g, '\\$&');
    }
    return new RegExp(`^${out}$`);
};
export const matcher = (globs) => {
    const res = globs.map(globToRegExp);
    return (path) => res.some((r) => r.test(path));
};
const SKIP = new Set(['node_modules', '.git']);
/** Every file under root (posix paths relative to it), sorted, skipping node_modules and .git. */
export const walk = (root, dir = '') => {
    const out = [];
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
        const rel = dir ? `${dir}/${e.name}` : e.name;
        if (e.isDirectory()) {
            if (!SKIP.has(e.name))
                out.push(...walk(root, rel));
        }
        else if (e.isFile())
            out.push(rel);
    }
    return out.sort();
};
