import { afterEach, describe, expect, it } from 'vitest'

import type { MountAdapter, Mounted } from './run'

/**
 * The law for where a Hero's picture sits (`design/components/hero.md`, The media): beside the
 * text, at the end side, in a Hero at least `48rem` wide that opens at the start; under the
 * actions in a narrower Hero and in a centred Hero at every width; and a Hero without media keeps
 * no text or media part. A contract statement cannot state a position, so the law mounts the
 * fixture entries through the shell's own adapter and lays the box they render into out at a
 * width. `conformanceLaw` calls it for every generated shell, and the React shell's law calls it
 * beside its contract statements.
 */

const BESIDE = 'with media — the picture beside the text, under it where the Hero is narrow'
const CENTRED = 'centered, with media — the picture under the text at every width'
const PLAIN = 'opening moment'

/** A width well past the `48rem` threshold at every root font size the tests use. */
const WIDE = 1100

/** A phone's width. */
const NARROW = 360

/** A frame for the browser to lay out a change of width and to load the data URI picture. */
const frame = () => new Promise((settle) => requestAnimationFrame(settle))

export function heroMediaLaw(shell: string, adapter: MountAdapter): void {
  describe(`Hero sets its picture beside the text or under it, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The entry at `width`, with its title, its action and its picture's boxes. */
    async function laid(state: string, width: number) {
      mounted = await adapter.mount('Hero', { state })
      mounted.root.style.inlineSize = `${width}px`
      await frame()
      await frame()
      // The section nearest the title: a shell may also mark the element that hosts it.
      const hero = mounted.root.querySelector('h1')?.closest<HTMLElement>('[data-member="hero"]')
      expect(hero, 'the entry draws a Hero').toBeTruthy()
      const box = (selector: string) => {
        const element = (hero as HTMLElement).querySelector(selector)
        expect(element, `the Hero draws ${selector}`).not.toBeNull()
        return (element as Element).getBoundingClientRect()
      }
      return {
        hero: hero as HTMLElement,
        title: box('h1'),
        action: box('button'),
        picture: box('img'),
      }
    }

    it('sets the picture beside the text, at the end, in a wide Hero that opens at the start', async () => {
      const { hero, title, action, picture } = await laid(BESIDE, WIDE)
      expect(hero.hasAttribute('data-media')).toBe(true)
      expect(picture.left).toBeGreaterThanOrEqual(title.right)
      expect(picture.left).toBeGreaterThanOrEqual(action.right)
      // Beside, not under: the picture's box and the text's share the block axis.
      expect(picture.top).toBeLessThan(action.bottom)
      expect(picture.bottom).toBeGreaterThan(title.top)
    })

    it('sets the picture under the actions in a narrow Hero', async () => {
      const { title, action, picture } = await laid(BESIDE, NARROW)
      expect(picture.top).toBeGreaterThanOrEqual(action.bottom)
      expect(Math.abs(picture.left - title.left)).toBeLessThan(1)
    })

    it('sets the picture under the actions in a centred Hero, however wide', async () => {
      const { hero, action, picture } = await laid(CENTRED, WIDE)
      expect(hero.hasAttribute('data-media')).toBe(true)
      expect(picture.top).toBeGreaterThanOrEqual(action.bottom)
    })

    it('draws no text or media part without media', async () => {
      mounted = await adapter.mount('Hero', { state: PLAIN })
      const title = mounted.root.querySelector('h1')
      const hero = title?.closest('[data-member="hero"]')
      expect(hero?.hasAttribute('data-media')).toBe(false)
      expect(title?.parentElement).toBe(hero)
    })
  })
}
