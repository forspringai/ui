// shadcn/ui's Badge (new-york-v4, MIT), vendored as source with no runtime dependency. `data-slot="badge"` is what
// shadcn.css reads for the family's tag (a 20 px pill in Archivo 600). Tone colours are the status roles, and the badge always
// carries its word (a status is never colour alone). No JSX, as react.ts.
import { createElement } from 'react';
const BASE = 'inline-flex w-fit shrink-0 items-center justify-center gap-1 whitespace-nowrap border px-2';
const VARIANT = {
    default: 'border-transparent bg-primary text-primary-foreground',
    secondary: 'border-transparent bg-secondary text-secondary-foreground',
    outline: 'text-foreground',
    success: 'border-success bg-transparent text-success',
    warning: 'border-warning bg-transparent text-warning',
    destructive: 'border-destructive bg-transparent text-destructive',
};
export function Badge(props) {
    const { variant = 'default', className, ...rest } = props;
    return createElement('span', {
        ...rest,
        'data-slot': 'badge',
        'data-variant': variant,
        className: [BASE, VARIANT[variant], className].filter(Boolean).join(' '),
    });
}
