import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
export type TabsProps = Omit<ComponentPropsWithRef<'div'>, 'onChange' | 'defaultValue'> & {
    /** The chosen tab's value. Tabs is controlled: it asks for a change through onValueChange and draws what it is given. */
    value: string;
    onValueChange: (value: string) => void;
    /** A TabList of Tabs, then a TabPanel per Tab. */
    children?: ReactNode;
};
/** Tabs: a TabList and its TabPanels, matched by `value`. Classes after `tabs` on the wrapper with `className`. */
export declare function Tabs(props: TabsProps): ReactElement;
export type TabListProps = Omit<ComponentPropsWithRef<'div'>, 'role'> & {
    children?: ReactNode;
} & ({
    'aria-label': string;
} | {
    'aria-labelledby': string;
});
/**
 * The tab row, role="tablist", named by `aria-label` or `aria-labelledby`. The arrows move to the previous or next tab
 * and choose it at once (automatic activation), wrapping at the ends and following the page's direction; Home and End go
 * to the first and the last. Only the chosen tab is in the Tab order. The row never wraps: on a narrow screen it scrolls
 * sideways, and the focused tab scrolls into view.
 */
export declare function TabList(props: TabListProps): ReactElement;
export type TabProps = Omit<ComponentPropsWithRef<'button'>, 'type' | 'value' | 'role'> & {
    value: string;
    children?: ReactNode;
};
/** One tab: a real `<button>`, role="tab", aria-selected and aria-controls its panel. */
export declare function Tab(props: TabProps): ReactElement;
export type TabPanelProps = Omit<ComponentPropsWithRef<'div'>, 'role'> & {
    value: string;
    children?: ReactNode;
};
/** The panel of the Tab with the same value: role="tabpanel", named by its tab, in the Tab order (it may hold no control).
 *  Every panel is drawn, so each tab's aria-controls names an element, and keeps what it holds (a half-filled form) while
 *  another tab is chosen; only the chosen one shows. A panel that is costly to draw can draw its children on its own
 *  condition. */
export declare function TabPanel(props: TabPanelProps): ReactElement;
