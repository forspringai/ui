#!/usr/bin/env node
// forspring-ui-lint (D-251): the bin. The work is in main.ts.
import { main } from './main.js'

const today = process.env.FORSPRING_UI_LINT_TODAY ?? new Date().toISOString().slice(0, 10)
process.exitCode = main(
  process.argv.slice(2),
  process.cwd(),
  today,
  (s) => console.log(s),
  (s) => console.error(s),
)
