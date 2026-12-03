/**
 * Days, ranges and buckets. A day is a whole number of days since 1 January 1970, in the
 * workspace's time zone, so two days are compared and subtracted as numbers. An event carries its
 * minute in UTC, and the zone's offset decides which day it falls on.
 */

export const DAY_MINUTES = 1440
const DAY_MS = 86_400_000

export type Grain = 'day' | 'week' | 'month'
export const GRAINS: readonly Grain[] = ['day', 'week', 'month']

/** 0 is Sunday, as `Date` counts. */
export type WeekStart = 0 | 1 | 6

export interface DayRange {
  /** The first day, included. */
  start: number
  /** The last day, included. */
  end: number
}

/** The day a UTC millisecond falls on, in UTC. */
export const dayOfMs = (ms: number): number => Math.floor(ms / DAY_MS)

/** The day a UTC minute falls on in a zone `offset` minutes ahead of UTC. */
export const dayOfMinute = (minute: number, offset: number): number =>
  Math.floor((minute + offset) / DAY_MINUTES)

/** A day as a calendar date, `2026-08-04`. */
export function isoOfDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10)
}

/** The day a calendar date names, or `null` when the text is not one. */
export function dayOfIso(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return null
  const ms = Date.UTC(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10)),
  )
  return Number.isNaN(ms) ? null : dayOfMs(ms)
}

/** The day of the week, 0 for Sunday. 1 January 1970 was a Thursday. */
export const weekdayOf = (day: number): number => (((day + 4) % 7) + 7) % 7

/** The first day of the week a day is in. */
export const weekOf = (day: number, weekStart: WeekStart): number =>
  day - ((weekdayOf(day) - weekStart + 7) % 7)

/** The first day of the month a day is in. */
export function monthOf(day: number): number {
  const date = new Date(day * DAY_MS)
  return dayOfMs(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
}

/** The first day of the month `count` months after the month a day is in. */
export function addMonths(day: number, count: number): number {
  const date = new Date(day * DAY_MS)
  return dayOfMs(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1))
}

/** The first day of the bucket a day is in. */
export function bucketOf(day: number, grain: Grain, weekStart: WeekStart): number {
  if (grain === 'day') return day
  return grain === 'week' ? weekOf(day, weekStart) : monthOf(day)
}

/** The first day of the bucket after the one that starts on `start`. */
export function nextBucket(start: number, grain: Grain): number {
  if (grain === 'day') return start + 1
  return grain === 'week' ? start + 7 : addMonths(start, 1)
}

/**
 * The buckets a range touches, each by its first day. The first and the last may reach past the
 * range: a query counts only the days inside it.
 */
export function bucketsOf(range: DayRange, grain: Grain, weekStart: WeekStart): number[] {
  const buckets: number[] = []
  for (
    let start = bucketOf(range.start, grain, weekStart);
    start <= range.end;
    start = nextBucket(start, grain)
  ) {
    buckets.push(start)
  }
  return buckets
}

/** The range of the same length that ends the day before a range starts. */
export function previousRange(range: DayRange): DayRange {
  const length = range.end - range.start + 1
  return { start: range.start - length, end: range.start - 1 }
}

export const lengthOf = (range: DayRange): number => range.end - range.start + 1

export type Preset = '7d' | '30d' | '90d' | '180d' | '12m' | 'ytd'
export const PRESETS: readonly Preset[] = ['7d', '30d', '90d', '180d', '12m', 'ytd']

/** A range as a report keeps it: a preset that follows the last day of data, or two dates. */
export type RangeChoice = { preset: Preset } | { start: string; end: string }

const PRESET_DAYS: Record<Exclude<Preset, 'ytd'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '180d': 180,
  '12m': 365,
}

/** The days a choice names. `last` is the last day that has data. */
export function resolveRange(choice: RangeChoice, last: number): DayRange {
  if ('preset' in choice) {
    if (choice.preset === 'ytd') {
      const year = new Date(last * DAY_MS).getUTCFullYear()
      return { start: dayOfMs(Date.UTC(year, 0, 1)), end: last }
    }
    return { start: last - PRESET_DAYS[choice.preset] + 1, end: last }
  }
  const start = dayOfIso(choice.start) ?? last
  const end = dayOfIso(choice.end) ?? last
  return start <= end ? { start, end } : { start: end, end: start }
}

/** The grain a range reads best at: a point a day up to two months, then weeks, then months. */
export function grainFor(range: DayRange): Grain {
  const length = lengthOf(range)
  if (length <= 62) return 'day'
  return length <= 270 ? 'week' : 'month'
}

/** A day moved by whole months, keeping its day of the month where the month has it. */
export function shiftMonths(day: number, count: number): number {
  const date = new Date(day * DAY_MS)
  const first = addMonths(day, count)
  const last = addMonths(day, count + 1) - 1
  return Math.min(first + date.getUTCDate() - 1, last)
}

/**
 * The period a trend is compared with. By day it is the days just before. By week or month it is
 * moved back by whole weeks or months, so each bucket is compared with a bucket of the same shape.
 */
export function comparisonRange(range: DayRange, grain: Grain): DayRange {
  if (grain === 'day') return previousRange(range)
  if (grain === 'week') {
    const shift = Math.ceil(lengthOf(range) / 7) * 7
    return { start: range.start - shift, end: range.end - shift }
  }
  const start = new Date(range.start * DAY_MS)
  const end = new Date(range.end * DAY_MS)
  const months =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    end.getUTCMonth() -
    start.getUTCMonth() +
    1
  return { start: shiftMonths(range.start, -months), end: shiftMonths(range.end, -months) }
}
