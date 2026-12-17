// forspring-ui-lint (D-251): finds local styles a product wrote for tables, tags, buttons, headers and forms, which
// the kit already has, and holds the existing ones to named waivers with an expiry.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import {
  CATEGORIES,
  type Category,
  classifyCompound,
  classifySelector,
  parseCompound,
} from './classify.js'
import { countCssLines, parseCss } from './css.js'
import { globToRegExp, matcher, walk } from './glob.js'

type Waiver = {
  id: string
  file: string
  selector: string
  category: Category
  reason: string
  owner: string
  tick: string
  expires: string
}
export type LintConfig = { css: string[]; sources: string[]; ignore: string[]; waivers: Waiver[] }

export class ConfigError extends Error {}

type Hit = {
  file: string
  line: number
  category: Category
  selector: string
  declarations: number
  waiver: string | null
}
export type Report = {
  hits: Hit[]
  summary: Record<Category, { hits: number; waived: number; unwaived: number }>
  localCssLines: number
  expired: Waiver[]
  stale: Waiver[]
  ok: boolean
}

const CONFIG_NAME = 'forspring-ui-lint.json'
const DATE = /^\d{4}-\d{2}-\d{2}$/
const WAIVER_KEYS = [
  'id',
  'file',
  'selector',
  'category',
  'reason',
  'owner',
  'tick',
  'expires',
] as const

const strings = (v: unknown, key: string): string[] => {
  if (v === undefined) return []
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || x === ''))
    throw new ConfigError(`"${key}" must be an array of non-empty strings`)
  return v as string[]
}

export const readConfig = (path: string): LintConfig => {
  if (!existsSync(path))
    throw new ConfigError(`${path}: no such config (see docs/usage.md, "forspring-ui-lint")`)
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    throw new ConfigError(`${path}: not JSON (${(e as Error).message})`)
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw new ConfigError(`${path}: must be a JSON object`)
  const o = raw as Record<string, unknown>
  const css = strings(o.css, 'css')
  const sources = strings(o.sources, 'sources')
  if (css.length === 0 && sources.length === 0)
    throw new ConfigError(`${path}: "css" and "sources" are both empty; there is nothing to read`)
  const ws = o.waivers ?? []
  if (!Array.isArray(ws)) throw new ConfigError('"waivers" must be an array')
  const seen = new Set<string>()
  const waivers = ws.map((w, i): Waiver => {
    if (typeof w !== 'object' || w === null)
      throw new ConfigError(`waivers[${i}] must be an object`)
    const r = w as Record<string, unknown>
    for (const k of WAIVER_KEYS)
      if (typeof r[k] !== 'string' || r[k] === '')
        throw new ConfigError(`waivers[${i}]: "${k}" is required`)
    const x = r as unknown as Waiver
    if (!(CATEGORIES as readonly string[]).includes(x.category))
      throw new ConfigError(
        `waivers[${i}] (${x.id}): category must be one of ${CATEGORIES.join(', ')}`,
      )
    if (!DATE.test(x.expires))
      throw new ConfigError(`waivers[${i}] (${x.id}): expires must be YYYY-MM-DD`)
    if (seen.has(x.id)) throw new ConfigError(`waivers[${i}]: id "${x.id}" is used twice`)
    seen.add(x.id)
    return x
  })
  return { css, sources, ignore: strings(o.ignore, 'ignore'), waivers }
}

