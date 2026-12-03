import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('Settings', () => {
  it('draws the choices and is accessible', async () => {
    open('/settings')
    expect(screen.getByRole('heading', { name: 'Settings', level: 1 })).toBeTruthy()
    for (const group of ['Appearance', 'Dates and times', 'Security', 'Demo data']) {
      expect(screen.getByRole('heading', { name: group })).toBeTruthy()
    }
    expect(
      screen.getByText('Thursday, 3 December 2026, 10:40. The week starts on Monday.'),
    ).toBeTruthy()
    await expectAccessible()
  })

  it('changes the clock and the week’s first day, and shows what that reads like', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('radio', { name: '12-hour' }))
    expect(await screen.findByText(/^Thursday, 3 December 2026, 10:40\sam\./i)).toBeTruthy()
    await userEvent.click(await screen.findByRole('combobox', { name: /Week starts on/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Sunday' }))
    expect(await screen.findByText(/The week starts on Sunday\.$/)).toBeTruthy()
    await userEvent.click(await screen.findByRole('combobox', { name: /Region/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'United States' }))
    expect(await screen.findByText(/^Thursday, December 3, 2026, /)).toBeTruthy()
  })

  it('changes the desk PIN, and says what is wrong with each field first', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Change PIN' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change your desk PIN' })
    const save = within(dialog).getByRole('button', { name: 'Change PIN' })
    await userEvent.click(save)
    expect(await within(dialog).findByText('Enter your current PIN.')).toBeTruthy()
    expect(within(dialog).getByText('Enter a new PIN.')).toBeTruthy()

    await userEvent.click(within(dialog).getByLabelText(/^Current PIN/))
    await userEvent.keyboard('1111')
    await userEvent.click(within(dialog).getByLabelText(/^New PIN(?! again)/))
    await userEvent.keyboard('12ab')
    await userEvent.click(within(dialog).getByLabelText(/^New PIN again/))
    await userEvent.keyboard('9')
    expect(await within(dialog).findByText('That is not your current PIN.')).toBeTruthy()
    expect(within(dialog).getByText('A PIN is four to six digits, and nothing else.')).toBeTruthy()
    expect(within(dialog).getByText('The two new PINs do not match.')).toBeTruthy()

    for (const [label, value] of [
      [/^Current PIN/, '2468'],
      [/^New PIN(?! again)/, '13579'],
      [/^New PIN again/, '13579'],
    ] as const) {
      const field = within(dialog).getByLabelText(label)
      await userEvent.clear(field)
      await userEvent.click(field)
      await userEvent.keyboard(value)
    }
    await userEvent.click(save)
    expect(await screen.findByText('Your PIN is changed')).toBeTruthy()
  })

  it('locks the desk, refuses a wrong PIN and opens where the person was', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Lock now' }))
    expect(
      await screen.findByRole('heading', { name: 'The desk is locked, Priya', level: 1 }),
    ).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Patients' })).toBeNull()
    await expectAccessible()
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(await screen.findByText('Enter your desk PIN.')).toBeTruthy()
    await userEvent.click(screen.getByLabelText(/^Desk PIN/))
    await userEvent.keyboard('1111{Enter}')
    expect(await screen.findByText('That is not your PIN. Try again.')).toBeTruthy()
    await userEvent.clear(screen.getByLabelText(/^Desk PIN/))
    await userEvent.click(screen.getByLabelText(/^Desk PIN/))
    await userEvent.keyboard('2468{Enter}')
    expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeTruthy()
    expect(window.location.pathname).toBe('/settings')
  })

  it('resets the demo data after asking', async () => {
    open('/settings', {
      initial: { patients: [], appointments: [], waitlist: [] },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Reset the demo data' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset the demo data?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reset' }))
    expect(await screen.findByText('The demo data is back as it started')).toBeTruthy()
    await userEvent.click(await screen.findByRole('link', { name: 'Patients' }))
    await vi.waitFor(() =>
      expect(screen.getByText(/people registered across the three clinics/)).toBeTruthy(),
    )
    expect(await screen.findByRole('link', { name: 'Caleb Abara' })).toBeTruthy()
  })

  it('takes the tour again from the main screen', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Take the tour again' }))
    expect(await screen.findByText('Welcome to the desk')).toBeTruthy()
    expect(window.location.pathname).toBe('/today')
  })

  it('asks before signing out', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog', { name: /Sign out/ })
    await userEvent.click(within(dialog).getByRole('button', { name: /Sign out/ }))
    expect(await screen.findByRole('heading', { name: 'Welcome to Linden Desk' })).toBeTruthy()
  })
})
