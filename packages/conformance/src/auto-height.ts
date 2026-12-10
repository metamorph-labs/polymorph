import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { NO_MEDIA_EMULATION } from './engines'

/**
 * The law for AutoHeight's motion (`design/components/auto-height.md`, Motion; the
 * `autoheight.resize` binding in `design/motion/motion.md`), which every web renderer's
 * AutoHeight test calls with a mount of its own. The contract grammar has no motion statement,
 * so the law is written here.
 *
 * At rest the wrapper is a block box at its content's height with nothing written on it. After
 * an update in which `when` changed, its height eases from the height it was drawn at to its new
 * natural height on the surface duration and the standard curve, clipped while it moves and
 * unclipped once it stops. The content is laid out at its final size from the first frame and
 * takes a click mid-way. A second change continues from the height on screen. A change with
 * `when` unchanged, a change under 4px, every change at the `none` temperament and every change
 * under reduced motion land at once.
 *
 * The law reads each animation the engine starts as it starts, and pauses it, so it reads the
 * height at any point of the move however loaded the machine is.
 */

/** The props the law mounts an AutoHeight with, and sets again after it mounts. */
export interface AutoHeightLawProps {
  /** The reason the law names for a change. */
  readonly when: string
  /** The height in pixels of each row the content holds under its button, in order. */
  readonly rows: readonly number[]
}

export interface MountedAutoHeight {
  /**
   * Sets props again in one update, as the application's state would: a prop the law leaves
   * out keeps its value.
   */
  set(next: Partial<AutoHeightLawProps>): void | Promise<void>
}

export interface AutoHeightLaw {
  /** The renderer's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /**
   * Mounts one AutoHeight with `when`, and no other. Its content is a `<button type="button">`
   * that reads `Press`, then one `<div data-row>` per entry of `rows`, each a block of that
   * height in pixels with no margin. A row the law adds or removes in `set` is one of these.
   */
  mount(props: AutoHeightLawProps): Promise<MountedAutoHeight>
}

/**
 * Chromium's DevTools session, which the Playwright provider hands a test; its type comes with
 * the provider's Node types, which this package does not load.
 */
const devtools = () =>
  cdp() as unknown as { send(method: string, params: Record<string, unknown>): Promise<unknown> }

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** The one AutoHeight on the page. */
function wrapper(): HTMLElement {
  const found = document.querySelector('[data-member="auto-height"]')
  if (!(found instanceof HTMLElement)) throw new Error('no AutoHeight is drawn')
  return found
}

const heightOf = (element: Element) => element.getBoundingClientRect().height

/** The button the content holds first. */
function button(): HTMLElement {
  const found = wrapper().querySelector('button')
  if (!(found instanceof HTMLElement)) throw new Error('the AutoHeight holds no button')
  return found
}

/** How far the content reaches below the wrapper's top edge: its laid-out height. */
function contentHeight(): number {
  const rows = wrapper().querySelectorAll('[data-row]')
  const last = rows[rows.length - 1] ?? button()
  return last.getBoundingClientRect().bottom - wrapper().getBoundingClientRect().top
}

/** A duration as the browser computes it (`0.22s` or `220ms`), in milliseconds. */
const milliseconds = (value: string) =>
  value.trim().endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000

/** Every animation started on the wrapper while `act` runs and its change renders, each paused. */
async function resizes(act: () => unknown): Promise<Animation[]> {
  const root = wrapper()
  const started: Animation[] = []
  const original = Element.prototype.animate
  Element.prototype.animate = function (this: Element, keyframes, options) {
    const animation = original.call(this, keyframes, options)
    if (this === root) {
      animation.pause()
      started.push(animation)
    }
    return animation
  }
  try {
    await act()
    // The member reads the change once the document has it, before the next frame is drawn.
    await frame()
    await frame()
    await frame()
  } finally {
    Element.prototype.animate = original
  }
  return started
}

/** Puts a paused animation at one point of its run, as a fraction of its duration. */
function seek(animation: Animation, at: number): void {
  const duration = Number(animation.effect?.getComputedTiming().duration ?? 0)
  animation.currentTime = duration * at
}

/** Whether the wrapper is at rest: no animation, nothing written on it, nothing clipped. */
function expectAtRest(): void {
  const root = wrapper()
  expect(root.getAnimations()).toHaveLength(0)
  expect(root.style.height).toBe('')
  expect(root.style.overflow).toBe('')
  expect(getComputedStyle(root).overflowY).toBe('visible')
  expect(Math.abs(heightOf(root) - contentHeight())).toBeLessThan(1)
}

const FIRST: AutoHeightLawProps = { when: 'one', rows: [40] }

