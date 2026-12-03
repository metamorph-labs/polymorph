import { describe, expect, it } from 'vitest'

import { TODAY } from '../test/data'
import { dayOfYmd, isoOf } from './days'
import {
  daysIn,
  elapsed,
  matching,
  previous,
  quarterName,
  quarterOf,
  quotaFor,
  resolve,
  yearOf,
  type Period,
  type Range,
} from './period'

const iso = (range: Range) => `${isoOf(range.start)}..${isoOf(range.end)}`
const period = (over: Partial<Period>): Period => ({
  preset: 'quarter',
  custom: null,
  compare: true,
  ...over,
})

describe('the period', () => {
  it('finds the calendar quarter and year of a day', () => {
    expect(iso(quarterOf(TODAY, 0))).toBe('2026-10-01..2026-12-31')
    expect(iso(yearOf(TODAY, 0))).toBe('2026-01-01..2026-12-31')
    expect(quarterName(quarterOf(TODAY, 0), 0)).toEqual({ quarter: 4, year: 2026 })
  })

  it('follows a fiscal year that starts in February', () => {
    expect(iso(quarterOf(TODAY, 1))).toBe('2026-11-01..2027-01-31')
    expect(iso(yearOf(TODAY, 1))).toBe('2026-02-01..2027-01-31')
    expect(quarterName(quarterOf(TODAY, 1), 1)).toEqual({ quarter: 4, year: 2027 })
    expect(iso(yearOf(dayOfYmd(2026, 0, 15), 1))).toBe('2025-02-01..2026-01-31')
  })

  it('resolves each preset from today', () => {
    expect(iso(resolve(period({ preset: 'month' }), TODAY, 0))).toBe('2026-12-01..2026-12-31')
    expect(iso(resolve(period({ preset: 'quarter' }), TODAY, 0))).toBe('2026-10-01..2026-12-31')
    expect(iso(resolve(period({ preset: 'year' }), TODAY, 0))).toBe('2026-01-01..2026-12-31')
  })

  it('reads a custom range, and the last 30 days before one is picked', () => {
    const custom = { start: dayOfYmd(2026, 5, 1), end: dayOfYmd(2026, 5, 14) }
    expect(resolve(period({ preset: 'custom', custom }), TODAY, 0)).toEqual(custom)
    const fallback = resolve(period({ preset: 'custom' }), TODAY, 0)
    expect(fallback.end).toBe(TODAY)
    expect(daysIn(fallback)).toBe(30)
  })

  it('names the period before', () => {
    const quarter = quarterOf(TODAY, 0)
    expect(iso(previous(quarter, 'quarter'))).toBe('2026-07-01..2026-09-30')
    expect(iso(previous(yearOf(TODAY, 0), 'year'))).toBe('2025-01-01..2025-12-31')
    const custom = { start: dayOfYmd(2026, 5, 11), end: dayOfYmd(2026, 5, 20) }
    expect(iso(previous(custom, 'custom'))).toBe('2026-06-01..2026-06-10')
  })

  it('ends what has happened today, and matches the same days of the period before', () => {
    const month = resolve(period({ preset: 'month' }), TODAY, 0)
    expect(iso(elapsed(month, TODAY))).toBe('2026-12-01..2026-12-04')
    expect(iso(matching(month, previous(month, 'month'), TODAY))).toBe('2026-11-01..2026-11-04')
    const past = previous(month, 'month')
    expect(elapsed(past, TODAY)).toEqual(past)
  })

  it('leaves a period that has not begun with no days', () => {
    const next = { start: TODAY + 10, end: TODAY + 40 }
    expect(daysIn(elapsed(next, TODAY))).toBe(0)
  })

  it('scales a quarterly quota to the period', () => {
    const range = quarterOf(TODAY, 0)
    expect(quotaFor(90_000, range, 'month')).toBe(30_000)
    expect(quotaFor(90_000, range, 'quarter')).toBe(90_000)
    expect(quotaFor(90_000, range, 'year')).toBe(360_000)
    expect(Math.round(quotaFor(90_000, { start: 0, end: 364 }, 'custom'))).toBe(359_754)
  })
})
