import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open, undoOf } from '../test/open'

describe('The waiting list', () => {
  it('lists who is waiting, longest first, and is accessible', async () => {
    open('/waiting-list')
    expect(screen.getByRole('heading', { name: 'Waiting list', level: 1 })).toBeTruthy()
    const list = screen.getByRole('list', { name: 'People waiting' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(8)
    expect(items[0]?.textContent).toContain('Mateo Easton')
    expect(screen.getByText('Choose someone from the list')).toBeTruthy()
    await expectAccessible()
  })

  it('shows what one person wants and the times that fit', async () => {
    open('/waiting-list/w-17')
    expect(screen.getByRole('heading', { name: 'Beatrix Okafor' })).toBeTruthy()
    expect(screen.getByText('GP consultation')).toBeTruthy()
    const times = screen.getByRole('list', { name: 'Free times' })
    expect(within(times).getAllByRole('listitem').length).toBeGreaterThan(0)
    await expectAccessible()
  })

  it('books a time that fits, takes the person off the list, and undoes both', async () => {
    open('/waiting-list/w-17')
    const times = screen.getByRole('list', { name: 'Free times' })
    await userEvent.click(
      within(times).getAllByRole('button', { name: /^Book / })[0] as HTMLElement,
    )
    expect(await screen.findByText(/^Beatrix Okafor is booked for /)).toBeTruthy()
    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'People waiting' })).getAllByRole('listitem'),
      ).toHaveLength(7),
    )
    await userEvent.click(undoOf(/^Beatrix Okafor is booked for /))
    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'People waiting' })).getAllByRole('listitem'),
      ).toHaveLength(8),
    )
  })

  it('takes someone off the list after asking', async () => {
    open('/waiting-list/w-17')
    await userEvent.click(screen.getByRole('button', { name: 'Take off the list' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Take Beatrix Okafor off the list?',
    })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take off the list' }))
    expect(await screen.findByText('Beatrix Okafor is off the waiting list')).toBeTruthy()
    expect(window.location.pathname).toBe('/waiting-list')
  })

  it('adds someone, and wants to know who and for what', async () => {
    open('/waiting-list')
    await userEvent.click(screen.getByRole('button', { name: 'Add someone' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add to the waiting list' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add to the list' }))
    expect(await within(dialog).findByText('Choose who is waiting.')).toBeTruthy()
    expect(within(dialog).getByText('Choose what they are waiting for.')).toBeTruthy()
  })

  it('says so when nobody is waiting', () => {
    open('/waiting-list', { initial: { waitlist: [] } })
    expect(screen.getByText('Nobody is waiting.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Nobody is waiting' })).toBeTruthy()
  })
})
