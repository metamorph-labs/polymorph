import { afterEach, describe, expect, it } from 'vitest'

import type { MountAdapter, Mounted } from './run'

/**
 * The law for a Grid's floor (`design/components/grid.md`, The floor): `minColumns` keeps the grid
 * at least that many columns across in a container narrower than the ladder allows, every cell in
 * its track, and a Grid without it keeps the ladder. A contract statement cannot count the cells
 * in a row, so the law mounts the fixture entries through the shell's own adapter and lays the box
 * they render into out at a width. `conformanceLaw` calls it for every generated shell, and the
 * React shell's law calls it beside its contract statements.
 */

const FLOOR_TWO = 'a floor of two — five thumbnails stay two across in a phone’s width'
const FLOOR_THREE = 'a floor of three — three across in a phone’s width'
const LADDER = '4 columns'

/** A phone's width, under the `28rem` band at the tests' root font size. */
const NARROW = 360

/** A width in the middle band, between `28rem` and `44rem`. */
const MIDDLE = 600

/** A width past `44rem`, where the grid draws its ceiling. */
const WIDE = 1100

/** A frame for the browser to lay out a change of width. */
const frame = () => new Promise((settle) => requestAnimationFrame(settle))

/**
 * The box a cell draws. An element that draws no box of its own, as a custom element's host does,
 * is read through to its first child.
 */
function boxOf(element: Element): DOMRect {
  const box = element.getBoundingClientRect()
  if (box.width > 0 || box.height > 0) return box
  const inner = element.firstElementChild
  return inner === null ? box : boxOf(inner)
}

export function gridFloorLaw(shell: string, adapter: MountAdapter): void {
  describe(`Grid keeps at least minColumns across, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The entry at `width`: the cells' boxes and how many share the first row. */
    async function laid(state: string, width: number) {
      mounted = await adapter.mount('Grid', { state })
      mounted.root.style.inlineSize = `${width}px`
      await frame()
      await frame()
      const grid = mounted.root.querySelector('[data-columns]')
      expect(grid, 'the entry draws a Grid').not.toBeNull()
      const cells = [...(grid as Element).children].map(boxOf)
      const first = cells[0] as DOMRect
      const across = cells.filter((cell) => Math.abs(cell.top - first.top) < 1).length
      return { grid: grid as Element, cells, across }
    }

    it('draws two across at a floor of two in a phone’s width, the last cell in its track', async () => {
      const { grid, cells, across } = await laid(FLOOR_TWO, NARROW)
      expect(grid.getAttribute('data-min-columns')).toBe('2')
      expect(across).toBe(2)
      const first = cells[0] as DOMRect
      const last = cells[cells.length - 1] as DOMRect
      expect(Math.abs(last.width - first.width)).toBeLessThan(1)
    })

    it('keeps a lone last cell in its track in the middle band', async () => {
      const { cells, across } = await laid(FLOOR_TWO, MIDDLE)
      expect(across).toBe(2)
      const first = cells[0] as DOMRect
      const last = cells[cells.length - 1] as DOMRect
      expect(Math.abs(last.width - first.width)).toBeLessThan(1)
    })

    it('draws three across at a floor of three in a phone’s width', async () => {
      const { grid, across } = await laid(FLOOR_THREE, NARROW)
      expect(grid.getAttribute('data-min-columns')).toBe('3')
      expect(across).toBe(3)
    })

    it('draws its ceiling where the container has room', async () => {
      expect((await laid(FLOOR_TWO, WIDE)).across).toBe(4)
      mounted?.unmount()
      expect((await laid(FLOOR_THREE, WIDE)).across).toBe(6)
    })

    it('keeps the ladder without a floor', async () => {
      const { grid, across } = await laid(LADDER, NARROW)
      expect(grid.hasAttribute('data-min-columns')).toBe(false)
      expect(across).toBe(1)
    })
  })
}
