import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '../testing'
import {
  beginColumnDrag,
  columnDragWidth,
  columnSpan,
  columnWidthForKey,
  endColumnDrag,
  markColumnSeparators,
} from './table-resize'

/**
 * How a DataTable's column separators move (`design/components/data-table.md`, Resizing), read
 * from a grid of one column two hundred pixels wide in a region a thousand pixels wide.
 */

beforeAll(installTestTheme)

afterEach(() => {
  document.body.replaceChildren()
})

const REGION = 1000
const WIDTH = 200

function table(direction: 'ltr' | 'rtl' = 'ltr') {
  const root = document.createElement('div')
  root.dir = direction
  const port = document.createElement('div')
  port.style.inlineSize = `${REGION}px`
  const grid = document.createElement('table')
  grid.setAttribute('role', 'grid')
  const header = document.createElement('th')
  const box = document.createElement('span')
  box.setAttribute('data-column', 'name')
  box.style.display = 'block'
  box.style.inlineSize = `${WIDTH}px`
  const separator = document.createElement('span')
  separator.setAttribute('role', 'separator')
  separator.setAttribute('data-resizes', 'name')
  header.append(box, separator)
  grid.createTHead().insertRow().append(header)
  port.append(grid)
  root.append(port)
  document.body.append(root)
  return { root, separator }
}

const key = (name: string) => new KeyboardEvent('keydown', { key: name })
const pointer = (type: string, clientX: number) =>
  new PointerEvent(type, { clientX, button: 0, pointerId: 1 })

describe('a column separator', () => {
  it('reads the column’s width, a least of one --pm-space-10 and a most of the region', () => {
    const { root, separator } = table()
    const unit = columnSpan(root, 'name')
    expect(unit?.width).toBe(WIDTH)
    expect(unit?.max).toBe(REGION)
    expect(unit?.min).toBeGreaterThan(0)
    expect(unit?.min).toBeLessThan(WIDTH)
    markColumnSeparators(root)
    expect(separator.getAttribute('aria-valuenow')).toBe(String(WIDTH))
    expect(separator.getAttribute('aria-valuemin')).toBe(String(unit?.min))
    expect(separator.getAttribute('aria-valuemax')).toBe(String(REGION))
  })

  it('moves by SplitPane’s steps, toward the end with the arrow that points there', () => {
    const { root } = table()
    expect(columnWidthForKey(root, 'name', key('ArrowRight'))).toBe(WIDTH + REGION * 0.02)
    expect(columnWidthForKey(root, 'name', key('ArrowLeft'))).toBe(WIDTH - REGION * 0.02)
    expect(columnWidthForKey(root, 'name', key('PageUp'))).toBe(WIDTH + REGION * 0.1)
    expect(columnWidthForKey(root, 'name', key('End'))).toBe(REGION)
    expect(columnWidthForKey(root, 'name', key('Home'))).toBe(columnSpan(root, 'name')?.min)
    expect(columnWidthForKey(root, 'name', key('ArrowUp'))).toBeNull()

    const rtl = table('rtl')
    expect(columnWidthForKey(rtl.root, 'name', key('ArrowLeft'))).toBe(WIDTH + REGION * 0.02)
  })

  it('follows a drag from where the pointer went down, and ends it once', () => {
    const { root, separator } = table()
    expect(columnDragWidth(root, pointer('pointermove', 50), separator)).toBeNull()
    beginColumnDrag(root, 'name', pointer('pointerdown', 300), separator)
    expect(columnDragWidth(root, pointer('pointermove', 330), separator)).toBe(WIDTH + 30)
    expect(columnDragWidth(root, pointer('pointermove', -5000), separator)).toBe(
      columnSpan(root, 'name')?.min,
    )
    expect(endColumnDrag(root, pointer('pointerup', 260), separator)).toBe(WIDTH - 40)
    expect(endColumnDrag(root, pointer('pointerup', 260), separator)).toBeNull()
  })
})
