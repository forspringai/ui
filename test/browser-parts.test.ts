// The browser tests run in parallel parts (D-287). A file that stands in no part would never run, and nothing would say so;
// a file that `pnpm test:ci` does not leave out runs on a builder with no browser. This test reads the list, the scripts and
// the workflow, and says which file is wrong. No browser.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { browserTestFiles, partProblems, readParts } from '../scripts/browser-tests.ts'

const root = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts
const excluded = [...scripts['test:ci']!.matchAll(/--exclude (\S+)/g)].map((m) => m[1]!)

describe('test/browser-parts.json', () => {
  test('every browser test file is in one part, and only one', () => {
    expect(partProblems(readParts(), browserTestFiles())).toEqual([])
  })

  test('it finds the files by name and by what they start', () => {
    const files = browserTestFiles()
    expect(files).toContain('test/micro-browser.test.ts') // imports chromium, has the name
    expect(files).toContain('test/book-audit-browser.test.ts') // starts it in a process of its own: the name says so
    expect(files).toContain('test/visual.test.ts') // no such name: it imports chromium
    expect(files).not.toContain('test/build-no-browser.test.ts') // proves that a build starts none
    expect(files).not.toContain('test/audit-policy.test.ts') // imports the audit, starts nothing
  })

  test('a file in no part, in two parts, unknown, and an empty part are each reported', () => {
    const files = ['test/a-browser.test.ts', 'test/b-browser.test.ts']
    expect(partProblems({ 1: [files[0]!], 2: [files[1]!] }, files)).toEqual([])
    expect(partProblems({ 1: [files[0]!] }, files)).toEqual([
      'test/b-browser.test.ts is in no part',
    ])
    expect(partProblems({ 1: files, 2: [files[1]!] }, files)).toEqual([
      'test/b-browser.test.ts is in more than one part: 1, 2',
    ])
    expect(partProblems({ 1: [files[0]!, files[0]!, files[1]!] }, files)).toEqual([
      'test/a-browser.test.ts is in more than one part: 1, 1',
    ])
    expect(partProblems({ 1: [...files, 'test/gone.test.ts'], 2: [] }, files)).toEqual([
      'part 2 is empty',
      'part 1 names test/gone.test.ts, which is not a browser test file',
    ])
    expect(partProblems({}, [])).toEqual(['there is no part'])
  })
})

test('test:ci leaves out every browser test file, and nothing else', () => {
  expect([...excluded].sort()).toEqual(browserTestFiles())
})

test('test:browser takes its files from the list', () => {
  expect(scripts['test:browser']).toBe('node scripts/browser-tests.ts')
})

// The required check is the job `browser`. It must be red when a part is red, cancelled, skipped or missing.
describe('the workflow', () => {
  const jobs = Object.fromEntries(
    read('.github/workflows/browser.yml')
      .split(/^jobs:$/m)[1]!
      .split(/^ {2}(?=[\w-]+:$)/m)
      .slice(1)
      .map((j) => [j.slice(0, j.indexOf(':')), j]),
  )

  test('its parts come from the list', () => {
    expect(Object.keys(jobs)).toEqual([
      'browser-parts',
      'browser-part',
      'browser',
      'update-baselines',
    ])
    expect(jobs['browser-parts']).toContain('node scripts/browser-tests.ts --list')
    expect(jobs['browser-part']).toContain(
      'part: ${{ fromJSON(needs.browser-parts.outputs.parts) }}',
    )
    expect(jobs['browser-part']).toContain('pnpm test:browser --part "$PART"')
  })

  test('the job browser runs always, needs the parts, and passes on success alone', () => {
    expect(jobs.browser).toContain('needs: [browser-parts, browser-part]')
    expect(jobs.browser).toContain('if: ${{ always() && !inputs.update_baselines }}')
    expect(jobs.browser).toContain('LIST: ${{ needs.browser-parts.result }}')
    expect(jobs.browser).toContain('PARTS: ${{ needs.browser-part.result }}')
    expect(jobs.browser).toContain('[ "$LIST" = success ] && [ "$PARTS" = success ]')
  })

  test('no step or job may fail and still be green', () => {
    expect(Object.values(jobs).join('')).not.toContain('continue-on-error')
  })
})
