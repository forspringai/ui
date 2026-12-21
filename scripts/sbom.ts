// sbom (D-266): a CycloneDX 1.5 software bill of materials of every package pnpm-lock.yaml resolves.
//
//   node scripts/sbom.ts      writes dist/sbom.cdx.json (not committed: .gitignore) and prints
//                             "sbom: dist/sbom.cdx.json, M components"
//
// Chosen over @cyclonedx/cyclonedx-npm: that tool reads node_modules through `npm ls`, which pnpm's layout does not
// satisfy without flags, and it adds a dependency to a package that ships none. This reads the lock the build
// installs from (`pnpm install --frozen-lockfile`), offline, so the SBOM is what was installed and cannot fail on
// a registry. Each component carries its purl and the lock's integrity hash.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export type Component = { name: string; version: string; integrity?: string }

/** The `packages:` section of a pnpm v9 lockfile: one entry per `name@version` key. */
export function lockComponents(lock: string): Component[] {
  const start = lock.indexOf('\npackages:\n')
  if (start < 0) throw new Error('pnpm-lock.yaml has no packages: section')
  const rest = lock.slice(start + '\npackages:\n'.length)
  const end = rest.search(/^\S/m)
  const section = end < 0 ? rest : rest.slice(0, end)
  const out: Component[] = []
  let current: Component | undefined
  for (const l of section.split('\n')) {
    const key = /^ {2}'?((?:@[^/@]+\/)?[^@'\s]+)@([^':\s]+)'?:\s*$/.exec(l)
    if (key) {
      current = { name: key[1]!, version: key[2]! }
      out.push(current)
      continue
    }
    const integrity = /^ {4}resolution: \{.*integrity: (\S+?)[,}]/.exec(l)
    if (integrity && current) current.integrity = integrity[1]
  }
  return out
}

const purl = (c: Component): string =>
  `pkg:npm/${c.name.startsWith('@') ? `%40${c.name.slice(1)}` : c.name}@${c.version}`

export function buildSbom(components: Component[], rootName: string, rootVersion: string) {
  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    version: 1,
    metadata: { component: { type: 'library', name: rootName, version: rootVersion } },
    components: components.map((c) => {
      const hash = c.integrity ? /^sha(512|384|256|1)-(.+)$/.exec(c.integrity) : null
      return {
        type: 'library',
        'bom-ref': purl(c),
        name: c.name,
        version: c.version,
        purl: purl(c),
        ...(hash
          ? {
              hashes: [
                {
                  alg: hash[1] === '1' ? 'SHA-1' : `SHA-${hash[1]}`,
                  content: Buffer.from(hash[2]!, 'base64').toString('hex'),
                },
              ],
            }
          : {}),
      }
    }),
  }
}

function main(): void {
  const root = join(import.meta.dirname, '..')
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    name: string
    version: string
  }
  const components = lockComponents(readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8'))
  if (components.length === 0)
    throw new Error('sbom: the lock names no package; refusing to write an empty SBOM')
  mkdirSync(join(root, 'dist'), { recursive: true })
  writeFileSync(
    join(root, 'dist/sbom.cdx.json'),
    `${JSON.stringify(buildSbom(components, pkg.name, pkg.version), null, 2)}\n`,
  )
  console.log(`sbom: dist/sbom.cdx.json, ${components.length} components`)
}

if (process.argv[1] === import.meta.filename) main()
