import { describe, expect, it } from 'vitest'

import {
  bucketsOf,
  dayOfIso,
  dayOfMinute,
  grainFor,
  isoOfDay,
  previousRange,
  resolveRange,
  weekdayOf,
  weekOf,
} from './time'

const day = (iso: string) => dayOfIso(iso) as number

describe('days', () => {
  it('reads a calendar date and writes it back', () => {
    expect(isoOfDay(day('2026-08-04'))).toBe('2026-08-04')
    expect(dayOfIso('not a date')).toBeNull()
  })

  it('puts an event near midnight on the day its zone has', () => {
    const minute = day('2026-08-04') * 1440 + 23 * 60 + 30
    expect(isoOfDay(dayOfMinute(minute, 0))).toBe('2026-08-04')
    expect(isoOfDay(dayOfMinute(minute, 60))).toBe('2026-08-05')
    expect(isoOfDay(dayOfMinute(minute - 23 * 60, -300))).toBe('2026-08-03')
  })
})

describe('weeks', () => {
  it('starts a week on the day the workspace chose', () => {
    // 5 August 2026 is a Wednesday.
    expect(weekdayOf(day('2026-08-05'))).toBe(3)
    expect(isoOfDay(weekOf(day('2026-08-05'), 1))).toBe('2026-08-03')
    expect(isoOfDay(weekOf(day('2026-08-05'), 0))).toBe('2026-08-02')
    expect(isoOfDay(weekOf(day('2026-08-05'), 6))).toBe('2026-08-01')
  })
})

describe('buckets', () => {
  const range = { start: day('2026-07-20'), end: day('2026-09-02') }

  it('gives every bucket a range touches, the partial ones included', () => {
    expect(bucketsOf(range, 'month', 1).map(isoOfDay)).toEqual([
      '2026-07-01',
      '2026-08-01',
      '2026-09-01',
    ])
    expect(bucketsOf(range, 'week', 1)).toHaveLength(7)
    expect(bucketsOf(range, 'day', 1)).toHaveLength(45)
  })

  it('picks a grain that keeps a chart readable', () => {
    expect(grainFor({ start: 0, end: 29 })).toBe('day')
    expect(grainFor({ start: 0, end: 179 })).toBe('week')
    expect(grainFor({ start: 0, end: 364 })).toBe('month')
  })
})

describe('ranges', () => {
  const last = day('2026-12-02')

  it('resolves a preset against the last day of data', () => {
    expect(resolveRange({ preset: '30d' }, last)).toEqual({ start: last - 29, end: last })
    expect(isoOfDay(resolveRange({ preset: 'ytd' }, last).start)).toBe('2026-01-01')
  })

  it('reads two dates in either order', () => {
    expect(resolveRange({ start: '2026-09-10', end: '2026-09-01' }, last)).toEqual({
      start: day('2026-09-01'),
      end: day('2026-09-10'),
    })
  })

  it('finds the period of the same length before a range', () => {
    expect(previousRange({ start: 100, end: 129 })).toEqual({ start: 70, end: 99 })
  })
})
