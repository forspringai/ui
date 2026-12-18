// The design book's Worker (infra/design-worker): http goes to https on the same path; https on design.forspring.ai carries HSTS
// (a year, no includeSubDomains); another host gets the files untouched.
import { expect, test } from 'vitest'
import worker, { HSTS } from '../infra/design-worker/worker.ts'

const env = {
  ASSETS: {
    fetch: async (r: Request) =>
      new Response(`file ${new URL(r.url).pathname}`, { headers: { 'content-type': 'text/html' } }),
  },
}

test('http: 301 to the same path and query on https', async () => {
  const res = await worker.fetch(new Request('http://design.forspring.ai/03-farver.html?v=1'), env)
  expect(res.status).toBe(301)
  expect(res.headers.get('location')).toBe('https://design.forspring.ai/03-farver.html?v=1')
})

test('https on design.forspring.ai: the file and HSTS without includeSubDomains', async () => {
  const res = await worker.fetch(new Request('https://design.forspring.ai/'), env)
  expect(res.status).toBe(200)
  expect(res.headers.get('strict-transport-security')).toBe(HSTS)
  expect(HSTS).toBe('max-age=31536000')
})

test('another host: no HSTS', async () => {
  const res = await worker.fetch(new Request('https://forspring-design.example.workers.dev/'), env)
  expect(res.headers.get('strict-transport-security')).toBeNull()
})
