/// <reference lib="dom" />
// What the audit measures inside the page. collect() runs in Chromium through page.evaluate, so it
// is one self-contained function: Playwright sends its source text, and nothing it calls may live
// outside it. It returns measurements, not verdicts; audit.ts holds the rules and the token values.

import type { Page } from 'playwright'
import type { SlopBlock } from './slop.js'

export type Rgba = [number, number, number, number]

export type TextObservation = {
  selector: string
  size: number
  weight: number
  family: string
  h1: boolean
  gsi: boolean
  disabled: boolean
  fg: Rgba
  /** The composited background, or null when a background image sits under the text. */
  bg: [number, number, number] | null
  /** The element carrying the background image, when bg is null. */
  imageOn?: string
}

export type BoxObservation = {
  selector: string
  gsi: boolean
  /** Computed border-*-radius, one string per corner ("3px", "50%", "3px 6px"). */
  radii: string[]
  /** Margins, paddings and (on flex and grid containers) gaps that are lengths in px. */
  spacing: { prop: string; px: number }[]
  /** Background and visible border colours (text colour is on the text observations). */
  colours: { prop: string; rgba: Rgba }[]
  /** Inside a [data-product] scope below the page's own (html, body): a product mark or a product's card (D-123). */
  scoped?: boolean
  /** Inside a [data-theme] scope below the page's own: a dark panel on a light page, as the brand guide shows both (D-124). */
  themed?: boolean
}

/** An element shadcn marked with data-slot, measured for the rich-app check (D-33). */
export type SlotObservation = {
  selector: string
  slot: string
  /** data-size, which shadcn sets on buttons and select triggers ("default", "sm", "icon"), or null. */
  size: string | null
  radii: string[]
  /** Computed min-height in px; 0 for auto or none. */
  minHeight: number
  /** The rendered height in px. */
  height: number
  fontSize: number
}

export type TargetObservation = { selector: string; width: number; height: number }

/** A button as drawn (D-78): its box, padding, corner, type and border, and how many lines its label takes. */
export type ButtonObservation = {
  selector: string
  height: number
  width: number
  padY: number
  padX: number
  radius: number
  weight: string
  font: number
  border: number
  lines: number
}
/** The page's own values of the tokens the button inventory's sizes are made of (ui's defaults where it has none). */
export type ButtonTokens = {
  control: number
  controlSmall: number
  touch: number
  space1: number
  space3: number
  space5: number
  space6: number
  radius: number
  body: number
  small: number
}

/** A text field as drawn (field-shape): an input, select or textarea, its box, corner, border, type and inline padding. */
export type FieldObservation = {
  selector: string
  kind: 'input' | 'select' | 'textarea'
  list: boolean
  height: number
  radius: number
  border: number
  font: number
  padX: number
}

/**
 * A field's edge as drawn (field-border, D-265): its border colour, or its own fill when it has no border, composited on what
 * the field sits on. Both are null when a background image lies under the field (the audit cannot measure it).
 */
export type FieldEdgeObservation = {
  selector: string
  edge: [number, number, number] | null
  ground: [number, number, number] | null
  /** What the edge is: the border, or the fill of a field with no border. */
  from: 'border' | 'fill'
}

/** A list of organisations the page draws outside @forspring/ui's orgList() (D-59): its box and how many orgs it offers. */
export type OrgListObservation = {
  selector: string
  orgs: number
  kind: 'links' | 'choices' | 'select'
}

/** A link to the page in another language that shows that language as a command ("EN" on a Danish page, D-88). */
export type LangLinkObservation = { selector: string; text: string; page: string; to: string }
/** A grid of 3+ columns whose last row holds one item (grid-orphan, D-97). */
export type GridOrphanObservation = { selector: string; items: number; columns: number }
/** A block of text a reader reads, with its language, for ai-slop (D-100). */
export type TextBlockObservation = { selector: string; lang: string; text: string }
/** An internal word a customer reads (customer-words, D-95): the element, the word as written, and the text around it. */
/** `kind`: an Integration word (D-95), or Danish "folk" as a label where the word is "Brugere" (D-107). */
export type WordObservation = {
  selector: string
  word: string
  context: string
  kind?: 'integration' | 'people'
}

/** A control with visible words (label-in-name, D-106): the element, its rendered text, and the index it carries in data-ui-audit-lin until its computed name is read. */
export type LabelControlObservation = {
  selector: string
  text: string
  n: number /** The computed accessible name, set by audit.ts from the accessibility tree. */
  name?: string
}

export type Observations = {
  texts: TextObservation[]
  boxes: BoxObservation[]
  /** Targets under 24 by 24 px that no exception (inline link, label, spacing) covers. */
  smallTargets: TargetObservation[]
  /** Buttons, for the 44 px floor on phones. */
  primaries: TargetObservation[]
  /** Families of the font faces the page loaded. */
  fonts: string[]
  /** Every rendered element with a data-slot; audit.ts checks the known ones under --rich-app. */
  slots: SlotObservation[]
  /** Org lists drawn by hand, outside the package's data-forspring-org-list (D-59). */
  orgLists?: OrgListObservation[]
  /** Links that offer the other language as a bare code or name, outside the shared switcher (D-88). */
  langLinks?: LangLinkObservation[]
  /** Grids whose last row holds a lone item (D-97). */
  gridOrphans?: GridOrphanObservation[]
  /** The page's blocks of text (paragraphs, list items, headings, cells...), for ai-slop (D-100). */
  textBlocks?: TextBlockObservation[]
  /** Internal words in what a customer reads: Executor, connector, Danish forbindelse (D-95). */
  words?: WordObservation[]
  /** Controls whose rendered text is words, for label-in-name (D-106); each carries data-ui-audit-lin until its name is read. */
  labelControls?: LabelControlObservation[]
  /** Every button that draws a box, and the page's token values, for button-shape (D-78). */
  buttons?: ButtonObservation[]
  buttonTokens?: ButtonTokens
  /** Every text field that draws a box, for field-shape. */
  fields?: FieldObservation[]
  /** Every field's edge against what it sits on, for field-border (D-265). */
  fieldEdges?: FieldEdgeObservation[]
}

