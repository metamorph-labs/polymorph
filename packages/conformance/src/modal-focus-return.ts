import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for where focus returns as a modal surface closes
 * (`design/components/dialog.md`, A11y: `focus on-close trigger`), in the two
 * cases a surface's own contract statement does not reach, which every web
 * shell's Dialog test calls with its own adapter:
 *
 * - A field in the body takes focus as it mounts (`autoFocus`). Where focus
 *   was is read as the surface opens, and the field must not be read in place
 *   of the control that opened it.
 * - A ConfirmDialog guards a command in a Menu, as `menu.md` says a
 *   destructive command must. The menu closes as its command runs and takes
 *   the command with it, so focus returns to the Menu's trigger, and not to
 *   the control nearest where the command was.
 *
 * Each surface is opened from the keyboard, because a press does not focus a
 * button in WebKit.
 */

const WAIT = { timeout: 3000, interval: 25 }

export interface ModalFocusReturnLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

/** The button in `root` that a person reads as `label`. */
function button(root: HTMLElement, label: string): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>('button')].find(
    (element) => element.textContent?.trim() === label,
  )
  if (found === undefined) throw new Error(`no button reads "${label}"`)
  return found
}

/** Waits until focus is inside the open panel of `member`, and returns the panel. */
async function focusIn(member: string): Promise<HTMLElement> {
  return vi.waitFor(() => {
    const panel = document.querySelector<HTMLElement>(
      `[data-member="${member}"][aria-modal="true"]`,
    )
    expect(panel, `the ${member} is not open`).not.toBeNull()
    expect(panel?.contains(document.activeElement), `focus is not in the ${member}`).toBe(true)
    return panel as HTMLElement
  }, WAIT)
}

/**
 * Waits until the open surface has hidden `outside`, a control on the page behind it. A modal
 * surface hides the rest of the page once it has set up, which a Zag machine does a frame after
 * the surface opens, and it handles Escape from then on.
 */
async function hidden(outside: HTMLElement): Promise<void> {
  await vi.waitFor(
    () =>
      expect(
        outside.closest('[inert], [aria-hidden="true"]'),
        'the page behind the surface is not hidden',
      ).not.toBeNull(),
    WAIT,
  )
}

export function modalFocusReturnLaw({ shell, adapter }: ModalFocusReturnLaw): void {
  describe(`${shell} — focus returns to the control a modal surface was opened from`, () => {
    beforeAll(installTestTheme)

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
    })

    it('returns it to the opener when a field in the body took focus as it mounted', async () => {
      const { root, unmount } = await adapter.mount('Dialog', {
        state: 'opened by the application — a field takes focus as it mounts',
      })
      unmounts.push(unmount)
      const opener = button(root, 'Rename the label')
      opener.focus()
      await userEvent.keyboard('{Enter}')
      const panel = await focusIn('dialog')
      await vi.waitFor(
        () =>
          expect(document.activeElement?.tagName, 'the field does not have focus').toBe('INPUT'),
        WAIT,
      )
      expect(panel.contains(document.activeElement)).toBe(true)
      await hidden(opener)

      await userEvent.keyboard('{Escape}')
      await vi.waitFor(() => expect(document.activeElement).toBe(opener), WAIT)
    })

    it('returns it to the trigger of the Menu whose command opened a ConfirmDialog', async () => {
      const { root, unmount } = await adapter.mount('ConfirmDialog', {
        state: 'opened from a menu command — focus returns to the menu’s trigger',
      })
      unmounts.push(unmount)
      const trigger = button(root, 'Label actions')
      trigger.focus()
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => {
        const menu = document.querySelector('[role="menu"]')
        expect(menu, 'the menu is not open').not.toBeNull()
        expect(menu?.textContent).toContain('Delete')
        // A Zag menu takes focus a frame after it opens, and its keys act from then on.
        expect(menu?.contains(document.activeElement), 'focus is not in the menu').toBe(true)
      }, WAIT)
      // The first command is highlighted as the menu opens from the keyboard, so Delete is the next.
      await userEvent.keyboard('{ArrowDown}')
      await vi.waitFor(() => {
        const active = document.querySelector<HTMLElement>(
          '[role="menuitem"][data-highlighted], [role="menuitem"]:focus',
        )
        expect(active?.textContent).toContain('Delete')
      }, WAIT)
      await userEvent.keyboard('{Enter}')
      await focusIn('confirm-dialog')
      await hidden(trigger)

      await userEvent.keyboard('{Escape}')
      await vi.waitFor(() => {
        expect(
          document.querySelector('[data-member="confirm-dialog"][aria-modal="true"]'),
        ).toBeNull()
        expect(document.activeElement).toBe(trigger)
      }, WAIT)
    })
  })
}
