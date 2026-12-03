import { cdp, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { NO_MEDIA_EMULATION } from './engines'
import type { Mounted, MountAdapter } from './run'

/**
 * The law for a mark that springs to each new place (`design/motion/motion.md` §9: a spring
 * binding on `transform`), which every web renderer calls with its own adapter: Switch's thumb
 * (`switch.thumb`) and the Tabs rule (`tabs.indicator`), along the strip and down a vertical one.
 * The contract grammar has no motion statement, so the law is written here.
 *
 * When the value changes, the mark starts where it was on screen, at its old length, and moves to
 * its new place on a spring run by the motion engine: Web Animations whose easing is the spring
 * sampled into `linear()`. A change during the move starts from where the mark is on screen. At
 * the `none` temperament and under reduced motion the mark jumps.
 *
 * The law reads the animations the engine starts on the mark as they start, and pauses them, so
 * it reads a move at any point however loaded the machine is.
 */
export interface SpringMarksLaw {
  /** The renderer's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** The renderer's mount adapter. */
  readonly adapter: MountAdapter
}

interface Case {
  readonly member: string
  readonly state: string
  /** The axis the mark moves along. */
  readonly axis: 'x' | 'y'
  /** The mark that moves. */
  mark(root: HTMLElement): HTMLElement
  /** What a person presses to move the mark, and to move it back. */
  press(root: HTMLElement): HTMLElement
  back(root: HTMLElement): HTMLElement
}

const one = (root: ParentNode, selector: string): HTMLElement => {
  const found = root.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`nothing matches ${selector}`)
  return found
}

/** The Tabs rule: the strip's one child that is not a tab. */
const rule = (root: HTMLElement) => one(root, '[role="tablist"] > :not([role="tab"])')
const tab = (index: number) => (root: HTMLElement) => {
  const found = root.querySelectorAll<HTMLElement>('[role="tab"]')[index]
  if (found === undefined) throw new Error(`no tab ${index}`)
  return found
}

const CASES: readonly Case[] = [
  {
    member: 'Switch',
    state: 'off',
    axis: 'x',
    mark: (root) => one(one(root, '[role="switch"]'), '[data-state]'),
    press: (root) => one(root, '[role="switch"]'),
    back: (root) => one(root, '[role="switch"]'),
  },
  {
    // Tabs of different lengths, so the rule's length changes with its place.
    member: 'Tabs',
    state: 'icons and counts — the active tab’s count takes the accent',
    axis: 'x',
    mark: rule,
    press: tab(1),
    back: tab(0),
  },
  {
    member: 'Tabs',
    state: 'vertical — the same strip turned on its side',
    axis: 'y',
    mark: rule,
    press: tab(1),
    back: tab(0),
  },
]

/**
 * Chromium's DevTools session, which the Playwright provider hands a test; its type comes with
 * the provider's Node types, which this package does not load.
 */
const devtools = () =>
  cdp() as unknown as { send(method: string, params: Record<string, unknown>): Promise<unknown> }

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

interface Started {
  readonly target: Element
  readonly properties: readonly string[]
  readonly animation: Animation
}

/** Every animation started on an element from now until `stop`, each paused as it starts. */
function watchAnimations(): { started: Started[]; stop: () => void } {
  const started: Started[] = []
  const original = Element.prototype.animate
  Element.prototype.animate = function (this: Element, keyframes, options) {
    const animation = original.call(this, keyframes, options)
    animation.pause()
    const properties =
      keyframes === null
        ? []
        : Object.keys(Array.isArray(keyframes) ? (keyframes[0] ?? {}) : keyframes)
    started.push({ target: this, properties, animation })
    return animation
  }
  return { started, stop: () => void (Element.prototype.animate = original) }
}

/** The moves the engine starts on the mark while `act` runs, each paused at its start. */
async function moves(mark: HTMLElement, act: () => Promise<unknown>): Promise<Animation[]> {
  const watch = watchAnimations()
  try {
    await act()
    // The member reads the change once the document has it, a frame at most after the press.
    await frame()
    await frame()
  } finally {
    watch.stop()
  }
  return watch.started.filter((entry) => entry.target === mark).map((entry) => entry.animation)
}

