import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter, Mounted, Override } from './run'

/**
 * The law for how a DataTable's columns meet the width they are given
 * (`design/components/data-table.md`, Columns and overflow). A contract statement cannot state a
 * width, so the law mounts the member's fixture entries through the shell's own adapter and sets
 * the width of the box each rendered into. `conformanceLaw` calls it for every generated shell,
 * and the React shell's law calls it beside its contract statements.
 *
 * With `overflow` at `fit`, the default, a column that `fill`s takes the room the other columns leave,
 * and gives it up before the table pans, down to a floor of two of `--pm-space-10`. Every other
 * column keeps its own width at every width of the box. At `scroll` every column keeps
 * its own width, so the same columns pan at a width where `fit` fits them.
 *
 * A column that states `sm`, `md` or `lg` has content one, two or three of `--pm-space-10` wide
 * at every width of the box.
 *
 * A column with a `hideOrder` leaves a `fit` table that still does not fit, the lowest order
 * first, and comes back when the box has room for it again. The sorted column stays whatever its
 * order, and a table that cannot fit once every such column has left pans. At `scroll` no column
 * leaves.
 *
 * With `columnWidths`, each column but the fill one ends in a separator, a column the reader
 * resized is as wide as they left it, and an arrow moves its edge by two hundredths of the
 * region and reports every width.
 */

const FILLS = 'a column that fills — it takes the room the other columns leave'
const SCROLLS = 'scroll — every column keeps its own width and the table pans'
const STATED = 'stated widths — the requester and the status take widths the system names'
const RESIZES = 'resizable, with the requester as wide as the reader left it'
const LEAVES =
  'columns that leave — the requester, then the status, leave a table with no room for them'

/** The fixture's columns, by key; `subject` is the one that fills. */
const KEYS = ['subject', 'requester', 'status', 'minutes'] as const
const FILL = 'subject'
/** The columns that may leave, in the order they leave. */
const FIRST = 'requester'
const SECOND = 'status'

/** A box wide enough for every column, and one narrower than the least the columns ask for. */
const WIDE = 1400
const NARROW = 320

/** A token's computed length in pixels, read through an element sized by it. */
function tokenPixels(expression: string): number {
  const probe = document.createElement('div')
  probe.style.inlineSize = expression
  document.body.append(probe)
  const length = probe.getBoundingClientRect().width
  probe.remove()
  return length
}

