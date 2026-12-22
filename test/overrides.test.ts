// forspring-ui-check overrides: a product's CSS styles ui's components from outside. Three rules: reach-in (a ui class
// in a non-last compound: the rule styles something inside a component), restyle (the subject carries a ui class and
// the rule sets more than placement) and important. Fixtures are invented (Acme).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { readAllow } from '../src/check/org-lists.ts'
import {
  checkOverrides,
  loadUiClasses,
  readOverridesAllow,
  scanCss,
} from '../src/check/overrides.ts'

const here = join(import.meta.dirname, 'fixtures/overrides')
const UI = new Set(['bar-panel', 'toast-dismiss', 'strip', 'wrap', 'has-menu'])
const scan = (file: string) => scanCss(file, readFileSync(join(here, file), 'utf8'), UI)
const brief = (file: string) => scan(file).map((f) => `${f.line} ${f.rule} ${f.selector}`)

describe('overrides: reach-in', () => {
  test('a ui class in a non-last compound is found, whatever the rule sets', () => {
    expect(brief('red/reach-in.css')).toEqual([
      '2 reach-in .bar-panel ul a',
      '6 reach-in .acme-card .toast-dismiss > span',
      '10 reach-in .strip .acme-note',
    ])
  })
})

describe('overrides: restyle', () => {
  test("the subject carries a ui class and the rule sets more than placement; a product's own class composed on it counts", () => {
    expect(brief('red/restyle.css')).toEqual([
      '1 restyle .acme-menu .bar-panel',
      '5 restyle .bar-panel',
      '9 restyle .strip',
      '14 restyle .bar-panel',
    ])
  })

  test('placement only passes (margin, inset, position, z-index, order, grid, flex, self-alignment, sizes, display: none)', () => {
    expect(brief('green/placement.css')).toEqual([])
  })
})

describe('overrides: important', () => {
  test('any !important, one finding per declaration, ui class or not', () => {
    expect(scan('red/important.css').map((f) => [f.line, f.rule, f.property])).toEqual([
      [2, 'important', 'color'],
      [6, 'important', 'margin'],
      [7, 'important', 'padding'],
    ])
  })

  test('display: none !important on a ui component is important, and placement: no restyle', () => {
    expect(
      scanCss('x.css', '.bar-panel { display: none !important; }', UI).map((f) => f.rule),
    ).toEqual(['important'])
  })
})

describe("overrides: one finding per selector, and the body's state classes", () => {
  test('a selector that both reaches in and restyles is a reach-in only', () => {
    expect(scanCss('x.css', '.bar-panel .strip { padding: 0 }', UI).map((f) => f.rule)).toEqual([
      'reach-in',
    ])
  })

  test('a class ui puts on <body> is not a component: .has-menu .wrap { max-width } is nothing, { padding } restyles .wrap', () => {
    expect(scanCss('x.css', '.has-menu .wrap { max-width: 1200px }', UI)).toEqual([])
    expect(
      scanCss('x.css', '.has-menu .wrap { padding: 0 }', UI).map((f) => `${f.rule} ${f.selector}`),
    ).toEqual(['restyle .has-menu .wrap'])
    expect(scanCss('x.css', 'body.nav-in-bar .acme-x { color: tomato }', UI)).toEqual([])
  })
})

describe('overrides: CSS in a .ts or .html file', () => {
  test("each <style> block of a host file is read, with the host's line numbers, ${} no CSS", () => {
    const r = checkOverrides(['red/inline-style.ts'], { cwd: here, uiClasses: UI })
    expect(r.findings.map((f) => `${f.line} ${f.rule} ${f.selector}`)).toEqual([
      '5 reach-in .bar-panel ul a',
      '9 restyle .strip',
      '13 restyle .bar-panel',
      '13 important .bar-panel',
    ])
  })

  test('a .ts file with no <style>, and a test file, give nothing', () => {
    expect(checkOverrides(['green'], { cwd: here, uiClasses: UI }).findings).toEqual([])
  })
})

