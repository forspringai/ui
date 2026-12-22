// The page list file of forspring-ui-before-done (D-191): the reader's refusals, the page source, the static server, the schema.
// Node only, no browser. Names in the fixtures are invented (D-55).

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CHECK_KEYS,
  type CheckConfig,
  choosePages,
  isUiFile,
  readCheckConfig,
  resolvePages,
} from '../src/check/before-done-config.ts'

const dirs: string[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  for (const s of stops.splice(0)) await s()
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

function repo(file?: unknown): string {
  const d = mkdtempSync(join(tmpdir(), 'before-done-'))
  dirs.push(d)
  if (file !== undefined)
    writeFileSync(
      join(d, '.forspring-ui-check.json'),
      typeof file === 'string' ? file : JSON.stringify(file),
    )
  return d
}
function read(file?: unknown, today?: Date) {
  return readCheckConfig(repo(file), today)
}
function problemOf(file: unknown, today?: Date): string {
  const r = read(file, today)
  if (!('problem' in r)) throw new Error(`expected a problem, got ${JSON.stringify(r)}`)
  return r.problem
}
function configOf(file?: unknown): CheckConfig {
  const r = read(file)
  if (!('config' in r)) throw new Error(r.problem)
  return r.config
}
const FIXTURE = join(import.meta.dirname, 'fixtures/before-done/site')
const NOBODY = 'http://127.0.0.1:1' // nothing listens on port 1: the connection is refused at once

function get(port: number, path: string): Promise<{ status: number; body: string }> {
  return new Promise((ok, fail) => {
    const req = request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (c) => {
        body += c
      })
      res.on('end', () => ok({ status: res.statusCode ?? 0, body }))
    })
    req.on('error', fail)
    req.end()
  })
}

describe('readCheckConfig', () => {
  it('a missing file is the defaults', () => {
    const c = configOf()
    expect(c.base).toBe('http://127.0.0.1:4321')
    expect(c.ready).toBe('/')
    expect(c.pages).toEqual([])
    expect(c.start).toBeUndefined()
    expect(c.profile).toBe('app')
  })

  it('a valid file round trips every key', () => {
    const file = {
      base: 'http://127.0.0.1:{port}',
      start: 'node server.js',
      ready: '/health',
      pages: ['/', '/priser'],
      profile: 'site',
      cookieEnv: 'ACME_SESSION',
      allowOrigins: ['https://cdn.acme-energi.test'],
      waitFor: 'main',
      globs: { include: ['**/*.vue'], exclude: ['legacy/**'] },
      budgetJs: '20kb',
      product: 'sitespring',
      marketing: true,
      richApp: false,
      allowStatus: [403, 503],
      observeUntil: '2026-12-20',
    }
    expect(readCheckConfig(repo(file), new Date('2026-12-11T10:00:00Z'))).toEqual({ config: file })
  })

  it('refuses a file that is not JSON, naming the parse error', () => {
    expect(problemOf('{ "pages": ')).toMatch(
      /^before-done: \.forspring-ui-check\.json: not JSON \(.+\)$/,
    )
  })

  it('refuses a file that is not an object', () => {
    expect(problemOf('[]')).toContain('must be a JSON object')
  })

  it('refuses an unknown key, naming it', () => {
    expect(problemOf({ colour: 'red' })).toBe(
      'before-done: .forspring-ui-check.json: unknown key "colour"',
    )
    expect(problemOf({ globs: { skip: [] } })).toContain('unknown key "globs.skip"')
  })

  it.each([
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
  ])('refuses %s with the D-157 note', (key) => {
    const p = problemOf({ [key]: [] })
    expect(p).toContain(`"${key}"`)
    expect(p).toContain('no key drops, demotes or loosens a rule (D-157): waive the one finding')
  })

  it('refuses a file:// base and a base that is not a URL as invalid_url', () => {
    expect(problemOf({ base: 'file:///srv/site/index.html' })).toContain('invalid_url')
    expect(problemOf({ base: 'not a url' })).toContain('invalid_url')
    expect(problemOf({ base: 'ftp://127.0.0.1/' })).toContain('invalid_url')
  })

  it('refuses the wrong shape of each key', () => {
    expect(problemOf({ start: '' })).toContain('"start"')
    expect(problemOf({ ready: 'health' })).toContain('"ready"')
    expect(problemOf({ pages: ['priser'] })).toContain('"pages"')
    expect(problemOf({ pages: ['//evil.test/'] })).toContain('"pages"')
    expect(problemOf({ pages: '/' })).toContain('"pages"')
    expect(problemOf({ profile: 'shop' })).toContain('"profile"')
    expect(problemOf({ allowOrigins: ['https://cdn.acme-energi.test/x'] })).toContain(
      '"allowOrigins"',
    )
    expect(problemOf({ waitFor: 3 })).toContain('"waitFor"')
    expect(problemOf({ globs: { include: [1] } })).toContain('"globs.include"')
    expect(problemOf({ globs: { exclude: 'x' } })).toContain('"globs.exclude"')
    expect(problemOf({ budgetJs: 'big' })).toContain('"budgetJs"')
    // as strict as the schema: no capitals, no surrounding space
    expect(problemOf({ budgetJs: '20KB' })).toContain('"budgetJs"')
    expect(problemOf({ budgetJs: ' 20kb ' })).toContain('"budgetJs"')
    expect(problemOf({ product: 'Not A Key' })).toContain('"product"')
    expect(problemOf({ marketing: 'yes' })).toContain('"marketing"')
    expect(problemOf({ richApp: 1 })).toContain('"richApp"')
    expect(problemOf({ allowStatus: [200] })).toContain('"allowStatus"')
    expect(problemOf({ allowStatus: [404.5] })).toContain('"allowStatus"')
  })

  it('cookieEnv is a variable name, never a value', () => {
    expect(configOf({ cookieEnv: 'ACME_SESSION' }).cookieEnv).toBe('ACME_SESSION')
    expect(problemOf({ cookieEnv: 'session=abc123' })).toContain('"cookieEnv"')
    expect(problemOf({ cookieEnv: 'lower' })).toContain('"cookieEnv"')
    expect(problemOf({ cookieEnv: '1ABC' })).toContain('"cookieEnv"')
  })

  it('observeUntil: today and 14 days out pass, 15 days out is refused', () => {
    const today = new Date('2026-12-11T09:00:00Z')
    expect(readCheckConfig(repo({ observeUntil: '2026-12-11' }), today)).toHaveProperty('config')
    expect(readCheckConfig(repo({ observeUntil: '2026-12-25' }), today)).toHaveProperty('config')
    const p = problemOf({ observeUntil: '2026-12-26' }, today)
    expect(p).toContain('"observeUntil"')
    expect(p).toContain('more than 14 days')
    expect(problemOf({ observeUntil: '12/25/2026' }, today)).toContain('YYYY-MM-DD')
    expect(problemOf({ observeUntil: '2026-02-31' }, today)).toContain('not a real date')
  })
})

