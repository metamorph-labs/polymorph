import { buildData } from '../data/seed'
import { instantOf } from '../logic/time'
import type { Pace } from '../state/store'

/** The day every test builds the data against: a Thursday, with every clinic open. */
export const TODAY = '2026-12-03'

/** The minute of that day the tests stand at: 10:40 on the clinics' clock. */
export const NOW_MINUTE = 640

/** The fixed instant the app's clock gives in a test. */
export const NOW = instantOf(TODAY, NOW_MINUTE)

export const clock = () => NOW

/** The seeded clinics as they are at that instant. */
export const DATA = buildData(TODAY, NOW_MINUTE)

/** No simulated wait: a page is loaded when it is drawn, and a change is stored at once. */
export const FAST: Pace = { loadMs: 0, saveMs: 0 }

/** A load slow enough to see a page's loading state. */
export const SLOW: Pace = { loadMs: 400, saveMs: 0 }

/** The seeded patient with a given full name. A test names people by who they are. */
export function patientNamed(name: string) {
  const found = DATA.patients.find((patient) => `${patient.first} ${patient.last}` === name)
  if (found === undefined) throw new Error(`no seeded patient is called "${name}"`)
  return found
}
