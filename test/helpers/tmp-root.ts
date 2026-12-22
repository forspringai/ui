// One folder in the system's temporary folder for everything a test run makes there, removed when the run ends (vitest.config.ts,
// globalSetup). os.tmpdir() reads TMPDIR, and the workers and the programs they start inherit it, so a test that makes a folder and
// forgets it leaves nothing: a machine that runs the suite often had hundreds of them.

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export default function setup(): () => void {
  const before = process.env.TMPDIR
  const root = mkdtempSync(join(tmpdir(), 'ui-test-run-'))
  process.env.TMPDIR = root
  return () => {
    if (before === undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = before
    rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  }
}
