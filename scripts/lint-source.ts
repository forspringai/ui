// lint:source (D-146): the kit's own source must not hand-draw a size or a colour.
//
//   node scripts/lint-source.ts          scan css/*.css and the CSS/HTML strings in src/*.ts; exit 1 on a finding
//   node scripts/lint-source.ts --list   print every finding, allowed or not (for the allow list's keeper)
//
// Three rules (the "kit lint gate G"):
//   colour       a colour literal (#hex, rgb(), hsl(), oklch(), ..., a named colour) outside the token files and the theme functions
//   touch-floor  a hand-set px width, height or min-height under 44 on a control (button, input, .chip, .badge)
//                that is not a hit-area pattern (D-138: the ::after carries the floor)
//   one-sided    a one-sided border on a card, callout or quote container (D-144); a neutral full-width divider
//                and the 2 px active nav marker are allowed
//
// A legitimate existing hit is an entry in lint-allow.json: { file, rule, match, reason }. It matches by file,
// rule and the matched text, not by line, so an edit above it does not break it. An entry that no longer
// matches is itself an error (a stale allow list hides nothing).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export type Rule = 'colour' | 'touch-floor' | 'one-sided'
export type Finding = { file: string; line: number; rule: Rule; match: string; context: string }
export type AllowEntry = { file: string; rule: Rule; match: string; reason: string }

/** Files that hold colours on purpose: the theme functions, the colour maths, the generated role values, the brand drawings. */
export const COLOUR_FILES = new Set(['src/theme.ts', 'src/color.ts', 'src/family.ts'])

