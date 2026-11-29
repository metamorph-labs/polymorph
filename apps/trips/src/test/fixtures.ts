import raw from '../data/data.json'
import { resolveData } from '../data/load'
import type { Pace } from '../logic/assistant'

/** The day every test resolves the data file against: a Monday. */
export const TODAY = '2026-03-02'

/** The data file with each offset resolved against `TODAY`. */
export const DATA = resolveData(raw, TODAY)

/** A reply that arrives in a few milliseconds. */
export const FAST: Pace = { chunkMs: 1, chunkChars: 400, stepMs: 1 }

/** A reply slow enough to stop. */
export const SLOW: Pace = { chunkMs: 200, chunkChars: 4, stepMs: 200 }
