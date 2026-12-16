import { type ReactElement } from 'react';
export type CalendarLang = 'da' | 'en';
export type CalendarEvent = {
    id: string;
    title: string;
    /** The first day, "YYYY-MM-DD". */
    start: string;
    /** The last day, "YYYY-MM-DD", when the event runs over more than one; it shows on each day. */
    end?: string;
    /** The time as the caller wants it read ("09:00", "09:00 to 10:30"); no time is an all-day event. */
    time?: string;
    /** A link to the event; without it the event is a button that calls `onEvent`. */
    href?: string;
};
export type CalendarGridProps = {
    lang?: CalendarLang;
    view?: 'month' | 'week';
    /** The selected day. The month or week shown is the one it is in. */
    date: string;
    /** Today, "YYYY-MM-DD", from the app: the block never reads the clock. */
    today: string;
    events?: CalendarEvent[];
    /** Events shown in a day's cell before "+N more"; 3 by default. */
    maxPerDay?: number;
    onDate?: (date: string) => void;
    onEvent?: (event: CalendarEvent) => void;
};
export declare function CalendarGrid(props: CalendarGridProps): ReactElement;
