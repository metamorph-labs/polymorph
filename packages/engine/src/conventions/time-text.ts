/**
 * A number of seconds written as text: as clock digits (`1:02:05`) and in the
 * locale's words (`1 hour, 2 minutes, 5 seconds`). AudioPlayer, RecordButton
 * and Countdown write their times with these, through `clockTime`,
 * `spokenDuration`, `countdownClock` and `countdownSpoken`, so a time reads
 * the same in each of them. DurationInput says a segment's value with
 * `unitWords`, so a count and its unit are said the same way everywhere.
 *
 * These functions write the whole seconds they are given. Each caller makes
 * that count from its own seconds, because the counts differ on purpose and
 * the text does not:
 *
 *  - AudioPlayer and RecordButton floor a position, so a recording's elapsed
 *    time equals its length when it ends (`audio.ts`).
 *  - Countdown's time left is the ceiling of the time to the moment
 *    (`countdownLeft`), so it shows `0:01` through its last second and `0:00`
 *    at the moment. Its formatters then floor what they are given, as the
 *    audio ones do (`countdown.ts`).
 *
 * The clock's largest unit is the hour unless its caller asks for days. From
 * an hour on it writes hours, past 24 too (`25:00:00`), because Countdown's
 * and RecordButton's specs write every time from an hour on as `h:mm:ss`. A
 * Countdown whose `largestUnit` is `day` writes the days from a day on, in
 * front of the clock (`5d 01:02:05`), and says them (`5 days, 1 hour`).
 *
 * DurationInput's segments are not written here. A segment draws its count's
 * digits and its unit's short word apart, on the side the locale writes the
 * word, so it needs `Intl`'s parts and not one string (`duration.ts`). Its
 * units include days, which the clock does not show.
 *
 * Only `Intl` is read: no DOM, so a server renders these.
 */

/** A unit of time as `Intl.NumberFormat` names it. */
export type TimeUnit = 'day' | 'hour' | 'minute' | 'second'

/**
 * `15` minutes -> `15 minutes`: a count and its unit's long word, from `Intl`,
 * so no word comes from the vocabulary.
 */
export function unitWords(count: number, unit: TimeUnit, locale: string | undefined): string {
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(count)
}

/**
 * The largest unit a clock writes: the hour, which counts past 24, or the day
 * (Countdown's `largestUnit`, `countdown.md`, Time and rounding).
 */
export type ClockUnit = 'hour' | 'day'

const DAY = 86_400

/**
 * Whole seconds as days, hours, minutes and the seconds left over. The days
 * are none unless the largest unit is the day, so the hours count past 24.
 */
function split(
  whole: number,
  largest: ClockUnit,
): { days: number; hours: number; minutes: number; rest: number } {
  const days = largest === 'day' ? Math.floor(whole / DAY) : 0
  const within = whole - days * DAY
  return {
    days,
    hours: Math.floor(within / 3600),
    minutes: Math.floor((within % 3600) / 60),
    rest: within % 60,
  }
}

/**
 * `65` -> `1:05`, `3725` -> `1:02:05`: minutes and two-digit seconds, with the
 * hours in front from an hour on, and the minutes then in two digits too. The
 * digits are the locale's own numerals, and the hours are not grouped
 * (`1000:00:00`). The colon is the separator in every locale.
 *
 * With `largest` the day, a time of a day or more writes the days in front, as
 * the locale abbreviates a number of days (`Intl`'s narrow unit: `5d` in
 * English), a space, and the hours in two digits as well (`5d 01:02:05`), so
 * the text keeps its length while it counts within a day.
 */
export function timeDigits(whole: number, locale?: string, largest: ClockUnit = 'hour'): string {
  const { days, hours, minutes, rest } = split(whole, largest)
  const plain = new Intl.NumberFormat(locale, { useGrouping: false })
  const padded = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  if (days > 0) {
    const mark = new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'day',
      unitDisplay: 'narrow',
      useGrouping: false,
    }).format(days)
    return `${mark} ${padded.format(hours)}:${padded.format(minutes)}:${padded.format(rest)}`
  }
  return hours > 0
    ? `${plain.format(hours)}:${padded.format(minutes)}:${padded.format(rest)}`
    : `${plain.format(minutes)}:${padded.format(rest)}`
}

/**
 * `65` -> `1 minute, 5 seconds`: each unit that is not zero in the locale's
 * words, joined as `Intl` joins a list of units. No time at all is
 * `0 seconds`. A screen reader says these words, where it would read the
 * digits as "1 colon 05" or as a time of day. With `largest` the day, the days
 * are said first (`5 days, 1 hour, 2 minutes, 5 seconds`).
 */
export function timeWords(whole: number, locale?: string, largest: ClockUnit = 'hour'): string {
  const { days, hours, minutes, rest } = split(whole, largest)
  const said = (
    [
      [days, 'day'],
      [hours, 'hour'],
      [minutes, 'minute'],
      [rest, 'second'],
    ] as const
  )
    .filter(([count]) => count > 0)
    .map(([count, unit]) => unitWords(count, unit, locale))
  if (said.length === 0) return unitWords(0, 'second', locale)
  return new Intl.ListFormat(locale, { type: 'unit', style: 'long' }).format(said)
}
