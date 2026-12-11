import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { testData } from '../test/data'
import { audit, open } from '../test/open'

const data = testData()
const largest = [...data.accounts].sort(
  (one, other) => other.mrr - one.mrr || one.name.localeCompare(other.name),
)[0]

describe('Accounts', () => {
  it('lists every account, largest first, a page at a time, and passes axe', async () => {
    open('/accounts')
    const list = await screen.findByRole('list', { name: 'Accounts' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(12)
    expect(within(list).getAllByRole('link')[0]?.textContent).toContain(largest?.name ?? '')
    expect(screen.getByRole('heading', { name: 'Pick an account' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('opens one account beside the list with what it has done', async () => {
    open(`/accounts/${largest?.id ?? ''}`)
    expect(await screen.findByRole('heading', { name: largest?.name ?? '', level: 2 })).toBeTruthy()
    expect(screen.getByText(largest?.id ?? '')).toBeTruthy()
    const history = screen.getByRole('list', { name: /has done, newest first/ })
    expect(within(history).getAllByRole('listitem').length).toBeGreaterThan(1)
    expect(screen.getByRole('img', { name: /Feature uses a week/ })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('finds an account by name and says so when nothing matches', async () => {
    open('/accounts')
    await screen.findByRole('list', { name: 'Accounts' })
    const search = screen.getByRole('searchbox', { name: 'Search accounts' })
    await userEvent.fill(search, largest?.name ?? '')
    expect(await screen.findByText(/of 2,\d\d\d accounts/)).toBeTruthy()
    await userEvent.fill(search, `${largest?.name ?? ''}zzzz`)
    expect(await screen.findByRole('heading', { name: 'No account matches' })).toBeTruthy()
  })

  it('shows only the accounts behind a number, and every account again when asked', async () => {
    open('/accounts', {
      initial: { drill: { label: 'Upgrades · Week of Nov 2', accounts: [3, 5, 8] } },
    })
    expect(await screen.findByText('3 accounts behind a number')).toBeTruthy()
    expect(screen.getByText('From Upgrades · Week of Nov 2.')).toBeTruthy()
    expect(
      within(screen.getByRole('list', { name: 'Accounts' })).getAllByRole('listitem'),
    ).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: 'Show every account' }))
    expect(await screen.findByRole('navigation', { name: 'Pages of accounts' })).toBeTruthy()
  })

  it('says so at the address of an account that does not exist', async () => {
    open('/accounts/a-0')
    expect(await screen.findByRole('heading', { name: 'No account at this address' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to every account' })).toBeTruthy()
  })
})
