import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Accounts', () => {
  it('lists every account with its pipeline, and passes axe', async () => {
    open('/accounts')
    expect(await screen.findByRole('heading', { name: 'Accounts', level: 1 })).toBeTruthy()
    expect(screen.getByText('44 carriers Corvane sells to')).toBeTruthy()
    const table = screen.getByRole('grid', { name: 'Accounts' })
    expect(within(table).getAllByRole('row').length).toBe(13)
    expect(await audit()).toEqual([])
  })

  it('finds an account by its city, and says so when nothing matches', async () => {
    open('/accounts')
    const search = await screen.findByRole('searchbox', { name: 'Search accounts' })
    await userEvent.fill(search, 'Bergen')
    expect(await screen.findByText('1 of 44 accounts')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Fjordline Cargo' })).toBeTruthy()
    await userEvent.fill(search, 'Bergenzzz')
    expect(await screen.findByRole('heading', { name: 'No account matches' })).toBeTruthy()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!)
    expect(await screen.findByText('44 of 44 accounts')).toBeTruthy()
  })

  it('filters by region and turns the page', async () => {
    open('/accounts')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Region' }))
    await userEvent.click(await screen.findByRole('option', { name: 'EMEA' }))
    expect(await screen.findByText(/^\d+ of 44 accounts$/)).toBeTruthy()
    expect(screen.queryByText('44 of 44 accounts')).toBeNull()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!)
    const pages = await screen.findByRole('navigation', { name: 'Pages of accounts' })
    await userEvent.click(within(pages).getByRole('button', { name: /2/ }))
    const table = screen.getByRole('grid', { name: 'Accounts' })
    expect(within(table).queryByRole('link', { name: 'Fjordline Cargo' })).toBeNull()
  })

  it('opens an account', async () => {
    open('/accounts')
    await userEvent.click(await screen.findByRole('link', { name: 'Fjordline Cargo' }))
    expect(await screen.findByRole('heading', { name: 'Fjordline Cargo', level: 1 })).toBeTruthy()
  })
})
