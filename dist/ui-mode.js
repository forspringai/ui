// The button markup system (D-239): 'kit' draws the kit's classes (`<button class="small ghost">`, `<a class="button ...">`),
// 'barecn' draws barecn/Basecoat's (`<button class="btn" data-variant="ghost" data-size="sm">`). Module state, so the
// default is per JS realm: a Worker calls setUi() once at module start. A per-call `ui` option overrides it. This file
// imports nothing, so react-button.ts can load it alone.
let current = 'kit';
/** The process-wide default for the markup helpers (buttons only so far). A Worker sets it once at module start. */
export function setUi(mode) {
    if (mode !== 'kit' && mode !== 'barecn')
        throw new Error(`setUi: 'kit' or 'barecn', not ${String(mode)}`);
    current = mode;
}
/** The default now. */
export const getUi = () => current;
const VARIANT = {
    secondary: 'secondary',
    ghost: 'ghost',
    danger: 'destructive',
    critical: 'destructive',
    warning: 'warning',
    success: 'success',
};
/** The barecn class and data-* attributes for a button spec: class `btn` (+ `wide`, + kept classes), data-variant, data-size. */
export function barecnButton(s) {
    const named = s.variant && s.variant !== 'primary' ? VARIANT[s.variant] : undefined;
    const variant = s.iconOnly ? (named ?? 'ghost') : named;
    const size = s.iconOnly ? 'icon' : s.small ? 'sm' : undefined;
    return {
        class: ['btn', s.wide && 'wide', ...(s.keep ?? [])].filter(Boolean).join(' '),
        'data-variant': variant,
        'data-size': size,
    };
}
