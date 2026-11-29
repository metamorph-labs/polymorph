import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { open } from '../test/open'

describe('Itinerary', () => {
  it('lists the bookings day by day, with the countdown and the way to the budget', () => {
    open('/trips/trip-lisbon')
    expect(screen.getByRole('heading', { name: 'Lisbon in spring' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Day 1 · Sun 8 Mar' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Day 5 · Thu 12 Mar' })).toBeTruthy()
    expect(screen.getByRole('timer', { name: 'Until departure' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Budget' }).getAttribute('href')).toBe(
      '/trips/trip-lisbon/budget',
    )
    expect(screen.getByText('Choose a booking')).toBeTruthy()
  })

  it('opens a booking beside the list, and marks it in the list', async () => {
    open('/trips/trip-lisbon')
    await userEvent.click(screen.getByRole('link', { name: /Tile museum/ }))
    expect(await screen.findByRole('heading', { name: 'Tile museum' })).toBeTruthy()
    expect(window.location.pathname).toBe('/trips/trip-lisbon/bookings/li-3')
    expect(
      screen.getByRole('link', { name: /Tile museum/ }).getAttribute('aria-current'),
    ).toBeTruthy()
    // The rest of that day is the dinner.
    const rest = screen.getByRole('list', { name: 'The rest of that day' })
    expect(rest.textContent).toContain('Dinner in Alfama')
  })

  it('warns of the delay on the trip, with the way to the delayed booking', () => {
    open('/trips/trip-lisbon')
    expect(screen.getByText(/Flight OB 214 leaves 55 minutes late/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'See the booking' }).getAttribute('href')).toBe(
      '/trips/trip-lisbon/bookings/li-1',
    )
  })

  it('says the delay once, in the booking, when the delayed booking is open', () => {
    open('/trips/trip-lisbon/bookings/li-1')
    expect(screen.getByText('Delayed by 55 minutes')).toBeTruthy()
    expect(screen.getAllByText(/Flight OB 214 leaves 55 minutes late/)).toHaveLength(1)
  })

  it('shows a booking’s ticket as a QR code', async () => {
    open('/trips/trip-lisbon/bookings/li-1')
    await userEvent.click(screen.getByRole('button', { name: 'Show ticket' }))
    const dialog = await screen.findByRole('dialog', { name: 'Ticket for LHR to LIS' })
    expect(within(dialog).getByRole('img', { name: 'Ticket for LHR to LIS' })).toBeTruthy()
    expect(within(dialog).getByText('OB214-MIRA-14C')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
  })

  it('offers no ticket for a booking that has none', () => {
    open('/trips/trip-lisbon/bookings/li-2')
    expect(screen.getByRole('heading', { name: 'Check in at The Tile House' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show ticket' })).toBeNull()
  })

  it('cancels a booking after asking, and the delay goes with the delayed flight', async () => {
    open('/trips/trip-lisbon/bookings/li-1')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Cancel this booking?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel booking' }))
    expect(await screen.findByText('Booking cancelled')).toBeTruthy()
    expect(window.location.pathname).toBe('/trips/trip-lisbon')
    expect(screen.queryByRole('link', { name: /LHR to LIS/ })).toBeNull()
    expect(screen.queryByText(/Flight OB 214 leaves 55 minutes late/)).toBeNull()
    expect(screen.getByText('Confirmed')).toBeTruthy()
  })

  it('keeps the booking when the person says keep it', async () => {
    open('/trips/trip-lisbon/bookings/li-3')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel booking' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Keep it' }))
    // The page behind the dialog is hidden from roles until the dialog has closed.
    expect(await screen.findByRole('heading', { name: 'Tile museum' })).toBeTruthy()
    expect(window.location.pathname).toBe('/trips/trip-lisbon/bookings/li-3')
  })

  it('shows no countdown for a trip that has left, and says so for one with no bookings', () => {
    open('/trips/trip-oaxaca')
    expect(screen.getByText('This trip has left')).toBeTruthy()
    expect(screen.queryByRole('timer')).toBeNull()
    expect(screen.getByText('Nothing booked for this trip')).toBeTruthy()
  })

  it('says so at an address that names no trip', () => {
    open('/trips/nowhere')
    expect(screen.getByText('No trip at this address')).toBeTruthy()
  })
})
