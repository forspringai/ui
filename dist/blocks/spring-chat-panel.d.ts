import { type ReactElement, type ReactNode } from 'react';
import { type ApprovalCardProps } from './approval-card.ts';
export type ChatMessage = {
    id: string;
    from: 'you' | 'spring';
    /** What was said. Plain text or nodes; the block never reads it as markup. */
    text: ReactNode;
    /** When, formatted by the caller ("3 h ago"). */
    at?: string;
    /** One quiet line under the text ("Version 14 to 15"). */
    note?: string;
    /** A slot under the text: a card of changed files, a link. */
    extra?: ReactNode;
    /** The message asks for a yes or no: the card is drawn under the text, in the log. */
    approval?: ApprovalCardProps;
};
export type SpringChatPanelProps = {
    lang?: 'da' | 'en';
    /** The panel's heading; the kit's words when left out. */
    title?: string;
    /** The heading level of the title; 2 by default. */
    level?: 2 | 3 | 4;
    messages: ChatMessage[];
    /** The text of a message, when the person sends it. The composer clears itself. */
    onSend: (text: string) => void;
    /** Spring is working on the last message: a line in the log, Send is busy. */
    pending?: boolean;
    /** Something went wrong: the words, shown as an alert under the composer. */
    error?: string;
    /** The Try again button of the error. */
    onRetry?: () => void;
    maxLength?: number;
};
export declare function SpringChatPanel(props: SpringChatPanelProps): ReactElement;
