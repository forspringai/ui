// EmptyState (epic doz, batch 3): a list, table or page with nothing in it yet. Says what is missing, what to do next, and gives
// the one or two ways to do it (links drawn as shadcn Buttons, 44 px on a phone). A bordered, centred box as wide as its
// container; `compact` is the smaller variant for inside a table or a panel (no border, tighter). No JSX.
import { createElement } from 'react';
import { Button } from './ui/button.js';
export function EmptyState(props) {
    const { title, text, icon, primary, secondary, compact = false, level = 2 } = props;
    const link = (a, variant) => createElement(Button, { asChild: true, variant, className: 'max-[560px]:w-full', key: variant }, createElement('a', { href: a.href }, a.label));
    const actions = [
        primary ? link(primary, 'default') : null,
        secondary ? link(secondary, 'outline') : null,
    ].filter(Boolean);
    return createElement('div', {
        'data-slot': 'empty-state',
        'data-compact': compact ? '' : undefined,
        'data-forspring-ui': '',
        className: compact
            ? 'flex w-full flex-col items-center gap-3 px-4 py-6 text-center'
            : 'flex w-full flex-col items-center gap-4 border bg-card px-6 py-10 text-center rounded-[var(--radius-card)] max-[560px]:px-4',
    }, icon
        ? createElement('span', { 'aria-hidden': true, className: 'inline-flex text-muted-foreground' }, icon)
        : null, createElement('div', { className: 'flex max-w-[56ch] flex-col items-center gap-2' }, createElement(`h${level}`, { className: 'm-0' }, title), text ? createElement('p', { className: 'm-0 text-muted-foreground' }, text) : null), actions.length
        ? createElement('div', {
            className: 'flex flex-wrap items-center justify-center gap-2 max-[560px]:w-full max-[560px]:flex-col max-[560px]:items-stretch',
        }, actions)
        : null);
}