export function dataTableColumnsLaw(shell: string, adapter: MountAdapter): void {
  describe(`DataTable's columns meet the width they are given, in the ${shell} shell`, () => {
    beforeAll(installTestTheme)

    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The entry, mounted in a box `width` pixels wide. */
    async function at(state: string, width: number, overrides?: Record<string, Override>) {
      mounted?.unmount()
      const shown = await adapter.mount('DataTable', { state, ...(overrides ? { overrides } : {}) })
      mounted = shown
      shown.root.style.inlineSize = `${width}px`
      const grid = await vi.waitFor(() => {
        const found = shown.root.querySelector<HTMLTableElement>('table[role="grid"]')
        expect(found, 'the entry draws its grid').not.toBeNull()
        return found as HTMLTableElement
      })
      const port = grid.closest<HTMLElement>('[data-member="table"]') as HTMLElement
      return { box: shown.root, grid, port }
    }

    /** Each column's width, read from its header cell. */
    function columns(grid: HTMLTableElement): Record<string, number> {
      const widths: Record<string, number> = {}
      for (const key of KEYS) {
        const header = grid.querySelector(`[data-column="${key}"]`)?.closest('th')
        expect(header, `the ${key} column has a header`).toBeTruthy()
        widths[key] = (header as HTMLElement).getBoundingClientRect().width
      }
      return widths
    }

    /** Whether the table is wider than the region it is drawn in, so the region pans. */
    const pans = (port: HTMLElement) => port.scrollWidth > port.clientWidth + 0.5

    /** The keys of the columns the table draws, in order, once they have settled to `expected`. */
    async function drawn(box: HTMLElement, expected: readonly string[]): Promise<void> {
      await vi.waitFor(() => {
        const keys = Array.from(box.querySelectorAll('thead [data-column]')).map((header) =>
          header.getAttribute('data-column'),
        )
        expect(keys).toEqual(expected)
      })
    }

    it('gives a fill column the room the others leave, and keeps theirs', async () => {
      const { grid, port } = await at(FILLS, WIDE)
      expect(grid.closest('[data-overflow]')?.getAttribute('data-overflow')).toBe('fit')
      const wide = columns(grid)
      expect(pans(port)).toBe(false)
      expect(grid.getBoundingClientRect().width).toBeCloseTo(port.clientWidth, 0)
      for (const key of KEYS) {
        if (key === FILL) continue
        expect(wide[FILL], `the fill column is narrower than ${key}`).toBeGreaterThan(
          wide[key] as number,
        )
      }
    })

    it('fits a box narrower than its columns’ own widths by giving up the fill column’s room', async () => {
      // The least the columns ask for at each `overflow`, read where both pan.
      const scrolled = await at(SCROLLS, NARROW)
      expect(pans(scrolled.port), 'scroll pans in a narrow box').toBe(true)
      const whole = scrolled.grid.getBoundingClientRect().width
      const own = columns(scrolled.grid)

      const least = await at(FILLS, NARROW)
      expect(pans(least.port), 'fit pans below its floor').toBe(true)
      const floor = least.grid.getBoundingClientRect().width
      expect(floor, 'fit asks for less than scroll').toBeLessThan(whole - 1)
      const shrunk = columns(least.grid)
      expect(
        shrunk[FILL] as number,
        'the fill column keeps its floor, two of --pm-space-10',
      ).toBeGreaterThanOrEqual(tokenPixels('calc(var(--pm-space-10) * 2)') - 0.5)
      for (const key of KEYS) {
        if (key === FILL) continue
        expect(shrunk[key], `${key} keeps its own width`).toBeCloseTo(own[key] as number, 0)
      }

      // Between the two, fit fits and scroll pans.
      const between = Math.round((whole + floor) / 2)
      const fitted = await at(FILLS, between)
      expect(pans(fitted.port), `fit fits ${between}px`).toBe(false)
      const middle = columns(fitted.grid)
      expect(middle[FILL] as number).toBeLessThan(own[FILL] as number)
      for (const key of KEYS) {
        if (key === FILL) continue
        expect(middle[key], `${key} keeps its own width`).toBeCloseTo(own[key] as number, 0)
      }
      const panned = await at(SCROLLS, between)
      expect(pans(panned.port), `scroll pans at ${between}px`).toBe(true)
    })

    it('gives a stated column the width it names, wide or narrow', async () => {
      const named = { requester: 'calc(var(--pm-space-10) * 2)', status: 'var(--pm-space-10)' }
      for (const width of [WIDE, NARROW]) {
        const { grid } = await at(STATED, width)
        for (const [key, expression] of Object.entries(named)) {
          const header = grid.querySelector(`[data-column="${key}"]`)?.closest('th')
          const index = (header as HTMLTableCellElement).cellIndex
          const cell = grid.tBodies[0]?.rows[0]?.cells[index]
          const box = cell?.firstElementChild
          expect(box?.getAttribute('data-width'), `the ${key} column's box`).toBeTruthy()
          expect(
            (box as HTMLElement).getBoundingClientRect().width,
            `${key} at ${width}px`,
          ).toBeCloseTo(tokenPixels(expression), 0)
        }
      }
    })

    it('leaves the columns that may leave in their order, and brings them back with room', async () => {
      // The least the columns ask for in `fit`, read where they pan, and the room a box of a
      // given width gives the table.
      const least = await at(FILLS, NARROW)
      const floor = least.grid.getBoundingClientRect().width
      const own = columns(least.grid)
      const frame = NARROW - least.port.clientWidth
      const box = (room: number) => Math.round(room + frame)
      const first = own[FIRST] as number
      const second = own[SECOND] as number

      const wide = await at(LEAVES, WIDE)
      await drawn(wide.box, KEYS)

      // Room for every column but the first to leave.
      const one = await at(LEAVES, box(floor - first / 2))
      await drawn(one.box, ['subject', 'status', 'minutes'])
      expect(pans(one.port), 'the table fits once the requester has left').toBe(false)

      // Room for neither.
      one.box.style.inlineSize = `${box(floor - first - second / 2)}px`
      await drawn(one.box, ['subject', 'minutes'])
      expect(pans(one.port)).toBe(false)

      // No room even without them: the table pans and clips nothing.
      one.box.style.inlineSize = `${NARROW / 2}px`
      await drawn(one.box, ['subject', 'minutes'])
      expect(pans(one.port), 'a table that cannot fit pans').toBe(true)

      // Room again: they come back in the reverse order.
      one.box.style.inlineSize = `${box(floor - first / 2)}px`
      await drawn(one.box, ['subject', 'status', 'minutes'])
      one.box.style.inlineSize = `${WIDE}px`
      await drawn(one.box, KEYS)
    })

    it('draws a resized column as wide as the reader left it, and a separator on each other one', async () => {
      const { grid } = await at(RESIZES, WIDE)
      const box = grid.querySelector<HTMLElement>('thead [data-column="requester"]')
      expect(box?.getBoundingClientRect().width).toBeCloseTo(240, 0)
      const separators = Array.from(grid.querySelectorAll('thead [role="separator"]'))
      expect(separators.map((separator) => separator.getAttribute('data-resizes'))).toEqual([
        'requester',
        'status',
        'minutes',
      ])
      await vi.waitFor(() => {
        expect(separators[0]?.getAttribute('aria-valuenow')).toBe('240')
      })
    })

    it('moves a column’s edge by two hundredths of the region and reports every width', async () => {
      const calls: unknown[] = []
      const { grid, port } = await at(RESIZES, WIDE, {
        onColumnWidthsChange: (widths: never) => {
          calls.push(widths)
        },
      })
      const separator = grid.querySelector<HTMLElement>('[data-resizes="requester"]')
      expect(separator).not.toBeNull()
      separator?.focus()
      separator?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
      expect(calls).toEqual([{ requester: Math.round(240 + Math.round(port.clientWidth) * 0.02) }])
    })

    it('keeps the sorted column, and leaves none at scroll', async () => {
      const sorted = await at(LEAVES, NARROW, { sort: { key: FIRST, direction: 'asc' } })
      await drawn(sorted.box, ['subject', 'requester', 'minutes'])
      expect(pans(sorted.port)).toBe(true)

      const scrolled = await at(LEAVES, NARROW, { overflow: 'scroll' })
      await drawn(scrolled.box, KEYS)
      expect(pans(scrolled.port)).toBe(true)
    })
  })
}
