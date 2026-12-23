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
  | 'field-border'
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
  | 'card-flat'
  | 'text-wrap'
  | 'doll-min-size'
  | 'one-lockup'
  | 'vague-link-text'
  | 'stretched-image'
  | 'oversized-h1'
  | 'gradient-text'
  | 'bounce-easing'
  | 'tight-leading'
  | 'skipped-heading'
  | 'icon-tile-stack'
  | 'kicker-above-heading'
  | 'section-rhythm'
  | 'section-grounds'
  | 'one-dark-surface'
  | 'one-cta'
  | 'suite-row'
  | 'signin-link'
  | 'heading-colour'
  | 'marketing-motion'
  | 'canvas-motion'
  | 'reduced-motion'
  | 'marketing-type'
  | 'product-name'
  | 'chrome-tone'
  | 'block-gap'
  | 'face-by-role'
  | 'row-control-baseline'
  | 'status-needs-word'
  | 'focus-ring'
  | 'accent-heading'
  | 'alt-says-nothing'
  | 'page-head'
  | 'asset-format'
  | 'skip-link'
  | 'content-width'
  | 'one-h1'
  | 'dialog-fit'
  | 'one-language'
  | 'ladder-role'
  | 'notice-touch'
  | 'stacked-touch'
  | 'edge-align'
  | 'row-align'
  | 'table-scroll-needless'
  | 'cell-baselines'
  | 'table-last-control-visible'
  | 'empty-width'
  | 'page-overflow-x'
  | 'width-mismatch'
  | 'cell-two-facts'
  | 'table-header-cells'
  | 'short-value-wraps'
  | 'row-overlap'
  | 'card-padding-even'
  | 'one-current'
  | 'bar-word-cut'
  | 'ghost-filled'
  | 'em-dash'
  | 'exclamation-mark'
  | 'emoji'
  | 'heading-number'
  | 'heading-comma'
  | 'many-commas'
  | 'alt-text'
  | 'text-opt-out'
  | 'alignment-shared-edge'
  | 'alignment-shared-baseline'
  | 'alignment-ink-centre'
  | 'alignment-padding-over-gap'
  | 'alignment-even-gaps'
  | 'alignment-symbol-line'
  | 'head-unique'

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
  /** A waiver in the repo's .forspring-ui-allow.json covers this finding (D-157): listed with its reason, counted as waived, never an error. */
  waived?: { reason: string; owner: string; tick: string; expiry?: string }
}

/** One audit waiver in .forspring-ui-allow.json (D-157): one finding (rule, page, selector) with why it stands, who owns it and the tick that removes it. */
export type Waiver = {
  rule: string
  /** The audited URL, or its path (with the query, when it has one), as the run names it. */
  page: string
  /** The finding's selector as the run prints it. */
  selector: string
  reason: string
  owner: string
  tick: string
  /** YYYY-MM-DD (D-194): from the next day on the waiver is not applied. Absent: it applies, with a warning line. */
  expiry?: string
}

/** The run's counts (D-157): every finding by severity, the waived ones on their own. */
export type Tally = { errors: number; warnings: number; review: number; waived: number }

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
  /** "errors E, warnings W, for review R, waived V", or "0 findings" when all four are 0 (D-157). */
  headline: string
  counts: Tally
  /** The waivers this run applied (with how many findings each covered) and those that matched nothing (stale, a warning). */
  waivers: {
    applied: (Waiver & { matched: number })[]
    stale: Waiver[]
    /** Waivers whose expiry is before today (D-194): not applied, their findings count again. */
    expired?: Waiver[]
  }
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
  /**
   * A customer's theme (--theme FILE, D-264): the CSS customerTheme() writes for a theme file that validateTheme() passes. The
   * palette rule also accepts every colour the roles take under it (the accent, its label, the ring, the tint, charts, states and
   * the shades the kit derives from them), in each theme.
   */
  themeCss?: string
  /** Also report the comma advice of the text rules, heading-comma and many-commas (D-256). Off by default: our own pages have long Danish headings and sentences, and the advice is for a writer, not for CI. */
  commaAdvice?: boolean
  /** No effect since D-157: the UI basics findings are errors by default (kit-class stays review). Kept so a product's old --basics-error still runs. */
  basicsError?: boolean
  /** The profile (D-164): `app` (the default) is the kit's own screens; `site` is a marketing site on SiteSpring and adds icon-tile-stack, kicker-above-heading and one-cta. */
  profile?: 'app' | 'site'
  /** The product's sign-in (D-202), an http(s) URL or a path: the page links it from the header and the footer. Without it the rule is silent. */
  signinUrl?: string
  /** Audit waivers read from the repo's .forspring-ui-allow.json (D-157): each turns the one finding it names into a waived one. */
  waivers?: Waiver[]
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
