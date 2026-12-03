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

/** An instant as a time of day: `14:05`. */
export function clockText(at: string): string {
  return new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(
    new Date(at),
  )
}

/** A turn's time: the time of day for today, and the day with it for any other day. */
export function turnTime(at: string, now: string): string {
  const same = new Date(at).toDateString() === new Date(now).toDateString()
  if (same) return clockText(at)
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(at))
}

const numbers = new Intl.NumberFormat(LOCALE)

export const countText = (count: number): string => numbers.format(count)

/** A count with its noun: `1 source`, `12 sources`. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${countText(count)} ${count === 1 ? one : many}`
}

/** Seconds as a length of time: `0:07`, `1:42`. */
export function lengthText(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
