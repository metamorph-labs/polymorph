import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { EMPTY_BOOKING_DRAFT, type BookingDraft } from '../state/reduce'
import { expectAccessible } from '../test/axe'
import { patientNamed } from '../test/fixtures'
import { CARD, open, summaryOf } from '../test/open'

const beatrix = patientNamed('Beatrix Okafor')
const next = () => userEvent.click(screen.getByRole('button', { name: 'Next' }))
const at = (draft: Partial<BookingDraft>) => ({
  initial: {
    bookingDraft: {
      ...EMPTY_BOOKING_DRAFT,
      patientId: beatrix.id,
      clinicId: 'harbour',
      serviceId: 'gp',
      staffId: 'tomas',
      ...draft,
    },
  },
})

describe('Booking a visit', () => {
  it('starts with the patient and is accessible', async () => {
    open('/book')
    expect(screen.getByRole('heading', { name: 'Book a visit', level: 1 })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Who is the visit for?' })).toBeTruthy()
    await expectAccessible()
  })

  it('does not leave a step that is not finished, and says why at the top and at the field', async () => {
    open('/book')
    await next()
    await summaryOf('This step is not finished')
    expect(screen.getAllByText('Choose the patient the visit is for.').length).toBeGreaterThan(1)
    expect(screen.getByRole('heading', { name: 'Who is the visit for?' })).toBeTruthy()
  })

  it('books a visit through the five steps', async () => {
    open('/book')
    await userEvent.fill(screen.getByRole('combobox', { name: /Patient/ }), 'Beatrix Ok')
    // The open list is inside a wrapper that is hidden from the accessibility tree.
    await userEvent.click(
      await screen.findByRole('option', { name: /Beatrix Okafor/, hidden: true }),
    )
    await next()

    expect(await screen.findByRole('heading', { name: 'What is it for?' })).toBeTruthy()
    await userEvent.click(
      screen.getByRole('radio', { name: /^GP consultation · 15 min · £45.00/ }),
      CARD,
    )
    await next()

    expect(await screen.findByRole('heading', { name: 'Who should they see?' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: /^Anyone available/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: /^Dr Tomas Adeyemi/ }), CARD)
    await next()

    expect(await screen.findByRole('heading', { name: 'When?' })).toBeTruthy()
    const times = within(screen.getByRole('radiogroup', { name: 'Free times' })).getAllByRole(
      'radio',
    )
    await userEvent.click(times[0] as HTMLElement, CARD)
    await next()

    expect(await screen.findByRole('heading', { name: 'Check and book' })).toBeTruthy()
    expect(screen.getAllByText('Beatrix Okafor').length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: 'Book the visit' }))
    expect(await screen.findByText(/^Beatrix Okafor is booked for /)).toBeTruthy()
    expect(await screen.findByRole('dialog', { name: 'Beatrix Okafor' })).toBeTruthy()
    expect(window.location.pathname).toMatch(/^\/calendar\/day\//)
  })

  it('refuses a typed time before the clinic opens', async () => {
    open('/book', at({ step: 3, day: '2026-12-04', own: true, ownStart: 450 }))
    await next()
    expect(
      (
        await screen.findAllByText(
          'Harbour Street opens at 08:00 that day. Choose a time from 08:00.',
        )
      ).length,
    ).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'When?' })).toBeTruthy()
  })

  it('refuses a typed time on a day the clinic is closed', async () => {
    open('/book', at({ step: 3, day: '2026-12-06', own: true, ownStart: 600 }))
    await next()
    expect(
      (await screen.findAllByText('Harbour Street is closed on Sundays.')).length,
    ).toBeGreaterThan(0)
  })

  it('refuses a typed time that clashes with another visit, and names it', async () => {
    open('/book', at({ step: 3, day: '2026-12-03', own: true, ownStart: 815 }))
    await next()
    expect(
      (
        await screen.findAllByText(
          'Dr Tomas Adeyemi is with Joan Moffat from 13:30 – 13:50. Choose a time that does not overlap.',
        )
      ).length,
    ).toBeGreaterThan(0)
  })

  it('keeps a booking that was left part-way', () => {
    open('/book', at({ step: 2 }))
    expect(screen.getByRole('heading', { name: 'Who should they see?' })).toBeTruthy()
    expect(
      (screen.getByRole('radio', { name: /^Dr Tomas Adeyemi/ }) as HTMLInputElement).checked ||
        screen.getByRole('radio', { name: /^Dr Tomas Adeyemi/ }).getAttribute('aria-checked') ===
          'true',
    ).toBe(true)
  })

  it('is not offered to a practitioner', () => {
    open('/book', { account: 'tomas' })
    expect(screen.getByRole('heading', { name: 'This page is for other roles' })).toBeTruthy()
  })
})
