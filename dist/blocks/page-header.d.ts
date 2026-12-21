import { type ReactElement, type ReactNode } from 'react';
import { type ShadcnBadgeVariant } from './ui/badge.ts';
import { type ButtonProps } from './ui/button.ts';
/** One action: shadcn's Button props, plus `href` to draw a link (an <a> given the button's classes) instead of a <button>. */
export type PageHeaderAction = Omit<ButtonProps, 'asChild' | 'children'> & {
    label: ReactNode;
    href?: string;
};
export type PageHeaderStatus = {
    /** The word. A status is never colour alone. */
    label: string;
    tone?: ShadcnBadgeVariant;
};
export type PageHeaderProps = {
    /** The page's one h1. */
    title: string;
    lede?: ReactNode;
    /** The way up: the kit's `.back` link. */
    back?: {
        label: string;
        href: string;
    };
    /** The one main action; drawn first, as the kit's .actions does. */
    primary?: PageHeaderAction;
    secondary?: PageHeaderAction[];
    status?: PageHeaderStatus;
    /** One line (D-268): the back link, the title and the actions side by side, the h1 at its small step, the actions a row on a
     *  phone too (each keeps its 44 px). For a page that needs its height, such as a fit page (`data-fit`). */
    compact?: boolean;
};
export declare function PageHeader(props: PageHeaderProps): ReactElement;
