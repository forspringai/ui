// Runs one of the scripts that publish by hand (scripts/publish-*.sh) whole, on a small made-up package in a temporary folder. Every
// command that would reach a network or a browser is a stand-in, first in PATH:
//   wrangler  `deploy` writes down the files it was given and the redirects; `deployments status` says $LIVE_VERSION is live
//   curl      writes down what it was asked and says 200, but $DOWN_STATUS for the address $DOWN (000 with a failed exit: no such
//             host; with DOWN_AFTER only once the guide's host is out). Once that is out, it answers for brand.forspring.ai as
//             scripts/brand-worker.ts does, but $ODD_ANSWER for the path $ODD, the first $ODD_TIMES times it is asked
//   node      runs only the script that says where the old addresses lead
//   sleep     does not wait

import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { oldAddresses } from '../../scripts/brand-redirects.ts'
import { KEEP, target } from '../../scripts/brand-worker.ts'

const root = join(import.meta.dirname, '..', '..')
export const BOOK = 'https://design.forspring.ai/'
export const ZIP = `${BOOK}forspring-brand.zip`
export const LOGO = `${BOOK}brand/sitespring/logo.svg`
export const OLD_HOST = 'https://brand.forspring.ai'
export const LIVE = '0a1b2c3d-1111-4222-8333-444455556666'
const KEY = 'a-made-up-key'

const STAND_INS: Record<string, string> = {
  wrangler: `echo "$*" >> "$WRANGLER"
case "$1" in
  deploy) { sed -n 's/.*"name": "\\(.*\\)",.*/site \\1/p' wrangler.jsonc; find . -type f | sort; [ ! -f _redirects ] || sed 's/^/redirect /' _redirects; } >> "$DEPLOYS" ;;
  deployments) printf '%s' "$LIVE_VERSION" ;;
esac`,
  node: `case "$1" in -p) echo 0.0.0 ;; scripts/brand-redirects.ts) exec '${process.execPath}' "$@" ;; esac`,
  curl: `for url; do :; done
case "$url" in http://127.0.0.1:*) exit 0 ;; esac
echo "$url" >> "$ASKED"
out=no; grep -q '^site forspring-brand$' "$DEPLOYS" && out=yes
case "$url" in ${OLD_HOST}/*)
  path="\${url#${OLD_HOST}}"
  if [ $out = no ]; then printf '200 \\n\\n'; exit; fi
  if [ "$path" = "$ODD" ] && [ "$(grep -cxF "$url" "$ASKED")" -le "\${ODD_TIMES:-999}" ]; then printf '%b' "$ODD_ANSWER"; exit; fi
  grep -F "$path " "$REDIRECTS" | while read -r from to; do [ "$from" != "$path" ] || printf '301 %s\\n${KEEP}\\n' "$to"; done
  exit ;;
esac
if [ "$url" = "$DOWN" ] && { [ -z "$DOWN_AFTER" ] || [ $out = yes ]; }; then
  printf '%s' "$DOWN_STATUS"; [ "$DOWN_STATUS" != 000 ]; exit
fi
printf 200`,
  sleep: 'exit 0',
}
const PACKAGE = [
  'dist/tokens.css',
  'dist/book/index.html',
  'dist/book/01-figur.html',
  'dist/brand/forspring/logo.svg',
  'dist/demo/index.html',
  'dist/demo/brand/index.html',
  'dist/demo/brand/one-page.html',
  'fonts/archivo.woff2',
  'package.json',
]
const SCRIPTS = [
  'publish-demo.sh',
  'publish-brand-redirect.sh',
  'brand-worker.ts',
  'brand-redirects.ts',
  'brand-old-addresses.txt',
]

/** What `wrangler deployments status --json` prints when these versions share the traffic. */
export const deployment = (...versions: string[]): string =>
  JSON.stringify(
    {
      id: 'ffffffff-1111-4222-8333-444455556666',
      versions: versions.map((version_id) => ({ version_id, percentage: 100 / versions.length })),
    },
    null,
    2,
  )

export type Published = {
  status: number | null
  out: string
  err: string
  /** Every address curl was asked, in order. */
  asked: string[]
  /** Every wrangler call's arguments. */
  wrangler: string[]
  /** The files and redirects each deploy got, by the site's name. */
  sites: Record<string, { files: string[]; redirects: string[] }>
}

export function publish(
  script: 'publish-demo.sh' | 'publish-brand-redirect.sh',
  env: Record<string, string> = {},
  args: string[] = [],
): Published {
  const dir = mkdtempSync(join(tmpdir(), 'publish-'))
  const bin = join(dir, 'bin')
  mkdirSync(bin)
  mkdirSync(join(dir, 'scripts'))
  for (const [command, body] of Object.entries(STAND_INS))
    writeFileSync(join(bin, command), `#!/bin/sh\n${body}\n`, { mode: 0o755 })
  for (const file of PACKAGE) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), file === 'package.json' ? '{"type":"module"}' : 'x')
  }
  for (const file of SCRIPTS) copyFileSync(join(root, 'scripts', file), join(dir, 'scripts', file))
  const logs = { DEPLOYS: 'deploys.txt', ASKED: 'asked.txt', WRANGLER: 'wrangler.txt' }
  for (const file of Object.values(logs)) writeFileSync(join(dir, file), '')
  const redirects = join(dir, 'redirects.txt')
  writeFileSync(
    redirects,
    oldAddresses()
      .map((path) => `${path} ${target(path)}\n`)
      .join(''),
  )
  const run = spawnSync('bash', [join(dir, 'scripts', script), ...args], {
    encoding: 'utf8',
    // Not the caller's environment: no real key, and no other way to a real wrangler.
    env: {
      PATH: `${bin}:/usr/bin:/bin`,
      TMPDIR: tmpdir(),
      UI_DEMO_DEPLOY_TOKEN: KEY,
      LIVE_VERSION: deployment(LIVE),
      REDIRECTS: redirects,
      ...Object.fromEntries(Object.entries(logs).map(([k, file]) => [k, join(dir, file)])),
      ...env,
    },
  })
  const lines = (file: string) => readFileSync(join(dir, file), 'utf8').split('\n').filter(Boolean)
  const sites: Published['sites'] = {}
  for (const line of lines(logs.DEPLOYS)) {
    const site = Object.values(sites).at(-1)
    if (line.startsWith('site ')) sites[line.slice(5)] = { files: [], redirects: [] }
    else if (line.startsWith('redirect ')) site!.redirects.push(line.slice(9))
    else site!.files.push(line)
  }
  const wrangler = lines(logs.WRANGLER)
  if (`${run.stdout}${run.stderr}${wrangler.join('')}`.includes(KEY))
    throw new Error(`${script} printed the key, or gave it as an argument`)
  return {
    status: run.status,
    out: run.stdout,
    err: run.stderr,
    asked: lines(logs.ASKED),
    wrangler,
    sites,
  }
}
