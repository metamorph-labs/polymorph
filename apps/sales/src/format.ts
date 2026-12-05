import type { ValueFormat } from '@polymorph/react-ui'

import type { Day } from './data/types'
import { msOfDay, ymd } from './logic/days'
import type { Range } from './logic/period'

/** How Plumbline writes money, shares and days. Corvane sells in US dollars. */
const LOCALE = 'en-US'
const DASH = '–'

const whole = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const compact = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const count = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const share = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 })
const shareFine = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1 })
const long = new Intl.DateTimeFormat(LOCALE, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
const short = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const month = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' })
const monthShort = new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: 'UTC' })

export const FORMAT = {
  locale: LOCALE,
  /** Money in full: `$48,500`. */
  money: (value: number | null): string => (value === null ? DASH : whole.format(value)),
  /** Money short enough for a stat: `$1.2M`. */
  short: (value: number | null): string => (value === null ? DASH : compact.format(value)),
  count: (value: number): string => count.format(value),
  /** A share from 0 to 1: `42%`. */
  percent: (ratio: number | null, fine = false): string =>
    ratio === null ? DASH : (fine ? shareFine : share).format(ratio),
  /** A day with its year: `Dec 4, 2026`. */
  day: (day: Day | null): string => (day === null ? DASH : long.format(msOfDay(day))),
  /** A day in the current year: `Dec 4`. */
  dayShort: (day: Day): string => short.format(msOfDay(day)),
  month: (day: Day): string => month.format(msOfDay(day)),
  /** A month's short name: `Oct`. */
  monthShort: (day: Day): string => monthShort.format(msOfDay(day)),
  /** A range of days: `Oct 1 – Dec 31, 2026`. */
  range: ({ start, end }: Range): string =>
    ymd(start).year === ymd(end).year
      ? `${short.format(msOfDay(start))} – ${long.format(msOfDay(end))}`
      : `${long.format(msOfDay(start))} – ${long.format(msOfDay(end))}`,
}

/** What a chart reads to write money on its axis and in its tooltip. */
export const MONEY_FORMAT: ValueFormat = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}
