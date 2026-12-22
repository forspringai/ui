// node scripts/brand-redirects.ts: every address brand.forspring.ai had, and where scripts/brand-worker.ts sends it now, one
// "path target" per line (D-290). scripts/publish-brand-redirect.sh asks each target for a 200 before the host goes out, and the host itself after.
// scripts/brand-old-addresses.txt is the list, asked of the live host on 22 Dec 2026; it does not change.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { target } from './brand-worker.ts'

export const oldAddresses = (): string[] =>
  readFileSync(join(import.meta.dirname, 'brand-old-addresses.txt'), 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('/'))

if (import.meta.main) for (const path of oldAddresses()) console.log(`${path} ${target(path)}`)
