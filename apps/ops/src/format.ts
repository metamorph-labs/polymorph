import type { ClockZone } from './data/types'

/** How Nightjar writes numbers, times and lengths of time. One locale, so a test can state them. */

export const LOCALE = 'en-GB'

const zone = (clock: ClockZone) => (clock === 'utc' ? { timeZone: 'UTC' } : {})

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(key: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  let found = formatters.get(key)
  if (found === undefined) {
    found = new Intl.DateTimeFormat(LOCALE, options)
    formatters.set(key, found)
  }
  return found
}

/** A clock time with seconds and milliseconds, as a log line carries it. */
export function logTime(at: number, clock: ClockZone): string {
  return formatter(`log:${clock}`, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
    hourCycle: 'h23',
    ...zone(clock),
  }).format(at)
}

/** A clock time to the minute: 14:05. */
export function clockTime(at: number, clock: ClockZone): string {
  return formatter(`clock:${clock}`, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...zone(clock),
  }).format(at)
}

/**
 * A day and a time: 3 Dec, 14:05. The day and the time are formatted apart and joined here,
 * because each browser engine joins a date and a time with words of its own: one writes
 * "3 Dec, 14:05" and another "3 Dec at 14:05".
 */
export function dayTime(at: number, clock: ClockZone): string {
  const day = formatter(`day:${clock}`, { day: 'numeric', month: 'short', ...zone(clock) })
  return `${day.format(at)}, ${clockTime(at, clock)}`
}

/** The zone's short name beside a time, so a reader knows which clock it is. */
export const zoneName = (clock: ClockZone) => (clock === 'utc' ? 'UTC' : 'local time')

/** A length of time in its two largest units: 4m 12s, 3h 10m, 2d 4h. */
export function span(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return seconds % 60 === 0 ? `${minutes}m` : `${minutes}m ${seconds % 60}s`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 === 0 ? `${hours}h` : `${hours}h ${minutes % 60}m`
  const days = Math.floor(hours / 24)
  return hours % 24 === 0 ? `${days}d` : `${days}d ${hours % 24}h`
}

/** How long ago a moment was, in one unit: 32s ago, 4m ago, 3h ago, 12d ago. */
export function ago(at: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86_400)}d ago`
}

/** An offset from a deploy's start: +012s. */
export const offset = (ms: number) => `+${String(Math.floor(ms / 1000)).padStart(3, '0')}s`

const compact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

/** Requests a second: 1.8k/s, 54/s, 0.8/s. */
export function rate(rps: number): string {
  if (rps < 10) return `${rps.toFixed(1)}/s`
  return `${rps < 1000 ? whole.format(rps) : compact.format(rps)}/s`
}

/** A share from 0 to 1 as a percentage with two decimals below ten: 0.26%, 4.70%, 12.4%. */
export function percent(share: number): string {
  const value = share * 100
  return `${value >= 10 ? value.toFixed(1) : value.toFixed(2)}%`
}

/** Milliseconds: 88 ms, 1.42 s. */
export function millis(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${whole.format(ms)} ms`
}

export const count = (value: number) => whole.format(value)
