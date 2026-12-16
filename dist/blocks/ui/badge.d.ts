import { type ComponentPropsWithRef, type ReactElement } from 'react';
export type ShadcnBadgeVariant = 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive';
export type BadgeProps = ComponentPropsWithRef<'span'> & {
    variant?: ShadcnBadgeVariant;
};
export declare function Badge(props: BadgeProps): ReactElement;
