import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { harness } from './harness'
import type { MountAdapter } from './run'

/**
 * The law for a modal surface's body that scrolls (`design/components/dialog.md`,
 * A11y; `drawer.md` and `popover.md`, whose sheet takes Dialog's rule), which
 * every web shell's Dialog test calls with its own adapter. A region that
 * scrolls must be reachable from the keyboard, or a reader who cannot point
 * cannot read past its first screen. So a body is a tab stop while it
 * overflows, a group named by the surface's name, and a body that fits is not
 * a stop, as CodeBlock's, ScrollArea's and ArtifactPane's regions are. The rule
 * does not depend on what the body holds: a field near the top does not bring
 * the text below the last one into reach.
 *
 * The law mounts each member's states fixture entry with a long body, and for
 * Dialog and Drawer one with a short body, opens the surface from its trigger,
 * and reads the body.
 */

const WAIT = { timeout: 3000, interval: 25 }

/** Below the sheet presentation's `30rem`, where a Popover with `presentation="sheet"` is a sheet. */
const PHONE = { width: 420, height: 800 }

/** The test project's own viewport, restored after a surface that needs a phone's. */
const DESKTOP = { width: 1280, height: 800 }

interface Opened {
  /** The surface's panel, which focus moves into as it opens. */
  readonly panel: HTMLElement
  readonly body: HTMLElement
  /** The surface's accessible name, which the body takes. */
  readonly name: string
}

interface Surface {
  readonly member: 'Dialog' | 'Drawer' | 'Popover'
  /** The fixture entry whose body is longer than the window. */
  readonly long: string
  /** The fixture entry whose body fits. */
  readonly short?: string
  /** The viewport the surface needs, when it is not the project's. */
  readonly viewport?: { width: number; height: number }
  /** The open surface's body and name, or an error while it is not in the page. */
  readonly find: () => Opened
}

/** A Dialog's or a Drawer's panel, its body part and its title. */
function modal(member: 'dialog' | 'drawer'): () => Opened {
  return () => {
    const panel = document.querySelector<HTMLElement>(`[data-member="${member}"][role="dialog"]`)
    if (panel === null) throw new Error(`the ${member} is not open`)
    const body = panel.querySelector<HTMLElement>('[data-dialog-part="body"]')
    if (body === null) throw new Error(`the ${member} draws no body`)
    return { panel, body, name: panel.querySelector('h2')?.textContent?.trim() ?? '' }
  }
}

/** A Popover's sheet: the member's own element is the body, inside the named sheet. */
function sheet(): Opened {
  const body = document.querySelector<HTMLElement>('[data-member="popover"]')
  const panel = body?.closest<HTMLElement>('[role="dialog"]')
  if (body === null || panel === null || panel === undefined) {
    throw new Error('the popover is not open as a sheet')
  }
  return { panel, body, name: harness.nameOf(panel) }
}

const SURFACES: readonly Surface[] = [
  {
    member: 'Dialog',
    long: 'scrolling body — header and footer stay put',
    short: 'plain',
    find: modal('dialog'),
  },
  {
    member: 'Drawer',
    long: 'scrolling body — the header and the footer stay put',
    short: 'start — the other inline edge',
    find: modal('drawer'),
  },
  {
    member: 'Popover',
    long: 'a sheet whose text scrolls — below 30rem',
    viewport: PHONE,
    find: sheet,
  },
]

export interface ScrollBodyLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

export function scrollBodyLaw({ shell, adapter }: ScrollBodyLaw): void {
  for (const { member, long, short, viewport, find } of SURFACES) {
    describe(`${shell} ${member} — a body that scrolls is reachable from the keyboard`, () => {
      beforeAll(installTestTheme)

      const unmounts: (() => void)[] = []
      afterEach(async () => {
        for (const unmount of unmounts.splice(0)) unmount()
        if (viewport !== undefined) await page.viewport(DESKTOP.width, DESKTOP.height)
      })

      /** Mounts an entry and opens the surface from the first control in it, its trigger. */
      async function open(state: string): Promise<Opened> {
        if (viewport !== undefined) await page.viewport(viewport.width, viewport.height)
        const { root, unmount } = await adapter.mount(member, { state })
        unmounts.push(unmount)
        const trigger = root.querySelector<HTMLElement>('button')
        if (trigger === null) throw new Error(`the ${member} entry "${state}" has no trigger`)
        await userEvent.click(trigger)
        return vi.waitFor(find, WAIT)
      }

      it('makes a body that overflows a tab stop, named as the surface is, that the keys scroll', async () => {
        const { panel, body, name } = await open(long)
        await vi.waitFor(() => {
          expect(body.scrollHeight, 'the body does not overflow').toBeGreaterThan(body.clientHeight)
          expect(body.tabIndex, 'the body is not a tab stop').toBe(0)
        }, WAIT)
        expect(body.getAttribute('role')).toBe('group')
        expect(name).not.toBe('')
        expect(harness.nameOf(body)).toBe(name)

        // A Zag machine moves focus into the panel after the panel opens, so the law focuses the
        // body only once focus is in the panel, or the move would take focus from the body.
        await vi.waitFor(
          () =>
            expect(panel.contains(document.activeElement), 'focus is not in the panel').toBe(true),
          WAIT,
        )
        body.focus()
        expect(document.activeElement).toBe(body)
        await userEvent.keyboard('{PageDown}')
        await vi.waitFor(() => expect(body.scrollTop).toBeGreaterThan(0), WAIT)
      })

      if (short !== undefined) {
        it('leaves a body that fits out of the tab order', async () => {
          const { body } = await open(short)
          // The body is measured once it is laid out, so the law waits for the panel to settle.
          await new Promise((resolve) => setTimeout(resolve, 300))
          expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight)
          expect(body.hasAttribute('tabindex')).toBe(false)
          expect(body.hasAttribute('role')).toBe(false)
        })
      }
    })
  }
}
