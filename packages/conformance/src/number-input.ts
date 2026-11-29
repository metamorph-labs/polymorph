import { afterEach, describe, expect, it, vi } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for a figure inserted whole into NumberInput (`design/components/number-input.md`, The
 * text): a figure written the way the field's locale writes it commits as its number, and a figure
 * written another locale's way is refused and reported as nothing, never as another number. A
 * contract statement carries no text, so the law mounts the member's fixture entry through the
 * shell's own adapter, with a spy in `onChange`, inserts the text as the browser's own editing
 * does (`document.execCommand('insertText')`), lets the field take it, and presses Enter, which
 * commits. The page is in the test browser's American English, except where the law sets the
 * browser's language once the field is drawn. `conformanceLaw` calls it for every generated shell, and the React shell's
 * law calls it beside its contract statements.
 */

const REST = 'rest md'

/** Resolves after `count` animation frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
}

export function numberPasteLaw(shell: string, adapter: MountAdapter): void {
  describe(`NumberInput takes a pasted figure, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The field, with a spy in `onChange`. */
    async function field() {
      const onChange = vi.fn()
      mounted = await adapter.mount('NumberInput', { state: REST, overrides: { onChange } })
      const input = mounted.root.querySelector('input:not([type="hidden"])') as HTMLInputElement
      return { onChange, input }
    }

    /** Inserts `text` whole, lets the field take it, then presses Enter, which commits. */
    async function insert(input: HTMLInputElement, text: string) {
      input.focus()
      document.execCommand('insertText', false, text)
      // The field takes the text in its own update; a commit in the same task would read what
      // the field held before.
      await frames(2)
      const shown = input.value
      await harness.keyboard('{Enter}')
      return shown
    }

    it('commits a figure written with its grouping and its fraction', async () => {
      const { onChange, input } = await field()
      const shown = await insert(input, '1,234.50')
      await vi.waitFor(() =>
        expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(1234.5),
      )
    })

    it('commits a figure written the way the browser’s language writes it', async () => {
      const own = Object.getOwnPropertyDescriptor(Navigator.prototype, 'language')
      if (own === undefined) throw new Error('the browser has no navigator.language')
      Object.defineProperty(navigator, 'language', { configurable: true, get: () => 'de-DE' })
      try {
        const { onChange, input } = await field()
        // The browser says its language changed once the field is drawn, which React Aria hears
        // only while a field that reads it is mounted.
        window.dispatchEvent(new Event('languagechange'))
        await frames(2)
        const shown = await insert(input, '1.234,50')
        await vi.waitFor(() =>
          expect(onChange, `the field showed "${shown}"`).toHaveBeenLastCalledWith(1234.5),
        )
      } finally {
        delete (navigator as { language?: string }).language
        window.dispatchEvent(new Event('languagechange'))
      }
    })

    it('never reports a figure written another way as another number', async () => {
      const { onChange, input } = await field()
      const shown = await insert(input, '1.234,50')
      await frames(3)
      expect(onChange.mock.calls, `the field showed "${shown}"`).toEqual([])
    })
  })
}
