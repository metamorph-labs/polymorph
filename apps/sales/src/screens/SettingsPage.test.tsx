import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { setMode } from '@polymorph/engine/runtime'
import { installTestTheme } from '@polymorph/engine/testing'

import { audit, open } from '../test/open'

// A test here may leave the document in another mode, which the next must not start from.
afterEach(() => {
  setMode('light')
  installTestTheme()
})

describe('Settings', () => {
  it('holds the appearance, selling, the demo and the account, and passes axe', async () => {
    open('/settings')
    expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeTruthy()
    for (const group of ['Appearance', 'Selling', 'Demo', 'Account'])
      expect(screen.getByRole('heading', { name: group })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('switches the mode on the whole document', async () => {
    open('/settings')
    const page = within(await screen.findByRole('main'))
    await userEvent.click(await page.findByRole('radio', { name: 'Light' }))
    expect(document.documentElement.getAttribute('data-mode')).toBe('light')
    await userEvent.click(page.getByRole('radio', { name: 'Dark' }))
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark')
  })

  it('moves the quarters with the fiscal year', async () => {
    open('/settings')
    expect(await screen.findByText(/Today is in Q4 2026\./)).toBeTruthy()
    await userEvent.click(screen.getByRole('combobox', { name: 'Fiscal year starts' }))
    await userEvent.click(await screen.findByRole('option', { name: 'February' }))
    expect(await screen.findByText(/Today is in Q4 FY27\./)).toBeTruthy()
    // A Select's list hides the rest of the page from roles until it has closed.
    await userEvent.click((await screen.findAllByRole('link', { name: 'Forecast' }))[0]!)
    expect(await screen.findByText('Q4 FY27, Nov 1, 2026 – Jan 31, 2027')).toBeTruthy()
  })

  it('lists the keyboard shortcuts', async () => {
    open('/settings')
    const page = within(await screen.findByRole('main'))
    await userEvent.click(page.getByRole('button', { name: 'Keyboard shortcuts' }))
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeTruthy()
  })

  it('resets the demo data after a confirmation', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Reset' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the demo data?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset the data' }))
    expect(
      (await screen.findAllByText('The demo data is back to the start')).length,
    ).toBeGreaterThan(0)
  })

  it('signs out', async () => {
    open('/settings')
    const page = within(await screen.findByRole('main'))
    await userEvent.click(page.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Plumbline' })).toBeTruthy()
  })
})