export function collect(slopBlocks: SlopBlock[] = []): Observations {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!

  // Computed colours come back as rgb(), rgba() or, for color-mix() and the wide-gamut spaces,
  // color(srgb ...) and oklch(). The first two are parsed; the rest are painted on a canvas and read.
  const parse = (s: string): Rgba => {
    let m = /^rgba?\(([^)]+)\)$/.exec(s)
    if (m) {
      const p = m[1]!
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number)
      return [p[0]!, p[1]!, p[2]!, p[3] ?? 1]
    }
    m = /^color\(srgb ([^)]+)\)$/.exec(s)
    if (m) {
      const p = m[1]!
        .split(/[\s/]+/)
        .filter(Boolean)
        .map(Number)
      return [p[0]! * 255, p[1]! * 255, p[2]! * 255, p[3] ?? 1]
    }
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = '#000'
    ctx.fillStyle = s
    ctx.fillRect(0, 0, 1, 1)
    const d = ctx.getImageData(0, 0, 1, 1).data
    return [d[0]!, d[1]!, d[2]!, d[3]! / 255]
  }

  const selector = (el: Element): string => {
    const parts: string[] = []
    for (
      let n: Element | null = el;
      n && n !== document.documentElement && parts.length < 3;
      n = n.parentElement
    ) {
      let seg = n.tagName.toLowerCase()
      if (n.id) {
        parts.unshift(`${seg}#${n.id}`)
        break
      }
      const classes = [...n.classList].slice(0, 2)
      if (classes.length) seg += '.' + classes.join('.')
      parts.unshift(seg)
    }
    return parts.join(' > ')
  }

  const skipTags = new Set([
    'SCRIPT',
    'STYLE',
    'TEMPLATE',
    'NOSCRIPT',
    'LINK',
    'META',
    'TITLE',
    'BR',
    'WBR',
    'OPTION',
    'OPTGROUP',
  ])
  const rendered = (el: Element) => el.checkVisibility({ visibilityProperty: true })
  // Off the page (the skip link at -9999px until focused) or a 1px visually-hidden box.
  const onScreen = (r: DOMRect) =>
    r.width > 1 && r.height > 1 && r.right + scrollX > 0 && r.bottom + scrollY > 0
  const textInputs = new Set([
    'text',
    'email',
    'password',
    'search',
    'number',
    'tel',
    'url',
    'submit',
    'button',
    'reset',
    'date',
    'time',
    'datetime-local',
    'month',
    'week',
  ])

  const dark = (() => {
    const scheme = getComputedStyle(document.documentElement).colorScheme
    if (scheme === 'dark') return true
    return scheme.includes('dark') && matchMedia('(prefers-color-scheme: dark)').matches
  })()
  // Chromium's canvas behind a page that paints no background of its own.
  const canvasColour: [number, number, number] = dark ? [18, 18, 18] : [255, 255, 255]

  // Background images that are an edge cue (a scrolling table's shadows, D-214): every layer no-repeat, and a px
  // width narrower than the box with a height of 100% or less. Text is measured on the background colour then.
  const edgeCue = (n: Element, s: CSSStyleDeclaration): boolean => {
    const split = (v: string): string[] => {
      const out: string[] = []
      let depth = 0
      let cur = ''
      for (const ch of v) {
        if (ch === '(') depth++
        if (ch === ')') depth--
        if (ch === ',' && depth === 0) {
          out.push(cur.trim())
          cur = ''
        } else cur += ch
      }
      out.push(cur.trim())
      return out
    }
    const images = split(s.backgroundImage)
    const repeats = split(s.backgroundRepeat)
    const sizes = split(s.backgroundSize)
    // Layer lists of different lengths: false, which keeps the review. That is the safe side; never turn it into a pass.
    if (!images.length || repeats.length !== images.length || sizes.length !== images.length)
      return false
    const box = n.getBoundingClientRect()
    return images.every((img, i) => {
      if (img === 'none') return true
      // Only a gradient can be a shadow; a url() image (a photo) always stays for review.
      if (!/^(linear|radial|conic)-gradient\(/.test(img)) return false
      if (repeats[i] !== 'no-repeat') return false
      const [w, h = 'auto'] = sizes[i]!.split(/\s+/)
      if (!w!.endsWith('px')) return false
      // A strip at an edge: at most 64px and a quarter of the box (the table's are 40 and 12px).
      if (!(parseFloat(w!) <= Math.min(64, box.width / 4))) return false
      if (h === 'auto') return true
      if (h.endsWith('px')) return parseFloat(h) <= box.height + 0.5
      return h.endsWith('%') && parseFloat(h) <= 100
    })
  }

  const background = (el: Element): { bg: [number, number, number] | null; imageOn?: string } => {
    const layers: Rgba[] = []
    for (let n: Element | null = el; n; n = n.parentElement) {
      const s = getComputedStyle(n)
      // A select's own background image is its chevron, drawn in the padding beside the text and
      // never under it (components.css, D-14), so its text is measured on its background colour.
      const chevron =
        n === el &&
        n instanceof HTMLSelectElement &&
        /^(linear-gradient\([^]*\)(, )?)+$/.test(s.backgroundImage)
      if (s.backgroundImage !== 'none' && !chevron && !edgeCue(n, s))
        return { bg: null, imageOn: selector(n) }
      const c = parse(s.backgroundColor)
      if (c[3] > 0) {
        layers.push(c)
        if (c[3] >= 1) break
      }
    }
    let out = canvasColour
    for (const [r, g, b, a] of layers.reverse())
      out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)]
    return { bg: out }
  }

  const texts: TextObservation[] = []
  const boxes: BoxObservation[] = []
  const all = [document.body, ...document.body.querySelectorAll('*')]
  for (const el of all) {
    if (skipTags.has(el.tagName) || el instanceof SVGElement || !rendered(el)) continue
    const s = getComputedStyle(el)
    const gsi = el.closest('.gsi') !== null

    const isInput =
      el instanceof HTMLInputElement
        ? textInputs.has(el.type)
        : el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement
    const hasText =
      isInput ||
      [...el.childNodes].some(
        (c) => c.nodeType === Node.TEXT_NODE && (c.textContent ?? '').trim() !== '',
      )
    if (hasText && onScreen(el.getBoundingClientRect())) {
      const fg = parse(s.color)
      if (fg[3] > 0) {
        texts.push({
          selector: selector(el),
          size: parseFloat(s.fontSize),
          weight: Number(s.fontWeight) || 400,
          family: (s.fontFamily.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, ''),
          h1: el.closest('h1') !== null,
          gsi,
          disabled: el.closest(':disabled, [aria-disabled="true"]') !== null,
          fg,
          ...background(el),
        })
      }
    }

    const map = el.computedStyleMap()
    const spacing: { prop: string; px: number }[] = []
    const flexOrGrid = /flex|grid/.test(s.display)
    for (const prop of [
      'margin-top',
      'margin-right',
      'margin-bottom',
      'margin-left',
      'padding-top',
      'padding-right',
      'padding-bottom',
      'padding-left',
      'row-gap',
      'column-gap',
    ]) {
      if (prop.endsWith('gap') && !flexOrGrid) continue
      // The typed OM gives computed values, so auto margins stay "auto" (getComputedStyle would
      // give the used px of a centred box) and percentages stay percentages.
      const v = map.get(prop)
      if (v instanceof CSSUnitValue && v.unit === 'px' && v.value !== 0)
        spacing.push({ prop, px: v.value })
    }
    const colours: { prop: string; rgba: Rgba }[] = []
    const bg = parse(s.backgroundColor)
    if (bg[3] > 0) colours.push({ prop: 'background-color', rgba: bg })
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const width = s.getPropertyValue(`border-${side}-width`)
      const style = s.getPropertyValue(`border-${side}-style`)
      if (width === '0px' || style === 'none' || style === 'hidden') continue
      const c = parse(s.getPropertyValue(`border-${side}-color`))
      if (c[3] > 0) colours.push({ prop: `border-${side}-color`, rgba: c })
    }
    if (hasText) {
      const fg = parse(s.color)
      if (fg[3] > 0) colours.push({ prop: 'color', rgba: fg })
    }
    const scope = el.closest('[data-product]')
    const themeScope = el.closest('[data-theme]')
    boxes.push({
      selector: selector(el),
      gsi,
      ...(scope && scope !== document.documentElement && scope !== document.body
        ? { scoped: true }
        : {}),
      ...(themeScope && themeScope !== document.documentElement && themeScope !== document.body
        ? { themed: true }
        : {}),
      radii: [
        s.borderTopLeftRadius,
        s.borderTopRightRadius,
        s.borderBottomRightRadius,
        s.borderBottomLeftRadius,
      ],
      spacing,
      colours,
    })
  }

  // Targets, by WCAG 2.2 SC 2.5.8 (target size, minimum) with its exceptions: a link inside a
  // sentence, a control whose label is the bigger target, and an undersized target whose 24 px circle
  // touches no other target.
  type T = { el: Element; r: DOMRect; small: boolean }
  const targets: T[] = []
  for (const el of document.querySelectorAll(
    'a[href], button, input:not([type="hidden"]), select, [role="switch"], summary',
  )) {
    if (!rendered(el) || el.matches(':disabled')) continue
    const r = el.getBoundingClientRect()
    if (!onScreen(r)) continue
    targets.push({ el, r, small: r.width < 23.5 || r.height < 23.5 })
  }
  const centre = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2] as const
  const distToRect = (x: number, y: number, r: DOMRect) =>
    Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
  const inSentence = (el: Element) =>
    el.tagName === 'A' &&
    el.parentElement !== null &&
    [...el.parentElement.childNodes].some(
      (c) => c.nodeType === Node.TEXT_NODE && (c.textContent ?? '').trim() !== '',
    )
  const labelOf = (el: Element): Element | null => {
    const wrap = el.closest('label')
    if (wrap) return wrap
    return el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null
  }
  const smallTargets: TargetObservation[] = []
  for (const t of targets) {
    if (!t.small || inSentence(t.el)) continue
    const label = labelOf(t.el)?.getBoundingClientRect()
    if (label && label.width >= 23.5 && label.height >= 23.5) continue
    const [x, y] = centre(t.r)
    const clash = targets.some((o) => {
      if (o === t || o.el.contains(t.el) || t.el.contains(o.el)) return false
      if (distToRect(x, y, o.r) < 12) return true
      if (!o.small) return false
      const [ox, oy] = centre(o.r)
      return Math.hypot(x - ox, y - oy) < 24
    })
    if (clash)
      smallTargets.push({
        selector: selector(t.el),
        width: Math.round(t.r.width * 10) / 10,
        height: Math.round(t.r.height * 10) / 10,
      })
  }

  const primaries: TargetObservation[] = []
  for (const el of document.querySelectorAll(
    'button, .button, input[type="submit"], input[type="button"], input[type="reset"]',
  )) {
    // The switch is a control with its own 44 px hit area; Google's button is 40 px by Google's
    // guidelines (D-5).
    if (el.matches('[role="switch"], .switch') || el.closest('.gsi') || !rendered(el)) continue
    // A control whose touch floor is its hit area (D-138: a ::after 44px tall, as wide as the box plus the half-gap on each side) is held by hit-area, not by its drawn box.
    const r0 = el.getBoundingClientRect()
    const hit = getComputedStyle(el, '::after')
    if (
      hit.position === 'absolute' &&
      parseFloat(hit.height) >= 43.5 &&
      parseFloat(hit.width) >= Math.min(43.5, r0.width + 6)
    )
      continue
    const r = el.getBoundingClientRect()
    if (onScreen(r))
      primaries.push({
        selector: selector(el),
        width: Math.round(r.width * 10) / 10,
        height: Math.round(r.height * 10) / 10,
      })
  }

  // shadcn's parts (data-slot), measured whatever the run; only --rich-app turns them into findings.
  const slots: SlotObservation[] = []
  for (const el of document.body.querySelectorAll('[data-slot]')) {
    if (el instanceof SVGElement || !rendered(el)) continue
    const r = el.getBoundingClientRect()
    if (!onScreen(r)) continue
    const s = getComputedStyle(el)
    const slot = el.getAttribute('data-slot')!
    slots.push({
      selector: `${selector(el)}[data-slot="${slot}"]`,
      slot,
      size: el.getAttribute('data-size'),
      radii: [
        s.borderTopLeftRadius,
        s.borderTopRightRadius,
        s.borderBottomRightRadius,
        s.borderBottomLeftRadius,
      ],
      minHeight: parseFloat(s.minHeight) || 0,
      height: Math.round(r.height * 10) / 10,
      fontSize: parseFloat(s.fontSize),
    })
  }

  // Org lists drawn by hand (D-59): in one list box, controls that each lead to or choose a different org (links to
  // /o/<org>/ or with ?org=, submits, radios or checkboxes named org / org_id), or a select of orgs, outside the
  // package's list (data-forspring-org-list). Hidden ones count too: a closed menu is still a list.
  const orgLists: OrgListObservation[] = []
  {
    const own = (el: Element) => el.closest('[data-forspring-org-list]') !== null
    const boxOf = (el: Element) =>
      el.closest(
        'ul, ol, menu, nav, fieldset, details, section, [role=menu], [role=listbox], [role=radiogroup]',
      ) ?? document.body
    const groups = new Map<Element, { orgs: Set<string>; kind: 'links' | 'choices' }>()
    const add = (el: Element, org: string, kind: 'links' | 'choices') => {
      const box = boxOf(el)
      const g = groups.get(box) ?? { orgs: new Set<string>(), kind }
      g.orgs.add(org)
      groups.set(box, g)
    }
    for (const a of document.body.querySelectorAll('a[href]')) {
      if (own(a)) continue
      let u: URL
      try {
        u = new URL(a.getAttribute('href')!, location.href)
      } catch {
        continue
      }
      const org = /^\/o\/([^/]+)/.exec(u.pathname)?.[1] ?? u.searchParams.get('org')
      if (org) add(a, decodeURIComponent(org), 'links')
    }
    for (const c of document.body.querySelectorAll(
      'button[name="org"], button[name="org_id"], input[name="org"], input[name="org_id"]',
    )) {
      if (
        own(c) ||
        (c instanceof HTMLInputElement && !['radio', 'checkbox', 'submit'].includes(c.type))
      )
        continue
      const v = (c as HTMLButtonElement | HTMLInputElement).value
      if (v) add(c, v, 'choices')
    }
    for (const [box, g] of groups)
      if (g.orgs.size >= 2)
        orgLists.push({ selector: selector(box), orgs: g.orgs.size, kind: g.kind })
    for (const sel of document.body.querySelectorAll('select[name="org"], select[name="org_id"]')) {
      if (own(sel)) continue
      const n = new Set([...(sel as HTMLSelectElement).options].map((o) => o.value).filter(Boolean))
        .size
      if (n >= 2) orgLists.push({ selector: selector(sel), orgs: n, kind: 'select' })
    }
  }

  // A language link shown as a command (D-88): a visible link to another language whose words are that language's
  // code or name ("EN", "English" on a Danish page), with nothing near it that shows the page's own language. The
  // rule, whatever drew it: ui's langSwitch() passes, and so does a site's own switcher that shows the current
  // language, or a pair that shows both.
  const langLinks: LangLinkObservation[] = []
  const pageLang = (document.documentElement.lang || '').slice(0, 2).toLowerCase()
  const LANG_WORDS: Record<string, string[]> = {
    da: ['da', 'dansk'],
    en: ['en', 'english', 'engelsk'],
    de: ['de', 'deutsch'],
    sv: ['sv', 'svenska'],
    nb: ['nb', 'no', 'norsk'],
    fi: ['fi', 'suomi'],
    fr: ['fr', 'français'],
    es: ['es', 'español'],
  }
  const shows = (el: Element) => {
    const r = el.getBoundingClientRect()
    return r.width >= 1 && r.height >= 1 && el.checkVisibility({ visibilityProperty: true })
  }
  const own = LANG_WORDS[pageLang] ?? [pageLang]
  // The page's own language shown inside `group`: its code or name as words (marked, plain or a link: "Dansk ·
  // English" shows both), or a control named for it ("Sprog: Dansk"). Only a group with the other language alone is
  // the fault Peter found.
  const stateIn = (group: Element) =>
    [...group.querySelectorAll('*')].some((e) => {
      if (!shows(e)) return false
      const name = (e.getAttribute('aria-label') ?? '').toLowerCase()
      if (name && own.some((w) => w.length > 2 && name.includes(w))) return true
      if (e.children.length > 0 && !e.matches('a, summary, button')) return false
      return own.includes((e.textContent ?? '').trim().toLowerCase())
    })
  if (pageLang)
    for (const a of document.body.querySelectorAll('a[hreflang]')) {
      // A footer's link to the other language is a plain link, not a switcher's face (ui's shell() footer has one).
      if (!shows(a) || a.closest('footer, [role=contentinfo]')) continue
      const to = (a.getAttribute('hreflang') ?? '').slice(0, 2).toLowerCase()
      const text = (a.textContent ?? '').trim()
      if (!to || to === pageLang || !(LANG_WORDS[to] ?? [to]).includes(text.toLowerCase())) continue
      const group =
        a.closest('ul, ol, nav, details, [role=group], [role=menu], [role=radiogroup]') ??
        a.parentElement ??
        a
      if (!stateIn(group)) langLinks.push({ selector: selector(a), text, page: pageLang, to })
    }

  // Internal words a customer reads (D-95, Peter 2026-12-01): what connects a product to an outside system is an
  // "Integration". Executor and connector (any form) and Danish forbindelse (any form or compound: forbindelsen,
  // AI-forbindelser, forbindelsesadresse) are internal. Read: visible text, and the names and hints a reader meets
  // (aria-label, title, placeholder, alt) and the document's title. Not read: code, kbd, samp, pre (identifiers and
  // commands), and an element marked data-third-party-words, whose words are another product's own labels ("Add custom
  // connector" in claude.ai). At most 20 per page.
  const WORD = /\b(?:executor|connector)\p{L}*|forbindelse\p{L}*/giu
  const words: WordObservation[] = []
  // What a reader can read: rendered, or inside a closed <details> that is itself rendered (an FAQ answer is read once
  // opened, D-105).
  const readable = (el: Element) => {
    if (el.checkVisibility({ visibilityProperty: true })) return true
    const d = el.closest('details:not([open])')
    return !!d && d.checkVisibility({ visibilityProperty: true })
  }
  const skipWords = (el: Element | null) =>
    !el ||
    !!el.closest(
      'code, kbd, samp, pre, script, style, template, noscript, [data-third-party-words]',
    )
  const wordsIn = (el: Element, text: string) => {
    for (const m of text.matchAll(WORD)) {
      if (words.length >= 20) return
      const at = m.index ?? 0
      // "i forbindelse med" is the Danish idiom "in connection with", not the thing an Integration is (D-101)
      if (
        /^forbindelse$/i.test(m[0]) &&
        /\bi $/i.test(text.slice(Math.max(0, at - 2), at)) &&
        /^ med\b/i.test(text.slice(at + m[0].length, at + m[0].length + 5))
      )
        continue
      const context = text
        .slice(Math.max(0, at - 30), at + m[0].length + 30)
        .replace(/\s+/g, ' ')
        .trim()
      words.push({ selector: selector(el), word: m[0], context })
    }
  }
  if (WORD.test(document.title)) wordsIn(document.documentElement, document.title)
  WORD.lastIndex = 0
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement
    const text = n.nodeValue ?? ''
    if (!/\S/.test(text) || skipWords(el) || !readable(el!)) continue
    wordsIn(el!, text)
  }
  for (const el of document.body.querySelectorAll(
    '[aria-label], [title], [placeholder], img[alt], input[alt]',
  ))
    if (!skipWords(el) && !el.closest('[hidden], [aria-hidden=true]'))
      for (const a of ['aria-label', 'title', 'placeholder', 'alt']) {
        const v = el.getAttribute(a)
        if (v) wordsIn(el, v)
      }

  // Danish "folk" as a label (D-107, Peter 2 Dec): the people in an organisation are "Brugere" in a Danish UI (Google
  // Workspace, Microsoft 365 and e-conomic say so; "medlem" is our access level). Read where a label is: a link, button,
  // summary, heading, tab, menu item, legend, table head or caption, and the name or title of a region, on a Danish
  // element. Running text ("invitere folk") is a sentence, not a label, and is left to a person.
  const PEOPLE = /\bfolk(?:et|s)?\b/iu
  const isDa = (el: Element) =>
    (el.closest('[lang]')?.getAttribute('lang') ?? '').toLowerCase().startsWith('da')
  const peopleIn = (el: Element, text: string) => {
    const m = PEOPLE.exec(text)
    if (m && words.length < 20)
      words.push({
        selector: selector(el),
        word: m[0],
        context: text.replace(/\s+/g, ' ').trim().slice(0, 80),
        kind: 'people',
      })
  }
  for (const el of document.body.querySelectorAll(
    'a, button, summary, h1, h2, h3, h4, h5, h6, legend, th, caption, [role=tab], [role=menuitem], [role=link], [role=button]',
  )) {
    if (!isDa(el) || skipWords(el) || !readable(el)) continue
    const text = el.textContent ?? ''
    if (text.length <= 60) peopleIn(el, text)
  }
  for (const el of document.body.querySelectorAll('[aria-label], [title]'))
    if (isDa(el) && !skipWords(el) && !el.closest('[hidden], [aria-hidden=true]'))
      for (const a of ['aria-label', 'title']) {
        const v = el.getAttribute(a)
        if (v && v.length <= 60) peopleIn(el, v)
      }
  if (isDa(document.documentElement) && document.title.length <= 60)
    peopleIn(document.documentElement, document.title)

  // Controls whose visible text is words (label-in-name, D-106, WCAG 2.5.3): button, a[href], summary, input[button|submit|
  // reset] and the widget roles. A select, a text field and a combobox button show a value, not a label, and are skipped; so are hidden and
  // aria-hidden controls, and text with no letter or digit or a single character (an icon glyph: "×", "…"). Each one read
  // gets data-ui-audit-lin; audit.ts reads its computed name from Chromium's accessibility tree and removes the mark.
  const labelControls: LabelControlObservation[] = []
  const ROLES =
    'button,link,tab,menuitem,menuitemcheckbox,menuitemradio,option,switch,checkbox,radio'
  for (const el of document.body.querySelectorAll(
    `button, a[href], summary, input[type=button], input[type=submit], input[type=reset], ${ROLES.split(
      ',',
    )
      .map((r) => `[role=${r}]`)
      .join(', ')}`,
  )) {
    if (labelControls.length >= 300) break
    if (
      !el.checkVisibility({ visibilityProperty: true }) ||
      el.closest('[aria-hidden=true], [hidden], [inert]')
    )
      continue
    // A combobox button (a shadcn Select trigger) shows its value, as a select does.
    if (el.matches('[role=combobox]')) continue
    // The words a reader sees and can say: the rendered text without aria-hidden parts (a monogram, a state word, an icon
    // glyph) and screen-reader-only spans (visually-hidden, sr-only, or one pixel and clipped), which are not on screen.
    // They are hidden for the read only (display: none), then put back.
    let raw: string
    if (el instanceof HTMLInputElement) raw = el.value
    else {
      const off: [HTMLElement, string][] = []
      for (const d of el.querySelectorAll<HTMLElement>('*')) {
        if (off.some(([o]) => o.contains(d))) continue
        const r = d.getBoundingClientRect()
        if (
          d.getAttribute('aria-hidden') === 'true' ||
          d.matches('.visually-hidden, .sr-only') ||
          (r.width <= 1 && r.height <= 1 && getComputedStyle(d).overflow !== 'visible')
        ) {
          off.push([d, d.style.display])
          d.style.display = 'none'
        }
      }
      raw = (el as HTMLElement).innerText
      for (const [d, display] of off) d.style.display = display
    }
    const text = (raw ?? '').replace(/\s+/g, ' ').trim()
    if (!/[\p{L}\p{N}]/u.test(text) || [...text].length < 2) continue
    el.setAttribute('data-ui-audit-lin', String(labelControls.length))
    labelControls.push({ selector: selector(el), text, n: labelControls.length })
  }

  // A lone item in a grid's last row (D-97): a grid of three or more columns, two or more rows of items, and a last row
  // that holds one item spanning one column. It reads as left over (sitespring.app's seven cards in three columns, 1 Dec).
  // Items: the grid's in-flow, rendered children. A last item that spans the row is a choice, not an orphan.
  const gridOrphans: GridOrphanObservation[] = []
  for (const g of document.body.querySelectorAll('*')) {
    const gs = getComputedStyle(g)
    if (gs.display !== 'grid' && gs.display !== 'inline-grid') continue
    if (!rendered(g) || !onScreen(g.getBoundingClientRect())) continue
    const columns = gs.gridTemplateColumns
      .replace(/\[[^\]]*\]/g, ' ')
      .trim()
      .split(/\s+(?![^(]*\))/)
      .filter((t) => t && t !== 'none').length
    if (columns < 3) continue
    const items = [...g.children].filter((c) => {
      const cs = getComputedStyle(c)
      return (
        rendered(c) &&
        cs.position !== 'absolute' &&
        cs.position !== 'fixed' &&
        c.getBoundingClientRect().width > 1
      )
    })
    if (items.length <= columns) continue
    const rows = new Map<number, Element[]>()
    for (const c of items) {
      const top = Math.round(c.getBoundingClientRect().top)
      const key = [...rows.keys()].find((k) => Math.abs(k - top) <= 2) ?? top
      ;(rows.get(key) ?? rows.set(key, []).get(key)!).push(c)
    }
    if (rows.size < 2) continue
    const last = rows.get(Math.max(...rows.keys()))!
    if (last.length !== 1) continue
    const lone = last[0]!.getBoundingClientRect().width
    const first = items[0]!.getBoundingClientRect().width
    if (lone > first * 1.5) continue
    gridOrphans.push({ selector: selector(g), items: items.length, columns })
  }

  // Blocks of text for ai-slop (D-100, D-128, D-129): collectSlopBlocks() (slop.ts, one definition shared with SiteSpring) has
  // read them in an earlier page.evaluate and marked each element data-ui-audit-slop; here each gets its selector.
  const textBlocks: TextBlockObservation[] = []
  for (const b of slopBlocks) {
    const el = document.querySelector(`[data-ui-audit-slop="${b.n}"]`)
    if (el) textBlocks.push({ selector: selector(el), lang: b.lang, text: b.text })
  }
  for (const el of document.querySelectorAll('[data-ui-audit-slop]'))
    el.removeAttribute('data-ui-audit-slop')

  const fonts = [
    ...new Set(
      [...document.fonts]
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family.replace(/^["']|["']$/g, '')),
    ),
  ]
  // button-shape (D-78): every button that draws a box (a fill or a border), as the button inventory measures one.
  // Not the switch or Google's button (their own sizes), an org list's rows (list rows), the select trigger (a button
  // that is a field: the field's box, D-197), or a link-styled button.
  const tokenPx = (name: string, fallback: number) => {
    if (!getComputedStyle(document.documentElement).getPropertyValue(name).trim()) return fallback
    const probe = document.createElement('div')
    probe.style.cssText = `position:absolute;visibility:hidden;inline-size:var(${name})`
    document.body.append(probe)
    const w = probe.getBoundingClientRect().width
    probe.remove()
    return Math.round(w * 100) / 100
  }
  const buttonTokens: ButtonTokens = {
    control: tokenPx('--control-height', 44),
    controlSmall: tokenPx('--control-height-small', 32),
    touch: tokenPx('--control-touch', 44),
    space1: tokenPx('--space-1', 4),
    space3: tokenPx('--space-3', 12),
    space5: tokenPx('--space-5', 20),
    space6: tokenPx('--space-6', 24),
    radius: tokenPx('--radius-control', 3),
    body: tokenPx('--text-chrome-body', 14),
    small: tokenPx('--text-content-small', 13),
  }
  const buttons: ButtonObservation[] = []
  for (const el of document.querySelectorAll(
    'button, .button, input[type="submit"], input[type="button"], input[type="reset"]',
  )) {
    if (
      el.matches('[role="switch"], .switch, .org-picker-row, .select-trigger') ||
      el.closest('.gsi, [data-slot]') ||
      !rendered(el)
    )
      continue
    const r = el.getBoundingClientRect()
    if (!onScreen(r) || r.width < 1) continue
    const cs = getComputedStyle(el)
    const border = parseFloat(cs.borderTopWidth)
    if (border === 0 && parse(cs.backgroundColor)[3] === 0 && !el.matches('.tag-remove')) continue
    let lines = 0
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    const tops: number[] = []
    while (walker.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      for (const q of range.getClientRects())
        if (q.width > 0 && !tops.some((t) => Math.abs(t - q.top) < 4)) tops.push(q.top)
    }
    lines = tops.length
    const r1 = (n: number) => Math.round(n * 10) / 10
    buttons.push({
      selector: selector(el),
      height: r1(r.height),
      width: r1(r.width),
      padY: r1(parseFloat(cs.paddingTop)),
      padX: r1(parseFloat(cs.paddingLeft)),
      radius: r1(Math.min(parseFloat(cs.borderTopLeftRadius), 999)),
      weight: cs.fontWeight,
      font: r1(parseFloat(cs.fontSize)),
      border: r1(border),
      lines,
    })
  }

  // field-shape: every text field that draws a box (a fill or a border). Not the choice controls, a range, a colour, a
  // file or a hidden input (their own shapes), a slot's field (--rich-app holds those), or Google's button.
  const fields: FieldObservation[] = []
  for (const el of document.querySelectorAll(
    'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="submit"], [type="button"], [type="reset"], [type="image"]), select, textarea',
  )) {
    if (el.matches('[role="switch"], .switch') || el.closest('.gsi, [data-slot]') || !rendered(el))
      continue
    const r = el.getBoundingClientRect()
    if (!onScreen(r) || r.width < 1) continue
    const cs = getComputedStyle(el)
    const border = parseFloat(cs.borderTopWidth)
    if (border === 0 && parse(cs.backgroundColor)[3] === 0) continue
    const r1 = (n: number) => Math.round(n * 10) / 10
    fields.push({
      selector: selector(el),
      kind: el.localName as 'input' | 'select' | 'textarea',
      // A list box, and a date or time field (Chromium's inner editor is taller than the 44px box: 47.8px), are at least the default height.
      list:
        (el instanceof HTMLSelectElement && (el.multiple || el.size > 1)) ||
        (el instanceof HTMLInputElement &&
          ['date', 'time', 'datetime-local', 'month', 'week'].includes(el.type)),
      height: r1(r.height),
      radius: r1(Math.min(parseFloat(cs.borderTopLeftRadius), 999)),
      border: r1(border),
      font: r1(parseFloat(cs.fontSize)),
      padX: r1(parseFloat(cs.paddingInlineStart)),
    })
  }

  // field-border (D-265): the edge of every field, a field-like trigger and a slot's field included, against its ground.
  const fieldEdges: FieldEdgeObservation[] = []
  for (const el of document.querySelectorAll(
    'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="submit"], [type="button"], [type="reset"], [type="image"]), select, textarea, button.select-trigger, [data-slot="input"], [data-slot="select-trigger"], [data-slot="textarea"]',
  )) {
    if (el.matches('[role="switch"], .switch, :disabled') || el.closest('.gsi') || !rendered(el))
      continue
    const r = el.getBoundingClientRect()
    if (!onScreen(r)) continue
    const cs = getComputedStyle(el)
    const ground = background(el.parentElement ?? el).bg
    const border = parseFloat(cs.borderTopWidth)
    const over = (c: Rgba): [number, number, number] | null =>
      ground && [
        c[0] * c[3] + ground[0] * (1 - c[3]),
        c[1] * c[3] + ground[1] * (1 - c[3]),
        c[2] * c[3] + ground[2] * (1 - c[3]),
      ]
    const line = parse(cs.borderTopColor)
    const fill = parse(cs.backgroundColor)
    const hasBorder = border > 0 && cs.borderTopStyle !== 'none' && line[3] > 0
    if (!hasBorder && fill[3] === 0) continue
    fieldEdges.push({
      selector: selector(el),
      edge: over(hasBorder ? line : fill),
      ground,
      from: hasBorder ? 'border' : 'fill',
    })
  }

  return {
    texts,
    boxes,
    smallTargets,
    primaries,
    fonts,
    slots,
    orgLists,
    langLinks,
    words,
    labelControls,
    gridOrphans,
    textBlocks,
    buttons,
    buttonTokens,
    fields,
    fieldEdges,
  }
}

// --- Layout: the spacing, alignment, popover and surface checks (D-41) ----------------------------

/** A border box in page coordinates (viewport ones for popovers), px. */
export type Box = { x: number; y: number; w: number; h: number }

export type ControlBox = {
  selector: string
  box: Box
}

export type ControlText = {
  selector: string
  /**
   * What the eye centres (D-42): from the first line's cap top to the last line's baseline, so a
   * descender, an accent or a lowercase-only word does not move it. An icon with no words: its glyph.
   */
  inkTop: number
  inkBottom: number
  lines: number
  /** The padding box: the border box less its borders. */
  boxTop: number
  boxBottom: number
}

/**
 * Something cut or out of place (D-42): text cut by a box that clips it with no ellipsis or line
 * clamp, text spilling out of the painted box it belongs to, a box past the window's sides, or a
 * scroller with more below and nothing that shows it.
 */
export type ClipObservation = {
  selector: string
  kind: 'cut' | 'spill' | 'viewport' | 'scroll'
  /** px past the edge, at most. */
  by: number
  /** The sides it crosses. */
  sides: string[]
  /** The text concerned, shortened, when there is one. */
  text: string
}

export type StackChild = {
  selector: string
  box: Box
  /** An auto margin on the start side of the stack axis: a deliberate separation (an action row's far end). */
  autoBefore: boolean
  autoAfter: boolean
}

export type StackObservation = {
  selector: string
  axis: 'block' | 'inline'
  children: StackChild[]
  /**
   * The gaps are not the author's spacing as such: a grid's tracks set them, or a flex container
   * shares out its free space (justify-content: space-*). off-scale skips these (D-42).
   */
  laidOut: boolean
}

export type PopoverObservation = {
  selector: string
  /** null when no trigger was found: no popovertarget, aria-controls, summary or anchor names it. */
  trigger: string | null
  /** Viewport coordinates, measured with the trigger in view. */
  box: Box
  triggerBox: Box | null
  viewport: { w: number; h: number }
  /** Its rows and controls at least half its inner width, each one's inset from its inner edges (D-76). */
  rows: { selector: string; start: number; end: number }[]
}

export type RegionObservation = {
  selector: string
  /** The region's own fill composited on the surface behind it, or null when it paints none. */
  fill: [number, number, number] | null
  /** The nearest painted ancestor ground, composited; the page's when none paints. */
  behind: [number, number, number]
  /** The border colour composited on the surface behind, when all four sides show; else null. */
  border: [number, number, number] | null
}

/** One field of a form: its box (a .field, or a label with its control and hint), and the label and control when they are separate boxes. */
export type FormItem = {
  selector: string
  box: Box
  label: { selector: string; box: Box } | null
  control: { selector: string; box: Box } | null
  /** Something that takes room (a note, a heading, a row that is not a field) stands between this item and the next. */
  breakAfter?: boolean
}

/** A visible form (D-87): its fields in DOM order, and the box that holds its submit button (a .actions row, or the button). */
export type FormObservation = {
  selector: string
  items: FormItem[]
  actions: { selector: string; box: Box } | null
  /** Something visible (a note, a heading) stands between the last field and the actions. */
  breakBeforeActions?: boolean
}

export type LayoutObservations = {
  controls: ControlBox[]
  /** Index pairs into controls that are one composite control and never measured against each other. */
  composite: [number, number][]
  texts: ControlText[]
  stacks: StackObservation[]
  regions: RegionObservation[]
  clips: ClipObservation[]
  forms: FormObservation[]
}

/**
 * The layout measurements (D-41), as collect(): one self-contained function sent to Chromium as
 * source, measuring only. The controls and composites are lead-bench's definitions
 * (D-41); audit.ts holds the thresholds.
 */
export function collectLayout(): LayoutObservations {
  const selector = (el: Element): string => {
    const parts: string[] = []
    for (
      let n: Element | null = el;
      n && n !== document.documentElement && parts.length < 3;
      n = n.parentElement
    ) {
      let seg = n.tagName.toLowerCase()
      if (n.id) {
        parts.unshift(`${seg}#${n.id}`)
        break
      }
      const classes = [...n.classList].slice(0, 2)
      if (classes.length) seg += '.' + classes.join('.')
      parts.unshift(seg)
    }
    return parts.join(' > ')
  }
  const page = (r: DOMRect): Box => ({
    x: r.left + scrollX,
    y: r.top + scrollY,
    w: r.width,
    h: r.height,
  })
  const view = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height })
  const visible = (el: Element): boolean => {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false
    if (el.closest("[inert], [aria-hidden='true']")) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  // The part of a box that shows: clipped by every ancestor that clips its overflow.
  const shown = (el: Element): DOMRect | null => {
    const r = el.getBoundingClientRect()
    let [l, t, rt, b] = [r.left, r.top, r.right, r.bottom]
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (s.overflowX === 'visible' && s.overflowY === 'visible' && s.clipPath === 'none') continue
      const c = n.getBoundingClientRect()
      if (s.overflowX !== 'visible' || s.clipPath !== 'none')
        [l, rt] = [Math.max(l, c.left), Math.min(rt, c.right)]
      if (s.overflowY !== 'visible' || s.clipPath !== 'none')
        [t, b] = [Math.max(t, c.top), Math.min(b, c.bottom)]
    }
    // Off the page sideways (the skip link at -9999px) or clipped to nothing.
    if (rt - l < 2 || b - t < 2 || rt + scrollX <= 0 || l >= document.documentElement.clientWidth)
      return null
    return new DOMRect(l, t, rt - l, b - t)
  }

  // A composite control's drawn box: the controls inside it are its parts, one control (control-gap), and the box is the
  // control a field's label is measured to (form-rhythm). The kit's multi-select marks its .mc-field so (D-154).
  const CONTROL_BOX = '[data-control-box]'
  // Controls. A checkbox or radio with its own label is one control, measured by its label.
  const CONTROL =
    'button, a[href].button, a[href][role="button"], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="combobox"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="menuitem"]'
  const labelOf = (el: Element): Element | null => {
    if (!(el instanceof HTMLInputElement) || !['checkbox', 'radio'].includes(el.type)) return null
    return (
      el.closest('label') ??
      (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null)
    )
  }
  const els: Element[] = []
  const controls: ControlBox[] = []
  for (const el of document.querySelectorAll(CONTROL)) {
    if (el.parentElement?.closest(CONTROL) && el.parentElement.closest(CONTROL) !== el) {
      // A control inside another (an input's own clear button) is part of it.
      if (!labelOf(el)) continue
    }
    const target = labelOf(el) ?? el
    if (!visible(el) && !(target !== el && visible(target))) continue
    const r = shown(target)
    if (!r) continue
    els.push(el)
    controls.push({ selector: selector(target), box: page(r) })
  }
  // A parent that draws one frame round its controls (a segmented group): a border on all four sides.
  const framed = (el: Element | null): boolean => {
    if (!el) return false
    const fs = getComputedStyle(el)
    return ['top', 'right', 'bottom', 'left'].every(
      (side) =>
        parseFloat(fs.getPropertyValue(`border-${side}-width`)) >= 1 &&
        !['none', 'hidden'].includes(fs.getPropertyValue(`border-${side}-style`)) &&
        !fs.getPropertyValue(`border-${side}-color`).endsWith(', 0)') &&
        fs.getPropertyValue(`border-${side}-color`) !== 'transparent',
    )
  }
  const inside = (a: Box, b: Box) =>
    a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1
  const gapOf = (a: Box, b: Box) =>
    Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h))
  const composite: [number, number][] = []
  for (let i = 0; i < els.length; i++)
    for (let j = i + 1; j < els.length; j++) {
      const [a, b] = [els[i]!, els[j]!]
      const [la, lb] = [labelOf(a) ?? a, labelOf(b) ?? b]
      const [ba, bb] = [controls[i]!.box, controls[j]!.box]
      const tabs =
        a.getAttribute('role') === 'tab' &&
        b.getAttribute('role') === 'tab' &&
        a.closest('[role="tablist"]') !== null &&
        a.closest('[role="tablist"]') === b.closest('[role="tablist"]')
      // Radios of one name are one choice, a segmented control when drawn as one box.
      const radios =
        a instanceof HTMLInputElement &&
        b instanceof HTMLInputElement &&
        a.type === 'radio' &&
        b.type === 'radio' &&
        a.name !== '' &&
        a.name === b.name &&
        a.form === b.form
      // One control drawn inside another's box (an input's clear or reveal button, a date field's
      // calendar button, an icon button in a combobox's wrapper), wherever it sits in the DOM.
      const within = inside(ba, bb) || inside(bb, ba)
      // Siblings in one framed group with nothing between them: a segmented control.
      const group =
        la.parentElement !== null &&
        la.parentElement === lb.parentElement &&
        framed(la.parentElement) &&
        gapOf(ba, bb) < 1
      // Two rows of one org list (D-166): choice rows divided by the list's 1px border, not separate controls.
      const orgList = a.closest('.org-picker-list')
      const orgRows =
        a.matches('.org-picker-row') &&
        b.matches('.org-picker-row') &&
        orgList !== null &&
        orgList === b.closest('.org-picker-list')
      // Controls drawn in one box that says so ([data-control-box]: the multi-select's field, its chips' x
      // buttons and its input, D-154): one control, however its parts wrap or overhang inside it.
      const boxed =
        la.closest(CONTROL_BOX) !== null && la.closest(CONTROL_BOX) === lb.closest(CONTROL_BOX)
      if (
        la.contains(lb) ||
        lb.contains(la) ||
        tabs ||
        radios ||
        within ||
        group ||
        orgRows ||
        boxed
      )
        composite.push([i, j])
    }

  // The label's ink in each button-like control: buttons, links drawn as buttons, chips, summaries,
  // tabs and menu items (D-42). The baseline is the text's content area top plus the font's ascent,
  // as the browser lays it out (both whole pixels); the cap height is the font's H. Measured so, it
  // matches a screenshot's ink rows within half a pixel (test/audit.test.ts).
  const metrics = document.createElement('canvas').getContext('2d')!
  const fontOf = (e: Element) => {
    const fs = getComputedStyle(e)
    metrics.font = `${fs.fontStyle} ${fs.fontWeight} ${fs.fontSize} ${fs.fontFamily}`
    return {
      ascent: metrics.measureText('H').fontBoundingBoxAscent,
      cap: metrics.measureText('H').actualBoundingBoxAscent,
    }
  }
  const texts: ControlText[] = []
  for (const el of document.querySelectorAll(
    'button, a[href].button, a[href][role="button"], a[href].chip, summary, [role="button"], [role="tab"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]',
  )) {
    if (!visible(el) || !shown(el)) continue
    // Only what shows: words for a screen reader alone (a visually-hidden span, clipped to nothing),
    // zero-size, invisible or aria-hidden text are not the label. When no words show, the glyph
    // (an icon's svg) is the visible content and is measured instead.
    const hidden = (n: Element): boolean => {
      for (let e: Element | null = n; e && e !== el.parentElement; e = e.parentElement) {
        if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return true
        if (e !== el && e.getAttribute('aria-hidden') === 'true') return true
        const es = getComputedStyle(e)
        if (/inset\(50%/.test(es.clipPath) || (es.clip !== 'auto' && es.clip !== '')) return true
        const er = e.getBoundingClientRect()
        if (er.width <= 1 || er.height <= 1) return true
      }
      return false
    }
    const bands: { top: number; bottom: number }[] = []
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!(n.textContent ?? '').trim() || hidden(n.parentElement!)) continue
      const f = fontOf(n.parentElement!)
      const range = document.createRange()
      range.selectNodeContents(n)
      for (const r of range.getClientRects())
        if (r.width > 0 && r.height > 0)
          bands.push({ top: r.top + f.ascent - f.cap, bottom: r.top + f.ascent })
    }
    if (!bands.length)
      for (const svg of el.querySelectorAll('svg')) {
        const r = svg.getBoundingClientRect()
        // An aria-hidden icon is still what the eye sees; only an invisible or clipped one is not.
        const p = svg.parentElement === el ? null : svg.parentElement
        if (
          r.width > 1 &&
          r.height > 1 &&
          svg.checkVisibility({ visibilityProperty: true }) &&
          !(p && hidden(p))
        )
          bands.push({ top: r.top, bottom: r.bottom })
      }
    if (!bands.length) continue
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    texts.push({
      selector: selector(el),
      inkTop: Math.min(...bands.map((x) => x.top)),
      inkBottom: Math.max(...bands.map((x) => x.bottom)),
      lines: new Set(bands.map((x) => Math.round(x.bottom))).size,
      boxTop: r.top + parseFloat(s.borderTopWidth),
      boxBottom: r.bottom - parseFloat(s.borderBottomWidth),
    })
  }

  // Stacks: one-axis flex and grid containers, and ui's flow and stack containers (components.css).
  const FLOW = 'main, section:not([class]), .card, .dialog-body, form:not([class]), .stack'
  const stacks: StackObservation[] = []
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue
    const s = getComputedStyle(el)
    let axis: 'block' | 'inline' | null = null
    if (/flex/.test(s.display)) axis = s.flexDirection.startsWith('column') ? 'block' : 'inline'
    else if (/grid/.test(s.display)) {
      const cols = s.gridTemplateColumns.split(' ').filter(Boolean).length
      const rows = s.gridTemplateRows.split(' ').filter(Boolean).length
      axis = cols <= 1 ? 'block' : rows <= 1 ? 'inline' : null
    } else if (el.matches(FLOW)) axis = 'block'
    if (!axis) continue
    const kids: Element[] = []
    const take = (p: Element) => {
      for (const c of p.children) {
        if (getComputedStyle(c).display === 'contents') take(c)
        else kids.push(c)
      }
    }
    take(el)
    const children: StackChild[] = []
    // An empty child that grows (the bar's spacer) parts its neighbours on purpose, as an auto margin does.
    let spacer = false
    for (const c of kids) {
      if (['SCRIPT', 'STYLE', 'TEMPLATE', 'DIALOG'].includes(c.tagName)) continue
      const cs = getComputedStyle(c)
      if (!visible(c)) {
        if (/flex/.test(s.display) && parseFloat(cs.flexGrow) > 0 && cs.display !== 'none')
          spacer = true
        continue
      }
      if (cs.position === 'absolute' || cs.position === 'fixed') continue
      const map = c.computedStyleMap()
      const auto = (prop: string) => String(map.get(prop)) === 'auto'
      children.push({
        selector: selector(c),
        box: page(c.getBoundingClientRect()),
        autoBefore: spacer || (axis === 'inline' ? auto('margin-left') : auto('margin-top')),
        autoAfter: axis === 'inline' ? auto('margin-right') : auto('margin-bottom'),
      })
      spacer = false
    }
    const laidOut = /grid/.test(s.display) || /space-/.test(s.justifyContent)
    if (children.length >= 2) stacks.push({ selector: selector(el), axis, children, laidOut })
  }

  // Regions: panes that must read apart from the ground behind them.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const rgba = (c: string): [number, number, number, number] => {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = '#000'
    ctx.fillStyle = c
    ctx.fillRect(0, 0, 1, 1)
    const d = ctx.getImageData(0, 0, 1, 1).data
    return [d[0]!, d[1]!, d[2]!, d[3]! / 255]
  }
  const over = (
    top: [number, number, number, number],
    under: [number, number, number],
  ): [number, number, number] => {
    const a = top[3]
    return [
      top[0] * a + under[0] * (1 - a),
      top[1] * a + under[1] * (1 - a),
      top[2] * a + under[2] * (1 - a),
    ]
  }
  const dark =
    matchMedia('(prefers-color-scheme: dark)').matches &&
    getComputedStyle(document.documentElement).colorScheme !== 'light'
  const ground = (el: Element | null): [number, number, number] => {
    const layers: [number, number, number, number][] = []
    for (let n = el; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor)
      if (c[3] > 0) {
        layers.push(c)
        if (c[3] >= 1) break
      }
    }
    let out: [number, number, number] = dark ? [18, 18, 18] : [255, 255, 255]
    for (const l of layers.reverse()) out = over(l, out)
    return out
  }
  // A section is a region only when it paints a fill or a border of its own: a plain section with a
  // heading and flow content is a part of the page, not a pane.
  const REGION = '.card, .panel, aside, [role="region"], dialog, section'
  const regions: RegionObservation[] = []
  for (const el of document.querySelectorAll(REGION)) {
    if (!visible(el)) continue
    // A region inside a region card is the nested-card rule's: the fix there is to flatten it.
    let outer = el.parentElement?.closest(REGION) ?? null
    while (
      outer &&
      outer.tagName === 'SECTION' &&
      !outer.matches('.card, .panel, [role="region"]') &&
      rgba(getComputedStyle(outer).backgroundColor)[3] === 0 &&
      !framed(outer)
    )
      outer = outer.parentElement?.closest(REGION) ?? null
    if (outer && rgba(getComputedStyle(outer).backgroundColor)[3] > 0) continue
    const s = getComputedStyle(el)
    // An open modal dialog sits over the page; the page's ground is behind it.
    const behind = ground(el instanceof HTMLDialogElement ? document.body : el.parentElement)
    const own = rgba(s.backgroundColor)
    const sides = ['top', 'right', 'bottom', 'left'].map((side) => ({
      w: parseFloat(s.getPropertyValue(`border-${side}-width`)),
      style: s.getPropertyValue(`border-${side}-style`),
      c: rgba(s.getPropertyValue(`border-${side}-color`)),
    }))
    const all = sides.every(
      (x) => x.w >= 1 && x.style !== 'none' && x.style !== 'hidden' && x.c[3] > 0,
    )
    // A section with a rule on one side is divided, not framed: it is a region only with a fill or a
    // border on all four sides.
    if (
      el.tagName === 'SECTION' &&
      !el.matches('.card, .panel, [role="region"]') &&
      own[3] === 0 &&
      !all
    )
      continue
    regions.push({
      selector: selector(el),
      fill: own[3] > 0 ? over(own, behind) : null,
      behind,
      border: all ? over(sides[0]!.c, behind) : null,
    })
  }

  // Clipping (D-42). Text cut by the nearest box that clips it, unless that box says it means to (an
  // ellipsis across, a line clamp down); text out of the painted box it is written in; and what
  // pushes the page past the window's sides.
  const clips: ClipObservation[] = []
  const short = (t: string) =>
    t.trim().replace(/\s+/g, ' ').length > 32
      ? `${t.trim().replace(/\s+/g, ' ').slice(0, 31)}…`
      : t.trim().replace(/\s+/g, ' ')
  const srOnly = (e: Element): boolean => {
    for (let n: Element | null = e; n && n !== document.body; n = n.parentElement) {
      const ns = getComputedStyle(n)
      if (/inset\(50%/.test(ns.clipPath) || (ns.clip !== 'auto' && ns.clip !== '')) return true
      const nr = n.getBoundingClientRect()
      if (nr.width <= 1 || nr.height <= 1) return true
    }
    return false
  }
  const clipper = (e: Element | null): Element | null => {
    for (let n = e; n && n !== document.documentElement; n = n.parentElement) {
      const ns = getComputedStyle(n)
      if (ns.overflowX !== 'visible' || ns.overflowY !== 'visible') return n
    }
    return null
  }
  const painted = (e: Element): boolean =>
    rgba(getComputedStyle(e).backgroundColor)[3] > 0 || framed(e)
  const seen = new Set<string>()
  const add = (o: ClipObservation) => {
    const key = `${o.kind} ${o.selector}`
    if (seen.has(key)) return
    seen.add(key)
    clips.push(o)
  }
  // Which sides of [l, t, r, b] the rects cross by more than 1 px, and by how much at most.
  const cross = (rects: DOMRect[], [l, t, r, b]: number[], x: boolean, y: boolean) => {
    const sides = new Set<string>()
    let by = 0
    const past = (side: string, d: number) => {
      if (d <= 1) return
      sides.add(side)
      by = Math.max(by, d)
    }
    for (const q of rects) {
      if (x) past('start', l! - q.left)
      if (x) past('end', q.right - r!)
      if (y) past('top', t! - q.top)
      if (y) past('bottom', q.bottom - b!)
    }
    return { sides: [...sides], by: Math.round(by * 10) / 10 }
  }
  const scrolls = (o: string) => o === 'auto' || o === 'scroll'
  const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = textWalker.nextNode(); n; n = textWalker.nextNode()) {
    const host = n.parentElement
    if (
      !host ||
      !(n.textContent ?? '').trim() ||
      ['SCRIPT', 'STYLE', 'TEMPLATE', 'TITLE', 'OPTION'].includes(host.tagName)
    )
      continue
    if (
      !host.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
      host.closest("[inert], [aria-hidden='true'], select") ||
      srOnly(host) ||
      // a phone bar's brand word that does not fit drops wholly below the brand's box and is not drawn: the mark only, by design (bar-word-cut)
      (() => {
        const b = host.closest('.bar-one-row .brand')
        return !!b && host.getBoundingClientRect().top >= b.getBoundingClientRect().bottom - 1
      })()
    )
      continue
    const range = document.createRange()
    range.selectNodeContents(n)
    const rects = [...range.getClientRects()].filter((q) => q.width > 0 && q.height > 0)
    if (!rects.length) continue
    const text = short(n.textContent ?? '')
    // Cut: by the nearest box that clips, against its padding box. A scroller shows the rest on
    // scrolling; an ellipsis is meant across, a line clamp down.
    const c = clipper(host)
    if (c && c !== document.body) {
      const cs = getComputedStyle(c)
      const cr = c.getBoundingClientRect()
      const pad = [
        cr.left + parseFloat(cs.borderLeftWidth),
        cr.top + parseFloat(cs.borderTopWidth),
        cr.right - parseFloat(cs.borderRightWidth),
        cr.bottom - parseFloat(cs.borderBottomWidth),
      ]
      const ellipsis =
        cs.textOverflow === 'ellipsis' || getComputedStyle(host).textOverflow === 'ellipsis'
      const clamp = (cs.getPropertyValue('-webkit-line-clamp') || 'none') !== 'none'
      const cut = cross(
        rects,
        pad,
        !scrolls(cs.overflowX) && cs.overflowX !== 'visible' && !ellipsis,
        !scrolls(cs.overflowY) && cs.overflowY !== 'visible' && !clamp,
      )
      if (cut.sides.length) add({ selector: selector(c), kind: 'cut', ...cut, text })
    }
    // Spill: out of the painted box the words are written in (a button, a chip, a badge, a card), when
    // nothing between clips them (what a box clips is the cut check's).
    let box: Element | null = host
    while (box && box !== document.body && !painted(box)) box = box.parentElement
    if (box && box !== document.body && !(c && box.contains(c))) {
      const br = box.getBoundingClientRect()
      const spill = cross(rects, [br.left, br.top, br.right, br.bottom], true, true)
      if (spill.sides.length) add({ selector: selector(box), kind: 'spill', ...spill, text })
    }
  }
  // A scroller with more below it and no cue (kw55-c2fix's case, 0.28.2): the reader sees a box that
  // ends. A cue is a background layer that scrolls with the content (background-attachment: local),
  // as .table-wrap's shadows do. The platform's scrollbar is no cue: an overlay scrollbar (macOS,
  // phones) is not drawn until the reader scrolls. Sideways is not counted: a cut column reads as more.
  for (const el of document.body.querySelectorAll('*')) {
    const es = getComputedStyle(el)
    if (!scrolls(es.overflowY) || !visible(el)) continue
    const more = el.scrollHeight - el.clientHeight - el.scrollTop
    if (more <= 1 || /\blocal\b/.test(es.backgroundAttachment)) continue
    add({
      selector: selector(el),
      kind: 'scroll',
      by: Math.round(more * 10) / 10,
      sides: ['bottom'],
      text: '',
    })
  }

  // Past the window's sides: the outermost visible box that crosses, unless a clipping box holds it.
  const W = document.documentElement.clientWidth
  if (
    document.documentElement.scrollWidth > W + 1 ||
    [...document.body.children].some((e) => e.getBoundingClientRect().left < -1)
  )
    for (const el of document.body.querySelectorAll('*')) {
      if (!visible(el) || srOnly(el)) continue
      const er = el.getBoundingClientRect()
      if (er.right - W <= 1 && -er.left <= 1) continue
      // Held inside something that clips or scrolls: that box is what shows.
      const holder = clipper(el.parentElement)
      if (holder && holder !== document.body && holder !== document.documentElement) continue
      // Only the outermost box that crosses; its children cross because it does.
      const p = el.parentElement!.getBoundingClientRect()
      if (el.parentElement !== document.body && (p.right - W > 1 || -p.left > 1)) continue
      // Parked off-screen on purpose (a skip link at -9999px until it is focused).
      if (er.right <= 0 || er.left >= W) continue
      add({
        selector: selector(el),
        kind: 'viewport',
        ...cross([er], [0, 0, W, 0], true, false),
        text: '',
      })
    }

  // Forms (D-87): each visible form's fields (a .field, or a label with its control; hints and errors count with their
  // field) in DOM order, and the box of its submit button's row. Measured as drawn: a form spaced by gap, margin or
  // padding is fine when the boxes are the right distance apart.
  const FIELD_CONTROL =
    'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea, [role="combobox"]'
  const forms: FormObservation[] = []
  // A label is named with what it is for, so two rows of one markup tell apart: label[for="mon-from"].
  const named = (l: Element): string =>
    selector(l) + (l.getAttribute('for') ? `[for="${l.getAttribute('for')}"]` : '')
  for (const form of document.querySelectorAll('form')) {
    if (!visible(form)) continue
    const union = (...list: (Element | null)[]): Box => {
      const rs = list.filter((e): e is Element => e !== null).map((e) => e.getBoundingClientRect())
      const [l, t] = [Math.min(...rs.map((r) => r.left)), Math.min(...rs.map((r) => r.top))]
      const [rt, b] = [Math.max(...rs.map((r) => r.right)), Math.max(...rs.map((r) => r.bottom))]
      return page(new DOMRect(l, t, rt - l, b - t))
    }
    const claimed: Element[] = []
    const found: { el: Element; item: FormItem }[] = []
    // A field: a .field, or the element that holds a composite control's box with its label and help (the multi-select).
    for (const f of form.querySelectorAll(`.field, :has(> ${CONTROL_BOX})`)) {
      if (!visible(f) || claimed.some((c) => c.contains(f))) continue
      claimed.push(f)
      const label = [...f.querySelectorAll('label')].find((l) => visible(l)) ?? null
      const part = [...f.querySelectorAll(FIELD_CONTROL)].find((c) => visible(c)) ?? null
      // A composite's input is a part: its box is the control (the input sits in it, after chips that wrap).
      const box = part?.closest(CONTROL_BOX)
      const control = box && f.contains(box) ? box : part
      // A label in a head beside a tooltip button (ui's .field-head) is as tall as the head.
      const head =
        label?.closest('.field-head') && f.contains(label.closest('.field-head'))
          ? label.closest('.field-head')!
          : label
      found.push({
        el: f,
        item: {
          selector: selector(f),
          box: page(f.getBoundingClientRect()),
          label:
            label && head && !label.contains(control)
              ? { selector: named(label), box: page(head.getBoundingClientRect()) }
              : null,
          control: control
            ? { selector: selector(control), box: page(control.getBoundingClientRect()) }
            : null,
        },
      })
    }
    for (const lab of form.querySelectorAll('label')) {
      if (!visible(lab) || claimed.some((c) => c.contains(lab))) continue
      const forId = lab.getAttribute('for')
      const wraps = lab.querySelector(FIELD_CONTROL)
      const own = wraps ?? (forId ? form.querySelector(`#${CSS.escape(forId)}`) : null)
      if (!own || !own.matches(FIELD_CONTROL) || !visible(own)) continue
      const control = own.closest(CONTROL_BOX) ?? own
      const next = control.nextElementSibling
      const hint = next && next.matches('.hint, .field-error') && visible(next) ? next : null
      claimed.push(lab)
      found.push({
        el: lab,
        item: {
          selector: named(lab),
          box: wraps ? union(lab, hint) : union(lab, control, hint),
          label: wraps ? null : { selector: named(lab), box: page(lab.getBoundingClientRect()) },
          control: { selector: selector(control), box: page(control.getBoundingClientRect()) },
        },
      })
    }
    for (const fs of form.querySelectorAll('fieldset')) {
      if (!visible(fs) || claimed.some((c) => c.contains(fs) || fs.contains(c))) continue
      claimed.push(fs)
      found.push({
        el: fs,
        item: {
          selector: selector(fs),
          box: page(fs.getBoundingClientRect()),
          label: null,
          control: null,
        },
      })
    }
    found.sort((a, b) =>
      a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    if (!found.length) continue
    // The first field of a fieldset stands where its legend does: the legend is the fieldset's own heading.
    for (const fs of form.querySelectorAll('fieldset')) {
      const first = found.find((x) => fs.contains(x.el) && x.el !== fs)
      const legend = fs.querySelector(':scope > legend')
      if (first && legend && visible(legend)) {
        const top = Math.min(first.item.box.y, legend.getBoundingClientRect().top + scrollY)
        first.item.box = { ...first.item.box, y: top, h: first.item.box.y + first.item.box.h - top }
      }
    }
    // Something between two items breaks a run of table rows: a note, a heading, a row that is not a field (D-87).
    const everything = [...form.querySelectorAll('*')].filter(
      (e) => visible(e) && e.getBoundingClientRect().height > 0,
    )
    for (let i = 0; i + 1 < found.length; i++) {
      const [x, y] = [found[i]!, found[i + 1]!]
      const [from, to] = [x.item.box.y + x.item.box.h, y.item.box.y]
      // Two fields in different lines of one wrapping flex row (a filter row at a narrow width) are not stacked
      // fields: the gap between the lines is the row's wrap gap, not --rhythm-stack (D-215).
      // The nearest ancestor holding both fields is the row; the fields sit in different items of it.
      let parent = x.el.parentElement
      while (parent && !parent.contains(y.el)) parent = parent.parentElement
      if (parent && !x.el.contains(y.el) && to >= from) {
        const ps = getComputedStyle(parent)
        const itemOf = (e: Element): Element => {
          let n = e
          while (n.parentElement && n.parentElement !== parent) n = n.parentElement
          return n
        }
        // Only a row meant to hold more than one item per line: items with a basis under the row's width.
        // Full-width items (w-full, flex: 0 0 100%, basis auto) are a vertical stack and stay measured.
        const basis = getComputedStyle(itemOf(x.el)).flexBasis
        const multi = basis.endsWith('px')
          ? parseFloat(basis) < parent.clientWidth
          : basis.endsWith('%') && parseFloat(basis) < 100
        if (
          multi &&
          /flex/.test(ps.display) &&
          ps.flexWrap.startsWith('wrap') &&
          ps.flexDirection.startsWith('row') &&
          itemOf(x.el) !== itemOf(y.el)
        ) {
          x.item.breakAfter = true
          continue
        }
      }
      if (to - from < 1) continue
      x.item.breakAfter = everything.some((e) => {
        if (x.el.contains(e) || y.el.contains(e)) return false
        const r = page(e.getBoundingClientRect())
        return r.y >= from - 1 && r.y + r.h <= to + 1
      })
    }
    const submits = [
      ...form.querySelectorAll('button[type="submit"], button:not([type]), input[type="submit"]'),
    ].filter((b) => visible(b) && !claimed.some((c) => c.contains(b)))
    const last = submits[submits.length - 1]
    // A dialog's footer is the dialog's own region (its padding, not the form's rhythm).
    // A form laid out as a row that wraps (an inline search form: a label, a field, a button) has no actions row below its fields.
    const fs = getComputedStyle(form)
    const inline = /flex/.test(fs.display) && fs.flexDirection.startsWith('row')
    const row =
      last && !inline && !last.closest('.dialog-actions')
        ? (last.closest('.actions, .form-actions') ?? last)
        : null
    const actions =
      row && form.contains(row)
        ? { selector: selector(row), box: page(row.getBoundingClientRect()) }
        : null
    const tail = found[found.length - 1]
    const breakBeforeActions = !!(
      actions &&
      tail &&
      everything.some((e) => {
        if (tail.el.contains(e) || row!.contains(e) || e.contains(row!)) return false
        const r = page(e.getBoundingClientRect())
        return r.y >= tail.item.box.y + tail.item.box.h - 1 && r.y + r.h <= actions.box.y + 1
      })
    )
    forms.push({
      selector: selector(form),
      items: found.map((x) => x.item),
      actions,
      ...(breakBeforeActions ? { breakBeforeActions } : {}),
    })
  }

  return { controls, composite, texts, stacks, regions, clips, forms }
}

