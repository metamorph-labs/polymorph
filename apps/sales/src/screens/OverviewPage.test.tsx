import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('The overview', () => {
  it('shows the four figures, every chart and what needs attention, and passes axe', async () => {
    open('/')
    expect(await screen.findByRole('heading', { name: 'Good to see you, Mara' })).toBeTruthy()
    expect(screen.getByText('Corvane sales, Oct 1 – Dec 31, 2026')).toBeTruthy()
    for (const label of ['Revenue', 'Open pipeline', 'Win rate', 'Average deal'])
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    for (const name of [
      'Won revenue adding up over the period',
      'The value of open deals in each stage, by rep',
      'How far the deals closed in the period came',
      'Won revenue for each rep, week by week',
      'Won revenue by the region of the account',
    ])
      expect(screen.getAllByRole('figure', { name: new RegExp(name) }).length).toBe(1)
    const attention = screen.getByRole('list', { name: 'Deals that need attention' })
    expect(within(attention).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(screen.getByRole('meter', { name: 'Team quota attainment' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('says how each figure moved in words, and stops when the comparison is off', async () => {
    open('/')
    await screen.findByRole('heading', { name: 'Good to see you, Mara' })
    expect(screen.getAllByText(/(Up|Down) .+ on last quarter/).length).toBeGreaterThan(2)
    expect(screen.getAllByText('Against last quarter').length).toBe(4)
    await userEvent.click(screen.getByRole('button', { name: 'Compare' }))
    await vi.waitFor(() => expect(screen.queryByText('Against last quarter')).toBeNull())
    expect(screen.queryByText(/(Up|Down) .+ on last quarter/)).toBeNull()
  })

  it('counts another period when asked', async () => {
    open('/')
    await screen.findByRole('heading', { name: 'Good to see you, Mara' })
    await userEvent.click(screen.getByRole('radio', { name: 'Year' }))
    expect(await screen.findByText('Corvane sales, Jan 1 – Dec 31, 2026')).toBeTruthy()
    expect(screen.getAllByText('Against last year').length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('radio', { name: 'Month' }))
    expect(await screen.findByText('Corvane sales, Dec 1 – Dec 31, 2026')).toBeTruthy()
  })

  it('offers dates of its own, and a way back from dates when nothing happened', async () => {
    open('/', {
      initial: { period: { preset: 'custom', custom: { start: 100, end: 130 }, compare: true } },
    })
    expect(
      await screen.findByRole('heading', { name: 'Nothing happened in these dates' }),
    ).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Dates' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Show this quarter' }))
    expect(await screen.findByText('Corvane sales, Oct 1 – Dec 31, 2026')).toBeTruthy()
    expect(screen.getAllByText('Revenue').length).toBeGreaterThan(0)
  })

  it('opens a deal that needs attention', async () => {
    open('/')
    const attention = await screen.findByRole('list', { name: 'Deals that need attention' })
    await userEvent.click(
      within(attention).getByRole('link', { name: /Fjordline Cargo: Network rollout/ }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Fjordline Cargo: Network rollout', level: 1 }),
    ).toBeTruthy()
  })
})
