import { parseAbsoluteToLocal, parseDate } from '@internationalized/date'

import { DEFAULT_CHART_MESSAGES } from './messages'
import {
  DATE_GRANULARITIES,
  type ChartMessages,
  type DateGranularity,
  type ValueFormat,
} from './types'

/**
 * Formats every string a chart prints. It imports no d3
 * (`design/components/README-substrates.md`, the transitive packages).
 *
 * `d3-format` and `d3-time-format` arrive transitively with `d3-scale` and are
 * never called. Tick values come from the scale. Tick and tooltip labels come
 * from `Intl`, with the locale taken from a prop. Formatting a date through
 * `d3-time-format` would add a second locale system beside the one the
 * vocabulary already has. No lint rule can catch a transitive import, so the
 * rule is kept here, in the file that would otherwise call those packages.
 */

/* -------------------------------------------------------------------------- */
/* Parsing                                                                     */
/* -------------------------------------------------------------------------- */

/** `2026-08-04` — a calendar date, with no time and therefore no timezone. */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Parses an ISO string as an instant.
 *
 * A date-only string is a calendar date and is read at local midnight, not at
 * UTC midnight. `new Date('2026-08-04')` parses as UTC and renders as the 3rd
 * anywhere west of Greenwich. That puts every axis label one day early, which
 * is easy to miss until a month boundary. Full timestamps carry their own
 * offset and are read as written.
 *
 * Returns `null` for anything unparseable, so a bad row gives an unlabelled
 * tick instead of throwing during render.
 */
export function parseIso(value: string): Date | null {
  try {
    if (DATE_ONLY.test(value)) {
      // `parseDate` does not accept a timezone in its type. A calendar date has
      // no offset to apply.
      return parseDate(value).toDate(localTimeZone())
    }
    return parseAbsoluteToLocal(value).toDate()
  } catch {
    const fallback = new Date(value)
    return Number.isNaN(fallback.getTime()) ? null : fallback
  }
}

function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Whether a value is a time the x scale can place. Used to pick a default scale. */
export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && parseIso(value) !== null
}

/* -------------------------------------------------------------------------- */
/* Formatters                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * `Intl` formatters are expensive to construct and cheap to reuse, and an axis
 * builds one per tick without this. Keyed on the resolved options, so two axes
 * with the same descriptor share one.
 */
const NUMBER_CACHE = new Map<string, Intl.NumberFormat>()
const DATE_CACHE = new Map<string, Intl.DateTimeFormat>()

function numberFormatter(locale: string | undefined, options: Intl.NumberFormatOptions) {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`
  let formatter = NUMBER_CACHE.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options)
    NUMBER_CACHE.set(key, formatter)
  }
  return formatter
}

function dateFormatter(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`
  let formatter = DATE_CACHE.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    DATE_CACHE.set(key, formatter)
  }
  return formatter
}

function numberOptions(format: ValueFormat | undefined): Intl.NumberFormatOptions {
  const digits = format?.maximumFractionDigits
  switch (format?.style) {
    case 'compact':
      // Default to one fraction digit so compact notation prints `1.2M`, not
      // `1M`. With none, 1.2 and 1.9 print the same.
      return { notation: 'compact', maximumFractionDigits: digits ?? 1 }
    case 'percent':
      // Intl semantics: the input is a ratio and the formatter multiplies by 100.
      return { style: 'percent', maximumFractionDigits: digits ?? 0 }
    case 'currency':
      return {
        style: 'currency',
        currency: format.currency ?? 'USD',
        ...(format.currencyDisplay === undefined
          ? {}
          : { currencyDisplay: format.currencyDisplay }),
        ...(digits === undefined ? {} : { maximumFractionDigits: digits }),
      }
    default:
      return digits === undefined ? {} : { maximumFractionDigits: digits }
  }
}

