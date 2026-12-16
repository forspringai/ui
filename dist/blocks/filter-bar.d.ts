import { type ReactElement } from 'react';
export type FilterOption = {
    value: string;
    label: string;
};
export type FilterControl = {
    name: string;
    label: string;
    options: FilterOption[];
    /** The applied value; the select shows it. */
    value?: string;
};
export type ActiveFilter = {
    /** What the chip says, e.g. "Status: Open". */
    label: string;
    /** The page without this filter. */
    removeHref: string;
};
export type FilterBarProps = {
    lang?: 'da' | 'en';
    /** The form's action (the list's own address). */
    action?: string;
    /** The search field: its label and form name. */
    search?: {
        label: string;
        name?: string;
        defaultValue?: string;
        placeholder?: string;
    };
    /** Up to four; more are not drawn. */
    filters?: FilterControl[];
    active?: ActiveFilter[];
    /** "12 orders", said politely when it changes. */
    count?: string;
    /** The page with nothing applied; the Clear link shows when something is applied. */
    clearHref?: string;
};
export declare function FilterBar(props: FilterBarProps): ReactElement;
