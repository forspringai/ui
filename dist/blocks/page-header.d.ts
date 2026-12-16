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
};
export declare function PageHeader(props: PageHeaderProps): ReactElement;
