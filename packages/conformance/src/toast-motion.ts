import { page } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for how the toast stack moves (`design/components/toast.md`, Motion; the `toast.enter`
 * and `toast.reflow` bindings in `design/motion/motion.md`), which every web renderer's Toast test
 * calls with a mount of its own. A toast raised after the viewport is drawn slides in. When a
 * card leaves, the cards that move on screen slide into its gap, and the cards that do not move
 * stay still. The viewport is pinned to the window's bottom edge, so the cards above a leaving
 * card move down and the cards below it stay where they are. A slide starts where the card is on
 * screen, also after the window has been resized since the last change moved it: the stack
 * records its cards' places when the window dispatches `resize`. A leaving card plays its enter
 * reversed, sliding back toward the bottom edge as it fades, and nothing animates its height: the
 * gap closes by the other cards' slide.
 *
 * The law reads the animations the motion engine starts on each card as they start, so a test
 * reads a slide at its first frame however loaded the machine is.
 */
export interface ToastMotionLaw {
  /** The renderer's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** Mounts the renderer's toast viewport. */
  mount(): Promise<unknown>
  /** Raises a toast that stays until it is dismissed, through the renderer's store. */
  raise(title: string): void
  /** Removes every toast from the renderer's store. */
  clear(): void
}

const cards = () => [...document.querySelectorAll<HTMLElement>('[data-member="toast"]')]

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** A card's close button: the one button of a toast raised with a title alone. */
function closeOf(card: HTMLElement): HTMLElement {
  const button = card.querySelector('button')
  if (button === null) throw new Error('a toast draws no close button')
  return button
}

interface Started {
  readonly target: Element
  readonly properties: readonly string[]
  readonly animation: Animation
}

/** Every animation started on an element from now until `stop`, with what it animates. */
function watchAnimations(): { started: Started[]; stop: () => void } {
  const started: Started[] = []
  const original = Element.prototype.animate
  Element.prototype.animate = function (this: Element, keyframes, options) {
    const animation = original.call(this, keyframes, options)
    const properties =
      keyframes === null
        ? []
        : Object.keys(Array.isArray(keyframes) ? (keyframes[0] ?? {}) : keyframes)
    started.push({ target: this, properties, animation })
    return animation
  }
  return { started, stop: () => void (Element.prototype.animate = original) }
}

/** Raises toasts after the viewport is drawn, and waits until every card is at rest. */
async function stack(law: ToastMotionLaw, titles: readonly string[]): Promise<HTMLElement[]> {
  await law.mount()
  await vi.waitFor(() => expect(document.querySelector('[data-toast-part="list"]')).not.toBeNull())
  await frame()
  await frame()
  for (const title of titles) law.raise(title)
  await vi.waitFor(() => expect(cards()).toHaveLength(titles.length))
  await vi.waitFor(() => expect(cards().flatMap((card) => card.getAnimations())).toHaveLength(0), {
    timeout: 3000,
  })
  return cards()
}

const top = (card: HTMLElement) => card.getBoundingClientRect().top

/** Where the card is drawn on screen. */
const place = (card: HTMLElement) => {
  const box = card.getBoundingClientRect()
  return { x: box.left, y: box.top }
}

