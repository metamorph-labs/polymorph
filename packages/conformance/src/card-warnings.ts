import { afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for Card's development warnings (`design/components/card.md`),
 * which every web shell's Card test calls with a mount of its own. A Card
 * warns when its cover covers a control, because the control cannot be
 * reached, and when it sits on another Card's surface or on a ListPage's
 * panelled body, because cards do not nest. The control or the surface is
 * usually several members away, so the law builds each case in the DOM a
 * page would hold.
 */

/** The cases the law mounts. */
export type CardWarningCase = 'covered' | 'linked' | 'nested' | 'panelled' | 'bare'

export interface CardWarningsLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one case.
   *
   * - `covered`: a Card with `href="#card"` and `label="Open card"` holding a
   *   `<button>` that reads `Edit`.
   * - `linked`: the same Card holding a `<p>` that reads `Body`.
   * - `nested`: a Card holding a Card that holds a `<p>` that reads `Body`.
   * - `panelled`: a `<div data-body="panel">` holding a
   *   `<div data-list-page-part="body">` that holds a Card holding a `<p>`
   *   that reads `Body`, as a ListPage draws its panelled body.
   * - `bare`: the same with `data-body="bare"`.
   */
  mount(kind: CardWarningCase): Promise<void>
}

/** Two frames, in which a shell has drawn and run its effects. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

const COVERED = 'a linked card contains interactive content the stretched link covers'
const IN_CARD = 'a Card is inside another Card'
const IN_PANEL = 'a Card is inside a ListPage’s body panel'

export function cardWarningsLaw({ shell, mount }: CardWarningsLaw): void {
  describe(`${shell} Card — its development warnings`, () => {
    beforeAll(installTestTheme)

    let warn: MockInstance | undefined
    afterEach(() => {
      warn?.mockRestore()
      warn = undefined
    })

    /** What the case said through `console.warn`, after its effects ran. */
    async function said(kind: CardWarningCase): Promise<string[]> {
      warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await mount(kind)
      await vi.waitFor(() => expect(document.querySelector('[data-member="card"]')).not.toBeNull())
      await frames()
      return warn.mock.calls.map((call: unknown[]) => call.map(String).join(' '))
    }

    it('warns when a linked card holds a control its cover covers', async () => {
      expect(await said('covered')).toEqual([
        expect.stringMatching(new RegExp(`^polymorph: Card: ${COVERED}`)),
      ])
    })

    it('says nothing for a linked card that holds no control', async () => {
      expect(await said('linked')).toEqual([])
    })

    it('warns once when a Card is inside another Card', async () => {
      expect(await said('nested')).toEqual([
        expect.stringMatching(new RegExp(`^polymorph: Card: ${IN_CARD}`)),
      ])
    })

    it('warns when a Card is inside a ListPage’s panelled body, and not inside a bare one', async () => {
      expect(await said('panelled')).toEqual([
        expect.stringMatching(new RegExp(`^polymorph: Card: ${IN_PANEL}`)),
      ])
      warn?.mockRestore()
      expect(await said('bare')).toEqual([])
    })
  })
}
