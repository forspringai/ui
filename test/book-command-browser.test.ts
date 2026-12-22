// The check as page 12 of the design book tells a reader to run it: the real program (dist/audit/cli.js) with the card's own flags, on
// the three pages the book gives to copy, served as the book says (the kit under /kit/). It prints the card's words, light and dark
// at both widths, and ends with 0. Needs Chromium; the words without it: test/book-command.test.ts.

import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize, sep } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { AUDIT_CLEAN, AUDIT_FLAGS } from '../scripts/book.ts'

const root = join(import.meta.dirname, '..')
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}
let server: Server
let base: string

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    const kit = /^\/kit\/((?:dist|fonts)\/.+)$/.exec(path)
    const page = /^\/(book-[a-z]+\.html)$/.exec(path)
    const file = normalize(join(root, kit ? kit[1]! : `test/fixtures/${page?.[1] ?? 'none'}`))
    try {
      if (!file.startsWith(root + sep)) throw new Error('outside')
      const body = readFileSync(file)
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(async () => {
  await new Promise((ok) => server.close(ok))
})

const run = (args: string[]) =>
  new Promise<{ code: number; out: string }>((done) => {
    execFile(
      process.execPath,
      [join(root, 'dist/audit/cli.js'), ...args],
      { cwd: root, encoding: 'utf8' },
      (e, out, err) => done({ code: e ? Number(e.code ?? 1) : 0, out: `${out}${err}` }),
    )
  })

test.each([
  ['book-skeleton', []],
  ['book-marketing', ['--marketing']],
  ['book-slides', ['--marketing']],
])(
  "%s: the command prints the card's words",
  async (page, more) => {
    const url = `${base}/${page}.html`
    const { code, out } = await run([...more, ...AUDIT_FLAGS, url])
    const lines = out.trimEnd().split('\n')
    expect(lines.slice(-2), out).toEqual(AUDIT_CLEAN)
    expect(lines.slice(0, -2).sort()).toEqual(
      ['1440px dark', '1440px light', '390px dark', '390px light'].map((w) => `${url}  ${w}  ok`),
    )
    expect(code).toBe(0)
  },
  120_000,
)
