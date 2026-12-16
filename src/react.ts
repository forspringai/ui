// React wrappers for rich apps (DataSpring's boards, AppSpring): the bar and the standard pages as
// components, drawing exactly the markup of the server-rendered helpers (D-17), so the two can never
// drift. Each one renders the helper's outer element with its inner HTML as dangerouslySetInnerHTML:
// the helpers escape everything they are given, so nothing a person wrote reaches the DOM as markup.
// The menus are details elements and the links plain links, so the bar needs no event handlers.
//
// React is an optional peer dependency; nothing else is imported at run time. No JSX, so this file
// needs no React build step of its own.

import {
  type ComponentPropsWithRef,
  cloneElement,
  createElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
} from 'react'
import { type ConnectPanelOptions, connectPanel } from './connect.ts'
import {
  type ActionsOptions,
  type ApprovalOptions,
  actions,
  approval,
  type BarOptions,
  type ButtonOptions,
  bar,
  button,
  type ChangedValueOptions,
  type ConfirmDestructiveOptions,
  type CutoffOptions,
  changedValue,
  confirmDestructive,
  cutoff,
  type DialogOptions,
  type DiffOptions,
  dialog,
  diff,
  type ErrorSummaryOptions,
  type ExplainOptions,
  errorSummary,
  explain,
  type HelpCallbacks,
  type HelpConfig,
  type HelpOptions,
  type HoldToConfirmOptions,
  type Html,
  help,
  holdToConfirm,
  type IconName,
  icon,
  type Lang,
  type MultiComboboxOptions,
  multiCombobox,
  type PaginationOptions,
  type ProgressOptions,
  pagination,
  progress,
  type RevisionsOptions,
  revisions,
  type SegmentedOptions,
  safeHref,
  segmented,
  type TableOptions,
  type ToastOptions,
  type TooltipOptions,
  table,
  toast,
  toastRegion,
  tooltip,
} from './html.ts'
import {
  accountUnavailablePage,
  type ChooseOrgOptions,
  chooseOrgPage,
  type NoOrgOptions,
  noOrgPage,
  type OrgPickerOptions,
  orgPicker,
  type RefusedOptions,
  refusedPage,
} from './pages.ts'
import { type ButtonVariant, barecnProps, buttonClasses, slot } from './react-button.ts'
import type { UiMode } from './ui-mode.ts'

export { ActionButton, type ActionButtonProps, type ButtonVariant } from './react-button.ts'

