import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { focusAfter } from '@polymorph/engine/testing'

import type { BookingDraft } from '../logic/booking'
import { open } from '../test/open'

const READY: BookingDraft = {
  dates: { start: '2026-04-10', end: '2026-04-13' },
  guests: 2,
  roomId: 'terrace',
  extras: ['airport-pickup'],
  name: 'Mira Okafor',
  email: 'mira@example.com',
  phone: '+442079460958',
  arrival: null,
  notes: '',
}
const withDraft = (draft: BookingDraft) => ({ initial: { drafts: { 'lisbon-tile-house': draft } } })

describe('Book', () => {
  it('starts on the dates, with the three steps named', () => {
    open('/stays/lisbon-tile-house/book')
    expect(screen.getByRole('heading', { name: 'Book The Tile House' })).toBeTruthy()
    for (const step of ['Dates and guests', 'Room and extras', 'Your details']) {
      expect(screen.getAllByText(step).length).toBeGreaterThan(0)
    }
    expect(screen.getByText('Choose your dates to see the total')).toBeTruthy()
  })

  it('refuses to continue without dates, and names the error where the field is and in the summary', async () => {
    open('/stays/lisbon-tile-house/book/dates')
    const focused = await focusAfter(() =>
      userEvent.click(screen.getByRole('button', { name: 'Continue' })),
    )
    expect(document.getElementById('book-dates')?.contains(focused)).toBe(true)
    expect(await screen.findByText('Fix these before you continue')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Choose your dates' }).getAttribute('href')).toBe(
      '#book-dates',
    )
    expect(window.location.pathname).toBe('/stays/lisbon-tile-house/book/dates')
  })

  it('moves focus into the dates from the summary', async () => {
    open('/stays/lisbon-tile-house/book/dates')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    const link = await screen.findByRole('link', { name: 'Choose your dates' })
    const focused = await focusAfter(() => userEvent.click(link))
    expect(document.getElementById('book-dates')?.contains(focused)).toBe(true)
  })

  it('refuses to continue without a room, and puts focus on the first room', async () => {
    open('/stays/lisbon-tile-house/book/room', withDraft({ ...READY, roomId: null }))
    const focused = await focusAfter(() =>
      userEvent.click(screen.getByRole('button', { name: 'Continue' })),
    )
    expect(focused).toBe(screen.getAllByRole('radio')[0])
    expect((await screen.findAllByText('Choose a room')).length).toBeGreaterThan(1)
    expect(window.location.pathname).toBe('/stays/lisbon-tile-house/book/room')
  })

  it('prices the room, the nights and the extras', () => {
    open('/stays/lisbon-tile-house/book/room', withDraft(READY))
    // Three nights at 118 + 32, and the pickup once.
    const summary = screen.getByRole('heading', { name: 'Your booking' }).parentElement
    expect(summary?.textContent).toContain('£485')
    expect(summary?.textContent).toContain('3 nights')
    expect(summary?.textContent).toContain('Terrace room')
    expect(summary?.textContent).toContain('Airport pickup')
  })

  it('walks the steps forward and back', async () => {
    open('/stays/lisbon-tile-house/book/dates', withDraft(READY))
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('radiogroup', { name: 'Room' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('button', { name: 'Confirm booking' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('radiogroup', { name: 'Room' })).toBeTruthy()
    expect(window.location.pathname).toBe('/stays/lisbon-tile-house/book/room')
  })

  it('sends a submit with an earlier step missing back to that step', async () => {
    open('/stays/lisbon-tile-house/book/details', withDraft({ ...READY, dates: null }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }))
    expect(await screen.findByRole('link', { name: 'Choose your dates' })).toBeTruthy()
    expect(window.location.pathname).toBe('/stays/lisbon-tile-house/book/dates')
  })

  it('refuses details with no name or a bad email', async () => {
    open('/stays/lisbon-tile-house/book/details', withDraft({ ...READY, name: '', email: 'mira' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }))
    expect(await screen.findByRole('link', { name: 'Enter your full name' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Enter an email address/ })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('asks before it books, then adds the trip and says so', async () => {
    open('/stays/lisbon-tile-house/book/details', withDraft(READY))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }))
    const dialog = await screen.findByRole('dialog', { name: 'Confirm this booking?' })
    // The dialog repeats what is booked and its total.
    expect(dialog.textContent).toContain('The Tile House, 3 nights, £485.')
    expect(dialog.textContent).toContain('Nothing is charged in this demo.')
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(await screen.findByRole('heading', { name: 'Trips' })).toBeTruthy()
    expect(await screen.findByText('Booked. It is in your trips.')).toBeTruthy()
    expect(
      await screen.findByRole('heading', { name: 'The Tile House, Lisbon' }, { timeout: 3000 }),
    ).toBeTruthy()
  })

  it('keeps the booking when the person says not yet', async () => {
    open('/stays/lisbon-tile-house/book/details', withDraft(READY))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Not yet' }))
    expect(window.location.pathname).toBe('/stays/lisbon-tile-house/book/details')
  })
})
