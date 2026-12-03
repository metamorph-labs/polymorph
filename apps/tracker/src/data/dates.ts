import { getLocalTimeZone, parseDate, today as todayIn } from '@internationalized/date'

/** The ISO day `days` after `from`. */
export function addDays(from: string, days: number): string {
  return parseDate(from).add({ days }).toString()
}

/** Whole days from `from` to `to`, negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return parseDate(to).compare(parseDate(from))
}

/** Today's ISO day where the person is. */
export function localToday(): string {
  return todayIn(getLocalTimeZone()).toString()
}

/**
 * An ISO moment on a day, at an hour and minute where the person is. A seeded comment written at
 * ten in the morning reads as ten in the morning in any time zone.
 */
export function momentOn(day: string, hour: number, minute: number): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date, hour, minute).toISOString()
}

/** The ISO day of an ISO moment. */
export function dayOf(moment: string): string {
  return moment.slice(0, 10)
}

/** The Monday of the week a day is in. */
export function mondayOf(day: string): string {
  const date = parseDate(day)
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
  return date.subtract({ days: weekday }).toString()
}
