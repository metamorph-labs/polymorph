import type { ValueFormat } from '@polymorph/react-ui'

import type { Unit } from './logic/query'
import { isoOfDay, type Grain, type WeekStart } from './logic/time'
import { REPORT_WORDS } from './words'

/** How the workspace writes numbers, money and dates. Settings changes each. */
export type Currency = 'USD' | 'EUR' | 'GBP' | 'JPY'
export type NumberLocale = 'en-US' | 'en-GB' | 'de-DE' | 'fr-FR' | 'en-IN'

export interface Zone {
  key: string
  label: string
  /** Minutes ahead of UTC. The demo's zones keep one offset all year. */
  offset: number
}

export const ZONES: readonly Zone[] = [
  { key: 'utc', label: 'UTC', offset: 0 },
  { key: 'bogota', label: 'Bogotá (UTC−5)', offset: -300 },
  { key: 'lagos', label: 'Lagos (UTC+1)', offset: 60 },
  { key: 'kolkata', label: 'Kolkata (UTC+5:30)', offset: 330 },
  { key: 'tokyo', label: 'Tokyo (UTC+9)', offset: 540 },
  { key: 'brisbane', label: 'Brisbane (UTC+10)', offset: 600 },
]

/** What one US dollar is in each currency. Fixed: the demo calls no exchange. */
export const RATES: Record<Currency, number> = { USD: 1, EUR: 0.92, GBP: 0.79, JPY: 151 }

export interface Preferences {
  weekStart: WeekStart
  currency: Currency
  locale: NumberLocale
  zone: string
}

export const DEFAULT_PREFERENCES: Preferences = {
  weekStart: 1,
  currency: 'USD',
  locale: 'en-US',
  zone: 'utc',
}

export const zoneOffset = (zone: string): number =>
  ZONES.find((candidate) => candidate.key === zone)?.offset ?? 0

export interface Format {
  locale: NumberLocale
  currency: Currency
  /** Multiplies a US dollar amount into the workspace's currency. */
  rate: number
  /** A value in its unit, in full. `null` reads as a dash. */
  value: (value: number | null, unit: Unit) => string
  /** A value in its unit, short enough for a stat: `148.6K`. */
  short: (value: number | null, unit: Unit) => string
  /** A share from 0 to 1 as a percentage. */
  percent: (ratio: number | null, digits?: number) => string
  /** A change as a signed percentage, `+12.4%`. */
  change: (ratio: number) => string
  /** A day in words: `4 Aug 2026`. */
  day: (day: number) => string
  /** A bucket by its first day: a day, `Week of 3 Aug`, or `Aug 2026`. */
  bucket: (day: number, grain: Grain) => string
  /** A range of days in words. */
  range: (start: number, end: number) => string
  /** The chart format for a unit. */
  chart: (unit: Unit) => ValueFormat
}

const DASH = '–'

export function makeFormat(preferences: Preferences): Format {
  const { locale, currency } = preferences
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })
  const decimal = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 })
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  })
  const moneyShort = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  })
  const percentOf = (digits: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits })
  const signed = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  })
  const date = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
  const full = date({ day: 'numeric', month: 'short', year: 'numeric' })
  const short = date({ day: 'numeric', month: 'short' })
  const month = date({ month: 'short', year: 'numeric' })
  const at = (day: number) => new Date(`${isoOfDay(day)}T00:00:00Z`)

  // A number that rounds to nothing is written without a sign: `-0.00` reads as a mistake.
  const fraction = (value: number) => decimal.format(Math.round(value * 100) / 100 || 0)
  const percent: Format['percent'] = (ratio, digits = 1) =>
    ratio === null ? DASH : percentOf(digits).format(ratio)

  return {
    locale,
    currency,
    rate: RATES[currency],
    value: (value, unit) => {
      if (value === null) return DASH
      if (unit === 'percent') return percent(value)
      if (unit === 'money') return money.format(value)
      return unit === 'decimal' ? fraction(value) : whole.format(value)
    },
    short: (value, unit) => {
      if (value === null) return DASH
      if (unit === 'percent') return percent(value)
      if (unit === 'money')
        return Math.abs(value) < 10_000 ? money.format(value) : moneyShort.format(value)
      if (unit === 'decimal') return fraction(value)
      return Math.abs(value) < 10_000 ? whole.format(value) : compact.format(value)
    },
    percent,
    change: (ratio) => signed.format(ratio),
    day: (day) => full.format(at(day)),
    bucket: (day, grain) => {
      if (grain === 'month') return month.format(at(day))
      return grain === 'week' ? REPORT_WORDS.weekOf(short.format(at(day))) : full.format(at(day))
    },
    range: (start, end) => `${full.format(at(start))} to ${full.format(at(end))}`,
    chart: (unit) => {
      if (unit === 'percent') return { style: 'percent', maximumFractionDigits: 0 }
      if (unit === 'money') return { style: 'currency', currency, maximumFractionDigits: 0 }
      return unit === 'decimal'
        ? { style: 'decimal', maximumFractionDigits: 2 }
        : { style: 'compact' }
    },
  }
}
