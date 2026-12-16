import { type ReactElement } from 'react';
import { type ShadcnBadgeVariant } from './ui/badge.ts';
export type StatDelta = {
    text: string;
    tone: 'up' | 'down' | 'flat';
};
export type Stat = {
    label: string;
    /** Already formatted by the caller ("1.248", "42 %", "3,4 mio. kr."). */
    value: string;
    hint?: string;
    delta?: StatDelta;
    /** A status word beside the label (a badge); never colour alone. */
    status?: {
        label: string;
        tone?: ShadcnBadgeVariant;
    };
};
export type StatStripProps = {
    /** 2 to 6 stats. */
    stats: Stat[];
    /** Language of the three hidden direction words. */
    lang?: 'da' | 'en';
};
export declare function StatStrip(props: StatStripProps): ReactElement;
