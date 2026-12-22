// The design book's Worker on design.forspring.ai: http -> https (301), and on its own host an https answer carries HSTS for a year,
// without includeSubDomains (the other forspring.ai hosts are not ours to pin). Same as the brand guide's (D-123).
const HOST = 'design.forspring.ai'
export const HSTS = 'max-age=31536000'

/**
 * The off switch (D-289), for when the address must be taken back and nobody can detach it: true, merged to main, and every
 * request on every host is a 404 that no cache keeps; no page and no file is served (run_worker_first in wrangler.jsonc).
 */
export const OFF = false

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } }

/** The answer to a request. Its own function, so a test asks for both states; the runtime's third argument to fetch() is its context. */
export async function answer(request: Request, env: Env, off: boolean): Promise<Response> {
  const url = new URL(request.url)
  if (url.protocol === 'http:') {
    url.protocol = 'https:'
    return Response.redirect(url.toString(), 301)
  }
  if (off)
    return new Response('Designbogen kan ikke læses lige nu.\n', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    })
  const res = await env.ASSETS.fetch(request)
  if (url.hostname !== HOST) return res
  const out = new Response(res.body, res)
  out.headers.set('Strict-Transport-Security', HSTS)
  return out
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => answer(request, env, OFF),
}
