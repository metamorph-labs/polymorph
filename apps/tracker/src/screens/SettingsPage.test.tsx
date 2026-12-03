import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('Settings', () => {
  it('draws every group and is accessible', async () => {
    open('/settings')
    expect(screen.getByRole('heading', { name: 'Settings', level: 1 })).toBeTruthy()
    for (const group of [
      'Profile',
      'Appearance',
      'Preferences',
      'Notifications',
      'Demo data',
      'Account',
    ]) {
      expect(screen.getByRole('heading', { name: group })).toBeTruthy()
    }
    await expectAccessible()
  })

  it('changes how many rows a page of the list holds', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('radio', { name: '50' }))
    await userEvent.click(
      within(screen.getByRole('navigation', { name: 'Cairn' })).getByRole('link', {
        name: 'Issues',
      }),
    )
    expect(await screen.findByText(/^1 to 50 of/)).toBeTruthy()
  })

  it('turns single-key shortcuts off', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('switch', { name: 'Single-key shortcuts' }))
    await userEvent.keyboard('?')
    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'See all shortcuts' }))
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeTruthy()
  })

  it('asks before signing out, then shows the sign-in page', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog', { name: /Sign out/ })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Welcome to Cairn' })).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
