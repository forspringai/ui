// forspring-ui-check mcp-discovery (D-86): an agent must learn how to connect to a product over MCP, and from where.
// Two rules, checked live against the product's origin (no browser):
//   1. its llms.txt has a "## Connect over MCP" section with the MCP URL, the line
//      `claude mcp add --transport http --scope user <name> <url>` and the sentence
//      "Sign in with your Forspring account; your access follows your role in the org.";
//   2. its OAuth protected-resource metadata (RFC 9728) names that llms.txt in `resource_documentation`.
// The check reads the metadata first, follows `resource_documentation` to the llms.txt, and reads rule 1 off that body,
// so the file it checks is the one the metadata points at. `--llms <file> --resource <url>` is the offline form of rule 1.
// Every failing rule is reported, not just the first. There is no allowlist: a product runs the check once it complies.

import { readFileSync } from 'node:fs'

type McpRule =
  | 'metadata'
  | 'resource-documentation'
  | 'llms-fetch'
  | 'section'
  | 'url'
  | 'add-line'
  | 'sign-in'
  | 'suite'
export type McpFinding = { rule: McpRule; reason: string; url?: string }
export type McpResult = { ok: boolean; findings: McpFinding[]; resource?: string; llms?: string }
export type McpOptions = {
  /** The product's origin, e.g. https://acme.example. */
  url?: string
  /** The product's name as in `claude mcp add ... <name> <url>`. */
  name: string
  /** The MCP path, for the path-suffixed well-known form (default /mcp). */
  mcpPath?: string
  /** Offline: an llms.txt file (rule 1 only), with the MCP URL it must name. */
  llms?: string
  resource?: string
  /** Per fetch (default 10 s). */
  timeoutMs?: number
}

const HEADING = '## Connect over MCP'
const SUITE = 'The Forspring suite'
export const SIGN_IN =
  'Sign in with your Forspring account; your access follows your role in the org.'
const WELL_KNOWN = '/.well-known/oauth-protected-resource'

export const USAGE = `forspring-ui-check mcp-discovery --url <origin> --name <name> [--mcp-path /mcp] [--json]
forspring-ui-check mcp-discovery --llms <file> --resource <url> --name <name> [--json]

Checks that a product tells an agent how to connect over MCP. Live (Node fetch, 10 s per request, redirects followed):
GET <origin>/.well-known/oauth-protected-resource<mcp-path> (the bare form if that is 404) must be 200 JSON with
resource_documentation, an absolute URL ending /llms.txt; that URL must answer 200 text/plain and carry, under
"${HEADING}":
  - the MCP URL (the metadata's resource; or the same with its org written <org>; with or without one trailing slash)
  - the line: claude mcp add --transport http --scope user <name> <url>
  - the sentence: ${SIGN_IN}
and whose last "## " heading is "${SUITE}".
--name    the name in the claude mcp add line (required).
--mcp-path  default /mcp; a product with one address per org gives one org's, e.g. /mcp/o/acme (the section may write it /mcp/o/<org>).
--llms    offline: read this file instead (rule 1 only); --resource names the MCP URL it must carry.
Rules: metadata, resource-documentation, llms-fetch, section, url, add-line, sign-in, suite. Every failing rule is listed.
Exit 0 when nothing is found, 1 on a finding or a network error, 64 on a usage error. Example: --url https://acme.example --name acme`

type Got =
  | { ok: true; status: number; url: string; type: string; body: string }
  | { ok: false; url: string; reason: string }

async function get(url: string, timeoutMs: number): Promise<Got> {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'application/json, text/plain, */*' },
    })
    return {
      ok: true,
      status: res.status,
      url: res.url || url,
      type: res.headers.get('content-type') ?? '',
      body: await res.text(),
    }
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
    return {
      ok: false,
      url,
      reason: timedOut
        ? `no answer in ${timeoutMs / 1000} s`
        : `${e instanceof Error ? ((e.cause as Error | undefined)?.message ?? e.message) : String(e)}`,
    }
  }
}

/** The URLs the section may name: the resource, its org segment written <org>, each with or without one trailing slash. */
export function acceptedUrls(resource: string): string[] {
  const bases = new Set<string>()
  const bare = resource.replace(/\/$/, '')
  bases.add(bare)
  bases.add(bare.replace(/(\/o\/)[^/]+$/, '$1<org>'))
  return [...bases].flatMap((b) => [b, `${b}/`])
}

