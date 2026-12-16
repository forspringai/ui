import { type ReactElement, type ReactNode } from 'react';
export type NavItem = {
    label: string;
    href: string;
    /** The page the person is on: aria-current="page". */
    current?: boolean;
    /** A count shown in a badge after the label (the caller formatted nothing: it is a number). */
    count?: number;
    /** Not available now: drawn muted, announced as disabled, not a link. */
    disabled?: boolean;
    /** An optional icon before the label (an <Icon /> or an svg). It is decoration: the label names the link. */
    icon?: ReactNode;
};
export type NavGroup = {
    /** The group's visible heading; it names the group for assistive tech. */
    label?: string;
    items: NavItem[];
};
export type NavTabsProps = {
    /** The nav's accessible name ("Settings sections"). */
    label: string;
    items: NavItem[];
};
/** A row of route links with the current one underlined. Scrolls sideways on a phone; its padding keeps the focus ring whole. */
export declare function NavTabs(props: NavTabsProps): ReactElement;
export type NavBarProps = {
    label: string;
    items: NavItem[];
    /** The right-hand end: a few buttons or a search. Below it on a phone. */
    actions?: ReactNode;
};
/** The app's secondary horizontal bar of links, with an optional actions slot at the right. */
export declare function NavBar(props: NavBarProps): ReactElement;
export type SideNavProps = {
    label: string;
    /** The words of the disclosure button a phone shows instead of the list ("Menu"). */
    menuLabel: string;
    /** Links before the groups, with no heading. */
    items?: NavItem[];
    groups?: NavGroup[];
};
/**
 * Vertical nav with optional groups. At 561 px and wider the list is always shown; on a phone it folds under a disclosure
 * button (native details/summary, no script), closed until opened. The wide layout shows the closed details' content with
 * `::details-content`, so a browser without it keeps the list folded: the button then works on every width.
 */
export declare function SideNav(props: SideNavProps): ReactElement;
