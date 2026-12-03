import { getByRole } from '@testing-library/dom'
import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { NO_MEDIA_EMULATION } from './engines'
import type { SegmentedControlFitLaw } from './segmented-control-fit'

/**
 * The law for SegmentedControl's chip (`design/components/segmented-control.md`, Motion; the
 * `segmentedcontrol.chip` binding in `design/motion/motion.md`), which every web shell's
 * SegmentedControl test calls with the mount it gives the fit law. One chip marks the checked
 * segment. It is over that segment on the first paint and nothing moves. After a change it
 * slides from the segment it left to the checked one, as a transition of `translate` and `scale`
 * on the surface duration. A change during the slide starts from where the chip is on screen. At
 * the `none` temperament and under reduced motion it jumps.
 */
export type SegmentedControlChipLaw = SegmentedControlFitLaw

const SCOPE = [
  { value: 'open', label: 'Open' },
  { value: 'pending', label: 'Pending' },
  { value: 'closed', label: 'Closed' },
] as const

const LABEL = 'Queue scope'

/** The control's track, the one radio group on the page. */
const track = (): HTMLElement => getByRole(document.body, 'radiogroup', { name: LABEL })
const segment = (name: string): HTMLElement =>
  getByRole(track(), 'radio', { name }) as unknown as HTMLElement

/** The chip: the track's one decorative child. */
function chip(): HTMLElement {
  const found = track().querySelector(':scope > [aria-hidden="true"]')
  if (!(found instanceof HTMLElement)) throw new Error('the track draws no chip')
  return found
}

/**
 * Chromium's DevTools session, which the Playwright provider hands a test; its type comes with
 * the provider's Node types, which this package does not load.
 */
const devtools = () =>
  cdp() as unknown as { send(method: string, params: Record<string, unknown>): Promise<unknown> }

/** A duration as the browser computes it (`0.22s` or `220ms`), in milliseconds. */
const milliseconds = (value: string) =>
  value.trim().endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** The space between the chip's sides and the sides of the segment it is over. */
function insets(segmentName: string): { start: number; end: number } {
  const over = segment(segmentName).getBoundingClientRect()
  const drawn = chip().getBoundingClientRect()
  return { start: drawn.left - over.left, end: over.right - drawn.right }
}

/** Whether the chip is over the named segment, inset the same on both sides. */
function expectOver(segmentName: string): void {
  const { start, end } = insets(segmentName)
  expect(start, `the chip is not over ${segmentName}`).toBeGreaterThanOrEqual(0)
  expect(end, `the chip is not over ${segmentName}`).toBeGreaterThanOrEqual(0)
  expect(Math.abs(start - end), `the chip is not centred on ${segmentName}`).toBeLessThan(1)
}

/**
 * The slides the chip starts while `act` runs and its change renders, each paused as it starts,
 * so a test reads them at any point however loaded the machine is.
 */
async function slides(act: () => Promise<unknown>, checked: string): Promise<CSSTransition[]> {
  const started: CSSTransition[] = []
  const listen = (event: Event) => {
    if (!(event instanceof TransitionEvent) || event.target !== event.currentTarget) return
    for (const animation of chip().getAnimations()) {
      if (animation instanceof CSSTransition && !started.includes(animation)) {
        animation.pause()
        started.push(animation)
      }
    }
  }
  const drawn = chip()
  drawn.addEventListener('transitionrun', listen)
  try {
    await act()
    await vi.waitFor(() => expect(segment(checked).getAttribute('aria-checked')).toBe('true'))
    // The member starts the slide once its change has rendered, and the transition is reported a
    // frame later.
    await frame()
    await frame()
    await frame()
  } finally {
    drawn.removeEventListener('transitionrun', listen)
  }
  return started
}

/** Puts every paused slide at one point of its run, as a fraction of its duration. */
function seek(running: readonly CSSTransition[], at: number): void {
  for (const animation of running) {
    const duration = Number(animation.effect?.getComputedTiming().duration ?? 0)
    animation.currentTime = duration * at
  }
}

export function segmentedControlChipLaw(law: SegmentedControlChipLaw): void {
  describe(`SegmentedControl's chip in ${law.shell}`, () => {
    beforeAll(installTestTheme)
    afterEach(() => document.documentElement.removeAttribute('data-motion'))

    it('is over the checked segment on the first paint, and nothing moves', async () => {
      await law.mount({ options: SCOPE, label: LABEL })
      await vi.waitFor(() => chip())
      await frame()
      expectOver('Open')
      expect(chip().getAnimations()).toHaveLength(0)
    })

    it('slides from the segment it left to the one chosen, on the surface duration', async () => {
      await law.mount({ options: SCOPE, label: LABEL })
      await vi.waitFor(() => chip())
      await frame()
      const running = await slides(() => userEvent.click(segment('Closed')), 'Closed')
      const properties = running.map((animation) => animation.transitionProperty).sort()
      expect(properties).toEqual(['scale', 'translate'])
      const token = getComputedStyle(chip()).getPropertyValue('--pm-motion-duration-surface')
      expect(milliseconds(token)).toBeGreaterThan(0)
      for (const animation of running) {
        expect(animation.effect?.getComputedTiming().duration).toBe(milliseconds(token))
      }
      // At its start the chip is still over the segment it left, and at its end over the chosen one.
      seek(running, 0)
      expectOver('Open')
      for (const animation of running) animation.finish()
      expectOver('Closed')
    })

    it('starts a change during the slide from where the chip is on screen', async () => {
      await law.mount({ options: SCOPE, label: LABEL })
      await vi.waitFor(() => chip())
      await frame()
      const first = await slides(() => userEvent.click(segment('Pending')), 'Pending')
      expect(first).not.toHaveLength(0)
      seek(first, 0.5)
      const midway = chip().getBoundingClientRect().left
      const second = await slides(() => userEvent.click(segment('Closed')), 'Closed')
      expect(second).not.toHaveLength(0)
      seek(second, 0)
      expect(Math.abs(chip().getBoundingClientRect().left - midway)).toBeLessThan(1)
      for (const animation of second) animation.finish()
      expectOver('Closed')
    })

    it('jumps at `none`, where the tokens are 0ms', async () => {
      document.documentElement.setAttribute('data-motion', 'none')
      await law.mount({ options: SCOPE, label: LABEL })
      await vi.waitFor(() => chip())
      await frame()
      const running = await slides(() => userEvent.click(segment('Closed')), 'Closed')
      expect(running).toHaveLength(0)
      expectOver('Closed')
    })

    it.skipIf(NO_MEDIA_EMULATION)('jumps under reduced motion', async () => {
      await devtools().send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      })
      try {
        await law.mount({ options: SCOPE, label: LABEL })
        await vi.waitFor(() => chip())
        await frame()
        const running = await slides(() => userEvent.click(segment('Closed')), 'Closed')
        expect(running).toHaveLength(0)
        expectOver('Closed')
      } finally {
        await devtools().send('Emulation.setEmulatedMedia', { features: [] })
      }
    })
  })
}
