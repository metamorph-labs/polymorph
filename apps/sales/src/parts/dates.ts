import { CalendarDate } from '@internationalized/date'

import type { Day } from '../data/types'
import { dayOfYmd, ymd } from '../logic/days'

/** A day as the date fields read it. */
export function calendarOf(day: Day): CalendarDate {
  const { year, month, date } = ymd(day)
  return new CalendarDate(year, month + 1, date)
}

/** The day a date field's value names. */
export function dayOfCalendar(value: CalendarDate): Day {
  return dayOfYmd(value.year, value.month - 1, value.day)
}
