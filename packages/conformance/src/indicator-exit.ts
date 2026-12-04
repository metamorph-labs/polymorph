import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { Mounted, MountAdapter } from './run'

/**
 * The law for the exit of a selection's indicator (`design/motion/motion.md` §9: `checkbox.indicator`
 * and `radio.indicator`, and ChoiceCard's glyph, which takes Checkbox's binding), which every web
 * shell calls with its own adapter. The contract grammar has no motion statement, so the law is
 * written here. When a choice is undone, the indicator takes `data-state="unchecked"` and stays in
 * the document while its recipe fades it out at the control exit duration. It leaves once the fade
 * has played, and not before.
 *
 * A Checkbox's glyph pops in each time it appears: when the box is checked, and when it changes
 * between the dash and the check.
 */
export interface IndicatorExitLaw {
  /** The shell's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

interface Case {
  readonly member: string
  readonly state: string
  /** The indicator that is shown when the entry mounts. */
  indicator(root: HTMLElement): HTMLElement
  /** What a person presses to undo the choice it shows. */
  undo(root: HTMLElement): HTMLElement
}

const one = (root: ParentNode, selector: string): HTMLElement => {
  const found = root.querySelector(selector)
  if (!(found instanceof HTMLElement)) throw new Error(`nothing matches ${selector}`)
  return found
}

/** The card of a ChoiceCard control: the `<label>` around it. */
const cardOf = (control: HTMLElement): HTMLElement => {
  const card = control.closest('label')
  if (card === null) throw new Error('a ChoiceCard control is in no card')
  return card
}

const CASES: readonly Case[] = [
  {
    member: 'Checkbox',
    state: 'checked',
    indicator: (root) => one(one(root, '[role="checkbox"]'), '[data-state]'),
    undo: (root) => one(root, '[role="checkbox"]'),
  },
  {
    member: 'RadioGroup',
    state: 'one chosen',
    indicator: (root) => one(one(root, '[role="radio"][aria-checked="true"]'), '[data-state]'),
    undo: (root) => one(root, '[role="radio"][aria-checked="false"]:not([disabled])'),
  },
  {
    member: 'ChoiceCard',
    state: 'single 3-up — plan tiers',
    indicator: (root) =>
      one(cardOf(one(root, '[role="radio"][aria-checked="true"]')), ':scope > span[data-state]'),
    undo: (root) => cardOf(one(root, '[role="radio"][aria-checked="false"]:not([disabled])')),
  },
]

/** A duration as the browser computes it (`0.091s` or `91ms`), in milliseconds. */
const milliseconds = (value: string) =>
  value.trim().endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000

export function indicatorExitLaw(law: IndicatorExitLaw): void {
  describe(`a selection's indicator leaving in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    let mounted: Mounted | undefined
    afterEach(() => {
      mounted?.unmount()
      mounted = undefined
    })

    for (const entry of CASES) {
      it(`${entry.member} fades its indicator out at the control exit duration, then removes it`, async () => {
        mounted = await law.adapter.mount(entry.member, { state: entry.state })
        const root = mounted.root
        const indicator = await vi.waitFor(() => entry.indicator(root))
        await vi.waitFor(() => expect(indicator.getAnimations()).toHaveLength(0))

        // The exit is read as the member writes the state, before a frame can end it. Whether
        // it has played is kept from its `finished` promise, because an animation whose element
        // has left the document is cancelled and reads `idle`. The removal is read as it happens.
        let exit: Animation | undefined
        let played = false
        let playedAtRemoval: boolean | undefined
        const state = new MutationObserver(() => {
          if (exit !== undefined || indicator.dataset['state'] !== 'unchecked') return
          exit = indicator.getAnimations().find((animation) => animation instanceof CSSAnimation)
          exit?.finished.then(
            () => {
              played = true
            },
            () => undefined,
          )
        })
        state.observe(indicator, { attributes: true, attributeFilter: ['data-state'] })
        const parent = indicator.parentElement as HTMLElement
        const removal = new MutationObserver(() => {
          if (playedAtRemoval !== undefined || indicator.isConnected) return
          playedAtRemoval = played
        })
        removal.observe(parent, { childList: true })

        try {
          await userEvent.click(entry.undo(root))
          await vi.waitFor(() => expect(indicator.isConnected).toBe(false))
        } finally {
          state.disconnect()
          removal.disconnect()
        }

        expect(exit, 'no exit played on the indicator').toBeDefined()
        const token = getComputedStyle(parent).getPropertyValue('--pm-motion-duration-control-exit')
        expect(milliseconds(token)).toBeGreaterThan(0)
        expect(exit?.effect?.getComputedTiming().duration).toBe(milliseconds(token))
        expect(playedAtRemoval, 'the indicator left before its exit had played').toBe(true)
      })
    }

    it('Checkbox pops the check in where the dash was when an indeterminate box is checked', async () => {
      mounted = await law.adapter.mount('Checkbox', {
        state: 'unchecked',
        overrides: { defaultChecked: 'indeterminate' },
      })
      const root = mounted.root
      const box = one(root, '[role="checkbox"]')
      const indicator = await vi.waitFor(() => one(box, '[data-state="indeterminate"]'))
      const dash = await vi.waitFor(() => {
        const glyph = indicator.querySelector('[data-icon="indeterminate"]')?.closest('span')
        if (glyph === null || glyph === undefined) throw new Error('the box draws no dash')
        return glyph
      })
      await vi.waitFor(() => expect(dash.getAnimations()).toHaveLength(0))

      // The new glyph's pop is read as it is drawn, before a frame can end it.
      let popped: boolean | undefined
      const drawn = new MutationObserver(() => {
        // The glyph is the span around the icon. Angular draws the icon inside an element of
        // its own, so the span is not always the icon's parent.
        const check = indicator.querySelector('[data-icon="confirm"]')?.closest('span')
        if (popped !== undefined || check === null || check === undefined) return
        popped = check.getAnimations().some((animation) => animation instanceof CSSAnimation)
      })
      drawn.observe(indicator, { childList: true, subtree: true })
      try {
        await userEvent.click(box)
        await vi.waitFor(() => expect(indicator.dataset['state']).toBe('checked'))
        await vi.waitFor(() => expect(popped).toBeDefined())
      } finally {
        drawn.disconnect()
      }
      expect(popped, 'the check appeared with no pop').toBe(true)
      expect(dash.isConnected).toBe(false)
    })
  })
}
