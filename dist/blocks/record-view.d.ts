import { type ReactElement, type ReactNode } from 'react';
import { type ActionButtonProps } from './action-button.ts';
import { type NavItem } from './nav.ts';
import { type TypedValueKind } from './typed-value.ts';
export type RecordViewLang = 'da' | 'en';
export type RecordFact = {
    label: string;
    /** The kind and value (`{ kind: 'money', value: {...} }`, `{ kind: 'withheld' }`): TypedValue draws it. */
    value: TypedValueKind;
};
export type RecordSection = {
    heading: string;
    /** Facts shown as a list under the heading, before the content. */
    facts?: RecordFact[];
    content?: ReactNode;
    /** Controlled tabs only: the section shows when this tab is the current one. No tab: it always shows. */
    tab?: string;
};
export type RecordOffer = Pick<ActionButtonProps, 'label' | 'offer' | 'reason' | 'onDry' | 'onCommit' | 'variant' | 'commitLabel' | 'cancelLabel'>;
export type RecordTabsLinks = {
    label: string;
    items: NavItem[];
};
export type RecordTabsControlled = {
    label: string;
    items: {
        id: string;
        label: string;
        count?: number;
    }[];
    tab: string;
    onTab: (id: string) => void;
};
export type RecordViewProps = {
    lang?: RecordViewLang;
    /** The record's main facts, in a card of their own. */
    facts?: RecordFact[];
    /** The facts card's heading; "Details" / "Detaljer" when left out. */
    factsHeading?: string;
    sections?: RecordSection[];
    tabs?: RecordTabsLinks | RecordTabsControlled;
    offers?: RecordOffer[];
    /** The sections' heading level; 2 by default. Pick the one that fits the page's outline (the page's h1 is PageHeader's). */
    level?: 2 | 3;
};
export declare function RecordView(props: RecordViewProps): ReactElement;
