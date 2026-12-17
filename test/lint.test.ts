// forspring-ui-lint (D-251): the classifier, the CSS reader, and the bin over the fixture consoles in test/fixtures/lint/.
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { classifySelector } from '../src/lint/classify.ts'
import { parseCss } from '../src/lint/css.ts'
import { lint, readConfig } from '../src/lint/lint.ts'
import { main } from '../src/lint/main.ts'

const fixtures = join(import.meta.dirname, 'fixtures', 'lint')
const bin = join(import.meta.dirname, '..', 'dist', 'lint', 'cli.js')
const TODAY = '2026-12-17'

const run = (name: string, args: string[] = [], today = TODAY, dir = join(fixtures, name)) => {
  const out: string[] = []
  const err: string[] = []
  const code = main(
    args,
    dir,
    today,
    (s) => out.push(s),
    (s) => err.push(s),
  )
  return { code, out: out.join('\n'), err: err.join('\n') }
}
const report = (name: string, today = TODAY) => {
  const dir = join(fixtures, name)
  return lint(dir, readConfig(join(dir, 'forspring-ui-lint.json')), today)
}

describe('classifier', () => {
  test.each([
    ['table td', 'table'],
    ['.data-table', 'table'],
    ['div[role=grid]', 'table'],
    ['.tag', 'tag'],
    ['.card .badge:hover', 'tag'],
    ['span[data-variant=ok]', 'tag'],
    ['.btn-primary', 'button'],
    ['a.button', 'button'],
    ['input[type="submit"]', 'button'],
    ['[role=button]', 'button'],
    ['header h1', 'header'],
    ['.page-header-actions', 'header'],
    ['.page-title', 'header'],
    ['input[type=text]', 'form'],
    ['.field > label', 'form'],
    ['.form-row', 'form'],
    ['.error-summary', 'form'],
  ])('%s is %s', (sel, cat) => expect(classifySelector(sel)).toBe(cat))

  test.each(['.card', 'h1', '.layout > p', ':root', 'main h1', '.card:not(.tag)'])(
    '%s is nothing',
    (sel) => expect(classifySelector(sel)).toBeNull(),
  )
})

describe('css reader', () => {
  test('lines, selector lists, nesting, comments and skipped at-rules', () => {
    const rules = parseCss(
      `/* .tag { color: red } */\n.a,\n.b { color: red; --x: 1 }\n@keyframes k { from { color: red } }\n@media (x) { .c { margin: 0; padding: 0 } }\n.d { & .e { gap: 1px } }\n`,
    )
    expect(rules.map((r) => [r.selector, r.line, r.declarations])).toEqual([
      ['.a', 2, 1],
      ['.b', 3, 1],
      ['.c', 5, 2],
      ['.d', 6, 0],
      ['.d .e', 6, 1],
    ])
  })
  test('a url with ; and } inside is one value', () => {
    expect(
      parseCss('.a { background: url("data:image/svg+xml;utf8,<svg>}</svg>"); color: red }')[0]
        ?.declarations,
    ).toBe(2)
  })
})

