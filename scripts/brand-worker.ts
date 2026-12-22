// The Worker on brand.forspring.ai, where the old brand guide was (D-123). The design book replaced the guide, so the addresses of
// the guide's own pages lead there for good (D-290); every file beside them (the zip, the PDF, the logos, the fonts, the CSS) is
// served as before. A plain http request is first sent to the same path on https (301), and an https answer on brand.forspring.ai
// carries HSTS for a year. Not includeSubDomains: the other forspring.ai hosts are not ours to pin, which is also why this is
// not the zone's "Always Use HTTPS" switch.
export const HOST = 'brand.forspring.ai'
export const HSTS = 'max-age=31536000'
export const BOOK = 'https://design.forspring.ai/'

/** The guide's pages: / and /one-page, as the assets server knew them (with and without .html, and with a slash after). */
const GUIDE_PAGE = /^\/(?:(?:index|one-page)(?:\.html)?\/?)?$/

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
      return Response.redirect(url.toString(), 301)
    }
    const res = GUIDE_PAGE.test(url.pathname)
      ? new Response(null, { status: 301, headers: { location: BOOK } })
      : await env.ASSETS.fetch(request)
    if (url.hostname !== HOST) return res
    const out = new Response(res.body, res)
    out.headers.set('Strict-Transport-Security', HSTS)
    return out
  },
}
