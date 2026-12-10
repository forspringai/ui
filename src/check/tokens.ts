// forspring-ui-check tokens (D-96): a product's CSS reads the tokens, so a var it reads must exist, and its colours must come
// from them. No browser, no dependency: it reuses overrides' tokenizer and file walker. Two rules (the names the allowlist uses):
//   unknown-var  a `var(--name)` whose name is defined nowhere: not in ui's own CSS (tokens.css, theme.css, components.css and
//                its parts, read from the package at run time) and not declared (`--name:`) in ANY scanned file; in a .ts/.tsx/
//                .js/.html file also a `--name` set from script ("--name": v, setProperty("--name")). A fallback does not excuse
//                it: `var(--x, 4px)` with no --x is a typo the fallback hides, and the finding says so. One finding per file and name.
//   raw-colour   a colour literal on an ordinary property: hex, rgb()/rgba()/hsl()/hsla()/hwb()/oklch()/oklab()/lab()/lch() with a
//                number in it, color(), or (on a colour-bearing property) a named colour. Not a finding: the value of a custom
//                property (that is the token), transparent, currentColor and the other keywords, anything inside url(), a colour
//                function built from var()s only (`rgb(var(--x) / 50%)`, `oklch(from var(--x) l c h)`), color-mix() of var()s.
//                One finding per file, selector and property.
// It reads rules in style sheets, `@media`/`@supports`/`@layer` blocks and `<style>` blocks; @keyframes, @font-face and inline
// `style=""` are not read. Exceptions live in the same .forspring-ui-allow.json as org-lists and overrides:
// [{ file, rule, reason, tick, selector? }]; for unknown-var the `selector` is the var name, for raw-colour the rule's selector.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { cssFiles, parseRulesV, squash, stripComments, styleBlocks } from './overrides.js'
import { collect, display } from './paths.js'

export type TokenRule = 'unknown-var' | 'raw-colour'
export const TOKEN_RULES: readonly TokenRule[] = ['unknown-var', 'raw-colour']
export type TokenFinding = {
  file: string
  line: number
  rule: TokenRule
  selector: string
  property?: string
  text: string
}
export type TokenAllow = {
  file: string
  rule: TokenRule
  reason: string
  tick: string
  selector?: string
}
export type TokenCounts = {
  rules: Record<TokenRule, number>
  files: Record<string, Record<TokenRule, number>>
  /** How many of each file's findings the allowlist covers (the raw counts above stay). */
  allowed: Record<string, number>
}
export type TokenResult = {
  ok: boolean
  findings: TokenFinding[]
  allowed: TokenFinding[]
  problems: string[]
  unused: TokenAllow[]
  counts: TokenCounts
  scanned: number
  missing: string[]
}

const HOST = /\.(ts|tsx|js|jsx|mjs|cjs|html)$/

// --- Definitions --------------------------------------------------------------------------------------

/** Every custom property declared in a stylesheet text (`--x:` on the left, `@property --x`). */
function declaredIn(css: string): Set<string> {
  const out = new Set<string>()
  const src = stripComments(css)
  for (const m of src.matchAll(/(?:^|[;{}\s])(--[\w-]+)\s*:/g)) out.add(m[1]!)
  for (const m of src.matchAll(/@property\s+(--[\w-]+)/g)) out.add(m[1]!)
  return out
}

/**
 * A custom property defined in a host file (.ts, .tsx, .js, .html): a declaration in a `<style>` block or a style attribute,
 * `@property`, a quoted key (`"--x":`), or setProperty("--x"). A `--x:` anywhere else (a CLI's help string, a prose line)
 * is text, not a definition (D-102).
 */
