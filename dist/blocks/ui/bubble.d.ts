import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
export type BubbleVariant = 'default' | 'secondary' | 'muted' | 'outline' | 'ghost' | 'destructive';
export type BubbleGroupProps = ComponentPropsWithRef<'div'>;
/** Bubbles of one turn, stacked 8 px apart. */
export declare function BubbleGroup(props: BubbleGroupProps): ReactElement;
export type BubbleProps = ComponentPropsWithRef<'div'> & {
    variant?: BubbleVariant;
    align?: 'start' | 'end';
};
/** The message surface: at most 80 % of the row (a ghost bubble takes the whole row), at the end when `align="end"`. */
export declare function Bubble(props: BubbleProps): ReactElement;
export type BubbleContentProps = ComponentPropsWithRef<'div'> & {
    /** The one child element (a button, a link) is the box, with no element of ours around it. */
    asChild?: boolean;
    children?: ReactNode;
};
/** The painted box: the text, 12 px in and 8 px down, wrapping a long word. */
export declare function BubbleContent(props: BubbleContentProps): ReactElement;
