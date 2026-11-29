import { describe, expect, it } from 'vitest'

import type { Stay } from '../data/types'
import { DATA, TODAY } from '../test/fixtures'
import {
  bookTrip,
  FIELD_IDS,
  newDraft,
  nightsOf,
  priceBooking,
  validateBooking,
  validateStep,
  type BookingDraft,
} from './booking'

const stay = DATA.stays.find((candidate) => candidate.id === 'lisbon-tile-house') as Stay
const kyoto = DATA.stays.find((candidate) => candidate.id === 'kyoto-machiya') as Stay
const person = { name: 'Mira Okafor', email: 'mira@example.com', phone: '+442079460958' }

const ready: BookingDraft = {
  ...newDraft(stay, person, { dates: { start: '2026-04-10', end: '2026-04-13' }, guests: 2 }),
  roomId: 'terrace',
  extras: ['airport-pickup', 'breakfast'],
}

describe('a new draft', () => {
  it('starts from the person and the search', () => {
    const draft = newDraft(stay, person, { dates: null, guests: 4 })
    expect(draft.name).toBe('Mira Okafor')
    expect(draft.email).toBe('mira@example.com')
    expect(draft.dates).toBeNull()
    // The search asked for four and the stay sleeps two.
    expect(draft.guests).toBe(2)
  })

  it('chooses the room only when the stay has one', () => {
    expect(newDraft(stay, person, { dates: null, guests: 2 }).roomId).toBeNull()
    expect(newDraft(kyoto, person, { dates: null, guests: 2 }).roomId).toBe(kyoto.rooms[0]?.id)
  })
})

describe('validation', () => {
  const empty: BookingDraft = {
    ...newDraft(stay, person, { dates: null, guests: 2 }),
    name: ' ',
    email: 'mira',
  }

  it('names each step’s errors in the words of the data file', () => {
    expect(validateStep('dates', empty, DATA.words)).toEqual([
      { field: 'dates', step: 'dates', message: 'Choose your dates' },
    ])
    expect(validateStep('room', empty, DATA.words)).toEqual([
      { field: 'room', step: 'room', message: 'Choose a room' },
    ])
    expect(validateStep('details', empty, DATA.words).map((error) => error.field)).toEqual([
      'name',
      'email',
    ])
  })

  it('refuses a stay of no nights', () => {
    const sameDay = { ...ready, dates: { start: '2026-04-10', end: '2026-04-10' } }
    expect(validateStep('dates', sameDay, DATA.words)).toHaveLength(1)
  })

  it('lists every step’s errors in step order for a submit', () => {
    expect(validateBooking(empty, DATA.words).map((error) => error.field)).toEqual([
      'dates',
      'room',
      'name',
      'email',
    ])
    expect(validateBooking(ready, DATA.words)).toEqual([])
  })

  it('gives each field an id the error summary can link to', () => {
    expect(new Set(Object.values(FIELD_IDS)).size).toBe(Object.keys(FIELD_IDS).length)
  })
})

describe('the price', () => {
  it('charges the room for each night and each extra once or nightly', () => {
    expect(nightsOf(ready)).toBe(3)
    const price = priceBooking(stay, ready, DATA.extras)
    // Three nights at 118 + 32, the pickup once, breakfast for three nights.
    expect(price.stayGBP).toBe(450)
    expect(price.extras.map((extra) => extra.amountGBP)).toEqual([35, 27])
    expect(price.totalGBP).toBe(512)
  })

  it('is nothing before the dates are chosen', () => {
    expect(priceBooking(stay, { ...ready, dates: null }, DATA.extras).totalGBP).toBe(0)
  })
})

describe('the trip a booking adds', () => {
  const trip = bookTrip(stay, { ...ready, arrival: '17:30' }, DATA.extras, TODAY, 'trip-new')

  it('is confirmed, for the dates and guests of the draft', () => {
    expect(trip).toMatchObject({
      id: 'trip-new',
      title: 'Lisbon, 3 nights',
      stayId: 'lisbon-tile-house',
      status: 'confirmed',
      start: '2026-04-10',
      end: '2026-04-13',
      nights: 3,
      guests: 2,
    })
  })

  it('holds the check-in on its first day, at the later of the arrival and the stay’s check-in', () => {
    expect(trip.items).toEqual([
      {
        id: 'trip-new-check-in',
        day: 0,
        date: '2026-04-10',
        time: '17:30',
        kind: 'stay',
        title: 'Check in at The Tile House',
        detail: 'Terrace room, 3 nights',
      },
    ])
    const early = bookTrip(stay, { ...ready, arrival: '09:00' }, DATA.extras, TODAY, 'trip-early')
    expect(early.items[0]?.time).toBe('15:00')
  })

  it('records what was paid today, and a budget of twice that rounded up to a hundred', () => {
    expect(trip.spending.map((row) => [row.what, row.category, row.amountGBP])).toEqual([
      ['The Tile House, 3 nights', 'Stay', 450],
      ['Airport pickup', 'Travel', 35],
      ['Breakfast each morning', 'Food', 27],
    ])
    expect(trip.spending.every((row) => row.date === TODAY)).toBe(true)
    expect(trip.budgetGBP).toBe(1100)
  })

  it('refuses a draft with no dates', () => {
    expect(() => bookTrip(stay, { ...ready, dates: null }, DATA.extras, TODAY, 'x')).toThrow()
  })
})
