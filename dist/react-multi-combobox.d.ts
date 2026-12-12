import { type ReactElement } from 'react';
import { type MultiComboboxOptions } from './html.ts';
export type ControlledMultiComboboxProps = Omit<MultiComboboxOptions, 'selected' | 'help'> & {
    /** The chosen values, in order of choice. Unknown ones and repeats are dropped, and at most `max` are kept. */
    value: string[];
    /** Asked for a change: the next chosen values, in order of choice. The component draws only what `value` says. */
    onValueChange: (value: string[]) => void;
    /** A line under the field, the input's description (multiCombobox()'s `help`). */
    hint?: string;
};
/** Several choices from a searchable list as a multi-select combobox, controlled (D-154): `value` and `onValueChange`. It draws
 *  what multiCombobox() draws, so it needs no multiComboboxScript(); the keys, the filter, the limit and the status words are
 *  the script's model. A blank label is drawn as the value (`mc-option-unnamed`), as there. */
export declare function ControlledMultiCombobox(props: ControlledMultiComboboxProps): ReactElement;
