// The Worker on brand.forspring.ai: http goes to https on the same path, https there carries HSTS (a year, no includeSubDomains,
// D-123), and every address leads to the design book (D-290). That each of them leads to something the book really has is in
// test/design-worker-site.test.ts, which builds the book's site.
import { expect, test } from 'vitest'
import { oldAddresses } from '../scripts/brand-redirects.ts'
import worker, { HSTS, KEEP } from '../scripts/brand-worker.ts'

const get = (url: string) => worker.fetch(new Request(url))

test.each(['/brand/forspring/mark.svg?v=1', '/', '/one-page'])(
  'http %s: 301 to the same path and query on https',
  async (path) => {
    const res = await get(`http://brand.forspring.ai${path}`)
    expect(res.status).toBe(301)
    expect(res.headers.get('location')).toBe(`https://brand.forspring.ai${path}`)
  },
)

test.each([
  // the guide's pages, its PDF and what never was there: the front page
  ...[
    '/',
    '/?from=mail',
    '/index',
    '/index.html',
    '/one-page',
    '/one-page.html',
    '/forspring-brand.pdf',
    '/fonts/',
    '/fonts/andet.txt',
    '/andet.css',
    '/brand',
    '/brand/',
    '/brand/forspring/',
    '/brand//design.example/x',
    '/noget/andet',
  ].map((path) => [path, 'https://design.forspring.ai/']),
  // the files: the same path, so an old address of a logo gives the new file and a stylesheet stays one
  ...[
    '/tokens.css',
    '/fonts.css',
    '/components.css',
    '/fonts/archivo.woff2',
    '/fonts/roboto-medium.woff2',
  ].map((path) => [path, `https://design.forspring.ai${path}`]),
  ['/forspring-brand.zip', 'https://design.forspring.ai/forspring-brand.zip'],
  ['/brand/forspring/logo.svg', 'https://design.forspring.ai/brand/forspring/logo.svg'],
  [
    '/brand/sitespring/logo-1200x300.png?v=2',
    'https://design.forspring.ai/brand/sitespring/logo-1200x300.png',
  ],
])('https %s: 301 to %s, with HSTS without includeSubDomains', async (path, to) => {
  const res = await get(`https://brand.forspring.ai${path}`)
  expect(res.status).toBe(301)
  expect(res.headers.get('location')).toBe(to)
  expect(res.headers.get('strict-transport-security')).toBe(HSTS)
  expect(HSTS).toBe('max-age=31536000')
})

test('another host (a workers.dev or preview name): the same answer, no HSTS', async () => {
  const res = await get('https://forspring-brand.example.workers.dev/')
  expect(res.headers.get('location')).toBe('https://design.forspring.ai/')
  expect(res.headers.get('strict-transport-security')).toBeNull()
})

// Without a lifetime a browser may keep a 301 for good, also when the book must be taken away.
test('every redirect may be kept for a day and no longer: each old address, http and another host', async () => {
  expect(KEEP).toBe('public, max-age=86400')
  const urls = [
    ...oldAddresses().map((path) => `https://brand.forspring.ai${path}`),
    'http://brand.forspring.ai/',
    'https://forspring-brand.example.workers.dev/',
  ]
  for (const url of urls) {
    const res = await get(url)
    expect(res.status, url).toBe(301)
    expect(res.headers.get('cache-control'), url).toBe(KEEP)
  }
})

test('the list of old addresses is the one asked of the live host: 77 paths, each once', () => {
  expect(oldAddresses()).toHaveLength(77)
  expect(new Set(oldAddresses()).size).toBe(77)
})
