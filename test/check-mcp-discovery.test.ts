// forspring-ui-check mcp-discovery (D-86): a product tells an agent how to connect over MCP (its llms.txt) and its OAuth
// protected-resource metadata points there. Each rule is shown red, then green, against a local node:http server (no
// real network). The products are the invented Acme and Globex.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { acceptedUrls, checkLlms, checkMcpDiscovery, SIGN_IN } from '../src/check/mcp-discovery.ts'

type Route =
  | ((req: IncomingMessage, res: ServerResponse) => void)
  | { status?: number; type?: string; body: string }
const servers: Server[] = []
afterEach(() => {
  for (const s of servers.splice(0)) s.close()
})
/** A local server answering `routes(origin)` by path, anything else 404. Returns its origin. */
async function serve(routes: (origin: () => string) => Record<string, Route>): Promise<string> {
  let origin = ''
  const table = routes(() => origin)
  const s = createServer((req, res) => {
    const r = table[(req.url ?? '').split('?')[0]!]
    if (r === undefined) return void res.writeHead(404).end('nothing here')
    if (typeof r === 'function') return r(req, res)
    res
      .writeHead(r.status ?? 200, { 'content-type': r.type ?? 'text/plain; charset=utf-8' })
      .end(r.body)
  })
  servers.push(s)
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok))
  origin = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
  return origin
}

const json = (body: unknown, status = 200): Route => ({
  status,
  type: 'application/json',
  body: JSON.stringify(body),
})
const llmsFor = (url: string, name = 'acme') => `# Acme

> Acme runs things.

## Connect over MCP

- MCP URL: ${url}
- Claude Code: \`claude mcp add --transport http --scope user ${name} ${url}\`, then /mcp and Authenticate
- ${SIGN_IN}

## Other surfaces

- CLI

## The Forspring suite

- Acme is one product of the suite.
`
const rules = (findings: { rule: string }[]) => findings.map((f) => f.rule)

/** An Acme product: metadata at the path-suffixed well-known, llms.txt where the metadata says. */
const acme = (
  over: {
    wellKnown?: string
    mcp?: string
    meta?: (origin: string) => Record<string, unknown>
    llms?: (origin: string) => string
    llmsRoute?: Route
  } = {},
) =>
  serve((origin) => ({
    [over.wellKnown ?? '/.well-known/oauth-protected-resource/mcp']: {
      status: 200,
      type: 'application/json',
      get body() {
        return JSON.stringify(
          over.meta
            ? over.meta(origin())
            : {
                resource: `${origin()}${over.mcp ?? '/mcp'}`,
                authorization_servers: ['https://account.example'],
                resource_documentation: `${origin()}/llms.txt`,
              },
        )
      },
    },
    '/llms.txt': over.llmsRoute ?? {
      get body() {
        return over.llms ? over.llms(origin()) : llmsFor(`${origin()}${over.mcp ?? '/mcp'}`)
      },
    },
  }))

