// The page list file of forspring-ui-before-done (D-191): `.forspring-ui-check.json` in a repo's root says which pages the
// audit opens and how to get a server for them. This module reads and validates the file, finds a page source (a server the
// file starts, one already answering, or the repo's dist/) and picks the pages for a change. It has no CLI: the bin calls it.
// The key set is fixed and no key drops, demotes or loosens a rule (D-157): a key that looks like one is refused, and the one
// way to quiet a false alarm is a waiver in .forspring-ui-allow.json.

import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createServer as createNetServer } from 'node:net'
import { extname, join, resolve, sep } from 'node:path'

const CHECK_FILE = '.forspring-ui-check.json'
const DEFAULT_BASE = 'http://127.0.0.1:4321'
/** The longest observe window: observeUntil may be at most this many days after today (tick bd-block). */
const OBSERVE_MAX_DAYS = 14
/** At most this many pages are audited in one run. */
const PAGES_MAX = 5
const START_WAIT_MS = 20_000
const POLL_MS = 250
const GET_TIMEOUT_MS = 2000

export const CHECK_KEYS = [
  'base',
  'start',
  'built',
  'ready',
  'pages',
  'profile',
  'cookieEnv',
  'allowOrigins',
  'waitFor',
  'globs',
  'budgetJs',
  'product',
  'marketing',
  'richApp',
  'allowStatus',
  'observeUntil',
] as const
/** Keys that look like they drop, demote or loosen a rule: refused with the D-157 note. */
const RULE_KEYS = [
  'allowSpacing',
  'skip',
  'rules',
  'only',
  'exclude',
  'ignore',
  'disable',
  'except',
  'severity',
  'mode',
]
const RULE_NOTE = 'no key drops, demotes or loosens a rule (D-157): waive the one finding'

export type CheckConfig = {
  base: string
  start?: string
  /** The folder a build writes and `start` serves (D-285), relative to the repo root. */
  built?: string
  ready: string
  pages: string[]
  profile: 'app' | 'site'
  cookieEnv?: string
  allowOrigins: string[]
  waitFor?: string
  globs: { include: string[]; exclude: string[] }
  budgetJs?: string
  product?: string
  marketing: boolean
  richApp: boolean
  allowStatus: number[]
  observeUntil?: string
}

const DEFAULT_INCLUDE = ['**/*.{html,tsx,jsx,css,springml,astro}']
const DEFAULT_EXCLUDE = [
  'node_modules/**',
  'dist/**',
  'build/**',
  '.astro/**',
  'test/**',
  'tests/**',
  '**/*.{test,spec,stories}.*',
  'docs/**',
  '**/*.md',
  '**/fixtures/**',
]

const PREFIX = `before-done: ${CHECK_FILE}:`
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isPath = (v: unknown): v is string =>
  typeof v === 'string' && v.startsWith('/') && !v.startsWith('//')
const stringList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText)

/**
 * Reads `.forspring-ui-check.json` in repoRoot. A missing file is the defaults (base http://127.0.0.1:4321, no pages, no
 * start). Every refusal is one problem string naming the file and the key; the first one found. `today` is for tests.
 */
