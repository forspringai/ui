import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
export type ShadcnButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
export type ShadcnButtonSize = 'default' | 'sm' | 'lg' | 'icon';
/** The class string for a variant and size: for a link or a router's Link that is drawn as a button. */
export declare function buttonVariants(o?: {
    variant?: ShadcnButtonVariant | undefined;
    size?: ShadcnButtonSize | undefined;
    className?: string | undefined;
}): string;
export type ButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
    variant?: ShadcnButtonVariant;
    size?: ShadcnButtonSize;
    /** The one child element (an <a>, a router's Link) is the button, with no element of ours around it. */
    asChild?: boolean;
    children?: ReactNode;
    /** A data attribute of the block's own (HoldToConfirm's `data-hold`), which createElement's literal check would refuse. */
    [attribute: `data-${string}`]: string | undefined;
};
/** shadcn's Button: `data-slot="button"`, `data-variant` and `data-size`, which shadcn-theme.css reads. */
export declare function Button(props: ButtonProps): ReactElement;
