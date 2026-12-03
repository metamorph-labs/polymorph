import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('An account', () => {
  it('shows its figures, revenue by quarter, deals, history and people, and passes axe', async () => {
    open('/accounts/a-18')
    expect(await screen.findByRole('heading', { name: 'Fjordline Cargo', level: 1 })).toBeTruthy()
    expect(screen.getAllByText('Won to date').length).toBeGreaterThan(0)
    expect(
      screen.getAllByRole('figure', { name: /Won revenue in each of the last eight quarters/ })
        .length,
    ).toBe(1)
    const deals = screen.getByRole('grid', { name: 'Every deal with this account' })
    expect(
      within(deals).getByRole('link', { name: 'Fjordline Cargo: Network rollout' }),
    ).toBeTruthy()
    expect(screen.getByRole('list', { name: 'History of Fjordline Cargo' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'People at this account' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('starts a deal that already names the account', async () => {
    open('/accounts/a-18')
    const page = within(await screen.findByRole('main'))
    await userEvent.click(await page.findByRole('button', { name: 'New deal' }))
    const drawer = await screen.findByRole('dialog', { name: 'New deal' })
    const field = within(drawer).getByRole<HTMLInputElement>('combobox', { name: /Account/ })
    expect(field.value).toBe('Fjordline Cargo')
  })

  it('goes back to the list', async () => {
    open('/accounts/a-18')
    await userEvent.click(await screen.findByRole('button', { name: 'Accounts' }))
    expect(await screen.findByRole('heading', { name: 'Accounts', level: 1 })).toBeTruthy()
  })

  it('says so when the address names no account', async () => {
    open('/accounts/a-0')
    expect(await screen.findByRole('heading', { name: 'This account isn’t here' })).toBeTruthy()
  })
})
