import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createSignal } from 'solid-js'

import { installTestTheme } from '@polymorph/engine/testing'

import Button from '../controls/Button'
import { mount } from '../mount'
import FilterBar, { type FilterBarMessages } from './FilterBar'

/**
 * FilterBar's folded form in Solid (`design/components/filter-bar.md`, Behaviour), which the
 * elements render: with `fold="narrow"` the bar's own width puts the filters in the row from
 * `36rem` and behind one control below it, and widening closes the panel, so narrowing again
 * shows it closed.
 */

beforeAll(installTestTheme)

const bar = () => document.querySelector<HTMLElement>('[data-member="filter-bar"]') as HTMLElement

const named = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('button')].find(
    (button) => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name,
  ) ?? null

async function render(width: number, messages?: FilterBarMessages) {
  const [box, setBox] = createSignal(width)
  await mount(() => (
    <div style={{ 'inline-size': `${box()}px` }}>
      <FilterBar isFiltered onClear={() => {}} fold="narrow" messages={messages}>
        <Button size="sm" variant="outline" tone="neutral" label="Status" />
        <Button size="sm" variant="outline" tone="neutral" label="Assignee" />
      </FilterBar>
    </div>
  ))
  return { setBox }
}

describe('FilterBar folds its filters by its own width', () => {
  it('keeps the filters in the row in a wide bar', async () => {
    await render(900)
    await vi.waitFor(() => expect(named('Status')).not.toBeNull())
    expect(bar().hasAttribute('data-folded')).toBe(false)
    expect(named('Filters')).toBeNull()
  })

  it('folds them behind one control in a narrow bar, and opens them in a dialog', async () => {
    await render(340)
    await vi.waitFor(() => expect(bar().hasAttribute('data-folded')).toBe(true))
    expect(named('Status')).toBeNull()
    await userEvent.click(named('Filters') as HTMLElement)
    await vi.waitFor(() => {
      const panel = document.querySelector('[role="dialog"]')
      expect(panel?.getAttribute('aria-label')).toBe('Filters')
      expect(panel?.textContent).toContain('Status')
    })
  })

  it('closes the panel when the bar widens, and shows it closed when it narrows again', async () => {
    const { setBox } = await render(340)
    await vi.waitFor(() => expect(bar().hasAttribute('data-folded')).toBe(true))
    await userEvent.click(named('Filters') as HTMLElement)
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull())
    setBox(900)
    await vi.waitFor(() => expect(bar().hasAttribute('data-folded')).toBe(false))
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
    setBox(340)
    await vi.waitFor(() => expect(bar().hasAttribute('data-folded')).toBe(true))
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('takes its words one at a time', async () => {
    await render(340, { filters: 'Filtres' })
    await vi.waitFor(() => expect(named('Filtres')).not.toBeNull())
    expect(named('Clear filters')).not.toBeNull()
  })
})
