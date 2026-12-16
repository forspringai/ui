// The stateful React button (D-169): a real component with handlers, a ref and passthrough props, drawing the
// same classes and attributes as button() in html.ts (the test compares them). It is a file of its own that imports
// only React, so the browser test can load it alone. No JSX, as react.ts.
import { Children, cloneElement, createElement, isValidElement, version, } from 'react';
import { barecnButton, getUi } from './ui-mode.js';
/** The classes after `button` or on a bare <button>, in button()'s order: variant, small, icon-only. */
export function buttonClasses(variant, size, iconOnly, className) {
    const v = variant === 'secondary' ? 'ghost' : variant;
    return ([v && v !== 'primary' && v, size === 'small' && 'small', iconOnly && 'icon-only', className]
        .filter(Boolean)
        .join(' ') || undefined);
}
/** The barecn `className` and data-* props (D-188), or undefined in kit mode. `secondary` is barecn's own secondary here
 *  (in kit mode it is the ghost). */
export function barecnProps(ui, variant, size, iconOnly, className) {
    if ((ui ?? getUi()) !== 'barecn')
        return undefined;
    const b = barecnButton({ variant, small: size === 'small', iconOnly, keep: [className] });
    return { className: b.class, 'data-variant': b['data-variant'], 'data-size': b['data-size'] };
}
/** React 19 passes a ref as a prop; 18 keeps it on the element (reading element.ref on 19 warns). */
const PROP_REF = Number(version.split('.')[0]) >= 19;
function setRef(ref, node) {
    if (typeof ref === 'function')
        ref(node);
    else if (ref)
        ref.current = node;
}
/**
 * Radix Slot's merge, for `asChild`: `own` (what the component would put on its element) onto the one child element.
 * The child's own props win, apart from these: its className goes after ours, its style over ours, both refs get the
 * node, and an on* handler runs the child's first, then ours unless the child called preventDefault(). `block` makes a
 * press do nothing (busy, or disabled on an element that has no disabled attribute): no handler runs and the default
 * (a link's navigation, a router's) is prevented. `before` goes in front of the child's own children (the spinner).
 */
export function slot(children, own, o = {}) {
    const child = Children.only(children);
    if (!isValidElement(child))
        throw new Error('asChild: give one element as the child');
    const cp = child.props;
    const merged = { ...own };
    for (const [k, v] of Object.entries(cp)) {
        if (k === 'children' || k === 'ref')
            continue;
        const mine = own[k];
        if (/^on[A-Z]/.test(k) && typeof v === 'function' && typeof mine === 'function') {
            merged[k] = (e, ...rest) => {
                v(e, ...rest);
                if (!e?.defaultPrevented)
                    mine(e, ...rest);
            };
        }
        else if (k === 'className') {
            merged[k] = [mine, v].filter(Boolean).join(' ') || undefined;
        }
        else if (k === 'style') {
            merged[k] = { ...mine, ...v };
        }
        else
            merged[k] = v;
    }
    if (o.block) {
        // A blocked press runs nothing, the child's handler included, and stops the default: a link does not navigate.
        merged.onClick = (e) => e.preventDefault();
    }
    const childRef = (PROP_REF ? cp.ref : child.ref);
    const ownRef = own.ref;
    if (childRef && ownRef)
        merged.ref = (node) => {
            setRef(ownRef, node);
            setRef(childRef, node);
        };
    else
        merged.ref = childRef ?? ownRef;
    if (merged.ref === undefined)
        delete merged.ref;
    return o.before === undefined
        ? cloneElement(child, merged)
        : cloneElement(child, merged, o.before, cp.children);
}
const spinner = () => createElement('span', { className: 'spinner', 'aria-hidden': 'true' });
/** A button with handlers (button() in @forspring/ui/html draws the same markup, D-169). `type` is 'button' unless given.
 *  `className` goes after the kit's classes, `ref` is a prop (React 19), data-* and aria-* reach the <button>. With `asChild`
 *  the child element is the button: a <button> keeps button()'s markup, anything else (an <a>, a router Link) takes
 *  `class="button ..."` as button() with `href` does, and `disabled` on it is aria-disabled with the press stopped. */
export function ActionButton(props) {
    const { children, variant, size, iconOnly, busy, className, onClick, type, asChild, ui, ...rest } = props;
    const bc = barecnProps(ui, variant, size, iconOnly, className);
    const classes = bc ? bc.className : buttonClasses(variant, size, iconOnly, className);
    const data = bc ? { 'data-variant': bc['data-variant'], 'data-size': bc['data-size'] } : {};
    if (asChild) {
        const child = Children.only(children);
        const isButton = isValidElement(child) && child.type === 'button';
        const { disabled, ...more } = rest;
        const own = {
            ...more,
            ...data,
            className: bc || isButton ? classes : classes ? `button ${classes}` : 'button',
            'aria-busy': busy ? 'true' : undefined,
            onClick,
        };
        if (isButton) {
            own.type = type ?? child.props.type ?? 'button';
            own.disabled = disabled;
        }
        else if (disabled)
            own['aria-disabled'] = 'true';
        return slot(child, own, {
            block: Boolean(busy || (disabled && !isButton)),
            before: busy ? spinner() : undefined,
        });
    }
    return createElement('button', {
        ...rest,
        ...data,
        className: classes,
        type: type ?? 'button',
        'aria-busy': busy ? 'true' : undefined,
        onClick: (e) => {
            if (busy)
                return e.preventDefault();
            onClick?.(e);
        },
    }, busy ? spinner() : null, children);
}
