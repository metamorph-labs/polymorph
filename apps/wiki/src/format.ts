/** The locale the product writes dates and numbers in. */
export const LOCALE = 'en-GB'

/** An instant as a day: `3 Dec 2026`. */
export function dayText(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(at))
}

/** An instant in full: `Thu 3 Dec 2026, 14:05`. */
export function fullTime(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(at))
}

/** A month and a year: `March 2025`. */
export function monthText(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(new Date(at))
}

const numbers = new Intl.NumberFormat(LOCALE)

export const countText = (count: number): string => numbers.format(count)

/** A count with its noun: `1 page`, `12 pages`. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${countText(count)} ${count === 1 ? one : many}`
}

/** Whole days between two instants, never negative. */
export function daysBetween(from: string, to: string): number {
  return Math.max(0, Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000))
}
