// D-123: the brand guide's Worker: http goes to https on the same path, and https on brand.forspring.ai carries HSTS (a year,
// no includeSubDomains); another host gets the files untouched.
import { expect, test } from 'vitest'
import worker, { HSTS } from '../scripts/brand-worker.ts'

const env = {
  ASSETS: {
    fetch: async (r: Request) =>
      new Response(`file ${new URL(r.url).pathname}`, {
        headers: { 'content-type': 'text/html', 'x-frame-options': 'DENY' },
      }),
  },
}

test('http: 301 to the same path and query on https', async () => {
  const res = await worker.fetch(
    new Request('http://brand.forspring.ai/brand/forspring/mark.svg?v=1'),
    env,
  )
  expect(res.status).toBe(301)
  expect(res.headers.get('location')).toBe(
    'https://brand.forspring.ai/brand/forspring/mark.svg?v=1',
  )
})

test('https on brand.forspring.ai: the file, its headers, and HSTS without includeSubDomains', async () => {
  const res = await worker.fetch(new Request('https://brand.forspring.ai/'), env)
  expect(res.status).toBe(200)
  expect(await res.text()).toBe('file /')
  expect(res.headers.get('x-frame-options')).toBe('DENY')
  expect(res.headers.get('strict-transport-security')).toBe(HSTS)
  expect(HSTS).toBe('max-age=31536000')
})

test('another host (a workers.dev or preview name): no HSTS', async () => {
  const res = await worker.fetch(new Request('https://forspring-brand.example.workers.dev/'), env)
  expect(res.headers.get('strict-transport-security')).toBeNull()
})
