import { type ReactElement } from 'react';
export type TypedValueLang = 'da' | 'en';
export type MoneyValue = {
    amount: number | string;
    currency: string;
};
export type FileValue = {
    name: string;
    size?: number;
    href?: string;
};
/** The kind and its value. `null` (or an empty string) is the empty value of any kind but `withheld`. */
export type TypedValueKind = {
    kind: 'money';
    value: MoneyValue | null | undefined;
} | {
    kind: 'date';
    value: string | number | Date | null | undefined;
} | {
    kind: 'datetime';
    value: string | number | Date | null | undefined;
    timeZone?: string;
} | {
    kind: 'number';
    value: number | string | null | undefined;
    maximumFractionDigits?: number;
} | {
    kind: 'file';
    value: FileValue | null | undefined;
} | {
    kind: 'text';
    value: string | null | undefined;
} | {
    kind: 'boolean';
    value: boolean | null | undefined;
}
/** No value field: a withheld value is not sent, so it cannot be shown, and its length cannot leak. */
 | {
    kind: 'withheld';
};
export type TypedValueProps = TypedValueKind & {
    lang?: TypedValueLang;
    className?: string;
};
export declare function TypedValue(props: TypedValueProps): ReactElement;
