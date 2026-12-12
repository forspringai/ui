// The no-bundler React page the *-browser tests of React components share (react-dialog-browser, react-menu-browser): React's
// CommonJS files go into one script with a small require(), src/*.ts files are served with their types stripped by Node, and
// `react` is mapped to that React through an import map. The page is /__react/; a test adds its app with addScriptTag.

import { createReadStream, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'

const root = join(import.meta.dirname, '..', '..')
const nodeRequire = createRequire(import.meta.url)

/** React, react-dom and what they require, as one script with a require() of its own: window.__req(name). */
function reactBundle(): string {
  const mods = new Map<string, { code: string; deps: Record<string, string> }>()
  const visit = (file: string): string => {
    if (mods.has(file)) return file
    const code = readFileSync(file, 'utf8')
    const entry = { code, deps: {} as Record<string, string> }
    mods.set(file, entry)
    const req = createRequire(file)
    for (const m of code.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g))
      entry.deps[m[1]!] = visit(req.resolve(m[1]!))
    return file
  }
  const entries = {
    react: visit(nodeRequire.resolve('react')),
    'react-dom': visit(nodeRequire.resolve('react-dom')),
    'react-dom/client': visit(nodeRequire.resolve('react-dom/client')),
  }
  const defs = [...mods].map(
    ([file, { code, deps }]) =>
      `${JSON.stringify(file)}:[function(module,exports,require){${code}\n},${JSON.stringify(deps)}]`,
  )
  return `var process={env:{NODE_ENV:'production'}};(function(){
var defs={${defs.join(',')}},cache={},entries=${JSON.stringify(entries)};
function load(id){if(cache[id])return cache[id].exports;var d=defs[id],m=cache[id]={exports:{}};
d[0](m,m.exports,function(s){return load(d[1][s])});return m.exports}
window.__req=function(n){return load(entries[n])}})();`
}

const REACT_NAMES = [
  'Children',
  'cloneElement',
  'createContext',
  'createElement',
  'isValidElement',
  'useContext',
  'useEffect',
  'useId',
  'useLayoutEffect',
  'useRef',
  'useState',
  'version',
]

/** The importmap PAGE: the kit's two stylesheets from dist/, React as window.__req, an empty <main id="app">. */
const PAGE = (title: string, lang = 'da'): string =>
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="/dist/tokens.css"><link rel="stylesheet" href="/dist/components.css">
<script type="importmap">{"imports":{"react":"/__react/react.js"}}</script>
<script>${reactBundle()}</script></head><body><main id="app"></main></body></html>`

/** Serves the repo root (src/*.ts with types stripped), /__react/ (the page) and /__react/react.js; on a free port. */
export async function serveReactPage(
  title: string,
  lang = 'da',
): Promise<{ server: Server; base: string }> {
  const page = PAGE(title, lang)
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    if (path === '/__react/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      return void res.end(page)
    }
    if (path === '/__react/react.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' })
      return void res.end(
        `const R = window.__req("react");\nexport const { ${REACT_NAMES.join(', ')} } = R;`,
      )
    }
    let file = normalize(join(root, path))
    if (!file.startsWith(root)) return void res.writeHead(403).end()
    try {
      if (statSync(file).isDirectory()) file = join(file, 'index.html')
      statSync(file)
    } catch {
      return void res.writeHead(404).end()
    }
    if (path.startsWith('/src/') && file.endsWith('.ts')) {
      res.writeHead(200, { 'content-type': 'text/javascript' })
      return void res.end(stripTypeScriptTypes(readFileSync(file, 'utf8')))
    }
    const types: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css',
      '.js': 'text/javascript',
      '.woff2': 'font/woff2',
    }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
    createReadStream(file).pipe(res)
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  return { server, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }
}
