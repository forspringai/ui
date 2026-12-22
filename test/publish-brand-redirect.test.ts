// scripts/publish-brand-redirect.sh puts the redirect of the old brand guide on its host and touches nothing else (D-290). It says no
// before the deploy when an address would lead to nothing, or when there would be no way back; after it, it asks the host itself. It
// runs whole here, with stand-ins (test/helpers/publish.ts).

import { expect, test } from 'vitest'
import { oldAddresses } from '../scripts/brand-redirects.ts'
import { target } from '../scripts/brand-worker.ts'
import { BOOK, deployment, LIVE, LOGO, OLD_HOST, publish, ZIP } from './helpers/publish.ts'

const run = (env?: Record<string, string>, args?: string[]) =>
  publish('publish-brand-redirect.sh', env, args)
const targets = oldAddresses().map(target)
const hosted = oldAddresses().map((path) => OLD_HOST + path)
const DEPLOY = /^deploy --message /

test('one deploy, the Worker forspring-brand with no file; every target asked before, every old address and its target after', () => {
  const { status, out, err, asked, sites, wrangler } = run()
  expect(status, err).toBe(0)
  expect(Object.keys(sites)).toEqual(['forspring-brand'])
  expect(sites['forspring-brand']!.files).toEqual(['./worker.ts', './wrangler.jsonc'])
  expect(wrangler).toHaveLength(2)
  expect(wrangler[0]).toBe('deployments status --name forspring-brand --json')
  expect(wrangler[1]).toMatch(DEPLOY)
  expect(asked.slice(0, 77).sort()).toEqual([...targets].sort())
  expect(asked.slice(77).sort()).toEqual([...hosted, ...targets].sort())
  expect(out).toContain('published: every old address of https://brand.forspring.ai')
})

test('it prints the version that is live, and the command that brings it back, before the deploy', () => {
  const { out } = run()
  expect(out).toContain(`live now is version ${LIVE}`)
  expect(out).toMatch(
    new RegExp(
      `the way back: doppler run .* wrangler rollback ${LIVE} --name forspring-brand --yes `,
    ),
  )
  expect(out.indexOf('the way back')).toBeLessThan(out.indexOf('published:'))
})

test('--check asks the same and deploys nothing; another word is a usage error', () => {
  const { status, out, err, asked, sites, wrangler } = run({}, ['--check'])
  expect(status, err).toBe(0)
  expect(sites).toEqual({})
  expect(wrangler).toEqual(['deployments status --name forspring-brand --json'])
  expect(asked).toHaveLength(77)
  expect(out).toContain('checked, nothing is published')
  expect(run({}, ['--chek']).status).toBe(64)
})

// 301 is no 200 either: what the redirect leads to must be the thing itself.
test.each([
  [BOOK, '404'],
  [BOOK, '000'],
  [BOOK, '301'],
  [ZIP, '404'],
  [LOGO, '500'],
])('refused, and nothing is deployed, while %s answers %s', (DOWN, DOWN_STATUS) => {
  const { status, err, sites, wrangler } = run({ DOWN, DOWN_STATUS })
  expect(status).toBe(1)
  expect(err).toContain(`leads to ${DOWN}, which answered ${DOWN_STATUS}, not 200`)
  expect(err).toContain('nothing is published')
  expect(sites).toEqual({})
  expect(wrangler).toEqual([])
})

test.each([
  ['nothing', ''],
  ['an error', 'Authentication error [code: 10000]'],
  ['an id that is none', deployment('latest')],
  ['two versions that share the traffic', deployment(LIVE, LIVE.replace('0a', '0b'))],
])('no way back, no deploy: wrangler says %s', (_, LIVE_VERSION) => {
  const { status, err, sites, wrangler } = run({ LIVE_VERSION })
  expect(status).toBe(1)
  expect(err).toContain('could not be read')
  expect(sites).toEqual({})
  expect(wrangler).toHaveLength(1)
})

const ODD = '/brand/sitespring/logo.svg'
const right = `301 ${LOGO}\\npublic, max-age=86400\\n`

test.each([
  ['the old page', '200 \\n\\n', 'answered 200, not 301'],
  ['nothing', '000 \\n\\n', 'answered 000, not 301'],
  ['a 302', right.replace('301', '302'), 'answered 302, not 301'],
  ['a wrong place', right.replace(LOGO, BOOK), `leads to ${BOOK}, not to ${LOGO}`],
  ['no lifetime', `301 ${LOGO}\\n\\n`, 'has cache-control "", without max-age=86400'],
  [
    'a longer lifetime',
    right.replace('86400', '864000'),
    'has cache-control "public, max-age=864000", without max-age=86400',
  ],
])(
  'after the deploy, one address that answers with %s ends it red, by name, with the way back',
  (_, ODD_ANSWER, why) => {
    const { status, out, err, sites } = run({ ODD, ODD_ANSWER, BRAND_REDIRECT_PATIENCE: '0' })
    expect(status).toBe(1)
    expect(Object.keys(sites)).toEqual(['forspring-brand'])
    expect(err).toContain(`brand redirect: ${ODD} ${why}`)
    expect(err.match(/^brand redirect: \//gm)).toHaveLength(1)
    expect(err).toContain(`wrangler rollback ${LIVE} --name forspring-brand`)
    expect(out).not.toContain('published:')
  },
)

test('a target that stops answering while the host goes out is named too', () => {
  const { status, err } = run({
    DOWN: LOGO,
    DOWN_STATUS: '404',
    DOWN_AFTER: '1',
    BRAND_REDIRECT_PATIENCE: '0',
  })
  expect(status).toBe(1)
  expect(err).toContain(`${ODD} leads to ${LOGO}, which answered 404, not 200`)
})

// A new version needs some time to reach every server: only the address that differed is asked again.
test('an address that still has the old answer at first is asked again, and then it is right', () => {
  const { status, out, err, asked } = run({ ODD, ODD_ANSWER: '200 \\n\\n', ODD_TIMES: '2' })
  expect(status, err).toBe(0)
  expect(out).toContain('published:')
  expect(asked.filter((url) => url === OLD_HOST + ODD)).toHaveLength(3)
  expect(asked.filter((url) => url === `${OLD_HOST}/tokens.css`)).toHaveLength(1)
})
