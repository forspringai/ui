// --crawl (D-87): the action guard is pinned to the owner-audit list, and a link is followed only when it is safe to GET.
import { describe, expect, test } from 'vitest'
import { parseArgs } from '../src/audit/args.ts'
import {
  ACTION_SEGMENT,
  CRAWL_CAP,
  CRAWL_PARALLEL,
  CRAWL_PARALLEL_MAX,
  crawlTargets,
} from '../src/audit/audit.ts'

describe('crawl', () => {
  test('ACTION_SEGMENT is the owner-audit list, to the letter', () => {
    expect(ACTION_SEGMENT.source).toBe(
      'sign-?out|logout|log-?ud|delete|slet|remove|fjern|approve|godkend|promote|reset|rewind|revoke|invite|accept|decline|export|download',
    )
    expect(ACTION_SEGMENT.flags).toBe('i')
  })

  test('the cap is 50', () => expect(CRAWL_CAP).toBe(50))

  const from = 'https://acme.example/o/acme/'
  test('same host only, each link once, no fragment, not the page itself', () => {
    expect(
      crawlTargets(
        [
          '/o/acme/runs',
          'https://acme.example/o/acme/runs#x',
          'https://other.example/o/acme/',
          'mailto:a@b.c',
          '/o/acme/',
          '/o/acme/boards',
        ],
        from,
      ),
    ).toEqual(['https://acme.example/o/acme/runs', 'https://acme.example/o/acme/boards'])
  })

  test('never a path whose last segment names an action, in any case', () => {
    expect(
      crawlTargets(
        [
          '/o/acme/Sign-Out',
          '/auth/logout',
          '/o/acme/items/delete',
          '/o/acme/slet',
          '/o/acme/export.csv',
          '/o/acme/download',
          '/o/acme/settings',
        ],
        from,
      ),
    ).toEqual(['https://acme.example/o/acme/settings'])
  })

  test('an action word earlier in the path does not hide a page; one in the last segment does', () => {
    expect(crawlTargets(['/o/acme/delete/confirm-list', '/o/acme/approve/x'], from)).toEqual([
      'https://acme.example/o/acme/delete/confirm-list',
      'https://acme.example/o/acme/approve/x',
    ])
    expect(crawlTargets(['/o/acme/runs/7/approve'], from)).toEqual([])
  })

  test('never a link with a query parameter named action', () => {
    expect(
      crawlTargets(
        ['/o/acme/runs?action=run', '/o/acme/runs?ACTION=run', '/o/acme/runs?page=2'],
        from,
      ),
    ).toEqual(['https://acme.example/o/acme/runs?page=2'])
  })

  test('--crawl takes a depth from 1 to 5', () => {
    expect(
      (parseArgs(['https://a.example/', '--crawl', '2'], []) as { opts: { crawl?: number } }).opts
        .crawl,
    ).toBe(2)
    expect('refusal' in parseArgs(['https://a.example/', '--crawl', '0'], [])).toBe(true)
    expect('refusal' in parseArgs(['https://a.example/', '--crawl', 'x'], [])).toBe(true)
  })

  test('--crawl-parallel takes 1 to 4 and needs --crawl', () => {
    const ok = parseArgs(['https://a.example/', '--crawl', '1', '--crawl-parallel', '3'], []) as {
      opts: { crawlParallel?: number }
    }
    expect(ok.opts.crawlParallel).toBe(3)
    expect(
      (
        parseArgs(['https://a.example/', '--crawl', '1'], []) as {
          opts: { crawlParallel?: number }
        }
      ).opts.crawlParallel,
    ).toBeUndefined()
    for (const bad of ['0', '5', 'x'])
      expect(
        'refusal' in parseArgs(['https://a.example/', '--crawl', '1', '--crawl-parallel', bad], []),
      ).toBe(true)
    expect('refusal' in parseArgs(['https://a.example/', '--crawl-parallel', '2'], [])).toBe(true)
  })

  test('the defaults: two at a time, at most four', () => {
    expect([CRAWL_PARALLEL, CRAWL_PARALLEL_MAX]).toEqual([2, 4])
  })
})
