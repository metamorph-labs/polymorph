import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for the ids a Tabs strip's tabs and panels name each other by
 * (`design/components/tabs.md`, A11y), which every web shell's `tabs.test`
 * calls with its own adapter. A tab's `aria-controls` names its panel, and the
 * panel's `aria-labelledby` names the tab. Both are lists of ids separated by
 * whitespace, and each renderer makes the ids from the tab's value, which may
 * hold any text. So the law mounts the states fixture entry whose values hold
 * spaces, and reads that each reference is one id that resolves to the other
 * part, and that the application still receives its own value.
 */

const STATE = 'values with spaces — each tab names its panel by one id'

const WAIT = { timeout: 2000, interval: 25 }

export interface TabsIdsLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

/** ASCII whitespace, which separates the ids of an id reference list. */
const SPACE = /[\t\n\f\r ]/

function tabsOf(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[role="tab"]')]
}

/** The tab is one id, its `aria-controls` is one id, and that id is a panel labelled by the tab. */
function namesItsPanel(tab: HTMLElement): void {
  const label = tab.textContent?.trim() ?? ''
  expect(tab.id, `${label}: the tab's id`).not.toBe('')
  expect(tab.id, `${label}: the tab's id`).not.toMatch(SPACE)
  const controls = tab.getAttribute('aria-controls') ?? ''
  expect(controls, `${label}: aria-controls`).not.toBe('')
  expect(controls, `${label}: aria-controls`).not.toMatch(SPACE)
  const panel = document.getElementById(controls)
  expect(panel, `${label}: the panel aria-controls names`).not.toBeNull()
  expect(panel?.getAttribute('role')).toBe('tabpanel')
  expect(panel?.getAttribute('aria-labelledby'), `${label}: the panel's aria-labelledby`).toBe(
    tab.id,
  )
  expect(panel?.textContent).toContain(label)
}

export function tabsIdsLaw({ shell, adapter }: TabsIdsLaw): void {
  describe(`${shell} Tabs — the ids its tabs and panels name each other by`, () => {
    beforeAll(installTestTheme)

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
    })

    it('gives every tab one id, and names the current panel by one id', async () => {
      const { root, unmount } = await adapter.mount('Tabs', { state: STATE })
      unmounts.push(unmount)
      const tabs = await vi.waitFor(() => {
        const found = tabsOf(root)
        expect(found).toHaveLength(2)
        return found
      }, WAIT)
      for (const tab of tabs) {
        expect(tab.id).not.toMatch(SPACE)
        expect(tab.getAttribute('aria-controls') ?? '').not.toMatch(SPACE)
      }
      expect(new Set(tabs.map((tab) => tab.id)).size, 'two tabs share an id').toBe(2)
      await vi.waitFor(() => namesItsPanel(tabs[0] as HTMLElement), WAIT)
    })

    it('reports the value the application gave, and shows the panel the new tab names', async () => {
      const changes: string[] = []
      const { root, unmount } = await adapter.mount('Tabs', {
        state: STATE,
        overrides: { onChange: (value: string) => void changes.push(value) },
      })
      unmounts.push(unmount)
      const second = await vi.waitFor(() => {
        const found = tabsOf(root)[1]
        expect(found).toBeDefined()
        return found as HTMLElement
      }, WAIT)
      await userEvent.click(second)
      await vi.waitFor(() => expect(changes).toEqual(['In a list']), WAIT)
      await vi.waitFor(() => {
        expect(second.getAttribute('aria-selected')).toBe('true')
        namesItsPanel(second)
      }, WAIT)
    })
  })
}
