import { afterEach, describe, expect, it } from 'vitest'

import { rowOwnsPress } from './row-press'

/**
 * Whether a press reached a clickable table row as the row's own
 * (`design/components/table.md`, Interactive rows), read from a row whose cells hold text and
 * controls.
 */

afterEach(() => {
  document.body.replaceChildren()
})

function row(cells: readonly string[]): HTMLTableRowElement {
  const table = document.createElement('table')
  const tr = table.createTBody().insertRow()
  for (const html of cells) tr.insertCell().innerHTML = html
  document.body.append(table)
  return tr
}

describe('rowOwnsPress', () => {
  it('owns a press on a cell and on a cell’s text', () => {
    const tr = row(['<span class="name">Ada</span>', 'plain'])
    tr.cells[0]!.tabIndex = 0
    expect(rowOwnsPress(tr, tr.cells[0]!)).toBe(true)
    expect(rowOwnsPress(tr, tr.querySelector('.name'))).toBe(true)
    expect(rowOwnsPress(tr, tr.cells[1]!)).toBe(true)
  })

  it('leaves a press on a control in a cell, or on what a control holds, to the control', () => {
    const tr = row([
      '<button type="button"><svg><path /></svg></button>',
      '<a href="#ada">Ada</a>',
      '<input type="checkbox" />',
      '<span role="switch" tabindex="0"><span class="thumb"></span></span>',
      '<label><span class="words">Pick</span></label>',
      '<span tabindex="-1" class="tip">?</span>',
    ])
    expect(rowOwnsPress(tr, tr.querySelector('path'))).toBe(false)
    expect(rowOwnsPress(tr, tr.querySelector('a'))).toBe(false)
    expect(rowOwnsPress(tr, tr.querySelector('input'))).toBe(false)
    expect(rowOwnsPress(tr, tr.querySelector('.thumb'))).toBe(false)
    expect(rowOwnsPress(tr, tr.querySelector('.words'))).toBe(false)
    expect(rowOwnsPress(tr, tr.querySelector('.tip'))).toBe(false)
  })

  it('owns a press on an anchor with no href and on text that cannot be edited', () => {
    const tr = row(['<a>Ada</a>', '<span contenteditable="false">fixed</span>'])
    expect(rowOwnsPress(tr, tr.querySelector('a'))).toBe(true)
    expect(rowOwnsPress(tr, tr.querySelector('[contenteditable]'))).toBe(true)
  })

  it('does not own a press from outside the row, as from a menu in a portal', () => {
    const tr = row(['Ada'])
    const menu = document.createElement('div')
    menu.innerHTML = '<div role="menuitem">Archive</div>'
    document.body.append(menu)
    expect(rowOwnsPress(tr, menu.firstElementChild)).toBe(false)
    expect(rowOwnsPress(tr, null)).toBe(false)
  })
})
