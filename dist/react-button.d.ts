import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
import { type UiMode } from './ui-mode.ts';
export type ButtonVariant = 'primary' | 'ghost' | 'secondary' | 'danger' | 'success' | 'warning' | 'critical';
type Common = {
    /** 'secondary' is the kit's ghost: the quiet bordered button is the only secondary look it has (css/components.css). */
    variant?: ButtonVariant;
    size?: 'default' | 'small';
    /** The markup system for this button (D-239): 'barecn' draws `class="btn" data-variant data-size`; unset, setUi()'s default. */
    ui?: UiMode;
};
/** The classes after `button` or on a bare <button>, in button()'s order: variant, small, icon-only. */
export declare function buttonClasses(variant: ButtonVariant | undefined, size: 'default' | 'small' | undefined, iconOnly: boolean | undefined, className: string | undefined): string | undefined;
/** The barecn `className` and data-* props (D-239), or undefined in kit mode. `secondary` is barecn's own secondary here
 *  (in kit mode it is the ghost). */
export declare function barecnProps(ui: UiMode | undefined, variant: ButtonVariant | undefined, size: 'default' | 'small' | undefined, iconOnly: boolean | undefined, className: string | undefined): {
    className: string;
    'data-variant'?: string;
    'data-size'?: string;
} | undefined;
/** An icon-only button has no words, so it must be given a name. */
type IconOnly = {
    iconOnly: true;
    'aria-label': string;
} | {
    iconOnly?: false;
};
/** `asChild`: the one child element (an <a>, a router's Link) is the button: it takes the kit's classes and these props,
 *  with no element of ours around it (Radix Slot's way). Without it, `children` are the button's contents. */
type Child = {
    asChild?: false;
    children?: ReactNode;
} | {
    asChild: true;
    children?: ReactElement;
};
export type ActionButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & Common & IconOnly & Child & {
    /** Working: aria-busy, the kit's spinner before the children, and a press does nothing. The button stays focusable. */
    busy?: boolean;
};
type AnyProps = Record<string, unknown>;
/**
 * Radix Slot's merge, for `asChild`: `own` (what the component would put on its element) onto the one child element.
 * The child's own props win, apart from these: its className goes after ours, its style over ours, both refs get the
 * node, and an on* handler runs the child's first, then ours unless the child called preventDefault(). `block` makes a
 * press do nothing (busy, or disabled on an element that has no disabled attribute): no handler runs and the default
 * (a link's navigation, a router's) is prevented. `before` goes in front of the child's own children (the spinner).
 */
export declare function slot(children: ReactNode, own: AnyProps, o?: {
    block?: boolean;
    before?: ReactNode;
}): ReactElement;
/** A button with handlers (button() in @forspring/ui/html draws the same markup, D-169). `type` is 'button' unless given.
 *  `className` goes after the kit's classes, `ref` is a prop (React 19), data-* and aria-* reach the <button>. With `asChild`
 *  the child element is the button: a <button> keeps button()'s markup, anything else (an <a>, a router Link) takes
 *  `class="button ..."` as button() with `href` does, and `disabled` on it is aria-disabled with the press stopped. */
export declare function ActionButton(props: ActionButtonProps): ReactElement;
export {};