describe('fixture consoles', () => {
  test('clean: exit 0, no hits, counts its css lines', () => {
    const r = run('clean')
    expect(r.code).toBe(0)
    expect(r.out).toContain('local-css-lines: 3')
    expect(report('clean').hits).toEqual([])
  })

  test('red: each category is reported, exit 1', () => {
    const r = run('red')
    expect(r.code).toBe(1)
    expect(r.out).toContain('src/app.css:1  tag  .tag  (2 declarations)')
    expect(r.out).toContain('src/app.css:2  table  table td  (1 declarations)')
    expect(r.out).toContain('src/app.css:4  button  .btn-primary  (2 declarations)')
    expect(r.out).toContain('src/app.css:5  header  header h1  (1 declarations)')
    expect(r.out).toContain('src/app.css:6  form  input[type=text]  (1 declarations)')
    expect(r.out).not.toContain('.layout')
    expect(report('red').summary).toEqual({
      table: { hits: 1, waived: 0, unwaived: 1 },
      tag: { hits: 1, waived: 0, unwaived: 1 },
      button: { hits: 1, waived: 0, unwaived: 1 },
      header: { hits: 1, waived: 0, unwaived: 1 },
      form: { hits: 1, waived: 0, unwaived: 1 },
    })
  })

  test('waived: the same console is green and the table counts the waivers', () => {
    const r = run('waived')
    expect(r.code).toBe(0)
    expect(r.out).not.toContain('(')
    expect(r.out).toMatch(/tag +1 +1 +0/)
  })

  test('an expired waiver fails, and its hit is unwaived again', () => {
    const r = run('expired')
    expect(r.code).toBe(1)
    expect(r.out).toContain('waiver t1 EXPIRED on 2026-12-01')
    expect(r.out).toContain('tag  .tag')
  })

  test('the same waivers are fine the day before they expire', () => {
    expect(run('expired', [], '2026-12-01').code).toBe(0)
  })

  test('a stale waiver fails and says so', () => {
    const r = run('stale')
    expect(r.code).toBe(1)
    expect(r.out).toContain('waiver old is STALE')
  })

  test('custom-property-only rules are not hits', () => {
    const r = report('customprops')
    expect(r.hits).toEqual([])
    expect(r.ok).toBe(true)
  })

  test('vendored files are ignored, and not counted as local css', () => {
    const r = report('vendored')
    expect(r.hits).toEqual([])
    expect(r.localCssLines).toBe(1)
  })

  test('inline <style> blocks and style="" attributes count the same', () => {
    const r = report('inline')
    expect(r.hits.map((h) => [h.line, h.category, h.selector, h.declarations])).toEqual([
      [4, 'tag', '.badge', 2],
      [7, 'button', '<button class="go"> style=""', 2],
      [10, 'table', '<td> style=""', 1],
    ])
  })

  test('@media, @supports, @layer, lists and nesting', () => {
    const r = report('nested')
    expect(r.hits.map((h) => [h.line, h.category, h.selector])).toEqual([
      [2, 'button', '.btn'],
      [4, 'table', 'th'],
      [8, 'form', '.field label'],
      [8, 'form', 'textarea'],
      [11, 'form', '.alert'],
      [13, 'tag', '.card .pill'],
    ])
  })
})

describe('config errors and --init-waivers', () => {
  test('no config, bad JSON and a bad waiver are exit 2', () => {
    expect(run('clean', [], TODAY, join(fixtures, 'nope')).code).toBe(2)
    const tmp = mkdtempSync(join(tmpdir(), 'ui-lint-'))
    try {
      execFileSync('sh', ['-c', `echo '{' > ${tmp}/forspring-ui-lint.json`])
      expect(run('x', [], TODAY, tmp).code).toBe(2)
      execFileSync('sh', [
        '-c',
        `echo '{"css":["*.css"],"waivers":[{"id":"a"}]}' > ${tmp}/forspring-ui-lint.json`,
      ])
      const r = run('x', [], TODAY, tmp)
      expect(r.code).toBe(2)
      expect(r.err).toContain('"file" is required')
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test('--root reads another directory than the config is in', () => {
    const r = run('x', [
      '--config',
      join(fixtures, 'red', 'forspring-ui-lint.json'),
      '--root',
      join(fixtures, 'clean'),
    ])
    expect(r.code).toBe(0)
    expect(r.out).toContain('local-css-lines: 3')
  })

  test('--init-waivers baselines the hits, then the run is green', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'ui-lint-'))
    try {
      cpSync(join(fixtures, 'red'), tmp, { recursive: true })
      expect(
        run(
          'x',
          ['--init-waivers', '--owner', 'lead-x', '--tick', 'abc', '--days', '45'],
          TODAY,
          tmp,
        ).code,
      ).toBe(0)
      const c = JSON.parse(readFileSync(join(tmp, 'forspring-ui-lint.json'), 'utf8'))
      expect(c.waivers).toHaveLength(5)
      expect(c.waivers[0]).toMatchObject({ owner: 'lead-x', tick: 'abc', expires: '2027-01-31' })
      expect(run('x', [], TODAY, tmp).code).toBe(0)
      expect(run('x', [], '2027-02-01', tmp).code).toBe(1)
      expect(run('x', ['--init-waivers'], TODAY, tmp).code).toBe(2)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe('the bin', () => {
  const spawn = (name: string, args: string[] = []) =>
    spawnSync(process.execPath, [bin, ...args], {
      cwd: join(fixtures, name),
      encoding: 'utf8',
      env: { ...process.env, FORSPRING_UI_LINT_TODAY: TODAY },
    })
  test('exit codes: clean 0, red 1, no config 2', () => {
    expect(spawn('clean').status).toBe(0)
    expect(spawn('red').status).toBe(1)
    expect(spawn('red', ['--config', 'missing.json']).status).toBe(2)
  })
  test('--json prints the machine report', () => {
    const r = spawn('red', ['--json'])
    const j = JSON.parse(r.stdout)
    expect(r.status).toBe(1)
    expect(j.ok).toBe(false)
    expect(j.hits).toHaveLength(5)
    expect(j.localCssLines).toBe(6)
  })
})
