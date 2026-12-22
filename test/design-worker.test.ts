// The design book's Worker (infra/design-worker): http goes to https on the same path; https on design.forspring.ai carries HSTS
// (a year, no includeSubDomains); another host gets the files untouched; the off switch (D-289) answers 404 to everything. Both
// states are asked for here, so the tests hold with OFF either way and the change that takes the book down is one line.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import worker, { answer, HSTS, OFF } from '../infra/design-worker/worker.ts'

let served = 0
const env = {
  ASSETS: {
    fetch: async (r: Request) => {
      served++
      return new Response(`file ${new URL(r.url).pathname}`, {
        headers: { 'content-type': 'text/html' },
      })
    },
  },
}

test.each([false, true])('http: 301 to the same path and query on https (off: %s)', async (off) => {
  const res = await answer(new Request('http://design.forspring.ai/03-farver.html?v=1'), env, off)
  expect(res.status).toBe(301)
  expect(res.headers.get('location')).toBe('https://design.forspring.ai/03-farver.html?v=1')
})

test('https on design.forspring.ai: the file and HSTS without includeSubDomains', async () => {
  const res = await answer(new Request('https://design.forspring.ai/'), env, false)
  expect(res.status).toBe(200)
  expect(await res.text()).toBe('file /')
  expect(res.headers.get('strict-transport-security')).toBe(HSTS)
  expect(HSTS).toBe('max-age=31536000')
})

test('another host: no HSTS', async () => {
  const res = await answer(new Request('https://forspring-design.example.workers.dev/'), env, false)
  expect(res.status).toBe(200)
  expect(res.headers.get('strict-transport-security')).toBeNull()
})

test.each([
  'https://design.forspring.ai/',
  'https://design.forspring.ai/03-farver',
  'https://design.forspring.ai/a/b/c?x=1',
  'https://design.forspring.ai/tokens.css',
  'https://design.forspring.ai/build.json',
  'https://forspring-design.example.workers.dev/',
])('off: %s is a 404 no cache keeps, and no file is read', async (url) => {
  served = 0
  const res = await answer(new Request(url), env, true)
  expect(res.status).toBe(404)
  expect(await res.text()).toBe('Designbogen kan ikke læses lige nu.\n')
  expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8')
  expect(res.headers.get('cache-control')).toBe('no-store')
  expect(served).toBe(0)
})

test('the Worker answers as its switch says, and it runs before every file', async () => {
  const res = await worker.fetch(new Request('https://design.forspring.ai/'), env)
  expect(res.status).toBe(OFF ? 404 : 200)
  const config = join(import.meta.dirname, '../infra/design-worker/wrangler.jsonc')
  expect(readFileSync(config, 'utf8')).toContain('"run_worker_first": true')
})

// The deploy attaches every address in this list (D-291), so it is held whole: one address, and no route that would catch another host.
test('the config attaches design.forspring.ai and nothing else', () => {
  const config = readFileSync(
    join(import.meta.dirname, '../infra/design-worker/wrangler.jsonc'),
    'utf8',
  )
  const { name, routes, route, env, workers_dev, preview_urls } = JSON.parse(
    config.replace(/^\s*\/\/.*$/gm, ''),
  )
  expect({ name, routes, route, env, workers_dev, preview_urls }).toEqual({
    name: 'forspring-design',
    routes: [{ pattern: 'design.forspring.ai', custom_domain: true }],
    route: undefined,
    env: undefined,
    workers_dev: false,
    preview_urls: false,
  })
})