const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi
const OPEN_TAG =
  /<([a-zA-Z][\w.-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]*\}|[^\s>"']+))?)*)\s*\/?>/g
const ATTR = /([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|\{[^}]*\}|([^\s>"']+)))?/g

const lineOf = (text: string, off: number): number => {
  let n = 1
  for (let i = text.indexOf('\n'); i >= 0 && i < off; i = text.indexOf('\n', i + 1)) n++
  return n
}

const inlineHits = (file: string, text: string): Omit<Hit, 'waiver'>[] => {
  const out: Omit<Hit, 'waiver'>[] = []
  for (const m of text.matchAll(STYLE_BLOCK)) {
    const start = m.index + m[0].indexOf('>') + 1
    for (const r of parseCss(m[1]!, lineOf(text, start))) {
      const category = classifySelector(r.selector)
      if (category && r.declarations > 0)
        out.push({
          file,
          line: r.line,
          category,
          selector: r.selector,
          declarations: r.declarations,
        })
    }
  }
  for (const m of text.matchAll(OPEN_TAG)) {
    const attrs = new Map<string, string>()
    for (const a of m[2]!.matchAll(ATTR)) attrs.set(a[1]!.toLowerCase(), a[2] ?? a[3] ?? a[4] ?? '')
    const style = attrs.get('style')
    if (!style) continue
    const cls = (attrs.get('class') ?? attrs.get('classname') ?? '').split(/\s+/).filter(Boolean)
    const compound = parseCompound(
      `${m[1]!.toLowerCase()}${cls.map((c) => `.${c}`).join('')}${['type', 'role', 'data-variant']
        .filter((k) => attrs.has(k))
        .map((k) => `[${k}="${attrs.get(k)}"]`)
        .join('')}`,
    )
    const category = classifyCompound(compound)
    if (!category) continue
    const declarations = style
      .split(';')
      .map((d) => d.split(':')[0]!.trim())
      .filter((n) => /^[a-zA-Z-]+$/.test(n) && !n.startsWith('--')).length
    if (declarations === 0) continue
    out.push({
      file,
      line: lineOf(text, m.index),
      category,
      selector: `<${m[1]}${cls.length ? ` class="${cls.join(' ')}"` : ''}> style=""`,
      declarations,
    })
  }
  return out
}

const waiverCovers = (w: Waiver, h: Omit<Hit, 'waiver'>): boolean =>
  w.category === h.category && globToRegExp(w.file).test(h.file) && h.selector.includes(w.selector)

export const lint = (root: string, config: LintConfig, today: string): Report => {
  const ignored = matcher(config.ignore)
  const files = walk(root).filter((f) => !ignored(f))
  const isCss = matcher(config.css)
  const isSource = matcher(config.sources)
  let localCssLines = 0
  const found: Omit<Hit, 'waiver'>[] = []
  for (const f of files) {
    const css = isCss(f)
    const source = isSource(f)
    if (!css && !source) continue
    const text = readFileSync(join(root, f), 'utf8')
    if (css) {
      localCssLines += countCssLines(text)
      for (const r of parseCss(text)) {
        const category = classifySelector(r.selector)
        if (category && r.declarations > 0)
          found.push({
            file: f,
            line: r.line,
            category,
            selector: r.selector,
            declarations: r.declarations,
          })
      }
    }
    // A css file listed in both is read once as css; its own text has no <style> blocks to read again.
    if (source && !css) found.push(...inlineHits(f, text))
  }
  const live = config.waivers.filter((w) => w.expires >= today)
  const matched = new Set<string>()
  const hits: Hit[] = found.map((h) => {
    for (const w of config.waivers) if (waiverCovers(w, h)) matched.add(w.id)
    const w = live.find((x) => waiverCovers(x, h))
    return { ...h, waiver: w?.id ?? null }
  })
  const summary = Object.fromEntries(
    CATEGORIES.map((c) => {
      const mine = hits.filter((h) => h.category === c)
      const waived = mine.filter((h) => h.waiver).length
      return [c, { hits: mine.length, waived, unwaived: mine.length - waived }]
    }),
  ) as Report['summary']
  const expired = config.waivers.filter((w) => w.expires < today)
  const stale = config.waivers.filter((w) => !matched.has(w.id))
  const ok = hits.every((h) => h.waiver) && expired.length === 0 && stale.length === 0
  return { hits, summary, localCssLines, expired, stale, ok }
}

const addDays = (today: string, days: number): string => {
  const d = new Date(`${today}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Writes the unwaived hits into the config as waivers expiring in `days` days; returns how many were added. */
export const initWaivers = (
  configPath: string,
  config: LintConfig,
  report: Report,
  o: { owner: string; tick: string; days: number; today: string },
): number => {
  const added: Waiver[] = []
  const used = new Set(config.waivers.map((w) => w.id))
  const per: Record<string, number> = {}
  for (const h of report.hits) {
    if (h.waiver) continue
    if (
      added.some((w) => w.file === h.file && w.category === h.category && w.selector === h.selector)
    )
      continue
    let id: string
    do {
      per[h.category] = (per[h.category] ?? 0) + 1
      id = `${h.category}-${per[h.category]}`
    } while (used.has(id))
    used.add(id)
    added.push({
      id,
      file: h.file,
      selector: h.selector,
      category: h.category,
      reason: 'existing local style, to move to the kit',
      owner: o.owner,
      tick: o.tick,
      expires: addDays(o.today, o.days),
    })
  }
  const raw = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>
  raw.waivers = [...config.waivers, ...added]
  writeFileSync(configPath, `${JSON.stringify(raw, null, 2)}\n`)
  return added.length
}

export const configPathFor = (
  arg: string | undefined,
  cwd: string,
  rootArg?: string,
): { path: string; root: string } => {
  const path = arg ? resolve(cwd, arg) : join(cwd, CONFIG_NAME)
  return { path, root: rootArg ? resolve(cwd, rootArg) : dirname(path) }
}
