/**
 * How long ago a comment was written, in a few words for a list: "now", "5 min. ago",
 * "yesterday". The largest unit with a count of at least one, rounded to the nearest whole.
 */

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
]

export function ago(at: string, now = Date.now(), locale?: string): string {
  const then = Date.parse(at)
  if (Number.isNaN(then)) return ''
  const seconds = (then - now) / 1000
  const words = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return words.format(Math.round(seconds / size), unit)
  }
  return words.format(0, 'second')
}

/** Words as a sentence: a full stop at the end unless they end in one already. */
export const sentence = (words: string) => (/[.!?…]$/.test(words) ? words : `${words}.`)
