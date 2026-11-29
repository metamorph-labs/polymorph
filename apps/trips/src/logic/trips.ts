import { resolveItem, resolveSpend } from '../data/load'
import type { RawItem, RawSpend, SpendCategory, Trip, TripItem } from '../data/types'

export type TripFilter = 'upcoming' | 'past'

/** A trip is past once its last day is behind today. */
export function isPast(trip: Trip, today: string): boolean {
  return trip.end < today
}

/** The trips one filter keeps: upcoming soonest first, past most recent first. */
export function tripsFor(trips: readonly Trip[], filter: TripFilter, today: string): Trip[] {
  const kept = trips.filter((trip) => isPast(trip, today) === (filter === 'past'))
  return kept.sort((a, b) =>
    filter === 'past' ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start),
  )
}

const byTime = (a: TripItem, b: TripItem) => a.day - b.day || a.time.localeCompare(b.time)

/** The moment the trip leaves: its first booking, or the start of its first day. */
export function departure(trip: Trip): string {
  const first = [...trip.items].sort(byTime)[0]
  return first === undefined ? `${trip.start}T00:00:00` : `${first.date}T${first.time}:00`
}

/**
 * The whole days and hours from `now` to a moment, while more than a day is left. In the last day
 * it is `null`, and the screen counts hours, minutes and seconds instead.
 */
export function daysAndHours(until: string, now: number): { days: number; hours: number } | null {
  const hours = Math.floor((new Date(until).getTime() - now) / 3_600_000)
  return hours < 24 ? null : { days: Math.floor(hours / 24), hours: hours % 24 }
}

export interface TripDay {
  day: number
  date: string
  items: TripItem[]
}

/** The trip's bookings grouped by day, each day's in the order of their times. */
export function itemsByDay(trip: Trip): TripDay[] {
  const days = new Map<number, TripDay>()
  for (const item of [...trip.items].sort(byTime)) {
    const day = days.get(item.day) ?? { day: item.day, date: item.date, items: [] }
    day.items.push(item)
    days.set(item.day, day)
  }
  return [...days.values()]
}

/**
 * The trip without one booking. A trip is `delayed` because a booking of its is, so it goes back
 * to `confirmed` when the last delayed booking leaves. What was spent stays spent.
 */
export function cancelBooking(trip: Trip, itemId: string): Trip {
  const items = trip.items.filter((item) => item.id !== itemId)
  const delayed = items.some((item) => item.delay !== undefined)
  return {
    ...trip,
    items,
    status: trip.status === 'delayed' && !delayed ? 'confirmed' : trip.status,
  }
}

/** The trip with one more booking and what it cost. A booking the trip already holds adds nothing. */
export function addBooking(trip: Trip, item: RawItem, spend: RawSpend): Trip {
  if (trip.items.some((held) => held.id === item.id)) return trip
  return {
    ...trip,
    items: [...trip.items, resolveItem(item, trip.start)].sort(byTime),
    spending: [...trip.spending, resolveSpend(spend, trip.start)],
  }
}

export const CATEGORIES: readonly SpendCategory[] = [
  'Travel',
  'Stay',
  'Activities',
  'Food',
  'Other',
]

export interface BudgetSummary {
  spentGBP: number
  remainingGBP: number
  /** What was spent, over each day the trip lasts. */
  perDayGBP: number
  byCategory: { category: SpendCategory; amountGBP: number }[]
  /** By the day it was paid, counted from the trip's first day; negative before it. */
  byDay: { day: number; amountGBP: number }[]
}

/** The budget screen's numbers, in pounds. A category with nothing spent is left out. */
export function budgetSummary(trip: Trip): BudgetSummary {
  const spentGBP = trip.spending.reduce((sum, row) => sum + row.amountGBP, 0)
  const days = new Map<number, number>()
  for (const row of trip.spending) days.set(row.day, (days.get(row.day) ?? 0) + row.amountGBP)
  return {
    spentGBP,
    remainingGBP: trip.budgetGBP - spentGBP,
    perDayGBP: spentGBP / Math.max(trip.nights, 1),
    byCategory: CATEGORIES.map((category) => ({
      category,
      amountGBP: trip.spending
        .filter((row) => row.category === category)
        .reduce((sum, row) => sum + row.amountGBP, 0),
    })).filter((entry) => entry.amountGBP > 0),
    byDay: [...days.entries()]
      .sort(([a], [b]) => a - b)
      .map(([day, amountGBP]) => ({ day, amountGBP })),
  }
}