describe('overrides: pseudo-classes and selector lists', () => {
  test(':is() and :where() count as that compound, :has() and :not() do not', () => {
    expect(brief('red/pseudo.css')).toEqual([
      '1 restyle .acme-row:is(.bar-panel)',
      '5 reach-in :where(.strip) .acme-x',
      '9 restyle .bar-panel:has(.acme-x)',
    ])
    expect(brief('green/placement.css')).toEqual([])
  })

  test('each selector of a list is judged alone', () => {
    expect(brief('mixed/list.css')).toEqual(['1 restyle .bar-panel', '6 reach-in .acme-b .strip a'])
  })
})

describe('overrides: the CSS around the selectors', () => {
  test('comments and strings are not CSS; at-rule blocks are read, keyframes and font-face are not rules', () => {
    expect(brief('red/at-rules.css')).toEqual([
      '7 restyle .bar-panel',
      '13 reach-in .strip .acme-x',
      '20 reach-in .bar-panel a',
    ])
  })

  test('CSS nesting: & is the parent, a nested selector without & is a descendant, a nested @media styles the parent', () => {
    expect(brief('red/nesting.css')).toEqual([
      '2 restyle .acme-x .bar-panel',
      '6 reach-in .acme-x:hover .strip a',
      '12 reach-in .bar-panel ul',
      '16 restyle .bar-panel',
      '20 reach-in .bar-panel .acme-y',
    ])
  })

  test('a nested own class under a ui rule that also sets a property: both are read', () => {
    const f = scanCss(
      'x.css',
      '.bar-panel {\n  padding: 0;\n  .acme-y {\n    color: tomato;\n  }\n}',
      UI,
    )
    expect(f.map((x) => `${x.rule} ${x.selector}`)).toEqual([
      'restyle .bar-panel',
      'reach-in .bar-panel .acme-y',
    ])
  })

  test('an empty rule sets nothing', () => {
    expect(scanCss('x.css', '.bar-panel ul a {} .bar-panel {}', UI)).toEqual([])
  })
})

describe("overrides: ui's class list is read from components.css", () => {
  test("it holds the package's classes and none of a product's", () => {
    const ui = loadUiClasses()
    for (const c of ['bar-panel', 'toast', 'org-picker-list', 'button', 'strip'])
      expect(ui.has(c), c).toBe(true)
    expect(ui.has('acme-card')).toBe(false)
    expect(ui.size).toBeGreaterThan(100)
  })
})

// D-295: .price and .quote are a product's own words until it loads marketing.css.
describe("overrides: marketing.css's classes are ui's only where the file is loaded", () => {
  const scanned = (loads: string, own = '') => {
    const dir = mkdtempSync(join(tmpdir(), 'ov-marketing-'))
    writeFileSync(join(dir, 'page.ts'), `export const page = \`${loads}${own}\`\n`)
    writeFileSync(
      join(dir, 'acme.css'),
      '.quote { padding: 0 }\n.acme .hero h1 { color: tomato }\n',
    )
    return checkOverrides(['.'], { cwd: dir }).findings.map((f) => `${f.rule} ${f.selector}`)
  }
  const found = ['restyle .quote', 'reach-in .acme .hero h1']

  test('a product that does not load it keeps its own .quote and .hero, also with a marketing.css of its own', () => {
    expect(scanned('')).toEqual([])
    expect(scanned('<link rel="stylesheet" href="/acme/marketing.css">')).toEqual([])
  })

  test.each([
    ['the import', '@import "@forspring/ui/marketing.css";'],
    ["a copy of the package's dist/", '<link rel="stylesheet" href="/kit/dist/marketing.css">'],
  ])('a product that loads it (%s) is told what it restyles', (_how, loads) => {
    expect(scanned(loads)).toEqual(found)
  })

  test('the list holds both families', () => {
    const ui = loadUiClasses('marketing.css')
    for (const c of ['band', 'three-cards', 'slide', 'slide-number'])
      expect(ui.has(c), c).toBe(true)
    for (const c of ['band', 'price', 'slide']) expect(loadUiClasses().has(c), c).toBe(false)
  })
})

