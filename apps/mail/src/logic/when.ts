/**
 * The moments the product offers for a snooze or a later send. Each is counted in the device's
 * own time zone from the instant given, so "tomorrow morning" is the person's morning.
 */

export interface Preset {
  id: 'laterToday' | 'tomorrow' | 'weekend' | 'nextWeek'
  at: string
}

const MORNING = 8
const EVENING = 18

function at(from: Date, addDays: number, hour: number): Date {
  const date = new Date(from)
  date.setDate(date.getDate() + addDays)
  date.setHours(hour, 0, 0, 0)
  return date
}

/**
 * The presets that are still ahead of `now`: later today (in three hours, or this evening), tomorrow
 * morning, Saturday morning and Monday morning. A preset that names today's own morning is left
 * out, and so is "later today" once the evening has come.
 */
export function presets(now: string): Preset[] {
  const from = new Date(now)
  const list: Preset[] = []
  const later = new Date(from.getTime() + 3 * 3_600_000)
  later.setMinutes(0, 0, 0)
  if (later.getDate() === from.getDate() && later.getHours() <= EVENING) {
    list.push({ id: 'laterToday', at: later.toISOString() })
  }
  list.push({ id: 'tomorrow', at: at(from, 1, MORNING).toISOString() })
  const weekday = from.getDay()
  const toSaturday = (6 - weekday + 7) % 7
  if (toSaturday > 1) list.push({ id: 'weekend', at: at(from, toSaturday, MORNING).toISOString() })
  const toMonday = (1 - weekday + 7) % 7 || 7
  if (toMonday > 1) list.push({ id: 'nextWeek', at: at(from, toMonday, MORNING).toISOString() })
  return list
}

/** A date and a time of day in the device's zone as an instant, or null when it is not ahead of `now`. */
export function instantOf(date: string, time: string, now: string): string | null {
  const instant = new Date(`${date}T${time}:00`)
  if (Number.isNaN(instant.getTime()) || instant.toISOString() <= now) return null
  return instant.toISOString()
}
