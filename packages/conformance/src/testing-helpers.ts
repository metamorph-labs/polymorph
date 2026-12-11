import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  accessibilityFaults,
  installTestTheme,
  overlayClosedBy,
  overlayOpenedBy,
  resetToasts,
} from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The testing entry's helpers (`@polymorph/engine/testing`) against each web framework's members,
 * which every vocabulary's `testing-helpers` test calls with its own adapter and toast store. The
 * helpers read the page, not a framework, and this law holds that they read each framework's
 * overlays and toasts the way a consumer's test meets them: a Dialog and a Menu open and close
 * with the framework's own timing, a toast store is the framework's own, and axe reads the
 * framework's markup with an overlay open.
 *
 * Each overlay is opened from the keyboard, because a press does not focus a button in WebKit.
 */

const WAIT = { timeout: 3000, interval: 25 }

/** Rules that ask what a whole page has. The law mounts members, not pages. */
const FRAGMENT = { skip: ['region', 'page-has-heading-one'] }

export interface TestingHelpersLaw {
  /** The framework's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The framework's mount adapter. */
  readonly adapter: MountAdapter
  /** Mounts the framework's toast viewport. */
  mountToasts(): Promise<unknown>
  /** Raises a toast that stays until it is dismissed, through the framework's store. */
  raise(title: string): void
}

/** The button in `root` whose accessible name is `label`. */
function button(root: HTMLElement, label: string): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>('button')].find(
    (element) =>
      element.getAttribute('aria-label') === label || element.textContent?.trim() === label,
  )
  if (found === undefined) throw new Error(`no button reads "${label}"`)
  return found
}

const cards = () => document.querySelectorAll('[data-member="toast"]')

export function testingHelpersLaw(law: TestingHelpersLaw): void {
  describe(`${law.shell} — the testing entry's helpers`, () => {
    beforeAll(installTestTheme)

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
      resetToasts()
    })

    it('overlayOpenedBy returns the Dialog once it holds focus, and overlayClosedBy the trigger', async () => {
      const { root, unmount } = await law.adapter.mount('Dialog', { state: 'plain' })
      unmounts.push(unmount)
      const trigger = button(root, 'Open')
      trigger.focus()

      const dialog = await overlayOpenedBy(() => userEvent.keyboard('{Enter}'))
      expect(dialog.getAttribute('role')).toBe('dialog')
      expect(dialog.contains(document.activeElement)).toBe(true)

      const focused = await overlayClosedBy(() => userEvent.keyboard('{Escape}'))
      expect(focused).toBe(trigger)
    })

    it('overlayOpenedBy returns the Menu once it holds focus, and overlayClosedBy the trigger', async () => {
      const { root, unmount } = await law.adapter.mount('Menu', {
        state: 'closed — the trigger is all there is',
      })
      unmounts.push(unmount)
      const trigger = button(root, 'Actions')
      trigger.focus()

      const menu = await overlayOpenedBy(() => userEvent.keyboard('{Enter}'))
      expect(menu.getAttribute('role')).toBe('menu')
      expect(menu.textContent).toContain('Assign to me')

      const focused = await overlayClosedBy(() => userEvent.keyboard('{Escape}'))
      expect(focused).toBe(trigger)
    })

    it('accessibilityFaults reads an open Dialog and the page it hides with no fault', async () => {
      const { root, unmount } = await law.adapter.mount('Dialog', { state: 'described' })
      unmounts.push(unmount)
      button(root, 'Open').focus()
      await overlayOpenedBy(() => userEvent.keyboard('{Enter}'))

      expect(await accessibilityFaults(document.body, FRAGMENT)).toEqual([])
    })

    it('resetToasts takes every card off the viewport, and the store raises again after', async () => {
      await law.mountToasts()
      law.raise('Saved')
      law.raise('Could not send')
      await vi.waitFor(() => expect(cards()).toHaveLength(2), WAIT)

      resetToasts()
      await vi.waitFor(() => expect(cards()).toHaveLength(0), WAIT)

      law.raise('Saved again')
      await vi.waitFor(() => expect(cards()).toHaveLength(1), WAIT)
    })
  })
}
