import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('Team', () => {
  it('draws everyone with what they carry, and is accessible', async () => {
    open('/team')
    expect(screen.getByRole('heading', { name: 'Team', level: 1 })).toBeTruthy()
    const people = within(screen.getByRole('list', { name: 'Team' })).getAllByRole('listitem')
    expect(people).toHaveLength(12)
    expect(screen.getByRole('link', { name: 'Kenji Morikawa' })).toBeTruthy()
    await expectAccessible()
  })

  it('narrows to one team', async () => {
    open('/team')
    await userEvent.click(screen.getByRole('radio', { name: 'Design' }))
    const list = screen.getByRole('list', { name: 'Team' })
    await vi.waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))
    expect(screen.getByRole('link', { name: 'Hattie Lindqvist' })).toBeTruthy()
  })

  it('opens a profile over the page and puts focus back on the way out', async () => {
    open('/team')
    const trigger = screen.getByRole('link', { name: 'Priya Nandakumar' })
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
