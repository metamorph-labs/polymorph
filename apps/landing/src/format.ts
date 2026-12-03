import type { Currency } from './data/types'

/** The locale the product writes dates and numbers in. */
export const LOCALE = 'en-GB'

const DAY_MS = 86_400_000

/** A day or an instant as a day: `3 Dec 2026`. */
export function dayText(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(at))
}

/** A day in full: `3 December 2026`. */
export function longDay(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(at))
}

/** A month as a chart names it: `Dec`. */
export function monthShort(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: 'UTC' }).format(new Date(at))
}

/** An amount of money: `€1,240.00`. A whole amount drops its cents when `whole` is set. */
export function money(amount: number, currency: Currency, whole = false): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount)
}

const numbers = new Intl.NumberFormat(LOCALE)

export const countText = (count: number): string => numbers.format(count)

/** A count with its noun: `1 invoice`, `12 invoices`. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${countText(count)} ${count === 1 ? one : many}`
}

/** The `YYYY-MM-DD` day of an instant, in UTC. */
export const dayOf = (at: string): string => at.slice(0, 10)

/** A day moved by a number of days. */
export function addDays(day: string, days: number): string {
  return new Date(new Date(`${dayOf(day)}T00:00:00.000Z`).getTime() + days * DAY_MS)
    .toISOString()
    .slice(0, 10)
}

/** Whole days from one day to another. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const start = new Date(`${dayOf(from)}T00:00:00.000Z`).getTime()
  const end = new Date(`${dayOf(to)}T00:00:00.000Z`).getTime()
  return Math.round((end - start) / DAY_MS)
}

/** The `YYYY-MM` month of a day or an instant. */
export const monthOf = (at: string): string => at.slice(0, 7)

/** A `YYYY-MM` month moved by a number of months. */
export function addMonths(month: string, months: number): string {
  const [year, index] = month.split('-').map(Number) as [number, number]
  const moved = new Date(Date.UTC(year, index - 1 + months, 1))
  return moved.toISOString().slice(0, 7)
}
