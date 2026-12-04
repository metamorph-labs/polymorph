import { describe, expect, it } from 'vitest'

import {
  addMonths,
  dayOfIso,
  dayOfMs,
  dayOfYmd,
  isoOf,
  startOfMonth,
  startOfWeek,
  ymd,
} from './days'

describe('days', () => {
  it('counts a moment’s local calendar day from the first of 1970', () => {
    // The moments are built in the machine’s zone, the zone `dayOfMs` reads them in.
    expect(dayOfMs(new Date(1970, 0, 1, 0, 1).getTime())).toBe(0)
    expect(dayOfMs(new Date(1970, 0, 2, 23, 59).getTime())).toBe(1)
    expect(dayOfYmd(1970, 0, 1)).toBe(0)
  })

  it('reads a day back as its year, month and date', () => {
    expect(ymd(dayOfYmd(2026, 11, 4))).toEqual({ year: 2026, month: 11, date: 4 })
  })

  it('writes and reads the ISO form, and refuses another', () => {
    const day = dayOfYmd(2026, 1, 28)
    expect(isoOf(day)).toBe('2026-02-28')
    expect(dayOfIso('2026-02-28')).toBe(day)
    expect(dayOfIso('February')).toBeNull()
  })

  it('finds the first of the month and steps by months across a year', () => {
    const day = dayOfYmd(2026, 11, 4)
    expect(isoOf(startOfMonth(day))).toBe('2026-12-01')
    expect(isoOf(addMonths(startOfMonth(day), 1))).toBe('2027-01-01')
    expect(isoOf(addMonths(startOfMonth(day), -12))).toBe('2025-12-01')
  })

  it('starts a week on Monday', () => {
    // 4 December 2026 is a Friday.
    expect(isoOf(startOfWeek(dayOfYmd(2026, 11, 4)))).toBe('2026-11-30')
    expect(isoOf(startOfWeek(dayOfYmd(2026, 10, 30)))).toBe('2026-11-30')
  })
})
