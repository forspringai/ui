import { type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
import { type ConnectPanelOptions } from './connect.ts';
import { type ActionsOptions, type ApprovalOptions, type BarOptions, type ButtonOptions, type ChangedValueOptions, type ConfirmDestructiveOptions, type CutoffOptions, type DialogOptions, type DiffOptions, type ErrorSummaryOptions, type ExplainOptions, type HelpCallbacks, type HelpConfig, type HelpOptions, type HoldToConfirmOptions, type Html, type IconName, type Lang, type MultiComboboxOptions, type PaginationOptions, type ProgressOptions, type RevisionsOptions, type SegmentedOptions, type TableOptions, type ToastOptions, type TooltipOptions } from './html.ts';
import { type ChooseOrgOptions, type NoOrgOptions, type OrgPickerOptions, type RefusedOptions } from './pages.ts';
import { type ButtonVariant } from './react-button.ts';
import type { UiMode } from './ui-mode.ts';
export { ActionButton, type ActionButtonProps, type ButtonVariant } from './react-button.ts';
/** Html with one outer element, as a React element: its attributes as props, the rest as inner HTML. */
export declare function fromHtml(h: Html, key?: string): ReactElement;
/** The help panel's options and the product's callbacks together (D-136): submit, list and capture as props. */
export type HelpProps = HelpOptions & Partial<HelpCallbacks>;
/** The configure() argument for a Help's props: only the callbacks given, so a Help with only `list` never clears a
 *  `submit` the product set elsewhere (configure() sets every key it is handed, undefined too); null when none is given. */
export declare function helpConfigOf(p: Partial<HelpCallbacks> & {
    id?: string | undefined;
}): HelpConfig | null;
/** The bar: wordmark, org switcher, product switcher, help, user menu (bar() in @forspring/ui/html). `help` takes the
 *  product's submit, list and capture too (D-136); put helpScript() (or HELP_SCRIPT) on the page once. */
export declare const Bar: (props: Omit<BarOptions, 'help'> & {
    help?: HelpProps;
}) => ReactElement;
/** The help button and its panel alone (help() in @forspring/ui/html, D-136), for an app's own frame. Its props are
 *  help()'s options and the product's submit, list and capture; put helpScript() (or HELP_SCRIPT) on the page once. */
export declare const Help: (props: HelpProps) => ReactElement;
/** Choose an organisation (chooseOrgPage). The app sets the response status itself, if it has one. */
export declare const ChooseOrg: (props: ChooseOrgOptions) => ReactElement;
/** Choose an organisation at sign-in (orgPicker): one POST form and button per org, no handlers needed. An app's
 *  in-app switcher can draw the same list. */
export declare const OrgPicker: (props: OrgPickerOptions) => ReactElement;
/** No organisation yet (noOrgPage). */
export declare const NoOrg: (props: NoOrgOptions) => ReactElement;
/** A refusal by its reason (refusedPage). */
export declare const Refused: (props: RefusedOptions) => ReactElement;
/** The account not answering (accountUnavailablePage). */
export declare const AccountUnavailable: (props: {
    lang: RefusedOptions['lang'];
    retryHref?: string;
    command?: string;
    ref?: string;
}) => ReactElement;
/** Connect an agent (connectPanel in @forspring/ui/connect, D-19). The tabs need no handlers; for the
 *  copy buttons, put connectScript() (or CONNECT_SCRIPT) on the page once: it listens on the document,
 *  so it works for panels React draws after it has run. */
export declare const ConnectAgent: (props: ConnectPanelOptions) => ReactElement;
/** An action row (actions() in @forspring/ui/html, D-41): the primary first, then the secondary ones,
 *  the destructive one apart at the far end. Give it the buttons as Html, from button() or
 *  dialogTrigger(), as ToastRegion takes its toasts. */
export declare const Actions: (props: ActionsOptions) => ReactElement;
/** A native dialog (dialog() in @forspring/ui/html, D-23). It draws closed: put dialogScript() (or
 *  DIALOG_SCRIPT) on the page once and a trigger with data-dialog-open="<id>", or call showModal() on
 *  the element by its id. The script listens on the document, so dialogs drawn after it ran open too. */
export declare const Dialog: (props: DialogOptions) => ReactElement;
/** The destructive-action confirm (confirmDestructive). The server checks the typed name again. */
export declare const ConfirmDestructive: (props: ConfirmDestructiveOptions) => ReactElement;
/** An agent's request for approval (approval() in @forspring/ui/html, D-24). Approve and reject are
 *  plain POST forms, so it needs no handlers; the product's server decides and redraws it with
 *  `outcome`. */
export declare const Approval: (props: ApprovalOptions) => ReactElement;
/** One choice among a few as a segmented control (segmented() in @forspring/ui/html, D-148): real radios, so it needs no
 *  handlers; put it in a form with a submit. */
export declare const Segmented: (props: SegmentedOptions) => ReactElement;
/** Several choices from a searchable list as a multi-select combobox (multiCombobox(), D-154). The page needs
 *  multiComboboxScript() once; the script changes the drawn markup itself, so render it with a stable key and read the
 *  chosen values from the form (its hidden inputs), not from React state. `onValuesChange(values)` is called with the whole chosen
 *  set, in order, after each change (the `ui:multi-combobox-change` event, D-185); the component stays uncontrolled. */
export declare const MultiCombobox: (props: MultiComboboxOptions & {
    onValuesChange?: (values: string[]) => void;
}) => ReactElement;
/** A history of versions (revisions(), D-148): the one in production tagged, the others with a POST form to go back to. */
export declare const Revisions: (props: RevisionsOptions) => ReactElement;
/** A change to fields or text, as the caller computed it (diff()). */
export declare const Diff: (props: DiffOptions) => ReactElement;
/** "Why Spring did this": the agent's steps in a closed details element (explain()). */
export declare const Explain: (props: ExplainOptions) => ReactElement;
/** A table in its scrolling frame, with search, filters, the stated order and paging when given
 *  `controls` (table() in @forspring/ui/html, D-25). The search is a GET form and the rest are links,
 *  so it needs no handlers: the URL is the state, and the server draws the page asked for. */
export declare const Table: (props: TableOptions) => ReactElement;
/** "1–6 af 248" with Previous and Next as links (pagination()). */
export declare const Pagination: (props: PaginationOptions) => ReactElement;
/** The message after a POST and its 303 (toast() in @forspring/ui/html, D-26). Dismiss is a link to
 *  `dismissHref`; put toastScript() (or TOAST_SCRIPT) on the page for an instant dismiss and the
 *  optional auto-hide, which never hides a danger toast. */
export declare const Toast: (props: ToastOptions) => ReactElement;
/** Several toasts stacked at the bottom of the window (toastRegion()); `toasts` is Html from toast(). */
export declare const ToastRegion: (props: {
    lang: Lang;
    toasts: Html | Html[];
    label?: string;
}) => ReactElement;
/** A button and a native popover with a short explanation (tooltip()). It needs no handlers: the
 *  browser opens it from the button. Never the only copy of something a person needs to act. */
export declare const Tooltip: (props: TooltipOptions) => ReactElement;
/** One of the package's icons, inline SVG in currentColor (icon()); aria-hidden unless given a label. */
export declare const Icon: (props: {
    name: IconName;
    label?: string;
}) => ReactElement;
/** A failed submit's summary (errorSummary, D-30): it takes focus when it mounts. Nothing when there
 *  are no errors. */
export declare const ErrorSummary: (props: ErrorSummaryOptions) => ReactElement | null;
/** A button (button() in @forspring/ui/html). With `progress` it is the working-then-done button
 *  (D-53): put buttonScript() (or BUTTON_SCRIPT) on the page once, and send `ui:button-done` on the
 *  button when the work ends. */
export declare const Button: (props: ButtonOptions) => ReactElement;
export type LinkButtonProps = Omit<ComponentPropsWithRef<'a'>, 'href' | 'children'> & {
    variant?: ButtonVariant;
    size?: 'default' | 'small';
    /** The markup system for this link (D-239); unset, setUi()'s default. */
    ui?: UiMode;
} & ({
    iconOnly: true;
    'aria-label': string;
} | {
    iconOnly?: false;
}) & ({
    asChild?: false;
    href: string;
    children?: ReactNode;
}
/** The child is the link (a router's Link, an <a>): it takes `class="button ..."` and the props, and keeps its own
 *  href, so a router's Link is still the router's. */
 | {
    asChild: true;
    href?: undefined;
    children?: ReactElement;
});
/** A link that looks like a button (`<a class="button ...">`, button() with `href`, D-169), for navigation in an app. The href
 *  goes through safeHref as button()'s does. `className` goes after the kit's classes; `ref` is a prop (React 19). With
 *  `asChild` the one child element (a router's Link) is the link, with no element of ours around it. */
export declare function LinkButton(props: LinkButtonProps): ReactElement;
/** A value that just changed (changedValue(), D-53); send `ui:changed` on a node to tint it again. */
export declare const ChangedValue: (props: ChangedValueOptions & {
    children: Html | string | number;
}) => ReactElement;
/** A danger action held for a second on a phone (holdToConfirm(), D-53); needs holdScript(). */
export declare const HoldToConfirm: (props: HoldToConfirmOptions) => ReactElement;
/** A cut-off chip (cutoff(), D-53); countdownScript() keeps it current. */
export declare const Cutoff: (props: CutoffOptions) => ReactElement;
/** An honest progress bar (progress(), D-53): empty at 0, full only at max. */
export declare const Progress: (props: ProgressOptions) => ReactElement;
export { ActionDialog, type ActionDialogProps } from './react-dialog.ts';
export { Menu, MenuItem, type MenuItemProps, type MenuProps, MenuSeparator, MenuTrigger, type MenuTriggerProps, } from './react-menu.ts';
export { ControlledMultiCombobox, type ControlledMultiComboboxProps, } from './react-multi-combobox.ts';
export { Tab, TabList, type TabListProps, TabPanel, type TabPanelProps, type TabProps, Tabs, type TabsProps, } from './react-tabs.ts';
