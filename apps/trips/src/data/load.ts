import { parseDate, today as todayIn, getLocalTimeZone } from '@internationalized/date'

import raw from './data.json'
import type {
  AssistantTurn,
  Currency,
  CurrencyCode,
  Data,
  Extra,
  RawData,
  RawItem,
  RawSpend,
  Spend,
  Stay,
  Trip,
  TripItem,
  TripStatus,
} from './types'

/** The ISO date `days` after `from`. */
export function addDays(from: string, days: number): string {
  return parseDate(from).add({ days }).toString()
}

/** Whole days from `from` to `to`, negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return parseDate(to).compare(parseDate(from))
}

/** A trip item with its day resolved against the trip's first day. */
export function resolveItem(item: RawItem, start: string): TripItem {
  return { ...item, date: addDays(start, item.day) }
}

/** A spending row with its day resolved against the trip's first day. */
export function resolveSpend(spend: RawSpend, start: string): Spend {
  return { ...spend, date: addDays(start, spend.day) }
}

/**
 * Resolves the data file against one day. Every `inDays` and `daysAgo` in the file becomes a date,
 * so nothing else in the app reads an offset from today, and a test passes the day it wants.
 */
export function resolveData(file: RawData, today: string): Data {
  const stays: Stay[] = file.stays.map((stay) => ({
    ...stay,
    reviews: stay.reviews.map(({ daysAgo, ...review }) => ({
      ...review,
      date: addDays(today, -daysAgo),
    })),
  }))

  const trips: Trip[] = file.trips.map(({ startInDays, items, spending, status, ...trip }) => {
    const start = addDays(today, startInDays)
    return {
      ...trip,
      status: status as TripStatus,
      start,
      end: addDays(start, trip.nights),
      items: (items as RawItem[]).map((item) => resolveItem(item, start)),
      spending: (spending as RawSpend[]).map((spend) => resolveSpend(spend, start)),
    }
  })

  const { fallback, ...turns } = file.assistant.turns

  return {
    product: file.product,
    words: file.words,
    person: { ...file.person, currency: file.person.currency as CurrencyCode },
    currencies: file.currencies as Currency[],
    amenities: file.amenities,
    stays,
    extras: file.extras as Extra[],
    trips,
    assistant: {
      suggestions: file.assistant.suggestions,
      turns: turns as unknown as Record<string, AssistantTurn>,
      fallback,
    },
    today,
  }
}

/** The data file resolved against today, in the device's time zone. */
export function loadData(): Data {
  return resolveData(raw, todayIn(getLocalTimeZone()).toString())
}
