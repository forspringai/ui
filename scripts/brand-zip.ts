// node scripts/brand-zip.ts <out.zip>: the brand files in one zip, for the design book's page 01 (D-289). infra/design-worker/build.sh
// makes it beside the pages from the commit it builds, so the logos in it are the ones the book shows. Every product's brand
// files, the fonts with their licences, the tokens as CSS (css/) and JSON, under forspring-brand/. Written with node:zlib alone (the
// builder has no zip and no python), in name order and with one fixed date, so the same files give the same bytes.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'

export const BRAND_ZIP = 'forspring-brand.zip'
const FOLDER = 'forspring-brand'
/** 1 January 1980, 00:00: the first date a zip can hold. */
const [DATE, TIME] = [(1 << 5) | 1, 0]

const files = (root: string, dir: string, keep: RegExp): string[] =>
  readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && keep.test(f.name))
    .map((f) => join(f.parentPath, f.name).slice(root.length + 1))

/** What is in the zip: each name in it (without the folder) and the file of the repo it is. */
export function brandZipFiles(root: string): Record<string, string> {
  const out: Record<string, string> = {
    // One folder down, as in the package: fonts.css asks for ../fonts/.
    'css/tokens.css': 'dist/tokens.css',
    'css/fonts.css': 'dist/fonts.css',
  }
  for (const f of files(root, 'dist/brand', /./)) out[f.replace(/^dist\//, '')] = f
  for (const f of files(root, 'fonts', /\.woff2$|^OFL-.+\.txt$/)) out[f] = f
  for (const f of files(root, 'tokens', /\.json$/)) out[f] = f
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)))
}

/** The zip's bytes. */
export function brandZip(root: string): Buffer {
  const parts: Buffer[] = []
  const list: Buffer[] = []
  let at = 0
  const entries = Object.entries(brandZipFiles(root))
  for (const [name, file] of entries) {
    const data = readFileSync(join(root, file))
    const packed = deflateRawSync(data, { level: 9 })
    const path = Buffer.from(`${FOLDER}/${name}`, 'ascii')
    // What the local header and the list at the end both say: version 2.0, no flags, deflated, the date, the sum, the sizes.
    const about = Buffer.alloc(26)
    about.writeUInt16LE(20, 0)
    about.writeUInt16LE(8, 4)
    about.writeUInt16LE(TIME, 6)
    about.writeUInt16LE(DATE, 8)
    about.writeUInt32LE(crc32(data), 10)
    about.writeUInt32LE(packed.length, 14)
    about.writeUInt32LE(data.length, 18)
    about.writeUInt16LE(path.length, 22)
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), about, path, packed)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(at, 10)
    list.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), about, tail, path)
    at += 30 + path.length + packed.length
  }
  const index = Buffer.concat(list)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(at, 16)
  return Buffer.concat([...parts, index, end])
}

if (import.meta.main) {
  const out = process.argv[2]
  if (!out) throw new Error('usage: node scripts/brand-zip.ts <out.zip>')
  const zip = brandZip(join(import.meta.dirname, '..'))
  writeFileSync(out, zip)
  console.log(`${out}: ${zip.length} bytes`)
}