describe('overrides: the allowlist', () => {
  test('an entry with a tick allows its file and rule, an unused one is reported, one without a tick is a problem', () => {
    const base = checkOverrides(['red'], { cwd: here, uiClasses: UI })
    expect(base.ok).toBe(false)
    const entries = (e: object[]) => {
      const p = join(mkdtempSync(join(tmpdir(), 'ov-')), 'allow.json')
      writeFileSync(p, JSON.stringify(e))
      return p
    }
    const allow = entries([
      { file: 'red/reach-in.css', rule: 'reach-in', reason: 'legacy menu', tick: 'abc' },
      { file: 'red/nowhere.css', rule: 'restyle', reason: 'gone', tick: 'def' },
      { file: 'red/restyle.css', rule: 'restyle', reason: 'no tick yet' },
    ])
    const r = checkOverrides(['red'], { cwd: here, uiClasses: UI, allow })
    expect(r.allowed.map((f) => f.file)).toEqual([
      'red/reach-in.css',
      'red/reach-in.css',
      'red/reach-in.css',
    ])
    expect(r.unused.map((e) => e.file)).toEqual(['red/nowhere.css'])
    expect(r.problems.join('\n')).toContain('no tick')
    expect(r.ok).toBe(false)
  })

  test("org-lists and overrides share .forspring-ui-allow.json: each ignores the other's rule names", () => {
    const p = join(mkdtempSync(join(tmpdir(), 'ov-')), 'allow.json')
    writeFileSync(
      p,
      JSON.stringify([
        { file: 'a.css', rule: 'restyle', reason: 'r', tick: 't1' },
        { file: 'a.tsx', rule: 'control', reason: 'r', tick: 't2' },
      ]),
    )
    expect(readAllow(p)).toMatchObject({ entries: [{ rule: 'control' }], problems: [] })
    expect(readOverridesAllow(p)).toMatchObject({ entries: [{ rule: 'restyle' }], problems: [] })
  })
})

