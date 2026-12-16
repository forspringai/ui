import { type ReactElement, type ReactNode } from 'react';
import { type Refusal } from '../refusals.ts';
export type RefusedStateProps = {
    /** The refusal code of src/refusals.ts (role_too_low, product_off, ...). */
    reason: Refusal;
    /** The language of the kit's words. */
    lang: 'da' | 'en';
    /** Replace the kit's heading / explanation / way-forward sentence for this reason. */
    title?: string;
    text?: string;
    fix?: string;
    /** The way forward: a link drawn as a button. */
    action?: {
        label: string;
        href: string;
    };
    /** role="alert" when this replaces a result the person asked for; role="status" otherwise. */
    assertive?: boolean;
    /** Replaces the default icon (a triangle). Decoration: the words carry the meaning. */
    icon?: ReactNode;
};
export declare function RefusedState(props: RefusedStateProps): ReactElement;
