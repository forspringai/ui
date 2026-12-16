import { type ReactElement, type ReactNode } from 'react';
export type EmptyStateAction = {
    label: string;
    href: string;
};
export type EmptyStateProps = {
    title: string;
    text?: ReactNode;
    /** An icon above the title. Decoration: the title names the state. */
    icon?: ReactNode;
    /** The way forward, drawn as the default Button. */
    primary?: EmptyStateAction;
    secondary?: EmptyStateAction;
    /** Smaller and borderless, for inside a table or panel. */
    compact?: boolean;
    /** The title's heading level; 2 by default. Pick the one that fits the page's outline. */
    level?: 2 | 3 | 4;
};
export declare function EmptyState(props: EmptyStateProps): ReactElement;
