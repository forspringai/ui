import { type ReactElement, type ReactNode } from 'react';
import { type ShadcnButtonSize, type ShadcnButtonVariant } from './ui/button.ts';
export type ActionOffer = 'legal' | 'refused' | 'hidden';
export type ActionButtonLang = 'da' | 'en';
export type ActionButtonState = {
    step: 'idle';
} | {
    step: 'dry';
} | {
    step: 'confirm';
    preview: ReactNode;
} | {
    step: 'commit';
    preview: ReactNode;
} | {
    step: 'error';
    phase: 'dry' | 'commit';
    message: string;
    preview?: ReactNode;
} | {
    step: 'done';
};
export type ActionButtonProps = {
    /** The action's name, as the button says it: "Approve order". */
    label: string;
    offer: ActionOffer;
    /** The refusal's words, under the button when `offer` is `refused`. */
    reason?: string;
    lang?: ActionButtonLang;
    /** The dry run: what would happen. Its result is the preview. Without it a press goes straight to the confirm step. */
    onDry?: () => ReactNode | Promise<ReactNode>;
    /** The commit. A thrown error or a rejection is the failure's words. */
    onCommit?: () => void | Promise<void>;
    variant?: ShadcnButtonVariant;
    size?: ShadcnButtonSize;
    commitLabel?: string;
    cancelLabel?: string;
    initialState?: ActionButtonState;
    className?: string;
};
export declare function ActionButton(props: ActionButtonProps): ReactElement | null;
