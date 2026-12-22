// pnpm build: tokens/*.json, css/, src/html.ts and brand/wordmarks.json -> dist/, and the brand
// files to brand/<product>/ as well. dist/ is committed, because products install this package from a
// git tag and a git install runs no build (D-2); test/build.test.ts fails when dist/ is stale. A plain
// build starts NO browser (D-269): the five brand PNGs per product are read from the committed
// dist/brand/<product>/. Only BRAND_PNG=1 renders them in Playwright's Chromium (on a box that may run one,
// worker-trial-3); a changed logo or token needs that run. CI (infra/ci-worker/build.sh) runs no build.

import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { pageScriptsTs } from './page-scripts.ts'

const root = join(import.meta.dirname, '..')
// src/page-scripts.ts, the browser scripts compiled from src/scripts/ (tick u7l): written first, because
// src/html.ts imports it and everything below imports src/html.ts (so those imports wait until it exists).
writeFileSync(join(root, 'src', 'page-scripts.ts'), pageScriptsTs(root))
const { assets } = await import('../src/assets.ts')
const { TokenProblems, build, familyTs, model } = await import('../src/emit.ts')
const { renderPngs } = await import('./brand-png.ts')
const { PNGS, lockupsTs, readWordmarks } = await import('../src/brand.ts')
try {
  const files: Record<string, string | Buffer> = { ...build(join(root, 'tokens')), ...assets(root) }
  // The brand PNGs (hub D-101): rendered from the SVGs in Chromium only with BRAND_PNG=1, otherwise the
  // committed ones, so a plain build starts no browser (D-269).
  if (process.env.BRAND_PNG === '1') {
    Object.assign(
      files,
      await renderPngs(files as Record<string, string>, model(join(root, 'tokens'))),
    )
  } else {
    for (const p of model(join(root, 'tokens')).products) {
      for (const png of PNGS) {
        const name = `brand/${p}/${png.file}`
        const file = join(root, 'dist', name)
        if (!existsSync(file)) {
          console.error(
            `dist/${name} is missing, and a plain build starts no browser. Run BRAND_PNG=1 pnpm build on worker-trial-3 to render the brand PNGs.`,
          )
          process.exit(1)
        }
        files[name] = readFileSync(file)
      }
    }
  }
  rmSync(join(root, 'dist', 'brand'), { recursive: true, force: true })
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, 'dist', name)), { recursive: true })
    writeFileSync(join(root, 'dist', name), text)
  }
  // brand/<product>/ is the same files beside brand/README.md, for people; dist/brand/ is what products serve.
  for (const p of model(join(root, 'tokens')).products) {
    rmSync(join(root, 'brand', p), { recursive: true, force: true })
    cpSync(join(root, 'dist', 'brand', p), join(root, 'brand', p), { recursive: true })
  }
  // src/family.ts, the role values src/theme.ts checks a customer's theme against (ui D-34): a source
  // file, written before the compile below picks it up.
  writeFileSync(join(root, 'src', 'family.ts'), familyTs(model(join(root, 'tokens'))))
  // src/lockups.ts, each product's light lockup for shareImage() (D-70), the same way.
  writeFileSync(
    join(root, 'src', 'lockups.ts'),
    lockupsTs(model(join(root, 'tokens')), readWordmarks(root)),
  ) // html, refusals, pages, connect, react and theme (.js and .d.ts), so a product imports the helpers with no TypeScript loader (Node will not
  // strip types inside node_modules).
  execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', join(root, 'tsconfig.html.json')], {
    stdio: 'inherit',
  })
  // The design audit's bin, ui-audit, for the same reason.
  execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', join(root, 'tsconfig.audit.json')], {
    stdio: 'inherit',
  })
  // The vendored alignment measurer (D-66) is plain JavaScript the audit injects into the page; tsc does not copy it.
  mkdirSync(join(root, 'dist', 'audit', 'vendor'), { recursive: true })
  copyFileSync(
    join(root, 'src', 'audit', 'vendor', 'alignment-measure.js'),
    join(root, 'dist', 'audit', 'vendor', 'alignment-measure.js'),
  )
  console.log(
    `dist/: ${[...Object.keys(files), 'html, icons, icons/paths, icons/lucide, refusals, pages, connect, react, blocks/index, theme, chart-svg, family, color, page-scripts (.js, .d.ts)', 'audit/', 'brand/<product>/ (3 SVG, 5 PNG, site.webmanifest)'].filter((n) => !n.startsWith('brand/') || n.includes('<')).join(', ')}`,
  )
} catch (e) {
  if (!(e instanceof TokenProblems)) throw e
  console.error(e.message)
  process.exit(1)
}
