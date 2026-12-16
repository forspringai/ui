import { type ComponentPropsWithRef, type ReactElement } from 'react';
export type LabelProps = ComponentPropsWithRef<'label'>;
export declare function Label(props: LabelProps): ReactElement;
export type InputProps = ComponentPropsWithRef<'input'>;
export declare function Input(props: InputProps): ReactElement;
export type TextareaProps = ComponentPropsWithRef<'textarea'>;
export declare function Textarea(props: TextareaProps): ReactElement;
export type SelectProps = ComponentPropsWithRef<'select'>;
/** The native select. Its chevron is drawn over the right edge and takes no click. */
export declare function Select(props: SelectProps): ReactElement;
export type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type'>;
/** The platform's checkbox at 20 px with the product accent; the label beside it (FormField) is the 44 px target. */
export declare function Checkbox(props: CheckboxProps): ReactElement;
