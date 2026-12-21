// shadcn/ui's Marker (new-york-v4, MIT; the chat parts of June 2026), vendored as source with no runtime dependency:
// class-variance-authority, `cn` and Radix Slot are replaced by a lookup, a join and the kit's slot() (react-button.ts). A line in
// a conversation that is not a message: a status ("Spring is working"), a system note, a bordered row or a labelled separator
// (a date break). What the theme owns is left out: text-sm (the type ladder) and the svg sizing (the kit's icons carry their
// size). The live-status shimmer is the kit's `.spring-chat-shimmer` (components.css), not shadcn/tailwind.css's `shimmer`,
// so it works with no shadcn build and stops under reduced motion. No JSX, as react.ts.
import { createElement } from 'react';
import { slot } from '../../react-button.js';
const join = (...names) => names.filter(Boolean).join(' ');
const BASE = 'group/marker relative flex min-h-4 w-full min-w-0 items-center gap-2 text-muted-foreground';
const VARIANT = {
    default: '',
    separator: 'before:me-1 before:h-px before:min-w-0 before:flex-1 before:bg-border after:ms-1 after:h-px after:min-w-0 after:flex-1 after:bg-border',
    border: 'border-b border-border pb-2',
};
export function Marker(props) {
    const { variant = 'default', asChild, className, children, ...rest } = props;
    const own = {
        ...rest,
        'data-slot': 'marker',
        'data-variant': variant,
        className: join(BASE, VARIANT[variant], className),
    };
    if (asChild)
        return slot(children, own);
    return createElement('div', own, children);
}
/** The marker's icon or spinner: decoration, hidden from a screen reader (the content says it). */
export function MarkerIcon(props) {
    const { className, ...rest } = props;
    return createElement('span', {
        ...rest,
        'data-slot': 'marker-icon',
        'aria-hidden': 'true',
        className: join('inline-flex shrink-0 items-center', className),
    });
}
/** The marker's words. */
export function MarkerContent(props) {
    const { className, ...rest } = props;
    return createElement('span', {
        ...rest,
        'data-slot': 'marker-content',
        className: join('min-w-0 break-words group-data-[variant=separator]/marker:flex-none group-data-[variant=separator]/marker:text-center', className),
    });
}