export function readCheckConfig(
  repoRoot: string,
  today: Date = new Date(),
): { config: CheckConfig } | { problem: string } {
  const path = join(repoRoot, CHECK_FILE)
  let raw: unknown = {}
  if (existsSync(path)) {
    try {
      raw = JSON.parse(readFileSync(path, 'utf8'))
    } catch (e) {
      return { problem: `${PREFIX} not JSON (${(e as Error).message})` }
    }
  }
  if (!isRecord(raw)) return { problem: `${PREFIX} must be a JSON object` }
  for (const k of Object.keys(raw)) {
    if (k === '$schema' && typeof raw[k] === 'string') continue
    if (RULE_KEYS.includes(k)) return { problem: `${PREFIX} "${k}" is not a key: ${RULE_NOTE}` }
    if (!(CHECK_KEYS as readonly string[]).includes(k))
      return { problem: `${PREFIX} unknown key "${k}"` }
  }
  const bad = (key: string, why: string) => ({ problem: `${PREFIX} "${key}" ${why}` })

  const base = raw.base ?? DEFAULT_BASE
  if (!isText(base)) return bad('base', 'must be an http(s) URL')
  try {
    const u = new URL(base.replaceAll('{port}', '1'))
    if (!/^https?:$/.test(u.protocol))
      return bad(
        'base',
        `invalid_url: ${base} is not http(s); serve the page (fonts do not load from file://)`,
      )
  } catch {
    return bad('base', `invalid_url: ${base} is not a URL; give an absolute http(s) URL`)
  }
  if (raw.start !== undefined && !isText(raw.start)) return bad('start', 'must be a shell command')
  if (raw.built !== undefined) {
    if (!isText(raw.built) || /^\/|(^|[\\/])\.\.([\\/]|$)/.test(raw.built))
      return bad('built', 'must be a folder inside the repo, such as dist')
    if (raw.start === undefined)
      return bad('built', 'goes with "start": without it the check serves dist/ itself')
  }
  const ready = raw.ready ?? '/'
  if (!isPath(ready)) return bad('ready', 'must be a path starting with "/"')
  const pages = raw.pages ?? []
  if (!Array.isArray(pages) || !pages.every(isPath))
    return bad('pages', 'must be an array of paths, each starting with "/"')
  const profile = raw.profile ?? 'app'
  if (profile !== 'app' && profile !== 'site') return bad('profile', 'is app or site')
  if (
    raw.cookieEnv !== undefined &&
    !(typeof raw.cookieEnv === 'string' && /^[A-Z_][A-Z0-9_]*$/.test(raw.cookieEnv))
  )
    return bad('cookieEnv', 'is the NAME of an environment variable (A-Z, 0-9, _), never its value')
  const allowOrigins = raw.allowOrigins ?? []
  if (!Array.isArray(allowOrigins) || !allowOrigins.every(isOrigin))
    return bad('allowOrigins', 'must be an array of origins such as https://cdn.example.test')
  if (raw.waitFor !== undefined && !isText(raw.waitFor))
    return bad('waitFor', 'must be a CSS selector')
  const globs = raw.globs ?? {}
  if (!isRecord(globs)) return bad('globs', 'must be { include: [...], exclude: [...] }')
  for (const k of Object.keys(globs))
    if (k !== 'include' && k !== 'exclude') return { problem: `${PREFIX} unknown key "globs.${k}"` }
  const include = globs.include ?? []
  const exclude = globs.exclude ?? []
  if (!stringList(include)) return bad('globs.include', 'must be an array of glob strings')
  if (!stringList(exclude)) return bad('globs.exclude', 'must be an array of glob strings')
  if (
    raw.budgetJs !== undefined &&
    !(typeof raw.budgetJs === 'string' && /^\d+(\.\d+)?\s*(b|kb|k|mb|m)?$/.test(raw.budgetJs))
  )
    return bad('budgetJs', 'takes a size such as 0, 20kb or 300kb')
  if (
    raw.product !== undefined &&
    !(typeof raw.product === 'string' && /^[a-z][a-z0-9-]*$/.test(raw.product))
  )
    return bad('product', 'must be a product key such as sitespring')
  for (const k of ['marketing', 'richApp'] as const)
    if (raw[k] !== undefined && typeof raw[k] !== 'boolean') return bad(k, 'is true or false')
  const allowStatus = raw.allowStatus ?? []
  if (
    !Array.isArray(allowStatus) ||
    !allowStatus.every((n) => Number.isInteger(n) && n >= 400 && n <= 599)
  )
    return bad('allowStatus', 'must be an array of HTTP statuses from 400 to 599')
  if (raw.observeUntil !== undefined) {
    const why = observeProblem(raw.observeUntil, today)
    if (why) return bad('observeUntil', why)
  }

  const config: CheckConfig = {
    base,
    ready,
    pages,
    profile,
    allowOrigins,
    globs: { include, exclude },
    marketing: raw.marketing === true,
    richApp: raw.richApp === true,
    allowStatus,
  }
  if (typeof raw.start === 'string') config.start = raw.start
  if (typeof raw.built === 'string') config.built = raw.built
  if (typeof raw.cookieEnv === 'string') config.cookieEnv = raw.cookieEnv
  if (typeof raw.waitFor === 'string') config.waitFor = raw.waitFor
  if (typeof raw.budgetJs === 'string') config.budgetJs = raw.budgetJs
  if (typeof raw.product === 'string') config.product = raw.product
  if (typeof raw.observeUntil === 'string') config.observeUntil = raw.observeUntil
  return { config }
}

