import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
export type MenuProps = {
    /** Whether the menu is open. The Menu is controlled: it asks for a change through onOpenChange and draws what it is given. */
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Called with a MenuItem's `value` when a person chooses it (click, Enter or Space); the menu then closes. */
    onSelect?: (value: string) => void;
    /** One MenuTrigger, then the MenuItems and MenuSeparators, all direct children. */
    children?: ReactNode;
    /** Classes after `menu-panel` on the panel. */
    className?: string;
};
/**
 * A menu button and its menu. The trigger carries aria-haspopup, aria-expanded and aria-controls; the panel is role="menu",
 * named by the trigger. Opening moves focus to the first item (ArrowUp on the trigger: the last); ArrowUp and ArrowDown move
 * through the items and wrap, Home and End go to the ends, a letter goes to the next item that starts with it. Escape
 * closes and puts focus back on the trigger, as choosing an item does; Tab closes and moves on from the trigger; a press
 * outside closes and leaves focus where the press put it.
 */
export declare function Menu(props: MenuProps): ReactElement;
export type MenuTriggerProps = Omit<ComponentPropsWithRef<'button'>, 'type'> & {
    children?: ReactNode;
};
/** The button that opens the menu. Its classes are the kit's button classes (`ghost` unless given: a row's "..." is
 *  `ghost small icon-only row-menu` with an aria-label). Click, Enter and Space toggle the menu; ArrowDown opens it on the
 *  first item and ArrowUp on the last. */
export declare function MenuTrigger(props: MenuTriggerProps): ReactElement;
type ItemCommon = {
    /** What onSelect is called with. */
    value: string;
    children?: ReactNode;
    /** Loses something (delete, remove): drawn in the danger colour. Put it last, after a MenuSeparator. */
    destructive?: boolean;
    /** Shown and reached with the arrows, but choosing it does nothing (aria-disabled, as the menu pattern asks). Say why
     *  somewhere a person can read it; the kit would rather leave a thing out than show it dead (docs/usage.md). */
    disabled?: boolean;
};
export type MenuItemProps = (ItemCommon & Omit<ComponentPropsWithRef<'button'>, 'type' | 'value' | 'disabled'> & {
    href?: undefined;
}) | (ItemCommon & Omit<ComponentPropsWithRef<'a'>, 'href'> & {
    href: string;
});
/** One row of the menu: a real `<button>`, or an `<a>` when given `href` (it goes somewhere). role="menuitem", out of the
 *  Tab order (the menu moves focus with the arrows). */
export declare function MenuItem(props: MenuItemProps): ReactElement;
/** A line between groups of items (role="separator"); not focusable. */
export declare function MenuSeparator(): ReactElement;
export {};
