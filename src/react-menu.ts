/// <reference lib="dom" />
// The React menu (D-165): a button that opens a list of actions, the WAI-ARIA menu button pattern on the kit's classes
// (.menu-panel, .menu-item, .menu-separator in css/components.css). The panel is a native popover="manual" in the top layer, so
// a table's scrolling frame or a card's overflow never clips it; the component places it under its trigger itself (CSS
// anchor positioning is not on in every Chromium the suite meets) and flips it above when the window has no room below.
// The keys and the placement are src/roving.ts, which test/roving.test.ts holds; test/react-menu.test.ts drives this file
// in a DOM. A file of its own that imports only React and roving.ts, as react-button.ts (D-161). No JSX, as react.ts.

import {
  Children,
  type ComponentPropsWithRef,
  createContext,
  createElement,
  isValidElement,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
} from 'react'
import { isTypeAhead, moveIndex, placePanel, typeAheadIndex } from './roving.ts'

/** Why the menu closes: what happens to focus after depends on it. */
type CloseReason = 'escape' | 'select' | 'toggle' | 'outside' | 'tab'

type MenuContext = {
  triggerId: string
  panelId: string
  open: boolean
  triggerRef: RefObject<HTMLButtonElement | null>
  show: (focus: 'first' | 'last') => void
  close: (reason: CloseReason) => void
  select: (value: string) => void
}

const Ctx = createContext<MenuContext | null>(null)

function useMenu(part: string): MenuContext {
  const c = useContext(Ctx)
  if (!c) throw new Error(`${part} must be inside a Menu`)
  return c
}

const itemsOf = (panel: HTMLElement): HTMLElement[] => [
  ...panel.querySelectorAll<HTMLElement>('[role="menuitem"]'),
]

/** A token's px value from the page (the kit's spacing tokens are px), or the fallback on a page without tokens.css. */
const tokenPx = (el: Element, name: string, fallback: number): number =>
  parseFloat(getComputedStyle(el).getPropertyValue(name)) || fallback

export type MenuProps = {
  /** Whether the menu is open. The Menu is controlled: it asks for a change through onOpenChange and draws what it is given. */
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with a MenuItem's `value` when a person chooses it (click, Enter or Space); the menu then closes. */
  onSelect?: (value: string) => void
  /** One MenuTrigger, then the MenuItems and MenuSeparators, all direct children. */
  children?: ReactNode
  /** Classes after `menu-panel` on the panel. */
  className?: string
}

/**
 * A menu button and its menu. The trigger carries aria-haspopup, aria-expanded and aria-controls; the panel is role="menu",
 * named by the trigger. Opening moves focus to the first item (ArrowUp on the trigger: the last); ArrowUp and ArrowDown move
 * through the items and wrap, Home and End go to the ends, a letter goes to the next item that starts with it. Escape
 * closes and puts focus back on the trigger, as choosing an item does; Tab closes and moves on from the trigger; a press
 * outside closes and leaves focus where the press put it.
 */
export function Menu(props: MenuProps): ReactElement {
  const { open, className, children } = props
  const base = useId()
  const triggerId = `${base}-trigger`
  const panelId = `${base}-menu`
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const firstFocus = useRef<'first' | 'last'>('first')
  const reason = useRef<CloseReason | null>(null)
  const typed = useRef({ text: '', at: 0 })
  // The listeners added while the menu is open call the latest props, not the ones of the render that added them.
  const latest = useRef(props)
  latest.current = props

  const close = (why: CloseReason) => {
    reason.current = why
    // Tab moves on from the trigger: focus it now, and the browser's Tab then takes focus to what follows it.
    if (why === 'tab') triggerRef.current?.focus()
    latest.current.onOpenChange(false)
  }
  const ctx: MenuContext = {
    triggerId,
    panelId,
    open,
    triggerRef,
    show: (focus) => {
      firstFocus.current = focus
      if (latest.current.open) {
        const items = panelRef.current ? itemsOf(panelRef.current) : []
        items[focus === 'last' ? items.length - 1 : 0]?.focus()
      } else latest.current.onOpenChange(true)
    },
    close,
    select: (value) => {
      latest.current.onSelect?.(value)
      close('select')
    },
  }

  // close and place read refs; only a change of `open` opens or closes the panel
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect follows `open` alone, as above
  useLayoutEffect(() => {
    const panel = panelRef.current
    const trigger = triggerRef.current
    if (!panel) return
    const popover = typeof panel.showPopover === 'function'
    if (!open) {
      if (popover && panel.matches(':popover-open')) panel.hidePopover()
      const why = reason.current
      reason.current = null
      // Escape, a choice and the trigger itself hand focus back to the trigger; so does a close the app made while focus
      // was in the menu (focus would fall to the page). A press outside and Tab have put focus where it belongs.
      const inside = panel.contains(document.activeElement)
      if (why === 'escape' || why === 'select' || why === 'toggle' || (why === null && inside))
        trigger?.focus()
      return
    }
    if (popover && !panel.matches(':popover-open')) panel.showPopover()
    const place = () => {
      if (!trigger) return
      panel.style.maxHeight = ''
      const p = panel.getBoundingClientRect()
      const at = placePanel(
        trigger.getBoundingClientRect(),
        { width: p.width, height: p.height },
        { width: document.documentElement.clientWidth, height: window.innerHeight },
        tokenPx(panel, '--space-1', 4),
        tokenPx(panel, '--space-2', 8),
        getComputedStyle(trigger).direction === 'rtl',
      )
      panel.style.top = `${at.top}px`
      panel.style.left = `${at.left}px`
      panel.style.maxHeight = `${at.maxHeight}px`
      panel.dataset.side = at.side
    }
    place()
    const items = itemsOf(panel)
    ;(items[firstFocus.current === 'last' ? items.length - 1 : 0] ?? panel).focus()
    firstFocus.current = 'first'
    const outside = (e: Event) => {
      const t = e.target as Node | null
      if (t && (panel.contains(t) || trigger?.contains(t))) return
      close('outside')
    }
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = itemsOf(e.currentTarget)
    const from = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') {
      // Not the dialog around the menu: Escape closes the innermost thing open.
      e.preventDefault()
      e.stopPropagation()
      return close('escape')
    }
    if (e.key === 'Tab') return close('tab')
    const to = moveIndex(e.key, from, items.length, 'vertical')
    if (to !== null) {
      e.preventDefault()
      items[to]?.focus()
      return
    }
    // A link chooses on Enter by itself; Space chooses a menu item too (a button does that by itself).
    const target = e.target as HTMLElement
    if (e.key === ' ' && target.matches('a[role="menuitem"]')) {
      e.preventDefault()
      target.click()
      return
    }
    if (isTypeAhead(e)) {
      const now = Date.now()
      const t = typed.current
      t.text = (now - t.at > 500 ? '' : t.text) + e.key
      t.at = now
      const i = typeAheadIndex(
        items.map((el) => el.textContent ?? ''),
        from,
        t.text,
      )
      if (i !== null) items[i]?.focus()
    }
  }

  const triggers: ReactNode[] = []
  const rest: ReactNode[] = []
  Children.forEach(children, (c) => {
    ;(isValidElement(c) && c.type === MenuTrigger ? triggers : rest).push(c)
  })
  return createElement(
    Ctx.Provider,
    { value: ctx },
    ...triggers,
    createElement(
      'div',
      {
        ref: panelRef,
        id: panelId,
        role: 'menu',
        className: className ? `menu-panel ${className}` : 'menu-panel',
        popover: 'manual',
        // hidden too: a page without the popover's UA style (or a test's DOM) still hides a closed menu
        hidden: !open,
        'aria-labelledby': triggerId,
        tabIndex: -1,
        onKeyDown,
      },
      ...rest,
    ),
  )
}