function declaredInHost(text: string): Set<string> {
  const out = new Set<string>()
  if (text.includes('<style'))
    for (const css of styleBlocks(text)) for (const v of declaredIn(css)) out.add(v)
  for (const m of text.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))
    for (const v of declaredIn(m[1] ?? m[2] ?? '')) out.add(v)
  for (const m of text.matchAll(/@property\s+(--[\w-]+)/g)) out.add(m[1]!)
  for (const m of text.matchAll(/["'`](--[a-zA-Z][\w-]*)["'`]\s*:/g)) out.add(m[1]!)
  for (const m of text.matchAll(/setProperty\(\s*["'`](--[a-zA-Z][\w-]*)/g)) out.add(m[1]!)
  return out
}

/** Every custom property ui's CSS declares, read from the package's own files at run time (dist/*.css, or css/ and dist/ in the source tree). */
export function loadUiVars(dirs?: string[]): Set<string> {
  const here = import.meta.dirname ?? dirname(new URL(import.meta.url).pathname)
  const candidates = dirs ?? [
    join(here, '..'),
    join(here, '..', '..', 'css'),
    join(here, '..', '..', 'dist'),
  ]
  const vars = new Set<string>()
  let read = 0
  for (const d of candidates) {
    if (!existsSync(d)) continue
    for (const n of readdirSync(d)) {
      if (!n.endsWith('.css')) continue
      read++
      for (const v of declaredIn(readFileSync(join(d, n), 'utf8'))) vars.add(v)
    }
  }
  if (read === 0) throw new Error("forspring-ui-check: ui's css not found next to the check")
  return vars
}

// --- Colours ------------------------------------------------------------------------------------------

const NAMED = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse ' +
    'chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta ' +
    'darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet ' +
    'deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green ' +
    'greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral ' +
    'lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple ' +
    'mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite ' +
    'navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink ' +
    'plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
    'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' '),
)

/** Properties that take a colour: a named colour is read as one only here (a name elsewhere is an identifier: animation-name: red). */
const COLOUR_PROP =
  /^(color|background(-color|-image)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|fill|stroke|box-shadow|text-shadow|text-decoration(-color)?|caret-color|accent-color|column-rule(-color)?|scrollbar-color|text-emphasis(-color)?|-webkit-text-fill-color|stop-color|flood-color|lighting-color)$/

const FUNC = /\b(rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\(/g

/** The value with url(...) emptied and strings emptied: what is left can hold a colour. */
function maskValue(v: string): string {
  let out = ''
  for (let i = 0; i < v.length; i++) {
    const c = v[i]!
    if (c === '"' || c === "'") {
      let j = i + 1
      while (j < v.length && v[j] !== c) j += v[j] === '\\' ? 2 : 1
      out += '""'
      i = j
    } else if (v.startsWith('url(', i)) {
      let depth = 0
      let j = i + 3
      for (; j < v.length; j++) {
        if (v[j] === '"' || v[j] === "'") {
          const q = v[j]!
          j++
          while (j < v.length && v[j] !== q) j += v[j] === '\\' ? 2 : 1
        } else if (v[j] === '(') depth++
        else if (v[j] === ')' && --depth === 0) break
      }
      out += 'url()'
      i = j
    } else out += c
  }
  return out
}

/** The argument text of the call that opens at `open` (the index of its "("), and where it ends. */
function args(v: string, open: number): { text: string; end: number } {
  let depth = 0
  for (let i = open; i < v.length; i++) {
    if (v[i] === '(') depth++
    else if (v[i] === ')' && --depth === 0) return { text: v.slice(open + 1, i), end: i }
  }
  return { text: v.slice(open + 1), end: v.length }
}

/** Whether a (masked) value holds a colour literal on property `prop`. */
function hasRawColour(prop: string, masked: string): boolean {
  // var(--x) is a token whatever its name; a fallback literal inside var(--x, #123) is a literal, so blank only var()s with no fallback
  const v = masked.replace(/var\(\s*--[\w-]+\s*\)/g, 'var')
  if (/#[0-9a-fA-F]{3,8}\b/.test(v)) return true
  for (const m of v.matchAll(FUNC)) {
    // a colour function is raw only with a number of its own: rgb(var(--x) / 50%) and oklch(from var(--x) l c h) are built from tokens
    const a = args(v, m.index! + m[0].length - 1).text
    const body = a
      .split('/')[0]!
      .replace(/var\([^()]*\)/g, '')
      .replace(/\bfrom\b/g, '')
    if (/\d/.test(body)) return true
  }
  if (COLOUR_PROP.test(prop)) {
    const low = v.toLowerCase()
    const math = mathRanges(low)
    // A word followed by "(" is a function (tan(45deg)), and a word inside a maths function is not a colour (D-102).
    for (const w of low.matchAll(/[a-z]+/g)) {
      if (!NAMED.has(w[0])) continue
      const end = w.index! + w[0].length
      if (low[end] === '(' || low.slice(end).match(/^\s*\(/)) continue
      if (math.some(([from, to]) => w.index! > from && w.index! < to)) continue
      return true
    }
  }
  return false
}

/** The argument ranges of the maths functions in a lower-cased value: calc(), min(), max(), clamp(), trig, pow(), and the rest. */
const MATH =
  /\b(?:calc|min|max|clamp|sin|cos|tan|asin|acos|atan|atan2|pow|sqrt|hypot|log|exp|abs|sign|mod|rem|round)\(/g
function mathRanges(v: string): [number, number][] {
  const out: [number, number][] = []
  for (const m of v.matchAll(MATH))
    out.push([m.index! + m[0].length - 1, args(v, m.index! + m[0].length - 1).end])
  return out
}

// --- The scan -------------------------------------------------------------------------------------------

/** The var() uses in a (comment-stripped, string-masked) stylesheet text: name, first line, whether any use has a fallback. */
function usesIn(css: string): Map<string, { line: number; fallback: boolean }> {
  const src = maskValue(stripComments(css))
  const out = new Map<string, { line: number; fallback: boolean }>()
  for (const m of src.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
    const name = m[1]!
    const line = src.slice(0, m.index!).split('\n').length
    const prev = out.get(name)
    out.set(name, { line: prev?.line ?? line, fallback: (prev?.fallback ?? false) || m[2] === ',' })
  }
  return out
}

/** Findings in one stylesheet text: its unknown vars (against `known`) and its raw colours. */
export function scanTokens(file: string, css: string, known: ReadonlySet<string>): TokenFinding[] {
  const out: TokenFinding[] = []
  for (const [name, u] of usesIn(css)) {
    if (known.has(name)) continue
    out.push({
      file,
      line: u.line,
      rule: 'unknown-var',
      selector: name,
      text: `var(${name}) has no definition in ui's CSS or in any scanned file${u.fallback ? ' (it has a fallback, which hides the typo)' : ''}`,
    })
  }
  const seen = new Set<string>()
  for (const r of parseRulesV(stripComments(css))) {
    const selector = r.selectors.join(', ')
    for (const d of r.decls) {
      if (d.prop.startsWith('--')) continue
      const key = `${selector}\u0000${d.prop}`
      if (seen.has(key) || !hasRawColour(d.prop, maskValue(d.value))) continue
      seen.add(key)
      out.push({
        file,
        line: d.line,
        rule: 'raw-colour',
        selector,
        property: d.prop,
        text: `${d.prop} holds a colour literal: use a token (var(--...))`,
      })
    }
  }
  return out.sort(
    (a, b) => a.line - b.line || TOKEN_RULES.indexOf(a.rule) - TOKEN_RULES.indexOf(b.rule),
  )
}

// --- Allowlist and result ------------------------------------------------------------------------------

/** Reads the allowlist: this check's entries only; problems for each of them that is malformed or lacks a tick. */
export function readTokensAllow(path: string): { entries: TokenAllow[]; problems: string[] } {
  if (!existsSync(path)) return { entries: [], problems: [] }
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    return { entries: [], problems: [`${path}: not JSON (${(e as Error).message})`] }
  }
  if (!Array.isArray(raw))
    return { entries: [], problems: [`${path}: must be an array of { file, rule, reason, tick }`] }
  const entries: TokenAllow[] = []
  const problems: string[] = []
  raw.forEach((e, i) => {
    if (!e || typeof e !== 'object' || !TOKEN_RULES.includes(e.rule)) return // another check's entry
    if (typeof e.file !== 'string' || typeof e.reason !== 'string' || !e.reason.trim())
      problems.push(`${path}[${i}]: needs file, rule (unknown-var|raw-colour) and reason`)
    else if (typeof e.tick !== 'string' || !e.tick.trim())
      problems.push(
        `${path}[${i}] ${e.file} (${e.rule}): no tick; every exception names the tick that removes it`,
      )
    else if ('selector' in e && (typeof e.selector !== 'string' || !e.selector.trim()))
      problems.push(
        `${path}[${i}] ${e.file} (${e.rule}): selector must be the var name (unknown-var) or the rule's selector (raw-colour)`,
      )
    else entries.push(e as TokenAllow)
  })
  return { entries, problems }
}

const zero = (): Record<TokenRule, number> => ({ 'unknown-var': 0, 'raw-colour': 0 })

/** Scans `roots` (paths relative to `cwd`, or absolute) and applies the allowlist. `uiVars` is ui's own var list (default: read from the package). */
export function checkTokens(
  roots: string[],
  o: { cwd: string; allow?: string; uiVars?: ReadonlySet<string> },
): TokenResult {
  const ui = o.uiVars ?? loadUiVars()
  const { entries, problems } = readTokensAllow(
    resolve(o.cwd, o.allow ?? '.forspring-ui-allow.json'),
  )
  const { files, missing } = collect(roots, o.cwd, cssFiles)
  // Pass 1: what the scanned files define. Pass 2: what they use.
  const texts = files.map((f) => ({ f, rel: display(o.cwd, f), text: readFileSync(f, 'utf8') }))
  const known = new Set<string>(ui)
  const sheets: { rel: string; css: string }[] = []
  for (const t of texts) {
    if (t.f.endsWith('.css')) {
      sheets.push({ rel: t.rel, css: t.text })
      for (const v of declaredIn(t.text)) known.add(v)
    } else {
      if (HOST.test(t.f)) for (const v of declaredInHost(t.text)) known.add(v)
      if (t.text.includes('<style'))
        for (const css of styleBlocks(t.text)) sheets.push({ rel: t.rel, css })
    }
  }
  const all: TokenFinding[] = []
  const unknownSeen = new Set<string>()
  for (const s of sheets) {
    for (const f of scanTokens(s.rel, s.css, known)) {
      // one unknown-var per file and name, across the file's several style blocks
      if (f.rule === 'unknown-var') {
        const k = `${f.file}\u0000${f.selector}`
        if (unknownSeen.has(k)) continue
        unknownSeen.add(k)
      }
      all.push(f)
    }
  }
  const counts: TokenCounts = { rules: zero(), files: {}, allowed: {} }
  for (const f of all) {
    counts.rules[f.rule]++
    ;(counts.files[f.file] ??= zero())[f.rule]++
  }
  const used = new Set<TokenAllow>()
  const findings: TokenFinding[] = []
  const allowed: TokenFinding[] = []
  for (const f of all) {
    const hit = entries.filter(
      (x) =>
        x.file === f.file &&
        x.rule === f.rule &&
        (x.selector === undefined || squash(x.selector) === squash(f.selector)),
    )
    if (hit.length > 0) {
      for (const e of hit) used.add(e)
      allowed.push(f)
      counts.allowed[f.file] = (counts.allowed[f.file] ?? 0) + 1
    } else findings.push(f)
  }
  return {
    ok: findings.length === 0 && problems.length === 0,
    findings,
    allowed,
    problems,
    unused: entries.filter((e) => !used.has(e)),
    counts,
    scanned: files.length,
    missing,
  }
}
