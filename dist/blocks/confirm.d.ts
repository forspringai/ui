import { type ReactElement, type ReactNode } from 'react';
export type ConfirmDestructiveProps = {
    lang?: 'da' | 'en';
    open: boolean;
    title: string;
    /** What is lost; the dialog's description. */
    body: ReactNode;
    /** A verb that names the thing: "Delete site". */
    confirmLabel: string;
    /** The safe button's words ("Keep site"). */
    cancelLabel: string;
    /** The phrase the person must type, exactly, before the confirm button works. */
    typeToConfirm?: string;
    /** The typed field's label; the default says "Type to confirm" and the phrase. */
    typeToConfirmLabel?: string;
    onConfirm: () => void;
    onCancel: () => void;
    /** The work is running: the confirm button is disabled and the dialog is aria-busy. */
    pending?: boolean;
};
export declare function ConfirmDestructive(props: ConfirmDestructiveProps): ReactElement;
export type HoldToConfirmProps = {
    lang?: 'da' | 'en';
    /** The button's words, a verb that names the thing ("Delete all drafts"). */
    label: ReactNode;
    onConfirm: () => void;
    /** How long to hold, in ms. Default 1500, kept between 800 and 5000. */
    holdMs?: number;
    /** Said by aria-describedby and drawn under the button. Default "Hold to confirm". */
    hint?: string;
    disabled?: boolean;
};
export declare const HOLD_MIN = 800;
export declare const HOLD_MAX = 5000;
/** The hold time a prop asks for, kept in the 800..5000 ms range. */
export declare function clampHold(ms: number | undefined): number;
export declare function HoldToConfirm(props: HoldToConfirmProps): ReactElement;
