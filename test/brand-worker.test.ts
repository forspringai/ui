// The Worker on brand.forspring.ai: http goes to https on the same path, https there carries HSTS (a year, no includeSubDomains,
// D-123), the old guide's pages lead to the design book and every other path is the file it was (D-290).
import { expect, test } from 'vitest'
import worker, { BOOK, HSTS } from '../scripts/brand-worker.ts'

const env = {
  ASSETS: {
    fetch: async (r: Request) =>
      new Response(`file ${new URL(r.url).pathname}`, {
        headers: { 'content-type': 'text/html', 'x-frame-options': 'DENY' },
      }),
  },
}
const get = (url: string) => worker.fetch(new Request(url), env)

test.each(['/brand/forspring/mark.svg?v=1', '/', '/one-page'])(
  'http %s: 301 to the same path and query on https',
  async (path) => {
    const res = await get(`http://brand.forspring.ai${path}`)
    expect(res.status).toBe(301)
    expect(res.headers.get('location')).toBe(`https://brand.forspring.ai${path}`)
  },
)

test.each([
  '/',
  '/?from=mail',
  '/index',
  '/index.html',
  '/one-page',
  '/one-page.html',
  '/one-page/',
])('https %s, a page of the old guide: 301 to the design book, with HSTS', async (path) => {
  const res = await get(`https://brand.forspring.ai${path}`)
  expect(res.status).toBe(301)
  expect(res.headers.get('location')).toBe(BOOK)
  expect(BOOK).toBe('https://design.forspring.ai/')
  expect(res.headers.get('strict-transport-security')).toBe(HSTS)
})

test.each([
  '/forspring-brand.zip',
  '/forspring-brand.pdf',
  '/brand/forspring/logo.svg',
  '/brand/sitespring/logo-1200x300.png',
  '/fonts/archivo.woff2',
  '/tokens.css',
  '/fonts.css',
  '/components.css',
  '/brand/index.html',
  '/one-page.pdf',
  '/index-2',
])(
  'https %s, anything else: the file, its headers, and HSTS without includeSubDomains',
  async (path) => {
    const res = await get(`https://brand.forspring.ai${path}`)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe(`file ${path}`)
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(res.headers.get('strict-transport-security')).toBe(HSTS)
    expect(HSTS).toBe('max-age=31536000')
  },
)

test('another host (a workers.dev or preview name): the same answers, no HSTS', async () => {
  const page = await get('https://forspring-brand.example.workers.dev/')
  expect(page.headers.get('location')).toBe(BOOK)
  expect(page.headers.get('strict-transport-security')).toBeNull()
  const file = await get('https://forspring-brand.example.workers.dev/tokens.css')
  expect(file.status).toBe(200)
  expect(file.headers.get('strict-transport-security')).toBeNull()
})
