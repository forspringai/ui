// scripts/publish-demo.sh puts dist/ on a public host, by hand (D-62). What it may not publish: the design book, which has its own
// address (D-288), anything of the old brand guide, which the book replaced, and a redirect to something the book does not answer
// (D-290). The guide's host is touched only when it is asked for, and then by scripts/publish-brand-redirect.sh
// (test/publish-brand-redirect.test.ts). The script runs whole here, with stand-ins (test/helpers/publish.ts).

import { describe, expect, test } from 'vitest'
import { BOOK, LOGO, publish, ZIP } from './helpers/publish.ts'

describe('the demo', () => {
  const { status, out, err, sites } = publish('publish-demo.sh')
  const demo = sites['ui-demo']!

  test('goes out alone, without the design book and without anything of the old guide', () => {
    expect(status, err).toBe(0)
    expect(Object.keys(sites)).toEqual(['ui-demo'])
    expect(demo.files).toContain('./dist/demo/index.html')
    expect(demo.files.filter((f) => /\/book\/|\/demo\/brand\/|\.zip$|\.pdf$/.test(f))).toEqual([])
    expect(out).toContain('design book: left out')
    expect(out).toContain('brand guide: left out')
  })

  test('sends /brand, and every address the guide had there, to the book, and the zip to the zip', () => {
    for (const path of [
      '/brand',
      '/brand/',
      '/dist/demo/brand',
      '/dist/demo/brand/',
      '/dist/demo/brand/index',
      '/dist/demo/brand/index.html',
      '/dist/demo/brand/one-page',
      '/dist/demo/brand/one-page.html',
      '/dist/demo/brand/forspring-brand.pdf',
    ])
      expect(demo.redirects).toContain(`${path} ${BOOK} 302`)
    expect(demo.redirects).toContain(`/dist/demo/brand/forspring-brand.zip ${ZIP} 302`)
    expect(demo.redirects).toContain('/theme-preview /dist/demo/theme-preview 302')
  })

  test('keeps the stylesheets and fonts the guide used here, with no redirect on them', () => {
    expect(demo.files).toContain('./dist/tokens.css')
    expect(demo.files).toContain('./fonts/archivo.woff2')
    expect(demo.redirects.filter((r) => /^\S+\.(?:css|woff2) /.test(r))).toEqual([])
    // a 302, which no browser keeps for good
    expect(demo.redirects.filter((r) => !r.endsWith(' 302'))).toEqual([])
  })
})

test.each([
  ['book', BOOK],
  ['zip', ZIP],
])(
  'while the %s does not answer, the demo goes out without a redirect to the book, and says so',
  (_, url) => {
    const { status, out, err, sites } = publish('publish-demo.sh', {
      DOWN: url,
      DOWN_STATUS: '404',
    })
    expect(status, err).toBe(0)
    const { redirects } = sites['ui-demo']!
    expect(redirects.filter((r) => /brand|design\.forspring/.test(r))).toEqual([])
    expect(redirects).toContain('/theme-preview /dist/demo/theme-preview 302')
    expect(out).toContain(`/brand: no redirect, ${url} answered 404, not 200`)
  },
)

test("PUBLISH_BRAND_GUIDE=1 publishes the guide's host after the demo, with the script of its own", () => {
  const { status, out, err, sites } = publish('publish-demo.sh', { PUBLISH_BRAND_GUIDE: '1' })
  expect(status, err).toBe(0)
  expect(Object.keys(sites)).toEqual(['ui-demo', 'forspring-brand'])
  expect(sites['forspring-brand']!.files).toEqual(['./worker.ts', './wrangler.jsonc'])
  expect(out).not.toContain('brand guide: left out')
  expect(out).toContain('published: every old address of https://brand.forspring.ai')
})

test.each([
  ['a target does not answer', { DOWN: LOGO, DOWN_STATUS: '404' }, `leads to ${LOGO}`],
  ['there is no way back', { LIVE_VERSION: '' }, 'could not be read'],
])("the guide's host is refused before the demo goes out when %s", (_, env, why) => {
  const { status, err, sites } = publish('publish-demo.sh', { PUBLISH_BRAND_GUIDE: '1', ...env })
  expect(status).toBe(1)
  expect(err).toContain(why)
  expect(sites).toEqual({})
})
