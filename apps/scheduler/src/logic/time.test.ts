import { describe, expect, it } from 'vitest'

import {
  addDays,
  addMonths,
  addMonthsToDay,
  ageOn,
  clinicTime,
  clockChangeOn,
  dayLength,
  daysBetween,
  daysInMonth,
  elapsedMinutes,
  instantOf,
  monthWeeks,
  overlaps,
  startOfWeek,
  weekdayOf,
  weekdayOrder,
} from './time'

describe('days and months', () => {
  it('steps over a month end, a year end and a leap day', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })

  it('counts the days between two days across a clock change', () => {
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
    expect(daysBetween('2026-12-03', '2027-01-03')).toBe(31)
  })

  it('names the weekday of a day, Sunday as 0', () => {
    expect(weekdayOf('2026-12-03')).toBe(4)
    expect(weekdayOf('2026-12-06')).toBe(0)
  })

  it('steps months over a year end and keeps a day inside a shorter month', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -2)).toBe('2026-11')
    expect(addMonthsToDay('2027-01-31', 1)).toBe('2027-02-28')
    expect(daysInMonth('2028-02')).toBe(29)
    expect(daysInMonth('2027-02')).toBe(28)
  })
})

describe('weeks', () => {
  it('starts a week on the day asked for', () => {
    expect(startOfWeek('2026-12-03', 1)).toBe('2026-11-30')
    expect(startOfWeek('2026-12-03', 0)).toBe('2026-11-29')
    expect(startOfWeek('2026-12-03', 6)).toBe('2026-11-28')
    expect(startOfWeek('2026-11-30', 1)).toBe('2026-11-30')
  })

  it('orders the weekdays from the first day', () => {
    expect(weekdayOrder(1)).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(weekdayOrder(0)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('draws a month as whole weeks that reach into the months beside it', () => {
    const monday = monthWeeks('2026-12', 1)
    expect(monday).toHaveLength(5)
    expect(monday[0]?.[0]).toBe('2026-11-30')
    expect(monday.at(-1)?.at(-1)).toBe('2027-01-03')
    const sunday = monthWeeks('2026-12', 0)
    expect(sunday[0]?.[0]).toBe('2026-11-29')
    expect(sunday.at(-1)?.at(-1)).toBe('2027-01-02')
    expect(monthWeeks('2027-02', 1)).toHaveLength(4)
  })
})

describe('the clinics’ clock', () => {
  it('places a wall-clock minute at its instant in winter and in summer', () => {
    expect(instantOf('2026-12-03', 600)).toBe(Date.UTC(2026, 11, 3, 10, 0))
    expect(instantOf('2026-07-01', 600)).toBe(Date.UTC(2026, 6, 1, 9, 0))
  })

  it('reads an instant back as the clinics’ day and minute', () => {
    expect(clinicTime(Date.UTC(2026, 6, 1, 23, 30))).toEqual({ day: '2026-07-02', minute: 30 })
    expect(clinicTime(Date.UTC(2026, 11, 3, 10, 40))).toEqual({ day: '2026-12-03', minute: 640 })
  })

  it('gives the day the clocks go back 25 hours and the day they go forward 23', () => {
    expect(dayLength('2026-10-25')).toBe(1500)
    expect(dayLength('2027-03-28')).toBe(1380)
    expect(dayLength('2026-12-03')).toBe(1440)
  })

  it('says when the clocks change and which way', () => {
    expect(clockChangeOn('2026-10-25')).toMatchObject({ kind: 'back', by: 60 })
    expect(clockChangeOn('2027-03-28')).toMatchObject({ kind: 'forward', by: 60 })
    expect(clockChangeOn('2026-10-26')).toBeNull()
  })

  it('measures real minutes across the change', () => {
    expect(elapsedMinutes('2026-10-25', 0, 180)).toBe(240)
    expect(elapsedMinutes('2027-03-28', 0, 180)).toBe(120)
    expect(elapsedMinutes('2026-10-25', 540, 600)).toBe(60)
  })
})

describe('ages and spans', () => {
  it('counts whole years, with a birthday on a leap day', () => {
    expect(ageOn('2000-02-29', '2026-02-28')).toBe(25)
    expect(ageOn('2000-02-29', '2026-03-01')).toBe(26)
    expect(ageOn('2026-06-01', '2026-12-03')).toBe(0)
  })

  it('treats spans that only touch as apart', () => {
    expect(overlaps(540, 570, 570, 600)).toBe(false)
    expect(overlaps(540, 571, 570, 600)).toBe(true)
  })
})