export function toastMotionLaw(law: ToastMotionLaw): void {
  describe(`the toast stack's motion in ${law.shell}`, () => {
    beforeAll(installTestTheme)
    afterEach(() => law.clear())

    it('slides a toast in when it is raised after the viewport is drawn', async () => {
      await stack(law, [])
      const watch = watchAnimations()
      try {
        law.raise('Raised')
        await vi.waitFor(() => expect(cards()).toHaveLength(1))
        const card = cards()[0] as HTMLElement
        await vi.waitFor(() =>
          expect(watch.started.some((entry) => entry.target === card)).toBe(true),
        )
        const animated = watch.started
          .filter((entry) => entry.target === card)
          .flatMap((entry) => entry.properties)
        expect(animated).toContain('opacity')
        expect(animated).toContain('translate')
      } finally {
        watch.stop()
      }
    })

    it('plays a dismissed card’s enter reversed, and animates no height', async () => {
      const [card] = await stack(law, ['Leaving'])
      const watch = watchAnimations()
      try {
        closeOf(card as HTMLElement).click()
        await vi.waitFor(() => expect(card?.isConnected).toBe(false), { timeout: 3000 })
      } finally {
        watch.stop()
      }
      const exit = watch.started.filter((entry) => entry.target === card)
      const animated = exit.flatMap((entry) => entry.properties)
      expect(animated).toContain('opacity')
      expect(animated).toContain('translate')
      expect(animated).not.toContain('height')
      expect(animated).not.toContain('blockSize')
      const travel = exit.find((entry) => entry.properties.includes('translate'))
      const effect = travel?.animation.effect
      const last =
        effect instanceof KeyframeEffect ? effect.getKeyframes().at(-1)?.['translate'] : ''
      const [, down = '0'] = String(last ?? '').split(/\s+/)
      expect(Number.parseFloat(down), 'the card left without sliding down').toBeGreaterThan(0)
    })

    it('slides the cards above down into the gap the bottom card leaves', async () => {
      const drawn = await stack(law, ['First', 'Second', 'Third'])
      const leaving = drawn[drawn.length - 1] as HTMLElement
      const rest = drawn.slice(0, -1)
      const before = rest.map(top)
      const watch = watchAnimations()
      let slides: Started[] = []
      try {
        closeOf(leaving).click()
        await vi.waitFor(() => expect(leaving.isConnected).toBe(false), { timeout: 3000 })
        slides = await vi.waitFor(() => {
          const found = watch.started.filter(
            (entry) =>
              rest.includes(entry.target as HTMLElement) && entry.properties.includes('transform'),
          )
          expect(found).toHaveLength(rest.length)
          return found
        })
      } finally {
        watch.stop()
      }
      // At its first frame each card is drawn where it was, and at its last it is lower.
      for (const slide of slides) {
        slide.animation.pause()
        slide.animation.currentTime = 0
      }
      rest.forEach((card, index) =>
        expect(Math.abs(top(card) - (before[index] ?? 0))).toBeLessThan(1),
      )
      for (const slide of slides) slide.animation.finish()
      rest.forEach((card, index) => expect(top(card)).toBeGreaterThan((before[index] ?? 0) + 1))
    })

    it('slides the cards from where they are after the window is resized', async () => {
      const size = { width: innerWidth, height: innerHeight }
      let resized = false
      const onResize = () => void (resized = true)
      try {
        const drawn = await stack(law, ['First', 'Second'])
        const first = drawn[0] as HTMLElement
        const was = top(first)
        // A shorter window moves the bottom-pinned stack up and leaves its size as it was. The
        // stack records the cards' new places when the window dispatches `resize`, at the
        // window's next frame. Firefox lays out the shorter window as soon as a place is read,
        // before that frame, so the toast is raised after the event.
        addEventListener('resize', onResize)
        await page.viewport(size.width, size.height - 120)
        await vi.waitFor(() => expect(resized, 'the window dispatched no resize').toBe(true))
        expect(Math.abs(top(first) - was)).toBeGreaterThan(1)
        const before = drawn.map(place)
        const watch = watchAnimations()
        let slides: Started[] = []
        try {
          law.raise('Third')
          slides = await vi.waitFor(() => {
            const found = watch.started.filter(
              (entry) =>
                drawn.includes(entry.target as HTMLElement) &&
                entry.properties.includes('transform'),
            )
            expect(found).toHaveLength(drawn.length)
            return found
          })
        } finally {
          watch.stop()
        }
        for (const slide of slides) {
          slide.animation.pause()
          slide.animation.currentTime = 0
        }
        drawn.forEach((card, index) => {
          const now = place(card)
          expect(Math.abs(now.x - (before[index]?.x ?? 0))).toBeLessThan(1)
          expect(Math.abs(now.y - (before[index]?.y ?? 0))).toBeLessThan(1)
        })
        for (const slide of slides) slide.animation.finish()
      } finally {
        removeEventListener('resize', onResize)
        await page.viewport(size.width, size.height)
      }
    })

    it('keeps the cards below still when the top card leaves', async () => {
      const drawn = await stack(law, ['First', 'Second', 'Third'])
      const leaving = drawn[0] as HTMLElement
      const rest = drawn.slice(1)
      const before = rest.map(top)
      const watch = watchAnimations()
      const drawnTops: number[][] = []
      try {
        closeOf(leaving).click()
        while (leaving.isConnected) {
          drawnTops.push(rest.map(top))
          await frame()
        }
        for (let count = 0; count < 5; count += 1) {
          await frame()
          drawnTops.push(rest.map(top))
        }
      } finally {
        watch.stop()
      }
      const slid = watch.started.filter(
        (entry) =>
          rest.includes(entry.target as HTMLElement) && entry.properties.includes('transform'),
      )
      expect(slid).toHaveLength(0)
      for (const tops of drawnTops) {
        tops.forEach((value, index) =>
          expect(Math.abs(value - (before[index] ?? 0))).toBeLessThan(1),
        )
      }
    })
  })
}