const NAMED = [
  'white',
  'black',
  'red',
  'green',
  'blue',
  'yellow',
  'orange',
  'purple',
  'pink',
  'gray',
  'grey',
  'silver',
  'gold',
  'brown',
  'navy',
  'teal',
  'cyan',
  'magenta',
  'lime',
  'maroon',
  'olive',
  'aqua',
  'fuchsia',
  'indigo',
  'violet',
  'crimson',
  'coral',
  'salmon',
  'tomato',
  'khaki',
  'beige',
  'ivory',
  'lavender',
  'plum',
  'orchid',
  'tan',
  'azure',
  'turquoise',
  'whitesmoke',
  'lightgray',
  'lightgrey',
  'darkgray',
  'darkgrey',
  'dimgray',
  'dimgrey',
  'gainsboro',
  'slategray',
  'darkred',
  'darkblue',
  'darkgreen',
]
const NAMED_RE = new RegExp(`(?<![\\w#$.\\-/"'&])(?:${NAMED.join('|')})(?![\\w\\-])`, 'i')
const HEX_RE =
  /(?<![\w&#$/&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g
const FUNC_RE = /(?<![\w-])(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\([^)]*\)?/gi
const CONTROL_RE =
  /(^|[\s,>+~(:.#[])(?:button|input|select|textarea)(?![\w-])|\.(?:chip|badge|button|btn)(?![\w-])/
const CONTAINER_RE =
  /(?:^|[^\w-])\.?(?:[\w-]*(?:card|callout|notice|quote|alert|banner|note|panel|well|tile|toast)[\w-]*|blockquote)(?![\w-])/i
const NEUTRAL_COLOUR_RE =
  /var\(--(?:border|input|muted|rule|hairline|divider)[\w-]*\)|currentColor|transparent/

/** Blank out CSS comments, keeping the newlines so line numbers hold. */
const stripCssComments = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))

type Decl = { prop: string; value: string; line: number }
type Block = { selector: string; decls: Decl[]; ownOffset: number }

/** A small CSS reader: blocks with their selector and their declarations, nested rules and at-rules included. */
export const cssBlocks = (css: string, firstLine = 1): Block[] => {
  const src = stripCssComments(css)
  const blocks: Block[] = []
  const stack: { selector: string; decls: Decl[]; at: boolean }[] = []
  let buf = ''
  let bufStart = 0
  const lineAt = (i: number) => firstLine + (src.slice(0, i).match(/\n/g)?.length ?? 0)
  const flushDecl = () => {
    const top = stack[stack.length - 1]
    const text = buf.trim()
    if (top && !top.at && text.includes(':')) {
      const i = text.indexOf(':')
      top.decls.push({
        prop: text.slice(0, i).trim().toLowerCase(),
        value: text.slice(i + 1).trim(),
        line: lineAt(bufStart + (buf.length - buf.trimStart().length)),
      })
    }
    buf = ''
  }
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!
    if (ch === '{') {
      const prelude = buf.trim()
      buf = ''
      stack.push({ selector: prelude, decls: [], at: prelude.startsWith('@') })
      bufStart = i + 1
    } else if (ch === '}') {
      flushDecl()
      const done = stack.pop()
      if (done && !done.at)
        blocks.push({ selector: done.selector, decls: done.decls, ownOffset: 0 })
      bufStart = i + 1
    } else if (ch === ';') {
      flushDecl()
      bufStart = i + 1
    } else {
      if (buf === '') bufStart = i
      buf += ch
    }
  }
  return blocks
}

const pxOf = (value: string): number | null => {
  if (/var\(|calc\(|min\(|max\(|clamp\(/.test(value)) return null
  const m = /^(-?\d*\.?\d+)px$/.exec(value.trim())
  return m ? Number(m[1]) : null
}

/** The three rules over one block of CSS (a file, or a CSS string out of a .ts file). */
export const lintCssText = (file: string, css: string, firstLine = 1): Finding[] => {
  const out: Finding[] = []
  const src = stripCssComments(css)
  const lines = src.split('\n')
  // (a) colour literals, per line, only outside the colour files
  if (!COLOUR_FILES.has(file)) {
    lines.forEach((text, i) => {
      if (/^\s*--[\w-]+\s*:\s*$/.test(text)) return
      const hits = [...text.matchAll(HEX_RE)].map((m) => m[0])
      hits.push(...[...text.matchAll(FUNC_RE)].map((m) => m[0]))
      // a named colour only as a whole declaration value, so a class or an id never trips it
      const decl = /^\s*([\w-]+)\s*:\s*([^;{}]+)/.exec(text)
      if (
        decl &&
        !decl[1]!.startsWith('--') &&
        /color|background|border|outline|fill|stroke|shadow|accent|caret/.test(decl[1]!)
      ) {
        const stripped = decl[2]!.replace(/var\([^)]*\)/g, ' ').replace(/color-mix\([^)]*\)/g, ' ')
        const n = NAMED_RE.exec(stripped)
        if (n) hits.push(n[0].toLowerCase())
      }
      for (const m of hits)
        out.push({
          file,
          line: firstLine + i,
          rule: 'colour',
          match: m.toLowerCase(),
          context: text.trim().slice(0, 140),
        })
    })
  }
  for (const b of cssBlocks(css, firstLine)) {
    const sel = b.selector
    const parts = sel.split(',').map((s) => s.trim())
    const isArea = (s: string) => /::(?:after|before)\s*$/.test(s)
    // (b) a px size under the floor on a control
    const controls = parts.filter((s) => CONTROL_RE.test(s) && !isArea(s))
    if (controls.length > 0) {
      for (const d of b.decls) {
        if (!/^(?:width|height|min-height|min-width)$/.test(d.prop)) continue
        const px = pxOf(d.value)
        if (px === null || px >= 44 || px === 0) continue
        out.push({
          file,
          line: d.line,
          rule: 'touch-floor',
          match: `${controls[0]} { ${d.prop}: ${d.value} }`,
          context: `${sel.slice(0, 80)} { ${d.prop}: ${d.value} }`,
        })
      }
    }
    // (c) a one-sided border on a container
    if (parts.some((s) => CONTAINER_RE.test(s)) && !parts.every(isArea)) {
      for (const d of b.decls) {
        const m =
          /^border-(left|right|top|bottom|inline-start|inline-end|block-start|block-end)$/.exec(
            d.prop,
          )
        if (!m) continue
        if (/^(?:none|0|0px)\b/.test(d.value) || /\bnone\b/.test(d.value)) continue
        const side = m[1]!
        const horizontalRule = /^(?:top|bottom|block-start|block-end)$/.test(side)
        if (horizontalRule && NEUTRAL_COLOUR_RE.test(d.value)) continue // a neutral full-width divider
        out.push({
          file,
          line: d.line,
          rule: 'one-sided',
          match: `${parts.find((s) => CONTAINER_RE.test(s))} { ${d.prop}: ${d.value} }`,
          context: `${sel.slice(0, 80)} { ${d.prop}: ${d.value} }`,
        })
      }
    }
  }
  return out
}

/** Every string literal of a .ts file (comments skipped), with its first line; template expressions are cut out. */
export const tsStrings = (ts: string): { text: string; line: number }[] => {
  const out: { text: string; line: number }[] = []
  let line = 1
  const readTemplate = (i: number): { end: number; text: string } => {
    let text = ''
    while (i < ts.length && ts[i] !== '`') {
      if (ts[i] === '\\') {
        text += ts[i]! + (ts[i + 1] ?? '')
        if (ts[i + 1] === '\n') line++
        i += 2
        continue
      }
      if (ts[i] === '$' && ts[i + 1] === '{') {
        let depth = 1
        i += 2
        text += '\u0000'
        while (i < ts.length && depth > 0) {
          const c = ts[i]!
          if (c === '\n') {
            line++
            text += '\n'
          }
          if (c === '{') depth++
          else if (c === '}') depth--
          else if (c === '`') {
            const inner = readTemplate(i + 1)
            i = inner.end
          } else if (c === '"' || c === "'") {
            const q = c
            i++
            while (i < ts.length && ts[i] !== q) {
              if (ts[i] === '\\') i++
              i++
            }
          }
          i++
        }
        continue
      }
      if (ts[i] === '\n') line++
      text += ts[i]!
      i++
    }
    return { end: i, text }
  }
  for (let i = 0; i < ts.length; i++) {
    const c = ts[i]!
    if (c === '\n') line++
    else if (c === '/' && ts[i + 1] === '/') {
      while (i < ts.length && ts[i] !== '\n') i++
      line++
    } else if (c === '/' && ts[i + 1] === '*') {
      i += 2
      while (i < ts.length && !(ts[i] === '*' && ts[i + 1] === '/')) {
        if (ts[i] === '\n') line++
        i++
      }
      i++
    } else if (c === '"' || c === "'") {
      const q = c
      const start = line
      let text = ''
      i++
      while (i < ts.length && ts[i] !== q && ts[i] !== '\n') {
        if (ts[i] === '\\') {
          text += ts[i]! + (ts[i + 1] ?? '')
          i += 2
          continue
        }
        text += ts[i]!
        i++
      }
      out.push({ text, line: start })
    } else if (c === '`') {
      const start = line
      const r = readTemplate(i + 1)
      out.push({ text: r.text, line: start })
      i = r.end
    }
  }
  return out
}

/** The three rules over a .ts file's strings: CSS blocks, inline style attributes, and bare colour literals. */
export const lintTsText = (file: string, ts: string): Finding[] => {
  const out: Finding[] = []
  for (const s of tsStrings(ts)) {
    const text = s.text.replace(/\u0000/g, 'x')
    const cssLike = /[{][^{}]*[\w-]\s*:\s*[^;{}]+;[^{}]*[}]/.test(text)
    const parts: Finding[] = []
    if (cssLike) parts.push(...lintCssText(file, text, s.line))
    else if (!COLOUR_FILES.has(file)) {
      // a bare string: a colour literal only (a hex, or a colour function)
      for (const m of [...text.matchAll(HEX_RE), ...text.matchAll(FUNC_RE)])
        parts.push({
          file,
          line: s.line,
          rule: 'colour',
          match: m[0].toLowerCase(),
          context: text.trim().slice(0, 140),
        })
    }
    // inline styles: <tag class="x" style="...">, the tag and class stand in for the selector
    for (const m of text.matchAll(/<(\w+)([^>]*?)\sstyle="([^"]*)"/g)) {
      const cls = /class="([^"]*)"/.exec(m[2]!)?.[1] ?? ''
      const selector = m[1] + (cls ? '.' + cls.split(/\s+/).join('.') : '')
      parts.push(...lintCssText(file, `${selector} { ${m[3]} }`, s.line))
    }
    // a colour literal in a style attribute is found by the line pass above only when the string is CSS-like
    const seen = new Set<string>()
    for (const f of parts) {
      const key = `${f.rule}|${f.match}|${f.line}|${f.context}`
      if (!seen.has(key)) {
        seen.add(key)
        out.push(f)
      }
    }
  }
  return out
}

export const lintFile = (root: string, rel: string): Finding[] => {
  const text = readFileSync(join(root, rel), 'utf8')
  return rel.endsWith('.css') ? lintCssText(rel, text) : lintTsText(rel, text)
}

/** The files in scope: the shipped CSS and the helpers' sources. */
export const sourceFiles = (root: string): string[] => [
  ...readdirSync(join(root, 'css'))
    .filter((f) => f.endsWith('.css'))
    .sort()
    .map((f) => `css/${f}`),
  ...readdirSync(join(root, 'src'))
    .filter((f) => f.endsWith('.ts'))
    .sort()
    .map((f) => `src/${f}`),
]

export const lintSource = (root: string): Finding[] =>
  sourceFiles(root).flatMap((f) => lintFile(root, f))

export const loadAllow = (root: string): AllowEntry[] =>
  JSON.parse(readFileSync(join(root, 'lint-allow.json'), 'utf8')) as AllowEntry[]

/** Split findings by the allow list; report allow entries that matched nothing. */
export const applyAllow = (
  findings: Finding[],
  allow: AllowEntry[],
): { open: Finding[]; allowed: Finding[]; stale: AllowEntry[]; weak: AllowEntry[] } => {
  const used = new Set<AllowEntry>()
  const open: Finding[] = []
  const allowed: Finding[] = []
  for (const f of findings) {
    const e = allow.find((a) => a.file === f.file && a.rule === f.rule && a.match === f.match)
    if (e) {
      used.add(e)
      allowed.push(f)
    } else open.push(f)
  }
  return {
    open,
    allowed,
    stale: allow.filter((a) => !used.has(a)),
    weak: allow.filter((a) => !a.reason || a.reason.trim().length < 8),
  }
}

const main = () => {
  const root = join(import.meta.dirname, '..')
  const findings = lintSource(root)
  if (process.argv.includes('--list')) {
    for (const f of findings) console.log(`${f.file}:${f.line} [${f.rule}] ${f.match}`)
    const by = (r: Rule) => findings.filter((f) => f.rule === r).length
    console.log(
      `colour ${by('colour')}, touch-floor ${by('touch-floor')}, one-sided ${by('one-sided')}, total ${findings.length}`,
    )
    return
  }
  const { open, allowed, stale, weak } = applyAllow(findings, loadAllow(root))
  for (const f of open)
    console.log(`lint:source: ${f.file}:${f.line} [${f.rule}] ${f.match}\n    ${f.context}`)
  for (const a of stale)
    console.log(
      `lint:source: stale allow entry (matches nothing): ${a.file} [${a.rule}] ${a.match}`,
    )
  for (const a of weak)
    console.log(`lint:source: allow entry without a reason: ${a.file} [${a.rule}] ${a.match}`)
  const bad = open.length + stale.length + weak.length
  console.log(
    bad
      ? `lint:source: ${open.length} finding(s), ${stale.length} stale, ${weak.length} unexplained (D-146)`
      : `lint:source: clean (${sourceFiles(root).length} files, ${allowed.length} allowed hit(s))`,
  )
  if (bad) process.exitCode = 1
}

if (process.argv[1] && import.meta.filename === process.argv[1]) main()
