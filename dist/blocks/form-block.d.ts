import { type FormEvent, type ReactElement, type ReactNode } from 'react';
export type FormBlockLang = 'da' | 'en';
export type FormBlockError = {
    /** The field's id (its `name` unless a FormField was given an `id`): the summary links to `#field`. */
    field: string;
    message: string;
};
export type FormBlockProps = {
    lang?: FormBlockLang;
    /** Names the form: a fieldset's legend. Without it the fields sit in the form directly. */
    legend?: string;
    /** One line under the legend, before the fields. */
    description?: string;
    /** The summary at the top lists these. It takes focus when the list changes to a new one with errors. */
    errors?: FormBlockError[];
    /** Saving: the buttons are disabled and Save shows its spinner. */
    pending?: boolean;
    saveLabel?: string;
    savingLabel?: string;
    cancelLabel?: string;
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
    /** Draws Cancel when given. */
    onCancel?: () => void;
    id?: string;
    children?: ReactNode;
};
export type FormFieldProps = {
    /** The control's name, and its id unless `id` is given. */
    name: string;
    id?: string;
    label: string;
    /** Always shown, under the control: what a person needs to fill it in. */
    hint?: string;
    /** The error in words; it marks the control invalid and the summary lists it. */
    error?: string;
    /** Says "Required" beside the label and sets aria-required. */
    required?: boolean;
    /** Says "Optional" beside the label. */
    optional?: boolean;
    lang?: FormBlockLang;
    /** The one control: Input, Textarea, Select or Checkbox. It is given id, name and the aria attributes. */
    children: ReactElement;
};
export declare function FormField(props: FormFieldProps): ReactElement;
export declare function FormBlock(props: FormBlockProps): ReactElement;