describe('mcp-discovery: green', () => {
  test('a product that complies is ok', async () => {
    const origin = await acme()
    expect(await checkMcpDiscovery({ url: origin, name: 'acme' })).toEqual({
      ok: true,
      findings: [],
      resource: `${origin}/mcp`,
      llms: `${origin}/llms.txt`,
    })
  })

  test('the bare well-known form is used when the path-suffixed one is 404', async () => {
    const origin = await acme({ wellKnown: '/.well-known/oauth-protected-resource' })
    expect((await checkMcpDiscovery({ url: origin, name: 'acme' })).ok).toBe(true)
  })

  test('a per-org address: the section may write the org as <org>', async () => {
    const origin = await acme({
      mcp: '/mcp/o/globex',
      wellKnown: '/.well-known/oauth-protected-resource/mcp/o/globex',
      llms: (o) => llmsFor(`${o}/mcp/o/<org>`),
    })
    expect(
      (await checkMcpDiscovery({ url: origin, name: 'acme', mcpPath: '/mcp/o/globex' })).ok,
    ).toBe(true)
  })

  test('with or without one trailing slash, in either direction; the org form too', () => {
    expect(
      checkLlms(llmsFor('https://acme.example/api/mcp/'), 'https://acme.example/api/mcp', 'acme'),
    ).toEqual([])
    expect(
      checkLlms(llmsFor('https://acme.example/api/mcp'), 'https://acme.example/api/mcp/', 'acme'),
    ).toEqual([])
    expect(
      checkLlms(
        llmsFor('https://acme.example/mcp/o/<org>/'),
        'https://acme.example/mcp/o/globex',
        'acme',
      ),
    ).toEqual([])
    expect(acceptedUrls('https://acme.example/mcp/o/globex').sort()).toEqual(
      [
        'https://acme.example/mcp/o/<org>',
        'https://acme.example/mcp/o/<org>/',
        'https://acme.example/mcp/o/globex',
        'https://acme.example/mcp/o/globex/',
      ].sort(),
    )
  })

  test('--llms is the offline form of rule 1', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mcp-discovery-'))
    try {
      writeFileSync(join(dir, 'llms.txt'), llmsFor('https://acme.example/mcp'))
      expect(
        await checkMcpDiscovery({
          llms: join(dir, 'llms.txt'),
          resource: 'https://acme.example/mcp',
          name: 'acme',
        }),
      ).toMatchObject({ ok: true, findings: [] })
      const red = await checkMcpDiscovery({
        llms: join(dir, 'llms.txt'),
        resource: 'https://acme.example/mcp',
        name: 'globex',
      })
      expect(rules(red.findings)).toEqual(['add-line'])
      expect(
        rules(
          (
            await checkMcpDiscovery({
              llms: join(dir, 'missing.txt'),
              resource: 'https://acme.example/mcp',
              name: 'acme',
            })
          ).findings,
        ),
      ).toEqual(['llms-fetch'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('mcp-discovery: each rule red', () => {
  test('metadata: unreachable, not 200, not a JSON object', async () => {
    expect(
      rules((await checkMcpDiscovery({ url: 'http://127.0.0.1:1', name: 'acme' })).findings),
    ).toEqual(['metadata'])
    const five = await serve(() => ({
      '/.well-known/oauth-protected-resource/mcp': { status: 503, body: 'down' },
    }))
    const r5 = await checkMcpDiscovery({ url: five, name: 'acme' })
    expect(r5.findings[0]).toMatchObject({
      rule: 'metadata',
      url: `${five}/.well-known/oauth-protected-resource/mcp`,
    })
    expect(r5.findings[0]!.reason).toContain('503')
    const nothing = await serve(() => ({}))
    expect(rules((await checkMcpDiscovery({ url: nothing, name: 'acme' })).findings)).toEqual([
      'metadata',
    ])
    for (const body of ['<p>hello</p>', '[1]', 'null']) {
      const o = await serve(() => ({
        '/.well-known/oauth-protected-resource/mcp': { type: 'application/json', body },
      }))
      expect(rules((await checkMcpDiscovery({ url: o, name: 'acme' })).findings)).toEqual([
        'metadata',
      ])
    }
  })

  test('metadata: a request that gets no answer in time is reported, not hung', async () => {
    const slow = await serve(() => ({ '/.well-known/oauth-protected-resource/mcp': () => {} }))
    const r = await checkMcpDiscovery({ url: slow, name: 'acme', timeoutMs: 200 })
    expect(rules(r.findings)).toEqual(['metadata'])
    expect(r.findings[0]!.reason).toContain('no answer in 0.2 s')
  })

  test('resource-documentation: missing, relative, not llms.txt, not a string', async () => {
    for (const rd of [undefined, '/llms.txt', 'https://acme.example/about', 42]) {
      const origin = await acme({
        meta: (o) => ({
          resource: `${o}/mcp`,
          ...(rd === undefined ? {} : { resource_documentation: rd }),
        }),
      })
      expect(rules((await checkMcpDiscovery({ url: origin, name: 'acme' })).findings)).toEqual([
        'resource-documentation',
      ])
    }
  })

  test('llms-fetch: 404 and wrong content type; a redirect is followed and its final URL named', async () => {
    const gone = await acme({ llmsRoute: { status: 404, body: 'no' } })
    expect(rules((await checkMcpDiscovery({ url: gone, name: 'acme' })).findings)).toEqual([
      'llms-fetch',
    ])
    const html = await acme({
      llmsRoute: { type: 'text/html', body: llmsFor('http://x.example/mcp') },
    })
    const rh = await checkMcpDiscovery({ url: html, name: 'acme' })
    expect(rules(rh.findings)).toContain('llms-fetch')
    const moved = await serve((origin) => ({
      '/.well-known/oauth-protected-resource/mcp': {
        type: 'application/json',
        get body() {
          return JSON.stringify({
            resource: `${origin()}/mcp`,
            resource_documentation: `${origin()}/llms.txt`,
          })
        },
      },
      '/llms.txt': (_q, res) => void res.writeHead(301, { location: '/docs/llms.txt' }).end(),
      '/docs/llms.txt': { body: '# Acme' },
    }))
    const r = await checkMcpDiscovery({ url: moved, name: 'acme' })
    expect(r.llms).toBe(`${moved}/docs/llms.txt`)
    expect(rules(r.findings)).toEqual(['section', 'url', 'add-line', 'sign-in', 'suite'])
  })

  const resource = 'https://acme.example/mcp'
  const good = llmsFor(resource)

  test('section: no heading reports it and, with nothing to read, the three rules under it', () => {
    expect(
      rules(checkLlms(good.replace('## Connect over MCP', '## Connect'), resource, 'acme')),
    ).toEqual(['section', 'url', 'add-line', 'sign-in'])
    expect(
      rules(
        checkLlms(good.replace('## Connect over MCP', '### Connect over MCP'), resource, 'acme'),
      ),
    ).toContain('section')
  })

  test('url and add-line: another URL fails both; the URL missing from the add line fails add-line alone', () => {
    expect(
      rules(checkLlms(good.replaceAll(resource, 'https://globex.example/mcp'), resource, 'acme')),
    ).toEqual(['url', 'add-line'])
    expect(
      rules(
        checkLlms(
          good.replace(
            `add --transport http --scope user acme ${resource}`,
            'add --transport http --scope user acme',
          ),
          resource,
          'acme',
        ),
      ),
    ).toEqual(['add-line'])
  })

  test('add-line: the exact line, name and flags included', () => {
    expect(rules(checkLlms(llmsFor(resource, 'globex'), resource, 'acme'))).toEqual(['add-line'])
    expect(
      rules(checkLlms(good.replace('--scope user', '--scope project'), resource, 'acme')),
    ).toEqual(['add-line'])
    expect(
      rules(checkLlms(good.replace('--transport http', '--transport sse'), resource, 'acme')),
    ).toEqual(['add-line'])
  })

  test('sign-in: the exact sentence', () => {
    expect(rules(checkLlms(good.replace(SIGN_IN, ''), resource, 'acme'))).toEqual(['sign-in'])
    expect(
      rules(
        checkLlms(good.replace(SIGN_IN, 'Sign in with your Forspring account.'), resource, 'acme'),
      ),
    ).toEqual(['sign-in'])
  })

  test('markdown that wraps a line still matches: the sentence and the add line split across lines', () => {
    const wrapped = good
      .replace(SIGN_IN, SIGN_IN.replace('; your', ';\n  your'))
      .replace('add --transport http', 'add\n  --transport http')
    expect(wrapped).toContain('account;\n  your')
    expect(checkLlms(wrapped, resource, 'acme')).toEqual([])
    expect(
      rules(
        checkLlms(
          good.replace(
            SIGN_IN,
            'Sign in with your Forspring\naccount; your access follows your role.',
          ),
          resource,
          'acme',
        ),
      ),
    ).toEqual(['sign-in'])
  })

  test("SiteSpring's live shape: list markers, labels and backticks around the exact strings", () => {
    const live = `# Acme\n\n## Connect over MCP\n\n- MCP server: https://acme.example/mcp\n- Claude Code: \`claude mcp add --transport http --scope user acme https://acme.example/mcp\`\n- ${SIGN_IN}\n\n## Pages\n\n## The Forspring suite\n`
    expect(checkLlms(live, 'https://acme.example/mcp', 'acme')).toEqual([])
  })

  test('suite: the last ## heading must be "The Forspring suite", the finding names the last one found', () => {
    expect(checkLlms(good, resource, 'acme')).toEqual([])
    const without = good.replace(/\n## The Forspring suite[\s\S]*$/, '\n')
    const r = checkLlms(without, resource, 'acme')
    expect(rules(r)).toEqual(['suite'])
    expect(r[0]!.reason).toContain('"Other surfaces"')
    // not last: the suite section is followed by another ## heading
    const n = checkLlms(`${good}\n## Legal\n\n- Terms\n`, resource, 'acme')
    expect(rules(n)).toEqual(['suite'])
    expect(n[0]!.reason).toContain('"Legal"')
    // a ### heading is not a ## heading; trailing blanks on the heading are fine
    expect(checkLlms(`${good}\n### Notes\n`, resource, 'acme')).toEqual([])
    const blanks = good.replace('The Forspring suite', 'The Forspring suite  ')
    expect(checkLlms(blanks, resource, 'acme')).toEqual([])
    // a "## " line inside a code fence is not a heading
    const fenced = `${good}\n\`\`\`md\n## Example\n\`\`\`\n`
    expect(checkLlms(fenced, resource, 'acme')).toEqual([])
    // a lookalike is not the heading
    const look = good.replace('The Forspring suite', 'The Forspring Suite')
    expect(rules(checkLlms(look, resource, 'acme'))).toEqual(['suite'])
  })

  test('nothing looser: a longer URL does not count as the URL, and only the section counts', () => {
    expect(
      rules(checkLlms(good.replaceAll(resource, `${resource}/o/<org>x`), resource, 'acme')),
    ).toEqual(['url', 'add-line'])
    expect(
      rules(
        checkLlms(good.replaceAll(resource, 'https://acme.example/mcp/other'), resource, 'acme'),
      ),
    ).toEqual(['url', 'add-line'])
    const outside = `# Acme\n\n- MCP URL: ${resource}\n- \`claude mcp add --transport http --scope user acme ${resource}\`\n- ${SIGN_IN}\n\n## Connect over MCP\n\nSee above.\n\n## The Forspring suite\n`
    expect(rules(checkLlms(outside, resource, 'acme'))).toEqual(['url', 'add-line', 'sign-in'])
    const after = good.replace('## Other surfaces', `## Other surfaces\n\n- ${SIGN_IN}`)
    expect(checkLlms(after, resource, 'acme')).toEqual([])
  })
})

describe('mcp-discovery: the command line', () => {
  const cli = join(import.meta.dirname, '../dist/check/cli.js')
  const run = (...args: string[]) =>
    new Promise<{ code: number | null; out: string }>((ok) => {
      const p = spawn(process.execPath, [cli, 'mcp-discovery', ...args], {
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      let out = ''
      p.stdout.on('data', (d) => (out += d))
      p.stderr.on('data', (d) => (out += d))
      p.on('close', (code) => ok({ code, out }))
    })

  test('0 when ok, 1 on a finding with the rule named, --json carries the result', async () => {
    const origin = await acme()
    const green = await run('--url', origin, '--name', 'acme')
    expect(green).toEqual({ code: 0, out: 'mcp-discovery: ok\n' })
    const red = await run('--url', origin, '--name', 'globex')
    expect(red.code).toBe(1)
    expect(red.out).toContain('add-line:')
    expect(red.out).toContain('mcp-discovery: 1 finding')
    const j = await run('--url', origin, '--name', 'globex', '--json')
    expect(JSON.parse(j.out)).toMatchObject({
      ok: false,
      findings: [{ rule: 'add-line' }],
      resource: `${origin}/mcp`,
    })
  })

  test('64 on a usage error: no --name, no source, both sources, an unknown option, a missing value', async () => {
    for (const args of [
      ['--url', 'http://127.0.0.1:1'],
      ['--name', 'acme'],
      ['--url', 'http://127.0.0.1:1', '--llms', 'x', '--resource', 'y', '--name', 'acme'],
      ['--llms', 'x', '--name', 'acme'],
      ['--url', 'http://127.0.0.1:1', '--name', 'acme', '--bogus'],
      ['--url'],
    ]) {
      expect((await run(...args)).code, args.join(' ')).toBe(64)
    }
  })

  test('64 on a bad --url or --resource, with the reason, not a stack trace', async () => {
    for (const args of [
      ['--url', 'not-a-url', '--name', 'acme'],
      ['--url', 'ftp://acme.example', '--name', 'acme'],
      ['--llms', 'x', '--resource', 'nope', '--name', 'acme'],
    ]) {
      const r = await run(...args)
      expect(r.code, args.join(' ')).toBe(64)
      expect(r.out).toContain(
        `${args.includes('--resource') ? '--resource' : '--url'} must be an absolute http(s) URL`,
      )
      expect(r.out).not.toContain('TypeError')
    }
  })

  test('a network error is exit 1 with the reason', async () => {
    const r = await run('--url', 'http://127.0.0.1:1', '--name', 'acme')
    expect(r.code).toBe(1)
    expect(r.out).toContain(
      'metadata: GET http://127.0.0.1:1/.well-known/oauth-protected-resource/mcp failed',
    )
  })

  test('--help lists both checks', async () => {
    const p = await new Promise<string>((ok) => {
      const c = spawn(process.execPath, [cli, '--help'])
      let out = ''
      c.stdout.on('data', (d) => (out += d))
      c.on('close', () => ok(out))
    })
    expect(p).toContain('forspring-ui-check org-lists')
    expect(p).toContain('forspring-ui-check mcp-discovery --url <origin> --name <name>')
  })
})
