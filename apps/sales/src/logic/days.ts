import type { Day } from '../data/types'

const MS = 86_400_000

/** The local calendar day a moment falls on. */
export function dayOfMs(ms: number): Day {
  const date = new Date(ms)
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS)
}

export function dayOfYmd(year: number, month: number, date: number): Day {
  return Math.floor(Date.UTC(year, month, date) / MS)
}

export interface Ymd {
  year: number
  /** From 0, January. */
  month: number
  date: number
}

export function ymd(day: Day): Ymd {
  const date = new Date(day * MS)
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), date: date.getUTCDate() }
}

/** A day as `2026-12-04`, the form a chart's time axis and a date field read. */
export function isoOf(day: Day): string {
  return new Date(day * MS).toISOString().slice(0, 10)
}

/** The day an ISO date names, or `null` when the text is not one. */
export function dayOfIso(iso: string): Day | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (match === null) return null
  return dayOfYmd(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

/** Noon UTC on a day, for `Intl`, which then names the same day in every zone. */
export const msOfDay = (day: Day): number => day * MS + MS / 2

export function startOfMonth(day: Day): Day {
  const { year, month } = ymd(day)
  return dayOfYmd(year, month, 1)
}

/** The first day of the month `count` months from the month of `day`. */
export function addMonths(day: Day, count: number): Day {
  const { year, month } = ymd(day)
  return dayOfYmd(year, month + count, 1)
}

/** The Monday on or before a day. */
export function startOfWeek(day: Day): Day {
  const weekday = new Date(day * MS).getUTCDay()
  return day - ((weekday + 6) % 7)
}
