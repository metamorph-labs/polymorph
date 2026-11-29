import { parseDate, parseTime, type CalendarDate, type Time } from '@internationalized/date'
import type { DateRange } from '@polymorph/react-ui'

import { LOCALE } from './logic/currency'

/** An ISO date as the person reads it: `Sat 5 Dec`. */
export function dayText(date: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}

/** An ISO date as a chart's tick: `5 Dec`. */
export function shortDayText(date: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}

/** An ISO date with its year: `5 December 2026`. */
export function longDayText(date: string): string {
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  )
}

/** A share between 0 and 1 as a whole percentage. */
export function shareText(share: number): string {
  return new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 }).format(share)
}

/** A rating to one decimal place, as the data file writes it. */
export function ratingText(rating: number): string {
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(rating)
}

/** The dates the state holds as ISO text, as the date members take them. */
export function toRange(dates: { start: string; end: string } | null): DateRange | null {
  return dates === null ? null : { start: parseDate(dates.start), end: parseDate(dates.end) }
}

/** The dates a date member gives, as the ISO text the state holds. */
export function fromRange(range: DateRange | null): { start: string; end: string } | null {
  return range === null ? null : { start: range.start.toString(), end: range.end.toString() }
}

export function toDay(date: string): CalendarDate {
  return parseDate(date)
}

/** `HH:MM` as the time member takes it. */
export function toTime(time: string | null): Time | null {
  return time === null ? null : parseTime(time)
}

/** A time member's value as `HH:MM`. */
export function fromTime(time: Time | null): string | null {
  return time === null ? null : time.toString().slice(0, 5)
}
