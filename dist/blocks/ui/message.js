// shadcn/ui's Message (new-york-v4, MIT; the chat parts of June 2026), vendored as source with no runtime dependency: `cn` is a
// join. A conversation row: MessageGroup holds one sender's run, Message is the row (`align` end mirrors it), MessageAvatar,
// MessageContent (the column of header, bubble and footer), MessageHeader and MessageFooter. The classes are Tailwind v4 strings
// over the role names theme.css maps. What the theme owns is left out: shadcn's text-sm and text-xs (the kit's type ladder sets
// the size), and its off-grid gap-2.5 is gap-2 (8 px, the 4 px scale). One kit addition: MessageHeader takes `asChild`, so a
// header can be a `<p>` in a list item (SpringChatPanel). No JSX, as react.ts.
import { createElement } from 'react';
import { slot } from '../../react-button.js';
const join = (...names) => names.filter(Boolean).join(' ');
/** One sender's run of messages, stacked 8 px apart. */
export function MessageGroup(props) {
    const { className, ...rest } = props;
    return createElement('div', {
        ...rest,
        'data-slot': 'message-group',
        className: join('flex min-w-0 flex-col gap-2', className),
    });
}
/** A conversation row: the avatar beside the content; `align="end"` puts both at the end (your own messages). */
export function Message(props) {
    const { align = 'start', className, ...rest } = props;
    return createElement('div', {
        ...rest,
        'data-slot': 'message',
        'data-align': align,
        className: join('group/message relative flex w-full min-w-0 gap-2 data-[align=end]:flex-row-reverse', className),
    });
}
/** The sender's picture or initials, at the foot of the row. */
export function MessageAvatar(props) {
    const { className, ...rest } = props;
    return createElement('div', {
        ...rest,
        'data-slot': 'message-avatar',
        className: join('flex w-fit min-w-8 shrink-0 items-center justify-center self-end overflow-hidden rounded-full bg-muted', className),
    });
}
/** The column of a row: header, bubble, footer and anything under them; in an end row the parts sit at the end. */
export function MessageContent(props) {
    const { className, ...rest } = props;
    return createElement('div', {
        ...rest,
        'data-slot': 'message-content',
        className: join('flex w-full min-w-0 flex-col gap-2 break-words group-data-[align=end]/message:*:data-slot:self-end', className),
    });
}
/** Who and when, one quiet line above the bubble. */
export function MessageHeader(props) {
    const { asChild, className, children, ...rest } = props;
    const own = {
        ...rest,
        'data-slot': 'message-header',
        className: join('flex max-w-full min-w-0 items-center px-3 text-muted-foreground group-has-data-[variant=ghost]/message:px-0', className),
    };
    if (asChild)
        return slot(children, own);
    return createElement('div', own, children);
}
/** One quiet line under the bubble: a version, a delivery state. */
export function MessageFooter(props) {
    const { className, ...rest } = props;
    return createElement('div', {
        ...rest,
        'data-slot': 'message-footer',
        className: join('flex max-w-full min-w-0 items-center px-3 text-muted-foreground group-has-data-[variant=ghost]/message:px-0 group-data-[align=end]/message:justify-end', className),
    });
}
