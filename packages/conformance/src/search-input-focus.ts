import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MountAdapter, Mounted } from './run'

/**
 * The law for a SearchInput that takes focus as it mounts (`design/components/search-input.md`,
 * Taking focus as it mounts): with `autoFocus` the query field has focus once the member is drawn,
 * and without it the field leaves focus where it was. The contract grammar states focus only for
 * a member that opens, so the law mounts the fixture entries through the shell's own adapter.
 * `conformanceLaw` calls it for every generated shell, and the React shell's law calls it beside
 * its contract statements.
 */

const READY = 'ready to type — it takes focus as it mounts'
const REST = 'no shortcut at all'

export function searchFocusLaw(shell: string, adapter: MountAdapter): void {
  describe(`SearchInput takes focus as it mounts, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The entry's query field. */
    const fieldOf = (shown: Mounted) => {
      const field = shown.root.querySelector<HTMLInputElement>('input[type="search"]')
      expect(field, 'the entry draws a search field').not.toBeNull()
      return field as HTMLInputElement
    }

    it('gives the query field focus with `autoFocus`', async () => {
      mounted = await adapter.mount('SearchInput', { state: READY })
      const field = fieldOf(mounted)
      await vi.waitFor(() => expect(document.activeElement).toBe(field))
    })

    it('leaves focus where it was without it', async () => {
      const before = document.createElement('button')
      before.textContent = 'Before'
      document.body.append(before)
      try {
        before.focus()
        mounted = await adapter.mount('SearchInput', { state: REST })
        fieldOf(mounted)
        await new Promise((settle) => requestAnimationFrame(settle))
        expect(document.activeElement).toBe(before)
      } finally {
        before.remove()
      }
    })
  })
}