function isOrigin(v: unknown): v is string {
  if (typeof v !== 'string') return false
  try {
    const u = new URL(v)
    return /^https?:$/.test(u.protocol) && u.origin === v
  } catch {
    return false
  }
}

/** Why observeUntil is refused, or undefined: a real YYYY-MM-DD, at most OBSERVE_MAX_DAYS after today (local days, as the mode check counts them). */
function observeProblem(v: unknown, today: Date): string | undefined {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'must be a date as YYYY-MM-DD'
  const at = Date.parse(`${v}T00:00:00Z`)
  if (Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== v)
    return `${v} is not a real date (YYYY-MM-DD)`
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  if (at > day + OBSERVE_MAX_DAYS * 86_400_000)
    return `${v} is more than ${OBSERVE_MAX_DAYS} days away: observe mode cannot be stretched; fix the findings or waive them`
  return undefined
}

// ---- globs: the pattern shapes the default lists use: **, *, ?, {a,b} and literal text ----

function globRegex(glob: string): RegExp {
  let out = ''
  let depth = 0
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i] as string
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++
        if (glob[i + 1] === '/') {
          i++
          out += '(?:.*/)?'
        } else out += '.*'
      } else out += '[^/]*'
    } else if (c === '?') out += '[^/]'
    else if (c === '{') {
      depth++
      out += '(?:'
    } else if (c === '}' && depth > 0) {
      depth--
      out += ')'
    } else if (c === ',' && depth > 0) out += '|'
    else out += c.replace(/[.+^$()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${out}$`)
}

/** Is this repo-relative path a UI file: it matches an include glob (default plus the file's) and no exclude glob? */
export function isUiFile(relPath: string, config: CheckConfig): boolean {
  const p = relPath.replaceAll('\\', '/').replace(/^\.\//, '')
  const hit = (globs: readonly string[]) => globs.some((g) => globRegex(g).test(p))
  return (
    hit([...DEFAULT_INCLUDE, ...config.globs.include]) &&
    !hit([...DEFAULT_EXCLUDE, ...config.globs.exclude])
  )
}

/**
 * The pages to audit for a change: the first PAGES_MAX listed (mapping a route file to its path is not done yet, so the change
 * does not choose), the rest counted as skipped; with no pages listed, the ready path.
 */
export function choosePages(
  config: CheckConfig,
  _changedPaths: readonly string[],
): { pages: string[]; skipped: number } {
  if (!config.pages.length) return { pages: [config.ready], skipped: 0 }
  return {
    pages: config.pages.slice(0, PAGES_MAX),
    skipped: Math.max(0, config.pages.length - PAGES_MAX),
  }
}

// ---- the page source ----

type ResolveOptions = {
  /** Repo-relative files the change touches; dist/ older than the newest of them gets a note. */
  changedPaths?: readonly string[]
  /** How long a started server may take to answer (default 20 s). */
  startWaitMs?: number
}
type Resolved = { base: string; urls: string[]; stop(): Promise<void>; note?: string }

const joinUrl = (base: string, path: string) => base.replace(/\/+$/, '') + path

/** GET url: its status, or undefined when nothing answered within the limit. Redirects are not followed. */
async function status(url: string): Promise<number | undefined> {
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(GET_TIMEOUT_MS),
    })
    await res.body?.cancel()
    return res.status
  } catch {
    return undefined
  }
}

const refused = (url: string, code: number) =>
  `before-done: ${url} answered ${code}. Fix the page, or list ${code} in allowStatus if the page is meant to answer it.`

const freePort = (): Promise<number> =>
  new Promise((ok, fail) => {
    const s = createNetServer()
    s.once('error', fail)
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number }
      s.close(() => ok(port))
    })
  })

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function urlsFor(config: CheckConfig, base: string): string[] {
  return (config.pages.length ? config.pages : [config.ready]).map((p) => joinUrl(base, p))
}

type Problem = { problem: string; stale?: true }

/** The built folder is missing, or older than a changed file: the pages in it are not the change's (D-285). */
function staleBuild(root: string, built: string, changed: readonly string[]): Problem | undefined {
  const dir = join(root, built)
  const name = built.replace(/\/+$/, '')
  if (!existsSync(dir) || !statSync(dir).isDirectory())
    return {
      stale: true,
      problem: `before-done: ${name}/ does not exist: build, then finish again. This is not a pass.`,
    }
  const at = newestInTree(dir)
  const newer = changed.filter((p) => newestMtime(root, [p]) > at)
  if (newer.length === 0) return undefined
  const more = newer.length > 1 ? ` and ${newer.length - 1} more` : ''
  return {
    stale: true,
    problem: `before-done: ${name}/ is older than your change (${newer[0]}${more}): build, then finish again. This is not a pass.`,
  }
}

/**
 * Finds the pages' server, first hit wins: the file's `start` on a free port of its own (D-191), a server already answering
 * on base (only when there is no start), the repo's dist/ served here. `stop()` ends what this started.
 */
export async function resolvePages(
  config: CheckConfig,
  repoRoot: string,
  opts: ResolveOptions = {},
): Promise<Resolved | Problem> {
  const bad = (code: number | undefined) =>
    code !== undefined && code >= 400 && !config.allowStatus.includes(code)
  if (config.start) {
    // Read before the server starts: a page served from an old build is never audited, so it is never called clean (D-285).
    const old = config.built
      ? staleBuild(repoRoot, config.built, opts.changedPaths ?? [])
      : undefined
    if (old) return old
    const started = await startServer(config, repoRoot, opts)
    if (!('problem' in started) && !config.built)
      started.note = `${CHECK_FILE} names no "built" folder: if "start" serves a build, an old build cannot be seen here`
    return started
  }

  const readyUrl = joinUrl(config.base, config.ready)
  const code = await status(readyUrl)
  if (code !== undefined) {
    if (bad(code)) return { problem: refused(readyUrl, code) }
    return { base: config.base, urls: urlsFor(config, config.base), stop: async () => {} }
  }

  const dist = join(repoRoot, 'dist')
  if (existsSync(dist) && statSync(dist).isDirectory()) {
    const old = staleBuild(repoRoot, 'dist', opts.changedPaths ?? [])
    if (old) return old
    const server = await serveDist(dist)
    const base = `http://127.0.0.1:${server.port}`
    const answer = await status(joinUrl(base, config.ready))
    if (bad(answer)) {
      await server.stop()
      return { problem: refused(joinUrl(base, config.ready), answer as number) }
    }
    return { base, urls: urlsFor(config, base), stop: server.stop }
  }
  return {
    problem: `before-done: no page to audit (no ${CHECK_FILE}, no server on ${config.base}, no dist/). Add the file or start the server, then finish again.`,
  }
}

