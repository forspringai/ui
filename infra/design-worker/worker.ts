// The design book's Worker on design.forspring.ai: http -> https (301), and on its own host an https answer carries HSTS for a year,
// without includeSubDomains (the other forspring.ai hosts are not ours to pin). Same as the brand guide's (D-123).
export const HOST = 'design.forspring.ai'
export const HSTS = 'max-age=31536000'

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
      return Response.redirect(url.toString(), 301)
    }
    const res = await env.ASSETS.fetch(request)
    if (url.hostname !== HOST) return res
    const out = new Response(res.body, res)
    out.headers.set('Strict-Transport-Security', HSTS)
    return out
  },
}
