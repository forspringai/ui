// forspring-ui-before-done (D-190): note, settings, --help and the shell of run. The bin is run as a child process, as
// test/audit.test.ts 'the bin' runs ui-audit. No browser.
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const root = join(import.meta.dirname, '..')
const bin = join(root, 'dist/check/before-done.js')
const usage = readFileSync(join(root, 'docs', 'usage.md'), 'utf8')

type Result = { code: number; stdout: string; stderr: string }
const run = (args: string[], stdin = '', env: Record<string, string> = {}) =>
  new Promise<Result>((resolve) => {
    const child = execFile(
      process.execPath,
      [bin, ...args],
      { env: { ...process.env, ...env } },
      (e, stdout, stderr) =>
        resolve({ code: e ? ((e as { code?: number }).code ?? 1) : 0, stdout, stderr }),
    )
    child.stdin?.end(stdin)
  })

let repo: string
const hookFor = (file: string) =>
  JSON.stringify({ cwd: repo, tool_name: 'Edit', tool_input: { file_path: join(repo, file) } })
const pending = () => {
  const p = join(repo, '.forspring-ui-check.pending')
  return existsSync(p) ? readFileSync(p, 'utf8') : ''
}

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'before-done-'))
  execFileSync('git', ['init', '-q', repo])
})
afterAll(() => rmSync(repo, { recursive: true, force: true }))

describe('note', () => {
  test('a .css file is noted, with the PostToolUse context on stdout, under 500 ms', async () => {
    const t = Date.now()
    const r = await run(['note'], hookFor('src/app.css'))
    expect(Date.now() - t).toBeLessThan(500)
    expect(r.code).toBe(0)
    expect(JSON.parse(r.stdout)).toEqual({
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: 'before-done: src/app.css noted; the design check runs when you finish',
      },
    })
    expect(pending()).toBe('src/app.css\n')
  })

  test('a second note of the same file adds no duplicate', async () => {
    await run(['note'], hookFor('src/app.css'))
    expect(pending()).toBe('src/app.css\n')
  })

  test.each([
    'README.md',
    'docs/page.css',
    'test/app.css',
    'src/app.test.ts',
    'node_modules/x/a.css',
  ])('%s is not a UI file: exit 0, nothing printed, nothing noted', async (file) => {
    mkdirSync(join(repo, file, '..'), { recursive: true })
    const r = await run(['note'], hookFor(file))
    expect(r).toMatchObject({ code: 0, stdout: '' })
    expect(pending()).toBe('src/app.css\n')
  })

  test('bad stdin never blocks', async () => {
    expect((await run(['note'], 'not json')).code).toBe(0)
    expect((await run(['note'], '')).code).toBe(0)
  })
})

describe('settings and --help', () => {
  test('settings prints the block docs/usage.md shows', async () => {
    const r = await run(['settings'])
    expect(r.code).toBe(0)
    const blocks = [...usage.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1] ?? '')
    const doc = blocks.find((b) => b.includes('forspring-ui-before-done'))
    expect(doc, 'docs/usage.md has no settings block').toBeDefined()
    expect(JSON.parse(r.stdout)).toEqual(JSON.parse(doc ?? ''))
    expect(r.stdout).toBe(`${JSON.stringify(JSON.parse(r.stdout), null, 2)}\n`)
  })

  test('--help names the subcommands', async () => {
    const r = await run(['--help'])
    expect(r.code).toBe(0)
    for (const w of ['note', 'run', 'settings']) expect(r.stdout).toContain(w)
  })
})

describe('run (the shell)', () => {
  const short = hostname().toLowerCase().split('.')[0] ?? ''
  const stdin = () => JSON.stringify({ cwd: repo })

  test('on a refused host: exit 2 with the D-190 message', async () => {
    const r = await run(['run'], stdin(), { UI_CHECK_REFUSE_HOSTS: `other, ${short}` })
    expect(r.code).toBe(2)
    expect(r.stderr).toContain('before-done: not on ralph; run this agent on a worker box')
  })

  test('nothing pending: exit 0, silent', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'before-done-empty-'))
    execFileSync('git', ['init', '-q', empty])
    const r = await run(['run'], JSON.stringify({ cwd: empty }), { UI_CHECK_REFUSE_HOSTS: 'none' })
    rmSync(empty, { recursive: true, force: true })
    expect(r).toEqual({ code: 0, stdout: '', stderr: '' })
  })

  test('a forced throw exits 2, never 0 or 1', async () => {
    const r = await run(['run'], stdin(), { BEFORE_DONE_TEST_THROW: '1' })
    expect(r.code).toBe(2)
    expect(r.stderr).toContain('This is not a pass')
  })
})
