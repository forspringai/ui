import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
export type MarkerVariant = 'default' | 'separator' | 'border';
export type MarkerProps = ComponentPropsWithRef<'div'> & {
    variant?: MarkerVariant;
    /** The one child element is the marker, with no element of ours around it. */
    asChild?: boolean;
    children?: ReactNode;
};
export declare function Marker(props: MarkerProps): ReactElement;
export type MarkerIconProps = ComponentPropsWithRef<'span'>;
/** The marker's icon or spinner: decoration, hidden from a screen reader (the content says it). */
export declare function MarkerIcon(props: MarkerIconProps): ReactElement;
export type MarkerContentProps = ComponentPropsWithRef<'span'>;
/** The marker's words. */
export declare function MarkerContent(props: MarkerContentProps): ReactElement;
