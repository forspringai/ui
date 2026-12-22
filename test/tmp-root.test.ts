// What a test run makes in the temporary folder goes with the run (test/helpers/tmp-root.ts): the workers get its folder, and
// ending the run removes the folder with what a test forgot in it.

import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { expect, test } from 'vitest'
import setup from './helpers/tmp-root.ts'

test("this run's temporary folder is its own", () => {
  expect(basename(tmpdir())).toMatch(/^ui-test-run-/)
})

test('ending a run removes the folder and what is in it, and gives TMPDIR back', () => {
  const before = process.env.TMPDIR
  const end = setup()
  const forgotten = mkdtempSync(join(tmpdir(), 'forgotten-'))
  expect(forgotten.startsWith(process.env.TMPDIR!)).toBe(true)
  end()
  expect(existsSync(forgotten)).toBe(false)
  expect(process.env.TMPDIR).toBe(before)
})
