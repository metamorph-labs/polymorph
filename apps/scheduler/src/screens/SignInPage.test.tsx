import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { CARD, open } from '../test/open'

describe('Signing in', () => {
  it('says it is a demonstration with invented people, and is accessible', async () => {
    open('/sign-in', { account: null })
    expect(screen.getByRole('heading', { name: 'Welcome to Linden Desk', level: 1 })).toBeTruthy()
    expect(screen.getByText('This is a demonstration')).toBeTruthy()
    expect(
      screen.getByText(/Every patient, member of staff and clinic here is invented/),
    ).toBeTruthy()
    await expectAccessible()
  })

  it('signs in as the account chosen and lands on today', async () => {
    open('/sign-in', { account: null })
    await userEvent.click(screen.getByRole('radio', { name: /Helen Marsh/ }), CARD)
    await userEvent.click(screen.getByRole('button', { name: 'Continue as Helen' }))
    expect(
      await screen.findByRole('heading', { name: 'Good morning, Helen', level: 1 }),
    ).toBeTruthy()
    expect(window.location.pathname).toBe('/today')
    expect(screen.getByRole('link', { name: 'Insights' })).toBeTruthy()
  })

  it('keeps the address that was asked for', async () => {
    open('/patients', { account: null })
    expect(screen.getByRole('heading', { name: 'Welcome to Linden Desk' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /^Continue as / }))
    expect(await screen.findByRole('heading', { name: 'Patients', level: 1 })).toBeTruthy()
  })

  it('shows a practitioner no desk pages', async () => {
    open('/sign-in', { account: null })
    await userEvent.click(screen.getByRole('radio', { name: /Dr Tomas Adeyemi/ }), CARD)
    await userEvent.click(screen.getByRole('button', { name: 'Continue as Tomas' }))
    expect(await screen.findByRole('heading', { name: 'Good morning, Tomas' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Waiting list' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Insights' })).toBeNull()
  })
})
