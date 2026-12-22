// Runs the browser tests, all of them or one part (D-287). test/browser-parts.json is the one place that says which file is
// in which part; .github/workflows/browser.yml makes one job per part from it.
//
//   pnpm test:browser                     every part, one run
//   pnpm test:browser --part 2            one part
//   node scripts/browser-tests.ts --list  checks the list, then prints the parts as JSON (the workflow's matrix)
//
// Any other argument goes to vitest. A list that misses a browser test file, or has one twice, is an error (exit 1) and
// no test runs: a file in no part would never run and nothing would say so.

import { spawnSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

export type Parts = Record<string, string[]>

const root = join(import.meta.dirname, '..')

/** The parts of test/browser-parts.json. */
export function readParts(): Parts {
  return JSON.parse(readFileSync(join(root, 'test/browser-parts.json'), 'utf8')) as Parts
}

/** Does this file, or a file of ours it imports a value from, import a browser from Playwright? A type import starts nothing. */
function importsBrowser(file: string, seen = new Set<string>()): boolean {
  if (seen.has(file)) return false
  seen.add(file)
  const code = readFileSync(file, 'utf8')
  for (const m of code.matchAll(/^import\s+(?!type\b)[^'"]*?from\s+['"]([^'"]+)['"]/gm)) {
    const from = m[1]!
    if (from === 'playwright' && /\b(chromium|firefox|webkit)\b/.test(m[0])) return true
    // Only the tests' own helpers: src/audit loads Playwright on demand, and most of its tests need no browser.
    const helper = relative(root, join(dirname(file), from))
    if (from.startsWith('.') && helper.startsWith('test/helpers/'))
      if (importsBrowser(join(root, helper), seen)) return true
  }
  return false
}

/**
 * Every test file that needs a browser: its name ends in -browser.test.ts (not -no-browser.test.ts), or it starts one itself (or through test/helpers/).
 * A file that starts a browser some other way, in a process of its own, must have the name; without it `pnpm test:ci` runs
 * it on a builder with no browser, and it is red there.
 */
export function browserTestFiles(): string[] {
  return globSync('test/**/*.test.ts', { cwd: root })
    .filter((f) => !f.startsWith('test/fixtures/'))
    .filter((f) => /(?<!-no)-browser\.test\.ts$/.test(f) || importsBrowser(join(root, f)))
    .sort()
}

/** What is wrong with the list: a file in no part, in two, or not a browser test file; an empty part. Empty when all is well. */
export function partProblems(parts: Parts, files: string[]): string[] {
  const problems: string[] = []
  const names = Object.keys(parts)
  if (names.length === 0) problems.push('there is no part')
  for (const name of names) if (parts[name]!.length === 0) problems.push(`part ${name} is empty`)
  const listed = names.flatMap((name) => parts[name]!.map((file) => ({ name, file })))
  for (const file of files) {
    const at = listed.filter((l) => l.file === file).map((l) => l.name)
    if (at.length === 0) problems.push(`${file} is in no part`)
    if (at.length > 1) problems.push(`${file} is in more than one part: ${at.join(', ')}`)
  }
  for (const l of listed)
    if (!files.includes(l.file))
      problems.push(`part ${l.name} names ${l.file}, which is not a browser test file`)
  return problems
}

function main(args: string[]): number {
  const parts = readParts()
  const problems = partProblems(parts, browserTestFiles())
  if (problems.length > 0) {
    console.error(`test/browser-parts.json:\n${problems.map((p) => `  ${p}`).join('\n')}`)
    return 1
  }
  if (args[0] === '--list') {
    console.log(JSON.stringify(Object.keys(parts)))
    return 0
  }
  let files = Object.values(parts).flat()
  let rest = args
  if (args[0] === '--part') {
    const part = parts[args[1] ?? '']
    if (!part) {
      console.error(`--part: one of ${Object.keys(parts).join(', ')}, not "${args[1] ?? ''}"`)
      return 1
    }
    files = part
    rest = args.slice(2)
  }
  const r = spawnSync('pnpm', ['exec', 'vitest', 'run', ...files, ...rest], {
    cwd: root,
    stdio: 'inherit',
  })
  // Killed by a signal, or not started at all: status is null, and that is never a pass.
  return r.status ?? 1
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2))
