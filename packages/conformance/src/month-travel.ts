import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { Mounted, MountAdapter } from './run'

/**
 * The law for a calendar's month change (`design/components/calendar.md`, Motion: the
 * `calendar.month` binding, which animates the entrance only), which every web renderer calls
 * with its own adapter. The contract grammar has no motion statement, so the law is written here.
 *
 * A press on the next or previous month replaces the grid in place: the old month's grid leaves
 * at once, with no exit, and the calendar draws one grid, the new month's, which plays the
 * recipe's entrance from the direction of travel. The entrance is read from the grid's computed
 * `animation-name`, which stays after the animation has played, so the law holds however loaded
 * the machine is.
 */
export interface MonthTravelLaw {
  /** The renderer's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** The renderer's mount adapter. */
  readonly adapter: MountAdapter
}

/** The header's two month buttons, previous then next, beside the live month title. */
function monthButtons(root: HTMLElement): { previous: HTMLElement; next: HTMLElement } {
  const title = root.querySelector('[aria-live="polite"]')
  const buttons = [...(title?.parentElement?.querySelectorAll<HTMLElement>('button') ?? [])]
  const [previous, next] = [buttons[0], buttons.at(-1)]
  if (previous === undefined || next === undefined || previous === next) {
    throw new Error('the calendar draws no previous and next month buttons')
  }
  return { previous, next }
}

const grids = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('table')]

export function monthTravelLaw(law: MonthTravelLaw): void {
  describe(`a calendar's month change in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    let mounted: Mounted | undefined
    afterEach(() => {
      mounted?.unmount()
      mounted = undefined
    })

    /** Presses `which` and returns the one grid drawn after it, once the old one has gone. */
    async function travel(root: HTMLElement, which: 'previous' | 'next'): Promise<HTMLElement> {
      const [old] = grids(root)
      await userEvent.click(monthButtons(root)[which])
      return vi.waitFor(() => {
        const drawn = grids(root)
        expect(drawn).toHaveLength(1)
        expect(drawn[0]).not.toBe(old)
        expect(old?.isConnected).toBe(false)
        return drawn[0] as HTMLElement
      })
    }

    it('replaces the old month at once and enters the new one from the direction of travel', async () => {
      mounted = await law.adapter.mount('Calendar', { state: 'month with selection' })
      const root = mounted.root
      await vi.waitFor(() => expect(grids(root)).toHaveLength(1))

      const next = await travel(root, 'next')
      expect(next.getAttribute('data-travel')).toBe('next')
      expect(getComputedStyle(next).animationName).toContain('calendar-grid-next')

      const previous = await travel(root, 'previous')
      expect(previous.getAttribute('data-travel')).toBe('previous')
      expect(getComputedStyle(previous).animationName).toContain('calendar-grid-previous')
    })
  })
}
