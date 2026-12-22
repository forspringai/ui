// pnpm book-audit: the design audit over every built book page, compared with brand/book/audit-baseline.json (D-270).
//
//   node scripts/book-audit.ts [--base <origin>] [--json <file>]
//
// audits dist/book/*.html at 390, 800, 1280 and 1440 px, light and dark, and compares. The pages are served on a free
// loopback port while it runs; --base reads them from a server that already serves this repo (http://127.0.0.1:4319, pnpm
// demo). --json also writes what was measured.
//
// The baseline may only shrink. A finding above it fails, and so does a count BELOW it ("shrink the baseline"), so the file
// always says what the book measures today. A page that did not run fails: a missing page must never read as clean. A
// tool error (no browser, a page that does not load, a broken baseline) fails closed.
//
// Exit codes: 0 equal to the baseline, 1 not equal, 2 a tool error. Needs Chromium: the "browser" job in CI runs it
// through test/book-audit-browser.test.ts. scripts/book.ts, which builds the pages, stays free of a browser.

import { createReadStream, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize, sep } from 'node:path'
import { parseArgs } from 'node:util'
// The built audit, as the ui-audit bin runs it: src/audit/ names its files .js, which node does not find unbuilt.
import { audit, type PageResult } from '../dist/audit/audit.js'

type Theme = PageResult['theme']

const ROOT = join(import.meta.dirname, '..')
const BASELINE = 'brand/book/audit-baseline.json'

export const BOOK_WIDTHS: readonly number[] = [390, 800, 1280, 1440]
export const BOOK_THEMES: readonly Theme[] = ['light', 'dark']

/** One page at one theme and width, with how many elements each rule found (errors and warnings; a review note is not a fault). */
export type Run = { page: string; theme: string; width: number; rules: Record<string, number> }
export type BookEntry = {
  page: string
  rule: string
  theme: string
  width: number
  count: number
  reason: string
}
export type BookBaseline = {
  /** The pages audited with --marketing, each with where the book says so. */
  marketing: { page: string; reason: string }[]
  entries: BookEntry[]
}

export class BookAuditToolError extends Error {}

const isText = (x: unknown): x is string => typeof x === 'string' && x.trim() !== ''

/** Read the baseline file. Anything that is not a whole baseline is a tool error, never an empty one. */
export function parseBookBaseline(text: string): BookBaseline {
  let doc: { why?: unknown; marketing?: unknown; entries?: unknown } | null
  try {
    doc = JSON.parse(text)
  } catch {
    throw new BookAuditToolError(`${BASELINE} is not JSON`)
  }
  if (!isText(doc?.why)) throw new BookAuditToolError(`${BASELINE} has no "why"`)
  if (!Array.isArray(doc.marketing) || !Array.isArray(doc.entries))
    throw new BookAuditToolError(`${BASELINE} needs the arrays "marketing" and "entries"`)
  const { marketing, entries } = doc as BookBaseline
  for (const m of marketing)
    if (!isText(m?.page) || !isText(m.reason))
      throw new BookAuditToolError(`a marketing page needs page and reason: ${JSON.stringify(m)}`)
  const seen = new Set<string>()
  for (const e of entries) {
    if (
      !isText(e?.page) ||
      !isText(e.rule) ||
      !isText(e.reason) ||
      !(BOOK_THEMES as readonly string[]).includes(e.theme) ||
      !BOOK_WIDTHS.includes(e.width) ||
      !Number.isInteger(e.count) ||
      e.count < 1
    )
      throw new BookAuditToolError(
        `a baseline entry needs page, rule, theme (${BOOK_THEMES.join(', ')}), width (${BOOK_WIDTHS.join(', ')}), count (1 or more) and reason: ${JSON.stringify(e)}`,
      )
    const key = keyOf(e, e.rule)
    if (seen.has(key)) throw new BookAuditToolError(`two baseline entries for ${key}`)
    seen.add(key)
  }
  return { marketing, entries }
}

