import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('The team', () => {
  it('ranks the reps, shows deal size against cycle, and passes axe', async () => {
    open('/team')
    expect(await screen.findByRole('heading', { name: 'Team', level: 1 })).toBeTruthy()
    expect(screen.getByText('The leaderboard, Oct 1 – Dec 31, 2026')).toBeTruthy()
    const table = screen.getByRole('grid', { name: 'Leaderboard' })
    const rows = within(table).getAllByRole('row')
    expect(rows.length).toBe(9)
    expect(rows[1]?.textContent).toContain('Amara Nwosu')
    expect(
      screen.getAllByRole('figure', { name: /days from created to closed against its value/ })
        .length,
    ).toBe(1)
    expect(await audit()).toEqual([])
  })

  it('opens a rep’s detail in the row', async () => {
    open('/team')
    await userEvent.click(await screen.findByRole('button', { name: 'Details for Amara Nwosu' }))
    expect(await screen.findByText('Largest open deals')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'See in the pipeline' })).toBeTruthy()
  })

  it('follows the period', async () => {
    open('/team')
    await userEvent.click(await screen.findByRole('radio', { name: 'Year' }))
    expect(await screen.findByText('The leaderboard, Jan 1 – Dec 31, 2026')).toBeTruthy()
  })

  it('refuses a quota of nothing, then saves the quotas and moves attainment', async () => {
    open('/team')
    const table = await screen.findByRole('grid', { name: 'Leaderboard' })
    const amara = () =>
      within(table)
        .getAllByRole('row')
        .find((row) => row.textContent?.includes('Amara Nwosu'))
    expect(amara()?.textContent).toContain('127%')
    await userEvent.click(screen.getByRole('button', { name: 'Edit quotas' }))
    const dialog = await screen.findByRole('dialog', { name: 'Quarterly quotas' })
    expect(await audit()).toEqual([])
    const field = within(dialog).getByRole('textbox', { name: /Amara Nwosu/ })
    await userEvent.clear(field)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save quotas' }))
    expect(
      (await within(dialog).findAllByText('Enter a quota above zero.')).length,
    ).toBeGreaterThan(0)
    await userEvent.click(field)
    await userEvent.keyboard('405000')
    await userEvent.tab()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save quotas' }))
    expect((await screen.findAllByText('Quotas saved')).length).toBeGreaterThan(0)
    expect(amara()?.textContent).toContain('50%')
  })
})