const UNESCAPE: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
}
const unescape = (s: string) => s.replace(/&(amp|lt|gt|quot|#39);/g, (e) => UNESCAPE[e]!)

// React names a few attributes in camelCase and warns on the HTML spelling; the bytes it writes are the
// same. The stroke ones are an icon's (D-26). autoFocus is a boolean to React (an empty string draws
// nothing); in an app it focuses the element when it mounts, as the attribute does on a page load.
const PROP: Record<string, string> = {
  class: 'className',
  tabindex: 'tabIndex',
  autofocus: 'autoFocus',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
}

/** Html with one outer element, as a React element: its attributes as props, the rest as inner HTML. */
export function fromHtml(h: Html, key?: string): ReactElement {
  // Attribute names may have a capital: an svg's viewBox.
  const m = /^<([a-z][a-z0-9-]*)((?:\s[a-zA-Z][a-zA-Z0-9-]*="[^"]*")*)>([\s\S]*)<\/\1>$/.exec(
    String(h),
  )
  if (!m) throw new Error('fromHtml: expected a single element')
  const props: Record<string, unknown> = { dangerouslySetInnerHTML: { __html: m[3]! } }
  if (key !== undefined) props.key = key
  for (const a of m[2]!.matchAll(/\s([a-zA-Z][a-zA-Z0-9-]*)="([^"]*)"/g)) {
    const name = PROP[a[1]!] ?? a[1]!
    props[name] = name === 'autoFocus' ? true : unescape(a[2]!)
  }
  return createElement(m[1]!, props)
}

/** The help panel's options and the product's callbacks together (D-136): submit, list and capture as props. */
export type HelpProps = HelpOptions & Partial<HelpCallbacks>

/** The configure() argument for a Help's props: only the callbacks given, so a Help with only `list` never clears a
 *  `submit` the product set elsewhere (configure() sets every key it is handed, undefined too); null when none is given. */
export function helpConfigOf(
  p: Partial<HelpCallbacks> & { id?: string | undefined },
): HelpConfig | null {
  const c: HelpConfig = {}
  if (p.submit) c.submit = p.submit
  if (p.list) c.list = p.list
  if (p.capture) c.capture = p.capture
  if (!c.submit && !c.list && !c.capture) return null
  if (p.id !== undefined) c.id = p.id
  return c
}

/** Gives the help panel the product's callbacks: through window.forspringHelp.configure() when helpScript() (HELP_SCRIPT)
 *  has run, else onto its queue, which the script takes when it runs. The effect's dependencies are the callbacks
 *  themselves, compared by identity: it configures again only when one of them is a new function, so memoise them
 *  (useCallback) or an inline arrow configures on every render. No cleanup: an unmount leaves the callbacks in place
 *  (the next Help replaces them), as taking them away could take a `submit` the product's own script set. */
function useHelp(p: HelpProps | undefined): void {
  const id = p?.id
  const submit = p?.submit
  const list = p?.list
  const capture = p?.capture
  useEffect(() => {
    const c = helpConfigOf({ id, submit, list, capture })
    if (!c) return
    const g = globalThis as {
      forspringHelp?: { configure?: (c: HelpConfig) => void } | HelpConfig[]
    }
    const h = g.forspringHelp
    if (h && !Array.isArray(h) && typeof h.configure === 'function') h.configure(c)
    else (g.forspringHelp = Array.isArray(h) ? h : []).push(c)
  }, [id, submit, list, capture])
}

/** The bar: wordmark, org switcher, product switcher, help, user menu (bar() in @forspring/ui/html). `help` takes the
 *  product's submit, list and capture too (D-136); put helpScript() (or HELP_SCRIPT) on the page once. */
export const Bar = (props: Omit<BarOptions, 'help'> & { help?: HelpProps }): ReactElement => {
  useHelp(props.help)
  return fromHtml(bar(props))
}

/** The help button and its panel alone (help() in @forspring/ui/html, D-136), for an app's own frame. Its props are
 *  help()'s options and the product's submit, list and capture; put helpScript() (or HELP_SCRIPT) on the page once. */
export const Help = (props: HelpProps): ReactElement => {
  useHelp(props)
  return fromHtml(help(props))
}

/** Choose an organisation (chooseOrgPage). The app sets the response status itself, if it has one. */
export const ChooseOrg = (props: ChooseOrgOptions): ReactElement =>
  fromHtml(chooseOrgPage(props).body)

/** Choose an organisation at sign-in (orgPicker): one POST form and button per org, no handlers needed. An app's
 *  in-app switcher can draw the same list. */
export const OrgPicker = (props: OrgPickerOptions): ReactElement => fromHtml(orgPicker(props))

/** No organisation yet (noOrgPage). */
export const NoOrg = (props: NoOrgOptions): ReactElement => fromHtml(noOrgPage(props).body)

/** A refusal by its reason (refusedPage). */
export const Refused = (props: RefusedOptions): ReactElement => fromHtml(refusedPage(props).body)

/** The account not answering (accountUnavailablePage). */
export const AccountUnavailable = (props: {
  lang: RefusedOptions['lang']
  retryHref?: string
  command?: string
  ref?: string
}): ReactElement => fromHtml(accountUnavailablePage(props).body)

/** Connect an agent (connectPanel in @forspring/ui/connect, D-19). The tabs need no handlers; for the
 *  copy buttons, put connectScript() (or CONNECT_SCRIPT) on the page once: it listens on the document,
 *  so it works for panels React draws after it has run. */
export const ConnectAgent = (props: ConnectPanelOptions): ReactElement =>
  fromHtml(connectPanel(props))

/** An action row (actions() in @forspring/ui/html, D-41): the primary first, then the secondary ones,
 *  the destructive one apart at the far end. Give it the buttons as Html, from button() or
 *  dialogTrigger(), as ToastRegion takes its toasts. */
export const Actions = (props: ActionsOptions): ReactElement => fromHtml(actions(props))

/** A native dialog (dialog() in @forspring/ui/html, D-23). It draws closed: put dialogScript() (or
 *  DIALOG_SCRIPT) on the page once and a trigger with data-dialog-open="<id>", or call showModal() on
 *  the element by its id. The script listens on the document, so dialogs drawn after it ran open too. */
export const Dialog = (props: DialogOptions): ReactElement => fromHtml(dialog(props))

/** The destructive-action confirm (confirmDestructive). The server checks the typed name again. */
export const ConfirmDestructive = (props: ConfirmDestructiveOptions): ReactElement =>
  fromHtml(confirmDestructive(props))

/** An agent's request for approval (approval() in @forspring/ui/html, D-24). Approve and reject are
 *  plain POST forms, so it needs no handlers; the product's server decides and redraws it with
 *  `outcome`. */
export const Approval = (props: ApprovalOptions): ReactElement => fromHtml(approval(props))

/** One choice among a few as a segmented control (segmented() in @forspring/ui/html, D-148): real radios, so it needs no
 *  handlers; put it in a form with a submit. */
export const Segmented = (props: SegmentedOptions): ReactElement => fromHtml(segmented(props))

/** Several choices from a searchable list as a multi-select combobox (multiCombobox(), D-154). The page needs
 *  multiComboboxScript() once; the script changes the drawn markup itself, so render it with a stable key and read the
 *  chosen values from the form (its hidden inputs), not from React state. `onValuesChange(values)` is called with the whole chosen
 *  set, in order, after each change (the `ui:multi-combobox-change` event, D-185); the component stays uncontrolled. */
export const MultiCombobox = (
  props: MultiComboboxOptions & { onValuesChange?: (values: string[]) => void },
): ReactElement => {
  const { onValuesChange, ...options } = props
  const root = useRef<Element | null>(null)
  const latest = useRef(onValuesChange)
  latest.current = onValuesChange
  useEffect(() => {
    const el = root.current
    if (!el) return
    const on = (e: Event) => {
      const values = (e as CustomEvent<{ values?: string[] }>).detail?.values
      if (values) latest.current?.([...values])
    }
    el.addEventListener('ui:multi-combobox-change', on)
    return () => el.removeEventListener('ui:multi-combobox-change', on)
  }, [])
  return cloneElement(fromHtml(multiCombobox(options)), { ref: root } as Record<string, unknown>)
}

/** A history of versions (revisions(), D-148): the one in production tagged, the others with a POST form to go back to. */
export const Revisions = (props: RevisionsOptions): ReactElement => fromHtml(revisions(props))

/** A change to fields or text, as the caller computed it (diff()). */
export const Diff = (props: DiffOptions): ReactElement => fromHtml(diff(props))

/** "Why Spring did this": the agent's steps in a closed details element (explain()). */
export const Explain = (props: ExplainOptions): ReactElement => fromHtml(explain(props))

/** A table in its scrolling frame, with search, filters, the stated order and paging when given
 *  `controls` (table() in @forspring/ui/html, D-25). The search is a GET form and the rest are links,
 *  so it needs no handlers: the URL is the state, and the server draws the page asked for. */
export const Table = (props: TableOptions): ReactElement => fromHtml(table(props))

/** "1–6 af 248" with Previous and Next as links (pagination()). */
export const Pagination = (props: PaginationOptions): ReactElement => fromHtml(pagination(props))

/** The message after a POST and its 303 (toast() in @forspring/ui/html, D-26). Dismiss is a link to
 *  `dismissHref`; put toastScript() (or TOAST_SCRIPT) on the page for an instant dismiss and the
 *  optional auto-hide, which never hides a danger toast. */
export const Toast = (props: ToastOptions): ReactElement => fromHtml(toast(props))

/** Several toasts stacked at the bottom of the window (toastRegion()); `toasts` is Html from toast(). */
export const ToastRegion = (props: {
  lang: Lang
  toasts: Html | Html[]
  label?: string
}): ReactElement => fromHtml(toastRegion(props))

/** A button and a native popover with a short explanation (tooltip()). It needs no handlers: the
 *  browser opens it from the button. Never the only copy of something a person needs to act. */
export const Tooltip = (props: TooltipOptions): ReactElement => fromHtml(tooltip(props))

/** One of the package's icons, inline SVG in currentColor (icon()); aria-hidden unless given a label. */
export const Icon = (props: { name: IconName; label?: string }): ReactElement =>
  fromHtml(icon(props.name, props.label === undefined ? {} : { label: props.label }))

/** A failed submit's summary (errorSummary, D-30): it takes focus when it mounts. Nothing when there
 *  are no errors. */
export const ErrorSummary = (props: ErrorSummaryOptions): ReactElement | null => {
  const h = errorSummary(props)
  return String(h) ? fromHtml(h) : null
}

/** A button (button() in @forspring/ui/html). With `progress` it is the working-then-done button
 *  (D-53): put buttonScript() (or BUTTON_SCRIPT) on the page once, and send `ui:button-done` on the
 *  button when the work ends. */
export const Button = (props: ButtonOptions): ReactElement => fromHtml(button(props))

export type LinkButtonProps = Omit<ComponentPropsWithRef<'a'>, 'href' | 'children'> & {
  variant?: ButtonVariant
  size?: 'default' | 'small'
  /** The markup system for this link (D-188); unset, setUi()'s default. */
  ui?: UiMode
} & ({ iconOnly: true; 'aria-label': string } | { iconOnly?: false }) &
  (
    | { asChild?: false; href: string; children?: ReactNode }
    /** The child is the link (a router's Link, an <a>): it takes `class="button ..."` and the props, and keeps its own
     *  href, so a router's Link is still the router's. */
    | { asChild: true; href?: undefined; children?: ReactElement }
  )

/** A link that looks like a button (`<a class="button ...">`, button() with `href`, D-169), for navigation in an app. The href
 *  goes through safeHref as button()'s does. `className` goes after the kit's classes; `ref` is a prop (React 19). With
 *  `asChild` the one child element (a router's Link) is the link, with no element of ours around it. */
export function LinkButton(props: LinkButtonProps): ReactElement {
  const { children, variant, size, iconOnly, className, href, asChild, ui, ...rest } = props
  const bc = barecnProps(ui, variant, size, iconOnly, className)
  const more = buttonClasses(variant, size, iconOnly, className)
  const cls = bc ? bc.className : more ? `button ${more}` : 'button'
  const data = bc ? { 'data-variant': bc['data-variant'], 'data-size': bc['data-size'] } : {}
  if (asChild) return slot(children, { ...rest, ...data, className: cls })
  return createElement('a', { ...rest, ...data, className: cls, href: safeHref(href) }, children)
}

/** A value that just changed (changedValue(), D-53); send `ui:changed` on a node to tint it again. */
export const ChangedValue = (
  props: ChangedValueOptions & { children: Html | string | number },
): ReactElement => fromHtml(changedValue(props.children, props))

/** A danger action held for a second on a phone (holdToConfirm(), D-53); needs holdScript(). */
export const HoldToConfirm = (props: HoldToConfirmOptions): ReactElement =>
  fromHtml(holdToConfirm(props))

/** A cut-off chip (cutoff(), D-53); countdownScript() keeps it current. */
export const Cutoff = (props: CutoffOptions): ReactElement => fromHtml(cutoff(props))

/** An honest progress bar (progress(), D-53): empty at 0, full only at max. */
export const Progress = (props: ProgressOptions): ReactElement => fromHtml(progress(props))

// The controlled dialog for a single-page app (D-170): dialog()'s markup with open, onOpenChange and onConfirm, no page
// script. In a file of its own, as react-button.ts.
export { ActionDialog, type ActionDialogProps } from './react-dialog.ts'
// The stateful parts for a single-page app (D-165): a menu button and tabs, real components with handlers, in files of
// their own that import only React.
export {
  Menu,
  MenuItem,
  type MenuItemProps,
  type MenuProps,
  MenuSeparator,
  MenuTrigger,
  type MenuTriggerProps,
} from './react-menu.ts'
// The multi-select combobox for a single-page app (D-154's model): controlled, the same markup as multiCombobox(), no page script.
export {
  ControlledMultiCombobox,
  type ControlledMultiComboboxProps,
} from './react-multi-combobox.ts'
export {
  Tab,
  TabList,
  type TabListProps,
  TabPanel,
  type TabPanelProps,
  type TabProps,
  Tabs,
  type TabsProps,
} from './react-tabs.ts'
