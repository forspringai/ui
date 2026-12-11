/// <reference lib="dom" />
// The React tabs (D-165): a tab row that switches the panel under it, the WAI-ARIA tabs pattern with automatic activation,
// on the kit's classes (.tabs, .tab-list, .tab, .tab-panel in css/components.css). The keys are src/roving.ts, which
// test/roving.test.ts holds; test/react-tabs.test.ts drives this file in a DOM. Imports only React and roving.ts, as
// react-button.ts (D-161). No JSX, as react.ts.

import {
  type ComponentPropsWithRef,
  createContext,
  createElement,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useContext,
  useId,
} from 'react'
import { idPart, moveIndex } from './roving.ts'

type TabsContext = { base: string; value: string; onValueChange: (value: string) => void }

const Ctx = createContext<TabsContext | null>(null)

function useTabs(part: string): TabsContext {
  const c = useContext(Ctx)
  if (!c) throw new Error(`${part} must be inside Tabs`)
  return c
}

const tabId = (base: string, value: string) => `${base}-tab-${idPart(value)}`
const panelId = (base: string, value: string) => `${base}-panel-${idPart(value)}`

export type TabsProps = Omit<ComponentPropsWithRef<'div'>, 'onChange' | 'defaultValue'> & {
  /** The chosen tab's value. Tabs is controlled: it asks for a change through onValueChange and draws what it is given. */
  value: string
  onValueChange: (value: string) => void
  /** A TabList of Tabs, then a TabPanel per Tab. */
  children?: ReactNode
}

/** Tabs: a TabList and its TabPanels, matched by `value`. Classes after `tabs` on the wrapper with `className`. */
export function Tabs(props: TabsProps): ReactElement {
  const { value, onValueChange, className, children, ...rest } = props
  const base = useId()
  return createElement(
    Ctx.Provider,
    { value: { base, value, onValueChange } },
    createElement(
      'div',
      { ...rest, className: className ? `tabs ${className}` : 'tabs' },
      children,
    ),
  )
}

export type TabListProps = Omit<ComponentPropsWithRef<'div'>, 'role'> & {
  children?: ReactNode
} & ({ 'aria-label': string } | { 'aria-labelledby': string })

/**
 * The tab row, role="tablist", named by `aria-label` or `aria-labelledby`. The arrows move to the previous or next tab
 * and choose it at once (automatic activation), wrapping at the ends and following the page's direction; Home and End go
 * to the first and the last. Only the chosen tab is in the Tab order. The row never wraps: on a narrow screen it scrolls
 * sideways, and the focused tab scrolls into view.
 */
export function TabList(props: TabListProps): ReactElement {
  const t = useTabs('TabList')
  const { className, onKeyDown, children, ...rest } = props
  return createElement(
    'div',
    {
      ...rest,
      role: 'tablist',
      'aria-orientation': 'horizontal',
      className: className ? `tab-list ${className}` : 'tab-list',
      onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(e)
        if (e.defaultPrevented) return
        const tabs = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')]
        const from = tabs.indexOf(document.activeElement as HTMLElement)
        if (from < 0) return
        const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
        const to = moveIndex(e.key, from, tabs.length, 'horizontal', rtl)
        if (to === null) return
        e.preventDefault()
        const tab = tabs[to]!
        tab.focus()
        const v = tab.dataset.value
        if (v !== undefined && v !== t.value) t.onValueChange(v)
      },
    },
    children,
  )
}

export type TabProps = Omit<ComponentPropsWithRef<'button'>, 'type' | 'value' | 'role'> & {
  value: string
  children?: ReactNode
}

/** One tab: a real `<button>`, role="tab", aria-selected and aria-controls its panel. */
export function Tab(props: TabProps): ReactElement {
  const t = useTabs('Tab')
  const { value, className, onClick, children, ...rest } = props
  const selected = value === t.value
  return createElement(
    'button',
    {
      ...rest,
      type: 'button',
      role: 'tab',
      id: tabId(t.base, value),
      className: className ? `tab ${className}` : 'tab',
      'data-value': value,
      'aria-selected': selected,
      'aria-controls': panelId(t.base, value),
      tabIndex: selected ? 0 : -1,
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        onClick?.(e)
        if (!e.defaultPrevented && !selected) t.onValueChange(value)
      },
    },
    children,
  )
}

export type TabPanelProps = Omit<ComponentPropsWithRef<'div'>, 'role'> & {
  value: string
  children?: ReactNode
}

/** The panel of the Tab with the same value: role="tabpanel", named by its tab, in the Tab order (it may hold no control).
 *  Every panel is drawn, so each tab's aria-controls names an element, and keeps what it holds (a half-filled form) while
 *  another tab is chosen; only the chosen one shows. A panel that is costly to draw can draw its children on its own
 *  condition. */
export function TabPanel(props: TabPanelProps): ReactElement {
  const t = useTabs('TabPanel')
  const { value, className, children, ...rest } = props
  const selected = value === t.value
  return createElement(
    'div',
    {
      ...rest,
      role: 'tabpanel',
      id: panelId(t.base, value),
      className: className ? `tab-panel ${className}` : 'tab-panel',
      'aria-labelledby': tabId(t.base, value),
      tabIndex: 0,
      hidden: !selected,
    },
    children,
  )
}