/** Puts every paused move at one point of its run, as a fraction of its duration. */
function seek(running: readonly Animation[], at: number): void {
  for (const animation of running) {
    const duration = Number(animation.effect?.getComputedTiming().duration ?? 0)
    animation.currentTime = duration * at
  }
}

/** Where the mark starts along its axis, and its length along it, on screen. */
const start = (entry: Case, element: Element) => {
  const box = element.getBoundingClientRect()
  return entry.axis === 'x' ? box.left : box.top
}
const length = (entry: Case, element: Element) => {
  const box = element.getBoundingClientRect()
  return entry.axis === 'x' ? box.width : box.height
}

export function springMarksLaw(law: SpringMarksLaw): void {
  describe(`a mark that springs to its place in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    let mounted: Mounted | undefined
    afterEach(() => {
      mounted?.unmount()
      mounted = undefined
      document.documentElement.removeAttribute('data-motion')
    })

    /** The entry mounted, with its mark drawn and still. */
    async function rest(entry: Case): Promise<{ root: HTMLElement; mark: HTMLElement }> {
      mounted = await law.adapter.mount(entry.member, { state: entry.state })
      const root = mounted.root
      const mark = await vi.waitFor(() => {
        const found = entry.mark(root)
        expect(length(entry, found)).toBeGreaterThan(0)
        return found
      })
      await vi.waitFor(() => expect(mark.getAnimations()).toHaveLength(0))
      return { root, mark }
    }

    for (const entry of CASES) {
      const name = `${entry.member} (${entry.state})`

      it(`${name} moves its mark from where it was to its new place on a spring`, async () => {
        const { root, mark } = await rest(entry)
        const before = { start: start(entry, mark), length: length(entry, mark) }
        const running = await moves(mark, () => userEvent.click(entry.press(root)))
        expect(running, 'nothing moved the mark').not.toHaveLength(0)
        for (const animation of running) {
          expect(animation.effect?.getTiming().easing).toMatch(/^linear\(/)
          expect(Number(animation.effect?.getComputedTiming().duration)).toBeGreaterThan(0)
        }
        seek(running, 0)
        expect(Math.abs(start(entry, mark) - before.start)).toBeLessThan(1)
        expect(Math.abs(length(entry, mark) - before.length)).toBeLessThan(1)
        for (const animation of running) animation.finish()
        await frame()
        expect(Math.abs(start(entry, mark) - before.start)).toBeGreaterThan(1)
      })

      it(`${name} starts a change during the move from where the mark is on screen`, async () => {
        const { root, mark } = await rest(entry)
        const first = await moves(mark, () => userEvent.click(entry.press(root)))
        expect(first).not.toHaveLength(0)
        seek(first, 0.4)
        const midway = { start: start(entry, mark), length: length(entry, mark) }
        const second = await moves(mark, () => userEvent.click(entry.back(root)))
        expect(second).not.toHaveLength(0)
        seek(second, 0)
        expect(Math.abs(start(entry, mark) - midway.start)).toBeLessThan(1)
        expect(Math.abs(length(entry, mark) - midway.length)).toBeLessThan(1)
      })

      it(`${name} moves its mark at once at \`none\``, async () => {
        document.documentElement.setAttribute('data-motion', 'none')
        const { root, mark } = await rest(entry)
        const before = start(entry, mark)
        const running = await moves(mark, () => userEvent.click(entry.press(root)))
        expect(running).toHaveLength(0)
        expect(Math.abs(start(entry, mark) - before)).toBeGreaterThan(1)
      })

      it.skipIf(NO_MEDIA_EMULATION)(
        `${name} moves its mark at once under reduced motion`,
        async () => {
          await devtools().send('Emulation.setEmulatedMedia', {
            features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
          })
          try {
            const { root, mark } = await rest(entry)
            const before = start(entry, mark)
            const running = await moves(mark, () => userEvent.click(entry.press(root)))
            expect(running).toHaveLength(0)
            expect(Math.abs(start(entry, mark) - before)).toBeGreaterThan(1)
          } finally {
            await devtools().send('Emulation.setEmulatedMedia', { features: [] })
          }
        },
      )
    }
  })
}
