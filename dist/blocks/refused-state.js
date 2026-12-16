// RefusedState (epic doz, batch 3): what an app shows in place of an action or a page that was refused (a permission, a plan, a
// missing role, an off switch). The words are the kit's own (src/refusals.ts, hub D-99): the title, the text and the fix of the
// reason, in Danish or English, so an app never rewords a refusal; props can override title and text. It is the kit's `.notice`
// (warning tone) with an icon, so a refusal is never colour alone. The way forward is a Button link. It is a status; it is an
// alert only when it replaces a result the person asked for (`assertive`). No JSX.
import { createElement } from 'react';
import { Icon } from '../react.js';
import { REFUSALS } from '../refusals.js';
import { Button } from './ui/button.js';
export function RefusedState(props) {
    const { reason, lang, action, assertive = false } = props;
    const words = REFUSALS[reason][lang];
    const title = props.title ?? words.title;
    const text = props.text ?? words.text;
    const fix = props.fix ?? words.fix;
    return createElement('div', {
        className: 'notice warning',
        role: assertive ? 'alert' : 'status',
        'data-slot': 'refused-state',
        'data-reason': reason,
        // The kit's words are in `lang`: the block marks them, so a page in the other language still reads right.
        lang,
    }, props.icon
        ? createElement('span', { className: 'icon', 'aria-hidden': true }, props.icon)
        : createElement(Icon, { name: 'alert-triangle' }), createElement('div', { className: 'notice-body' }, createElement('div', { className: 'notice-title' }, title), createElement('p', null, text), fix ? createElement('p', null, fix) : null), action
        ? createElement(Button, { asChild: true, variant: 'outline', className: 'max-[560px]:w-full' }, createElement('a', { href: action.href }, action.label))
        : null);
}
