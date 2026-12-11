// The paths a forspring-ui-check run reads, shared by both checks (D-85): a path that does not exist, or one that
// scans nothing, must never be a pass (a product CI with a mistyped path would be green for ever), and an absolute path
// must work as a relative one does.
import { existsSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'

export type Collected = { files: string[]; missing: string[] }

/** The files under `roots` (resolved against `cwd`, absolute paths as they are): a named file is always read, a directory is
 *  walked by `walk`; roots that do not exist are returned in `missing`. */
export function collect(
  roots: string[],
  cwd: string,
  walk: (dir: string) => Iterable<string>,
): Collected {
  const files = new Set<string>()
  const missing: string[] = []
  for (const r of roots) {
    const abs = resolve(cwd, r)
    if (!existsSync(abs)) missing.push(r)
    else if (statSync(abs).isFile()) files.add(abs)
    else for (const f of walk(abs)) files.add(f)
  }
  return { files: [...files], missing }
}

/** How a finding names a file: relative to `cwd` (with /) when it is inside it, else absolute. */
export function display(cwd: string, abs: string): string {
  const rel = relative(cwd, abs)
  return rel === '' || rel.startsWith('..') || isAbsolute(rel) ? abs : rel.split(sep).join('/')
}

/** The usage errors of a run, if any: a root that does not exist, or no file scanned. Null when the run is a real one. */
export function pathProblem(
  roots: string[],
  r: { scanned: number; missing: string[] },
): string | null {
  if (r.missing.length > 0) return `no such path: ${r.missing.join(', ')}`
  if (r.scanned === 0) return `no files scanned under ${roots.join(', ')}`
  return null
}
