import { afterEach, describe, expect, it } from 'vitest'

import { fitTableColumns, type LeavingColumn } from './table-columns'

/**
 * Which of a DataTable's columns leave it for want of room
 * (`design/components/data-table.md`, Columns that leave), read from a grid whose every column
 * is one hundred pixels wide in a region of a given width.
 */

afterEach(() => {
  document.body.replaceChildren()
})

const COLUMN = 100

const COLUMNS: readonly LeavingColumn[] = [
  { key: 'a', hideOrder: 1 },
  { key: 'b', hideOrder: 1 },
  { key: 'c', hideOrder: 1 },
  { key: 'd', hideOrder: 2 },
  { key: 'e' },
]

/**
 * A DataTable's root, its region `room` pixels wide, drawing the columns not in `hidden`. Given
 * a root, it draws the table in that root again.
 */
function table(room: number, hidden: readonly string[] = [], root = document.createElement('div')) {
  root.replaceChildren()
  const port = document.createElement('div')
  port.style.inlineSize = `${room}px`
  port.style.overflow = 'auto'
  const grid = document.createElement('table')
  grid.setAttribute('role', 'grid')
  grid.style.borderSpacing = '0'
  const row = grid.createTHead().insertRow()
  for (const { key } of COLUMNS) {
    if (hidden.includes(key)) continue
    const header = document.createElement('th')
    header.style.padding = '0'
    const box = document.createElement('span')
    box.setAttribute('data-column', key)
    box.style.display = 'block'
    box.style.inlineSize = `${COLUMN}px`
    header.append(box)
    row.append(header)
  }
  port.append(grid)
  root.append(port)
  document.body.append(root)
  return { root, port }
}

describe('fitTableColumns', () => {
  it('keeps every column, and the same list, when the region has room', () => {
    const { root } = table(COLUMN * 5)
    const hidden: readonly string[] = []
    expect(fitTableColumns(root, COLUMNS, hidden)).toBe(hidden)
  })

  it('leaves the lowest order first and, of equal orders, the one further along the row', () => {
    const { root } = table(COLUMN * 3.5)
    expect(fitTableColumns(root, COLUMNS, [])).toEqual(['c', 'b'])
  })

  it('never leaves a column without an order or a kept one, and leaves the first with one', () => {
    const { root } = table(COLUMN)
    expect(fitTableColumns(root, COLUMNS, [])).toEqual(['c', 'b', 'a', 'd'])
    expect(fitTableColumns(root, COLUMNS, [], ['b'])).toEqual(['c', 'a', 'd'])
  })

  it('brings columns back in the reverse order, each once the region has room for it', () => {
    const { root } = table(COLUMN * 3.5)
    const hidden = fitTableColumns(root, COLUMNS, [])
    expect(hidden).toEqual(['c', 'b'])

    // The same root, drawing the columns that stayed, in a region with room for one more.
    table(COLUMN * 4.5, hidden, root)
    expect(fitTableColumns(root, COLUMNS, hidden)).toEqual(['c'])
  })

  it('brings back a column that is kept, at once', () => {
    const { root } = table(COLUMN * 5, ['b'])
    expect(fitTableColumns(root, COLUMNS, ['b'], ['b'])).toEqual([])
  })

  it('keeps the list as it is when the root draws no grid', () => {
    const root = document.createElement('div')
    document.body.append(root)
    const hidden = ['b']
    expect(fitTableColumns(root, COLUMNS, hidden)).toBe(hidden)
    expect(fitTableColumns(null, COLUMNS, hidden)).toBe(hidden)
  })
})
