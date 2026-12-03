import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('Team', () => {
  it('draws everyone with what they carry, and is accessible', async () => {
    open('/team')
    expect(screen.getByRole('heading', { name: 'Team', level: 1 })).toBeTruthy()
    expect(screen.getAllByRole('article')).toHaveLength(12)
    expect(screen.getByRole('meter', { name: 'Kenji’s open points' })).toBeTruthy()
    await expectAccessible()
  })

  it('narrows to one team', async () => {
    open('/team')
    await userEvent.click(screen.getByRole('radio', { name: 'Design' }))
    await vi.waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2))
    expect(screen.getByRole('heading', { name: 'Hattie Lindqvist' })).toBeTruthy()
  })

  it('opens a profile over the page and puts focus back on the way out', async () => {
    open('/team')
    const trigger = screen.getByRole('button', { name: 'Open Priya Nandakumar’s profile' })
    await userEvent.click(trigger)
    const profile = await screen.findByRole('dialog', { name: 'Priya Nandakumar' })
    expect(window.location.pathname).toBe('/team/priya')
    expect(within(profile).getByText('priya@fernhill.example')).toBeTruthy()
    await expectAccessible()
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/team'))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
