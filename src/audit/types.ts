// The audit's output shape (suite-standards §6: JSON on stdout by default). A finding names the rule,
// the element (a short CSS path), what was measured and what the standard expects.

type Severity = 'error' | 'warning' | 'review'

type Rule =
  | 'page-load'
  | 'contrast'
  | 'text-min'
  | 'font-size'
  | 'font-family'
  | 'radius'
  | 'spacing'
  | 'target-size'
  | 'target-primary'
  | 'palette'
  | 'primitive'
  | 'axe'
  | 'third-party'
  | 'js-budget'
  | 'control-gap'
  | 'control-text-centre'
  | 'stack-rhythm'
  | 'form-rhythm'
  | 'popover-anchor'
  | 'menu-row-inset'
  | 'surface-distinct'
  | 'off-scale'
  | 'clip'
  | 'own-org-list'
  | 'lang-switch'
  | 'consent-headers'
  | 'button-shape'
  | 'field-shape'
  | 'customer-words'
  | 'label-in-name'
  | 'grid-orphan'
  | 'ai-slop'
  | 'check-shape'
  | 'row-action-centre'
  | 'control-padding'
  | 'line-clip'
  | 'kit-leak'
  | 'kit-class'
  | 'bar-gap'
  | 'control-wrap'
  | 'viewport-spacing'
  | 'radius-consistency'
  | 'measure'
  | 'row-action-size'
  | 'orphan-glyph'
  | 'button-gap'
  | 'hit-area'
  | 'looks-like-control'
  | 'bar-overlap'
  | 'bar-one-look'
  | 'one-sided-border'
  | 'control-radius'
  | 'control-height'
  | 'oversized-h1'
  | 'gradient-text'
  | 'bounce-easing'
  | 'tight-leading'
  | 'skipped-heading'
  | 'icon-tile-stack'
  | 'kicker-above-heading'
  | 'alignment-shared-edge'
  | 'alignment-shared-baseline'
  | 'alignment-ink-centre'
  | 'alignment-padding-over-gap'
  | 'alignment-even-gaps'
  | 'alignment-symbol-line'

export type Finding = {
  rule: Rule
  severity: Severity
  selector: string
  value: string
  expected: string
  note: string
  /** How many elements on the page gave this same finding, when more than one. */
  count?: number
  /** The platform drew the element (the kit's bar or panel, a data-platform-* mark, the kit's own classes): the look rules are errors on it, D-144. */
  platform?: true
}

export type Theme = 'light' | 'dark'

export type PageResult = {
  url: string
  width: number
  theme: Theme
  findings: Finding[]
  /** How long the page took to go quiet after load (ms), at most SETTLE_MAX. Absent when the page did not load. */
  settleMs?: number
}

export type AuditResult = {
  ok: boolean
  pages: PageResult[]
}

export type Refusal = { ok: false; reason: string; note: string }

export type AuditOptions = {
  urls: string[]
  /** Script bytes per page, gzipped (see D-9). 0 by default: console pages ship no script files. */
  budgetJs: number
  /** Restricts the accent colours the palette rule accepts to this product's. */
  product?: string
  /**
   * Make `palette` findings errors (D-99). Off by default: they are warnings. The palette is per theme either way: a colour
   * on a page audited in theme T passes only if it is a token colour of T.
   */
  paletteError?: boolean
  /** The UI basics findings (check-shape, row-action-centre, control-padding, ... row-action-size, orphan-glyph, button-gap, hit-area, looks-like-control) are errors, not warnings (D-110, D-135, D-138). Off by default. bar-overlap and bar-one-look (D-142) are always errors, and so is any basics finding on a platform-drawn part (D-144). */
  basicsError?: boolean
  /** The profile (D-164): `app` (the default) is the kit's own screens; `site` is a marketing site on SiteSpring and adds icon-tile-stack and kicker-above-heading. */
  profile?: 'app' | 'site'
  /**
   * Accept the marketing ladder (text.marketing, D-22) as well as chrome and content, its fluid steps
   * anywhere between their two values (D-29). Off by default: consoles keep the two ladders.
   */
  marketing?: boolean
  /**
   * A rich React app on shadcn (D-33): on elements whose data-slot is one the family fixes (RICH_SLOTS
   * in audit.ts), check border-radius, min-height and font-size against the family's values. Off by
   * default: a server-rendered page has no slots.
   */
  richApp?: boolean
  /** Off-grid spacings (px) accepted for products migrating onto the 4px grid (D-8). */
  allowSpacing: number[]
  /** HTTP statuses (400 and over) a page may answer with and still be audited: a refusal page (D-10). */
  allowStatus?: number[]
  /**
   * A Cookie header value sent with every request to the audited page's own origin, and nowhere
   * else, so signed-in pages can be audited (D-10). The CLI reads it from an environment variable.
   */
  cookie?: string
  /**
   * Other origins the page may call (a single-page app's API on another port, say): their requests
   * go through and are not third-party findings, and they get the same cookie (D-16).
   */
  allowOrigins?: string[]
  /** A CSS selector to wait for, visible, after the load event and before measuring (D-16). */
  waitFor?: string
  /** How long to wait for waitFor, in ms. 30000 by default. */
  waitTimeout?: number
  /** A fixed wait in ms after the page has settled, for a page that draws on a timer (D-16). 0 by default. */
  settle?: number
  /** --crawl: also audit same-host pages linked from the given ones, this many links deep (D-87). Off by default. */
  crawl?: number
  /** --crawl-parallel: how many pages --crawl visits at once (default 2, at most 4); one with a session cookie. */
  crawlParallel?: number
  widths: number[]
  themes: Theme[]
  /**
   * A directory for the alignment red-line report (D-66): index.html and a 2x crop per alignment
   * finding, each outlined in red. Pages are drawn at device scale 2 when this is set.
   */
  redlines?: string
}