/**
 * The `ChartMessages` keys this file uses, which is only `quarter`. It is a
 * `Pick` so a formatter cannot reach a sentence, and so a caller can pass the
 * member's whole catalog as is. `ChartMessages.quarter` explains why the glyph
 * belongs to the catalog and not to `ValueFormat`.
 *
 * It is `formatValue`'s fourth argument, next to `locale`, because both
 * describe the host's language where `Intl` has no answer. It is optional for
 * the same reason the `messages` prop is: when omitted, the generic English
 * applies. Only a call site that prints an x value can reach the quarter path,
 * because a number never takes the date path. Each such site passes the
 * member's catalog. `chart-messages.test.tsx` renders a quarterly axis for a
 * French host and fails on a `Q`, so a site that forgets the catalog fails the
 * test instead of printing English.
 */
export type NotationMessages = Pick<ChartMessages, 'quarter'>

/**
 * `Intl` options per granularity. `Intl` has no quarter field, so `formatDate`
 * composes quarter labels itself. The `quarter` entry exists only because the
 * record covers every granularity. Nothing reads it.
 */
const DATE_OPTIONS: Record<DateGranularity, Intl.DateTimeFormatOptions> = {
  day: { month: 'short', day: 'numeric' },
  // A week is labelled by the day it starts on.
  week: { month: 'short', day: 'numeric' },
  month: { month: 'short' },
  quarter: {},
  year: { year: 'numeric' },
}

/**
 * The same options with the year written, for dates two of which would
 * otherwise read alike (`readAlikeAcrossYears`). `Intl` places the year where
 * the locale writes it: `Dec 2025` and `Dec 5, 2025` in `en-US`, `5 déc. 2025`
 * in `fr`. A quarter is the catalog's notation, which is given the year and
 * places it (`formatDate`).
 */
const YEAR_OPTIONS: Record<DateGranularity, Intl.DateTimeFormatOptions> = {
  day: { year: 'numeric', month: 'short', day: 'numeric' },
  week: { year: 'numeric', month: 'short', day: 'numeric' },
  month: { year: 'numeric', month: 'short' },
  quarter: {},
  year: { year: 'numeric' },
}

function formatDate(
  value: Date,
  granularity: DateGranularity,
  locale: string | undefined,
  messages: NotationMessages,
  year = false,
): string {
  if (granularity === 'quarter') {
    // `Intl` has no quarter field, so the label is composed, and the catalog
    // words it: `Q3` in English, `T3` for a French host. The engine supplies
    // the number, and the year where it is written. The host's catalog
    // supplies the glyph and the order. A catalog function that takes the
    // quarter only is called with the quarter only.
    const quarter = Math.floor(value.getMonth() / 3) + 1
    return year ? messages.quarter(quarter, value.getFullYear()) : messages.quarter(quarter)
  }
  return dateFormatter(locale, (year ? YEAR_OPTIONS : DATE_OPTIONS)[granularity]).format(value)
}

/**
 * Whether two of a run of times, as epoch milliseconds, would read alike at
 * `unit` though they fall in different calendar years: they share what the
 * label shows (the quarter at `quarter`; the month at `month`; the month and
 * the day at `day` and `week`, and at a clock unit, which writes the day) and
 * differ in their year. The labels then write their year, so two Decembers,
 * two 5 Decembers or two first quarters never read alike. A quarter's year is
 * given to the catalog, which writes it (`ChartMessages.quarter`).
 *
 * Dates that only cross a year do not need it: twelve months from March to
 * February read `Mar` to `Feb`, and days from 20 December to 10 January read
 * `Dec 20` to `Jan 10`, because no two of their labels are the same. A `year`
 * label is its year.
 */
export function readAlikeAcrossYears(times: Iterable<number>, unit: TimeLabelUnit): boolean {
  if (unit === 'year') return false
  const years = new Map<string, number>()
  for (const time of times) {
    const date = new Date(time)
    const shown =
      unit === 'quarter'
        ? `${Math.floor(date.getMonth() / 3)}`
        : unit === 'month'
          ? `${date.getMonth()}`
          : `${date.getMonth()}-${date.getDate()}`
    const year = years.get(shown)
    if (year === undefined) years.set(shown, date.getFullYear())
    else if (year !== date.getFullYear()) return true
  }
  return false
}

