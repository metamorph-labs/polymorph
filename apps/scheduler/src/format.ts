import { parseDate, Time, type CalendarDate } from '@internationalized/date'

import type { ClockChoice, Region, WeekStartChoice } from './state/reduce'
import { firstDayOf, type Weekday } from './logic/time'

/**
 * How Linden Desk writes days, times, lengths and money. The region, the clock and the week's first
 * day are the person's choices in Settings, so every screen formats through one `Format`.
 */

export interface FormatChoices {
  region: Region
  clock: ClockChoice
  weekStart: WeekStartChoice
}

export interface Format {
  locale: Region
  hourCycle: 12 | 24
  firstDay: Weekday
  /** A minute of the day: `09:30` or `9:30 am`. */
  time: (minute: number) => string
  /** A start and a length as one span: `09:30 – 10:15`. */
  span: (start: number, minutes: number) => string
  /** A start and an end in the fewest characters, for a narrow cell: `09–17` or `9am–5:30pm`. */
  brief: (start: number, end: number) => string
  /** `Thu 3 Dec`, with the year when it is not `today`'s. */
  day: (day: string, today?: string) => string
  /** `Thursday 3 December 2026`. */
  longDay: (day: string) => string
  /** `3 Dec 2026`. */
  date: (day: string) => string
  /** `December 2026`. */
  month: (month: string) => string
  weekday: (weekday: Weekday, width?: 'short' | 'long') => string
  /** `£45.00`. */
  money: (pence: number) => string
  /** A whole percentage from a share of 1: `62%`. */
  percent: (share: number) => string
  /** An ISO moment as a day and a time on the clinics' clock. */
  moment: (iso: string) => string
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`)

/** A length in minutes as a person says it: `45 min`, `1 h`, `1 h 30 min`. */
export function durationText(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function makeFormat(choices: FormatChoices): Format {
  const locale = choices.region
  const hourCycle: 12 | 24 =
    choices.clock === 'region' ? (locale === 'en-US' ? 12 : 24) : choices.clock === '12' ? 12 : 24
  const firstDay: Weekday =
    choices.weekStart === 'region' ? firstDayOf(locale) : (Number(choices.weekStart) as Weekday)

  const timeFormat = new Intl.DateTimeFormat(locale, {
    hour: hourCycle === 12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    hourCycle: hourCycle === 12 ? 'h12' : 'h23',
    timeZone: 'UTC',
  })
  const time = (minute: number) =>
    timeFormat.format(new Date(Date.UTC(2001, 0, 1, Math.floor(minute / 60), minute % 60)))
  const dayFormat = (year: boolean) =>
    new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: year ? 'numeric' : undefined,
      timeZone: 'UTC',
    })
  const longDay = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' })
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
  const month = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'GBP' })
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
  const moment = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: hourCycle === 12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    hourCycle: hourCycle === 12 ? 'h12' : 'h23',
    timeZone: 'Europe/London',
  })
  const weekdays = (width: 'short' | 'long') =>
    new Intl.DateTimeFormat(locale, { weekday: width, timeZone: 'UTC' })

  const two = (value: number) => String(value).padStart(2, '0')
  const briefTime = (minute: number) => {
    const hour = Math.floor(minute / 60)
    const past = minute % 60
    if (hourCycle === 24) return past === 0 ? two(hour) : `${two(hour)}:${two(past)}`
    return `${hour % 12 === 0 ? 12 : hour % 12}${past === 0 ? '' : `:${two(past)}`}${hour < 12 ? 'am' : 'pm'}`
  }

  return {
    locale,
    hourCycle,
    firstDay,
    time,
    brief: (start, end) => `${briefTime(start)}–${briefTime(end)}`,
    span: (start, minutes) => `${time(start)} – ${time(start + minutes)}`,
    day: (day, today) => {
      const short = dayFormat(false).format(utc(day))
      if (today === undefined || day.slice(0, 4) === today.slice(0, 4)) return short
      // The year is added in the region's own way, so the day reads the same with and without it.
      return locale === 'en-US' ? `${short}, ${day.slice(0, 4)}` : `${short} ${day.slice(0, 4)}`
    },
    longDay: (day) => longDay.format(utc(day)),
    date: (day) => date.format(utc(day)),
    month: (value) => month.format(utc(`${value}-01`)),
    // 4 January 2026 is a Sunday, so the weekday's number is the day's offset from it.
    weekday: (weekday, width = 'short') =>
      weekdays(width).format(new Date(Date.UTC(2026, 0, 4 + weekday))),
    money: (pence) => money.format(pence / 100),
    percent: (share) => percent.format(share),
    moment: (iso) => moment.format(new Date(iso)),
  }
}

export function toDate(day: string | null): CalendarDate | null {
  return day === null ? null : parseDate(day)
}

export function fromDate(day: CalendarDate | null): string | null {
  return day === null ? null : day.toString()
}

export function toTime(minute: number | null): Time | null {
  return minute === null ? null : new Time(Math.floor(minute / 60), minute % 60)
}

export function fromTime(time: Time | null): number | null {
  return time === null ? null : time.hour * 60 + time.minute
}

/** A patient's or a member of staff's name as the diary writes it. */
/** A stored phone number spaced for reading: `+44 7700 900554`. Other shapes are left alone. */
export function phoneText(phone: string): string {
  const uk = /^\+44(\d{4})(\d{6})$/.exec(phone)
  return uk === null ? phone : `+44 ${uk[1]} ${uk[2]}`
}

export function fullName(person: { first: string; last: string }): string {
  return `${person.first} ${person.last}`
}

/** A name without its title, for a greeting: "Dr Tomas Adeyemi" is "Tomas". */
export function firstName(name: string): string {
  const words = name.split(' ').filter((word) => word !== 'Dr')
  return words[0] ?? name
}
