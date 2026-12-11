// The stateful React button (D-161): a real component with handlers, a ref and passthrough props, drawing the
// same classes and attributes as button() in html.ts (the test compares them). It is a file of its own that imports
// only React, so the browser test can load it alone. No JSX, as react.ts.
import { createElement } from 'react';
/** The classes after `button` or on a bare <button>, in button()'s order: variant, small, icon-only. */
export function buttonClasses(variant, size, iconOnly, className) {
    const v = variant === 'secondary' ? 'ghost' : variant;
    return ([v && v !== 'primary' && v, size === 'small' && 'small', iconOnly && 'icon-only', className]
        .filter(Boolean)
        .join(' ') || undefined);
}
/** A button with handlers (button() in @forspring/ui/html draws the same markup, D-161). `type` is 'button' unless given.
 *  `className` goes after the kit's classes, `ref` is a prop (React 19), data-* and aria-* reach the <button>. */
export function ActionButton(props) {
    const { children, variant, size, iconOnly, busy, className, onClick, type, ...rest } = props;
    return createElement('button', {
        ...rest,
        className: buttonClasses(variant, size, iconOnly, className),
        type: type ?? 'button',
        'aria-busy': busy ? 'true' : undefined,
        onClick: (e) => {
            if (busy)
                return e.preventDefault();
            onClick?.(e);
        },
    }, busy ? createElement('span', { className: 'spinner', 'aria-hidden': 'true' }) : null, children);
}