describe('overrides: allow entries with a selector (A step 2)', () => {
  const allowFile = (e: object[]) => {
    const p = join(mkdtempSync(join(tmpdir(), 'ov-sel-')), 'allow.json')
    writeFileSync(p, JSON.stringify(e))
    return p
  }
  const entry = (extra: object) => ({
    file: 'red/reach-in.css',
    rule: 'reach-in',
    reason: 'legacy menu',
    tick: 'abc',
    ...extra,
  })
  const run = (e: object[]) =>
    checkOverrides(['red/reach-in.css'], { cwd: here, uiClasses: UI, allow: allowFile(e) })

  test('an entry with a selector covers that selector in that file and rule, not its neighbours', () => {
    const r = run([entry({ selector: '.bar-panel ul a' })])
    expect(r.allowed.map((f) => f.selector)).toEqual(['.bar-panel ul a'])
    expect(r.findings.map((f) => f.selector)).toEqual([
      '.acme-card .toast-dismiss > span',
      '.strip .acme-note',
    ])
    expect(r.ok).toBe(false)
    expect(r.unused).toEqual([])
  })

  test('an entry without one covers the whole file and rule, as before', () => {
    const r = run([entry({})])
    expect(r.allowed).toHaveLength(3)
    expect(r.findings).toEqual([])
    expect(r.ok).toBe(true)
  })

  test('one entry per selector clears the file; a selector entry that matches nothing is unused', () => {
    const r = run([
      entry({ selector: '.bar-panel ul a' }),
      entry({ selector: '.acme-card .toast-dismiss > span' }),
      entry({ selector: '.strip .acme-note' }),
      entry({ selector: '.gone .selector' }),
    ])
    expect(r.findings).toEqual([])
    expect(r.unused.map((e) => e.selector)).toEqual(['.gone .selector'])
  })

  test('the rule must match too: a selector entry for another rule covers nothing', () => {
    const r = run([entry({ selector: '.bar-panel ul a', rule: 'restyle' })])
    expect(r.allowed).toEqual([])
    expect(r.unused).toHaveLength(1)
  })

  test('whitespace is collapsed on both sides: a variant matches, a different combinator does not', () => {
    expect(run([entry({ selector: '  .bar-panel   ul\n a ' })]).allowed).toHaveLength(1)
    expect(run([entry({ selector: '.acme-card .toast-dismiss>span' })]).allowed).toEqual([])
  })

  test('a selector must be a non-empty string', () => {
    for (const bad of [5, '', '   ']) {
      const r = run([entry({ selector: bad })])
      expect(r.problems.join('\n')).toContain('selector')
      expect(r.allowed).toEqual([])
    }
  })

  test("an important finding's selector is the rule's whole selector list", () => {
    const r = checkOverrides(['red/important.css'], {
      cwd: here,
      uiClasses: UI,
      allow: allowFile([
        {
          file: 'red/important.css',
          rule: 'important',
          selector: '.acme-note',
          reason: 'r',
          tick: 't',
        },
      ]),
    })
    expect(r.allowed.map((f) => f.property)).toEqual(['color'])
    expect(r.findings).toHaveLength(2)
  })

  test('org-lists rejects a selector on its own entries, and skips the overrides entries that have one', () => {
    const p = allowFile([
      { file: 'a.tsx', rule: 'control', reason: 'r', tick: 't', selector: '.x' },
      { file: 'a.css', rule: 'restyle', reason: 'r', tick: 't', selector: '.x' },
    ])
    const r = readAllow(p)
    expect(r.entries).toEqual([])
    expect(r.problems.join('\n')).toContain('selector')
    expect(readOverridesAllow(p).entries).toHaveLength(1)
  })

  test('--report counts what is allowed per file, and the raw counts stay', () => {
    const p = allowFile([entry({ selector: '.bar-panel ul a' })])
    const r = checkOverrides(['red/reach-in.css'], { cwd: here, uiClasses: UI, allow: p })
    expect(r.counts.rules['reach-in']).toBe(3)
    expect(r.counts.allowed['red/reach-in.css']).toBe(1)
    expect(r.counts.files['red/reach-in.css']?.['reach-in']).toBe(3)
  })
})

describe('overrides: the command', () => {
  const run = (...args: string[]) => {
    try {
      return {
        code: 0,
        out: execFileSync(
          process.execPath,
          [join(import.meta.dirname, '../dist/check/cli.js'), ...args],
          { cwd: here, encoding: 'utf8' },
        ),
      }
    } catch (e) {
      const x = e as { status: number; stdout: string; stderr: string }
      return { code: x.status, out: x.stdout + x.stderr }
    }
  }

  test('exit 1 with file:line on a finding, 0 with --report and the counts, 0 on green, 64 with no path', () => {
    const red = run('overrides', 'red/reach-in.css')
    expect(red.code).toBe(1)
    expect(red.out).toContain('red/reach-in.css:2: reach-in: .bar-panel ul a')
    const report = run('overrides', '--report', 'red')
    expect(report.code).toBe(0)
    expect(report.out).toMatch(/reach-in\s+\d+/)
    expect(report.out).toContain('red/reach-in.css')
    expect(run('overrides', 'green').code).toBe(0)
    expect(run('overrides').code).toBe(64)
  })

  test('the text lines name the selector of an allowed or unused entry that has one, and are unchanged without', () => {
    const allowIn = (e: object[]) => {
      const p = join(mkdtempSync(join(tmpdir(), 'ov-txt-')), 'allow.json')
      writeFileSync(p, JSON.stringify(e))
      return p
    }
    const base = { file: 'red/reach-in.css', rule: 'reach-in', reason: 'r', tick: 't' }
    const withSel = run(
      'overrides',
      '--allow',
      allowIn([
        { ...base, selector: '.bar-panel ul a' },
        { ...base, selector: '.nope' },
      ]),
      'red/reach-in.css',
    )
    expect(withSel.out).toContain('allowed (1): red/reach-in.css (reach-in) .bar-panel ul a\n')
    expect(withSel.out).toContain(
      'allowlist: unused entry red/reach-in.css (reach-in) .nope, tick t: remove it',
    )
    const whole = run(
      'overrides',
      '--allow',
      allowIn([base, { ...base, file: 'red/gone.css' }]),
      'red/reach-in.css',
    )
    expect(whole.out).toContain('allowed (3): red/reach-in.css (reach-in)\n')
    expect(whole.out).toContain(
      'allowlist: unused entry red/gone.css (reach-in), tick t: remove it',
    )
  })

  test('--report shows an allowed column per file', () => {
    const p = join(mkdtempSync(join(tmpdir(), 'ov-rep-')), 'allow.json')
    writeFileSync(
      p,
      JSON.stringify([
        {
          file: 'red/reach-in.css',
          rule: 'reach-in',
          selector: '.bar-panel ul a',
          reason: 'r',
          tick: 't',
        },
      ]),
    )
    const r = run('overrides', '--report', '--allow', p, 'red/reach-in.css')
    expect(r.code).toBe(0)
    expect(r.out).toMatch(/reach-in\s+restyle\s+important\s+allowed\s+file/)
    expect(r.out).toMatch(/3\s+0\s+0\s+1\s+red\/reach-in\.css/)
  })

  test('--json is the result as JSON', () => {
    const j = JSON.parse(run('overrides', '--report', '--json', 'red').out)
    expect(j.counts.rules['reach-in']).toBeGreaterThan(0)
    expect(j.counts.files['red/reach-in.css']['reach-in']).toBe(3)
  })
})

