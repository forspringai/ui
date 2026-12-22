// What the audit's browser tests share (test/audit-*-browser.test.ts): a server for the built demo and the fixtures, an
// API on a port of its own, and one Chromium. The pages come from this server; the browser resolves no other host, and the
// audit answers every off-origin request itself, so nothing here reaches the internet. Something on the dev host probes new
// localhost ports (hub learnings), so nothing here counts the server's requests. Every test file has its own servers and
// its own browser: `base`, `api` and `browser` have a value from the file's first test on.

import { randomUUID } from 'node:crypto'
import { createReadStream, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { type Browser, chromium } from 'playwright'
import { afterAll, beforeAll } from 'vitest'
import { type PortalStep, portalPage } from '../../demo/portal.ts'
import * as tokens from '../../dist/tokens.js'
import { DEFAULT_THEMES, DEFAULT_WIDTHS, withoutAnchorPositioning } from '../../src/audit/audit.ts'
import type { AuditOptions, AuditResult } from '../../src/audit/types.ts'
import { consentHeaders, orgList } from '../../src/html.ts'

export const root = join(import.meta.dirname, '..', '..')
export const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
// Every product the demo can show (?product=), each audited with its own accent (--product).
export const PRODUCTS = tokens.products as readonly string[]

/** /slow/<n>: pages that answer after 400 ms, counting how many are being answered at once (the crawl's concurrency). */
export const slow = { now: 0, max: 0 }
let server: Server
export let base: string
// The single-page app's API, on a port of its own (D-16).
let apiServer: Server
export let api: string
export let browser: Browser

// A session only this run knows: /private/... answers 401 without it, so a pass proves the audit
// sent it on the page and every subresource.
export const SESSION = `audit_session=${randomUUID()}; theme=x`

/** Starts the two servers and Chromium before the file's tests, and stops them after. Call it once at the top of the file. */
export function serveAuditPages(): void {
  beforeAll(async () => {
    server = createServer((req, res) => {
      let path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
      let status = 200
      if (path.startsWith('/private/')) {
        if (req.headers.cookie !== SESSION) return void res.writeHead(401).end()
        path = path.slice('/private'.length)
      } else if (path.startsWith('/redirect/')) {
        return void res.writeHead(302, { location: path.slice('/redirect'.length) }).end()
      } else if (path.startsWith('/cdn-img/')) {
        // an image CDN (D-180): one picture, whose type follows ?fm= and not the path's extension
        const fm = new URL(req.url ?? '/', 'http://x').searchParams.get('fm')
        res.writeHead(200, { 'content-type': fm === 'webp' ? 'image/webp' : 'image/jpeg' })
        return void res.end(
          Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64'),
        )
      } else if (path === '/hop') {
        // An IP literal on a port nothing listens on: needs no resolving, so only the audit's own
        // record of the hop can catch it.
        return void res.writeHead(302, { location: 'http://127.0.0.1:1/hop.png' }).end()
      } else if (path === '/hop-page') {
        res.writeHead(200, { 'content-type': TYPES['.html'] })
        return void res.end(
          `<!doctype html><html lang="en"><head><title>hop</title></head><body><main><img alt="" src="/hop"></main></body></html>`,
        )
      } else if (path.startsWith('/no-anchor/')) {
        // The same files, with the stylesheet as a browser without anchor positioning applies it (D-41).
        path = path.slice('/no-anchor'.length)
        if (path.endsWith('.css')) {
          const file = normalize(join(root, path))
          if (!file.startsWith(root)) return void res.writeHead(403).end()
          res.writeHead(200, { 'content-type': TYPES['.css'] })
          return void res.end(withoutAnchorPositioning(readFileSync(file, 'utf8')))
        }
      } else if (path.startsWith('/consent/')) {
        // D-77: a consent page whose rows post somewhere, answered three ways; and the demo's sample, whose
        // rows post to "#".
        const kind = path.slice('/consent/'.length)
        const rows = String(
          orgList({
            lang: 'en',
            action: kind === 'sample' ? '#' : '/approve',
            fields: { csrf: 't' },
            orgs: [{ name: 'Acme', role: 'admin', value: 'v1' }],
          }),
        )
        const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Consent</title></head><body><main><h1>Allow</h1>${rows}</main></body></html>`
        const own = {
          'content-type': TYPES['.html']!,
          'content-security-policy': "default-src 'self'; frame-ancestors 'self'",
        }
        res.writeHead(
          200,
          kind === 'safe'
            ? consentHeaders(own)
            : kind === 'framed'
              ? { ...own, 'cache-control': 'no-store' }
              : own,
        )
        return void res.end(page)
      } else if (path.startsWith('/portal/')) {
        // D-293: a page of demo/portal.ts with the names of the query (?names=<JSON>), so long ones can be measured.
        const [page, lang] = path.slice('/portal/'.length).split('.')
        const names = JSON.parse(new URL(req.url ?? '/', 'http://x').searchParams.get('names')!)
        res.writeHead(200, { 'content-type': TYPES['.html']! })
        return void res.end(
          portalPage(page as PortalStep, lang === 'en' ? 'en' : 'da', { css: '/dist/', names }),
        )
      } else if (path.startsWith('/slow/')) {
        slow.now++
        slow.max = Math.max(slow.max, slow.now)
        const n = Number(path.slice('/slow/'.length))
        const links =
          n === 0
            ? [1, 2, 3, 4, 5, 6].map((i) => `<a href="/slow/${i}">Page ${i}</a>`).join(' ')
            : ''
        return void setTimeout(() => {
          slow.now--
          res.writeHead(200, { 'content-type': TYPES['.html']! })
          res.end(
            `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Slow ${n}</title></head><body><main><h1>Acme ${n}</h1>${links}</main></body></html>`,
          )
        }, 400)
      } else if (path.startsWith('/status/403/')) {
        // The document only: a stylesheet answered 403 would not apply.
        if (path.endsWith('/')) status = 403
        path = path.slice('/status/403'.length)
      }
      let file = normalize(join(root, path))
      if (!file.startsWith(root)) return void res.writeHead(403).end()
      try {
        if (statSync(file).isDirectory()) file = join(file, 'index.html')
        statSync(file)
      } catch {
        return void res.writeHead(404).end()
      }
      // D-177: the page-head fixtures carry absolute og addresses, so they name this server (and the API server) by a placeholder.
      if (/\/page-head-[a-z0-9]+\.html$/.test(file)) {
        res.writeHead(status, { 'content-type': TYPES['.html'] })
        return void res.end(
          readFileSync(file, 'utf8').replaceAll('__ORIGIN__', base).replaceAll('__API__', api),
        )
      }
      res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
      createReadStream(file).pipe(res)
    })
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    // Answers /api/me after 600 ms, like an API a page waits on, and only with the session.
    apiServer = createServer((req, res) => {
      const cors = {
        'access-control-allow-origin': base,
        'access-control-allow-credentials': 'true',
      }
      // D-177: an og:image on another origin, as a CDN serves it.
      if (new URL(req.url ?? '/', 'http://x').pathname === '/og.png')
        return void res
          .writeHead(200, { 'content-type': 'image/png' })
          .end(readFileSync(join(root, 'test/fixtures/og-2400x1260.png')))
      if (new URL(req.url ?? '/', 'http://x').pathname !== '/api/me')
        return void res.writeHead(404, cors).end()
      setTimeout(() => {
        if (req.headers.cookie !== SESSION) return void res.writeHead(401, cors).end()
        res
          .writeHead(200, { ...cors, 'content-type': 'application/json' })
          .end(JSON.stringify({ name: 'DataSpring' }))
      }, 600)
    })
    await new Promise<void>((ok) => apiServer.listen(0, '127.0.0.1', ok))
    api = `http://127.0.0.1:${(apiServer.address() as AddressInfo).port}`
    // Every other host fails to resolve, so a request the audit failed to intercept would fail loudly
    // instead of fetching from the internet.
    browser = await chromium.launch({
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    })
  }, 60_000)

  afterAll(async () => {
    await browser?.close()
    await new Promise((ok) => server?.close(ok))
    await new Promise((ok) => apiServer?.close(ok))
  })
}

export const options = (urls: string[], o: Partial<AuditOptions> = {}): AuditOptions => ({
  urls,
  budgetJs: 0,
  allowSpacing: [],
  widths: DEFAULT_WIDTHS,
  themes: DEFAULT_THEMES,
  ...o,
})
export const all = (r: AuditResult) =>
  r.pages.flatMap((p) => p.findings.map((f) => ({ ...f, width: p.width, theme: p.theme })))
