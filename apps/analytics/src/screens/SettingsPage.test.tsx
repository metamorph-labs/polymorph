import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Settings', () => {
  it('holds the appearance, the numbers, the demo and the account, and passes axe', async () => {
    open('/settings')
    expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeTruthy()
    for (const group of ['Appearance', 'Numbers and dates', 'This demo', 'Account'])
      expect(screen.getByRole('heading', { name: group })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('switches the mode on the whole document', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('radio', { name: 'Light' }))
    expect(document.documentElement.getAttribute('data-mode')).toBe('light')
    await userEvent.click(await screen.findByRole('radio', { name: 'Dark' }))
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark')
  })

  it('offers each system and palette the build compiled', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Design system' }))
    const options = await screen.findAllByRole('option')
    expect(options.length).toBeGreaterThan(2)
  })

  it('writes money in the currency and the number format chosen, on every page', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('combobox', { name: 'Currency' }))
    await userEvent.click(await screen.findByRole('option', { name: /Euro/ }))
    await userEvent.click(await screen.findByRole('combobox', { name: 'Number format' }))
    await userEvent.click(await screen.findByRole('option', { name: 'German (Germany)' }))
    expect(await screen.findByText(/One and a quarter million reads 1\.150\.000\s€\./)).toBeTruthy()
    await userEvent.click(await screen.findByRole('link', { name: 'Accounts' }))
    const list = await screen.findByRole('list', { name: 'Accounts' })
    expect(within(list).getAllByText(/\d\s€/).length).toBeGreaterThan(0)
  })

  it('starts the week on the day chosen, in a weekly report', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('radio', { name: 'Sunday' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Reports' }))
    await userEvent.click(
      await screen.findByRole('link', { name: 'Sign-ups against last quarter' }),
    )
    const table = await screen.findByRole('grid', { name: /the same numbers/ })
    // 31 May 2026 is a Sunday.
    expect(await within(table).findByText('Week of May 31')).toBeTruthy()
  })

  it('lists the keyboard shortcuts', async () => {
    open('/settings')
    const page = await screen.findByRole('main')
    await userEvent.click(within(page).getByRole('button', { name: 'Keyboard shortcuts' }))
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeTruthy()
  })

  it('resets the demo data after asking, and keeps the settings', async () => {
    open('/settings', { initial: { reports: [], pins: [] } })
    await userEvent.click(await screen.findByRole('button', { name: 'Reset' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the demo data?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset the data' }))
    expect(await screen.findByText('The demo data is fresh again.')).toBeTruthy()
    await userEvent.click(await screen.findByRole('link', { name: 'Reports' }))
    expect(await screen.findByText('28 reports')).toBeTruthy()
  })
})