const runKey = (r: { page: string; theme: string; width: number }) =>
  `${r.page} ${r.theme} ${r.width}`
const keyOf = (r: { page: string; theme: string; width: number }, rule: string) =>
  `${runKey(r)} ${rule}`

/**
 * The pure comparison: what is wrong, one line each; none when the book measures exactly what the baseline says. `pages` are
 * the pages the book has: each must have run at every width and theme.
 */
export function compareBook(
  pages: readonly string[],
  runs: readonly Run[],
  baseline: BookBaseline,
): string[] {
  const out: string[] = []
  if (!pages.length) out.push('NOT RUN: the book has no pages')
  const ran = new Set(runs.map(runKey))
  for (const page of pages)
    for (const theme of BOOK_THEMES)
      for (const width of BOOK_WIDTHS)
        if (!ran.has(runKey({ page, theme, width })))
          out.push(
            `NOT RUN: ${runKey({ page, theme, width })}: a page that did not run is not clean`,
          )
  for (const m of baseline.marketing)
    if (!pages.includes(m.page))
      out.push(`NOT A PAGE: ${m.page} is in the baseline's marketing list, not in the book`)

  const allowed = new Map(baseline.entries.map((e) => [keyOf(e, e.rule), e.count]))
  for (const r of runs)
    for (const [rule, count] of Object.entries(r.rules)) {
      const had = allowed.get(keyOf(r, rule)) ?? 0
      if (count > had)
        out.push(
          `${had ? 'MORE' : 'NEW'}: ${keyOf(r, rule)}: ${count}, the baseline has ${had}: fix the page, the baseline is never raised`,
        )
    }
  const found = new Map(
    runs.flatMap((r) => Object.entries(r.rules).map(([rule, n]) => [keyOf(r, rule), n])),
  )
  for (const e of baseline.entries) {
    const now = found.get(keyOf(e, e.rule)) ?? 0
    if (ran.has(runKey(e)) && now < e.count)
      out.push(
        `FEWER: ${keyOf(e, e.rule)}: ${now}, the baseline has ${e.count}: shrink the baseline`,
      )
    else if (!ran.has(runKey(e)) && !pages.includes(e.page))
      out.push(`NOT A PAGE: ${keyOf(e, e.rule)}: shrink the baseline, the book has no such page`)
  }
  return out
}

/** The audit's results as runs: every error and warning counted per rule, an element at a time (a finding's `count`). */
export function toRuns(results: readonly PageResult[]): Run[] {
  return results.map((p) => {
    const rules: Record<string, number> = {}
    for (const f of p.findings)
      if (f.severity !== 'review') rules[f.rule] = (rules[f.rule] ?? 0) + (f.count ?? 1)
    const page = new URL(p.url).pathname
      .split('/')
      .at(-1)!
      .replace(/\.html$/, '')
    return { page, theme: p.theme, width: p.width, rules }
  })
}

/**
 * The pages the book has: one per brand/book/NN-*.md, and the contents page. A page built from nothing is a page too, and so is
 * 404, the page for a wrong address.
 */