/**
 * The open popovers and menus, each with its trigger, in viewport coordinates (D-41): a details
 * element's positioned panel, and a native popover with the button that opens it. Self-contained,
 * like collect(). probePopovers() in audit.ts opens each trigger and calls it; a probe of its own
 * (the screens bench's) can do the same.
 */
export function collectPopovers(): PopoverObservation[] {
  const selector = (el: Element): string => {
    const parts: string[] = []
    for (
      let n: Element | null = el;
      n && n !== document.documentElement && parts.length < 3;
      n = n.parentElement
    ) {
      let seg = n.tagName.toLowerCase()
      if (n.id) {
        parts.unshift(`${seg}#${n.id}`)
        break
      }
      const classes = [...n.classList].slice(0, 2)
      if (classes.length) seg += '.' + classes.join('.')
      parts.unshift(seg)
    }
    return parts.join(' > ')
  }
  const box = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height })
  const visible = (el: Element) =>
    el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 1
  const vp = { w: document.documentElement.clientWidth, h: innerHeight }
  const panels: [Element, Element][] = []
  for (const d of document.querySelectorAll('details[open]')) {
    const summary = d.querySelector(':scope > summary')
    if (!summary) continue
    for (const c of d.children) {
      if (c === summary) continue
      const pos = getComputedStyle(c).position
      if ((pos === 'absolute' || pos === 'fixed') && visible(c)) panels.push([c, summary])
    }
  }
  // A popover's trigger: the button that names it (popovertarget, or aria-controls on a script-driven
  // menu), else the element its CSS anchors it to (position-anchor's anchor-name).
  const triggerOf = (p: Element): Element | null => {
    if (p.id) {
      const id = CSS.escape(p.id)
      const named = document.querySelector(`[popovertarget="${id}"], [aria-controls~="${id}"]`)
      if (named) return named
    }
    const anchor = getComputedStyle(p).getPropertyValue('position-anchor').trim()
    if (anchor && anchor !== 'auto' && anchor !== 'none')
      for (const e of document.querySelectorAll('*'))
        if (
          e !== p &&
          getComputedStyle(e)
            .getPropertyValue('anchor-name')
            .split(',')
            .map((n) => n.trim())
            .includes(anchor)
        )
          return e
    return null
  }
  const panels2: [Element, Element | null][] = [...panels]
  for (const p of document.querySelectorAll(':popover-open'))
    if (visible(p)) panels2.push([p, triggerOf(p)])
  // menu-row-inset (D-76): the rows and controls that span the panel (half its inner width or more) and
  // how far each sits in from the panel's inner edges, so the audit can hold them to one inset.
  const rowsOf = (p: Element) => {
    const r = p.getBoundingClientRect()
    const s = getComputedStyle(p)
    const [l, e] = [
      r.left + parseFloat(s.borderLeftWidth),
      r.right - parseFloat(s.borderRightWidth),
    ]
    return [
      ...p.querySelectorAll(
        'a[href], button, summary, input:not([type=hidden]), select, textarea, [role=menuitem], [role=option]',
      ),
    ]
      .filter((c) => visible(c) && c.getBoundingClientRect().width >= (e - l) / 2)
      .map((c) => {
        const b = c.getBoundingClientRect()
        return {
          selector: selector(c),
          start: Math.round((b.left - l) * 10) / 10,
          end: Math.round((e - b.right) * 10) / 10,
        }
      })
  }
  return panels2.map(([p, t]) => ({
    selector: selector(p),
    trigger: t ? selector(t) : null,
    box: box(p.getBoundingClientRect()),
    triggerBox: t ? box(t.getBoundingClientRect()) : null,
    viewport: vp,
    rows: rowsOf(p),
  }))
}

/**
 * framesInView: runs one self-contained function in each DIRECT frame of the page (Playwright's frame.evaluate, so a sandboxed region
 * frame, which the page itself cannot read, is read too) and returns its answer with the frame's place among the document's iframes
 * (the index barProbe's `frames` boxes carry). A frame that went away or cannot be read is left out. Shared by every rule that must
 * look inside a region frame (bar-gap, D-121).
 */
export async function framesInView<T>(
  page: Page,
  fn: () => T,
): Promise<{ index: number; result: Awaited<T> }[]> {
  const out: { index: number; result: Awaited<T> }[] = []
  for (const f of page.frames()) {
    if (f.parentFrame() !== page.mainFrame()) continue
    try {
      const handle = await f.frameElement()
      const index = await handle.evaluate((e) =>
        [...document.querySelectorAll('iframe')].indexOf(e as HTMLIFrameElement),
      )
      out.push({ index, result: (await f.evaluate(fn)) as Awaited<T> })
    } catch {
      // a frame that went away, or one that cannot be read
    }
  }
  return out
}
