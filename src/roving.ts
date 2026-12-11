// The keyboard and placement laws of the React Menu and Tabs (D-165), as plain functions: no DOM, no React, so
// test/roving.test.ts holds them in Node and the components only apply what they return.

/** Which arrows move: a menu's rows go down, a tab row goes along the line. */
export type Orientation = 'vertical' | 'horizontal'

/**
 * The index a key moves to among `count` items, or null when the key is not a move. The arrows of the orientation step one
 * and wrap at the ends (in a right-to-left tab row ArrowLeft is the next tab); Home and End go to the first and the last.
 * Nothing is skipped: a disabled menu row is still reached, it only does nothing when chosen (the WAI-ARIA menu pattern).
 */
export function moveIndex(
  key: string,
  from: number,
  count: number,
  orientation: Orientation,
  rtl = false,
): number | null {
  if (count <= 0) return null
  const [prev, next] =
    orientation === 'vertical'
      ? ['ArrowUp', 'ArrowDown']
      : rtl
        ? ['ArrowRight', 'ArrowLeft']
        : ['ArrowLeft', 'ArrowRight']
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  if (key === next) return from < 0 ? 0 : (from + 1) % count
  if (key === prev) return from < 0 ? count - 1 : (from - 1 + count) % count
  return null
}

/** A key that types: one printable character, no Ctrl, Alt or Meta held. */
export function isTypeAhead(e: {
  key: string
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
}): boolean {
  return [...e.key].length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey
}

/**
 * Type-ahead: the next item after `from` whose words start with what was typed (the search wraps round). The same
 * letter typed again steps through the items that start with it, as a native select does. Null when none matches.
 */
export function typeAheadIndex(
  labels: readonly string[],
  from: number,
  typed: string,
): number | null {
  const q = typed.toLocaleLowerCase()
  if (!q) return null
  const same = [...q].every((c) => c === q[0])
  const needle = same ? q[0]! : q
  // A new search starts on the current item (a longer word may still fit it); one letter again moves on.
  const start = same ? from + 1 : Math.max(from, 0)
  for (let k = 0; k < labels.length; k++) {
    const i = (start + k + labels.length) % labels.length
    if (labels[i]!.trim().toLocaleLowerCase().startsWith(needle)) return i
  }
  return null
}

export type Box = { top: number; bottom: number; left: number; right: number }

/** Where a menu panel goes: its top-left corner in the window, the side it opened on, and the height it may take. */
export type Placement = { top: number; left: number; side: 'below' | 'above'; maxHeight: number }

/**
 * A menu under its trigger, `gap` px below it, its start edge on the trigger's start edge. When the window has no room
 * below and more above, it opens upward (flips). When it would run past the window's end it lines up on the trigger's
 * end edge instead, and it never leaves the window by more than `margin`. `maxHeight` is the room on the chosen side, so
 * a long menu scrolls inside itself rather than past the window.
 */
export function placePanel(
  trigger: Box,
  panel: { width: number; height: number },
  view: { width: number; height: number },
  gap: number,
  margin: number,
  rtl = false,
): Placement {
  const roomBelow = view.height - margin - (trigger.bottom + gap)
  const roomAbove = trigger.top - gap - margin
  const side = panel.height <= roomBelow || roomBelow >= roomAbove ? 'below' : 'above'
  const maxHeight = Math.max(0, side === 'below' ? roomBelow : roomAbove)
  const height = Math.min(panel.height, maxHeight)
  const top = side === 'below' ? trigger.bottom + gap : trigger.top - gap - height
  const startAligned = rtl ? trigger.right - panel.width : trigger.left
  const endAligned = rtl ? trigger.left : trigger.right - panel.width
  const fits = (l: number) => l >= margin && l + panel.width <= view.width - margin
  let left = fits(startAligned) ? startAligned : fits(endAligned) ? endAligned : startAligned
  left = Math.min(Math.max(left, margin), Math.max(margin, view.width - margin - panel.width))
  return { top, left, side, maxHeight }
}

/** A value as part of an id: anything but letters, digits and - written as `_<hex code>_`, so two values never share one
 *  and the id holds no space (aria-controls and aria-labelledby are space-separated lists of ids). */
export function idPart(value: string): string {
  return value.replace(/[^A-Za-z0-9-]/gu, (c) => `_${c.codePointAt(0)!.toString(16)}_`)
}