/**
 * A band axis's labels, one per value, in order. Text is returned as written.
 * Dates (a `date` format) are written at the format's granularity, each with
 * its year where two of them would otherwise read alike
 * (`readAlikeAcrossYears`): thirteen months from one December to the next read
 * `Dec 2025` and `Dec 2026`, never `Dec` twice, and twelve months from March to
 * February read `Mar` to `Feb`.
 *
 * A band's identity is its value, never this label. Two values can share a
 * label (two quarters a year apart, where the host's catalog writes no year,
 * or a band of text written twice), so a key or a lookup by the label would
 * merge them.
 */
export function formatBands(
  values: readonly (string | number | null)[],
  format: ValueFormat | undefined,
  locale?: string,
  messages: NotationMessages = DEFAULT_CHART_MESSAGES,
): string[] {
  if (format?.style !== 'date') {
    return values.map((value) => formatValue(value, format, locale, messages))
  }
  const granularity = format.granularity ?? 'day'
  const dates = values.map((value) => (typeof value === 'string' ? parseIso(value) : null))
  const year = readAlikeAcrossYears(
    dates.flatMap((date) => (date === null ? [] : [date.getTime()])),
    granularity,
  )
  return values.map((value, index) => {
    const date = dates[index]
    return date === null || date === undefined
      ? formatValue(value, format, locale, messages)
      : formatDate(date, granularity, locale, messages, year)
  })
}

/**
 * Formats one value. Numbers use the number formatter. Strings use the date
 * formatter when the descriptor's style is `date`, and are otherwise returned
 * unchanged, because a band category is already its display text. `messages`
 * supplies the quarter label, the one date label `Intl` cannot produce.
 */
export function formatValue(
  value: number | string | null,
  format: ValueFormat | undefined,
  locale?: string,
  messages: NotationMessages = DEFAULT_CHART_MESSAGES,
): string {
  if (value === null) return ''
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return ''
    return numberFormatter(locale, numberOptions(format)).format(value)
  }
  if (format?.style === 'date') {
    const parsed = parseIso(value)
    return parsed === null
      ? value
      : formatDate(parsed, format.granularity ?? 'day', locale, messages)
  }
  return value
}

const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

/**
 * The granularity a tick step implies, so a time axis picks its label format
 * when none is given. Each threshold sits below its unit's nominal length
 * rather than at a round number, so a 28-day step counts as a month and a
 * 90-day step as a quarter.
 */
export function granularityFor(stepMs: number): DateGranularity {
  if (stepMs >= 300 * DAY_MS) return 'year'
  if (stepMs >= 80 * DAY_MS) return 'quarter'
  if (stepMs >= 27 * DAY_MS) return 'month'
  if (stepMs >= 6 * DAY_MS) return 'week'
  return 'day'
}

/**
 * What a time axis labels by: a calendar granularity, or the clock. `minute`
 * writes the hour and the minute (`14:05`, or `2:05 PM` where the locale
 * writes it so), and `second` adds the seconds. A tick on a whole hour is a
 * `minute` label too: `14:00` says it is a time, where `14` alone does not.
 *
 * It is the engine's own, not a `ValueFormat` granularity, so a spec cannot
 * name it. A time axis chooses it from its tick step and its values.
 */
export type TimeLabelUnit = DateGranularity | 'minute' | 'second'

/** Finest first, so a larger index is a coarser unit. */
const TIME_LABEL_UNITS: readonly TimeLabelUnit[] = [
  'second',
  'minute',
  'day',
  'week',
  'month',
  'quarter',
  'year',
]

const CLOCK_OPTIONS = {
  minute: { hour: 'numeric', minute: '2-digit' },
  second: { hour: 'numeric', minute: '2-digit', second: '2-digit' },
} as const satisfies Record<'minute' | 'second', Intl.DateTimeFormatOptions>

