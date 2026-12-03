import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('Sign in', () => {
  it('offers the three stand-in accounts and is accessible', async () => {
    open('/sign-in', { account: null })
    expect(screen.getByRole('heading', { name: 'Welcome to Cairn' })).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    await expectAccessible()
  })

  it('signs in as the chosen person and opens their start page', async () => {
    open('/sign-in', { account: null })
    await userEvent.click(screen.getByText('Tomasz Wren'))
    await userEvent.click(screen.getByRole('button', { name: 'Continue as Tomasz' }))
    expect(await screen.findByRole('heading', { name: 'Good to see you, Tomasz' })).toBeTruthy()
    expect(window.location.pathname).toBe('/my-work')
  })

  it('keeps the address that was asked for', async () => {
    open('/team', { account: null })
    expect(screen.getByRole('heading', { name: 'Welcome to Cairn' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Continue as Ines' }))
    expect(await screen.findByRole('heading', { name: 'Team' })).toBeTruthy()
    expect(window.location.pathname).toBe('/team')
  })
})