// A URL ends where a URL character does not continue it: `https://acme.example/mcp` is not found inside `.../mcp/o/<org>`.
const BOUNDARY = '(?![A-Za-z0-9_.~%<>/-])'
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Markdown wraps prose, so every run of whitespace (newlines too) is one space, in the text and in the needle.
const flat = (s: string) => s.replace(/\s+/g, ' ')
const has = (text: string, needle: string) =>
  new RegExp(`${escape(flat(needle))}${BOUNDARY}`).test(flat(text))

/** The "## Connect over MCP" section: from its heading to the next "## " heading or the end. Null without the heading. */
function connectSection(llms: string): string | null {
  const m = /^## Connect over MCP[ \t]*$/m.exec(llms)
  if (!m) return null
  const rest = llms.slice(m.index + m[0].length)
  const next = /^## /m.exec(rest)
  return next ? rest.slice(0, next.index) : rest
}

/** The text of the last "## " heading (trailing blanks cut), or null when there is none. */
function lastHeading(llms: string): string | null {
  // a "## " line inside a fenced code block is an example, not a heading
  const text = llms.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '')
  const all = [...text.matchAll(/^## (.*?)[ \t]*$/gm)]
  return all.length ? all[all.length - 1]![1]! : null
}

/** Rule 1 on a body. `resource` is the MCP URL the section must name. */
export function checkLlms(llms: string, resource: string, name: string): McpFinding[] {
  const section = connectSection(llms)
  const out: McpFinding[] = []
  const none = 'no "' + HEADING + '" section'
  if (section === null)
    out.push({ rule: 'section', reason: `llms.txt has no "${HEADING}" heading` })
  const urls = acceptedUrls(resource)
  const text = section ?? ''
  if (!urls.some((u) => has(text, u)))
    out.push({
      rule: 'url',
      reason:
        section === null
          ? none
          : `the section does not name ${resource} (or with <org>, or with a trailing slash)`,
    })
  if (!urls.some((u) => has(text, `claude mcp add --transport http --scope user ${name} ${u}`)))
    out.push({
      rule: 'add-line',
      reason:
        section === null
          ? none
          : `the section lacks: claude mcp add --transport http --scope user ${name} ${resource}`,
    })
  if (!flat(text).includes(flat(SIGN_IN)))
    out.push({ rule: 'sign-in', reason: section === null ? none : `the section lacks: ${SIGN_IN}` })
  const last = lastHeading(llms)
  if (last !== SUITE)
    out.push({
      rule: 'suite',
      reason:
        last === null
          ? `llms.txt has no "## " heading; the last must be "${SUITE}"`
          : `the last "## " heading of llms.txt is "${last}", not "${SUITE}"`,
    })
  return out
}

export async function checkMcpDiscovery(o: McpOptions): Promise<McpResult> {
  const timeout = o.timeoutMs ?? 10_000
  if (o.llms !== undefined) {
    const resource = o.resource ?? ''
    let body: string
    try {
      body = readFileSync(o.llms, 'utf8')
    } catch (e) {
      return {
        ok: false,
        findings: [
          { rule: 'llms-fetch', reason: `cannot read ${o.llms}: ${(e as Error).message}` },
        ],
        resource,
      }
    }
    const findings = checkLlms(body, resource, o.name)
    return { ok: findings.length === 0, findings, resource, llms: o.llms }
  }

  const origin = new URL(o.url ?? '').origin
  const mcpPath = o.mcpPath ?? '/mcp'
  let meta = await get(`${origin}${WELL_KNOWN}${mcpPath}`, timeout)
  if (meta.ok && meta.status === 404) meta = await get(`${origin}${WELL_KNOWN}`, timeout)
  const fail = (rule: McpRule, reason: string, url?: string): McpResult => ({
    ok: false,
    findings: [{ rule, reason, ...(url ? { url } : {}) }],
  })
  if (!meta.ok) return fail('metadata', `GET ${meta.url} failed: ${meta.reason}`, meta.url)
  if (meta.status !== 200)
    return fail('metadata', `GET ${meta.url} answered ${meta.status}, not 200`, meta.url)
  let doc: Record<string, unknown>
  try {
    const j: unknown = JSON.parse(meta.body)
    if (typeof j !== 'object' || j === null || Array.isArray(j))
      throw new Error('not a JSON object')
    doc = j as Record<string, unknown>
  } catch (e) {
    return fail(
      'metadata',
      `GET ${meta.url} did not answer a JSON object: ${(e as Error).message}`,
      meta.url,
    )
  }
  const resource = typeof doc.resource === 'string' ? doc.resource : ''
  const rd = doc.resource_documentation
  let llmsUrl: URL | null = null
  try {
    if (typeof rd === 'string') llmsUrl = new URL(rd)
  } catch {
    llmsUrl = null
  }
  if (!llmsUrl || !/^https?:$/.test(llmsUrl.protocol) || !llmsUrl.pathname.endsWith('/llms.txt'))
    return {
      ...fail(
        'resource-documentation',
        `${meta.url}: resource_documentation is ${rd === undefined ? 'missing' : JSON.stringify(rd)}, not an absolute URL ending /llms.txt`,
        meta.url,
      ),
      resource,
    }
  if (resource === '')
    return { ...fail('metadata', `${meta.url}: no resource`, meta.url), resource }

  const llms = await get(llmsUrl.href, timeout)
  if (!llms.ok)
    return {
      ...fail('llms-fetch', `GET ${llms.url} failed: ${llms.reason}`, llms.url),
      resource,
      llms: llmsUrl.href,
    }
  const findings: McpFinding[] = []
  if (llms.status !== 200) {
    findings.push({
      rule: 'llms-fetch',
      reason: `GET ${llms.url} answered ${llms.status}, not 200`,
      url: llms.url,
    })
    return { ok: false, findings, resource, llms: llms.url }
  }
  if (!/^text\/plain\b/i.test(llms.type))
    findings.push({
      rule: 'llms-fetch',
      reason: `GET ${llms.url} answered ${llms.type || 'no content-type'}, not text/plain`,
      url: llms.url,
    })
  findings.push(...checkLlms(llms.body, resource, o.name))
  return { ok: findings.length === 0, findings, resource, llms: llms.url }
}

/** The command line of `forspring-ui-check mcp-discovery`: 0 ok, 1 a finding or a network error, 64 a usage error. */
export async function mcpDiscoveryMain(rest: string[]): Promise<number> {
  const o: { url?: string; name?: string; mcpPath?: string; llms?: string; resource?: string } = {}
  let json = false
  const keys: Record<string, keyof typeof o> = {
    '--url': 'url',
    '--name': 'name',
    '--mcp-path': 'mcpPath',
    '--llms': 'llms',
    '--resource': 'resource',
  }
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!
    if (a === '--json') json = true
    else if (keys[a]) {
      const v = rest[++i]
      if (v === undefined) return usage(`${a} needs a value`)
      o[keys[a]!] = v
    } else return usage(`unknown option ${a}`)
  }
  if (!o.name || (o.llms ? !o.resource || o.url : !o.url))
    return usage('mcp-discovery needs --name and either --url or --llms with --resource')
  if (o.url !== undefined && !isHttpUrl(o.url))
    return usage('--url must be an absolute http(s) URL')
  if (o.resource !== undefined && !isHttpUrl(o.resource))
    return usage('--resource must be an absolute http(s) URL')
  const r = await checkMcpDiscovery({
    name: o.name,
    ...(o.url ? { url: o.url } : {}),
    ...(o.mcpPath ? { mcpPath: o.mcpPath } : {}),
    ...(o.llms ? { llms: o.llms } : {}),
    ...(o.resource ? { resource: o.resource } : {}),
  })
  if (json) console.log(JSON.stringify(r, null, 2))
  else {
    for (const f of r.findings) console.log(`${f.rule}: ${f.reason}`)
    console.log(
      r.ok
        ? 'mcp-discovery: ok'
        : `mcp-discovery: ${r.findings.length} finding${r.findings.length === 1 ? '' : 's'}`,
    )
  }
  return r.ok ? 0 : 1
}

function isHttpUrl(s: string): boolean {
  try {
    return /^https?:$/.test(new URL(s).protocol)
  } catch {
    return false
  }
}

function usage(why: string): number {
  console.error(`forspring-ui-check: ${why}\n\n${USAGE}`)
  return 64
}
