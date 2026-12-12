import { type ComponentPropsWithoutRef, type ReactElement, type ReactNode } from 'react';
import { type Lang } from './html.ts';
type Confirm = {
    /** Called when the confirm button is pressed. The dialog stays as `open` says: set it to false here (after the
     *  work, or at once) to close it. */
    onConfirm: () => void;
    /** The confirm button's words, verb first and naming the thing ("Slet tabellen"). The kit has no generic
     *  "Confirm" word: a button that says what it does is the kit's rule (usage.md). */
    confirmLabel: ReactNode;
} | {
    onConfirm?: undefined;
    confirmLabel?: undefined;
};
export type ActionDialogProps = Omit<ComponentPropsWithoutRef<'dialog'>, 'open' | 'title' | 'children' | 'onClose' | 'onCancel'> & Confirm & {
    /** Open (a modal, over an inert page) or closed. The dialog never changes it itself: it asks through onOpenChange. */
    open: boolean;
    /** Called with false on Escape and on the safe action; the parent sets `open`. */
    onOpenChange: (open: boolean) => void;
    /** The question or the task, an h2 (`.dialog-title`); the dialog's accessible name. */
    title: ReactNode;
    /** One sentence under the title, the dialog's description (aria-describedby). */
    description?: ReactNode;
    /** The body (`.dialog-body`): text, a list, fields. Plain text is drawn as a paragraph. */
    children?: ReactNode;
    /** The default words' language; the kit ships Danish and English. */
    lang: Lang;
    /** The safe action's words. Default "Behold" / "Keep" when `destructive`, else "Luk" / "Close". */
    cancelLabel?: ReactNode;
    /** A choice that loses something: the confirm is the kit's danger button and the dialog an alertdialog described by
     *  its body, so a screen reader reads what is lost with the title (confirmDestructive's rules). */
    destructive?: boolean;
    /** The confirm's work is running: the confirm button is busy (aria-busy, the spinner, a press does nothing). */
    busy?: boolean;
};
/**
 * A controlled modal dialog in the kit's markup: `<dialog class="dialog">` with the `.dialog-title` h2, the
 * `.dialog-body` and the `.dialog-actions` footer, the safe action first (ghost, focused when it opens) and the confirm
 * after it. It opens with showModal() when `open` turns true and closes when it turns false. Escape asks the parent
 * (onOpenChange(false)); a click on the backdrop does nothing (a choice is left by a button or Escape, never a stray
 * click, D-23). On close focus goes back to the element that had it when the dialog opened, and the forms inside are
 * reset. Every other prop (id, className after `dialog`, data-*) goes on the <dialog>.
 */
export declare function ActionDialog(props: ActionDialogProps): ReactElement;
export {};