export function autoHeightLaw(law: AutoHeightLaw): void {
  describe(`AutoHeight's motion in ${law.shell}`, () => {
    beforeAll(installTestTheme)
    afterEach(() => document.documentElement.removeAttribute('data-motion'))

    /** The member mounted, drawn and still. */
    async function rest(): Promise<MountedAutoHeight> {
      const mounted = await law.mount(FIRST)
      await vi.waitFor(() => expect(heightOf(button())).toBeGreaterThan(0))
      // Two frames, so the height it was drawn at is recorded.
      await frame()
      await frame()
      return mounted
    }

    it('is a block box at its content’s height at rest, and its first mount does not move', async () => {
      await rest()
      expect(getComputedStyle(wrapper()).display).toBe('block')
      expectAtRest()
    })

    for (const temperament of ['subtle', 'standard', 'expressive'] as const) {
      it(`eases to the new height at ${temperament}, on the surface duration`, async () => {
        document.documentElement.setAttribute('data-motion', temperament)
        const mounted = await rest()
        const before = heightOf(wrapper())
        const running = await resizes(() => mounted.set({ when: 'two', rows: [40, 120] }))
        expect(running, 'nothing moved the height').toHaveLength(1)
        const [animation] = running as [Animation]

        const token = getComputedStyle(wrapper()).getPropertyValue('--pm-motion-duration-surface')
        expect(milliseconds(token)).toBeGreaterThan(0)
        expect(Number(animation.effect?.getComputedTiming().duration)).toBeCloseTo(
          milliseconds(token),
          3,
        )
        expect(String(animation.effect?.getTiming().easing).replace(/\s/g, '')).toBe(
          'cubic-bezier(0.4,0,0.2,1)',
        )

        // It starts at the height it was drawn at, clipped, and passes through every height between.
        seek(animation, 0)
        expect(Math.abs(heightOf(wrapper()) - before)).toBeLessThan(1)
        expect(getComputedStyle(wrapper()).overflowY).toBe('clip')
        seek(animation, 0.5)
        const midway = heightOf(wrapper())
        expect(midway).toBeGreaterThan(before + 1)
        expect(midway).toBeLessThan(before + 120 - 1)

        animation.finish()
        await vi.waitFor(expectAtRest)
        expect(Math.abs(heightOf(wrapper()) - (before + 120))).toBeLessThan(1)
      })
    }

    it('lays its content out at its final size at once, and the content takes a click mid-way', async () => {
      const mounted = await rest()
      const before = heightOf(wrapper())
      const running = await resizes(() => mounted.set({ when: 'two', rows: [40, 120] }))
      expect(running).toHaveLength(1)
      const [animation] = running as [Animation]
      seek(animation, 0.5)
      expect(heightOf(wrapper())).toBeLessThan(before + 120 - 1)
      expect(Math.abs(contentHeight() - (before + 120))).toBeLessThan(1)

      // Nothing takes the pointer or focus from the content while the height moves.
      expect(getComputedStyle(wrapper()).pointerEvents).toBe('auto')
      expect(wrapper().closest('[inert]')).toBeNull()
      const pressed = vi.fn()
      button().addEventListener('click', pressed)
      await userEvent.click(button())
      expect(pressed).toHaveBeenCalledTimes(1)
      button().focus()
      expect(document.activeElement).toBe(button())
      expect(animation.playState).toBe('paused')
    })

    it('continues a second change from the height on screen', async () => {
      const mounted = await rest()
      const before = heightOf(wrapper())
      const first = await resizes(() => mounted.set({ when: 'two', rows: [40, 120] }))
      expect(first).toHaveLength(1)
      seek(first[0] as Animation, 0.5)
      const midway = heightOf(wrapper())

      const second = await resizes(() => mounted.set({ when: 'three', rows: [40, 120, 80] }))
      expect(second).toHaveLength(1)
      expect((first[0] as Animation).playState).toBe('idle')
      const [animation] = second as [Animation]
      seek(animation, 0)
      expect(Math.abs(heightOf(wrapper()) - midway)).toBeLessThan(1)
      animation.finish()
      await vi.waitFor(expectAtRest)
      expect(Math.abs(heightOf(wrapper()) - (before + 200))).toBeLessThan(1)
    })

    it('lets a change with `when` unchanged land at once', async () => {
      const mounted = await rest()
      const before = heightOf(wrapper())
      const running = await resizes(() => mounted.set({ rows: [40, 120] }))
      expect(running).toHaveLength(0)
      expectAtRest()
      expect(Math.abs(heightOf(wrapper()) - (before + 120))).toBeLessThan(1)
    })

    it('lets a change under 4px land at once', async () => {
      const mounted = await rest()
      const before = heightOf(wrapper())
      const running = await resizes(() => mounted.set({ when: 'two', rows: [43] }))
      expect(running).toHaveLength(0)
      expectAtRest()
      expect(Math.abs(heightOf(wrapper()) - (before + 3))).toBeLessThan(1)
    })

    it('lands every change at once at `none`', async () => {
      document.documentElement.setAttribute('data-motion', 'none')
      const mounted = await rest()
      const before = heightOf(wrapper())
      const running = await resizes(() => mounted.set({ when: 'two', rows: [40, 120] }))
      expect(running).toHaveLength(0)
      expectAtRest()
      expect(Math.abs(heightOf(wrapper()) - (before + 120))).toBeLessThan(1)
    })

    it.skipIf(NO_MEDIA_EMULATION)('lands every change at once under reduced motion', async () => {
      await devtools().send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      })
      try {
        const mounted = await rest()
        const before = heightOf(wrapper())
        const running = await resizes(() => mounted.set({ when: 'two', rows: [40, 120] }))
        expect(running).toHaveLength(0)
        expectAtRest()
        expect(Math.abs(heightOf(wrapper()) - (before + 120))).toBeLessThan(1)
      } finally {
        await devtools().send('Emulation.setEmulatedMedia', { features: [] })
      }
    })
  })
}
