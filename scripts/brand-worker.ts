// The Worker on brand.forspring.ai, where the old brand guide was (D-123). The design book replaced the guide, and this host holds no
// file of its own any more, so it can never show an old one: every address leads to the book for good (D-290). A plain http request
// is first sent to the same path on https (301), and an https answer on brand.forspring.ai carries HSTS for a year. Not
// includeSubDomains: the other forspring.ai hosts are not ours to pin, which is also why this is not the zone's "Always Use HTTPS"
// switch.
const HOST = 'brand.forspring.ai'
export const HSTS = 'max-age=31536000'
export const BOOK = 'https://design.forspring.ai'

/**
 * Where a path of the old host is now: a product's brand file and the zip at the same path on the book's host, so an old address of a
 * logo gives the new file; anything else, the guide's pages and its PDF too, the book's front page.
 */
export const target = (path: string): string =>
  /^\/brand\/[^/]+\/[^/]+$/.test(path) || path === '/forspring-brand.zip' ? BOOK + path : `${BOOK}/`

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
      return Response.redirect(url.toString(), 301)
    }
    const headers = new Headers({ location: target(url.pathname) })
    if (url.hostname === HOST) headers.set('Strict-Transport-Security', HSTS)
    return new Response(null, { status: 301, headers })
  },
}
