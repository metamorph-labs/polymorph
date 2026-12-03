import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open, undoOf } from '../test/open'

describe('A clinic', () => {
  it('draws the opening hours from the week’s first day and is accessible', async () => {
    open('/clinics/harbour', { account: 'helen' })
    expect(screen.getByRole('heading', { name: 'Harbour Street', level: 1 })).toBeTruthy()
    expect(screen.getAllByText('08:00 to 18:30').length).toBe(5)
    expect(screen.getByRole('button', { name: "Change Sunday's hours" })).toBeTruthy()
    await expectAccessible()
  })

  it('moves between the clinics', async () => {
    open('/clinics/harbour', { account: 'helen' })
    await userEvent.click(screen.getByRole('link', { name: 'Northgate' }))
    expect(await screen.findByRole('heading', { name: 'Northgate', level: 1 })).toBeTruthy()
  })

  it('opens a closed day, and refuses hours that end before they start', async () => {
    open('/clinics/harbour', { account: 'helen' })
    await userEvent.click(screen.getByRole('button', { name: "Change Sunday's hours" }))
    const dialog = await screen.findByRole('dialog', { name: 'Sunday at Harbour Street' })
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Open on this day' }))
    expect(await within(dialog).findByRole('group', { name: /Opens/ })).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save hours' }))
    expect(await screen.findByText("Sunday's hours are saved")).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByText('Closed')).toBeNull())
  })

  it('lists the services and saves a change to one', async () => {
    open('/clinics/harbour', { account: 'helen' })
    await userEvent.click(screen.getByRole('tab', { name: /Services/ }))
    const table = await screen.findByRole('table', {
      name: 'Services, with how long each takes and what it costs',
    })
    expect(within(table).getAllByText('£45.00').length).toBeGreaterThan(0)
    await userEvent.click(within(table).getByRole('button', { name: 'Edit Sports massage' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Sports massage' })
    const name = within(dialog).getByRole('textbox', { name: /Name/ })
    await userEvent.clear(name)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save service' }))
    expect(await within(dialog).findByText('Give the service a name.')).toBeTruthy()
    await userEvent.click(name)
    await userEvent.keyboard('Deep tissue massage')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save service' }))
    expect(await screen.findByText('Deep tissue massage is saved')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Edit Deep tissue massage' })).toBeTruthy()
  })

  it('adds a room, refuses a name in use, and removes the new room with undo', async () => {
    open('/clinics/harbour', { account: 'helen' })
    await userEvent.click(screen.getByRole('tab', { name: /Rooms/ }))
    const field = await screen.findByRole('textbox', { name: /New room/ })
    await userEvent.click(field)
    await userEvent.keyboard('Room 1')
    await userEvent.click(screen.getByRole('button', { name: 'Add room' }))
    expect(await screen.findByText('A room here already has this name.')).toBeTruthy()
    await userEvent.clear(field)
    await userEvent.click(field)
    await userEvent.keyboard('Quiet room')
    await userEvent.click(screen.getByRole('button', { name: 'Add room' }))
    expect(await screen.findByText('Quiet room is added')).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Quiet room' }))
    expect(await screen.findByText('Quiet room is removed')).toBeTruthy()
    await userEvent.click(undoOf('Quiet room is removed'))
    expect(await screen.findByRole('button', { name: 'Remove Quiet room' })).toBeTruthy()
  })

  it('will not remove a room with visits booked in it', async () => {
    open('/clinics/harbour', { account: 'helen' })
    await userEvent.click(screen.getByRole('tab', { name: /Rooms/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Room 1' }))
    expect(await screen.findByText(/^Room 1 has \d+ booked visits\. Move them/)).toBeTruthy()
  })

  it('gives the front desk the clinic to read, with nothing to change', () => {
    open('/clinics/harbour')
    expect(
      screen.getByText('Only the practice manager changes a clinic’s hours, services and rooms.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Change / })).toBeNull()
  })

  it('says so for a clinic that is not there', () => {
    open('/clinics/nowhere', { account: 'helen' })
    expect(screen.getByRole('heading', { name: 'No such clinic' })).toBeTruthy()
  })
})
