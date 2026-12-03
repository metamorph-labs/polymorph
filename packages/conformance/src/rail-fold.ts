import { getByRole } from '@testing-library/dom'
import { cdp, page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { NO_MEDIA_EMULATION } from './engines'
import type { MountAdapter } from './run'

/**
 * The law for AppShell's rail folding and opening (`design/archetypes/app-shell.md`, Motion: the
 * `appshell.sidebar` binding, `collapse` in persistent mode), which every web renderer calls with
 * its own adapter. The contract grammar has no motion statement, so the law is written here.
 *
 * Folding, a row's words fade out over half the column's move while the row keeps its open
 * layout, and then the column narrows and the glyph moves to its folded place with it. Opening,
 * the column widens with the glyph, and the words fade in over the last half of its move. A rail
 * drawn folded or open does not move. Under reduced motion the words still fade, and the column
 * and the glyph jump.
 *
 * A row may be drawn anew when the rail folds or opens, so the law reads the row after the press.
 * It reads the animations from the computed style, which keeps an animation's name and timing
 * after it has played, so the law holds however loaded the machine is.
 */
export interface RailFoldLaw {
  /** The renderer's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** The renderer's mount adapter. */
  readonly adapter: MountAdapter
}

const OPEN = 'grouped rail, with the user at its foot'
const FOLDED = 'grouped rail, collapsed — titles gone, names kept'

/** A row with no count, so its words are its label alone. */
const NAME = 'Archive'

/** Above the drawer breakpoint (48rem), where the rail folds. */
const WIDE = 1280

/**
 * Chromium's DevTools session, which the Playwright provider hands a test; its type comes with
 * the provider's Node types, which this package does not load.
 */
const devtools = () =>
  cdp() as unknown as { send(method: string, params: Record<string, unknown>): Promise<unknown> }

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** A computed time in milliseconds: `0.12s` or `120ms`. */
const ms = (value: string) => (value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000)

const style = (element: Element) => getComputedStyle(element)

/** The row named `NAME`, and its words: the element in it that holds the name alone. */
function row(shell: HTMLElement): { row: HTMLElement; words: HTMLElement } {
  const found = getByRole(shell, 'button', { name: NAME })
  const words = [...found.querySelectorAll<HTMLElement>('*')].find(
    (element) => element.childElementCount === 0 && element.textContent === NAME,
  )
  if (words === undefined) throw new Error(`the ${NAME} row draws no words`)
  return { row: found, words }
}

export function railFoldLaw({ shell, adapter }: RailFoldLaw): void {
  describe(`${shell} AppShell — the rail folding and opening`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    beforeEach(async () => {
      await page.viewport(WIDE, 800)
    })

    afterEach(() => {
      unmount?.()
      unmount = undefined
    })

    async function draw(state: string): Promise<HTMLElement> {
      const mounted = await adapter.mount('AppShell', { state })
      unmount = mounted.unmount
      const found = mounted.root.querySelector<HTMLElement>('[data-member="app-shell"]')
      expect(found, 'the entry draws an AppShell').not.toBeNull()
      return found as HTMLElement
    }

    async function press(frameOf: HTMLElement, label: string, folded: boolean): Promise<void> {
      await userEvent.click(getByRole(frameOf, 'button', { name: label }))
      await vi.waitFor(() => expect(frameOf.hasAttribute('data-collapsed')).toBe(folded))
      await frame()
    }

    it('draws a folded rail and an open one without moving either', async () => {
      for (const state of [OPEN, FOLDED]) {
        const drawn = await draw(state)
        await frame()
        await frame()
        const { row: found, words } = row(drawn)
        expect(style(found).animationName, state).toBe('none')
        expect(style(words).animationName, state).toBe('none')
        unmount?.()
        unmount = undefined
      }
    })

    it('fades the words out, then narrows the column and moves the glyph with it', async () => {
      const drawn = await draw(OPEN)
      await press(drawn, 'Collapse sidebar', true)
      const { row: found, words } = row(drawn)

      const column = style(drawn)
      const move = ms(column.transitionDuration)
      expect(move).toBeGreaterThan(0)

      expect(style(words).animationName).toContain('shell-words-out')
      const fade = ms(style(words).animationDuration)
      expect(fade, 'the words fade over half the move').toBeCloseTo(move / 2, 3)
      expect(ms(column.transitionDelay), 'the column waits for the words').toBe(fade)
      expect(style(found).animationName).toContain('shell-glyph-fold')
      expect(ms(style(found).animationDelay), 'the glyph waits for the words').toBe(fade)
      expect(ms(style(found).animationDuration)).toBe(move)
      expect(style(found).animationTimingFunction).toBe(column.transitionTimingFunction)
    })

    it('widens the column with the glyph, and fades the words in over its last half', async () => {
      const drawn = await draw(FOLDED)
      await press(drawn, 'Expand sidebar', false)
      const { row: found, words } = row(drawn)

      const column = style(drawn)
      const move = ms(column.transitionDuration)
      expect(move).toBeGreaterThan(0)
      expect(ms(column.transitionDelay)).toBe(0)
      expect(style(found).animationName).toContain('shell-glyph-open')
      expect(ms(style(found).animationDuration)).toBe(move)
      expect(style(found).animationTimingFunction).toBe(column.transitionTimingFunction)

      expect(style(words).animationName).toContain('shell-words-in')
      expect(ms(style(words).animationDelay), 'the words wait for half the move').toBeCloseTo(
        move / 2,
        3,
      )
      expect(ms(style(words).animationDuration)).toBeCloseTo(move / 2, 3)
    })

    it.skipIf(NO_MEDIA_EMULATION)(
      'fades the words under reduced motion, and the column and the glyph jump',
      async () => {
        await devtools().send('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        })
        try {
          const drawn = await draw(OPEN)
          await press(drawn, 'Collapse sidebar', true)
          const { row: found, words } = row(drawn)
          expect(style(words).animationName).toContain('shell-words-out')
          expect(ms(style(words).animationDuration)).toBeGreaterThan(0)
          // A step at the start of the move: the value jumps to its end when the move starts.
          const jump = /^(step-start|steps\(1, (start|jump-start)\))$/
          expect(style(drawn).transitionTimingFunction).toMatch(jump)
          expect(style(found).animationTimingFunction).toMatch(jump)
        } finally {
          await devtools().send('Emulation.setEmulatedMedia', { features: [] })
        }
      },
    )
  })
}