async function startServer(
  config: CheckConfig,
  repoRoot: string,
  opts: ResolveOptions,
): Promise<Resolved | { problem: string }> {
  const port = await freePort()
  const sub = (s: string) => s.replaceAll('{port}', String(port))
  let base = sub(config.base)
  if (!config.base.includes('{port}')) {
    // Its own port, never another worktree's server on the default one (D-191); a non-local base is left as given.
    const u = new URL(base)
    if (['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)) {
      u.port = String(port)
      base = u.origin + (u.pathname === '/' ? '' : u.pathname)
    }
  }
  const child: ChildProcess = spawn(sub(config.start as string), {
    shell: true,
    detached: true,
    cwd: repoRoot,
    stdio: 'ignore',
    env: { ...process.env, PORT: String(port) },
  })
  let exited: string | undefined
  child.once('exit', (code, signal) => {
    exited = signal ? `signal ${signal}` : `code ${code}`
  })
  child.once('error', (e) => {
    exited = e.message
  })
  const stop = async () => {
    const pid = child.pid
    if (pid === undefined) return
    const alive = () => {
      try {
        process.kill(-pid, 0)
        return true
      } catch {
        return false
      }
    }
    try {
      process.kill(-pid, 'SIGTERM')
    } catch {
      return
    }
    for (let i = 0; i < 20 && alive(); i++) await sleep(100)
    if (alive()) {
      try {
        process.kill(-pid, 'SIGKILL')
      } catch {}
      for (let i = 0; i < 20 && alive(); i++) await sleep(100)
    }
  }

  const readyUrl = joinUrl(base, config.ready)
  const until = Date.now() + (opts.startWaitMs ?? START_WAIT_MS)
  let last: number | undefined
  while (Date.now() < until) {
    if (exited) break
    const code = await status(readyUrl)
    if (code !== undefined) {
      last = code
      if (code < 400 || config.allowStatus.includes(code))
        return { base, urls: urlsFor(config, base), stop }
    }
    await sleep(POLL_MS)
  }
  const ended = exited // read before stop(): our own kill also sets it
  await stop()
  if (ended)
    return {
      problem: `before-done: the start command ended (${ended}) before ${readyUrl} answered. Run it by hand: ${sub(config.start as string)}`,
    }
  if (last !== undefined) return { problem: refused(readyUrl, last) }
  return {
    problem: `before-done: ${readyUrl} did not answer within ${Math.round((opts.startWaitMs ?? START_WAIT_MS) / 1000)} s after the start command ran. Run it by hand: ${sub(config.start as string)}`,
  }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

/** The file a request path maps to inside root: /x is x, x/index.html or x.html; anything outside root is nothing. */
function fileFor(root: string, urlPath: string): string | undefined {
  let rel: string
  try {
    rel = decodeURIComponent(urlPath.split('?')[0]?.split('#')[0] ?? '')
  } catch {
    return undefined
  }
  if (rel.includes('\0')) return undefined
  const target = resolve(root, `.${rel.startsWith('/') ? rel : `/${rel}`}`)
  if (target !== root && !target.startsWith(root + sep)) return undefined
  const isFile = (p: string) => existsSync(p) && statSync(p).isFile()
  const bare = target.replace(/[\\/]+$/, '')
  for (const c of [target, join(bare, 'index.html'), `${bare}.html`])
    if (c === root || c.startsWith(root + sep)) if (isFile(c)) return c
  return undefined
}

/** A static server over dir on 127.0.0.1 and a free port (GET and HEAD only). */
function serveDist(dir: string): Promise<{ port: number; stop(): Promise<void> }> {
  const root = resolve(dir)
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { allow: 'GET, HEAD' }).end()
      return
    }
    const file = fileFor(root, req.url ?? '/')
    if (!file) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found')
      return
    }
    const body = readFileSync(file)
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': body.length,
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  })
  return new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      ok({
        port,
        stop: () =>
          new Promise<void>((done) => {
            server.close(() => done())
            server.closeAllConnections()
          }),
      })
    })
  })
}

function newestInTree(dir: string): number {
  let newest = 0
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    try {
      newest = Math.max(newest, e.isDirectory() ? newestInTree(p) : statSync(p).mtimeMs)
    } catch {
      // a broken symlink has no time; it must not stop the run
    }
  }
  return newest
}

function newestMtime(root: string, rels: readonly string[]): number {
  let newest = 0
  for (const r of rels) {
    try {
      newest = Math.max(newest, statSync(join(root, r)).mtimeMs)
    } catch {}
  }
  return newest
}