export type MenuTriggerProps = Omit<ComponentPropsWithRef<'button'>, 'type'> & {
  children?: ReactNode
}

/** The button that opens the menu. Its classes are the kit's button classes (`ghost` unless given: a row's "..." is
 *  `ghost small icon-only row-menu` with an aria-label). Click, Enter and Space toggle the menu; ArrowDown opens it on the
 *  first item and ArrowUp on the last. */
export function MenuTrigger(props: MenuTriggerProps): ReactElement {
  const m = useMenu('MenuTrigger')
  const { className, onClick, onKeyDown, ref, children, ...rest } = props
  return createElement(
    'button',
    {
      ...rest,
      ref: (el: HTMLButtonElement | null) => {
        m.triggerRef.current = el
        setRef(ref, el)
      },
      type: 'button',
      id: m.triggerId,
      className: className ?? 'ghost',
      'aria-haspopup': 'menu',
      'aria-expanded': m.open,
      'aria-controls': m.panelId,
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        if (m.open) m.close('toggle')
        else m.show('first')
      },
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(e)
        if (e.defaultPrevented) return
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          m.show(e.key === 'ArrowUp' ? 'last' : 'first')
        } else if (e.key === 'Escape' && m.open) {
          e.preventDefault()
          e.stopPropagation()
          m.close('escape')
        }
      },
    },
    children,
  )
}

function setRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value)
  else if (ref) (ref as RefObject<T | null>).current = value
}

type ItemCommon = {
  /** What onSelect is called with. */
  value: string
  children?: ReactNode
  /** Loses something (delete, remove): drawn in the danger colour. Put it last, after a MenuSeparator. */
  destructive?: boolean
  /** Shown and reached with the arrows, but choosing it does nothing (aria-disabled, as the menu pattern asks). Say why
   *  somewhere a person can read it; the kit would rather leave a thing out than show it dead (docs/usage.md). */
  disabled?: boolean
}

export type MenuItemProps =
  | (ItemCommon &
      Omit<ComponentPropsWithRef<'button'>, 'type' | 'value' | 'disabled'> & { href?: undefined })
  | (ItemCommon & Omit<ComponentPropsWithRef<'a'>, 'href'> & { href: string })

/** One row of the menu: a real `<button>`, or an `<a>` when given `href` (it goes somewhere). role="menuitem", out of the
 *  Tab order (the menu moves focus with the arrows). */
export function MenuItem(props: MenuItemProps): ReactElement {
  const m = useMenu('MenuItem')
  const { value, destructive, disabled, className, children, onClick, href, ...rest } = props
  const common = {
    ...rest,
    role: 'menuitem',
    className: ['menu-item', destructive && 'menu-item-danger', className]
      .filter(Boolean)
      .join(' '),
    tabIndex: -1,
    'aria-disabled': disabled ? true : undefined,
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (disabled) return e.preventDefault()
      ;(onClick as ((e: MouseEvent<HTMLElement>) => void) | undefined)?.(e)
      // A button's own handler may keep the menu open with preventDefault; a link always closes it (a client router
      // prevents the link's default to route the page itself).
      if (href !== undefined || !e.defaultPrevented) m.select(value)
    },
  }
  return href !== undefined
    ? createElement('a', { ...common, href }, children)
    : createElement('button', { ...common, type: 'button' }, children)
}

/** A line between groups of items (role="separator"); not focusable. */
export function MenuSeparator(): ReactElement {
  useMenu('MenuSeparator')
  return createElement('div', { role: 'separator', className: 'menu-separator' })
}
