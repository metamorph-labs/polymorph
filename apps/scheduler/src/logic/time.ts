import { CalendarDateTime, fromAbsolute, parseDate, toZoned } from '@internationalized/date'

/**
 * Days, weeks and months as the clinics count them. A day is an ISO string and a time is a minute
 * of that day on the clinics' clock. Calendar arithmetic never goes through milliseconds, so a day
 * that is 23 or 25 hours long is still one day.
 */

/** The zone every clinic keeps. */
export const ZONE = 'Europe/London'

export const MINUTES_IN_DAY = 1440

/** A weekday as `Date` numbers it: Sunday is 0. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export function addDays(day: string, days: number): string {
  return parseDate(day).add({ days }).toString()
}

/** Whole days from `from` to `to`, negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return parseDate(to).compare(parseDate(from))
}

export function weekdayOf(day: string): Weekday {
  return new Date(`${day}T00:00:00Z`).getUTCDay() as Weekday
}

/** The month a day is in, as `YYYY-MM`. */
export function monthOf(day: string): string {
  return day.slice(0, 7)
}

export function addMonths(month: string, months: number): string {
  return parseDate(`${month}-01`).add({ months }).toString().slice(0, 7)
}

/** The same day of the month `months` on, or the month's last day when it has no such day. */
export function addMonthsToDay(day: string, months: number): string {
  return parseDate(day).add({ months }).toString()
}

export function daysInMonth(month: string): number {
  const first = parseDate(`${month}-01`)
  return first.calendar.getDaysInMonth(first)
}

/** Every day of a month, in order. */
export function monthDays(month: string): string[] {
  return Array.from({ length: daysInMonth(month) }, (_, index) => addDays(`${month}-01`, index))
}

/** The first day of the week a day is in, for a week that starts on `firstDay`. */
export function startOfWeek(day: string, firstDay: Weekday): string {
  return addDays(day, -((weekdayOf(day) - firstDay + 7) % 7))
}

/** The seven days of the week a day is in. */
export function weekDays(day: string, firstDay: Weekday): string[] {
  const start = startOfWeek(day, firstDay)
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

/**
 * A month as whole weeks: each row is seven days, and the first and last rows hold the days of the
 * months beside it that share those weeks.
 */
export function monthWeeks(month: string, firstDay: Weekday): string[][] {
  const last = addDays(`${month}-01`, daysInMonth(month) - 1)
  const weeks: string[][] = []
  for (let start = startOfWeek(`${month}-01`, firstDay); start <= last; start = addDays(start, 7)) {
    weeks.push(weekDays(start, firstDay))
  }
  return weeks
}

/** The weekdays in the order a week that starts on `firstDay` shows them. */
export function weekdayOrder(firstDay: Weekday): Weekday[] {
  return Array.from({ length: 7 }, (_, index) => ((firstDay + index) % 7) as Weekday)
}

const FIRST_DAY_FALLBACK: Record<string, Weekday> = { 'en-US': 0, 'en-GB': 1 }

/** The weekday a region's week starts on. */
export function firstDayOf(locale: string): Weekday {
  try {
    const region = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    const info = region.getWeekInfo?.() ?? region.weekInfo
    // The platform counts Monday as 1 and Sunday as 7.
    if (info !== undefined) return (info.firstDay % 7) as Weekday
  } catch {
    // A browser without week data falls through to the table.
  }
  return FIRST_DAY_FALLBACK[locale] ?? 1
}

/** The instant, in milliseconds, of a minute of a day on the clinics' clock. */
export function instantOf(day: string, minute: number, zone: string = ZONE): number {
  const date = parseDate(day)
  const wall = new CalendarDateTime(
    date.year,
    date.month,
    date.day,
    Math.floor(minute / 60),
    minute % 60,
  )
  return toZoned(wall, zone).toDate().getTime()
}

/** The clinics' day and minute at an instant. */
export function clinicTime(instant: number, zone: string = ZONE): { day: string; minute: number } {
  const zoned = fromAbsolute(instant, zone)
  const day = `${String(zoned.year).padStart(4, '0')}-${String(zoned.month).padStart(2, '0')}-${String(zoned.day).padStart(2, '0')}`
  return { day, minute: zoned.hour * 60 + zoned.minute }
}

/** How many minutes a day lasts on the clinics' clock: 1440, or 1380 and 1500 when clocks change. */
export function dayLength(day: string, zone: string = ZONE): number {
  return (instantOf(addDays(day, 1), 0, zone) - instantOf(day, 0, zone)) / 60_000
}

export interface ClockChange {
  day: string
  /** `back` gives an hour twice, `forward` skips one. */
  kind: 'back' | 'forward'
  /** The minute of the day on the wall clock at which the clocks move. */
  at: number
  /** How far they move, in minutes. */
  by: number
}

/** The clock change on a day, or `null` on a day of 24 hours. */
export function clockChangeOn(day: string, zone: string = ZONE): ClockChange | null {
  const length = dayLength(day, zone)
  if (length === MINUTES_IN_DAY) return null
  const date = parseDate(day)
  const offsetAt = (hour: number) =>
    toZoned(new CalendarDateTime(date.year, date.month, date.day, hour, 0), zone).offset
  let at = 0
  for (let hour = 0; hour < 23; hour += 1) {
    if (offsetAt(hour) !== offsetAt(hour + 1)) {
      at = (hour + 1) * 60
      break
    }
  }
  return {
    day,
    kind: length > MINUTES_IN_DAY ? 'back' : 'forward',
    at,
    by: Math.abs(length - MINUTES_IN_DAY),
  }
}

/** The first clock change among some days, or `null`. */
export function clockChangeIn(days: readonly string[], zone: string = ZONE): ClockChange | null {
  for (const day of days) {
    const change = clockChangeOn(day, zone)
    if (change !== null) return change
  }
  return null
}

/**
 * The real minutes between two wall-clock minutes of one day. On a day the clocks go back, 01:00
 * to 03:00 is three hours.
 */
export function elapsedMinutes(day: string, from: number, to: number, zone: string = ZONE): number {
  return (instantOf(day, to, zone) - instantOf(day, from, zone)) / 60_000
}

/** A whole number of years between a date of birth and a day. */
export function ageOn(dob: string, day: string): number {
  const born = parseDate(dob)
  const on = parseDate(day)
  const had = on.month > born.month || (on.month === born.month && on.day >= born.day)
  return on.year - born.year - (had ? 0 : 1)
}

/** Whether two spans of one day share a minute. */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd
}
