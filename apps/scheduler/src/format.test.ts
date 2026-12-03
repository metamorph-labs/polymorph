import { describe, expect, it } from 'vitest'

import { durationText, fromDate, fromTime, makeFormat, toDate, toTime } from './format'

const uk = makeFormat({ region: 'en-GB', clock: 'region', weekStart: 'region' })
const us = makeFormat({ region: 'en-US', clock: 'region', weekStart: 'region' })

describe('times', () => {
  it('writes a shift in the fewest characters', () => {
    expect(uk.brief(540, 1020)).toBe('09–17')
    expect(uk.brief(510, 1050)).toBe('08:30–17:30')
    expect(us.brief(540, 1050)).toBe('9am–5:30pm')
    expect(us.brief(0, 720)).toBe('12am–12pm')
  })

  it('follows the region’s clock unless one is chosen', () => {
    expect(uk.hourCycle).toBe(24)
    expect(us.hourCycle).toBe(12)
    expect(uk.time(870)).toBe('14:30')
    expect(us.time(870).replace(/\s/g, ' ')).toBe('2:30 PM')
    const twelve = makeFormat({ region: 'en-GB', clock: '12', weekStart: 'region' })
    expect(twelve.time(0).replace(/\s/g, ' ').toLowerCase()).toBe('12:00 am')
    const day = makeFormat({ region: 'en-US', clock: '24', weekStart: 'region' })
    expect(day.time(0)).toBe('00:00')
    expect(day.time(1439)).toBe('23:59')
  })

  it('writes a span from a start and a length', () => {
    expect(uk.span(570, 45)).toBe('09:30 – 10:15')
  })
})

describe('weeks', () => {
  it('starts the week where the region does unless a day is chosen', () => {
    expect(uk.firstDay).toBe(1)
    expect(us.firstDay).toBe(0)
    expect(makeFormat({ region: 'en-GB', clock: 'region', weekStart: '6' }).firstDay).toBe(6)
  })
})

describe('days', () => {
  it('writes a day in the region’s order, with the year only when it differs', () => {
    expect(uk.day('2026-12-03', '2026-12-01')).toBe('Thu 3 Dec')
    expect(uk.day('2027-01-04', '2026-12-01')).toBe('Mon 4 Jan 2027')
    expect(us.day('2026-12-03', '2026-12-01')).toBe('Thu, Dec 3')
    expect(us.day('2027-01-04', '2026-12-01')).toBe('Mon, Jan 4, 2027')
    expect(uk.date('2026-12-03')).toBe('3 Dec 2026')
    expect(uk.month('2027-02')).toBe('February 2027')
    expect(uk.longDay('2026-12-03')).toBe('Thursday, 3 December 2026')
  })

  it('names a day the same on either side of a clock change', () => {
    expect(uk.day('2026-10-25', '2026-10-01')).toBe('Sun 25 Oct')
    expect(uk.day('2027-03-28', '2027-03-01')).toBe('Sun 28 Mar')
  })
})

describe('money, shares and lengths', () => {
  it('writes pence as pounds and a share as a whole percentage', () => {
    expect(uk.money(4500)).toBe('£45.00')
    expect(uk.percent(0.624)).toBe('62%')
  })

  it('writes a length in hours and minutes', () => {
    expect(durationText(45)).toBe('45 min')
    expect(durationText(60)).toBe('1 h')
    expect(durationText(90)).toBe('1 h 30 min')
  })
})

describe('the members’ values', () => {
  it('turns a day and a minute into a member’s value and back', () => {
    expect(fromDate(toDate('2028-02-29'))).toBe('2028-02-29')
    expect(fromTime(toTime(1439))).toBe(1439)
    expect(toDate(null)).toBeNull()
    expect(fromTime(null)).toBeNull()
  })
})
