import type { Dataset } from '../data/types'
import { generate } from '../logic/events'
import type { RunContext } from '../logic/reports'
import { dayOfMs, type Grain } from '../logic/time'

/** The moment every test starts at: noon UTC on 3 December 2026. */
export const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)
export const SEED_DAY = dayOfMs(NOW)

let dataset: Dataset | undefined

/** The seeded stream at `NOW`, made once for a test file. */
export function testData(): Dataset {
  dataset ??= generate(SEED_DAY)
  return dataset
}

export function testContext(over: Partial<RunContext> = {}): RunContext {
  return {
    data: testData(),
    segments: [],
    workspace: { weekStart: 1, zoneOffset: 0 },
    rate: 1,
    annotations: [],
    bucketLabel: (day: number, grain: Grain) => `${grain}:${day}`,
    ...over,
  }
}
