import type { Day } from '../data/types'
import { addMonths, dayOfYmd, startOfMonth, ymd } from './days'

/** The periods the control offers. `custom` reads the range a person picked. */
export type Preset = 'month' | 'quarter' | 'year' | 'custom'
export const PRESETS: readonly Preset[] = ['month', 'quarter', 'year', 'custom']

export interface Range {
  start: Day
  end: Day
}

export interface Period {
  preset: Preset
  /** The range a person picked, kept while another preset is chosen. */
  custom: Range | null
  /** Whether figures are set against the period before. */
  compare: boolean
}

/** The average length of a quarter in days, which a custom range's target is measured against. */
const QUARTER_DAYS = 365.25 / 4

export const daysIn = (range: Range): number => range.end - range.start + 1

/** The fiscal quarter a day falls in. `fiscalStart` is the month the fiscal year begins, from 0. */
export function quarterOf(day: Day, fiscalStart: number): Range {
  const { year, month } = ymd(day)
  const into = (month - fiscalStart + 12) % 12
  const start = dayOfYmd(year, month - (into % 3), 1)
  return { start, end: addMonths(start, 3) - 1 }
}

/** The fiscal year a day falls in. */
export function yearOf(day: Day, fiscalStart: number): Range {
  const { year, month } = ymd(day)
  const start = dayOfYmd(month >= fiscalStart ? year : year - 1, fiscalStart, 1)
  return { start, end: addMonths(start, 12) - 1 }
}

/** A quarter's number in its fiscal year, from 1, and the year that fiscal year ends in. */
export function quarterName(range: Range, fiscalStart: number): { quarter: number; year: number } {
  const fiscal = yearOf(range.start, fiscalStart)
  const { year, month } = ymd(range.start)
  const first = ymd(fiscal.start)
  const months = (year - first.year) * 12 + month - first.month
  return { quarter: Math.floor(months / 3) + 1, year: ymd(fiscal.end).year }
}

/** The days a period covers. A custom period with no range yet is the last 30 days. */
export function resolve(period: Period, today: Day, fiscalStart: number): Range {
  switch (period.preset) {
    case 'month':
      return { start: startOfMonth(today), end: addMonths(today, 1) - 1 }
    case 'quarter':
      return quarterOf(today, fiscalStart)
    case 'year':
      return yearOf(today, fiscalStart)
    case 'custom':
      return period.custom ?? { start: today - 29, end: today }
  }
}

/** The period before: the month, quarter or year before, or the same count of days before. */
export function previous(range: Range, preset: Preset): Range {
  const months = preset === 'month' ? 1 : preset === 'quarter' ? 3 : preset === 'year' ? 12 : 0
  if (months === 0) {
    const length = daysIn(range)
    return { start: range.start - length, end: range.start - 1 }
  }
  return { start: addMonths(range.start, -months), end: range.start - 1 }
}

/** The part of a range that has happened: it ends today when the range runs past today. */
export function elapsed(range: Range, today: Day): Range {
  return { start: range.start, end: Math.max(range.start - 1, Math.min(range.end, today)) }
}

/**
 * The part of the period before that matches what has happened of this one, so a month ten days
 * old is set against the first ten days of the month before.
 */
export function matching(range: Range, before: Range, today: Day): Range {
  const days = elapsed(range, today).end - range.start
  return { start: before.start, end: Math.min(before.end, before.start + days) }
}

/** What a quota for a quarter comes to over a period. */
export function quotaFor(quarterly: number, range: Range, preset: Preset): number {
  if (preset === 'month') return quarterly / 3
  if (preset === 'quarter') return quarterly
  if (preset === 'year') return quarterly * 4
  return (quarterly * daysIn(range)) / QUARTER_DAYS
}
