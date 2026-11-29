import { describe, expect, it } from 'vitest'

import type { Trip } from '../data/types'
import { DATA, TODAY } from '../test/fixtures'
import {
  addBooking,
  budgetSummary,
  cancelBooking,
  daysAndHours,
  departure,
  isPast,
  itemsByDay,
  tripsFor,
} from './trips'

const trip = (id: string) => DATA.trips.find((candidate) => candidate.id === id) as Trip
const lisbon = trip('trip-lisbon')

describe('upcoming and past', () => {
  it('splits the trips on their last day', () => {
    expect(tripsFor(DATA.trips, 'upcoming', TODAY).map((held) => held.id)).toEqual([
      'trip-lisbon',
      'trip-kyoto',
    ])
    expect(tripsFor(DATA.trips, 'past', TODAY).map((held) => held.id)).toEqual([
      'trip-reykjavik',
      'trip-oaxaca',
    ])
  })

  it('keeps a trip upcoming on its last day', () => {
    expect(isPast(lisbon, lisbon.end)).toBe(false)
    expect(isPast(lisbon, '2026-03-13')).toBe(true)
  })
})

describe('the itinerary', () => {
  it('groups the bookings by day, each day in the order of its times', () => {
    const days = itemsByDay(lisbon)
    expect(days.map((day) => day.day)).toEqual([0, 1, 2, 4])
    expect(days[0]?.items.map((item) => item.id)).toEqual(['li-1', 'li-2'])
    expect(days[0]?.date).toBe('2026-03-08')
  })

  it('leaves at its first booking, or at the start of its first day when it has none', () => {
    expect(departure(lisbon)).toBe('2026-03-08T07:40:00')
    expect(departure({ ...lisbon, items: [] })).toBe('2026-03-08T00:00:00')
  })
})

describe('cancelling a booking', () => {
  it('removes the booking and keeps what was spent', () => {
    const after = cancelBooking(lisbon, 'li-3')
    expect(after.items.map((item) => item.id)).not.toContain('li-3')
    expect(after.spending).toBe(lisbon.spending)
    expect(after.status).toBe('delayed')
  })

  it('makes a delayed trip confirmed when its delayed booking leaves', () => {
    expect(cancelBooking(lisbon, 'li-1').status).toBe('confirmed')
  })

  it('leaves the trip it was given unchanged', () => {
    cancelBooking(lisbon, 'li-1')
    expect(lisbon.items).toHaveLength(6)
  })
})

describe('adding a booking', () => {
  const approval = DATA.assistant.turns.sintra?.approval

  it('dates the booking and its cost from the trip, and keeps the day in order', () => {
    if (approval === undefined) throw new Error('the Sintra turn has an approval')
    const after = addBooking(lisbon, approval.adds, approval.spends)
    const day = itemsByDay(after).find((held) => held.day === 2)
    expect(day?.items.map((item) => item.id)).toEqual(['li-5', 'li-7'])
    expect(after.items.find((item) => item.id === 'li-7')?.date).toBe('2026-03-10')
    expect(after.spending.at(-1)).toMatchObject({ what: 'Pena Palace tickets', amountGBP: 28 })
  })

  it('adds a booking once', () => {
    if (approval === undefined) throw new Error('the Sintra turn has an approval')
    const once = addBooking(lisbon, approval.adds, approval.spends)
    expect(addBooking(once, approval.adds, approval.spends)).toBe(once)
  })
})

describe('the budget', () => {
  const summary = budgetSummary(lisbon)

  it('adds up what was spent and what is left', () => {
    expect(summary.spentGBP).toBe(834)
    expect(summary.remainingGBP).toBe(566)
    expect(summary.perDayGBP).toBe(208.5)
  })

  it('totals each category that has spending, in a fixed order', () => {
    expect(summary.byCategory).toEqual([
      { category: 'Travel', amountGBP: 275 },
      { category: 'Stay', amountGBP: 472 },
      { category: 'Activities', amountGBP: 18 },
      { category: 'Food', amountGBP: 40 },
      { category: 'Other', amountGBP: 29 },
    ])
  })

  it('totals each day that has spending, earliest first', () => {
    expect(summary.byDay.map((day) => day.amountGBP)).toEqual([736, 29, 29, 40])
    expect(summary.byDay[0]?.date).toBe('2026-02-16')
  })

  it('is all zero for a trip with nothing spent', () => {
    const empty = budgetSummary(trip('trip-oaxaca'))
    expect(empty).toMatchObject({ spentGBP: 0, perDayGBP: 0, byCategory: [], byDay: [] })
  })
})

describe('the time left before a trip', () => {
  const now = new Date('2026-03-02T15:00:00').getTime()

  it('is whole days and hours while more than a day is left', () => {
    expect(daysAndHours('2026-03-08T07:40:00', now)).toEqual({ days: 5, hours: 16 })
  })

  it('is nothing in the last day, which the screen counts by the second', () => {
    expect(daysAndHours('2026-03-03T14:59:00', now)).toBeNull()
    expect(daysAndHours('2026-03-01T00:00:00', now)).toBeNull()
  })
})
