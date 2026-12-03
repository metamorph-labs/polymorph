import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

describe('Sign in', () => {
  it('is where a signed-out visit lands, and passes axe', async () => {
    open('/', { initial: { accountId: null } })
    expect(await screen.findByRole('heading', { name: 'Sign in to Nightjar' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('signs in as the account the person picks', async () => {
    open('/sign-in', { initial: { accountId: null } })
    await userEvent.click(await screen.findByText('Tomasz Wieczorek'))
    await userEvent.click(await screen.findByRole('button', { name: 'Continue as Tomasz' }))
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeTruthy()
    expect(screen.getAllByText('Tomasz Wieczorek').length).toBeGreaterThan(0)
  })

  it('shows a page that names nothing as not found, with a way out', async () => {
    open('/nowhere')
    expect(await screen.findByRole('link', { name: 'Go to the overview' })).toBeTruthy()
  })
})
