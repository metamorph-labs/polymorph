/**
 * How Fernlight writes sizes, lengths and dates. The numbers are written by `Intl` in English,
 * the language of the product's words.
 */

const LOCALE = 'en-GB'

const number = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

/** A size in bytes as a person reads it: "812 KB", "2.4 MB". */
export function bytesText(bytes: number): string {
  if (bytes < 1000) return `${whole.format(bytes)} B`
  if (bytes < 1_000_000) return `${whole.format(bytes / 1000)} KB`
  if (bytes < 1_000_000_000) return `${number.format(bytes / 1_000_000)} MB`
  return `${number.format(bytes / 1_000_000_000)} GB`
}

/** A count with its thousands grouped. */
export const countText = (count: number): string => whole.format(count)

/** A length in seconds as a clock: "0:07", "1:05". */
export function clockText(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  return `${minutes}:${String(total % 60).padStart(2, '0')}`
}

/** A length in seconds in words: "42 seconds", "1 minute 5 seconds". */
export function lengthText(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  const unit = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
  if (minutes === 0) return unit(rest, 'second')
  return rest === 0 ? unit(minutes, 'minute') : `${unit(minutes, 'minute')} ${unit(rest, 'second')}`
}

const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
const dayTime = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

/** A day: "3 Dec 2026". */
export const dayText = (iso: string): string => day.format(new Date(iso))

/** A day and a time: "Fri 4 Dec, 07:30". */
export const dayTimeText = (iso: string): string => dayTime.format(new Date(iso))

/** A picture's dimensions: "1500 × 1000". */
export const sizeText = (width: number, height: number): string => `${width} × ${height}`

/** A width over a height as the nearest common ratio, or the two numbers reduced. */
export function ratioText(width: number, height: number): string {
  const value = width / height
  const known: [string, number][] = [
    ['1:1', 1],
    ['4:3', 4 / 3],
    ['3:4', 3 / 4],
    ['3:2', 3 / 2],
    ['2:3', 2 / 3],
    ['16:9', 16 / 9],
    ['9:16', 9 / 16],
    ['4:5', 4 / 5],
    ['5:4', 5 / 4],
  ]
  const near = known.find(([, ratio]) => Math.abs(ratio - value) < 0.02)
  return near?.[0] ?? `${number.format(value)}:1`
}
