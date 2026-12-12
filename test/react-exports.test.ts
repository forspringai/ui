// The names @forspring/ui/react exports are a recorded list (D-206): add, never rename. DataSpring's
// console and the shell import them by name, so a rename breaks a product on a kit bump. A name that
// disappears fails here; a new name fails until it is recorded, so an addition is deliberate.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import * as react from '../src/react.ts'

/** Every run-time export of src/react.ts, sorted. Add a name here with the export; never rename or remove one. */
const REACT_EXPORTS = [
  'AccountUnavailable',
  'ActionButton',
  'ActionDialog',
  'Actions',
  'Approval',
  'Bar',
  'Button',
  'ChangedValue',
  'ChooseOrg',
  'ConfirmDestructive',
  'ConnectAgent',
  'ControlledMultiCombobox',
  'Cutoff',
  'Dialog',
  'Diff',
  'ErrorSummary',
  'Explain',
  'Help',
  'HoldToConfirm',
  'Icon',
  'LinkButton',
  'Menu',
  'MenuItem',
  'MenuSeparator',
  'MenuTrigger',
  'MultiCombobox',
  'NoOrg',
  'OrgPicker',
  'Pagination',
  'Progress',
  'Refused',
  'Revisions',
  'Segmented',
  'Tab',
  'TabList',
  'TabPanel',
  'Table',
  'Tabs',
  'Toast',
  'ToastRegion',
  'Tooltip',
  'fromHtml',
  'helpConfigOf',
]

describe('the React export names are a recorded list (D-206)', () => {
  const actual = Object.keys(react).sort()

  test('no recorded export is gone', () => {
    for (const name of REACT_EXPORTS) {
      expect(
        actual,
        `export ${name} removed from @forspring/ui/react: add a new name, never rename (D-206)`,
      ).toContain(name)
    }
  })

  test('no export is unrecorded', () => {
    for (const name of actual) {
      expect(REACT_EXPORTS, `record ${name} in REACT_EXPORTS`).toContain(name)
    }
  })

  test('the recorded list is sorted and has no repeats', () => {
    expect(REACT_EXPORTS).toEqual([...new Set(REACT_EXPORTS)].sort())
  })

  // dist/ is committed (D-2): its declarations must name every export too, so a forgotten build fails here.
  test('dist/react.d.ts names every recorded export', () => {
    const dts = readFileSync(join(import.meta.dirname, '..', 'dist', 'react.d.ts'), 'utf8')
    for (const name of REACT_EXPORTS) {
      expect(dts, `dist/react.d.ts does not name ${name}: run pnpm run build`).toMatch(
        new RegExp(`\\b${name}\\b`),
      )
    }
  })
})
