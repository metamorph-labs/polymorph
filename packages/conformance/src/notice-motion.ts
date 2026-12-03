import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { Mounted, MountAdapter } from './run'

/**
 * The law for a notice's motion (`design/motion/motion.md` §9), which every web shell calls with
 * its own adapter. The contract grammar has no motion statement, so the law is written here.
 *
 * A dismissed Alert or Banner plays `alert.dismiss`: a press on the ✕ marks the root
 * `data-state="closed"`, and the recipe fades the content over the first half of the surface exit
 * duration and closes the row over the second. An ErrorSummary enters on `formfield.error`, as the
 * field errors it lists do: its root declares an entrance at the control duration.
 */
export interface NoticeMotionLaw {
  /** The shell's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const DEPARTURES = [
  {
    member: 'Alert',
    state: 'dismissible — the ✕ plays the departure, the app owns the unmount',
    root: '[data-member="alert"]',
  },
  {
    member: 'Banner',
    state: 'dismissible — a reminder the reader may hide',
    root: '[data-member="banner"]',
  },
] as const

/** A duration as the browser computes it (`0.143s` or `143ms`), in milliseconds. */
const milliseconds = (value: string) =>
  value.trim().endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000

export function noticeMotionLaw(law: NoticeMotionLaw): void {
  describe(`a notice's motion in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    let mounted: Mounted | undefined
    afterEach(() => {
      mounted?.unmount()
      mounted = undefined
    })

    for (const entry of DEPARTURES) {
      it(`${entry.member} fades its content, then closes its row`, async () => {
        mounted = await law.adapter.mount(entry.member, { state: entry.state })
        const root = await vi.waitFor(() => {
          const found = mounted?.root.querySelector(entry.root)
          if (!(found instanceof HTMLElement)) throw new Error(`no ${entry.member} drawn`)
          return found
        })

        // The departure is read as the member marks the root, before a frame can end it.
        let started: CSSTransition[] | undefined
        const marked = new MutationObserver(() => {
          if (started !== undefined || root.dataset['state'] !== 'closed') return
          started = root
            .getAnimations()
            .filter((animation): animation is CSSTransition => animation instanceof CSSTransition)
        })
        marked.observe(root, { attributes: true, attributeFilter: ['data-state'] })
        try {
          const close = root.querySelector('button[aria-label]')
          if (!(close instanceof HTMLElement)) throw new Error(`${entry.member} draws no ✕`)
          await userEvent.click(close)
          await vi.waitFor(() => expect(started).toBeDefined())
        } finally {
          marked.disconnect()
        }

        const exit = milliseconds(
          getComputedStyle(root).getPropertyValue('--pm-motion-duration-surface-exit'),
        )
        expect(exit).toBeGreaterThan(0)
        const timing = (property: string) => {
          const transition = started?.find((each) => each.transitionProperty === property)
          expect(transition, `no transition of ${property}`).toBeDefined()
          const { duration, delay } = transition?.effect?.getComputedTiming() ?? {}
          return { duration: Number(duration), delay: Number(delay) }
        }
        const fade = timing('opacity')
        expect(fade.duration).toBeCloseTo(exit / 2, 1)
        expect(fade.delay).toBe(0)
        const close = timing('grid-template-rows')
        expect(close.duration).toBeCloseTo(exit / 2, 1)
        expect(close.delay).toBeCloseTo(exit / 2, 1)
      })
    }

    it('ErrorSummary enters as the field errors it lists do, at the control duration', async () => {
      mounted = await law.adapter.mount('ErrorSummary', { state: 'two errors — every line a door' })
      const root = await vi.waitFor(() => {
        const found = mounted?.root.querySelector('[data-member="error-summary"]')
        if (!(found instanceof HTMLElement)) throw new Error('no ErrorSummary drawn')
        return found
      })
      const style = getComputedStyle(root)
      expect(style.animationName).not.toBe('none')
      expect(milliseconds(style.animationDuration)).toBe(
        milliseconds(style.getPropertyValue('--pm-motion-duration-control')),
      )
    })
  })
}
