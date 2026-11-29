import { describe, expect, it } from 'vitest'

import raw from './data.json'
import { addDays, daysBetween, resolveData } from './load'

const TODAY = '2026-03-02'
const data = resolveData(raw, TODAY)

describe('the day arithmetic', () => {
  it('adds days across a month and a year', () => {
    expect(addDays('2026-01-30', 3)).toBe('2026-02-02')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-02', -2)).toBe('2026-02-28')
  })

  it('counts whole days between two dates, negative when the second is earlier', () => {
    expect(daysBetween('2026-03-02', '2026-03-08')).toBe(6)
    expect(daysBetween('2026-03-08', '2026-03-02')).toBe(-6)
    expect(daysBetween('2026-03-02', '2026-03-02')).toBe(0)
  })
})

describe('resolving the data file', () => {
  it('keeps every stay, trip, extra and currency the file holds', () => {
    expect(data.stays).toHaveLength(raw.stays.length)
    expect(data.trips).toHaveLength(raw.trips.length)
    expect(data.extras).toEqual(raw.extras)
    expect(data.currencies).toEqual(raw.currencies)
    expect(data.words).toBe(raw.words)
  })

  it('turns each trip offset into its first and last day', () => {
    const lisbon = data.trips.find((trip) => trip.id === 'trip-lisbon')
    expect(lisbon?.start).toBe('2026-03-08')
    expect(lisbon?.end).toBe('2026-03-12')
    const reykjavik = data.trips.find((trip) => trip.id === 'trip-reykjavik')
    expect(reykjavik?.start).toBe('2025-12-28')
  })

  it('dates each booking and each expense from its trip, not from today', () => {
    const lisbon = data.trips.find((trip) => trip.id === 'trip-lisbon')
    expect(lisbon?.items.find((item) => item.id === 'li-5')?.date).toBe('2026-03-10')
    for (const row of lisbon?.spending ?? []) {
      expect(row.date).toBe(addDays('2026-03-08', row.day))
    }
  })

  it('dates each review from today', () => {
    const [first] = data.stays[0]?.reviews ?? []
    expect(first?.date).toBe('2026-02-21')
    expect(first).not.toHaveProperty('daysAgo')
  })

  it('holds the fallback turn apart from the turns a suggestion names', () => {
    expect(data.assistant.fallback.text).toBe(raw.assistant.turns.fallback.text)
    expect(Object.keys(data.assistant.turns).sort()).toEqual(
      data.assistant.suggestions.map((suggestion) => suggestion.id).sort(),
    )
  })

  it('resolves against the day it is given', () => {
    expect(resolveData(raw, '2030-01-01').trips[0]?.start).toBe('2030-01-07')
    expect(data.today).toBe(TODAY)
  })
})
