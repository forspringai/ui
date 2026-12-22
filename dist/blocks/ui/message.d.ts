import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
export type MessageAlign = 'start' | 'end';
export type MessageGroupProps = ComponentPropsWithRef<'div'>;
/** One sender's run of messages, stacked 8 px apart. */
export declare function MessageGroup(props: MessageGroupProps): ReactElement;
export type MessageProps = ComponentPropsWithRef<'div'> & {
    align?: MessageAlign;
};
/** A conversation row: the avatar beside the content; `align="end"` puts both at the end (your own messages). */
export declare function Message(props: MessageProps): ReactElement;
export type MessageAvatarProps = ComponentPropsWithRef<'div'>;
/** The sender's picture or initials, at the foot of the row. */
export declare function MessageAvatar(props: MessageAvatarProps): ReactElement;
export type MessageContentProps = ComponentPropsWithRef<'div'>;
/** The column of a row: header, bubble, footer and anything under them; in an end row the parts sit at the end. */
export declare function MessageContent(props: MessageContentProps): ReactElement;
export type MessageHeaderProps = ComponentPropsWithRef<'div'> & {
    /** The one child element (a `<p>`) is the header, with no element of ours around it. A kit addition. */
    asChild?: boolean;
    children?: ReactNode;
};
/** Who and when, one quiet line above the bubble. */
export declare function MessageHeader(props: MessageHeaderProps): ReactElement;
export type MessageFooterProps = ComponentPropsWithRef<'div'>;
/** One quiet line under the bubble: a version, a delivery state. */
export declare function MessageFooter(props: MessageFooterProps): ReactElement;