export function bookPages(root = ROOT): string[] {
  const sources = readdirSync(join(root, 'brand/book')).filter((f) => /^\d\d-.+\.md$/.test(f))
  const built = readdirSync(join(root, 'dist/book')).filter((f) => f.endsWith('.html'))
  return [
    ...new Set([
      'index',
      ...sources.map((f) => f.replace(/\.md$/, '')),
      ...built.map((f) => f.replace(/\.html$/, '')),
    ]),
  ].sort()
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

/** Serves `root` on a free loopback port. */
async function serve(root: string): Promise<{ base: string; close: () => Promise<unknown> }> {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    // The page for a wrong address asks the site's root for the kit's CSS, which is dist/ here (D-289).
    const file = [join(root, path), join(root, 'dist', path)]
      .map((f) => normalize(f))
      .find((f) => f.startsWith(root + sep) && statSync(f, { throwIfNoEntry: false })?.isFile())
    if (!file) return void res.writeHead(404).end()
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  return {
    base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => new Promise((ok) => server.close(ok)),
  }
}

/** Audits every book page in Chromium. Throws BookAuditToolError when it cannot say what the book measures. */
async function auditBook(
  baseline: BookBaseline,
  root: string,
  served?: string,
): Promise<{ pages: string[]; results: PageResult[] }> {
  const pages = bookPages(root)
  const own = served ? undefined : await serve(root)
  const base = served ?? own!.base
  try {
    const { chromium } = await import('playwright')
    // Nothing but the loopback resolves: the run never fetches off the machine (AGENTS.md, "The audit never fetches off-origin").
    const browser = await chromium.launch({
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    })
    try {
      const results: PageResult[] = []
      const marketing = new Set(baseline.marketing.map((m) => m.page))
      for (const page of pages) {
        const r = await audit(
          {
            urls: [`${base}/dist/book/${page}.html`],
            budgetJs: 0,
            allowSpacing: [],
            widths: [...BOOK_WIDTHS],
            themes: [...BOOK_THEMES],
            marketing: marketing.has(page),
          },
          browser,
        )
        const bad = r.pages.flatMap((p) => p.findings).find((f) => f.rule === 'page-load')
        if (bad) throw new BookAuditToolError(`${page} did not load: ${bad.value}`)
        results.push(...r.pages)
      }
      return { pages, results }
    } finally {
      await browser.close()
    }
  } catch (e) {
    if (e instanceof BookAuditToolError) throw e
    throw new BookAuditToolError(`the audit did not finish: ${(e as Error)?.message ?? e}`)
  } finally {
    await own?.close()
  }
}

/** What a person needs to fix a page: each finding of the runs that are not as the baseline says. */
function details(results: readonly PageResult[], problems: readonly string[]): string[] {
  const out = new Set<string>()
  for (const p of results) {
    const [run] = toRuns([p])
    for (const f of p.findings)
      if (problems.some((x) => /^(NEW|MORE): /.test(x) && x.includes(`${keyOf(run!, f.rule)}:`)))
        out.add(`  ${keyOf(run!, f.rule)}: ${f.selector} ${f.value} (expected ${f.expected})`)
  }
  return [...out]
}

/** The whole check: its exit code and what it prints. */
export async function checkBook(
  o: { root?: string; base?: string } = {},
): Promise<{ exit: 0 | 1 | 2; text: string; results: PageResult[] }> {
  const root = o.root ?? ROOT
  try {
    const baseline = parseBookBaseline(readFileSync(join(root, BASELINE), 'utf8'))
    const { pages, results } = await auditBook(baseline, root, o.base)
    const runs = toRuns(results)
    const problems = compareBook(pages, runs, baseline)
    const total = runs.reduce((n, r) => n + Object.values(r.rules).reduce((a, b) => a + b, 0), 0)
    const allowed = baseline.entries.reduce((n, e) => n + e.count, 0)
    const text = [
      ...problems,
      ...details(results, problems),
      `book audit: ${pages.length} pages, ${runs.length} runs, ${total} findings, baseline ${allowed}: ${problems.length ? 'RED' : 'ok'}`,
    ].join('\n')
    return { exit: problems.length ? 1 : 0, text, results }
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e)
    return { exit: 2, text: `book audit: TOOL ERROR, failing closed: ${why}`, results: [] }
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { base: { type: 'string' }, json: { type: 'string' } } })
  const r = await checkBook(values.base ? { base: values.base.replace(/\/$/, '') } : {})
  if (values.json) writeFileSync(values.json, `${JSON.stringify(r.results, null, 1)}\n`)
  console.log(r.text)
  process.exitCode = r.exit
}
