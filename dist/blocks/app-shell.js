// AppShell (epic doz, BLOCK 1): the app bar and the main slot for a React app. The bar is the kit's own (D-17, D-236): the
// block hands its props to Bar in react.ts, so the box and the behaviour (the details menus, the phone's two rows) are the
// HTML helpers' and cannot drift from a server-rendered page. No shadcn DropdownMenu: the details pattern does the menus with
// no script and no Radix. The page's skip link, the bar and `<main id="main" class="wrap">` are the same frame as shell().
// No JSX, as react.ts.
import { createElement, Fragment } from 'react';
import { Bar } from '../react.js';
const SKIP = { da: 'Gå til indhold', en: 'Skip to content' };
/** The bar's options from the block's props: one place, so the tests can read them without rendering. */
export function barOptionsOf(p) {
    const current = p.orgs.find((o) => o.current) ?? p.orgs[0];
    const slug = (i) => `org-${i}`;
    const orgs = p.orgs.map((o, i) => ({
        slug: slug(i),
        name: o.name,
        role: o.role,
        href: o.href,
    }));
    const cur = current ? orgs[p.orgs.indexOf(current)] : undefined;
    const help = !p.help
        ? undefined
        : 'lang' in p.help
            ? p.help
            : {
                lang: p.lang,
                product: p.product.name,
                ...(cur ? { org: cur.name } : {}),
                href: p.help.href,
            };
    return {
        lang: p.lang,
        ...(p.product.key ? { product: p.product.key } : {}),
        productLabel: p.product.name,
        ...(p.product.href ? { home: p.product.href } : {}),
        ...(p.product.app ? { app: p.product.app } : {}),
        ...(cur
            ? {
                org: {
                    current: cur,
                    orgs,
                    ...(p.path ? { path: p.path } : {}),
                    ...(p.peopleHref ? { peopleHref: p.peopleHref } : {}),
                },
            }
            : {}),
        ...(p.products ? { products: p.products } : {}),
        userMenu: p.user,
        ...(help ? { help } : {}),
    };
}
/** The app bar and the main slot. Put tokens.css, fonts.css and components.css on the page (the bar is the kit's). */
export function AppShell(props) {
    return createElement(Fragment, null, createElement('a', { className: 'skip', href: '#main' }, SKIP[props.lang]), 
    // The bar is ui's own markup: in an app whose root is [data-kit] it must sit in an island, or the kit's base rules skip it (D-112).
    createElement('div', { 'data-forspring-ui': '' }, createElement(Bar, barOptionsOf(props))), createElement('main', { id: 'main', className: 'wrap' }, props.children));
}
