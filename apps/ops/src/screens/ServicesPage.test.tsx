import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Services', () => {
  it('lists every service and passes axe', async () => {
    open('/services')
    const table = await screen.findByRole('table', { name: 'Services' })
    expect(within(table).getAllByRole('row').length).toBe(13)
    expect(await audit()).toEqual([])
  })

  it('filters by text, and says so when nothing matches', async () => {
    open('/services')
    const search = await screen.findByRole('searchbox', { name: 'Search services' })
    await userEvent.fill(search, 'rat')
    expect(await screen.findByText('1 of 12 services')).toBeTruthy()
    await userEvent.fill(search, 'zzz')
    expect(await screen.findByRole('heading', { name: 'No services match' })).toBeTruthy()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement,
    )
    expect(await screen.findByRole('table', { name: 'Services' })).toBeTruthy()
  })

  it('filters by health', async () => {
    open('/services')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Health' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Degraded' }))
    const table = await screen.findByRole('table', { name: 'Services' })
    await vi.waitFor(() => expect(within(table).getAllByRole('row').length).toBe(2))
    expect(within(table).getByRole('link', { name: 'rates' })).toBeTruthy()
  })
})
