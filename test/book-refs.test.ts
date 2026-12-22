// The design book must not tell a reader (or an agent) about things the kit does not have (t49, 18 Dec 2026, after the Opus read of proof 4 found
// a class list, an audit command and a package name that did not exist). One extraction over every <code> in the built pages (dist/book/*.html:
// the markdown prose AND the samples/heroes in scripts/book.ts) and these rules:
//   (a) a CSS class named in code (".name") is a class selector in the kit CSS (css/*.css),
//   (b) a command named in code is a bin in package.json ("ui-audit", "forspring-ui-*") or a package script ("pnpm <script>"),
//   (c) a custom property named in code ("--name", also inside var(--name)) is defined in the kit (dist/tokens.css or css/*.css),
//   (d) a file or folder path named in code exists in the kit.
// dist/book is committed and checked against a fresh render by book.test.ts, so this reads the committed pages.
// Book fix 3: the marketing page and the slides page carry CSS of their own that the book gives the reader to copy (MARKETING_CSS,
// SLIDE_CSS in scripts/book.ts): a class defined there counts as named, as a ui-audit flag (`--marketing`) is not a custom property,
// `--leading-*` names a family of properties, and a bare brand file name (`logo.svg`) is one of dist/brand/<product>/.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { MARKETING_CSS, SLIDE_CSS } from '../scripts/book.ts'

const root = join(import.meta.dirname, '..')
const bookOut = join(root, 'dist', 'book')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  bin?: Record<string, string>
  scripts?: Record<string, string>
}
const read = (p: string) => readFileSync(join(root, p), 'utf8')
const kitCss = readdirSync(join(root, 'css'))
  .filter((f) => f.endsWith('.css'))
  .map((f) => read(`css/${f}`))
  .join('\n')
const tokensCss = read('dist/tokens.css')
const pageCss = `${MARKETING_CSS}\n${SLIDE_CSS}`
// ui-audit's flags, as its --help lists them (src/audit/args.ts): a flag in code is not a custom property.
const auditFlags = new Set(
  [...read('src/audit/args.ts').matchAll(/^\s+--([a-z][\w-]*)/gm)].map((m) => m[1]!),
)
// The same for `pnpm slides new|check`: the flags in its usage line (page 09, D-271).
for (const m of read('scripts/slides.ts').matchAll(/\[--([a-z]+) /g)) auditFlags.add(m[1]!)
const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim()

// Every <code> text of every built page, with the page it is on.
const codes: { page: string; text: string }[] = []
for (const f of readdirSync(bookOut).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(join(bookOut, f), 'utf8').replace(/<style[\s\S]*?<\/style>/g, '')
  for (const m of html.matchAll(/<code[^>]*>([\s\S]*?)<\/code>/g))
    codes.push({ page: f, text: decode(m[1]!) })
}

// Names the reader is told about that are not the kit's: placeholders in angle brackets, other products and repos, the book's own syntax.
const NOT_KIT_PATHS = new Set(['forspringai/ui', 'forspringai/forspring'])
const isPlaceholderText = (t: string) =>
  /[<>{}]/.test(t) || t.startsWith('@') || t.startsWith(':::') || t.startsWith('#')

describe('the book names only what the kit has', () => {
  test('the extraction finds code to check', () => {
    expect(codes.length).toBeGreaterThan(40)
  })

  test('(a) every CSS class named in code is in the kit CSS', () => {
    const missing: string[] = []
    for (const { page, text } of codes) {
      if (isPlaceholderText(text)) continue
      for (const m of text.matchAll(/(?<![\w/-])\.([a-z][\w-]*)\b(?!\.\w)/g)) {
        // a file extension such as "components.css" or "SKILL.md" is not a class: only a leading dot counts
        if (!text.startsWith('.') && !/\s\./.test(text)) continue
        if (!new RegExp(`\\.${m[1]!.replace(/-/g, '\\-')}(?![\\w-])`).test(`${kitCss}\n${pageCss}`))
          missing.push(`${page}: .${m[1]}`)
      }
    }
    expect(missing).toEqual([])
  })

  test('(b) every command named in code is a kit bin or a package script', () => {
    const bins = Object.keys(pkg.bin ?? {})
    const scripts = Object.keys(pkg.scripts ?? {})
    const missing: string[] = []
    for (const { page, text } of codes) {
      const t = text.replace(/^\$\s*/, '')
      const first = t.split(/\s+/)[0]!
      if (/^(ui-audit|forspring-ui-[\w-]+)$/.test(first) && !bins.includes(first))
        missing.push(`${page}: ${first} is not a bin in package.json`)
      const run = t.match(/^pnpm\s+(?:run\s+)?([\w:-]+)/)
      if (
        run &&
        !['exec', 'dlx', 'add', 'install', 'i'].includes(run[1]!) &&
        !scripts.includes(run[1]!)
      )
        missing.push(`${page}: pnpm ${run[1]} is not a script in package.json`)
    }
    expect(missing).toEqual([])
  })

  test('(c) every custom property named in code is defined in the kit', () => {
    const missing: string[] = []
    for (const { page, text } of codes) {
      for (const m of text.matchAll(/--([a-z][\w-]*)/g)) {
        const name = m[1]!
        if (auditFlags.has(name)) continue
        // "--leading-*": a family, so some property starts with the name
        const tail = name.endsWith('-') ? '[\\w-]*' : ''
        if (!new RegExp(`--${name.replace(/-/g, '\\-')}${tail}\\s*:`).test(tokensCss + kitCss))
          missing.push(`${page}: --${name}`)
      }
    }
    expect(missing).toEqual([])
  })

  // package.json `files` leaves docs/ and brand/ out, so a reader who looks in node_modules finds nothing (the read of 22 Dec).
  test('a file of the repo that the install does not have is a link to the repo', () => {
    const missing: string[] = []
    let found = 0
    for (const f of readdirSync(join(root, 'brand/book')).filter((f) => /^\d\d-/.test(f))) {
      const text = read(`brand/book/${f}`).replace(/^```[\s\S]*?^```$/gm, '')
      for (const m of text.matchAll(/`((?:docs|brand)\/[\w./-]+\.\w+)`(\]\([^)]*\))?/g)) {
        found++
        if (m[2] !== `](https://github.com/forspringai/ui/blob/main/${m[1]})`)
          missing.push(`${f}: ${m[1]}`)
        else if (!existsSync(join(root, m[1]!))) missing.push(`${f}: no file ${m[1]}`)
      }
    }
    expect(missing).toEqual([])
    expect(found).toBeGreaterThan(5)
  })

  test('(d) every file or folder path named in code exists in the kit', () => {
    const missing: string[] = []
    for (const { page, text } of codes) {
      if (isPlaceholderText(text) || NOT_KIT_PATHS.has(text) || /\s/.test(text)) continue
      const isPath =
        /^[a-z][\w.-]*(\/[\w.-]+)+\/?$/.test(text) ||
        /^[\w-]+\.(md|css|json|svg|html)$/.test(text) ||
        /^[a-z]+\/$/.test(text)
      if (!isPath) continue
      const candidates = [
        text,
        `dist/${text}`,
        `css/${text}`,
        `docs/${text}`,
        `dist/brand/forspring/${text}`,
      ]
      if (!candidates.some((c) => existsSync(join(root, c)))) missing.push(`${page}: ${text}`)
    }
    expect(missing).toEqual([])
  })
})
