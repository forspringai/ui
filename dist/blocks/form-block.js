// FormBlock (epic doz, BLOCK 4): a form on shadcn's field parts and the kit's form rhythm. FormBlock is the form: an optional
// fieldset with its legend, an error summary at the top that links to each field, the fields, and the save bar at the form's end
// (Save and Cancel; not sticky). FormField is one field: its label, the control, a hint and an error, wired with aria-describedby
// and aria-invalid, and the error in words with an icon, never colour alone. The rhythm is the kit's tokens as spacing classes:
// 16 px between fields (`--rhythm-stack`), 8 px from a label to its control (`--rhythm-field`), 4 px from the control to its hint
// or error (`--rhythm-help`); ui-audit's form-rhythm measures them. While `pending` the buttons are disabled and Save shows a
// spinner with its working words in the width the idle words already hold, so nothing moves. No JSX, as react.ts.
import { Children, cloneElement, createElement, Fragment, isValidElement, useEffect, useId, } from 'react';
import { ErrorSummary, Icon } from '../react.js';
import { Button } from './ui/button.js';
import { Checkbox, Label } from './ui/field.js';
import { pendingLabel } from './ui/spinner.js';
const WORDS = {
    en: {
        save: 'Save',
        saving: 'Saving',
        cancel: 'Cancel',
        required: 'Required',
        optional: 'Optional',
    },
    da: {
        save: 'Gem',
        saving: 'Gemmer',
        cancel: 'Annuller',
        required: 'Påkrævet',
        optional: 'Valgfri',
    },
};
export function FormField(props) {
    const { name, label, hint, error, required, optional, children } = props;
    const lang = props.lang ?? 'en';
    const id = props.id ?? name;
    const hintId = hint ? `${id}-hint` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const described = [hintId, errorId].filter(Boolean).join(' ') || undefined;
    const child = Children.only(children);
    const inline = isValidElement(child) && child.type === Checkbox;
    const control = cloneElement(child, {
        id,
        name,
        'aria-describedby': described,
        'aria-invalid': error ? 'true' : undefined,
        'aria-required': required ? 'true' : undefined,
    });
    const word = required ? WORDS[lang].required : optional ? WORDS[lang].optional : null;
    const labelEl = createElement(Label, { htmlFor: id, className: inline ? 'flex min-h-11 flex-1 items-center' : undefined }, label, word
        ? createElement('span', { className: 'ms-2 font-normal text-muted-foreground' }, word)
        : null);
    const notes = [
        hint
            ? createElement('p', { key: 'h', id: hintId, className: 'mt-1 text-content-small text-muted-foreground' }, hint)
            : null,
        error
            ? createElement('p', { key: 'e', id: errorId, className: 'mt-1 text-content-small text-destructive' }, 
            // The icon is inline in the words, on their baseline, so a wrapped error keeps it beside its first line.
            createElement('span', { className: 'me-2', 'aria-hidden': 'true' }, createElement(Icon, { name: 'alert-triangle' })), error)
            : null,
    ];
    return createElement('div', { 'data-slot': 'form-field', className: 'flex flex-col' }, inline
        ? createElement('div', { className: 'flex items-center gap-3' }, control, labelEl)
        : [
            createElement('div', { key: 'l', className: 'mb-2' }, labelEl),
            createElement('div', { key: 'c' }, control),
        ], inline ? createElement('div', { className: 'ps-8' }, notes) : notes);
}
export function FormBlock(props) {
    const { legend, description, errors = [], pending, onSubmit, onCancel, children } = props;
    const lang = props.lang ?? 'en';
    const w = WORDS[lang];
    const own = useId();
    const id = props.id ?? own;
    const summaryId = `${id}-errors`;
    // Focus goes to the summary when a failed save brings a new list of errors (a person finds out what to fix before anything else).
    const key = errors.map((e) => `${e.field}:${e.message}`).join('|');
    useEffect(() => {
        if (key)
            document.getElementById(summaryId)?.focus();
    }, [key, summaryId]);
    const fields = createElement('div', { className: 'flex flex-col gap-4' }, children);
    const body = legend
        ? createElement('fieldset', { className: 'm-0 min-w-0 border-0 p-0' }, createElement('legend', { className: 'mb-2 p-0 font-semibold text-foreground' }, legend), description
            ? createElement('p', { className: 'mb-4 text-muted-foreground' }, description)
            : null, fields)
        : [
            description
                ? createElement('p', { key: 'd', className: 'text-muted-foreground' }, description)
                : null,
            createElement(Fragment, { key: 'f' }, fields),
        ];
    return createElement('form', {
        id,
        noValidate: true,
        'aria-busy': pending ? 'true' : undefined,
        'data-slot': 'form-block',
        className: 'flex flex-col gap-4',
        onSubmit: (e) => {
            if (pending)
                return e.preventDefault();
            if (onSubmit) {
                e.preventDefault();
                onSubmit(e);
            }
        },
    }, errors.length > 0
        ? createElement('div', { 'data-forspring-ui': '', 'data-slot': 'form-errors' }, createElement(ErrorSummary, { lang, errors, id: summaryId }))
        : null, body, createElement('div', { 'data-slot': 'form-actions', className: 'flex flex-wrap items-center gap-2' }, createElement(Button, { type: 'submit', disabled: pending ?? false }, pendingLabel(props.saveLabel ?? w.save, `${props.savingLabel ?? w.saving}…`, Boolean(pending))), onCancel
        ? createElement(Button, { variant: 'outline', disabled: pending ?? false, onClick: onCancel }, props.cancelLabel ?? w.cancel)
        : null));
}