describe('isUiFile', () => {
  const c = configOf()
  it('takes the default UI files and leaves the default excludes', () => {
    for (const f of [
      'src/App.tsx',
      'index.html',
      'a/b/c.css',
      'pages/x.astro',
      'v.springml',
      'src/a.jsx',
    ])
      expect(isUiFile(f, c), f).toBe(true)
    for (const f of [
      'node_modules/x/index.html',
      'dist/index.html',
      'build/a.css',
      '.astro/a.html',
      'test/a.html',
      'tests/a.tsx',
      'src/App.test.tsx',
      'src/App.stories.tsx',
      'src/App.spec.tsx',
      'docs/guide.html',
      'README.md',
      'src/fixtures/a.html',
      'src/server.ts',
    ])
      expect(isUiFile(f, c), f).toBe(false)
  })
  it('adds the file’s own globs to the defaults', () => {
    const own = configOf({ globs: { include: ['**/*.vue'], exclude: ['legacy/**'] } })
    expect(isUiFile('src/Page.vue', own)).toBe(true)
    expect(isUiFile('legacy/old.html', own)).toBe(false)
    expect(isUiFile('src/App.tsx', own)).toBe(true)
    expect(isUiFile('node_modules/a.html', own)).toBe(false)
  })
})

describe('choosePages', () => {
  it('gives the first 5 of 7 pages and skips 2', () => {
    const c = configOf({ pages: ['/a', '/b', '/c', '/d', '/e', '/f', '/g'] })
    expect(choosePages(c, ['src/a.tsx'])).toEqual({
      pages: ['/a', '/b', '/c', '/d', '/e'],
      skipped: 2,
    })
  })
  it('keeps a short list whole, and falls back to ready with no pages', () => {
    expect(choosePages(configOf({ pages: ['/a', '/b'] }), [])).toEqual({
      pages: ['/a', '/b'],
      skipped: 0,
    })
    expect(choosePages(configOf({ ready: '/health' }), [])).toEqual({
      pages: ['/health'],
      skipped: 0,
    })
    expect(choosePages(configOf(), [])).toEqual({ pages: ['/'], skipped: 0 })
  })
})

