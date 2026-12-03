import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter, Mounted } from './run'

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
 */

const FILLS = 'a column that fills — it takes the room the other columns leave'
const SCROLLS = 'scroll — every column keeps its own width and the table pans'

/** The fixture's columns, by key; `subject` is the one that fills. */
const KEYS = ['subject', 'requester', 'status', 'minutes'] as const
const FILL = 'subject'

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
    async function at(state: string, width: number) {
      mounted?.unmount()
      const shown = await adapter.mount('DataTable', { state })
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
  })
}
