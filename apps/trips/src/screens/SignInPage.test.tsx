import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { focusAfter } from '@polymorph/engine/testing'

import { open } from '../test/open'

const signedOut = { initial: { signedIn: false } }

describe('Sign in', () => {
  it('shows the phone step first, with both providers', () => {
    open('/sign-in', signedOut)
    expect(screen.getByRole('heading', { name: 'Sign in to Outbound' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Send code' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continue with Microsoft' })).toBeTruthy()
  })

  it('refuses to send a code to no number', async () => {
    open('/sign-in', signedOut)
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
    expect(await screen.findByText('Enter your phone number')).toBeTruthy()
    expect(screen.queryByText('Six-digit code')).toBeNull()
  })

  it('takes a number, then any six digits, and opens Explore', async () => {
    open('/sign-in', signedOut)
    await userEvent.type(screen.getByRole('textbox'), '2079460958')
    // Enter in the field sends the code, and the new step's title takes focus.
    const focused = await focusAfter(() => userEvent.keyboard('{Enter}'))
    expect(screen.getByText(/Any six digits work/)).toBeTruthy()
    expect(focused).toBe(screen.getByRole('heading', { name: 'Sign in to Outbound' }))
    await userEvent.tab()
    await userEvent.keyboard('123456')
    expect(await screen.findByRole('heading', { name: 'Explore' })).toBeTruthy()
    expect(window.location.pathname).toBe('/explore')
  })

  it('refuses a short code, and goes back to the number', async () => {
    open('/sign-in', signedOut)
    await userEvent.type(screen.getByRole('textbox'), '2079460958')
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Verify' }))
    expect(await screen.findByText('Enter all six digits')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Use another number' }))
    expect(await screen.findByRole('button', { name: 'Send code' })).toBeTruthy()
  })

  it('signs in at once with a provider, and keeps the address that was asked for', async () => {
    open('/stays/kyoto-machiya', signedOut)
    expect(screen.getByRole('heading', { name: 'Sign in to Outbound' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    expect(await screen.findByRole('heading', { name: 'Machiya on Sanjo' })).toBeTruthy()
    expect(window.location.pathname).toBe('/stays/kyoto-machiya')
  })
})