function isClock(unit: TimeLabelUnit): unit is 'minute' | 'second' {
  return unit === 'minute' || unit === 'second'
}

/** The coarser of two units. */
function coarser(left: TimeLabelUnit, right: TimeLabelUnit): TimeLabelUnit {
  return TIME_LABEL_UNITS.indexOf(left) >= TIME_LABEL_UNITS.indexOf(right) ? left : right
}

/**
 * The finest unit a set of times carries, as epoch milliseconds: `day` when
 * every time is the start of a local day (every date-only value is), `minute`
 * when every time is on a whole minute, and `second` otherwise.
 *
 * A time axis never labels finer than its values. A week of daily values
 * gets ticks every twelve hours from d3, and labelling those `12:00` would
 * invent a time of day the data does not have.
 */
export function timePrecision(times: readonly number[]): TimeLabelUnit {
  let unit: TimeLabelUnit = 'day'
  for (const time of times) {
    const date = new Date(time)
    if (date.getSeconds() !== 0 || date.getMilliseconds() !== 0) return 'second'
    if (date.getHours() !== 0 || date.getMinutes() !== 0) unit = 'minute'
  }
  return unit
}

/**
 * The unit a time axis's tick step implies, never finer than `finest`, the
 * precision of the axis's values (`timePrecision`).
 *
 * A step of a day or more is a calendar granularity (`granularityFor`). A
 * step under a day is a time of day: d3 places such ticks on whole hours,
 * minutes or seconds, and a day's label on each of them would print one date
 * for an hour of data. The thresholds sit below their unit's length: a day's
 * step is 23 or 25 hours where the clocks change.
 */
export function timeUnitFor(stepMs: number, finest: TimeLabelUnit = 'second'): TimeLabelUnit {
  const unit: TimeLabelUnit =
    stepMs >= 20 * HOUR_MS ? granularityFor(stepMs) : stepMs >= 50_000 ? 'minute' : 'second'
  return coarser(unit, finest)
}

/** Whether a time is the start of its local day. */
function startsDay(date: Date): boolean {
  return (
    date.getHours() === 0 &&
    date.getMinutes() === 0 &&
    date.getSeconds() === 0 &&
    date.getMilliseconds() === 0
  )
}

/**
 * A tick on a time axis, at a unit from `timeUnitFor`. A clock tick at the
 * start of a day writes the day instead of `00:00`, so an axis that crosses
 * midnight says which day each run of times belongs to. `year` writes a date's
 * year, for an axis two of whose dates would otherwise read alike
 * (`readAlikeAcrossYears`).
 */
export function formatTimeTick(
  time: number,
  unit: TimeLabelUnit,
  locale?: string,
  messages: NotationMessages = DEFAULT_CHART_MESSAGES,
  year = false,
): string {
  const date = new Date(time)
  if (!isClock(unit)) return formatDate(date, unit, locale, messages, year)
  if (startsDay(date)) return formatDate(date, 'day', locale, messages, year)
  return dateFormatter(locale, CLOCK_OPTIONS[unit]).format(date)
}

/**
 * A row's time on a time axis, as its readout, the live region and the twin
 * write it. At a clock unit it writes the day and the time, so two rows at
 * 14:00 on two days never read alike, and a reader who hears one row hears
 * its day. `year` writes its year, for rows two of which would otherwise read
 * alike (`readAlikeAcrossYears`).
 */
export function formatInstant(
  time: number,
  unit: TimeLabelUnit,
  locale?: string,
  messages: NotationMessages = DEFAULT_CHART_MESSAGES,
  year = false,
): string {
  const date = new Date(time)
  if (!isClock(unit)) return formatDate(date, unit, locale, messages, year)
  const day = year ? YEAR_OPTIONS.day : DATE_OPTIONS.day
  return dateFormatter(locale, { ...day, ...CLOCK_OPTIONS[unit] }).format(date)
}

export { DATE_GRANULARITIES }
