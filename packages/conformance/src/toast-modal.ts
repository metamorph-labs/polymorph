import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for a toast raised while a modal surface is open (`design/components/toast.md`, A11y),
 * which every web shell's Toast test calls with mounts of its own. A Dialog or a Drawer hides the
 * page behind it from assistive technology and keeps focus inside itself. A toast raised while it
 * is open is still in the accessibility tree, with the viewport's live regions; it is drawn above
 * the surface, where a press acts on it; F8 moves focus to it and focus stays there; and Escape on
 * it dismisses it. The surface stays open through each of these, and the page behind it stays
 * hidden. Once the surface closes, the toast is on the page again and F8 still reaches it.
 */

export type ToastModalSurface = 'Dialog' | 'Drawer'

export interface ToastModalLaw {
  /** The shell's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** Mounts the shell's toast viewport. */
  mount(): Promise<unknown>
  /** Mounts the shell's Dialog or Drawer, open, with a title, as a page would. */
  surface(kind: ToastModalSurface): Promise<unknown>
  /** Raises a pinned toast through the shell's store, and returns its id. */
  raise(toast: {
    readonly title: string
    readonly action?: { readonly label: string; readonly onClick: () => void }
  }): string
  /** Removes every toast from the shell's store. */
  clear(): void
}

const SURFACE = '[aria-modal="true"]:not([data-state="closed"]):not([hidden])'
const surface = () => document.querySelector<HTMLElement>(SURFACE)
const cards = () =>
  [...document.querySelectorAll<HTMLElement>('[data-member="toast"]')].filter(
    (card) => card.dataset['state'] !== 'closed',
  )
const list = () => document.querySelector<HTMLElement>('[data-toast-part="list"]')
const hidden = (element: Element) => element.closest('[aria-hidden="true"], [inert]') !== null

const describeActive = () => {
  const active = document.activeElement
  if (active === null) return 'nothing'
  if (active === document.body) return 'the body'
  return `<${active.tagName.toLowerCase()}> "${(active.textContent ?? '').trim().slice(0, 40)}"`
}

const sleep = (ms: number) => new Promise((settle) => setTimeout(settle, ms))

export function toastModalLaw(law: ToastModalLaw): void {
  describe(`a toast raised while a modal surface is open in ${law.shell}`, () => {
    const made: HTMLElement[] = []

    beforeAll(installTestTheme)
    afterEach(() => {
      law.clear()
      for (const element of made.splice(0)) element.remove()
    })

    /** Mounts the viewport and the surface beside a page Button, and raises one toast. */
    async function raiseUnder(
      kind: ToastModalSurface,
      onClick: () => void = () => undefined,
    ): Promise<{ page: HTMLButtonElement; card: HTMLElement }> {
      const page = document.createElement('button')
      page.textContent = 'Edit ticket'
      document.body.prepend(page)
      made.push(page)
      await law.mount()
      await law.surface(kind)
      // One library hides the page as the surface mounts, another a frame later.
      await vi.waitFor(() => expect(hidden(page), 'the page behind is not hidden').toBe(true))
      law.raise({ title: 'Ticket archived', action: { label: 'Undo', onClick } })
      const card = await vi.waitFor(() => {
        const [found] = cards()
        expect(found, 'no toast is drawn').toBeDefined()
        return found as HTMLElement
      })
      // The surface's own focus handling and the toast's entrance settle.
      await sleep(300)
      return { page, card }
    }

    const action = (card: HTMLElement) => {
      const button = [...card.querySelectorAll<HTMLElement>('button')].find(
        (each) => each.textContent?.trim() === 'Undo',
      )
      if (button === undefined) throw new Error('the toast has no "Undo" Button')
      return button
    }

    for (const kind of ['Dialog', 'Drawer'] as const) {
      it(`keeps a toast raised under a ${kind} in the accessibility tree, and the page out of it`, async () => {
        const { page, card } = await raiseUnder(kind)
        expect(hidden(action(card)), 'the toast is hidden from assistive technology').toBe(false)
        const region = list()?.closest('[role="region"]')
        expect(region, 'the viewport has no labelled region').toBeTruthy()
        for (const live of region?.querySelectorAll(
          '[aria-live="polite"], [aria-live="assertive"]',
        ) ?? [])
          expect(hidden(live), 'a live region is hidden from assistive technology').toBe(false)
        expect(hidden(page), 'the page behind the surface is in the accessibility tree').toBe(true)
        expect(surface(), `the ${kind} closed`).not.toBeNull()
      })

      it(`draws a toast above a ${kind}, where a press acts on it and the ${kind} stays open`, async () => {
        const undo = vi.fn()
        const { card } = await raiseUnder(kind, undo)
        const button = action(card)
        const box = button.getBoundingClientRect()
        const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        expect(at?.closest('button'), 'the action is not what the pointer finds').toBe(button)
        await userEvent.click(button)
        expect(undo).toHaveBeenCalledTimes(1)
        await sleep(300)
        expect(surface(), `a press on the toast closed the ${kind}`).not.toBeNull()
      })

      it(`moves focus to a toast under a ${kind} with F8, where Escape dismisses it`, async () => {
        await raiseUnder(kind)
        await userEvent.keyboard('{F8}')
        await vi.waitFor(() => expect(document.activeElement, describeActive()).toBe(list()))
        await sleep(200)
        expect(document.activeElement, `focus left the toast: ${describeActive()}`).toBe(list())
        const [card] = cards()
        card?.focus()
        expect(document.activeElement, describeActive()).toBe(card)
        await userEvent.keyboard('{Escape}')
        await vi.waitFor(() => expect(cards()).toHaveLength(0))
        await sleep(300)
        expect(surface(), `Escape on the toast closed the ${kind}`).not.toBeNull()
      })

      it(`puts the toast back on the page when the ${kind} closes`, async () => {
        const { page } = await raiseUnder(kind)
        const inside = [...(surface()?.querySelectorAll<HTMLElement>('button') ?? [])].find(
          (button) => button.closest('[role="region"]') === null,
        )
        inside?.focus()
        await userEvent.keyboard('{Escape}')
        await vi.waitFor(() => expect(surface(), `the ${kind} is still open`).toBeNull())
        await vi.waitFor(() => expect(hidden(page)).toBe(false))
        const [card] = cards()
        expect(card, 'the toast left with the surface').toBeDefined()
        expect(hidden(card as HTMLElement), 'the toast is hidden').toBe(false)
        page.focus()
        await userEvent.keyboard('{F8}')
        await vi.waitFor(() => expect(document.activeElement, describeActive()).toBe(list()))
      })
    }
  })
}
