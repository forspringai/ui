import { type ReactElement } from 'react';
export type ToastTone = 'default' | 'success' | 'warning' | 'error';
export type ToastAction = {
    label: string;
    onClick?: () => void;
    href?: string;
};
export type ToastData = {
    id: string;
    message: string;
    tone?: ToastTone;
    action?: ToastAction;
    /** How long it stays. An undo toast (one with an action) stays at least 8000 ms. Default 5000, 8000 with an action. */
    durationMs?: number;
};
export type ToastRegionProps = {
    lang?: 'da' | 'en';
    toasts: ToastData[];
    onDismiss: (id: string) => void;
    /** The region's accessible name. */
    label?: string;
    /** 'fixed' (default) floats over the page; 'inline' draws in the flow (for a preview or a test). */
    placement?: 'fixed' | 'inline';
};
export declare const UNDO_MIN_MS = 8000;
/** How long a toast stays: an undo toast never under 8 s. */
export declare function toastDuration(t: Pick<ToastData, 'durationMs' | 'action'>): number;
export declare function ToastRegion(props: ToastRegionProps): ReactElement;