describe('resolvePages', () => {
  it('serves dist/ when nothing answers on base, and 404s outside dist', async () => {
    const c = configOf({ base: NOBODY, pages: ['/priser', '/'] })
    const r = await resolvePages(c, FIXTURE)
    if ('problem' in r) throw new Error(r.problem)
    stops.push(r.stop)
    const port = Number(new URL(r.base).port)
    expect(r.urls).toEqual([`${r.base}/priser`, `${r.base}/`])
    const priser = await get(port, '/priser')
    expect(priser.status).toBe(200)
    expect(priser.body).toContain('<h1>Priser</h1>')
    expect((await get(port, '/priser/')).status).toBe(200)
    expect((await get(port, '/')).body).toContain('Holm Snedkeri')
    expect((await get(port, '/missing')).status).toBe(404)
    // the client does not tidy these: the raw path reaches the server
    expect((await get(port, '/../../package.json')).status).toBe(404)
    expect((await get(port, '/priser/../../../../package.json')).status).toBe(404)
    expect((await get(port, '/%2e%2e/%2e%2e/package.json')).status).toBe(404)
    expect((await get(port, '/..%2f..%2fpackage.json')).status).toBe(404)
    expect((await get(port, '/%00')).status).toBe(404)
    await r.stop()
    await expect(get(port, '/')).rejects.toThrow()
  })

  const OLD = new Date('2026-01-01T00:00:00Z')
  const OLDER = new Date('2025-01-01T00:00:00Z')
  /** A repo with a page source and a build of it in `dir`, the build older than the source. */
  const oldBuild = (dir: string) => {
    const d = repo()
    mkdirSync(join(d, dir), { recursive: true })
    writeFileSync(join(d, dir, 'index.html'), '<h1>Acme</h1>')
    writeFileSync(join(d, 'index.html'), '<h1>Acme, new</h1>')
    utimesSync(join(d, dir, 'index.html'), OLD, OLD)
    return d
  }

  it('a dist/ older than the change is a problem, never a page to audit (D-285)', async () => {
    const d = oldBuild('dist')
    const c = configOf({ base: NOBODY })
    expect(await resolvePages(c, d, { changedPaths: ['index.html'] })).toEqual({
      stale: true,
      problem:
        'before-done: dist/ is older than your change (index.html): build, then finish again. This is not a pass.',
    })
    // dist/ newer than the change, or no change noted: the pages are served
    const none = await resolvePages(c, d, { changedPaths: [] })
    if ('problem' in none) throw new Error(none.problem)
    stops.push(none.stop)
    utimesSync(join(d, 'index.html'), OLDER, OLDER)
    // a broken symlink in dist/ does not crash the walk
    symlinkSync(join(d, 'nowhere'), join(d, 'dist', 'broken'))
    const newer = await resolvePages(c, d, { changedPaths: ['index.html'] })
    if ('problem' in newer) throw new Error(newer.problem)
    stops.push(newer.stop)
    expect(newer.note).toBeUndefined()
  })

  it('a start command that serves an old build is a problem, and the server is not started (D-285)', async () => {
    const SERVER = `require("fs").writeFileSync("started","1");require("http").createServer((q,r)=>r.end("ok")).listen(process.env.PORT,"127.0.0.1")`
    const d = oldBuild('dist/demo')
    const c = configOf({ start: `node -e '${SERVER}'`, built: 'dist/demo' })
    writeFileSync(join(d, 'more.css'), 'a{}')
    expect(await resolvePages(c, d, { changedPaths: ['index.html', 'more.css'] })).toEqual({
      stale: true,
      problem:
        'before-done: dist/demo/ is older than your change (index.html and 1 more): build, then finish again. This is not a pass.',
    })
    expect(existsSync(join(d, 'started'))).toBe(false)
    expect(await resolvePages(c, repo(), { changedPaths: ['index.html'] })).toEqual({
      stale: true,
      problem:
        'before-done: dist/demo/ does not exist: build, then finish again. This is not a pass.',
    })
    // built again: the server starts and the pages are audited
    const now = new Date(Date.now() + 5000)
    utimesSync(join(d, 'dist', 'demo', 'index.html'), now, now)
    const r = await resolvePages(c, d, { changedPaths: ['index.html', 'more.css'] })
    if ('problem' in r) throw new Error(r.problem)
    stops.push(r.stop)
    expect(r.note).toBeUndefined()
    // no "built" key: it runs, and says what it cannot see
    const { built: _, ...rest } = c
    const blind = await resolvePages(rest, d, { changedPaths: ['index.html'] })
    if ('problem' in blind) throw new Error(blind.problem)
    stops.push(blind.stop)
    expect(blind.note).toContain('names no "built" folder')
  })

  it('refuses a "built" outside the repo, or without a start command', () => {
    const read = (o: object) => {
      const d = repo()
      writeFileSync(join(d, '.forspring-ui-check.json'), JSON.stringify(o))
      const r = readCheckConfig(d)
      return 'problem' in r ? r.problem : r.config.built
    }
    expect(read({ start: 'x', built: 'dist/demo' })).toBe('dist/demo')
    expect(read({ start: 'x', built: '../dist' })).toContain(
      '"built" must be a folder inside the repo',
    )
    expect(read({ start: 'x', built: '/dist' })).toContain(
      '"built" must be a folder inside the repo',
    )
    expect(read({ built: 'dist' })).toContain('"built" goes with "start"')
  })

  it('with no start, no server and no dist/, says what to add', async () => {
    const r = await resolvePages(configOf({ base: NOBODY }), repo())
    expect(r).toEqual({
      problem: `before-done: no page to audit (no .forspring-ui-check.json, no server on ${NOBODY}, no dist/). Add the file or start the server, then finish again.`,
    })
  })

  it('refuses a ready page that answers 4xx/5xx unless allowStatus lists it', async () => {
    const SERVER = `require("http").createServer((q,r)=>{r.statusCode=503;r.end("down")}).listen(process.env.PORT,"127.0.0.1")`
    const started = await resolvePages(
      configOf({
        base: 'http://127.0.0.1:{port}',
        start: `node -e '${SERVER}'`,
        allowStatus: [503],
      }),
      repo(),
    )
    if ('problem' in started) throw new Error(started.problem)
    stops.push(started.stop)
    // the same server found by address, no start: now the status is refused
    const url = new URL(started.base)
    const refused = await resolvePages(configOf({ base: url.origin }), repo())
    expect(refused).toEqual({
      problem: expect.stringContaining(`${url.origin}/ answered 503`),
    })
    const allowed = await resolvePages(configOf({ base: url.origin, allowStatus: [503] }), repo())
    if ('problem' in allowed) throw new Error(allowed.problem)
    expect(allowed.base).toBe(url.origin)
    await allowed.stop() // a server found on base is not ours to stop: a no-op
  })

  it('a start command becomes ready on its own port, and stop() frees it', async () => {
    const SERVER = `require("http").createServer((q,r)=>r.end("ok "+q.url)).listen(process.env.PORT,"127.0.0.1")`
    const c = configOf({
      base: 'http://127.0.0.1:{port}',
      start: `node -e '${SERVER}'`,
      pages: ['/a'],
    })
    const r = await resolvePages(c, repo())
    if ('problem' in r) throw new Error(r.problem)
    stops.push(r.stop)
    const port = Number(new URL(r.base).port)
    expect(port).toBeGreaterThan(0)
    expect(r.urls).toEqual([`${r.base}/a`])
    expect((await get(port, '/a')).body).toBe('ok /a')
    await r.stop()
    await expect(get(port, '/a')).rejects.toThrow()
  })

  it('a start command with a base that has no {port} still runs on its own free port', async () => {
    const SERVER = `require("http").createServer((q,r)=>r.end("ok")).listen(process.env.PORT,"127.0.0.1")`
    const r = await resolvePages(configOf({ start: `node -e '${SERVER}'` }), repo())
    if ('problem' in r) throw new Error(r.problem)
    stops.push(r.stop)
    expect(new URL(r.base).port).not.toBe('4321')
    expect((await get(Number(new URL(r.base).port), '/')).status).toBe(200)
  })

  it('a start command that ends at once is a problem, not a 20 s wait', async () => {
    const r = await resolvePages(
      configOf({ base: 'http://127.0.0.1:{port}', start: 'node -e "process.exit(3)"' }),
      repo(),
    )
    expect(r).toEqual({ problem: expect.stringContaining('the start command ended (code 3)') })
  })

  it('a start command that never answers is a problem after the wait', async () => {
    const r = await resolvePages(
      configOf({ base: 'http://127.0.0.1:{port}', start: 'node -e "setTimeout(()=>{},60000)"' }),
      repo(),
      { startWaitMs: 600 },
    )
    expect(r).toEqual({ problem: expect.stringContaining('did not answer within') })
  })
})

describe('the schema and the reader', () => {
  it('list the same keys, and the schema refuses any other', async () => {
    const { default: schema } = await import('../schema/forspring-ui-check.schema.json', {
      with: { type: 'json' },
    })
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
    expect(schema.additionalProperties).toBe(false)
    const keys = Object.keys(schema.properties).filter((k) => k !== '$schema')
    expect([...keys].sort()).toEqual([...CHECK_KEYS].sort())
    expect(Object.keys(schema.properties.globs.properties).sort()).toEqual(['exclude', 'include'])
    expect(schema.properties.globs.additionalProperties).toBe(false)
  })

  it('is exported from package.json', async () => {
    const { default: pkg } = await import('../package.json', { with: { type: 'json' } })
    expect(pkg.exports['./schema/forspring-ui-check.schema.json']).toBe(
      './schema/forspring-ui-check.schema.json',
    )
  })
})
