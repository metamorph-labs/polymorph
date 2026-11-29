import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { navigate } from '../router'
import { open } from '../test/open'

describe('Settings', () => {
  it('holds the profile, the appearance, the notifications and the account', () => {
    open('/settings')
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy()
    for (const group of ['Profile', 'Appearance', 'Notifications', 'Account']) {
      expect(screen.getByRole('heading', { name: group })).toBeTruthy()
    }
    expect(screen.getByRole('radiogroup', { name: 'Mode' })).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Delays and gate changes' })).toBeTruthy()
  })

  it('changes the currency every price is written in', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('combobox', { name: 'Currency' }))
    await userEvent.click(await screen.findByRole('option', { name: /EUR/ }))
    navigate('/explore')
    expect(await screen.findByText('€138 per night')).toBeTruthy()
  })

  it('hides the delay notice when its notifications are switched off', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('switch', { name: 'Delays and gate changes' }))
    navigate('/trips/trip-lisbon')
    expect(await screen.findByRole('heading', { name: 'Lisbon in spring' })).toBeTruthy()
    expect(screen.queryByText(/Flight OB 214 leaves 55 minutes late/)).toBeNull()
  })

  it('switches the mode on the whole document', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark')
    await userEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(document.documentElement.getAttribute('data-mode')).toBe('light')
  })

  it('offers each theme the build compiled', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('combobox', { name: 'Theme' }))
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual(
      expect.arrayContaining(['Pebble', 'Pastel', 'Journal', 'Press']),
    )
  })

  it('signs out after asking, and shows the sign-in screen', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out of Outbound?' })
    expect(dialog).toBeTruthy()
    await userEvent.click(
      Array.from(dialog.querySelectorAll('button')).find(
        (button) => button.textContent === 'Sign out',
      ) as HTMLElement,
    )
    expect(await screen.findByRole('heading', { name: 'Sign in to Outbound' })).toBeTruthy()
    expect(window.location.pathname).toBe('/sign-in')
  })

  it('stays signed in when the person says so', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Stay signed in' }))
    // The page behind the dialog is hidden from roles until the dialog has closed.
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy()
  })
})
