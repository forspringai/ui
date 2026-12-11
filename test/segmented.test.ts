// segmented() (D-148): a choice of one among a few, drawn as a segmented control. Real radios in a fieldset with a legend, so it works
// with no script (the form posts the value), the keyboard moves with the arrows, and a screen reader hears a radio group.

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { type SegmentedOptions, segmented } from '../src/html.ts'
import { Segmented } from '../src/react.ts'

const WHO: SegmentedOptions = {
  name: 'approver',
  legend: 'Who approves',
  value: 'admins',
  options: [
    { value: 'me', label: 'Only me' },
    { value: 'admins', label: 'Owners and admins' },
    { value: 'anyone', label: 'Anyone with access' },
  ],
}

const evil = `x" onfocus="alert(1)<script>`

describe('segmented()', () => {
  const h = String(segmented(WHO))

  test('a fieldset with its legend; each option a real radio and its label; the value checked', () => {
    expect(h).toBe(
      '<fieldset class="segmented"><legend class="segmented-legend">Who approves</legend><div class="segmented-options">' +
        '<input class="segmented-input" type="radio" id="approver-me" name="approver" value="me"><label for="approver-me">Only me</label>' +
        '<input class="segmented-input" type="radio" id="approver-admins" name="approver" value="admins" checked><label for="approver-admins">Owners and admins</label>' +
        '<input class="segmented-input" type="radio" id="approver-anyone" name="approver" value="anyone"><label for="approver-anyone">Anyone with access</label>' +
        '</div></fieldset>',
    )
  })

  test('no script, no button of its own: the radios belong to the form around it', () => {
    expect(h).not.toContain('<script')
    expect(h).not.toContain('<button')
    expect(h).not.toContain('onclick')
    expect(h).not.toContain('role="')
  })

  test("an id prefix of the caller's own, a hidden legend for a filter row, the radios tied to a form elsewhere, nothing checked without a value", () => {
    const f = String(
      segmented({ ...WHO, id: 'filter-who', hideLegend: true, form: 'filters', value: undefined }),
    )
    expect(f).toContain('<legend class="segmented-legend visually-hidden">Who approves</legend>')
    expect(f).toContain(
      '<input class="segmented-input" type="radio" id="filter-who-me" name="approver" value="me" form="filters"><label for="filter-who-me">',
    )
    expect(f).not.toContain('checked')
  })

  test("refuses an empty legend or no options: the legend is the group's only name", () => {
    expect(() => segmented({ ...WHO, legend: ' ' })).toThrow(/legend/)
    expect(() => segmented({ ...WHO, options: [] })).toThrow(/options/)
  })

  test('escapes everything', () => {
    const out = String(
      segmented({
        name: evil,
        legend: evil,
        value: evil,
        id: evil,
        form: evil,
        options: [{ value: evil, label: evil }],
      }),
    )
    expect(out).not.toContain('<script>')
    expect(out).not.toContain('" onfocus="')
  })

  test('the React wrapper draws the same bytes', () => {
    expect(renderToStaticMarkup(createElement(Segmented, WHO))).toBe(h)
  })
})
