import { getByRole, queryByRole } from '@testing-library/dom'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter, Override } from './run'

/**
 * The law for a resizable AppShell's rail (`design/archetypes/app-shell.md`, The rail's handle),
 * which every web shell's AppShell test calls with its own adapter. The contract states the
 * handle's role, its values and its keys; a width, a drag, the click a drag's release makes and
 * a controlled shell are no contract statement, so the law reads them here.
 *
 * A drag on the handle sets the rail's width and the edge follows the pointer, with no easing
 * while it moves, within the rail's bounds. A press folds the rail and opens it again, and the
 * click a drag's release makes does neither. A controlled shell hears `onCollapsedChange` and
 * stays where its caller holds it. A shell without `resizable` draws no handle, and a window
 * below the drawer breakpoint draws none either.
 */

const RESIZABLE = 'resizable — a handle on the rail’s edge, which a drag widens and a press folds'
const PLAIN = 'grouped rail, with the user at its foot'

/** Above the drawer breakpoint (48rem), where the rail is a column of the frame, and below it. */
const WIDE = 1280
const PHONE = 600

export interface AppShellResizeLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const width = (element: Element) => element.getBoundingClientRect().width

/** A pointer event on the handle, at `x` across the window, from the primary button. */
const pointer = (type: string, x: number) =>
  new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    button: 0,
    clientX: x,
    clientY: 200,
  })

/** The handle's end edge in the window: where a drag on it starts. */
const edge = (handle: Element) => {
  const box = handle.getBoundingClientRect()
  return box.left + box.width / 2
}

/** Waits for the next frame, so a width the member wrote is drawn. */
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** How long a fold or an opening may take to reach its width: the words' fade, then the column. */
const SETTLE = 3000