// A path that is wrong must not pass: a check that scanned nothing is a usage error (64), never a green run.
const bin = join(import.meta.dirname, '../dist/check/cli.js')
const runIn = (cwd: string, ...args: string[]) => {
  try {
    return {
      code: 0,
      out: execFileSync(process.execPath, [bin, ...args], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }),
    }
  } catch (e) {
    const x = e as { status: number; stdout: string; stderr: string }
    return { code: x.status, out: x.stdout + x.stderr }
  }
}

describe('overrides: a wrong path is never a pass', () => {
  test('a named path that does not exist is a usage error naming it', () => {
    const r = runIn(here, 'overrides', 'nope.css')
    expect(r.code).toBe(64)
    expect(r.out).toContain('nope.css')
    expect(runIn(here, 'overrides', '--report', 'red', 'nope-dir').code).toBe(64)
  })

  test('an absolute path scans its files; findings print relative to the cwd when inside it, else absolute', () => {
    const abs = join(here, 'red', 'reach-in.css')
    expect(runIn(tmpdir(), 'overrides', abs).out).toContain(`${abs}:2: reach-in: .bar-panel ul a`)
    expect(runIn(here, 'overrides', abs).out).toContain('red/reach-in.css:2: reach-in:')
    expect(
      checkOverrides([join(here, 'red')], { cwd: tmpdir(), uiClasses: UI }).findings.length,
    ).toBeGreaterThan(0)
  })

  test('a run that scanned no file is a usage error, with --report too', () => {
    const empty = mkdtempSync(join(tmpdir(), 'ov-empty-'))
    for (const args of [
      ['overrides', empty],
      ['overrides', '--report', empty],
    ]) {
      const r = runIn(here, ...args)
      expect(r.code).toBe(64)
      expect(r.out).toContain('no files scanned under')
    }
  })

  test('the text output says how many files were scanned, and --json has `scanned`', () => {
    expect(runIn(here, 'overrides', '--report', 'red/reach-in.css').out).toContain('scanned 1 file')
    expect(runIn(here, 'overrides', 'green').out).toMatch(/scanned \d+ files/)
    expect(
      JSON.parse(runIn(here, 'overrides', '--report', '--json', 'red/reach-in.css').out).scanned,
    ).toBe(1)
    expect(checkOverrides(['red'], { cwd: here, uiClasses: UI }).scanned).toBeGreaterThan(3)
  })
})
