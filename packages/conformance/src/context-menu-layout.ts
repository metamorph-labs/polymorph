import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for where a ContextMenu's surface is laid out (`design/components/context-menu.md`,
 * API: `children`), which every web shell's ContextMenu test calls with a mount of its own. The
 * member wraps its child in a span with no box, and the child lays out as the parent's own child
 * would: in a Grid, a wrapped Card takes the same columns as the Cards beside it.
 */

export interface ContextMenuLayoutLaw {
  /** The shell's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /**
   * Mounts a Grid with `columns` 3, as wide as the desktop page the runner draws, holding three
   * Cards whose text is `One`, `Two` and `Three`, with the second wrapped in a ContextMenu with
   * one command.
   */
  mount(): Promise<unknown>
}

export function contextMenuLayoutLaw(law: ContextMenuLayoutLaw): void {
  describe(`a ContextMenu's surface in a layout in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    it('lays the wrapped child out as the parent’s own child', async () => {
      await law.mount()
      const cards = await vi.waitFor(() => {
        const found = [...document.querySelectorAll<HTMLElement>('[data-member="card"]')]
        expect(found, 'the Grid holds three Cards').toHaveLength(3)
        return found
      })
      const boxes = cards.map((card) => card.getBoundingClientRect())
      const [one, two, three] = boxes as [DOMRect, DOMRect, DOMRect]
      expect(one.width, 'the first Card has no width').toBeGreaterThan(100)
      expect(Math.abs(two.width - one.width), 'the wrapped Card is narrower').toBeLessThan(1)
      expect(Math.abs(three.width - one.width)).toBeLessThan(1)
      expect(two.left, 'the wrapped Card is not in the second column').toBeGreaterThanOrEqual(
        one.right - 1,
      )
      expect(three.left, 'the third Card is not in the third column').toBeGreaterThanOrEqual(
        two.right - 1,
      )
      expect(Math.abs(two.top - one.top), 'the Cards are not in one row').toBeLessThan(1)
      expect(Math.abs(three.top - one.top)).toBeLessThan(1)
    })
  })
}
