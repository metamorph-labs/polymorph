import { buildData } from '../data/seed'
import type { Pace } from '../state/store'

/** The day every test builds the data against: a Thursday in a cycle's second week. */
export const TODAY = '2026-12-03'

/** The seeded workspace as it is on `TODAY`. */
export const DATA = buildData(TODAY)

/** No simulated wait: a page is loaded when it is drawn, and a change is stored at once. */
export const FAST: Pace = { loadMs: 0, saveMs: 0 }

/** A load slow enough to see a page's loading state. */
export const SLOW: Pace = { loadMs: 400, saveMs: 0 }

/** The seeded issue with a given title's first words. A test names issues by what they say. */
export function issueTitled(start: string) {
  const found = DATA.issues.find((issue) => issue.title.startsWith(start))
  if (found === undefined) throw new Error(`no seeded issue starts with "${start}"`)
  return found
}
