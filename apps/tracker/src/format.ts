import { parseDate, type CalendarDate } from '@internationalized/date'

import { daysBetween } from './data/dates'

export const LOCALE = 'en-GB'

const utc = (day: string) => new Date(`${day}T00:00:00Z`)

/** An ISO day as a list reads it: `5 Dec`, with the year when it is not this year. */
export function shortDay(day: string, today: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(utc(day))
}

/** An ISO day in full: `Saturday 5 December 2026`. */
export function longDay(day: string): string {
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'full', timeZone: 'UTC' }).format(utc(day))
}

/** Two ISO days as one span: `23 Nov – 6 Dec`. */
export function daySpan(start: string, end: string, today: string): string {
  return `${shortDay(start, today)} – ${shortDay(end, today)}`
}

/** A due day beside today: "Today", "Tomorrow", "3 days late", or the day itself. */
export function dueText(due: string, today: string, open: boolean): string {
  const days = daysBetween(today, due)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days === -1 && open) return '1 day late'
  if (days < 0 && open) return `${-days} days late`
  return shortDay(due, today)
}

export function toDay(day: string | null): CalendarDate | null {
  return day === null ? null : parseDate(day)
}

export function fromDay(day: CalendarDate | null): string | null {
  return day === null ? null : day.toString()
}

/** A person's first name. */
export function firstName(name: string): string {
  return name.split(' ')[0] ?? name
}

/** A whole percentage: `62%`. */
export function percent(value: number): string {
  return new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 }).format(
    value / 100,
  )
}

/** A moment as a history line reads it: `3 Dec, 14:05`, with the year when it is not this year. */
export function momentText(moment: string, today: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: moment.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(moment))
}
