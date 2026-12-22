// The Worker on brand.forspring.ai, where the old brand guide was (D-123). The design book replaced the guide, and this host holds no
// file of its own any more, so it can never show an old one: every address leads to the book for good (D-290). A plain http request
// is first sent to the same path on https (301), and an https answer on brand.forspring.ai carries HSTS for a year. Not
// includeSubDomains: the other forspring.ai hosts are not ours to pin, which is also why this is not the zone's "Always Use HTTPS"
// switch.
const HOST = 'brand.forspring.ai'
export const HSTS = 'max-age=31536000'
export const BOOK = 'https://design.forspring.ai'

/**
 * How long a browser may keep a redirect, a day: one without a lifetime may be kept for good, also after the book must be taken away.
 */
export const KEEP = 'public, max-age=86400'

/** The files the old host had: a product's brand files, the zip, the stylesheets and the fonts. */
const FILE =
  /^\/(?:brand\/[^/]+\/[^/]+|fonts\/[^/]+\.woff2|(?:tokens|fonts|components)\.css|forspring-brand\.zip)$/

/**
 * Where a path of the old host is now: a file at the same path on the book's host, so an old address of a logo gives the new file and
 * a page that links a stylesheet gets a stylesheet; anything else, the guide's pages and its PDF, the book's front page.
 */
export const target = (path: string): string => (FILE.test(path) ? BOOK + path : `${BOOK}/`)

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const headers = new Headers({ 'cache-control': KEEP })
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
      headers.set('location', url.toString())
    } else {
      headers.set('location', target(url.pathname))
      if (url.hostname === HOST) headers.set('Strict-Transport-Security', HSTS)
    }
    return new Response(null, { status: 301, headers })
  },
}
