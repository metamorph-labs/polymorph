import { afterEach, describe, expect, it } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for the current plan in a PricingTable (`design/components/pricing-table.md`, The
 * current plan): the plan the customer is on says `currentLabel` in its badge, in place of its
 * own, and its action is a disabled Button with the same words, never a Link; the plans beside it
 * keep theirs. A contract statement reads one part, and this law reads a plan against its
 * neighbours, so it mounts the fixture entries through the shell's own adapter. `conformanceLaw`
 * calls it for every generated shell, and the React shell's law calls it beside its contract
 * statements.
 */

const BESIDE = 'the current plan, beside the featured one'
const FEATURED = 'the current plan is the featured one'

/** The plans the entry drew, by their names. */
function plansOf(mounted: Mounted): Map<string, HTMLElement> {
  const items = mounted.root.querySelectorAll<HTMLElement>('[data-member="pricing-table"] > li')
  return new Map(
    [...items].map((item) => [item.querySelector('h2, h3, h4')?.textContent?.trim() ?? '', item]),
  )
}

/** A plan's head: its name and its badge. */
const headOf = (plan: HTMLElement) =>
  (plan.querySelector('h2, h3, h4')?.parentElement?.textContent ?? '').replace(/\s+/g, ' ')

/** A plan's one action: a Button, or a Link drawn as one. */
function actionOf(plan: HTMLElement): HTMLElement {
  const actions = plan.querySelectorAll<HTMLElement>('a, button')
  expect(actions.length, 'the plan draws one action').toBe(1)
  return actions[0] as HTMLElement
}

export function pricingCurrentLaw(shell: string, adapter: MountAdapter): void {
  describe(`PricingTable marks the current plan, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    it('says so in the badge, and draws a disabled Button with the same words', async () => {
      mounted = await adapter.mount('PricingTable', { state: BESIDE })
      const plans = plansOf(mounted)
      const free = plans.get('Free') as HTMLElement
      expect(free.hasAttribute('data-current')).toBe(true)
      expect(headOf(free)).toContain('Current plan')

      const action = actionOf(free)
      expect(action.tagName).toBe('BUTTON')
      expect((action as HTMLButtonElement).disabled).toBe(true)
      expect(harness.nameOf(action)).toBe('Current plan')
    })

    it('leaves the plans beside it as they are, the featured one its primary action', async () => {
      mounted = await adapter.mount('PricingTable', { state: BESIDE })
      const plans = plansOf(mounted)
      const team = plans.get('Team') as HTMLElement
      expect(team.hasAttribute('data-current')).toBe(false)
      expect(headOf(team)).toContain('Most popular')
      const action = actionOf(team) as HTMLButtonElement
      expect(action.disabled).toBe(false)
      expect(harness.nameOf(action)).toBe('Start a trial')
    })

    it('puts its words in place of the featured plan’s badge, and keeps the featured edge', async () => {
      mounted = await adapter.mount('PricingTable', { state: FEATURED })
      const team = plansOf(mounted).get('Team') as HTMLElement
      expect(team.hasAttribute('data-current')).toBe(true)
      expect(team.hasAttribute('data-featured')).toBe(true)
      expect(headOf(team)).toContain('Current plan')
      expect(headOf(team)).not.toContain('Most popular')
      expect((actionOf(team) as HTMLButtonElement).disabled).toBe(true)
    })

    it('says the host’s words for it', async () => {
      mounted = await adapter.mount('PricingTable', {
        state: BESIDE,
        overrides: { currentLabel: 'Your plan' },
      })
      const free = plansOf(mounted).get('Free') as HTMLElement
      expect(headOf(free)).toContain('Your plan')
      expect(harness.nameOf(actionOf(free))).toBe('Your plan')
    })
  })
}
