import { type ReactElement, type ReactNode } from 'react';
export type ApprovalStatus = 'pending' | 'approved' | 'declined' | 'expired';
/** One answer. In a server form `action` is the form action this button posts to, `name` and `value` ride with it. */
export type ApprovalAnswer = {
    label: string;
    action?: string;
    name?: string;
    value?: string;
};
export type ApprovalFact = {
    label: string;
    value: ReactNode;
};
export type ApprovalCardProps = {
    lang?: 'da' | 'en';
    title: string;
    summary?: ReactNode;
    /** Who or what asked ("Order assistant"). */
    requestedBy: string;
    /** When, formatted by the caller. */
    requestedAt?: string;
    /** What will change. */
    facts?: ApprovalFact[];
    status: ApprovalStatus;
    approve: ApprovalAnswer;
    decline: ApprovalAnswer;
    /** Handlers: when either is given the answers are buttons with onClick, not a form. */
    onApprove?: () => void;
    onDecline?: (reason?: string) => void;
    /** Asks for a reason with a decline; this is the field's label. The field posts as `declineReasonName` (default `reason`). */
    declineReasonLabel?: string;
    declineReasonName?: string;
    /** Who decided and when, shown on a decided card. */
    decidedBy?: string;
    decidedAt?: string;
    /** The answer is being sent: the buttons are disabled and the card is aria-busy. */
    pending?: boolean;
};
export declare function ApprovalCard(props: ApprovalCardProps): ReactElement;