export function appShellResizeLaw({ shell, adapter }: AppShellResizeLaw): void {
  describe(`${shell} AppShell — the rail's handle`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    beforeEach(async () => {
      await page.viewport(WIDE, 800)
    })

    afterEach(async () => {
      unmount?.()
      unmount = undefined
      await page.viewport(WIDE, 800)
    })

    async function draw(state: string, overrides?: Record<string, Override>) {
      const mounted = await adapter.mount('AppShell', {
        state,
        ...(overrides === undefined ? {} : { overrides }),
      })
      unmount = mounted.unmount
      const root = mounted.root.querySelector<HTMLElement>('[data-member="app-shell"]')
      expect(root, 'the entry draws an AppShell').not.toBeNull()
      const shellRoot = root as HTMLElement
      const rail = shellRoot.querySelector<HTMLElement>(':scope > nav') as HTMLElement
      return { root: shellRoot, rail }
    }

    /** The handle, once the engine has written its value. */
    async function handleOf(root: HTMLElement): Promise<HTMLElement> {
      const found = getByRole(root, 'separator', { name: 'Resize sidebar' })
      await vi.waitFor(() => expect(found.getAttribute('aria-valuenow')).not.toBeNull())
      return found
    }

    it('draws no handle without `resizable`, and one named and valued with it', async () => {
      const plain = await draw(PLAIN)
      expect(queryByRole(plain.root, 'separator')).toBeNull()
      unmount?.()
      unmount = undefined

      const { root, rail } = await draw(RESIZABLE)
      const handle = await handleOf(root)
      expect(handle.getAttribute('aria-orientation')).toBe('vertical')
      expect(handle.getAttribute('aria-controls')).toBe(rail.id)
      const now = Number(handle.getAttribute('aria-valuenow'))
      expect(now).toBe(Math.round(width(rail)))
      expect(Number(handle.getAttribute('aria-valuemin'))).toBeLessThan(now)
      expect(Number(handle.getAttribute('aria-valuemax'))).toBeGreaterThan(now)
    })

    it('draws no handle below the drawer breakpoint', async () => {
      const { root } = await draw(RESIZABLE)
      await handleOf(root)
      await page.viewport(PHONE, 800)
      await vi.waitFor(() => expect(queryByRole(root, 'separator')).toBeNull())
    })

    it('follows a drag with the rail’s edge, eases nothing while it moves, and keeps the width', async () => {
      const { root, rail } = await draw(RESIZABLE)
      const handle = await handleOf(root)
      const before = width(rail)
      const x = edge(handle)

      handle.dispatchEvent(pointer('pointerdown', x))
      handle.dispatchEvent(pointer('pointermove', x + 60))
      await vi.waitFor(() => {
        expect(root.hasAttribute('data-resizing')).toBe(true)
        expect(handle.getAttribute('data-state')).toBe('dragging')
      })
      expect(getComputedStyle(root).transitionProperty).toBe('none')
      await vi.waitFor(() => expect(width(rail)).toBeCloseTo(before + 60, 0))

      handle.dispatchEvent(pointer('pointerup', x + 60))
      // The release's click: a drag's, which neither folds nor opens the rail.
      handle.click()
      await vi.waitFor(() => {
        expect(root.hasAttribute('data-resizing')).toBe(false)
        expect(handle.hasAttribute('data-state')).toBe(false)
      })
      await frame()
      expect(root.hasAttribute('data-collapsed')).toBe(false)
      expect(width(rail)).toBeCloseTo(before + 60, 0)
      await vi.waitFor(() =>
        expect(Number(handle.getAttribute('aria-valuenow'))).toBe(Math.round(width(rail))),
      )
    })

    it('holds a drag within the rail’s bounds', async () => {
      const { root, rail } = await draw(RESIZABLE)
      const handle = await handleOf(root)
      const least = Number(handle.getAttribute('aria-valuemin'))
      const most = Number(handle.getAttribute('aria-valuemax'))
      const x = edge(handle)

      handle.dispatchEvent(pointer('pointerdown', x))
      handle.dispatchEvent(pointer('pointermove', x - 1000))
      await vi.waitFor(() => expect(Math.round(width(rail))).toBe(least))
      handle.dispatchEvent(pointer('pointermove', x + 1000))
      await vi.waitFor(() => expect(Math.round(width(rail))).toBe(most))
      handle.dispatchEvent(pointer('pointerup', x + 1000))
      await vi.waitFor(() => expect(root.hasAttribute('data-resizing')).toBe(false))
    })

    it('folds the rail on a press, opens it on the next, and keeps the width it was given', async () => {
      const { root, rail } = await draw(RESIZABLE)
      const handle = await handleOf(root)
      const before = width(rail)
      const x = edge(handle)
      // The move is drawn before the release, as a reader's drag is, so the column does not ease.
      handle.dispatchEvent(pointer('pointerdown', x))
      handle.dispatchEvent(pointer('pointermove', x + 40))
      await vi.waitFor(() => expect(root.hasAttribute('data-resizing')).toBe(true))
      handle.dispatchEvent(pointer('pointerup', x + 40))
      await vi.waitFor(() => {
        expect(root.hasAttribute('data-resizing')).toBe(false)
        expect(width(rail)).toBeCloseTo(before + 40, 0)
      })
      const given = Math.round(width(rail))

      await userEvent.click(handle)
      await vi.waitFor(() => expect(root.hasAttribute('data-collapsed')).toBe(true))
      // The fold's own motion plays, so the column eases to the folded width, and the handle's
      // value follows the rail as it is drawn.
      expect(getComputedStyle(root).transitionProperty).not.toBe('none')
      await vi.waitFor(
        () => {
          const now = Number(handle.getAttribute('aria-valuenow'))
          expect(now).toBeLessThan(given)
          expect(now).toBe(Math.round(width(rail)))
          expect(handle.getAttribute('aria-valuemin')).toBe(String(now))
        },
        { timeout: SETTLE },
      )

      await userEvent.click(handle)
      await vi.waitFor(() => expect(root.hasAttribute('data-collapsed')).toBe(false))
      await vi.waitFor(() => expect(Math.round(width(rail))).toBe(given), { timeout: SETTLE })
    })

    it('folds and opens the rail with Enter, and a key that widens a folded rail opens it', async () => {
      const { root } = await draw(RESIZABLE)
      const handle = await handleOf(root)
      handle.focus()
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(root.hasAttribute('data-collapsed')).toBe(true))
      await userEvent.keyboard('{ArrowLeft}')
      await frame()
      expect(root.hasAttribute('data-collapsed')).toBe(true)
      await userEvent.keyboard('{ArrowRight}')
      await vi.waitFor(() => expect(root.hasAttribute('data-collapsed')).toBe(false))
      expect(document.activeElement).toBe(handle)
    })

    it('tells a controlled shell, which stays where its caller holds it', async () => {
      const calls: boolean[] = []
      const { root } = await draw(RESIZABLE, {
        collapsed: false,
        onCollapsedChange: (next: never) => {
          calls.push(next)
        },
      })
      const handle = await handleOf(root)
      await userEvent.click(handle)
      await vi.waitFor(() => expect(calls).toEqual([true]))
      await frame()
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })
  })
}
