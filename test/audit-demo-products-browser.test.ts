// The design audit over the built demo as each product, with that product's accent.
// The pages come from the server in test/helpers/audit-pages.ts; nothing here reaches the internet.

import { describe, expect, test } from 'vitest'
import { audit } from '../src/audit/audit.ts'
import { all, base, browser, options, PRODUCTS, serveAuditPages } from './helpers/audit-pages.ts'

serveAuditPages()

describe('the demo page', () => {
  test.each(PRODUCTS)(
    "passes as %s, both widths and themes, with only that product's accent",
    async (product) => {
      const r = await audit(
        options([`${base}/dist/demo/?product=${product}`], { product }),
        browser,
      )
      expect(r.pages).toHaveLength(4)
      expect(all(r).filter((f) => f.severity !== 'review')).toEqual([])
      expect(r.ok).toBe(true)
    },
    120_000,
  )
})
