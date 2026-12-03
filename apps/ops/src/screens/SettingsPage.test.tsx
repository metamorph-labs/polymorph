import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Settings', () => {
  it('holds the account, the appearance, the console and the data, and passes axe', async () => {
    open('/settings')
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy()
    for (const group of ['Account', 'Appearance', 'Console', 'Notifications', 'Demo data']) {
      expect(screen.getByRole('heading', { name: group })).toBeTruthy()
    }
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
    expect(options.map((option) => option.textContent)).toEqual(
      expect.arrayContaining(['Terminal', 'Desktop', 'Plain', 'Press']),
    )
  })

  it('writes every time in the zone the person chooses', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('radio', { name: 'UTC' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Audit trail' }))
    const table = await screen.findByRole('table', { name: 'Audit trail' })
    expect(within(table).getAllByText(/3 Dec, 1[12]:\d\d/).length).toBeGreaterThan(0)
  })

  it('lists the keyboard shortcuts', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Keyboard shortcuts' }))
    expect(await screen.findByText('Filter log lines, on Logs')).toBeTruthy()
  })

  it('resets the demo data after asking', async () => {
    open('/access')
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Terraform' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Revoke' }))
    const revoke = await screen.findByRole('alertdialog')
    await userEvent.click(within(revoke).getByRole('button', { name: 'Revoke token' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Settings' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reset' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the demo data?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset the data' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Access' }))
    expect(await screen.findByRole('button', { name: 'Actions for Terraform' })).toBeTruthy()
  })

  it('signs out after asking, and shows the sign-in screen', async () => {
    open('/settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog', { name: 'Sign out of Nightjar?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Nightjar' })).toBeTruthy()
  })
})
